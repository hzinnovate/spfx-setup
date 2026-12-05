'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var os = require('os');
var path = require('path');
var nvm = require('../lib/nvm');

test('windows nvm residue clears broken npm temp folders', function () {
  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-nvm-home-'));
  var broken = path.join(root, 'v8.17.0');
  fs.mkdirSync(broken, { recursive: true });
  fs.writeFileSync(path.join(broken, 'readme.txt'), 'incomplete');
  var tempName = 'nvm-npm-test-' + process.pid;
  var tempDir = path.join(os.tmpdir(), tempName);
  fs.mkdirSync(tempDir, { recursive: true });
  fs.writeFileSync(path.join(tempDir, 'npm-v6.13.4.zip'), 'x');
  nvm.clearWindowsNvmInstallResidue({ dir: root }, '8.17.0');
  assert.equal(fs.existsSync(broken), false);
  assert.equal(fs.existsSync(tempDir), false);
  fs.rmSync(root, { recursive: true, force: true });
});

test('windows node ready requires node.exe', function () {
  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-nvm-ready-'));
  var dir = path.join(root, 'v8.17.0');
  fs.mkdirSync(dir, { recursive: true });
  assert.equal(nvm.windowsNodeReady({ dir: root }, '8.17.0'), false);
  fs.writeFileSync(path.join(dir, 'node.exe'), 'x');
  assert.equal(nvm.windowsNodeReady({ dir: root }, '8.17.0'), true);
  fs.rmSync(root, { recursive: true, force: true });
});
