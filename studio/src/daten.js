import { plattformen, NeuVerbinden } from './plattformen.js';
import { zu, auf } from './sicher.js';

export const MARKEN = { ela: "Ela's Wonderland", hs: 'Hank and Sem', ge: 'Genial erschaffen', ky: 'Kim Yarati' };
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS einstellungen (k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID',
  `CREATE TABLE IF NOT EXISTS konten (id TEXT PRIMARY KEY, marke TEXT NOT NULL, plattform TEXT NOT NULL, ext TEXT NOT NULL, name TEXT, handle TEXT, bild TEXT, url TEXT, follower INTEGER,
    zugang TEXT, bis INTEGER, stand INTEGER DEFAULT 0, versuch INTEGER DEFAULT 0, fehler TEXT, trennung INTEGER DEFAULT 0) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS beitraege (id TEXT PRIMARY KEY, konto TEXT NOT NULL, ext TEXT NOT NULL, titel TEXT, url TEXT, bild TEXT, am TEXT, status TEXT, sek INTEGER,
    views INTEGER, likes INTEGER, kommentare INTEGER, shares INTEGER, saves INTEGER, extra TEXT, lauf INTEGER) WITHOUT ROWID`,
  'CREATE TABLE IF NOT EXISTS verlauf (beitrag TEXT, tag TEXT, views INTEGER, likes INTEGER, PRIMARY KEY (beitrag, tag)) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS follower (konto TEXT, tag TEXT, anzahl INTEGER, PRIMARY KEY (konto, tag)) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS ideen (id TEXT PRIMARY KEY, marke TEXT NOT NULL, daten TEXT NOT NULL, neu INTEGER) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS entscheidungen (id TEXT PRIMARY KEY, marke TEXT NOT NULL, antwort TEXT, am INTEGER) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS zustand (s TEXT PRIMARY KEY, marke TEXT, plattform TEXT, bis INTEGER) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS versuche (ip TEXT PRIMARY KEY, n INTEGER, bis INTEGER) WITHOUT ROWID',
];
let da = null;
export function bereit(db) {
  return (da ??= db.prepare("SELECT v FROM einstellungen WHERE k='schema'").first()
    .then(r => { if (r?.v !== '1') throw 0; })
    .catch(() => db.batch([...SCHEMA.map(s => db.prepare(s)), db.prepare("INSERT OR REPLACE INTO einstellungen VALUES ('schema','1')")]))
    .catch(e => { da = null; throw e; }));
}

export async function app(env, p) {
  const r = await env.DB.prepare('SELECT v FROM einstellungen WHERE k=?').bind('app_' + p).first();
  if (!r) return null;
  try { return JSON.parse(await auf(env.APP_PASSWORT, r.v)); } catch { return null; }
}

export async function speichern(env, marke, p, zugang) {
  const prof = await plattformen[p].profil(zugang.token), id = p + ':' + prof.ext;
  const alt = await env.DB.prepare('SELECT marke FROM konten WHERE id=?').bind(id).first();
  if (alt && alt.marke !== marke) throw new Error('„' + prof.name + '“ ist schon bei ' + MARKEN[alt.marke] + ' verbunden.');
  const anderes = await env.DB.prepare('SELECT name FROM konten WHERE marke=? AND plattform=? AND id<>?').bind(marke, p, id).first();
  if (anderes) throw new Error('Bei ' + MARKEN[marke] + ' ist schon „' + anderes.name + '“ verbunden. Trenne es zuerst.');
  await env.DB.prepare(`INSERT INTO konten (id,marke,plattform,ext,name,handle,bild,url,follower,zugang,bis) VALUES (?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET zugang=excluded.zugang, bis=excluded.bis, fehler=NULL, trennung=0, stand=0, versuch=0`)
    .bind(id, marke, p, prof.ext, prof.name, prof.handle, prof.bild || null, prof.url, prof.follower ?? null, await zu(env.APP_PASSWORT, JSON.stringify(zugang)), zugang.bis).run();
  return id;
}

export async function zugangFuer(env, k) {
  let z;
  try { z = JSON.parse(await auf(env.APP_PASSWORT, k.zugang)); } catch { throw new NeuVerbinden('Das App-Passwort wurde geändert.'); }
  const a = await app(env, k.plattform);
  if (!a) throw new Error('Der Entwicklerzugang fehlt.');
  const neu = await plattformen[k.plattform].erneuern(a, z);
  if (neu) { z = neu; await env.DB.prepare('UPDATE konten SET zugang=?, bis=? WHERE id=?').bind(await zu(env.APP_PASSWORT, JSON.stringify(z)), z.bis, k.id).run(); }
  return z;
}

