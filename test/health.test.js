const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.EMAIL_PROVIDER = 'none';
process.env.USE_REDIS = 'false';
process.env.NODE_ENV = 'test';

const app = require('../server');

let server;
const PORT = 3099;

function fetchUrl(urlPath) {
  return new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${PORT}${urlPath}`, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, body: data, headers: res.headers });
      });
    }).on('error', reject);
  });
}

before(async () => {
  return new Promise((resolve) => {
    server = app.listen(PORT, '127.0.0.1', () => {
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET /api/health returns 200 OK and health JSON payload', async () => {
  const response = await fetchUrl('/api/health');
  assert.equal(response.statusCode, 200);
  const payload = JSON.parse(response.body);
  assert.equal(payload.status, 'healthy');
  assert.equal(payload.service, 'EchoTime Digital Time Capsule');
  assert.equal(payload.database, 'ok');
  assert.ok(payload.uptime >= 0);
});

test('GET / returns HTML index page', async () => {
  const response = await fetchUrl('/');
  assert.equal(response.statusCode, 200);
  assert.match(response.headers['content-type'], /html/);
  assert.match(response.body, /EchoTime/i);
});
