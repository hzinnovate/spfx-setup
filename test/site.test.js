'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var versions = require('../lib/versions');
var site = require('../bin/serve-site');

test('catalog.json matches the published version list', function () {
  var catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'catalog.json'), 'utf8'));
  assert.deepEqual(catalog, versions.publicCatalog());
});

test('the site only serves its own pages', function () {
  assert.equal(site.resolveSitePath('/'), 'index.html');
  assert.equal(site.resolveSitePath('/catalog.json'), 'catalog.json');
  assert.equal(site.resolveSitePath('/site.js?v=1'), 'site.js');
  assert.equal(site.resolveSitePath('/lib/cli.js'), null);
  assert.equal(site.resolveSitePath('/../lib/versions.js'), null);
  assert.equal(site.resolveSitePath('/%2e%2e/package.json'), null);
  assert.equal(site.resolveSitePath('/index.html/../../package.json'), null);
});
