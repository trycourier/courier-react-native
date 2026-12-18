#!/usr/bin/env node
/**
 * LOCAL DEVELOPMENT ONLY. The example apps' backend: mints Courier client JWTs, and runs the
 * few API calls the in-app Tests tab needs.
 *
 * The example apps never hold your Courier API key. They ask this server instead, the same way
 * a production app asks its own backend. The key stays in this process's environment.
 *
 *     COURIER_API_KEY=<your key> yarn dev-server
 *
 * Then sign in from the example's Auth tab. Its default Dev Server URL points here.
 *
 * This server acts for whatever user_id it is sent, with no authentication of the caller. That
 * is fine on your machine and wrong anywhere else. A real backend must authenticate the request
 * first and only mint a token for the user who is signed in to your app.
 *
 * Environment variables:
 *   COURIER_API_KEY   required. A Courier API key from Settings > API Keys.
 *   COURIER_API_URL   optional. Defaults to https://api.courier.com. Set it to
 *                     https://api.eu.courier.com for an EU workspace.
 *   HOST              optional. Defaults to 127.0.0.1, reachable from the iOS simulator and the
 *                     Android emulator (as 10.0.2.2). Use 0.0.0.0 to reach it from a physical
 *                     device on your network, and only on a network you trust.
 *   PORT              optional. Defaults to 8080.
 *
 * Endpoints:
 *   POST /token                     {"user_id"}  -> {"token"}
 *   POST /send                      {"user_id", "channel", "title"?, "body"?} -> {"requestId"}
 *   GET  /messages/:id              the message's delivery record
 *   GET  /users/:user_id/tokens     the user's push tokens
 */

/* eslint-env node */
const http = require('http');

// The scopes the example apps use: inbox, preferences, brands, and push token sync
const SCOPES =
  'write:user-tokens inbox:read:messages inbox:write:events ' +
  'read:preferences write:preferences read:brands';
const EXPIRES_IN = '2 days';
// The Tests tab sends test messages on these channels only
const SEND_CHANNELS = new Set(['inbox', 'apn', 'firebase-fcm']);

const API_KEY = process.env.COURIER_API_KEY || '';
const API_URL = (
  process.env.COURIER_API_URL || 'https://api.courier.com'
).replace(/\/+$/, '');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8080);

const courier = async (method, path, body) => {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { detail: text.slice(0, 500) };
  }
  return { status: response.status, json };
};

const readJson = (req) =>
  new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 64 * 1024) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });

const userIdFrom = (value) =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const routes = async (req) => {
  const url = new URL(req.url, 'http://localhost');
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);

  if (req.method === 'POST' && url.pathname === '/token') {
    const userId = userIdFrom((await readJson(req)).user_id);
    if (!userId) return { status: 400, json: { error: 'user_id is required' } };
    const res = await courier('POST', '/auth/issue-token', {
      scope: `user_id:${userId} ${SCOPES}`,
      expires_in: EXPIRES_IN,
    });
    return res.status === 200
      ? { status: 200, json: { token: res.json.token } }
      : {
          status: 502,
          json: { error: `Courier returned ${res.status}`, detail: res.json },
        };
  }

  if (req.method === 'POST' && url.pathname === '/send') {
    const body = await readJson(req);
    const userId = userIdFrom(body.user_id);
    if (!userId) return { status: 400, json: { error: 'user_id is required' } };
    if (!SEND_CHANNELS.has(body.channel)) {
      return {
        status: 400,
        json: {
          error: `channel must be one of ${[...SEND_CHANNELS].join(', ')}`,
        },
      };
    }
    const res = await courier('POST', '/send', {
      message: {
        to: { user_id: userId },
        content: {
          title: String(body.title ?? 'Test'),
          body: String(body.body ?? 'Body'),
        },
        routing: { method: 'all', channels: [body.channel] },
      },
    });
    return { status: res.status, json: res.json };
  }

  if (req.method === 'GET' && parts[0] === 'messages' && parts.length === 2) {
    return courier('GET', `/messages/${encodeURIComponent(parts[1])}`);
  }

  if (
    req.method === 'GET' &&
    parts[0] === 'users' &&
    parts[2] === 'tokens' &&
    parts.length === 3
  ) {
    return courier('GET', `/users/${encodeURIComponent(parts[1])}/tokens`);
  }

  return { status: 404, json: { error: 'Not found' } };
};

const server = http.createServer(async (req, res) => {
  let result;
  try {
    result = await routes(req);
  } catch (error) {
    result = { status: 502, json: { error: String(error?.message ?? error) } };
  }
  const data = JSON.stringify(result.json);
  res.writeHead(result.status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data),
  });
  res.end(data);
  // Log the request line and status only, never a token
  console.log(`${req.method} ${req.url} ${result.status}`);
});

if (!API_KEY) {
  console.error(
    'Set COURIER_API_KEY in this shell. The example apps never see it.'
  );
  process.exit(1);
}

server.listen(PORT, HOST, () => {
  console.log(`LOCAL DEVELOPMENT ONLY. Calling Courier at ${API_URL}`);
  console.log(`Listening on http://${HOST}:${PORT}`);
});
