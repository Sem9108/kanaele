import { MARKEN, bereit, app, speichern, abrufen, naechstes, zugangFuer, vonHand, zahlenVonHand } from './daten.js';
import { plattformen } from './plattformen.js';
import { gleich, cookieBauen, cookieGueltig, zu, auf, b64 } from './sicher.js';

const KEKS = '__Host-studio';
const json = (d, status = 200, kopf = {}) => Response.json(d, { status, headers: { 'cache-control': 'no-store', ...kopf } });
const fehler = (t, status = 400) => json({ fehler: t }, status);
const keks = (w, sek) => `${KEKS}=${w}; Path=/; Max-Age=${sek}; HttpOnly; Secure; SameSite=Lax`;
const lies = req => (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(KEKS + '='))?.slice(KEKS.length + 1);
const zurueck = (o, q) => new Response(null, { status: 303, headers: { location: o + '/?' + new URLSearchParams(q), 'referrer-policy': 'no-referrer' } });
const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

async function anmelden(req, env) {
  const ip = req.headers.get('cf-connecting-ip') || 'lokal', jetzt = Date.now();
  const v = await env.DB.prepare('SELECT n FROM versuche WHERE ip=? AND bis>?').bind(ip, jetzt).first();
  if (v?.n >= 10) return fehler('Zu viele Versuche. Warte 15 Minuten.', 429);
  const { passwort } = await req.json();
  if (!(await gleich(passwort ?? '', env.APP_PASSWORT))) {
    await env.DB.prepare('INSERT INTO versuche VALUES (?1,1,?2) ON CONFLICT(ip) DO UPDATE SET n=CASE WHEN bis>?3 THEN n+1 ELSE 1 END, bis=?2').bind(ip, jetzt + 9e5, jetzt).run();
    return fehler('Das Passwort stimmt nicht.', 401);
  }
  await env.DB.prepare('DELETE FROM versuche WHERE ip=? OR bis<?').bind(ip, jetzt).run();
  return json({ ok: true }, 200, { 'set-cookie': keks(await cookieBauen(env.APP_PASSWORT), 90 * 86400) });
}

// Rückkehr von der Plattform. Gültig nur mit dem Einmal-Schlüssel, den der angemeldete Nutzer beim Start bekam.
// Kein Cookie nötig: Eine App auf dem iPhone-Startbildschirm öffnet die Anmeldung in einem eigenen Fenster.
async function rueckkehr(url, env, p) {
  const z = await env.DB.prepare('DELETE FROM zustand WHERE s=? AND plattform=? RETURNING *').bind(url.searchParams.get('state') || '', p).first();
  if (!z || z.bis < Date.now()) return zurueck(url.origin, { t: 'konten', fehler: 'Die Anmeldung ist abgelaufen. Bitte noch einmal verbinden.' });
  const q = { t: 'konten', m: z.marke };
  const code = url.searchParams.get('code');
  if (!code) return zurueck(url.origin, { ...q, fehler: 'Die Verbindung wurde abgebrochen.' });
  try {
    const zugang = await plattformen[p].tausch(await app(env, p), url.origin + url.pathname, code);
    return zurueck(url.origin, { ...q, neu: await speichern(env, z.marke, p, zugang) });
  } catch (e) { return zurueck(url.origin, { ...q, fehler: String(e.message).slice(0, 300) }); }
}

