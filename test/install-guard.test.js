'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var guard = require('../bin/install-guard');
var resolveCommand = require('../lib/exec').resolveCommand;

test('npx is allowed and npm install into node_modules is refused', function () {
  assert.equal(guard.allowInstall({ npm_command: 'exec' }, 'C:\\cache\\_npx\\x\\node_modules\\spfx-setup'), true);
  assert.equal(guard.allowInstall({ npm_command: 'install' }, 'D:\\testing\\node_modules\\spfx-setup'), false);
  assert.equal(guard.allowInstall({ npm_command: 'install' }, 'D:\\spfx-setup'), true);
  if (process.platform === 'win32') {
    assert.equal(resolveCommand('npm'), 'npm.cmd');
    assert.equal(resolveCommand('yo'), 'yo.cmd');
  } else {
    assert.equal(resolveCommand('npm'), 'npm');
  }
});
