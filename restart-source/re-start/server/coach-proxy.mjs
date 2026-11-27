// Minimal coach backend for RE:START (Node 18+, no dependencies).
// Keeps the API key on the server. Run:
//   ANTHROPIC_API_KEY=... node server/coach-proxy.mjs
// then start the app with VITE_COACH_API_URL=http://localhost:8787/coach
import { createServer } from 'node:http';

const PORT = process.env.PORT || 8787;
const MODEL = process.env.COACH_MODEL || 'claude-sonnet-5-5';
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || 'http://localhost:5173';

const send = (res, status, body) => {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': ALLOW_ORIGIN,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.method !== 'POST' || req.url !== '/coach') return send(res, 404, { error: 'not found' });
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    const { system, messages, context } = JSON.parse(raw);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        system: `${system}\n\nCurrent user context (JSON): ${JSON.stringify(context)}`,
        messages,
      }),
    });
    if (!r.ok) return send(res, 502, { error: `upstream ${r.status}` });
    const data = await r.json();
    const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    send(res, 200, { text });
  } catch (e) {
    send(res, 500, { error: String(e) });
  }
}).listen(PORT, () => console.log(`RE:START coach proxy on http://localhost:${PORT}/coach`));
