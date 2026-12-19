#!/usr/bin/env node
/**
 * Smoke check for dev-server.js. Runs it against a local mock of the Courier API with a dummy
 * key, so nothing reaches Courier. Exits non-zero if any check fails.
 *
 *     yarn dev-server:smoke
 */

/* eslint-env node */
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const DUMMY_KEY = 'dummy-key-for-smoke-check';
const calls = [];

const mock = http.createServer((req, res) => {
  let data = '';
  req.on('data', (chunk) => (data += chunk));
  req.on('end', () => {
    const ok = req.headers.authorization === `Bearer ${DUMMY_KEY}`;
    calls.push({ method: req.method, url: req.url, body: data });
    let body = {};
    if (req.url === '/auth/issue-token') body = { token: 'mock-jwt' };
    if (req.url === '/send') body = { requestId: 'mock-request' };
    res.writeHead(ok ? (req.url === '/send' ? 202 : 200) : 401, {
      'Content-Type': 'application/json',
    });
    res.end(JSON.stringify(body));
  });
});

const listen = (server) =>
  new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve(server.address().port))
  );

const freePort = async () => {
  const probe = http.createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));
  return port;
};

// http.request rather than fetch, because fetch won't set a custom Host header
const request = (port, method, urlPath, { body, host, contentType } = {}) =>
  new Promise((resolve, reject) => {
    const headers = { Host: `${host ?? 'localhost'}:${port}` };
    if (contentType !== null) {
      headers['Content-Type'] = contentType ?? 'application/json';
    }
    const req = http.request(
      { host: '127.0.0.1', port, method, path: urlPath, headers },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      }
    );
    req.on('error', reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });

const waitForServer = async (port) => {
  for (let i = 0; i < 50; i++) {
    try {
      await request(port, 'GET', '/');
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error('dev-server.js did not start');
};

const main = async () => {
  const mockUrl = `http://127.0.0.1:${await listen(mock)}`;
  const port = await freePort();
  const server = spawn(
    process.execPath,
    [path.join(__dirname, 'dev-server.js')],
    {
      env: {
        ...process.env,
        COURIER_API_KEY: DUMMY_KEY,
        COURIER_API_URL: mockUrl,
        PORT: String(port),
        HOST: '127.0.0.1',
      },
      stdio: 'ignore',
    }
  );

  let failed = 0;
  try {
    await waitForServer(port);
    const post = (urlPath, body, options) =>
      request(port, 'POST', urlPath, { body, ...options });
    const checks = [
      ['good token request', post('/token', { user_id: 'user_1' }), 200],
      [
        'good token request via 10.0.2.2',
        post('/token', { user_id: 'a@b.co' }, { host: '10.0.2.2' }),
        200,
      ],
      [
        'matching rest_url',
        post('/token', { user_id: 'u', rest_url: `${mockUrl}/` }),
        200,
      ],
      [
        'good send',
        post('/send', { user_id: 'user_1', channel: 'inbox' }),
        202,
      ],
      ['good message lookup', request(port, 'GET', '/messages/abc-123'), 200],
      [
        'bad Host (DNS rebinding), token',
        post('/token', { user_id: 'u' }, { host: 'evil.example' }),
        403,
      ],
      [
        'bad Host (DNS rebinding), user tokens',
        request(port, 'GET', '/users/u/tokens', { host: 'evil.example' }),
        403,
      ],
      [
        'text/plain POST to /send',
        post(
          '/send',
          { user_id: 'u', channel: 'inbox' },
          { contentType: 'text/plain' }
        ),
        415,
      ],
      [
        'POST with no Content-Type',
        post('/token', { user_id: 'u' }, { contentType: null }),
        415,
      ],
      [
        'user_id with spaces, token',
        post('/token', { user_id: 'u write:everything' }),
        400,
      ],
      [
        'user_id with spaces, send',
        post('/send', { user_id: 'u x', channel: 'inbox' }),
        400,
      ],
      [
        "other region's rest_url",
        post('/token', {
          user_id: 'u',
          rest_url: 'https://api.eu.courier.com',
        }),
        409,
      ],
    ];
    for (const [name, pending, expected] of checks) {
      const status = await pending;
      const ok = status === expected;
      if (!ok) failed++;
      console.log(
        `${ok ? 'PASS' : 'FAIL'}  ${name}: ${status} (expected ${expected})`
      );
    }
    // Only the five good requests reached Courier
    const scopesOk =
      calls.length === 5 &&
      calls
        .filter((call) => call.url === '/auth/issue-token')
        .every(
          (call) => JSON.parse(call.body).scope.split('user_id:').length === 2
        );
    if (!scopesOk) failed++;
    console.log(
      `${scopesOk ? 'PASS' : 'FAIL'}  only good requests reached Courier: ${
        calls.length
      } calls`
    );
  } finally {
    server.kill();
    mock.close();
  }
  process.exit(failed ? 1 : 0);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
