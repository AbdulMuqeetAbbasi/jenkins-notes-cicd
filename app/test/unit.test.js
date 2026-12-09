const test = require('node:test');
const assert = require('node:assert');
const { escapeHtml } = require('../server');

test('escapeHtml escapes dangerous characters', () => {
  assert.strictEqual(escapeHtml('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
});
