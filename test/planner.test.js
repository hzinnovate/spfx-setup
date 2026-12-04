'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var versions = require('../lib/versions');
var names = require('../lib/names');
var yo = require('../lib/yo-args');
var plan = require('../lib/node-plan');
var info = require('../lib/node-info');
var removal = require('../lib/remove-direct-node');

test('online list starts with the recommended Heft release', function () {
  var online = versions.listFor('online');
  assert.equal(online[0].spfx, '1.24.1');
  assert.equal(online[0].node, '26.14.0');
  assert.equal(online[0].toolchain, 'heft');
  assert.equal(online[0].recommended, true);
});

test('on-premises list is Subscription Edition, 2019, then 2016', function () {
  var onprem = versions.listFor('onprem');
  assert.deepEqual(onprem.map(function (item) { return item.spfx; }), ['1.5.1', '1.4.1', '1.1.0']);
  assert.equal(onprem[1].environment, 'onprem19');
  assert.equal(onprem[1].generator, '1.10.0');
  assert.equal(onprem[2].environment, 'onprem');
  assert.equal(onprem[2].http2Workaround, true);
  assert.equal(onprem[2].provisionList, false);
});

test('global packages follow the toolchain', function () {
  var heft = versions.globalPackages(versions.findVersion('online', '1.24.1'));
  assert.deepEqual(heft, ['yo@5.1.0', '@microsoft/generator-sharepoint@1.24.1']);
  var gulp = versions.globalPackages(versions.findVersion('online', '1.18.2'));
  assert.ok(gulp.indexOf('gulp-cli@2.3.0') !== -1);
  assert.ok(gulp.indexOf('@microsoft/generator-sharepoint@1.18.2') !== -1);
});

test('project and web part names are normalized', function () {
  assert.equal(names.normalizeProjectName('My Portal'), 'My-Portal');
  assert.equal(names.normalizeWebPartName('').display, 'HelloWorld');
  assert.equal(names.normalizeWebPartName('HelloWorld').className, 'HelloWorldWebPart');
  assert.equal(names.normalizeWebPartName('hero banner').display, 'HeroBanner');
  assert.throws(function () { names.normalizeProjectName('9bad'); });
});

test('generator arguments match the SharePoint release', function () {
  var modern = versions.findVersion('online', '1.24.1');
  var modernArgs = yo.buildYoArgs(modern, 'Portal', 'HelloWorld').join(' ');
  assert.match(modernArgs, /--framework none/);
  assert.match(modernArgs, /--component-type webpart/);
  assert.match(modernArgs, /--skip-install/);
  assert.equal(modernArgs.indexOf('is-domain-isolated'), -1);

  var gulpOnline = versions.findVersion('online', '1.18.2');
  var gulpArgs = yo.buildYoArgs(gulpOnline, 'Portal', 'HelloWorld').join(' ');
  assert.match(gulpArgs, /--is-domain-isolated false/);
  assert.match(gulpArgs, /--environment spo/);

  var server2019 = versions.findVersion('onprem', '1.4.1');
  assert.match(yo.buildYoArgs(server2019, 'Portal', 'HelloWorld').join(' '), /--environment onprem19/);

  var server2016 = versions.findVersion('onprem', '1.1.0');
  assert.match(yo.buildYoArgs(server2016, 'Portal', 'HelloWorld').join(' '), /--environment onprem/);

  var subscription = versions.findVersion('onprem', '1.5.1');
  var subscriptionArgs = yo.buildYoArgs(subscription, 'Portal', 'HelloWorld').join(' ');
  assert.match(subscriptionArgs, /--environment spo/);
  assert.equal(subscriptionArgs.indexOf('is-domain-isolated'), -1);
});

test('a direct Node install is moved to nvm without changing the default', function () {
  var result = plan.planNode({
    kind: 'direct',
    version: '20.11.0',
    nodePath: '/usr/local/bin/node'
  }, '18.20.8');
  assert.equal(result.ok, true);
  assert.equal(result.removeDirect, true);
  assert.equal(result.restoreVersion, '20.11.0');
  assert.equal(result.defaultVersion, '20.11.0');
  assert.equal(result.projectNode, '18.20.8');
});

test('nvm keeps its default when another version is installed for the project', function () {
  var result = plan.planNode({
    kind: 'nvm',
    version: '20.11.0',
    defaultVersion: '20.11.0'
  }, '22.23.5');
  assert.equal(result.removeDirect, false);
  assert.equal(result.installNvm, false);
  assert.equal(result.defaultVersion, '20.11.0');
  assert.equal(result.projectNode, '22.23.5');
});

test('a missing Node install becomes the nvm default', function () {
  var result = plan.planNode({ kind: 'none', nvmPresent: false }, '26.14.0');
  assert.equal(result.installNvm, true);
  assert.equal(result.defaultVersion, '26.14.0');
  assert.equal(result.removeDirect, false);
});

test('another version manager is left alone', function () {
  var result = plan.planNode({
    kind: 'other',
    manager: 'fnm',
    nodePath: '/home/me/.local/share/fnm/node'
  }, '22.23.5');
  assert.equal(result.ok, false);
  assert.match(result.message, /fnm/);
});

test('node install kind follows the path', function () {
  var nvmNode = info.detectNode({
    platform: 'linux',
    env: { HOME: '/home/me', NVM_DIR: '/home/me/.nvm' },
    exists: function (file) { return file === '/home/me/.nvm/nvm.sh'; },
    nodePath: '/home/me/.nvm/versions/node/v18.20.8/bin/node',
    nodeVersion: 'v18.20.8',
    nvmDefault: 'v18.20.8'
  });
  assert.equal(nvmNode.kind, 'nvm');
  assert.equal(nvmNode.version, '18.20.8');

  var direct = info.detectNode({
    platform: 'linux',
    env: { HOME: '/home/me' },
    exists: function () { return false; },
    nodePath: '/usr/local/bin/node',
    nodeVersion: 'v20.11.0'
  });
  assert.equal(direct.kind, 'direct');

  var fnm = info.detectNode({
    platform: 'linux',
    env: { HOME: '/home/me', FNM_DIR: '/home/me/.fnm' },
    exists: function () { return false; },
    nodePath: '/home/me/.fnm/node-versions/v20.11.0/installation/bin/node',
    nodeVersion: 'v20.11.0'
  });
  assert.equal(fnm.kind, 'other');
  assert.equal(fnm.manager, 'fnm');
});

test('removal plan recognizes known Node layouts', function () {
  assert.equal(removal.planRemoval({ platform: 'linux', dpkg: true, nodePath: '/usr/bin/node' }).method, 'apt');
  assert.equal(removal.planRemoval({ platform: 'linux', nodePath: '/usr/local/bin/node' }).method, 'usr-local');
  assert.equal(removal.planRemoval({ platform: 'linux', brewFormula: 'node', nodePath: '/opt/homebrew/bin/node' }).method, 'brew');
  assert.equal(removal.planRemoval({ platform: 'win32', nodePath: 'C:\\Program Files\\nodejs\\node.exe' }).method, 'winget');
  assert.equal(removal.planRemoval({ platform: 'linux', nodePath: '/opt/custom/bin/node' }).method, 'unknown');
});
