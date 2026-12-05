'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var os = require('os');
var path = require('path');
var nvm = require('../lib/nvm');
var dist = require('../lib/windows-node-dist');
var handoff = require('../lib/windows-handoff');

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

test('windows node ready requires node.exe and npm', function () {
  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-nvm-ready-'));
  var dir = path.join(root, 'v8.17.0');
  fs.mkdirSync(dir, { recursive: true });
  assert.equal(nvm.windowsNodeReady({ dir: root }, '8.17.0'), false);
  fs.writeFileSync(path.join(dir, 'node.exe'), 'x');
  assert.equal(nvm.windowsNodeReady({ dir: root }, '8.17.0'), false);
  fs.writeFileSync(path.join(dir, 'npm.cmd'), 'x');
  assert.equal(nvm.windowsNodeReady({ dir: root }, '8.17.0'), true);
  fs.rmSync(root, { recursive: true, force: true });
});

test('official Windows Node download URL matches nodejs.org', function () {
  assert.equal(
    dist.distUrl('8.17.0', 'x64'),
    'https://nodejs.org/dist/v8.17.0/node-v8.17.0-win-x64.zip'
  );
});

test('windows handoff falls back to the official Node build', function () {
  var script = handoff.buildScript({
    pid: 4321,
    directPath: 'C:\\Program Files\\nodejs\\node.exe',
    removalMethod: 'winget',
    restoreVersion: '26.10.0',
    projectNode: '8.17.0',
    scriptPath: 'C:\\Users\\me\\AppData\\Local\\npm-cache\\_npx\\spfx-setup.js',
    cwd: 'D:\\My personal',
    target: 'onprem',
    spfx: '1.1.0',
    name: 'Dummy',
    webpart: 'HelloWorld',
    helperPath: 'C:\\Users\\me\\AppData\\Local\\Temp\\spfx-setup-node-dist.ps1'
  });
  assert.match(script, /"%NVM_EXE%" install 8\.17\.0/);
  assert.match(script, /Installing the official Windows build/);
  assert.match(script, /spfx-setup-node-dist\.ps1/);
  assert.match(script, /-Version 8\.17\.0/);
  assert.equal(script.indexOf('TRY_8_17_0'), -1);
});
