// Anbindung an YouTube, Instagram und TikTok. Nur lesende Rechte.
export class NeuVerbinden extends Error {}

async function hole(url, opt = {}) {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(20000) });
  let j = {};
  try { j = await r.json(); } catch {}
  const f = j.error;
  const kaputt = !r.ok || (f && typeof f === 'object' && f.code && f.code !== 'ok' && f.code !== 0) || typeof f === 'string';
  if (!kaputt) return j;
  const text = (typeof f === 'string' ? j.error_description || f : f?.message) || j.error_message || 'Antwort ' + r.status;
  const code = typeof f === 'string' ? f : f?.code;
  if (code === 'invalid_grant' || code === 'access_token_invalid' || code === 190 || r.status === 401) throw new NeuVerbinden(text);
  throw new Error(text);
}
const form = o => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });
const mit = (basis, o) => basis + '?' + new URLSearchParams(o);
const bearer = t => ({ headers: { authorization: 'Bearer ' + t } });
const ablauf = s => Date.now() + (Number(s) || 3600) * 1000;
const zahl = x => (x == null ? null : Number(x));

const YT = 'https://www.googleapis.com/youtube/v3/', YA = 'https://youtubeanalytics.googleapis.com/v2/reports';
const dauer = s => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : null; };
const heute = () => new Date().toISOString().slice(0, 10);

const yt = {
  anmeldung: (app, redirect_uri, state) => mit('https://accounts.google.com/o/oauth2/v2/auth', {
    client_id: app.id, redirect_uri, state, response_type: 'code', access_type: 'offline', prompt: 'consent select_account',
    scope: 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly',
  }),
  async tausch(app, redirect_uri, code) {
    const t = await hole('https://oauth2.googleapis.com/token', form({ client_id: app.id, client_secret: app.geheim, redirect_uri, code, grant_type: 'authorization_code' }));
    if (!t.refresh_token) throw new Error('Google hat keinen dauerhaften Zugang geschickt. Bitte noch einmal verbinden.');
    return { token: t.access_token, refresh: t.refresh_token, bis: ablauf(t.expires_in) };
  },
  async erneuern(app, z) {
    if (z.bis > Date.now() + 120e3) return null;
    const t = await hole('https://oauth2.googleapis.com/token', form({ client_id: app.id, client_secret: app.geheim, refresh_token: z.refresh, grant_type: 'refresh_token' }));
    return { token: t.access_token, refresh: t.refresh_token || z.refresh, bis: ablauf(t.expires_in) };
  },
  async profil(token) {
    const c = (await hole(mit(YT + 'channels', { part: 'snippet,statistics,contentDetails', mine: 'true' }), bearer(token))).items?.[0];
    if (!c) throw new Error('Zu diesem Google-Konto gehört kein YouTube-Kanal.');
    return {
      ext: c.id, name: c.snippet.title, handle: c.snippet.customUrl || '', bild: c.snippet.thumbnails?.medium?.url || c.snippet.thumbnails?.default?.url,
      url: 'https://www.youtube.com/channel/' + c.id, follower: c.statistics.hiddenSubscriberCount ? null : zahl(c.statistics.subscriberCount), liste: c.contentDetails.relatedPlaylists.uploads,
    };
  },
  async beitraege(token, profil) {
    const aus = [];
    let seite;
    for (let n = 0; n < 6; n++) {
      const l = await hole(mit(YT + 'playlistItems', { part: 'contentDetails', playlistId: profil.liste, maxResults: 50, fields: 'nextPageToken,items/contentDetails/videoId', ...(seite && { pageToken: seite }) }), bearer(token));
      const ids = (l.items || []).map(i => i.contentDetails.videoId);
      if (ids.length) {
        const v = await hole(mit(YT + 'videos', { part: 'snippet,statistics,contentDetails,status', id: ids.join(','), maxResults: 50, fields: 'items(id,snippet(title,publishedAt,thumbnails(medium,high)),statistics,contentDetails/duration,status(privacyStatus,publishAt))' }), bearer(token));
        for (const x of v.items || []) {
          const plan = x.status?.publishAt && Date.parse(x.status.publishAt) > Date.now() ? x.status.publishAt : null;
          aus.push({
            ext: x.id, titel: x.snippet.title, url: 'https://www.youtube.com/watch?v=' + x.id, bild: (x.snippet.thumbnails?.high || x.snippet.thumbnails?.medium)?.url,
            am: plan || x.snippet.publishedAt, status: plan ? 'geplant' : x.status?.privacyStatus === 'public' ? 'online' : 'privat', sek: dauer(x.contentDetails?.duration),
            views: zahl(x.statistics?.viewCount) || 0, likes: zahl(x.statistics?.likeCount), kommentare: zahl(x.statistics?.commentCount), extra: {},
          });
        }
      }
      if (!(seite = l.nextPageToken)) break;
    }
    let hinweis = null;
    try {
      const a = await hole(mit(YA, { ids: 'channel==MINE', startDate: '2015-01-01', endDate: heute(), dimensions: 'video', metrics: 'views,averageViewDuration,averageViewPercentage,shares,subscribersGained', sort: '-views', maxResults: 200 }), bearer(token));
      const je = new Map((a.rows || []).map(r => [r[0], r]));
      for (const b of aus) { const r = je.get(b.ext); if (r) { b.shares = r[4]; b.extra = { schau: r[2], ges: r[3], abos: r[5] }; } }
    } catch (e) { hinweis = 'Schauzeit fehlt: ' + e.message; }
    return { liste: aus, hinweis };
  },
  async kurve(token, video) {
    const a = await hole(mit(YA, { ids: 'channel==MINE', startDate: '2015-01-01', endDate: heute(), dimensions: 'elapsedVideoTimeRatio', metrics: 'audienceWatchRatio', filters: 'video==' + video }), bearer(token));
    return (a.rows || []).map(r => [r[0], r[1]]);
  },
  widerrufen: z => fetch('https://oauth2.googleapis.com/revoke', form({ token: z.refresh })),
};

