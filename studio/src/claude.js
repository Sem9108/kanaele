import Anthropic from '@anthropic-ai/sdk';

export async function modelle(key) {
  const l = await new Anthropic({ apiKey: key }).models.list({ limit: 50 });
  return l.data.map(m => ({ id: m.id, name: m.display_name }));
}
export async function fragen(key, model, prompt) {
  const r = await new Anthropic({ apiKey: key }).messages.create({ model, max_tokens: 16000, messages: [{ role: 'user', content: prompt }] });
  if (r.stop_reason === 'refusal') throw new Error('Claude hat diese Anfrage abgelehnt.');
  const t = r.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
  if (!t) throw new Error('Claude hat keine Antwort geliefert.');
  return r.stop_reason === 'max_tokens' ? t + '\n\n(Hier abgebrochen, die Antwort war zu lang.)' : t;
}