// Konten ohne Schnittstelle: Beiträge und Zahlen kommen aus einer Datei oder von Hand (zugang bleibt leer).
const zahl = x => (x == null || x === '' || !Number.isFinite(+x) || +x < 0 ? null : +x);
const ganz = x => { const z = zahl(x); return z == null ? null : Math.round(z); };
export function pruefe(b) {
  const u = /^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:reels?|p|tv)\/([\w-]{5,40})/.exec(b.url || ''), am = Date.parse(b.am);
  if (!u) throw new Error('Das ist kein Link zu einem Instagram-Beitrag.');
  if (!Number.isFinite(am)) throw new Error('Das Datum fehlt.');
  if (b.bild && !(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.bild) && b.bild.length < 1e5)) throw new Error('Ein Bild passt nicht.');
  const e = Object.fromEntries(['schau', 'ges', 'skip', 'reich'].map(k => [k, zahl(b.extra?.[k])]).filter(x => x[1] != null));
  return { ext: u[1], url: 'https://www.instagram.com/reel/' + u[1] + '/', titel: String(b.titel || 'Ohne Titel').slice(0, 2200), bild: b.bild || null, am: new Date(am).toISOString(), sek: ganz(b.sek),
    views: ganz(b.views), likes: ganz(b.likes), kommentare: ganz(b.kommentare), shares: ganz(b.shares), saves: ganz(b.saves), extra: Object.keys(e).length ? JSON.stringify(e) : null };
}
export async function vonHand(env, { marke, handle, follower, beitraege = [] }) {
  const db = env.DB, name = String(handle || '').trim().replace(/^@/, '').toLowerCase(), id = 'ig:hand-' + name, jetzt = Date.now(), tag = new Date().toISOString().slice(0, 10);
  if (!Object.hasOwn(MARKEN, marke) || !/^[\w.]{1,30}$/.test(name)) throw new Error('Trage den Instagram-Namen ein, zum Beispiel elaswonderland.');
  if (!Array.isArray(beitraege) || beitraege.length > 50) throw new Error('Zu viele Beiträge auf einmal.');
  const da = (await db.prepare("SELECT id,marke,name FROM konten WHERE plattform='ig' AND (marke=? OR id=?)").bind(marke, id).all()).results;
  const fremd = da.find(k => k.marke !== marke), anderes = da.find(k => k.marke === marke && k.id !== id);
  if (fremd) throw new Error('„' + name + '“ gehört schon zu ' + MARKEN[fremd.marke] + '.');
  if (anderes) throw new Error('Bei ' + MARKEN[marke] + ' ist schon „' + anderes.name + '“ eingetragen. Trenne es zuerst.');
  const l = beitraege.map(pruefe), w = x => "json_extract(value,'$." + x + "')", f = ganz(follower);
  await db.batch([
    db.prepare(`INSERT INTO konten (id,marke,plattform,ext,name,handle,url,follower,stand) VALUES (?1,?2,'ig',?3,?3,'@'||?3,'https://www.instagram.com/'||?3||'/',?4,?5)
      ON CONFLICT(id) DO UPDATE SET follower=COALESCE(excluded.follower,follower), stand=excluded.stand`).bind(id, marke, name, f, jetzt),
    db.prepare(`INSERT INTO beitraege SELECT 'ig:'||${w('ext')}, ?1, ${w('ext')}, ${w('titel')}, ${w('url')}, ${w('bild')}, ${w('am')}, 'online', ${w('sek')}, ${w('views')}, ${w('likes')}, ${w('kommentare')}, ${w('shares')}, ${w('saves')}, ${w('extra')}, ?2
      FROM json_each(?3) WHERE true ON CONFLICT(id) DO UPDATE SET titel=excluded.titel, bild=COALESCE(excluded.bild,bild), am=excluded.am, sek=COALESCE(excluded.sek,sek), views=COALESCE(excluded.views,views), likes=COALESCE(excluded.likes,likes),
      kommentare=COALESCE(excluded.kommentare,kommentare), shares=COALESCE(excluded.shares,shares), saves=COALESCE(excluded.saves,saves), extra=COALESCE(excluded.extra,extra), lauf=excluded.lauf WHERE beitraege.konto=excluded.konto`).bind(id, jetzt, JSON.stringify(l)),
    db.prepare("INSERT INTO verlauf SELECT id, ?2, views, likes FROM beitraege WHERE konto=?1 AND lauf=?3 AND views IS NOT NULL ON CONFLICT DO UPDATE SET views=excluded.views, likes=excluded.likes").bind(id, tag, jetzt),
    db.prepare('INSERT INTO follower SELECT ?1,?2,?3 WHERE ?3 IS NOT NULL ON CONFLICT DO UPDATE SET anzahl=excluded.anzahl').bind(id, tag, f),
  ]);
  return { id, anzahl: l.length };
}
export async function zahlenVonHand(env, id, z) {
  const db = env.DB, b = await db.prepare('SELECT b.konto, b.extra FROM beitraege b JOIN konten k ON k.id=b.konto WHERE b.id=? AND k.zugang IS NULL').bind(id).first();
  if (!b) throw new Error('Diese Zahlen kommen automatisch und lassen sich nicht ändern.');
  // Nur mitgeschickte Felder ändern sich. Ein leeres Feld löscht den Wert.
  const f = ['views', 'likes', 'kommentare', 'shares', 'saves'].filter(k => k in z), e = JSON.parse(b.extra || '{}'), tag = new Date().toISOString().slice(0, 10);
  for (const k of ['schau', 'skip', 'reich']) if (k in z) { const x = zahl(z[k]); if (x == null) delete e[k]; else e[k] = x; }
  await db.batch([
    db.prepare('UPDATE beitraege SET ' + f.map(k => k + '=?,').join('') + 'extra=? WHERE id=?').bind(...f.map(k => ganz(z[k])), JSON.stringify(e), id),
    db.prepare('INSERT INTO verlauf SELECT id, ?2, views, likes FROM beitraege WHERE id=?1 AND views IS NOT NULL ON CONFLICT DO UPDATE SET views=excluded.views, likes=excluded.likes').bind(id, tag),
    db.prepare('UPDATE konten SET stand=? WHERE id=?').bind(Date.now(), b.konto),
  ]);
}