async function alles(env) {
  const [k, b, i, e, f, s] = await env.DB.batch([
    env.DB.prepare('SELECT id,marke,plattform,name,handle,url,follower,stand,fehler,trennung,zugang IS NULL AS hand,bild IS NOT NULL AS hatBild FROM konten'),
    env.DB.prepare('SELECT b.id,k.marke m,k.plattform p,b.titel,b.url u,b.am,b.status,b.sek,b.views v,b.likes l,b.kommentare k,b.shares sh,b.saves sa,b.extra,b.bild IS NOT NULL AS b FROM beitraege b JOIN konten k ON k.id=b.konto ORDER BY b.am DESC'),
    env.DB.prepare('SELECT daten FROM ideen ORDER BY neu DESC'),
    env.DB.prepare('SELECT id,antwort FROM entscheidungen'),
    env.DB.prepare("SELECT konto,tag,anzahl FROM follower WHERE tag>=date('now','-35 days') ORDER BY tag"),
    env.DB.prepare("SELECT k FROM einstellungen WHERE k LIKE 'app_%' OR k='claude'"),
  ]);
  return json({
    marken: MARKEN, konten: k.results, beitraege: b.results.map(x => ({ ...x, extra: JSON.parse(x.extra || '{}') })), ideen: i.results.map(x => JSON.parse(x.daten)),
    entscheidungen: Object.fromEntries(e.results.map(x => [x.id, x.antwort])), follower: f.results, bereit: s.results.map(x => x.k.replace('app_', '')),
  });
}

async function bildHolen(env, id) {
  const r = id.startsWith('konto-') ? await env.DB.prepare('SELECT bild FROM konten WHERE id=?').bind(id.slice(6)).first() : await env.DB.prepare('SELECT bild FROM beitraege WHERE id=?').bind(id).first();
  if (r?.bild?.startsWith('data:image/jpeg;base64,')) return new Response(Uint8Array.from(atob(r.bild.slice(23)), c => c.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });
  if (!r?.bild?.startsWith('https://')) return new Response(null, { status: 404 });
  const a = await fetch(r.bild, { signal: AbortSignal.timeout(15000) }).catch(() => null), art = a?.headers.get('content-type') || '';
  if (!a?.ok || !/^image\/(jpeg|png|webp|gif|heic|avif)/.test(art)) return new Response(null, { status: 404 });
  return new Response(a.body, { headers: { 'content-type': art, 'cache-control': 'private, max-age=604800', 'x-content-type-options': 'nosniff' } });
}

