// The Deep Field block in index.html must be what tools/deepfield-sync.mjs wrote: the release's
// tokens.css (fonts inlined) and bundle.css, byte for byte, at the version it names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { BEGIN, END } from '../tools/deepfield-sync.mjs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const block = html.slice(html.indexOf(BEGIN) + BEGIN.length, html.indexOf(END));
const head = block.match(/deepfield (\d+\.\d+\.\d+) .*\n\s+tokens\.css sha256 ([0-9a-f]{64}).*\n\s+bundle\.css sha256 ([0-9a-f]{64})/);
const [, version, tokensSha, bundleSha] = head || [];
const tokens = block.split('/* deepfield:tokens */\n')[1]?.split('\n/* deepfield:bundle */\n')[0] ?? '';
const bundle = block.split('\n/* deepfield:bundle */\n')[1]?.replace(/\n$/, '') ?? '';

test('index.html carries exactly one deepfield block with version and hashes', () => {
  assert.equal(html.split(BEGIN).length, 2);
  assert.ok(head, 'header comment');
});

test('bundle.css is unchanged', () => {
  assert.equal(sha(bundle), bundleSha);
});

test('tokens.css is unchanged apart from the inlined fonts', () => {
  const original = tokens.replace(/url\("data:font\/woff2;base64,[A-Za-z0-9+/=]+"\)/g, () => 'FONT');
  const names = [...tokens.matchAll(/font-family: "([^"]+)"[^}]*?font-weight: (\d+)/g)];
  assert.ok(names.length > 0, 'font faces present');
  // Rebuild the file names from each @font-face rule, in order, and compare the hash.
  let i = 0;
  const files = [...tokens.matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => {
    const family = m[0].match(/font-family:\s*"([^"]+)"/)[1].toLowerCase().replaceAll(' ', '-');
    const weight = m[0].match(/font-weight:\s*(\d+)/)[1];
    return `${family}-latin-${weight}-normal.woff2`;
  });
  const restored = original.replace(/FONT/g, () => `url("fonts/${files[i++]}")`);
  assert.equal(sha(restored), tokensSha);
  assert.match(tokens, new RegExp(`--deepfield-version:\\s*"${version.replaceAll('.', '\\.')}"`));
});

test('the page allows the inlined fonts and nothing else new', () => {
  assert.match(html, /font-src data:/);
  assert.doesNotMatch(tokens, /url\("fonts\//);
});
