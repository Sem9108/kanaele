const $ = i => document.getElementById(i), nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const KEY = 'kanal-studio';
let S = { m: 'ela', t: 'heute', p: 'alle', sort: 'neu' }, D = null, busy = {}, wahlBar = null, tag = null, mon = null, blatt = null, tT, entwurf = '', geladen = 0, sync = {};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const merk = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

const PN = { ig: 'Instagram', tt: 'TikTok', yt: 'YouTube' };
const PI = {
  ig: '<rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="#d62f7f" stroke-width="2.2"/><circle cx="12" cy="12" r="4.3" fill="none" stroke="#d62f7f" stroke-width="2.2"/><circle cx="17.3" cy="6.7" r="1.3" fill="#d62f7f"/>',
  tt: '<path d="M14 3v11.5a4 4 0 1 1-4-4M14 3c.3 3 2.2 5 5.5 5.3" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
  yt: '<rect x="1.5" y="4.5" width="21" height="15" rx="4.5" fill="#e62117"/><path d="M10 8.7v6.6l5.6-3.3z" fill="#fff"/>',
};
const IK = {
  heute: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', plan: '<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>', analyse: '<path d="M5 20v-7M12 20V4M19 20v-11"/>',
  ideen: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0 0 12 3z"/>', konten: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.4 3.800-7 8-7s7.400 2.600 8 7"/>',
  ab: '<path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
};
const svg = (s, c = '') => { const t = document.createElement('template'); t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" class="' + c + '">' + s + '</svg>'; return t.content.firstChild; };
const h = (t, p, ...k) => { const e = document.createElement(t); for (const [a, b] of Object.entries(p || {})) a === 'on' ? e.addEventListener('click', b) : a === 'css' ? (e.style.cssText = b) : b != null && b !== false && e.setAttribute(a, b); e.append(...k.flat(4).filter(x => x != null && x !== false)); return e; };
const btn = (t, f, c = '') => h('button', { class: 'b ' + c, on: f, type: 'button' }, t), chip = (an, f, ...k) => h('button', { type: 'button', 'aria-pressed': String(!!an), on: f }, ...k);
const extern = (t, u, c = 'b l') => h('a', { class: c, href: u, target: '_blank', rel: 'noopener' }, t);
const eingabe = (l, id, p = {}) => h('label', {}, h('span', { class: 'z' }, l), h('input', { id, type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', ...p }));

const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const HEUTE = () => iso(new Date()), kurz = s => s.slice(8) + '.' + s.slice(5, 7) + '.', lang = s => new Date(s + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const zeit = ms => new Date(ms).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

async function ruf(pfad, m = 'GET', d) {
  let r;
  try { r = await fetch('/api/' + pfad, { method: m, ...(d && { body: JSON.stringify(d), headers: { 'content-type': 'application/json' } }) }); } catch { throw new Error('Keine Verbindung. Prüfe dein Internet.'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && pfad !== 'anmelden') { tor(); throw new Error(j.fehler); }
  if (!r.ok) throw Object.assign(new Error(j.fehler || 'Das hat nicht geklappt.'), j);
  return j;
}
// Titel ohne Hashtags. Bei langen Texten zählt der Anfang.
function titel(t) { const z = t.split('\n').map(x => x.replace(/#[^\s#]+/g, '').trim()).find(Boolean) || t.trim(); return z.length > 90 ? z.slice(0, 88).trim() + ' …' : z; }
const schluessel = t => { const o = titel(t).toLowerCase().replace(/^ela('ya sorduk|’ya sorduk|'dan|’dan)?\s*[:,]?\s*/, ''); return (/^[^\p{Extended_Pictographic}]{6,}?(?=\p{Extended_Pictographic})/u.exec(o)?.[0] || o).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 40); };
async function laden() {
  const d = await ruf('alles');
  for (const p of d.beitraege) { const x = new Date(p.am); p.tag = iso(x); p.uhr = x.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); p.t = titel(p.titel); p.key = schluessel(p.titel); }
  D = d; geladen = Date.now();
  if (!D.marken[S.m]) S.m = Object.keys(D.marken)[0];
}
const konto = (p, m = S.m) => D.konten.find(k => k.marke === m && k.plattform === p), konten = (m = S.m) => D.konten.filter(k => k.marke === m);
const meine = () => D.ideen.filter(i => i.m === S.m);
const posts = () => D.beitraege.filter(p => p.m === S.m && p.status === 'online' && (S.p === 'alle' || p.p === S.p));
const mitZahl = l => l.filter(p => p.v != null);
const extPlan = () => D.beitraege.filter(p => p.m === S.m && p.status === 'geplant' && (S.p === 'alle' || p.p === S.p));
const geplant = () => meine().filter(i => i.status === 'plan' && (S.p === 'alle' || !i.pf?.length || i.pf.includes(S.p))).sort((a, b) => (a.datum + (a.zeit || '') < b.datum + (b.zeit || '') ? -1 : 1));

function toast(t, z) { const e = $('toast'); e.replaceChildren(h('span', {}, t), z ? h('button', { type: 'button', on: () => { z(); e.className = ''; } }, 'Rückgängig') : h('span', { css: 'width:8px;height:44px' })); e.className = 'an'; clearTimeout(tT); tT = setTimeout(() => (e.className = ''), 5000); }
const melde = e => toast(e.message);
// Speichern läuft je Idee nacheinander, damit die letzte Änderung gewinnt.
const reihe = {};
const sichere = i => (reihe[i.id] = (reihe[i.id] || Promise.resolve()).then(() => ruf('ideen/' + i.id, 'PUT', i)).catch(e => toast('Nicht gespeichert. ' + e.message)));
const entferne = i => { D.ideen = D.ideen.filter(x => x !== i); reihe[i.id] = (reihe[i.id] || Promise.resolve()).then(() => ruf('ideen/' + i.id, 'DELETE')).catch(melde); };
function neu(t, quelle, x = {}) { const i = { id: 'i' + Date.now() + Math.floor(Math.random() * 999), m: S.m, titel: t, quelle, status: 'idee', ...x }; D.ideen.unshift(i); sichere(i); return i; }

const bildUrl = b => (b.startsWith('data:image/') ? b : '/bild/' + encodeURIComponent(b));
const avatar = m => { const k = ['ig', 'yt', 'tt'].map(p => konto(p, m)).find(k => k?.hatBild), ers = () => h('span', { class: 'av' }, D.marken[m][0]); if (!k) return ers(); const i = h('img', { class: 'av', src: '/bild/' + encodeURIComponent('konto-' + k.id), alt: '' }); i.addEventListener('error', () => i.replaceWith(ers())); return i; };
const bild = (b, gr = '') => { const ers = () => h('span', { class: 'th ' + gr }, 'Kein Bild'); if (!b) return ers(); const i = h('img', { class: 'th ' + gr, src: bildUrl(b), alt: '', loading: 'lazy' }); i.addEventListener('error', () => i.replaceWith(ers())); return i; };
const pis = l => h('span', { class: 'pl' }, l.map(p => svg(PI[p], 'pi')), h('span', { class: 'vh' }, l.map(p => PN[p]).join(', ')));
const zahlen = l => h('div', { class: 'zahl' }, l.filter(x => x[0] != null).map(([z, n]) => h('div', {}, h('b', {}, z), h('span', {}, n))));

// Gleiche Folge am selben Tag auf mehreren Plattformen = eine Zeile.
function gruppen(l) { const g = new Map(); for (const p of l) { const k = p.tag + p.key, a = g.get(k); a && !a.some(x => x.p === p.p) ? a.push(p) : g.set(a ? k + p.id : k, [p]); } return [...g.values()]; }
const summe = g => g.reduce((s, x) => s + (x.v || 0), 0);
const gBild = g => g.find(x => x.b && x.p === 'ig')?.id || g.find(x => x.b)?.id;
const zeile = g => h('button', { class: 'r', type: 'button', on: () => oeffne(() => post(g)) }, bild(gBild(g)), h('span', {}, h('b', {}, g[0].t), h('span', { class: 'z', css: 'display:block' }, kurz(g[0].tag) + ' um ' + g.map(x => x.uhr).filter((x, i, a) => a.indexOf(x) === i).join(', ') + ' Uhr'), pis(g.map(x => x.p))),
  g[0].status === 'geplant' ? h('span', { class: 'tag' }, 'Geplant') : h('strong', {}, g.some(x => x.v != null) ? nf.format(summe(g)) : '–'));
const planZ = i => h('button', { class: 'r', type: 'button', on: () => oeffne(() => detail(i)) }, bild(i.bild), h('span', {}, h('b', {}, i.titel), h('span', { class: 'z', css: 'display:block' }, i.datum ? kurz(i.datum) + (i.zeit ? ' um ' + i.zeit + ' Uhr' : '') : ''), i.pf?.length ? pis(i.pf) : h('span', { class: 'z' }, 'Plattform wählen')), h('span', { class: 'tag' }, 'Geplant'));

function leer() { return h('div', { class: 'box' }, h('h3', {}, PN[S.p] + ' ist noch nicht verbunden'), h('p', {}, 'Verbinde das Konto von ' + D.marken[S.m] + ', dann siehst du hier deine Beiträge.'), btn('Konto verbinden', () => geh('konten'))); }
const fehlt = () => (S.p !== 'alle' ? !konto(S.p) : !konten().length);
const keins = () => h('div', { class: 'box' }, h('h3', {}, 'Noch kein Konto verbunden'), h('p', {}, 'Verbinde YouTube, Instagram oder TikTok für ' + D.marken[S.m] + '. Dann füllt sich die App von selbst.'), btn('Konto verbinden', () => geh('konten')));

// Entscheidungen entstehen aus den aktuellen Zahlen.
function fragenListe() {
  const q = [];
  for (const p of ['ig', 'tt', 'yt']) {
    const l = mitZahl(D.beitraege.filter(x => x.m === S.m && x.p === p && x.status === 'online')), alt = l.filter(x => Date.now() - Date.parse(x.am) > 2 * 864e5);
    if (alt.length < 8) continue;
    const md = median(alt.map(x => x.v)), b = alt.filter(x => Date.now() - Date.parse(x.am) < 45 * 864e5).sort((x, y) => y.v - x.v)[0];
    if (b && md > 0 && b.v >= 3 * md && !D.entscheidungen['folge-' + b.m + b.key]) q.push({ id: 'folge-' + b.m + b.key, titel: 'Fortsetzung zu „' + b.t + '“ machen?', warum: nf.format(b.v) + ' Aufrufe auf ' + PN[p] + ', ' + nf.format(b.v / md) + '-mal so viele wie dein typisches Video.', idee: 'Fortsetzung zu „' + b.t + '“', bild: b.b ? b.id : null });
  }
  return q.filter((x, i, a) => a.findIndex(y => y.id === x.id) === i);
}
function antwort(q, a) {
  D.entscheidungen[q.id] = a; const i = a === 'Ja' ? neu(q.idee, 'Eigenes Video', { bild: q.bild, von: q.id }) : null;
  ruf('entscheidungen/' + encodeURIComponent(q.id), 'PUT', { marke: S.m, antwort: a }).catch(melde); malen(0);
  toast(i ? 'Idee angelegt' : a + ' gespeichert', () => { delete D.entscheidungen[q.id]; ruf('entscheidungen/' + encodeURIComponent(q.id), 'PUT', { marke: S.m }).catch(melde); if (i) entferne(i); malen(0); });
}

function heute() {
  if (fehlt() && S.p !== 'alle') return [leer()];
  const jetzt = HEUTE(), g = gruppen(posts()), q = fragenListe()[0], alt = geplant().filter(i => i.datum < jetzt), ep = gruppen(extPlan().sort((a, b) => (a.am < b.am ? -1 : 1))), pl = geplant().filter(i => i.datum >= jetzt);
  const pause = g.length ? Math.floor((Date.now() - Date.parse(g[0][0].am)) / 864e5) : 0, kaputt = konten().filter(k => k.trennung);
  return [
    kaputt.map(k => h('div', { class: 'box' }, h('h3', {}, PN[k.plattform] + ' neu verbinden'), h('p', {}, 'Der Zugang gilt nicht mehr. Bis dahin bleiben die Zahlen auf dem alten Stand.'), btn('Zu den Konten', () => geh('konten')))),
    fehlt() && keins(),
    q && h('section', { class: 'box' }, h('span', { class: 'z' }, 'Zu entscheiden'), h('div', { css: 'display:flex;gap:12px' }, q.bild && bild(q.bild), h('div', { css: 'flex:1;display:grid;gap:6px' }, h('h2', {}, q.titel), h('p', {}, q.warum))), h('div', { class: 'zw' }, btn('Ja', () => antwort(q, 'Ja')), btn('Nein', () => antwort(q, 'Nein'), 'l'))),
    alt.length ? h('section', { class: 'box' }, h('h3', {}, 'Schon online?'), h('div', {}, alt.map(planZ))) : null,
    h('section', { class: 'box' }, h('div', { class: 'kopf' }, h('h3', {}, 'Als Nächstes geplant'), h('button', { class: 'link', type: 'button', on: () => geh('plan') }, 'Kalender')),
      pl.length || ep.length ? h('div', {}, ep.slice(0, 3).map(zeile), pl.slice(0, 3).map(planZ)) : [h('p', {}, pause >= 2 ? 'Seit ' + pause + ' Tagen kam nichts Neues, und es ist nichts geplant.' : 'Hier ist noch nichts geplant.'), btn('Beitrag planen', () => oeffne(neuB))]),
    g.length ? h('section', { class: 'box' }, h('div', { class: 'kopf' }, h('h3', {}, 'Zuletzt gepostet'), h('button', { class: 'link', type: 'button', on: () => geh('analyse') }, 'Alle')), h('div', {}, g.slice(0, 4).map(zeile))) : null,
  ];
}

function plan() {
  if (S.p !== 'alle' && fehlt() && !geplant().length) return [leer()];
  tag = tag || HEUTE(); mon = mon || tag.slice(0, 7); const [j, m] = mon.split('-').map(Number), e = new Date(j, m - 1, 1), tage = new Date(j, m, 0).getDate(), vor = (e.getDay() + 6) % 7;
  const P = posts(), X = extPlan(), G = geplant(), schieb = d => () => { const x = new Date(j, m - 1 + d, 1); mon = iso(x).slice(0, 7); tag = mon === HEUTE().slice(0, 7) ? HEUTE() : mon + '-01'; malen(0); };
  const am = gruppen(P.filter(p => p.tag === tag)), ax = gruppen(X.filter(p => p.tag === tag)), ag = G.filter(i => i.datum === tag);
  return [
    h('div', { class: 'kopf' }, h('button', { class: 'b l', type: 'button', 'aria-label': 'Voriger Monat', on: schieb(-1) }, '‹'), h('h2', {}, e.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })), h('button', { class: 'b l', type: 'button', 'aria-label': 'Nächster Monat', on: schieb(1) }, '›')),
    h('div', { class: 'mon' }, ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => h('span', {}, x)), [...Array(vor)].map(() => h('span')), [...Array(tage)].map((_, k) => {
      const t = mon + '-' + String(k + 1).padStart(2, '0'), g = gruppen(P.filter(p => p.tag === t)), x = gruppen(X.filter(p => p.tag === t)), i = G.filter(y => y.datum === t), b = [...g, ...x].map(gBild).find(Boolean) || i.find(y => y.bild)?.bild, z = g.length + x.length + i.length, pn = i.length + x.length;
      const im = b && h('img', { src: bildUrl(b), alt: '', loading: 'lazy' }); im?.addEventListener('error', () => { im.parentNode?.classList.remove('bi'); im.remove(); });
      return h('button', { type: 'button', class: 'tg' + (b ? ' bi' : '') + (pn ? ' pla' : '') + (z ? '' : ' leer'), 'aria-pressed': String(t === tag), 'aria-label': lang(t) + ', ' + g.length + ' gepostet, ' + pn + ' geplant', on: () => { tag = t; malen(0); } }, im, h('em', {}, k + 1), z > 1 && h('i', {}, z));
    })),
    h('section', { class: 'box' }, h('h3', {}, lang(tag)), z3(ag, ax, am) ? h('div', {}, ag.map(planZ), ax.map(zeile), am.map(zeile)) : h('p', { class: 'z' }, tag < HEUTE() ? 'An diesem Tag kam nichts.' : 'Noch nichts geplant.'), tag >= HEUTE() && btn('Für diesen Tag planen', () => oeffne(() => tagB(tag)))),
  ];
}
const z3 = (...l) => l.some(x => x.length);
function tagB(t) {
  const f = meine().filter(i => i.status === 'idee');
  return [h('h2', {}, 'Planen für ' + lang(t)), f.length ? h('div', {}, f.map(i => h('button', { class: 'r', type: 'button', on: () => { i.status = 'plan'; i.datum = t; i.zeit = i.zeit || '20:00'; i.pf = i.pf?.length ? i.pf : S.p === 'alle' ? konten().map(k => k.plattform) : [S.p]; sichere(i); malen(0); oeffne(() => detail(i)); } }, bild(i.bild), h('span', {}, h('b', {}, i.titel)), h('span', { class: 'tag' }, 'Wählen')))) : h('p', {}, 'Du hast noch keine freien Ideen.'), btn('Neue Idee schreiben', () => oeffne(() => neuB(t)), f.length ? 'l' : ''), btn('Schließen', zu, 'l')];
}

const zuwachs = k => { const l = D.follower.filter(f => f.konto === k.id), a = l.findLast(f => f.tag <= iso(new Date(Date.now() - 7 * 864e5))); if (!a || k.follower == null) return null; const d = k.follower - a.anzahl; return (d > 0 ? '+' : '') + nf.format(d); };
const abo = k => (k.follower == null ? 'Follower nicht sichtbar' : nf.format(k.follower) + (k.plattform === 'yt' ? ' Abos' : ' Follower'));
function beobachtungen(P) {
  const o = [], t = Date.now(), w = (a, b) => gruppen(P.filter(p => { const d = (t - Date.parse(p.am)) / 864e5; return d >= a && d < b; })).length, reif = mitZahl(P).filter(p => t - Date.parse(p.am) > 2 * 864e5);
  o.push(['Rhythmus', w(0, 7) + ' Videos in den letzten 7 Tagen, ' + w(7, 14) + ' in der Woche davor.']);
  if (reif.length < 8) { o.push(['Noch zu früh', 'Für Vergleiche brauche ich mindestens 8 Videos, die älter als zwei Tage sind. Bisher sind es ' + reif.length + '.']); return o; }
  const s = [...reif].sort((a, b) => b.v - a.v), md = median(reif.map(p => p.v)), ges = s.reduce((x, p) => x + p.v, 0);
  if (md > 0) o.push(['Bestes Video', '„' + s[0].t + '“ mit ' + nf.format(s[0].v) + ' Aufrufen, ' + nf.format(s[0].v / md) + '-mal so viele wie typisch.']);
  if (ges) o.push(['Verteilung', 'Die besten zwei Videos bringen ' + Math.round(((s[0].v + s[1].v) / ges) * 100) + ' % aller Aufrufe.']);
  const sk = reif.filter(p => p.extra.skip != null);
  if (sk.length >= 8) { const n = Math.floor(sk.length / 3), x = sk.sort((a, b) => b.v - a.v), a = median(x.slice(0, n).map(p => p.extra.skip)), b = median(x.slice(-n).map(p => p.extra.skip)); o.push(['Einstieg', 'Deine starken Videos werden zu ' + nf.format(a) + ' % übersprungen, die schwachen zu ' + nf.format(b) + ' %.']); }
  const je = {}; for (const p of reif) (je[+p.uhr.slice(0, 2)] ??= []).push(p.v);
  const st = Object.entries(je).filter(([, v]) => v.length >= 5).map(([u, v]) => [u, median(v), v.length]).sort((a, b) => b[1] - a[1]);
  o.push(['Uhrzeit', st.length < 2 ? 'Noch kein Vergleich möglich. Dafür brauche ich mindestens 5 Videos zu zwei verschiedenen Uhrzeiten.' : st.map(([u, v, n]) => u + ' Uhr: ' + nf.format(Math.round(v)) + ' Aufrufe typisch (' + n + ' Videos)').join(', ') + '. Das kann auch an den Themen liegen.']);
  return o;
}
function analyse() {
  if (fehlt()) return [S.p === 'alle' ? keins() : leer()];
  const P = posts(), out = [], ks = konten(), eins = S.p !== 'alle' ? S.p : ks.length === 1 ? ks[0].plattform : null;
  if (!P.length) return [h('div', { class: 'box' }, h('h3', {}, 'Noch keine Beiträge'), h('p', {}, 'Hole die Daten unter Konten einmal ab.'), btn('Zu den Konten', () => geh('konten')))];
  if (!eins) out.push(h('section', { class: 'box' }, h('h3', {}, 'Plattformen im Vergleich'), h('div', {}, ks.map(k => { const x = P.filter(p => p.p === k.plattform), zu = zuwachs(k); return h('button', { class: 'r', type: 'button', on: () => { S.p = k.plattform; wahlBar = null; merk(); malen(); } }, svg(PI[k.plattform], 'pi'), h('span', {}, h('b', {}, PN[k.plattform]), h('span', { class: 'z' }, abo(k) + (zu ? ' (' + zu + ' in 7 Tagen)' : '') + ' · ' + x.length + ' Videos')), h('span', { css: 'text-align:right' }, h('b', {}, nf.format(Math.round(median(mitZahl(x).map(p => p.v))))), h('span', { class: 'z' }, 'Aufrufe typisch'))); }))));
  const v = mitZahl(P).slice(0, 60).reverse();
  if (eins && v.length) {
    const k = konto(eins), alle = mitZahl(P), w = v.map(p => p.v), mx = Math.max(...w, 1), zuw = zuwachs(k); let s = wahlBar != null && v[wahlBar] ? wahlBar : w.indexOf(Math.max(...w));
    const info = h('div', { 'aria-live': 'polite' }), bars = v.map(p => h('i', { css: 'height:' + Math.max(2, (p.v / mx) * 100) + '%' })), dia = h('div', { class: 'dia', role: 'slider', tabindex: 0, 'aria-label': 'Video auswählen', 'aria-valuemin': 1, 'aria-valuemax': v.length }, bars);
    const zeig = n => { s = wahlBar = n; const p = v[n]; bars.forEach((b, i) => (b.className = i === n ? 'an' : '')); dia.setAttribute('aria-valuenow', n + 1); dia.setAttribute('aria-valuetext', p.t + ', ' + nf.format(p.v) + ' Aufrufe'); info.replaceChildren(zeile([p])); }, bei = e => { const r = dia.getBoundingClientRect(); zeig(Math.max(0, Math.min(v.length - 1, Math.floor(((e.clientX - r.left) / r.width) * v.length)))); };
    dia.addEventListener('pointerdown', e => { dia.setPointerCapture(e.pointerId); bei(e); }); dia.addEventListener('pointermove', e => { if (e.buttons) bei(e); }); dia.addEventListener('keydown', e => { if (e.key === 'ArrowRight' && s < v.length - 1) zeig(s + 1); if (e.key === 'ArrowLeft' && s > 0) zeig(s - 1); }); zeig(s);
    out.push(h('div', { class: 'kopf' }, h('div', {}, h('b', {}, k.handle || k.name), h('p', { class: 'z' }, abo(k) + (zuw ? ', ' + zuw + ' in 7 Tagen' : ''))), extern('Profil öffnen', k.url)),
      zahlen([[nf.format(P.length), 'Videos'], [nf.format(alle.reduce((x, p) => x + p.v, 0)), 'Aufrufe aller Videos'], [nf.format(Math.round(median(alle.map(p => p.v)))), 'typisch pro Video']]),
      h('section', { class: 'box' }, h('h3', {}, 'Aufrufe je Video'), dia, h('div', { class: 'kopf z' }, h('span', {}, kurz(v[0].tag)), h('span', {}, 'Balken antippen'), h('span', {}, kurz(v[v.length - 1].tag))), info));
  }
  // Aufrufe verschiedener Plattformen sind nicht vergleichbar, darum gibt es Beobachtungen nur je Plattform.
  if (eins) out.push(h('section', { class: 'box' }, h('h3', {}, 'Was auffällt'), beobachtungen(P).map(([a, b]) => h('div', {}, h('b', {}, a), h('p', {}, b)))));
  const g = gruppen(P); if (S.sort === 'best') g.sort((x, y) => summe(y) - summe(x));
  out.push(h('section', { class: 'box' }, h('h3', {}, 'Alle Videos'), h('div', { class: 'pf' }, [['neu', 'Neueste'], ['best', 'Meiste Aufrufe']].map(([k, n]) => chip(S.sort === k, () => { S.sort = k; merk(); malen(0); }, n))), h('div', {}, g.map(zeile))));
  return out;
}
function kurveB(x) {
  const ziel = h('div', {}), b = btn('Absprungkurve zeigen', async () => {
    b.disabled = true; b.textContent = 'Lädt …';
    try {
      const { kurve } = await ruf('kurve/' + encodeURIComponent(x.id));
      if (kurve.length < 2) { b.remove(); ziel.append(h('p', { class: 'z' }, 'YouTube zeigt die Kurve erst ab genügend Aufrufen.')); return; }
      const mx = Math.max(1, ...kurve.map(p => p[1])), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), bei = kurve.reduce((a, p) => (Math.abs(p[0] - 0.5) < Math.abs(a[0] - 0.5) ? p : a));
      s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'kurve'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Zuschauer über die Laufzeit');
      s.innerHTML = '<line x1="0" x2="100" y1="99" y2="99"/><path d="M' + kurve.map(p => (p[0] * 100).toFixed(1) + ',' + (100 - (p[1] / mx) * 98).toFixed(1)).join('L') + '"/>';
      b.remove(); ziel.append(s, h('div', { class: 'kf z' }, h('span', {}, 'Start'), h('span', {}, 'Ende')), h('p', {}, 'Zur Hälfte schauen noch ' + Math.round(bei[1] * 100) + ' % zu.'));
    } catch (e) { b.disabled = false; b.textContent = 'Absprungkurve zeigen'; melde(e); }
  }, 'l'); return h('div', { css: 'display:grid;gap:10px' }, b, ziel);
}
function post(g) {
  const p = g[0], b = gBild(g), pz = x => (x == null ? null : nf.format(x) + ' %'), sek = x => (x == null ? null : nf.format(x) + ' s');
  return [h('div', { css: 'display:flex;gap:16px' }, bild(b, 'gr'), h('div', { css: 'flex:1;display:grid;gap:8px;align-content:start' }, h('h2', { css: 'overflow-wrap:anywhere' }, p.t), h('p', { class: 'z' }, lang(p.tag)), pis(g.map(x => x.p)))),
    g.map(x => { const md = median(mitZahl(D.beitraege.filter(y => y.m === x.m && y.p === x.p && y.status === 'online')).map(y => y.v)), e = x.extra; return h('div', { class: 'box' }, h('div', { class: 'kopf' }, h('span', { class: 'pl' }, svg(PI[x.p], 'pi'), h('b', {}, PN[x.p])), h('span', { class: 'z' }, (x.status === 'geplant' ? 'Geplant, ' : '') + x.uhr + ' Uhr')),
      x.status === 'online' && zahlen([[x.v == null ? '–' : nf.format(x.v), 'Aufrufe'], [x.v != null && md ? nf.format(x.v / md) + '×' : null, 'dein typisches Video'], [x.l == null ? null : nf.format(x.l), 'Likes'], [x.k == null ? null : nf.format(x.k), 'Kommentare'], [x.sh == null ? null : nf.format(x.sh), 'geteilt'], [x.sa == null ? null : nf.format(x.sa), 'gespeichert'], [sek(e.schau), 'im Schnitt geschaut'], [pz(e.ges), 'angesehen'], [pz(e.skip), 'übersprungen'], [e.abos == null ? null : nf.format(e.abos), 'neue Abos']]),
      x.p === 'yt' && x.status === 'online' && kurveB(x), handK(x) && btn('Zahlen nachtragen', () => oeffne(() => zahlenB(x)), 'l'), extern('Auf ' + PN[x.p] + ' ansehen', x.u)); }),
    p.status === 'online' && btn('Fortsetzung als Idee', () => { const i = neu('Fortsetzung zu „' + p.t + '“', 'Eigenes Video', { bild: b }); malen(0); oeffne(() => detail(i)); }), btn('Schließen', zu, 'l')];
}

const stufen = i => h('div', { class: 'st4' }, ['Geprüft', 'Skript', 'Geplant', 'Online'].map((n, k) => h('span', { class: [i.check, i.skript, i.status !== 'idee', i.status === 'fertig'][k] ? 'an' : '' }, n)));
function ideen() {
  const l = meine().sort((a, b) => (a.status === 'fertig') - (b.status === 'fertig'));
  return [btn('Neue Idee', () => oeffne(neuB)), l.length ? l.map(i => h('button', { class: 'box', type: 'button', css: 'text-align:left', on: () => oeffne(() => detail(i)) }, h('div', { css: 'display:flex;gap:12px' }, i.bild && bild(i.bild), h('div', { css: 'flex:1' }, h('h3', { css: 'overflow-wrap:anywhere' }, i.titel), i.datum && i.status !== 'idee' && h('p', { class: 'z' }, lang(i.datum) + (i.zeit ? ', ' + i.zeit + ' Uhr' : '')))), stufen(i))) : h('p', { class: 'z' }, 'Noch keine Ideen für ' + D.marken[S.m] + '. Schreib eine auf oder füge den Link zu einem Trend ein.')];
}
function detail(i) {
  const b = busy[i.id], feld = (typ, id, l, v, f, p = {}) => { const e = h('input', { type: typ, id, ...p }); e.value = v || ''; e.addEventListener('change', () => { f(e.value.trim()); sichere(i); malen(0); }); return h('label', {}, h('span', { class: 'z' }, l), e); };
  const datei = h('input', { type: 'file', accept: 'image/*', class: 'vh', id: 'bildf' });
  datei.addEventListener('change', async () => { const f = datei.files[0]; if (!f) return; try { const m = await createImageBitmap(f), c = document.createElement('canvas'); c.width = 180; c.height = 320; const s = Math.max(180 / m.width, 320 / m.height); c.getContext('2d').drawImage(m, (180 - m.width * s) / 2, (320 - m.height * s) / 2, m.width * s, m.height * s); i.bild = c.toDataURL('image/jpeg', 0.7); sichere(i); malen(0); neuBl(); } catch { toast('Dieses Bild lässt sich nicht öffnen.'); } });
  i.pf = i.pf || konten(i.m).map(k => k.plattform);
  const ganz = /^https:\/\//.test(i.link || '') ? i.link : null;
  return [h('div', { css: 'display:flex;gap:14px' }, h('label', { for: 'bildf', css: 'cursor:pointer;display:grid;gap:4px;justify-items:center;align-content:start' }, bild(i.bild), h('span', { class: 'tag' }, i.bild ? 'Ändern' : 'Bild'), datei), h('div', { css: 'flex:1' }, h('h2', { css: 'font-size:19px;overflow-wrap:anywhere' }, i.titel), stufen(i))),
    h('div', {}, h('p', { class: 'z', css: 'margin-bottom:6px' }, 'Plattformen'), h('div', { class: 'wahl' }, Object.keys(PN).map(k => chip(i.pf.includes(k), () => { i.pf = i.pf.includes(k) ? i.pf.filter(x => x !== k) : [...i.pf, k]; sichere(i); malen(0); neuBl(); }, svg(PI[k], 'pi'), PN[k])))),
    h('div', { class: 'zw' }, feld('date', 'dat', 'Datum', i.datum, v => (i.datum = v)), feld('time', 'uhr', 'Uhrzeit', i.zeit, v => (i.zeit = v))),
    i.status === 'idee' ? btn('In den Kalender', () => { if (!$('dat').value) return $('dat').focus(); i.datum = $('dat').value; i.status = 'plan'; tag = i.datum; mon = tag.slice(0, 7); sichere(i); zu(); geh('plan'); }) : h('div', { class: 'zw' }, btn(i.status === 'fertig' ? 'Doch nicht online' : 'Ist online', () => { i.status = i.status === 'fertig' ? 'plan' : 'fertig'; sichere(i); malen(0); neuBl(); }), btn('Aus dem Kalender', () => { i.status = 'idee'; sichere(i); malen(0); neuBl(); }, 'l')),
    i.status === 'plan' && h('a', { class: 'b l', href: '/api/ideen/' + i.id + '/termin.ics' }, 'Handy-Erinnerung anlegen'),
    feld('url', 'link', 'Link zum Trend (freiwillig)', i.link, v => { i.link = v; }, { placeholder: 'https://' }), ganz && extern('Trend ansehen', ganz),
    b && h('div', { class: 'aw' }, 'Claude denkt nach. Das kann eine Minute dauern …'), i.check && [h('h3', {}, 'Claudes Urteil'), h('div', { class: 'aw' }, i.check)], i.skript && [h('h3', {}, 'Skript'), h('div', { class: 'aw' }, i.skript)],
    D.bereit.includes('claude') ? !b && h('div', { class: 'zw' }, btn(i.check ? 'Neu prüfen' : 'Prüfen lassen', () => frag(i, 'check'), 'l'), btn(i.skript ? 'Neues Skript' : 'Skript schreiben', () => frag(i, 'skript'), 'l')) : h('p', { class: 'z' }, 'Prüfen und Skript kannst du unter Konten einschalten.'),
    h('div', { class: 'zw' }, btn('Löschen', () => { entferne(i); zu(); malen(0); toast('Gelöscht', () => { D.ideen.unshift(i); sichere(i); malen(0); }); }, 'l'), btn('Schließen', zu, 'l'))];
}
function neuB(t) {
  const ta = h('textarea', { id: 'idee', rows: 4, placeholder: 'Was soll im Video passieren?', 'aria-label': 'Neue Idee' }); ta.value = entwurf; ta.addEventListener('input', () => (entwurf = ta.value));
  return [h('h2', {}, 'Neue Idee'), h('p', { class: 'z' }, 'Für ' + D.marken[S.m]), ta, eingabe('Link zum Trend (freiwillig)', 'nlink', { type: 'url', placeholder: 'https://' }), btn('Speichern', () => {
    const link = $('nlink').value.trim(), x = entwurf.trim() || (link && 'Trend ansehen und Idee ableiten'); if (!x) return ta.focus(); entwurf = '';
    const i = neu(x, link ? 'Trend' : 'Eigene Idee', { ...(link && { link }), ...(typeof t === 'string' && { datum: t }) }); malen(0); oeffne(() => detail(i));
  }), btn('Abbrechen', zu, 'l')];
}
const BRIEF = { ela: 'Türkischsprachiger Kinder- und Familienkanal mit der animierten kleinen Ela. Kurze, niedliche Alltagsszenen.', hs: 'Animierter Kurzvideo-Kanal mit den Figuren Hank und Sem.', ge: 'Deutschsprachige Kurzvideos über erstaunliche Fähigkeiten von Tieren.', ky: 'Türkischsprachige Kurzvideos über Erfindungen und wer sie gemacht hat.' };
async function frag(i, art) {
  if (busy[i.id]) return; busy[i.id] = art; const hier = blatt; neuBl();
  const eigen = ['ig', 'tt', 'yt'].map(p => { const l = mitZahl(D.beitraege.filter(x => x.m === i.m && x.p === p && x.status === 'online' && Date.now() - Date.parse(x.am) > 2 * 864e5)).sort((a, b) => b.v - a.v); if (l.length < 4) return ''; const z = x => '„' + x.t + '“ ' + x.v + (x.extra.skip != null ? ' (Skip ' + nf.format(x.extra.skip) + ' %)' : ''); return PN[p] + ': ' + l.length + ' Videos, Median ' + Math.round(median(l.map(x => x.v))) + ' Aufrufe. Beste: ' + l.slice(0, 3).map(z).join('; ') + '. Schwächste: ' + l.slice(-3).map(z).join('; ') + '.'; }).filter(Boolean).join('\n');
  const p = 'Du bist ein kritischer Social-Media-Stratege. Kanal: ' + D.marken[i.m] + '. ' + BRIEF[i.m] + '\nEigene Zahlen:\n' + (eigen || 'Noch zu wenige.') + '\n\nIdee: ' + i.titel + '\nPlattformen: ' + (i.pf || []).map(k => PN[k]).join(', ') + (i.link ? '\nVorbild (du kannst den Link nicht öffnen): ' + i.link : '') + '\n\n' + (art === 'check' ? 'Prüfe die Idee ehrlich. Antworte auf Deutsch in höchstens 120 Wörtern, ohne Markdown: erste Zeile Urteil (Stark, Mittel oder Schwach) mit einem Satz Begründung. Dann: größte Schwäche, bessere Version, erste zwei Sekunden. Trenne Zahlen von Vermutungen. Versprich keine Viralität.' : 'Schreibe das fertige Kurzvideo-Skript in der Sprache des Kanals, mit Zeitangaben, Bild und gesprochenem Text je Szene. Bei türkischem oder englischem Text die deutsche Übersetzung darunter. Ohne Markdown. Markiere Fakten, die vor der Produktion geprüft werden müssen.');
  try { i[art] = (await ruf('claude', 'POST', { prompt: p })).text; sichere(i); if (blatt !== hier) toast('Claude ist fertig'); } catch (e) { toast('Claude konnte nicht antworten. ' + e.message); }
  delete busy[i.id]; if (blatt === hier) neuBl(); if (S.t === 'ideen') malen(0);
}

function kontenV() {
  return [h('h2', {}, 'Konten von ' + D.marken[S.m]), Object.keys(PN).map(p => {
    const k = konto(p), an = D.bereit.includes(p);
    return h('section', { class: 'box' }, h('div', { class: 'kopf' }, h('span', { class: 'pl' }, svg(PI[p], 'pi'), h('h3', {}, PN[p])), h('span', { class: k && !k.trennung ? 'tag on' : 'z' }, k ? (k.trennung ? 'Zugang abgelaufen' : k.hand ? 'Von Hand' : 'Verbunden') : 'Nicht verbunden')),
      k ? [h('p', {}, (k.handle || k.name) + ' · ' + abo(k)), h('p', { class: 'z' }, sync[k.id] ? 'Holt gerade die Daten …' : k.stand ? 'Stand: ' + zeit(k.stand) : 'Noch nicht abgeholt'), k.fehler && h('p', { class: 'fehl' }, k.fehler),
        k.hand ? [h('div', { class: 'zw' }, btn('Zahlen nachtragen', () => oeffne(() => runde(k))), btn('Reel eintragen', () => oeffne(() => reelB(k)), 'l')), h('div', { class: 'zw' }, dateiKnopf('Datei laden'), btn('Entfernen', () => oeffne(() => trenne(k)), 'l'))] : h('div', { class: 'zw' }, k.trennung ? btn('Neu verbinden', () => verbinde(p)) : h('button', { class: 'b', type: 'button', disabled: sync[k.id] ? '' : null, on: () => holeKonto(k.id) }, 'Aktualisieren'), btn('Trennen', () => oeffne(() => trenne(k)), 'l'))]
        : an ? btn(PN[p] + ' verbinden', () => verbinde(p)) : btn(p === 'ig' ? 'Mit Meta-Zugang einrichten' : 'Einrichten', () => oeffne(() => einrichten(p)), p === 'ig' ? 'l' : ''),
      p === 'ig' && !k && btn('Ohne Facebook nutzen', () => oeffne(ohneMeta)),
      an && h('button', { class: 'link', type: 'button', css: 'text-align:left', on: () => oeffne(() => einrichten(p)) }, 'Entwicklerzugang ändern'));
  }),
  h('section', { class: 'box' }, h('div', { class: 'kopf' }, h('h3', {}, 'Claude'), h('span', { class: D.bereit.includes('claude') ? 'tag on' : 'z' }, D.bereit.includes('claude') ? 'Eingeschaltet' : 'Ausgeschaltet')), h('p', {}, 'Prüft Ideen und schreibt Skripte. Das kostet extra über dein Konto bei Anthropic und ist nicht im Claude-Abo enthalten.'), btn(D.bereit.includes('claude') ? 'Schlüssel ändern' : 'Einschalten', () => oeffne(claudeB), 'l')),
  btn('Abmelden', async () => { try { await ruf('abmelden', 'POST'); tor(); } catch (e) { melde(e); } }, 'l')];
}
// Instagram ohne Meta-Zugang: Datei laden, Reels eintragen, Zahlen nachtragen.
const handK = x => D.konten.find(k => k.marke === x.m && k.plattform === x.p)?.hand;
const zahlF = (l, id, v, p = {}) => { const e = eingabe(l, id, { inputmode: 'decimal', ...p }); e.lastChild.value = v ?? ''; return e; };
// „1.234“ sind Tausender, „8,2“ ist ein Komma.
const lesZ = id => { const t = $(id).value.trim(); if (!t) return null; const z = +t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); if (!Number.isFinite(z) || z < 0) { $(id).focus(); throw new Error('„' + t + '“ ist keine Zahl.'); } return z; };
async function tu(f, text) { try { await f(); await laden(); malen(0); toast(text); return true; } catch (e) { melde(e); } }
const kleinBild = async f => { const m = await createImageBitmap(f), c = document.createElement('canvas'); c.width = 180; c.height = 320; const s = Math.max(180 / m.width, 320 / m.height); c.getContext('2d').drawImage(m, (180 - m.width * s) / 2, (320 - m.height * s) / 2, m.width * s, m.height * s); return c.toDataURL('image/jpeg', 0.7); };
function zahlenB(x) {
  const F = [['views', 'Aufrufe', x.v], ['likes', 'Likes', x.l], ['kommentare', 'Kommentare', x.k], ['shares', 'Geteilt', x.sh], ['saves', 'Gespeichert', x.sa], ['schau', 'Im Schnitt geschaut (Sekunden)', x.extra.schau], ['skip', 'Übersprungen (%)', x.extra.skip], ['reich', 'Erreichte Konten', x.extra.reich]];
  return [h('h2', { css: 'overflow-wrap:anywhere' }, x.t), h('p', { class: 'z' }, 'In Instagram: Reel öffnen, dann „Insights ansehen“. Was du nicht weißt, lässt du leer.'), F.map(([k, l, v]) => zahlF(l, 'z-' + k, v == null ? '' : String(v).replace('.', ','))),
    btn('Speichern', async () => { if (await tu(() => ruf('zahlen/' + encodeURIComponent(x.id), 'PUT', Object.fromEntries(F.map(([k]) => [k, lesZ('z-' + k)]))), 'Gespeichert')) zu(); }),
    h('div', { class: 'zw' }, btn('Reel löschen', async () => { if (await tu(() => ruf('zahlen/' + encodeURIComponent(x.id), 'DELETE'), 'Aus der App gelöscht. Auf Instagram bleibt es.')) zu(); }, 'l'), btn('Schließen', zu, 'l'))];
}
function runde(k) {
  const l = D.beitraege.filter(b => b.m === k.marke && b.p === 'ig').slice(0, 12);
  return [h('h2', {}, 'Zahlen nachtragen'), h('p', { class: 'z' }, 'Die Aufrufe stehen in deinem Instagram-Profil auf jedem Reel. Leere Felder ändern nichts.'), zahlF('Follower (bisher ' + (k.follower ?? 'unbekannt') + ')', 'r-f'),
    h('div', {}, l.map((b, n) => h('div', { class: 'r' }, bild(b.b ? b.id : null), h('span', {}, h('b', {}, b.t), h('span', { class: 'z', css: 'display:block' }, kurz(b.tag) + (b.v == null ? '' : ', bisher ' + nf.format(b.v)))), h('input', { id: 'r-' + n, inputmode: 'numeric', autocomplete: 'off', placeholder: 'Aufrufe', 'aria-label': 'Aufrufe von ' + b.t, css: 'width:104px' })))),
    btn('Alle speichern', async () => { let n = 0; if (await tu(async () => { const w = l.map((b, i) => [b, lesZ('r-' + i)]).filter(x => x[1] != null), f = lesZ('r-f'); if (f != null) await ruf('hand', 'POST', { marke: k.marke, handle: k.name, follower: f }); for (const [b, v] of w) { await ruf('zahlen/' + encodeURIComponent(b.id), 'PUT', { views: v }); n++; } }, 'Gespeichert')) zu(); }), btn('Schließen', zu, 'l')];
}
function reelB(k) {
  return [h('h2', {}, 'Reel eintragen'), h('p', { class: 'z' }, 'In Instagram: Teilen, dann „Link kopieren“.'), eingabe('Link zum Reel', 'n-u', { type: 'url', placeholder: 'https://www.instagram.com/reel/…' }), eingabe('Titel', 'n-t', { autocapitalize: 'sentences' }),
    h('div', { class: 'zw' }, eingabe('Datum', 'n-d', { type: 'date', value: HEUTE(), max: HEUTE() }), eingabe('Uhrzeit', 'n-z', { type: 'time', value: '20:00' })), h('label', {}, h('span', { class: 'z' }, 'Bild (freiwillig, ein Screenshot reicht)'), h('input', { id: 'n-b', type: 'file', accept: 'image/*' })), zahlF('Aufrufe', 'n-v'), zahlF('Likes', 'n-l'),
    btn('Speichern', async () => { if (await tu(async () => { const t = $('n-t').value.trim(), f = $('n-b').files[0]; if (!t) { $('n-t').focus(); throw new Error('Trage einen Titel ein.'); } await ruf('hand', 'POST', { marke: k.marke, handle: k.name, beitraege: [{ url: $('n-u').value.trim(), titel: t, am: new Date($('n-d').value + 'T' + ($('n-z').value || '20:00')), views: lesZ('n-v'), likes: lesZ('n-l'), bild: f ? await kleinBild(f) : null }] }); }, 'Reel eingetragen')) zu(); }), btn('Schließen', zu, 'l')];
}
function dateiKnopf(t, c = 'l') {
  const e = h('input', { type: 'file', accept: '.json,application/json', class: 'vh', 'aria-label': t, tabindex: -1 }), marke = S.m;
  e.addEventListener('change', async () => {
    const f = e.files[0]; if (!f) return; let n = 0;
    await tu(async () => {
      let d; try { d = JSON.parse(await f.text()); } catch {}
      if (d?.art !== 'kanal-studio-instagram' || !Array.isArray(d.beitraege)) throw new Error('Das ist keine Instagram-Datei für diese App.');
      if (d.marke !== marke) throw new Error('Diese Datei gehört zu ' + (D.marken[d.marke] || 'einem anderen Kanal') + '. Wechsle zuerst den Kanal.');
      for (let i = 0; i < d.beitraege.length || !i; i += 20) { const x = d.beitraege.slice(i, i + 20); await ruf('hand', 'POST', { marke, handle: d.handle, follower: d.follower, beitraege: x }); n += x.length; }
    }, 'Datei geladen');
    if (n && $('dlg').open) zu(); e.value = '';
  });
  return h('div', { css: 'display:grid' }, btn(t, () => e.click(), c), e);
}
function ohneMeta() {
  const m = S.m;
  return [h('h2', {}, 'Instagram ohne Facebook'), h('p', {}, 'Du trägst deine Reels und Zahlen selbst ein oder lädst eine Datei. Alles erscheint in Kalender und Analyse, wird aber nicht von allein aktuell.'), dateiKnopf('Instagram-Datei laden', ''), h('p', { class: 'z' }, 'Oder ohne Datei beginnen:'), eingabe('Instagram-Name', 'h-n', { placeholder: 'elaswonderland' }), zahlF('Follower (freiwillig)', 'h-f'),
    btn('Konto anlegen', async () => { if (await tu(() => ruf('hand', 'POST', { marke: m, handle: $('h-n').value, follower: lesZ('h-f') }), 'Angelegt. Trage jetzt dein erstes Reel ein.')) zu(); }, 'l'), btn('Schließen', zu, 'l')];
}
async function verbinde(p) { try { location.href = (await ruf('verbinden', 'POST', { marke: S.m, plattform: p })).url; } catch (e) { melde(e); } }
async function holeKonto(id) { sync[id] = 1; if (S.t === 'konten') malen(0); let t; try { const r = await ruf('konten/' + encodeURIComponent(id), 'POST'); t = r.ok ? r.anzahl + ' Beiträge aktualisiert' : r.fehler; delete sync[id]; await laden(); } catch (e) { t = e.message; } delete sync[id]; if (D) malen(0); toast(t); }
function trenne(k) { return [h('h2', {}, PN[k.plattform] + ' trennen?'), h('p', {}, 'Die App löscht den Zugang und alle gespeicherten Zahlen von ' + (k.handle || k.name) + ', auch den Verlauf. Deine Ideen und deine Videos auf ' + PN[k.plattform] + ' bleiben.'), btn('Trennen und Zahlen löschen', async () => { try { await ruf('konten/' + encodeURIComponent(k.id), 'DELETE'); await laden(); zu(); malen(); } catch (e) { melde(e); } }), btn('Abbrechen', zu, 'l')]; }
const kopier = t => h('div', { class: 'kopier' }, h('code', {}, t), btn('Kopieren', async () => { try { await navigator.clipboard.writeText(t); toast('Kopiert'); } catch { toast('Halte den Text gedrückt, um ihn zu kopieren.'); } }, 'l'));
const HILFE = {
  yt: { link: 'https://console.cloud.google.com/', id: 'Client-ID', geheim: 'Clientschlüssel', s: ['Lege in der Google Cloud Console ein Projekt an.', 'Schalte dort „YouTube Data API v3“ und „YouTube Analytics API“ ein.', 'Richte den Zustimmungsbildschirm für externe Nutzer ein und veröffentliche die App. Sonst läuft der Zugang nach 7 Tagen ab.', 'Erstelle einen OAuth-Client vom Typ „Webanwendung“ und trage die Adresse unten als Weiterleitungs-URI ein.', 'Kopiere Client-ID und Clientschlüssel hierher. Ein Zugang reicht für alle Kanäle.'] },
  ig: { link: 'https://developers.facebook.com/apps/', id: 'Instagram-App-ID', geheim: 'Instagram-App-Geheimcode', s: ['Jedes Instagram-Konto muss ein Business- oder Creator-Konto sein.', 'Lege bei Meta for Developers eine App an und füge Instagram mit Instagram-Login hinzu.', 'Füge dort deine Instagram-Konten hinzu und nimm die Einladung in Instagram an.', 'Trage die Adresse unten beim Instagram-Login als Weiterleitungs-URI ein.', 'Kopiere die Instagram-App-ID und den Geheimcode hierher. Nimm die von Instagram, nicht die der Meta-App.'] },
  tt: { link: 'https://developers.tiktok.com/apps/', id: 'Client key', geheim: 'Client secret', s: ['Lege bei TikTok for Developers eine App an und öffne darin den Bereich „Sandbox“.', 'Füge „Login Kit“ und die Rechte user.info.basic, user.info.profile, user.info.stats und video.list hinzu.', 'Trage die Adresse unten als Redirect URI ein.', 'Füge deine TikTok-Konten als „Target users“ hinzu.', 'Kopiere Client key und Client secret der Sandbox hierher.'] },
};
function einrichten(p) {
  const H = HILFE[p];
  return [h('h2', {}, PN[p] + ' einrichten'), h('p', { class: 'z' }, 'Das machst du nur einmal für alle Kanäle.'), h('ol', {}, H.s.map(x => h('li', {}, x))), extern('Seite öffnen', H.link), h('div', {}, h('p', { class: 'z' }, 'Weiterleitungs-Adresse'), kopier(location.origin + '/auth/' + p)), h('div', {}, h('p', { class: 'z' }, 'Datenschutz und Nutzungsbedingungen, falls danach gefragt wird'), kopier(location.origin + '/datenschutz')),
    eingabe(H.id, 'aid'), eingabe(H.geheim, 'ageh', { type: 'password', autocomplete: 'new-password' }),
    btn('Speichern', async () => { try { await ruf('app/' + p, 'PUT', { id: $('aid').value, geheim: $('ageh').value }); await laden(); zu(); malen(0); toast('Gespeichert. Du kannst jetzt verbinden.'); } catch (e) { melde(e); } }),
    p === 'tt' && h('details', {}, h('summary', {}, 'TikTok verlangt eine Prüfdatei'), h('div', { css: 'display:grid;gap:12px;margin-top:12px' }, eingabe('Name der Datei', 'pn', { placeholder: 'tiktok….txt' }), eingabe('Inhalt der Datei', 'pi'), btn('Prüfdatei bereitstellen', async () => { try { await ruf('pruefdatei', 'PUT', { name: $('pn').value.trim(), inhalt: $('pi').value.trim() }); toast('Die Datei ist jetzt abrufbar.'); } catch (e) { melde(e); } }, 'l'))),
    btn('Schließen', zu, 'l')];
}
function claudeB() { return [h('h2', {}, 'Claude einschalten'), h('p', {}, 'Lege in der Claude Console einen API-Schlüssel an und setze dort am besten gleich ein Ausgabenlimit.'), extern('Claude Console öffnen', 'https://platform.claude.com/'), eingabe('API-Schlüssel', 'ck', { type: 'password', autocomplete: 'new-password' }), btn('Speichern', async () => { const key = $('ck').value.trim(); if (!key) return $('ck').focus(); try { const r = await ruf('claude', 'PUT', { key }); await laden(); zu(); malen(0); toast('Eingeschaltet mit ' + r.name); } catch (e) { melde(e); } }), D.bereit.includes('claude') && btn('Ausschalten', async () => { try { await ruf('claude', 'PUT', {}); await laden(); zu(); malen(0); } catch (e) { melde(e); } }, 'l'), btn('Schließen', zu, 'l')]; }

function wechsel() { return [h('h2', {}, 'Kanal wechseln'), h('div', {}, Object.keys(D.marken).map(k => h('button', { class: 'r', type: 'button', on: () => { S.m = k; S.p = 'alle'; tag = mon = null; zu(); geh(S.t); } }, avatar(k), h('span', {}, h('b', {}, D.marken[k]), konten(k).length ? pis(konten(k).map(x => x.plattform)) : h('span', { class: 'z' }, 'Noch nicht verbunden')), k === S.m && h('span', { class: 'tag' }, 'Ausgewählt')))), btn('Schließen', zu, 'l')]; }
function oeffne(f) { blatt = f; neuBl(); if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; }
function neuBl() { if (blatt) $('bl').replaceChildren(...h('div', {}, blatt()).childNodes); }
function zu() { $('dlg').close(); }
$('dlg').addEventListener('close', () => { if (!$('dlg').open) blatt = null; }); $('dlg').addEventListener('click', e => { if (e.target === $('dlg')) zu(); });

const V = { heute, plan, analyse, ideen, konten: kontenV };
function geh(t) { $('toast').className = ''; S.t = t; wahlBar = null; merk(); malen(); }
function malen(oben = 1) {
  const k = S.p === 'alle' ? null : konto(S.p), st = Math.max(0, ...konten().map(x => x.stand));
  $('kopf').replaceChildren(h('button', { class: 'kan', type: 'button', 'aria-label': D.marken[S.m] + ', Kanal wechseln', on: () => oeffne(wechsel) }, avatar(S.m), h('span', {}, h('b', {}, D.marken[S.m]), h('span', { class: 'z' }, S.p === 'alle' ? (st ? 'Zahlen vom ' + zeit(st) : 'Noch nicht verbunden') : k ? (k.handle || k.name) + ' · ' + abo(k) : 'Nicht verbunden')), svg(IK.ab, 'pi')),
    S.t === 'ideen' || S.t === 'konten' ? '' : h('div', { class: 'tabs', role: 'group', 'aria-label': 'Plattform' }, ['alle', 'ig', 'tt', 'yt'].map(x => chip(S.p === x, () => { S.p = x; wahlBar = null; merk(); malen(); }, x !== 'alle' && svg(PI[x], 'pi'), PN[x] || 'Alle'))));
  $('nav').replaceChildren(...[['heute', 'Start'], ['plan', 'Kalender'], ['analyse', 'Analyse'], ['ideen', 'Ideen'], ['konten', 'Konten']].map(([x, n]) => h('button', { type: 'button', 'aria-current': x === S.t ? 'page' : null, on: () => geh(x) }, svg(IK[x]), n)));
  const m = $('haupt'), y = m.scrollTop; $('v').replaceChildren(...h('div', {}, V[S.t]()).childNodes); m.scrollTop = oben ? 0 : y;
}
function tor(text) {
  if ($('dlg').open) zu(); $('app').hidden = true; $('tor').hidden = false;
  if (text) return $('tor').replaceChildren(h('h1', {}, 'Kanal-Studio'), h('p', {}, text), btn('Noch einmal versuchen', start));
  const f = h('form', { css: 'display:grid;gap:14px' }, h('h1', { css: 'margin:0' }, 'Kanal-Studio'), h('input', { type: 'text', name: 'username', value: 'kanal-studio', autocomplete: 'username', class: 'vh', tabindex: -1, 'aria-hidden': 'true' }), h('label', {}, h('span', { class: 'z' }, 'Passwort'), h('input', { type: 'password', id: 'pw', autocomplete: 'current-password' })), h('p', { id: 'pwf', role: 'alert' }), h('button', { class: 'b' }, 'Anmelden'));
  f.addEventListener('submit', async e => { e.preventDefault(); try { await ruf('anmelden', 'POST', { passwort: $('pw').value }); start(); } catch (x) { $('pwf').textContent = x.message; } });
  $('tor').replaceChildren(f); $('pw').focus();
}
async function start() {
  try { await laden(); } catch (e) { if (e.einrichten) return tor('Es fehlt noch das Passwort. Lege in Cloudflare bei dieser App das Secret APP_PASSWORT mit mindestens 16 Zeichen an.'); if (!$('pw')) tor(e.message); return; }
  const q = new URLSearchParams(location.search);
  if (q.has('t')) { S.t = 'konten'; if (D.marken[q.get('m')]) S.m = q.get('m'); S.p = 'alle'; merk(); history.replaceState(null, '', '/'); }
  if (!V[S.t]) S.t = 'heute';
  $('tor').hidden = true; $('app').hidden = false; malen();
  if (q.get('fehler')) oeffne(() => [h('h2', {}, 'Verbindung nicht geklappt'), h('p', { class: 'fehl' }, q.get('fehler')), btn('Schließen', zu)]);
  if (D.konten.some(k => k.id === q.get('neu'))) holeKonto(q.get('neu'));
}
document.addEventListener('visibilitychange', async () => { if (document.visibilityState !== 'visible' || !D || $('app').hidden || Date.now() - geladen < 6e4 || $('dlg').open) return; try { await laden(); if (!$('dlg').open) malen(0); } catch {} });
start();
