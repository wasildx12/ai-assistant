import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: { user } } = await sb.auth.getUser(token);
  if (!user) return reply({ error: 'Please log in again.' }, 401);

  const raw = await req.text();
  if (raw.length > 6_000_000) return reply({ error: 'That file is too large.' }, 413);
  const { messages, system, search } = JSON.parse(raw);

  // convert the website's messages to Gemini's format
  const contents = messages.map((m: any) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: typeof m.content === 'string' ? [{ text: m.content }] : m.content.map((c: any) =>
      c.type === 'image' ? { inlineData: { mimeType: c.source.media_type, data: c.source.data } } : { text: c.text }),
  }));
  const geminiApiKey = Deno.env.get('GEMINI_API_KEY') ?? Deno.env.get('gemini');
  if (!geminiApiKey) return reply({ error: 'Set GEMINI_API_KEY in Supabase Edge Function Secrets.' }, 500);

  const model = Deno.env.get('AI_MODEL') ?? 'gemini-3.8-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': geminiApiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      ...(search && { tools: [{ google_search: {} }] }),
    }),
  });
  const out = await res.json();
  if (!res.ok) {
    console.error(out);
    return reply({ error: res.status === 429 ? 'Free limit reached. Try again later.' : 'AI request failed.' }, 502);
  }
  const answer = out.candidates?.[0];
  const text = (answer?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
  if (!text) return reply({ error: 'The AI returned no answer. Try again.' }, 502);
  const links = (answer.groundingMetadata?.groundingChunks ?? []).map((c: any) => c.web?.uri).filter(Boolean);
  return reply({ text, links: [...new Set(links)] });
});