async function api(req, env, url) {
  const pfad = url.pathname.slice(5).split('/').map(decodeURIComponent), [was, id] = pfad, m = req.method;
  const koerper = async () => { const t = await req.text(); if (t.length > (was === 'hand' ? 15e5 : 3e5)) throw new Error('Die Eingabe ist zu groß.'); return JSON.parse(t || '{}'); };
  const db = env.DB;

  if (was === 'alles' && m === 'GET') return alles(env);
  if (was === 'abmelden' && m === 'POST') return json({ ok: true }, 200, { 'set-cookie': keks('', 0) });

  if (was === 'app' && plattformen[id] && m === 'PUT') {
    const k = await koerper(), a = { id: String(k.id || '').trim(), geheim: String(k.geheim || '').trim() };
    if (!a.id || !a.geheim) return fehler('Trage beide Felder ein.');
    await db.prepare('INSERT OR REPLACE INTO einstellungen VALUES (?,?)').bind('app_' + id, await zu(env.APP_PASSWORT, JSON.stringify(a))).run();
    return json({ ok: true });
  }
  if (was === 'pruefdatei' && m === 'PUT') {
    const { name, inhalt } = await koerper();
    if (!/^[\w-]{1,120}\.txt$/.test(name || '') || !/^[\w=.:\- ]{1,300}$/.test(inhalt || '')) return fehler('Name (endet auf .txt) oder Inhalt der Datei passt nicht.');
    await db.prepare("INSERT OR REPLACE INTO einstellungen VALUES ('pruefdatei',?)").bind(JSON.stringify({ name, inhalt })).run();
    return json({ ok: true });
  }
  if (was === 'verbinden' && m === 'POST') {
    const { marke, plattform: p } = await koerper(), a = plattformen[p] && (await app(env, p));
    if (!Object.hasOwn(MARKEN, marke) || !a) return fehler('Trage zuerst den Entwicklerzugang ein.');
    const s = b64(crypto.getRandomValues(new Uint8Array(24)));
    await db.batch([db.prepare('DELETE FROM zustand WHERE bis<?').bind(Date.now()), db.prepare('INSERT INTO zustand VALUES (?,?,?,?)').bind(s, marke, p, Date.now() + 9e5)]);
    return json({ url: plattformen[p].anmeldung(a, url.origin + '/auth/' + p, s) });
  }
  if (was === 'konten') {
    const k = await db.prepare('SELECT * FROM konten WHERE id=?').bind(id || '').first();
    if (!k) return fehler('Dieses Konto gibt es nicht.', 404);
    if (m === 'POST') return k.zugang ? json(await abrufen(env, k)) : fehler('Dieses Konto pflegst du von Hand.');
    if (m === 'DELETE') {
      try { await plattformen[k.plattform].widerrufen?.(JSON.parse(await auf(env.APP_PASSWORT, k.zugang))); } catch {}
      await db.batch([
        db.prepare('DELETE FROM verlauf WHERE beitrag IN (SELECT id FROM beitraege WHERE konto=?)').bind(id), db.prepare('DELETE FROM beitraege WHERE konto=?').bind(id),
        db.prepare('DELETE FROM follower WHERE konto=?').bind(id), db.prepare('DELETE FROM konten WHERE id=?').bind(id),
      ]);
      return json({ ok: true });
    }
  }
  if (was === 'hand' && m === 'POST') return json(await vonHand(env, await koerper()));
  if (was === 'zahlen' && id && m === 'PUT') { await zahlenVonHand(env, id, await koerper()); return json({ ok: true }); }
  if (was === 'zahlen' && id && m === 'DELETE') {
    const r = await db.prepare('DELETE FROM beitraege WHERE id=? AND konto IN (SELECT id FROM konten WHERE zugang IS NULL) RETURNING id').bind(id).first();
    if (!r) return fehler('Dieser Beitrag lässt sich hier nicht löschen.');
    await db.prepare('DELETE FROM verlauf WHERE beitrag=?').bind(id).run();
    return json({ ok: true });
  }
  if (was === 'kurve' && m === 'GET') {
    const k = await db.prepare("SELECT k.*, b.ext AS video FROM beitraege b JOIN konten k ON k.id=b.konto WHERE b.id=? AND k.plattform='yt'").bind(id || '').first();
    if (!k) return fehler('Für dieses Video gibt es keine Kurve.', 404);
    return json({ kurve: await plattformen.yt.kurve((await zugangFuer(env, k)).token, k.video) });
  }
  if (was === 'verlauf' && m === 'GET') return json({ verlauf: (await db.prepare('SELECT tag,views FROM verlauf WHERE beitrag=? ORDER BY tag').bind(id || '').all()).results });
  if (was === 'ideen' && /^[\w-]{1,60}$/.test(id || '')) {
    if (m === 'PUT') {
      const d = await koerper();
      if (!Object.hasOwn(MARKEN, d.m) || !d.titel) return fehler('Die Idee ist unvollständig.');
      await db.prepare('INSERT INTO ideen VALUES (?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET daten=excluded.daten').bind(id, d.m, JSON.stringify({ ...d, id }), Date.now()).run();
      return json({ ok: true });
    }
    if (m === 'DELETE') { await db.prepare('DELETE FROM ideen WHERE id=?').bind(id).run(); return json({ ok: true }); }
    if (m === 'GET' && pfad[2] === 'termin.ics') {
      const i = JSON.parse((await db.prepare('SELECT daten FROM ideen WHERE id=?').bind(id).first())?.daten || '{}');
      if (!i.datum) return fehler('Diese Idee hat keinen Termin.', 404);
      const t = i.datum.replace(/-/g, '') + 'T' + (i.zeit || '20:00').replace(':', '') + '00';
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kanal-Studio//DE', 'BEGIN:VEVENT', 'UID:' + id + '@kanal-studio', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + t, 'DURATION:PT15M',
        'SUMMARY:' + icsText('Posten: ' + i.titel.slice(0, 80)), 'DESCRIPTION:' + icsText(MARKEN[i.m] + '\n' + (i.skript || '').slice(0, 1500)), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Jetzt posten', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
      return new Response(ics, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="termin.ics"', 'cache-control': 'no-store' } });
    }
  }
  if (was === 'entscheidungen' && id && m === 'PUT') {
    const { marke, antwort } = await koerper();
    if (!Object.hasOwn(MARKEN, marke)) return fehler('Unbekannter Kanal.');
    if (antwort) await db.prepare('INSERT OR REPLACE INTO entscheidungen VALUES (?,?,?,?)').bind(id, marke, String(antwort).slice(0, 100), Date.now()).run();
    else await db.prepare('DELETE FROM entscheidungen WHERE id=?').bind(id).run();
    return json({ ok: true });
  }
  if (was === 'claude') {
    const { modelle, fragen } = await import('./claude.js');
    if (m === 'PUT') {
      const { key, model } = await koerper();
      if (!key) { await db.prepare("DELETE FROM einstellungen WHERE k='claude'").run(); return json({ ok: true }); }
      const l = await modelle(key.trim()), wahl = l.find(x => x.id === model)?.id || l.find(x => x.id.includes('opus'))?.id || l[0]?.id;
      await db.prepare("INSERT OR REPLACE INTO einstellungen VALUES ('claude',?)").bind(await zu(env.APP_PASSWORT, JSON.stringify({ key: key.trim(), model: wahl }))).run();
      return json({ ok: true, name: l.find(x => x.id === wahl)?.name });
    }
    const r = await db.prepare("SELECT v FROM einstellungen WHERE k='claude'").first();
    if (!r) return fehler('Trage zuerst unter Konten einen Claude-Schlüssel ein.');
    const c = JSON.parse(await auf(env.APP_PASSWORT, r.v));
    if (m === 'POST') {
      const { prompt } = await koerper();
      if (!prompt || prompt.length > 20000) return fehler('Die Frage ist leer oder zu lang.');
      return json({ text: await fragen(c.key, c.model, prompt) });
    }
  }
  return fehler('Das gibt es nicht.', 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), pw = env.APP_PASSWORT, p = url.pathname;
    try {
      if (!pw || pw.length < 16) return p.startsWith('/api/') ? json({ einrichten: true }, 503) : new Response('Es fehlt noch das Secret APP_PASSWORT mit mindestens 16 Zeichen.', { status: 503 });
      await bereit(env.DB);
      if (p.startsWith('/auth/') && plattformen[p.slice(6)] && req.method === 'GET') return await rueckkehr(url, env, p.slice(6));
      if (/^\/[\w-]+\.txt$/.test(p)) {
        const r = await env.DB.prepare("SELECT v FROM einstellungen WHERE k='pruefdatei'").first(), d = r && JSON.parse(r.v);
        return d && '/' + d.name === p ? new Response(d.inhalt, { headers: { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff' } }) : new Response('Nicht gefunden', { status: 404 });
      }
      const intern = p.startsWith('/api/') || p.startsWith('/bild/');
      if (!intern) return new Response('Nicht gefunden', { status: 404 });
      // Schreibende Aufrufe nur von der App selbst.
      if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) return fehler('Nicht erlaubt.', 403);
      if (p === '/api/anmelden' && req.method === 'POST') return await anmelden(req, env);
      if (!(await cookieGueltig(pw, lies(req)))) return fehler('Bitte anmelden.', 401);
      if (p.startsWith('/bild/')) return await bildHolen(env, decodeURIComponent(p.slice(6)));
      return await api(req, env, url);
    } catch (e) {
      console.error(e.message);
      return fehler(e.message || 'Da ist etwas schiefgegangen.', 500);
    }
  },
  async scheduled(_, env) {
    if (!env.APP_PASSWORT || env.APP_PASSWORT.length < 16) return;
    await bereit(env.DB);
    await naechstes(env);
  },
};
