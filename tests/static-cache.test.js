import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const origin = 'https://f8.example';
const asset = '/assets/index-abc123.js';
const logo = '/logos/arklok.png';
const entries = {
  [asset]: { digest: 'abc', destination: 'script' },
  [logo]: { digest: 'def', destination: 'image' },
};
const source = readFileSync(new URL('../public/agenda-sw.js', import.meta.url), 'utf8')
  .replace('const STATIC_FILES = {}; const STARTUP_FILES = [];',
    'const STATIC_FILES = ' + JSON.stringify(entries) + '; const STARTUP_FILES = ' + JSON.stringify([asset]) + ';');

function setup() {
  const handlers = new Map(), stored = new Map(), network = [];
  let responseType = 'text/javascript', blocked = false;
  const self = { location: {origin}, addEventListener: (name, fn) => handlers.set(name, fn),
    skipWaiting: async () => {}, clients: {claim: async () => {}},
  };
  const cache = { match: async key => stored.get(key)?.clone(), put: async (key, res) => stored.set(key, res),
    keys: async () => [...stored.keys()].map(url => ({url})), delete: async req => stored.delete(req.url) };
  vm.runInNewContext(source, { self, URL, Request: class extends Request { constructor(input, options) { super(input.url ?? input, options); } }, caches: {open: async () => {
    if (blocked) throw Error('storage unavailable');
    return cache;
  }}, fetch: async req => {
    network.push(req);
    return new Response('asset', {headers: {'content-type': responseType}});
  }});
  const run = (type) => {
    let result;
    handlers.get(type)({waitUntil: p => { result = p; }});
    return result;
  };
  const request = (path, opts = {}) => {
    let result;
    const {headers, ...rest} = opts;
    handlers.get('fetch')({request: {url: new URL(path, origin).href, method: 'GET', mode: 'cors',
      destination: 'script', headers: new Headers(headers), ...rest}, respondWith: p => { result = p; }});
    return result;
  };
  return {run, request, stored, network, mime: x => {responseType=x;}, block: () => {blocked=true;}};
}

test('warms startup files and removes stale revisions without downloading unchanged assets again', async () => {
  const x = setup();
  x.stored.set(origin + asset + '?f8-revision=old', new Response('old'));
  await x.run('install');
  await x.run('activate');
  assert.deepEqual([...x.stored.keys()], [origin + asset + '?f8-revision=abc']);
  assert.equal(await (await x.request(asset)).text(), 'asset');
  assert.equal(x.network.length, 1);
  assert.equal(x.network[0].credentials, 'omit');
});

test('leaves navigation, API, private files, query strings, auth and writes outside the cache', () => {
  const x = setup();
  for (const [path, opts] of [
    ['/', {mode:'navigate'}], ['/api/agenda-push', {}], ['/uploads/visita.jpg', {destination:'image'}],
    ['https://db.example/rest/v1/perfis', {}], [asset + '?token=x', {}],
    [asset, {headers: {authorization:'Bearer test'}}], [asset, {headers: {range:'bytes=0-9'}}],
    [asset, {method:'POST'}], [asset, {destination:''}],
  ]) assert.equal(x.request(path, opts), undefined, path);
  assert.equal(x.stored.size, 0);
});

test('never caches fallback HTML and uses the network if cache storage is unavailable', async () => {
  const x = setup();
  x.mime('text/html');
  await x.request(logo, {destination:'image'});
  assert.equal(x.stored.size, 0);
  x.block();
  x.mime('text/javascript');
  assert.equal((await x.request(asset)).status, 200);
});
