const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function callback({ error = null } = {}) {
  const calls = [];
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync('app/auth/callback/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(source, { exports: module.exports, URL, require(name) {
    if (name === 'next/server') return { NextResponse: { redirect: url => url.href } };
    return { createClient: async () => ({ auth: {
      verifyOtp: async value => { calls.push(value); return { error }; },
      exchangeCodeForSession: async value => { calls.push(value); return { error }; },
    } }) };
  } });
  return { calls, run: query => module.exports.GET({ url: 'https://lilypique.com/auth/callback' + query, nextUrl: new URL('https://lilypique.com/auth/callback' + query) }) };
}
test('recovery token is verified before opening password reset', async () => {
  const f = callback(); assert.equal(await f.run('?type=recovery&token_hash=secret'), 'https://lilypique.com/account/reset-password');
  assert.equal(f.calls[0].type, 'recovery'); assert.equal(f.calls[0].token_hash, 'secret');
});
test('invalid recovery token cannot open reset page', async () => {
  assert.equal(await callback({ error: new Error('expired') }).run('?type=recovery&token_hash=bad'), 'https://lilypique.com/account/forgot-password?reset=expired');
});
test('unsupported token types are not verified', async () => {
  const f = callback(); await f.run('?type=invite&token_hash=secret'); assert.equal(f.calls.length, 0);
});
test('signup confirms existing identity and redirects to account', async () => {
  assert.equal(await callback().run('?type=signup&token_hash=secret'), 'https://lilypique.com/account');
});
test('PKCE recovery and redirects use fixed same-site destinations', async () => {
  const f = callback(); assert.equal(await f.run('?code=test&type=recovery&next=https://evil.example'), 'https://lilypique.com/account/reset-password');
  assert.equal(f.calls[0], 'test');
});
test('email templates use the verified callback and correct token type', () => {
  for (const [file, type] of [['reset-password', 'recovery'], ['confirm-signup', 'signup']]) {
    const html = fs.readFileSync(`supabase/templates/${file}.html`, 'utf8');
    assert.ok(html.includes(`{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&amp;type=${type}`));
  }
});