const IG = 'https://graph.instagram.com/';
const ig = {
  anmeldung: (app, redirect_uri, state) => mit('https://www.instagram.com/oauth/authorize', { client_id: app.id, redirect_uri, state, response_type: 'code', scope: 'instagram_business_basic,instagram_business_manage_insights' }),
  async tausch(app, redirect_uri, code) {
    const k = await hole('https://api.instagram.com/oauth/access_token', form({ client_id: app.id, client_secret: app.geheim, redirect_uri, code, grant_type: 'authorization_code' }));
    const kurz = k.access_token || k.data?.[0]?.access_token;
    const l = await hole(mit(IG + 'access_token', { grant_type: 'ig_exchange_token', client_secret: app.geheim, access_token: kurz }));
    return { token: l.access_token, refresh: null, bis: ablauf(l.expires_in) };
  },
  // Der 60-Tage-Schlüssel wird ab 30 Tagen Restlaufzeit verlängert.
  async erneuern(app, z) {
    if (z.bis > Date.now() + 30 * 864e5) return null;
    if (z.bis < Date.now()) throw new NeuVerbinden('Der Zugang ist abgelaufen.');
    const l = await hole(mit(IG + 'refresh_access_token', { grant_type: 'ig_refresh_token', access_token: z.token }));
    return { token: l.access_token, refresh: null, bis: ablauf(l.expires_in) };
  },
  async profil(token) {
    const m = await hole(mit(IG + 'me', { fields: 'user_id,username,name,profile_picture_url,followers_count', access_token: token }));
    return { ext: String(m.user_id || m.id), name: m.name || m.username, handle: '@' + m.username, bild: m.profile_picture_url, url: 'https://www.instagram.com/' + m.username + '/', follower: zahl(m.followers_count) };
  },
  // Statistiken gibt es nur einzeln je Beitrag. Pro Lauf die 12 neuesten und die 13, die am längsten warten.
  async beitraege(token, profil, bekannt) {
    const roh = [];
    let url = mit(IG + 'me/media', { fields: 'id,caption,media_type,media_url,permalink,thumbnail_url,timestamp,like_count,comments_count', limit: 50, access_token: token });
    for (let n = 0; n < 4 && url; n++) { const l = await hole(url); roh.push(...(l.data || [])); url = l.paging?.next?.startsWith(IG) ? l.paging.next : null; }
    const aus = roh.map(x => ({
      ext: x.id, titel: x.caption || 'Ohne Text', url: x.permalink, bild: x.thumbnail_url || (x.media_type === 'VIDEO' ? null : x.media_url), am: new Date(x.timestamp).toISOString(),
      status: 'online', views: null, likes: zahl(x.like_count), kommentare: zahl(x.comments_count), extra: null,
    }));
    const alt = aus.slice(12).sort((a, b) => (bekannt.get(a.ext) || 0) - (bekannt.get(b.ext) || 0)).slice(0, 13);
    let hinweis = null;
    const lies = async (b, m) => (await hole(mit(IG + b.ext + '/insights', { metric: m, access_token: token }))).data || [];
    await Promise.all([...aus.slice(0, 12), ...alt].map(async b => {
      try {
        let d;
        try { d = await lies(b, 'views,reach,saved,shares,ig_reels_avg_watch_time,reels_skip_rate'); }
        catch (e) { if (e instanceof NeuVerbinden) throw e; d = await lies(b, 'views,reach,saved,shares'); }
        const w = Object.fromEntries(d.map(x => [x.name, x.values?.[0]?.value ?? x.total_value?.value]));
        b.views = zahl(w.views); b.shares = zahl(w.shares); b.saves = zahl(w.saved);
        b.extra = { reich: zahl(w.reach), schau: w.ig_reels_avg_watch_time == null ? null : w.ig_reels_avg_watch_time / 1000, skip: zahl(w.reels_skip_rate), stand: Date.now() };
      } catch (e) { if (e instanceof NeuVerbinden) throw e; hinweis = 'Bei einzelnen Beiträgen fehlen Statistiken: ' + e.message; }
    }));
    return { liste: aus, hinweis };
  },
};