export async function abrufen(env, k) {
  const db = env.DB, jetzt = Date.now(), tag = new Date().toISOString().slice(0, 10), pf = plattformen[k.plattform];
  try {
    const z = await zugangFuer(env, k), prof = await pf.profil(z.token);
    const bekannt = new Map(k.plattform === 'ig' ? (await db.prepare("SELECT ext, json_extract(extra,'$.stand') s FROM beitraege WHERE konto=?").bind(k.id).all()).results.map(r => [r.ext, r.s]) : []);
    const { liste, hinweis } = await pf.beitraege(z.token, prof, bekannt), js = JSON.stringify(liste);
    const w = x => "json_extract(value,'$." + x + "')";
    // Fehlende Einzelwerte (Instagram liest nicht jedes Mal alle) überschreiben nichts.
    await db.batch([
      db.prepare(`INSERT INTO beitraege SELECT ?1||':'||${w('ext')}, ?2, ${w('ext')}, ${w('titel')}, ${w('url')}, ${w('bild')}, ${w('am')}, ${w('status')}, ${w('sek')}, ${w('views')}, ${w('likes')}, ${w('kommentare')}, ${w('shares')}, ${w('saves')}, ${w('extra')}, ?3
        FROM json_each(?4) WHERE true ON CONFLICT(id) DO UPDATE SET titel=excluded.titel, url=excluded.url, bild=COALESCE(excluded.bild,bild), am=excluded.am, status=excluded.status, sek=COALESCE(excluded.sek,sek), views=COALESCE(excluded.views,views),
        likes=COALESCE(excluded.likes,likes), kommentare=COALESCE(excluded.kommentare,kommentare), shares=COALESCE(excluded.shares,shares), saves=COALESCE(excluded.saves,saves), extra=COALESCE(excluded.extra,extra), lauf=excluded.lauf`).bind(k.plattform, k.id, jetzt, js),
      // Nicht mehr gelieferte Beiträge sind gelöscht. Ältere als die Abrufgrenze bleiben stehen.
      db.prepare("DELETE FROM beitraege WHERE konto=?1 AND lauf<?2 AND am>=(SELECT MIN(am) FROM beitraege WHERE konto=?1 AND lauf=?2)").bind(k.id, jetzt),
      db.prepare("INSERT INTO verlauf SELECT id, ?2, views, likes FROM beitraege WHERE konto=?1 AND status='online' AND views IS NOT NULL AND am>=date('now','-60 days') ON CONFLICT DO UPDATE SET views=excluded.views, likes=excluded.likes").bind(k.id, tag),
      db.prepare('INSERT INTO follower SELECT ?1,?2,?3 WHERE ?3 IS NOT NULL ON CONFLICT DO UPDATE SET anzahl=excluded.anzahl').bind(k.id, tag, prof.follower ?? null),
      db.prepare('UPDATE konten SET name=?, handle=?, bild=?, url=?, follower=?, stand=?, versuch=?, fehler=?, trennung=0 WHERE id=?').bind(prof.name, prof.handle, prof.bild || null, prof.url, prof.follower ?? null, jetzt, jetzt, hinweis, k.id),
    ]);
    return { ok: true, anzahl: liste.length, hinweis };
  } catch (e) {
    const trennung = e instanceof NeuVerbinden ? 1 : 0;
    await db.prepare('UPDATE konten SET versuch=?, fehler=?, trennung=? WHERE id=?').bind(jetzt, String(e.message).slice(0, 300), trennung, k.id).run();
    return { ok: false, fehler: e.message, trennung };
  }
}

export async function naechstes(env) {
  const k = await env.DB.prepare('SELECT * FROM konten WHERE zugang IS NOT NULL AND trennung=0 AND stand<?1 AND versuch<?2 ORDER BY versuch LIMIT 1').bind(Date.now() - 175 * 6e4, Date.now() - 25 * 6e4).first();
  if (k) await abrufen(env, k);
}
