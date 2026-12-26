// Liest die eigenen Kanalzahlen aus den angemeldeten Chrome-Profilen auf dem Mac.
// Start:          osascript -l JavaScript ~/jarvis-zahlen.js
// Neu einrichten: osascript -l JavaScript ~/jarvis-zahlen.js neu
// Es öffnet Seiten, liest den sichtbaren Text und schließt sie wieder. Es liest keine Passwörter oder Cookies,
// klickt nichts an und schickt nichts ins Internet. Das Ergebnis ist eine Datei im Ordner Downloads.
ObjC.import('Foundation');
const ich = Application.currentApplication();
ich.includeStandardAdditions = true;
const MARKEN = { "Ela's Wonderland": 'ela', 'Hank and Sem': 'hs', 'Genial erschaffen': 'ge', 'Kim Yarati': 'ky' };
const PLATTFORMEN = { YouTube: 'yt', Instagram: 'ig', TikTok: 'tt' };
const HOME = ObjC.unwrap($.NSHomeDirectory());
const ORDNER = HOME + '/Library/Application Support/Jarvis', EINSTELLUNG = ORDNER + '/profile.json';
const CHROME = HOME + '/Library/Application Support/Google/Chrome/Local State';

const q = s => "'" + String(s).replace(/'/g, "'\\''") + "'";
const lies = p => { const t = ObjC.unwrap($.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null)); return t ? String(t) : null; };
function schreib(p, t) {
  if (!$(t).writeToFileAtomicallyEncodingError(p, true, $.NSUTF8StringEncoding, null)) throw new Error('Datei lässt sich nicht schreiben: ' + p);
}
const wahl = (liste, text, mehrere) => ich.chooseFromList(liste, { withTitle: 'Jarvis', withPrompt: text, okButtonName: 'Weiter', cancelButtonName: 'Überspringen', multipleSelectionsAllowed: !!mehrere });
const eingabe = text => ich.displayDialog(text, { withTitle: 'Jarvis', defaultAnswer: '', buttons: ['Weiter'], defaultButton: 'Weiter' }).textReturned.trim();

function einrichten() {
  const roh = lies(CHROME);
  if (!roh) throw new Error('Google Chrome wurde auf diesem Mac nicht gefunden.');
  const info = JSON.parse(roh).profile.info_cache, profile = {};
  for (const ordner of Object.keys(info)) profile[info[ordner].name + '  (' + ordner + ')'] = ordner;
  const ergebnis = [];
  for (const name of Object.keys(MARKEN)) {
    const p = wahl(Object.keys(profile), 'In welchem Chrome-Profil bist du für „' + name + '“ angemeldet?');
    if (!p) continue;
    const pf = wahl(Object.keys(PLATTFORMEN), 'Welche Plattformen für „' + name + '“? Mehrere mit gedrückter Befehlstaste.', true);
    if (!pf) continue;
    const e = { m: MARKEN[name], profil: profile[p[0]], pf: pf.map(x => PLATTFORMEN[x]) };
    if (e.pf.includes('ig')) e.ig = eingabe('Instagram-Name von „' + name + '“, ohne @:').replace(/^@/, '').replace(/[^\w.]/g, '');
    if (e.pf.includes('yt')) e.yt = (/UC[\w-]{22}/.exec(eingabe('Hat dieses Profil mehrere YouTube-Kanäle? Dann füge die Studio-Adresse von „' + name + '“ ein (studio.youtube.com/channel/UC…). Sonst leer lassen.')) || [''])[0];
    ergebnis.push(e);
  }
  if (!ergebnis.length) throw new Error('Es wurde kein Profil ausgewählt.');
  ich.doShellScript('mkdir -p ' + q(ORDNER));
  schreib(EINSTELLUNG, JSON.stringify(ergebnis, null, 2));
  return ergebnis;
}

