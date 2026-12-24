// Login-Cookie, Verschlüsselung der Zugangsschlüssel. Alles wird aus APP_PASSWORT abgeleitet.
const enc = new TextEncoder(), dec = new TextDecoder();
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

const hkdf = pw => crypto.subtle.importKey('raw', enc.encode(pw), 'HKDF', false, ['deriveKey']);
const ableiten = async (pw, zweck, alg, nutzung) =>
  crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('kanal-studio'), info: enc.encode(zweck) }, await hkdf(pw), alg, false, nutzung);
const hmacKey = pw => ableiten(pw, 'cookie', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign', 'verify']);
const aesKey = pw => ableiten(pw, 'tokens', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']);

export async function gleich(a, b) {
  const [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest('SHA-256', enc.encode(String(s)))));
  return crypto.subtle.timingSafeEqual(x, y);
}
export async function cookieBauen(pw, tage = 90) {
  const bis = String(Date.now() + tage * 864e5);
  return bis + '.' + b64(await crypto.subtle.sign('HMAC', await hmacKey(pw), enc.encode(bis)));
}
export async function cookieGueltig(pw, wert) {
  const [bis, sig] = (wert || '').split('.');
  if (!sig || !(Number(bis) > Date.now())) return false;
  try { return await crypto.subtle.verify('HMAC', await hmacKey(pw), unb64(sig), enc.encode(bis)); } catch { return false; }
}
export async function zu(pw, text) {
  if (text == null) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(pw), enc.encode(text)));
}
export async function auf(pw, paket) {
  if (!paket) return null;
  const [iv, daten] = paket.split('.');
  return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await aesKey(pw), unb64(daten)));
}