const TT = 'https://open.tiktokapis.com/v2/';
const tt = {
  anmeldung: (app, redirect_uri, state) => mit('https://www.tiktok.com/v2/auth/authorize/', { client_key: app.id, redirect_uri, state, response_type: 'code', scope: 'user.info.basic,user.info.profile,user.info.stats,video.list' }),
  zugang: t => ({ token: t.access_token, refresh: t.refresh_token, bis: ablauf(t.expires_in) }),
  async tausch(app, redirect_uri, code) {
    return tt.zugang(await hole(TT + 'oauth/token/', form({ client_key: app.id, client_secret: app.geheim, redirect_uri, code, grant_type: 'authorization_code' })));
  },
  async erneuern(app, z) {
    if (z.bis > Date.now() + 120e3) return null;
    return tt.zugang(await hole(TT + 'oauth/token/', form({ client_key: app.id, client_secret: app.geheim, refresh_token: z.refresh, grant_type: 'refresh_token' })));
  },
  async profil(token) {
    const u = (await hole(mit(TT + 'user/info/', { fields: 'open_id,avatar_url,display_name,username,follower_count' }), bearer(token))).data.user;
    return { ext: u.open_id, name: u.display_name, handle: '@' + u.username, bild: u.avatar_url, url: 'https://www.tiktok.com/@' + u.username, follower: zahl(u.follower_count) };
  },
  async beitraege(token) {
    const aus = [];
    let cursor;
    for (let n = 0; n < 10; n++) {
      const d = (await hole(mit(TT + 'video/list/', { fields: 'id,create_time,cover_image_url,share_url,title,video_description,duration,view_count,like_count,comment_count,share_count' }), {
        method: 'POST', headers: { ...bearer(token).headers, 'content-type': 'application/json' }, body: JSON.stringify({ max_count: 20, ...(cursor && { cursor }) }),
      })).data;
      for (const x of d.videos || []) aus.push({
        ext: x.id, titel: x.title || x.video_description || 'Ohne Text', url: x.share_url, bild: x.cover_image_url, am: new Date(x.create_time * 1000).toISOString(), status: 'online', sek: x.duration,
        views: zahl(x.view_count), likes: zahl(x.like_count), kommentare: zahl(x.comment_count), shares: zahl(x.share_count), extra: {},
      });
      if (!d.has_more) break;
      cursor = d.cursor;
    }
    return { liste: aus, hinweis: null };
  },
};
export const plattformen = { yt, ig, tt };