const chrome = Application('Google Chrome');
function tabs() {
  const l = [];
  for (const w of chrome.windows()) for (const t of w.tabs()) l.push({ id: String(t.id()), t });
  return l;
}
function oeffne(profil, url) {
  const vorher = new Set(chrome.running() ? tabs().map(x => x.id) : []);
  ich.doShellScript('open -na "Google Chrome" --args --profile-directory=' + q(profil) + ' ' + q(url));
  const host = url.split('/')[2].split('.').slice(-2).join('.');
  for (let i = 0; i < 40; i++) {
    delay(0.5);
    // Startet Chrome gerade erst, kommen auch alte Tabs dazu. Deshalb zählt zusätzlich die Adresse.
    const neu = tabs().find(x => !vorher.has(x.id) && (String(x.t.url()).includes(host) || String(x.t.url()).includes('accounts.google')));
    if (neu) return neu.id;
  }
  throw new Error('Die Seite hat sich nicht geöffnet.');
}
function tab(id) {
  const x = tabs().find(x => x.id === id);
  if (!x) throw new Error('Der Tab wurde geschlossen.');
  return x.t;
}
const TEXT = "(()=>{let a='';const f=r=>{for(const e of r.querySelectorAll('*'))if(e.shadowRoot){for(const k of e.shadowRoot.children)a+='\\n'+(k.innerText||'');f(e.shadowRoot)}};a=document.body?document.body.innerText:'';f(document);return a.slice(0,30000)})()";
function js(id, code) {
  try { return tab(id).execute({ javascript: code }); }
  catch (e) {
    if (/turned off|deaktiviert|ausgeschaltet|Apple ?Events?/i.test(e.message)) throw new Error('JS_AUS');
    throw e;
  }
}
// Wartet, bis der Text steht: zweimal hintereinander gleich lang.
function text(id) {
  let alt = -1, t = '';
  delay(3);
  for (let i = 0; i < 12; i++) {
    t = String(js(id, TEXT) || '');
    if (t.length > 300 && t.length === alt) break;
    alt = t.length;
    delay(2);
  }
  if (/accounts\.google|\/login|signin/i.test(String(tab(id).url()))) throw new Error('Hier bist du nicht angemeldet.');
  if (t.length < 100) throw new Error('Die Seite blieb leer.');
  return t;
}
function seiten(e, p) {
  const raus = [], nimm = id => raus.push({ m: e.m, p, url: String(tab(id).url()).split('?')[0], text: text(id) });
  const start = p === 'yt' ? 'https://studio.youtube.com/' + (e.yt ? 'channel/' + e.yt : '') : p === 'ig' ? 'https://www.instagram.com/' + e.ig + '/reels/' : 'https://www.tiktok.com/tiktokstudio/content';
  if (p === 'ig' && !e.ig) throw new Error('Der Instagram-Name fehlt. Richte das Skript neu ein.');
  const id = oeffne(e.profil, start);
  try {
    nimm(id);
    if (p === 'yt') {
      const k = /channel\/(UC[\w-]{22})/.exec(String(tab(id).url()));
      if (!k) throw new Error('Kein YouTube-Kanal gefunden.');
      for (const s of ['/videos/short', '/analytics/tab-overview/period-default']) { tab(id).url = 'https://studio.youtube.com/channel/' + k[1] + s; nimm(id); }
    }
  } finally { try { tab(id).close(); } catch (x) {} }
  return raus;
}

function run(argv) {
  try {
    const alt = lies(EINSTELLUNG), plan = !alt || (argv && argv[0] === 'neu') ? einrichten() : JSON.parse(alt), ergebnis = [], fehler = [];
    for (const e of plan) for (const p of e.pf) {
      try { ergebnis.push(...seiten(e, p)); }
      catch (x) {
        if (x.message === 'JS_AUS') throw new Error('Chrome erlaubt das Lesen noch nicht. Öffne in Chrome für jedes benutzte Profil: Menü Darstellung → Entwickler → „JavaScript von Apple Events erlauben“. Starte dann neu.');
        fehler.push(e.m + ' ' + p + ': ' + x.message);
      }
    }
    if (!ergebnis.length) throw new Error('Keine Seite gelesen.\n' + fehler.join('\n'));
    const ziel = HOME + '/Downloads/jarvis-zahlen.json';
    schreib(ziel, JSON.stringify({ art: 'jarvis-zahlen', am: new Date().toISOString(), seiten: ergebnis }));
    const satz = ergebnis.length + ' Seiten gelesen. Lade jetzt in Jarvis unter „Zahlen“ die Datei jarvis-zahlen.json aus dem Ordner Downloads.' + (fehler.length ? '\n\nNicht geklappt:\n' + fehler.join('\n') : '');
    ich.displayDialog(satz, { withTitle: 'Jarvis', buttons: ['OK'], defaultButton: 'OK' });
    return satz;
  } catch (x) {
    ich.displayDialog(x.message, { withTitle: 'Jarvis', buttons: ['OK'], defaultButton: 'OK' });
    return 'Abgebrochen: ' + x.message;
  }
}
