import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { fileURLToPath } from 'node:url';
const w = new URL('..', import.meta.url), pfad = p => fileURLToPath(new URL(p, w));
export const PW = 'ein-langes-test-passwort';
const vor = tage => new Date(Date.now() - tage * 864e5 - 36e5);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

// Nachgebaute Plattformen. `welt` steuert Fehlerfälle und zählt Aufrufe.
export function attrappe() {
  const welt = { aufrufe: [], ytVideos: 60, ytKanal: 'UC1', igAb: false, analyticsAus: false, ttRefresh: 0, claude: 'end_turn' };
  const views = i => (i === 4 ? 9000 : 500 + ((i * 137) % 700));
  welt.antwort = async req => {
    const u = new URL(req.url), q = u.searchParams, z = u.host + u.pathname; welt.aufrufe.push(z);
    const j = (d, s = 200) => Response.json(d, { status: s });
    if (u.host.startsWith('bild.')) return new Response(PNG, { headers: { 'content-type': 'image/png' } });
    if (z === 'oauth2.googleapis.com/token') { const f = new URLSearchParams(await req.text()); return f.get('code') === 'falsch' ? j({ error: 'invalid_grant', error_description: 'Code ungültig' }, 400) : j({ access_token: 'yt-a', refresh_token: 'yt-r', expires_in: 3600 }); }
    if (z === 'oauth2.googleapis.com/revoke') return j({});
    if (z.endsWith('/youtube/v3/channels')) return j({ items: [{ id: welt.ytKanal, snippet: { title: 'Testkanal', customUrl: '@test', thumbnails: { medium: { url: 'https://bild.test/k.png' } } }, statistics: { subscriberCount: '29', hiddenSubscriberCount: false }, contentDetails: { relatedPlaylists: { uploads: 'UU1' } } }] });
    if (z.endsWith('/playlistItems')) { const s = Number(q.get('pageToken') || 0), e = Math.min(s + 50, welt.ytVideos); return j({ items: Array.from({ length: e - s }, (_, i) => ({ contentDetails: { videoId: 'v' + (s + i) } })), ...(e < welt.ytVideos && { nextPageToken: String(e) }) }); }
    if (z.endsWith('/youtube/v3/videos')) return j({ items: q.get('id').split(',').map(id => { const i = +id.slice(1); return { id, snippet: { title: 'Folge Nummer ' + i + ' 🐙 #shorts', publishedAt: vor(i).toISOString(), thumbnails: { high: { url: 'https://bild.test/' + id + '.png' } } }, statistics: { viewCount: String(views(i)), likeCount: '3', commentCount: '1' }, contentDetails: { duration: 'PT1M15S' }, status: i === 0 ? { privacyStatus: 'private', publishAt: new Date(Date.now() + 2 * 864e5).toISOString() } : { privacyStatus: 'public' } }; }) });
    if (u.host === 'youtubeanalytics.googleapis.com') return welt.analyticsAus ? j({ error: { code: 403, message: 'Analytics API aus' } }, 403) : j(q.get('dimensions') === 'video' ? { rows: [['v1', 637, 41, 55.5, 7, 2]] } : { rows: Array.from({ length: 100 }, (_, i) => [(i + 1) / 100, 1.2 - i / 120]) });
    if (z === 'api.instagram.com/oauth/access_token') return j({ access_token: 'kurz', user_id: 1 });
    if (z === 'graph.instagram.com/access_token') return j({ access_token: 'ig-a', expires_in: 5184000 });
    if (z === 'graph.instagram.com/me') return welt.igAb ? j({ error: { message: 'Session abgelaufen', code: 190 } }, 400) : j({ user_id: '178414', username: 'test.ig', name: 'Test IG', profile_picture_url: 'https://bild.test/ig.png', followers_count: 38 });
    if (z === 'graph.instagram.com/me/media') return j({ data: Array.from({ length: 40 }, (_, i) => ({ id: 'm' + i, caption: 'Folge Nummer ' + (i + 1) + ' 🐙\n#tag', media_type: 'VIDEO', permalink: 'https://www.instagram.com/reel/m' + i, thumbnail_url: 'https://bild.test/m' + i + '.png', timestamp: vor(i + 1).toISOString().replace('.000Z', '+0000'), like_count: 5, comments_count: 0 })) });
    if (/^graph\.instagram\.com\/m\d+\/insights$/.test(z)) { const i = +u.pathname.slice(2).split('/')[0], w = { views: views(i) * 3, reach: 400, saved: 1, shares: 2, ig_reels_avg_watch_time: 8200, reels_skip_rate: 30 + i }; return j({ data: q.get('metric').split(',').map(n => ({ name: n, values: [{ value: w[n] }] })) }); }
    if (z === 'open.tiktokapis.com/v2/oauth/token/') return j({ access_token: 'tt-a', refresh_token: 'tt-r' + ++welt.ttRefresh, expires_in: 60 });
    if (z === 'open.tiktokapis.com/v2/user/info/') return j({ data: { user: { open_id: 'o1', display_name: 'Test TT', username: 'test.tt', avatar_url: 'https://bild.test/tt.png', follower_count: 12 } }, error: { code: 'ok', message: '' } });
    if (z === 'open.tiktokapis.com/v2/video/list/') { const s = (await req.json()).cursor || 0; return j({ data: { videos: Array.from({ length: 20 }, (_, i) => ({ id: 't' + (s + i), title: 'Folge Nummer ' + (s + i + 1) + ' 🐙', create_time: Math.floor(vor(s + i + 1) / 1000), cover_image_url: 'https://bild.test/t.png', share_url: 'https://www.tiktok.com/x', duration: 12, view_count: views(s + i) / 5, like_count: 1, comment_count: 0, share_count: 0 })), has_more: s === 0, cursor: 20 }, error: { code: 'ok' } }); }
    if (z === 'api.anthropic.com/v1/models') return j({ data: [{ type: 'model', id: 'test-opus', display_name: 'Test Opus', created_at: '2026-01-01T00:00:00Z' }], has_more: false, first_id: null, last_id: null });
    if (z === 'api.anthropic.com/v1/messages') return j({ id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'text', text: 'Mittel. Testantwort.' }], stop_reason: welt.claude, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } });
    return j({ error: { message: 'unbekannt: ' + z } }, 500);
  };
  return welt;
}
export async function server(welt, { passwort = PW, port } = {}) {
  const mf = new Miniflare(convertV4MiniflareOptions({
    port, modules: [{ type: 'ESModule', path: pfad('dist/index.js') }], compatibilityDate: '2026-12-01', compatibilityFlags: ['nodejs_compat'],
    bindings: passwort ? { APP_PASSWORT: passwort } : {}, d1Databases: ['DB'], outboundService: welt.antwort,
    assets: { directory: pfad('public'), binding: 'ASSETS', routerConfig: { has_user_worker: true }, assetConfig: { html_handling: 'auto-trailing-slash' } },
  }));
  return { mf, basis: (await mf.ready).origin };
}
export async function nutzer({ mf, basis }) {
  let cookie = '';
  const ruf = async (p, method = 'GET', d, kopf = {}) => mf.dispatchFetch(basis + p, { method, redirect: 'manual', headers: { cookie, ...(method !== 'GET' && { origin: basis }), ...kopf }, ...(d && { body: JSON.stringify(d) }) });
  const an = await ruf('/api/anmelden', 'POST', { passwort: PW });
  cookie = (an.headers.get('set-cookie') || '').split(';')[0];
  const alles = async () => (await ruf('/api/alles')).json();
  const verbinden = async (marke, p, code = 'ok') => {
    await ruf('/api/app/' + p, 'PUT', { id: 'cid', geheim: 'cs' });
    const start = new URL((await (await ruf('/api/verbinden', 'POST', { marke, plattform: p })).json()).url), state = start.searchParams.get('state');
    const zurueck = () => mf.dispatchFetch(basis + '/auth/' + p + '?code=' + code + '&state=' + state, { redirect: 'manual' });
    return { start, zurueck, ziel: new URL((await zurueck()).headers.get('location')).searchParams };
  };
  return { ruf, alles, verbinden, an };
}
