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
 * It only answers requests addressed to localhost, 127.0.0.1 or 10.0.2.2 (the Android
 * emulator's alias for this computer), and only JSON POSTs, so a web page you visit can't use
 * it through DNS rebinding or a simple cross-site form post.
 *
 * Environment variables:
 *   COURIER_API_KEY   required. A Courier API key from Settings > API Keys.
 *   COURIER_API_URL   optional. Defaults to https://api.courier.com. Set it to
 *                     https://api.eu.courier.com for an EU workspace. It has to match the REST
 *                     URL the app signs in with; /token refuses a mismatch.
 *   HOST              optional. Defaults to 127.0.0.1, reachable from the iOS simulator and the
 *                     Android emulator (as 10.0.2.2). Use 0.0.0.0 to reach it from a physical
 *                     device on your network, and only on a network you trust.
 *   ALLOWED_HOSTS     optional. Extra host names or addresses, comma-separated, that requests
 *                     may be addressed to. Add this computer's address when HOST is 0.0.0.0.
 *   PORT              optional. Defaults to 8080.
 *
 * Endpoints:
 *   POST /token                     {"user_id", "rest_url"?}  -> {"token"}
 *   POST /send                      {"user_id", "channel", "title"?, "body"?} -> {"requestId"}
 *   GET  /messages/:id              the message's delivery record
 *   GET  /users/:user_id/tokens     the user's push tokens
 *
 * `yarn dev-server:smoke` checks these rules against a mock Courier API with a dummy key.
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
// The user ID goes into the token's scope string, so anything that could end the user_id scope
// and start another (a space, for one) is refused
const USER_ID = /^[A-Za-z0-9_.@+-]{1,256}$/;
const MESSAGE_ID = /^[A-Za-z0-9_-]{1,256}$/;

const API_KEY = process.env.COURIER_API_KEY || '';
const API_URL = (
  process.env.COURIER_API_URL || 'https://api.courier.com'
).replace(/\/+$/, '');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8080);
const ALLOWED_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '10.0.2.2',
  ...(process.env.ALLOWED_HOSTS || '')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
]);

// True when the Host header names an allowed host, with or without a port
const hostAllowed = (header) => {
  if (!header) return false;
  let host = header.trim().toLowerCase();
  if (host.startsWith('[')) {
    host = host.slice(1).split(']')[0];
  } else if (host.split(':').length === 2) {
    host = host.split(':')[0];
  }
  return ALLOWED_HOSTS.has(host);
};

const isJson = (req) =>
  (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase() ===
  'application/json';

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

const badUserId = {
  status: 400,
  json: {
    error:
      'user_id is required and may only contain letters, digits and _ . @ + -',
  },
};

const routes = async (req) => {
  if (!hostAllowed(req.headers.host)) {
    return {
      status: 403,
      json: {
        error:
          'Requests must be addressed to localhost, 127.0.0.1, 10.0.2.2 or ALLOWED_HOSTS',
      },
    };
  }
  if (req.method === 'POST' && !isJson(req)) {
    return {
      status: 415,
      json: { error: 'Send Content-Type: application/json' },
    };
  }

  const url = new URL(req.url, 'http://localhost');
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);

  if (req.method === 'POST' && url.pathname === '/token') {
    const body = await readJson(req);
    if (typeof body.user_id !== 'string' || !USER_ID.test(body.user_id)) {
      return badUserId;
    }
    // A token only works against the environment that issued it, so a mismatch would sign in
    // and then fail on every call. Say so now instead.
    if (
      typeof body.rest_url === 'string' &&
      body.rest_url.replace(/\/+$/, '') !== API_URL
    ) {
      const restUrl = body.rest_url.replace(/\/+$/, '');
      return {
        status: 409,
        json: {
          error: `This dev server mints tokens for ${API_URL}, but the app uses ${restUrl}. Restart it with COURIER_API_URL=${restUrl}.`,
        },
      };
    }
    const res = await courier('POST', '/auth/issue-token', {
      scope: `user_id:${body.user_id} ${SCOPES}`,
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
    if (typeof body.user_id !== 'string' || !USER_ID.test(body.user_id)) {
      return badUserId;
    }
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
        to: { user_id: body.user_id },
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
    if (!MESSAGE_ID.test(parts[1])) {
      return { status: 400, json: { error: 'Invalid message id' } };
    }
    return courier('GET', `/messages/${parts[1]}`);
  }

  if (
    req.method === 'GET' &&
    parts[0] === 'users' &&
    parts[2] === 'tokens' &&
    parts.length === 3
  ) {
    if (!USER_ID.test(parts[1])) return badUserId;
    return courier('GET', `/users/${encodeURIComponent(parts[1])}/tokens`);
  }

  return { status: 404, json: { error: 'Not found' } };
};

const server = http.createServer(async (req, res) => {
  let result;
  try {
    result = await routes(req);
  } catch (error) {
    // A body that isn't JSON is the caller's mistake; anything else is reaching Courier
    result = {
      status: error instanceof SyntaxError ? 400 : 502,
      json: { error: String(error?.message ?? error) },
    };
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
