import test from 'node:test';
import assert from 'node:assert/strict';
import { attrappe, server, nutzer } from './umgebung.js';

async function aufbau(t, opt) { const welt = attrappe(), s = await server(welt, opt); t.after(() => s.mf.dispose()); return { welt, s, n: await nutzer(s) }; }

test('Schutz: ohne Login, falscher Herkunft oder Passwort kein Zugriff', async t => {
  const { s, n } = await aufbau(t);
  assert.equal((await s.mf.dispatchFetch(s.basis + '/api/alles')).status, 401);
  assert.equal((await s.mf.dispatchFetch(s.basis + '/bild/yt:v1')).status, 401);
  assert.equal((await s.mf.dispatchFetch(s.basis + '/api/alles', { headers: { cookie: '__Host-studio=9999999999999.AAAA' } })).status, 401);
  assert.equal((await n.ruf('/api/abmelden', 'POST', null, { origin: 'https://fremd.example' })).status, 403);
  assert.match(n.an.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  for (let i = 0; i < 10; i++) assert.equal((await n.ruf('/api/anmelden', 'POST', { passwort: 'falsch' })).status, 401);
  assert.equal((await n.ruf('/api/anmelden', 'POST', { passwort: 'falsch' })).status, 429);
});
test('Ohne Passwort-Secret läuft nichts', async t => {
  const { s } = await aufbau(t, { passwort: null });
  const r = await s.mf.dispatchFetch(s.basis + '/api/alles'); assert.equal(r.status, 503); assert.equal((await r.json()).einrichten, true);
});
test('YouTube: verbinden, alle Seiten abrufen, Geplantes, Schauzeit, Kurve, Trennen', async t => {
  const { welt, s, n } = await aufbau(t), v = await n.verbinden('hs', 'yt');
  assert.match(v.start.searchParams.get('scope'), /youtube\.readonly/); assert.equal(v.start.searchParams.get('redirect_uri'), s.basis + '/auth/yt'); assert.equal(v.ziel.get('neu'), 'yt:UC1');
  assert.match(new URL((await v.zurueck()).headers.get('location')).searchParams.get('fehler'), /abgelaufen/); // Einmal-Schlüssel
  const r = await (await n.ruf('/api/konten/yt:UC1', 'POST')).json(); assert.deepEqual([r.ok, r.anzahl, r.hinweis], [true, 60, null]);
  let d = await n.alles(); assert.equal(d.beitraege.length, 60); assert.equal(d.konten[0].follower, 29);
  assert.equal(d.beitraege.filter(b => b.status === 'geplant').length, 1); assert.equal(d.beitraege.find(b => b.id === 'yt:v1').extra.ges, 55.5); assert.equal(d.beitraege.find(b => b.id === 'yt:v1').sek, 75);
  assert.ok(!JSON.stringify(d).includes('yt-r'), 'Schlüssel dürfen nie an die Oberfläche');
  const db = await s.mf.getD1Database('DB'); assert.ok(!JSON.stringify((await db.prepare('SELECT * FROM konten').all()).results).includes('yt-r'), 'Schlüssel liegen verschlüsselt');
  assert.equal((await (await n.ruf('/api/kurve/yt:v1')).json()).kurve.length, 100);
  assert.equal((await n.ruf('/bild/yt:v1')).headers.get('content-type'), 'image/png');
  welt.ytVideos = 59; welt.analyticsAus = true;
  assert.match((await (await n.ruf('/api/konten/yt:UC1', 'POST')).json()).hinweis, /Schauzeit fehlt/);
  assert.equal((await n.verbinden('ge', 'yt')).ziel.get('fehler'), '„Testkanal“ ist schon bei Hank and Sem verbunden.');
  assert.match((await n.verbinden('ge', 'yt', 'falsch')).ziel.get('fehler'), /Code ungültig/);
  await n.ruf('/api/konten/yt:UC1', 'DELETE'); d = await n.alles(); assert.deepEqual([d.konten.length, d.beitraege.length], [0, 0]); assert.ok(welt.aufrufe.includes('oauth2.googleapis.com/revoke'));
});
test('Gelöschte Videos verschwinden', async t => {
  const { s, n } = await aufbau(t); await n.verbinden('hs', 'yt'); await n.ruf('/api/konten/yt:UC1', 'POST');
  const db = await s.mf.getD1Database('DB'); await db.prepare("INSERT INTO beitraege (id,konto,ext,titel,am,status,lauf) VALUES ('yt:weg','yt:UC1','weg','weg',?,'online',1)").bind(new Date().toISOString()).run();
  await n.ruf('/api/konten/yt:UC1', 'POST'); assert.ok(!(await n.alles()).beitraege.some(b => b.id === 'yt:weg'));
});
test('Instagram: Statistiken in Etappen, abgelaufener Zugang wird gemeldet', async t => {
  const { welt, n } = await aufbau(t); await n.verbinden('ela', 'ig'); const id = '/api/konten/ig:178414';
  await n.ruf(id, 'POST'); let d = await n.alles(); assert.equal(d.beitraege.length, 40); assert.equal(d.beitraege.filter(b => b.v != null).length, 25); assert.equal(d.beitraege[0].extra.schau, 8.2);
  assert.ok(welt.aufrufe.length < 45, 'höchstens 50 Abrufe pro Lauf');
  await n.ruf(id, 'POST'); d = await n.alles(); assert.equal(d.beitraege.filter(b => b.v != null).length, 38, 'zuerst die ohne Zahlen');
  welt.igAb = true; assert.equal((await (await n.ruf(id, 'POST')).json()).trennung, 1); d = await n.alles(); assert.equal(d.konten[0].trennung, 1); assert.equal(d.beitraege.length, 40, 'alte Zahlen bleiben');
});
test('TikTok: Seiten, erneuerter Schlüssel, automatischer Abruf', async t => {
  const { welt, s, n } = await aufbau(t); await n.verbinden('ela', 'tt');
  const w = await s.mf.getWorker(); await w.scheduled({ cron: '*/10 * * * *' });
  const d = await n.alles(); assert.equal(d.beitraege.length, 40); assert.ok(d.konten[0].stand > 0); assert.ok(welt.ttRefresh >= 2);
  const vorher = welt.aufrufe.length; await w.scheduled({ cron: '*/10 * * * *' }); assert.equal(welt.aufrufe.length, vorher, 'nicht öfter als alle 3 Stunden');
});
test('Ideen, Termin, Entscheidungen, Claude, Prüfdatei', async t => {
  const { welt, s, n } = await aufbau(t), i = { m: 'ela', titel: 'Mond, Sterne; "Test"', status: 'plan', datum: '2026-12-30', zeit: '20:00' };
  await n.ruf('/api/ideen/i1', 'PUT', i); await n.ruf('/api/ideen/i1', 'PUT', { ...i, zeit: '19:30' }); assert.equal((await n.alles()).ideen[0].zeit, '19:30');
  const ics = await (await n.ruf('/api/ideen/i1/termin.ics')).text(); assert.match(ics, /DTSTART:20261230T193000\r\n/); assert.match(ics, /Mond\\, Sterne\\;/);
  assert.equal((await n.ruf('/api/ideen/i2', 'PUT', { m: 'constructor', titel: 'x' })).status, 400);
  await n.ruf('/api/entscheidungen/' + encodeURIComponent('folge-ela ü'), 'PUT', { marke: 'ela', antwort: 'Ja' }); assert.equal((await n.alles()).entscheidungen['folge-ela ü'], 'Ja');
  assert.equal((await n.ruf('/api/claude', 'POST', { prompt: 'x' })).status, 400);
  assert.equal((await (await n.ruf('/api/claude', 'PUT', { key: 'geheim-key' })).json()).name, 'Test Opus'); assert.equal((await (await n.ruf('/api/claude', 'POST', { prompt: 'x' })).json()).text, 'Mittel. Testantwort.');
  welt.claude = 'refusal'; assert.equal((await n.ruf('/api/claude', 'POST', { prompt: 'x' })).status, 500); assert.ok(!JSON.stringify(await n.alles()).includes('geheim-key'));
  await n.ruf('/api/pruefdatei', 'PUT', { name: 'tiktokABC.txt', inhalt: 'tiktok-developers-site-verification=ABC' }); assert.equal(await (await s.mf.dispatchFetch(s.basis + '/tiktokABC.txt')).text(), 'tiktok-developers-site-verification=ABC');
  await n.ruf('/api/ideen/i1', 'DELETE'); assert.equal((await n.alles()).ideen.length, 0);
});
test('Instagram von Hand: laden, nachtragen, Grenzen', async t => {
  const { welt, s, n } = await aufbau(t), jpg = 'data:image/jpeg;base64,/9j/4AAQ', r = (c, x) => ({ url: 'https://www.instagram.com/reel/' + c + '/?igsh=1', titel: 'Reel ' + c, am: '2026-12-20T19:00:00Z', ...x });
  const lade = d => n.ruf('/api/hand', 'POST', { marke: 'ela', handle: '@Test.Ela', ...d }), id = 'ig:AAAAA';
  assert.equal((await lade({ follower: 38, beitraege: [r('AAAAA', { views: 100, likes: 5, bild: jpg, extra: { skip: 40.5, boese: 1 } }), r('BBBBB')] })).status, 200);
  let d = await n.alles(), a = d.beitraege.find(b => b.id === id); assert.deepEqual([d.konten[0].hand, d.konten[0].follower, a.v, a.extra], [1, 38, 100, { skip: 40.5 }]);
  assert.equal((await n.ruf('/bild/' + id)).headers.get('content-type'), 'image/jpeg');
  await lade({ beitraege: [r('AAAAA')] }); await n.ruf('/api/zahlen/' + id, 'PUT', { views: 250, saves: 3 });
  d = await n.alles(); a = d.beitraege.find(b => b.id === id); assert.deepEqual([a.v, a.l, a.sa, a.b, d.konten[0].follower], [250, 5, 3, 1, 38]);
  assert.equal((await (await n.ruf('/api/verlauf/' + id)).json()).verlauf[0].views, 250);
  for (const x of [{ beitraege: [r('CCCCC', { bild: 'https://fremd.example/x.jpg' })] }, { beitraege: [{ ...r('CCCCC'), url: 'https://fremd.example/reel/CCCCC' }] }, { marke: 'hs' }, { handle: 'anderes' }]) assert.notEqual((await lade(x)).status, 200);
  const w = await s.mf.getWorker(); await w.scheduled({ cron: '*/10 * * * *' }); assert.equal(welt.aufrufe.length, 0, 'kein Abruf ohne Zugang'); assert.equal((await n.alles()).konten[0].fehler, null);
  await n.verbinden('hs', 'yt'); await n.ruf('/api/konten/yt:UC1', 'POST'); assert.notEqual((await n.ruf('/api/zahlen/yt:v1', 'PUT', { views: 1 })).status, 200); assert.notEqual((await n.ruf('/api/zahlen/yt:v1', 'DELETE')).status, 200);
  await n.ruf('/api/zahlen/' + id, 'DELETE'); assert.equal((await n.alles()).beitraege.filter(b => b.p === 'ig').length, 1);
});
test('Kim Yarati ist ein eigener Kanal', async t => {
  const { n } = await aufbau(t); assert.equal((await n.alles()).marken.ky, 'Kim Yarati');
  assert.equal((await n.verbinden('ky', 'yt')).ziel.get('neu'), 'yt:UC1'); assert.equal((await n.alles()).konten[0].marke, 'ky');
  assert.match((await n.verbinden('ge', 'yt')).ziel.get('fehler'), /schon bei Kim Yarati verbunden/);
});
