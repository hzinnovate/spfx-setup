'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var handoff = require('../lib/windows-handoff');

function sampleScript() {
  return handoff.buildScript({
    pid: 4321,
    directPath: 'C:\\Program Files\\nodejs\\node.exe',
    removalMethod: 'winget',
    restoreVersion: '26.10.0',
    projectNode: '8.17.0',
    scriptPath: 'C:\\Users\\me\\AppData\\Local\\npm-cache\\_npx\\spfx-setup.js',
    cwd: 'D:\\My personal',
    target: 'onprem',
    spfx: '1.4.1',
    name: 'Dummy',
    webpart: 'TwKesyHaiAp'
  });
}

test('windows handoff uninstalls node only after this process exits', function () {
  var script = sampleScript();
  var waitAt = script.indexOf('PID eq 4321');
  var uninstallAt = script.indexOf('winget uninstall -e --id OpenJS.NodeJS.LTS');
  var continueAt = script.indexOf('Continuing setup with nvm Node.js.');
  assert.ok(waitAt >= 0);
  assert.ok(uninstallAt > waitAt);
  assert.ok(continueAt > uninstallAt);
  assert.match(script, /OpenJS\.NodeJS\.LTS/);
  assert.match(script, /OpenJS\.NodeJS --disable-interactivity/);
  assert.ok(script.lastIndexOf('"%NODE_EXE%"') > uninstallAt);
});

test('windows handoff resumes with the answers and nvm node', function () {
  var script = sampleScript();
  assert.match(script, /--target onprem/);
  assert.match(script, /--spfx 1\.4\.1/);
  assert.match(script, /--name Dummy/);
  assert.match(script, /--webpart TwKesyHaiAp/);
  assert.match(script, /--cwd "D:\\My personal"/);
  assert.match(script, /--yes/);
  assert.match(script, /"%NVM_EXE%" install 26\.10\.0/);
  assert.match(script, /"%NVM_EXE%" install 8\.17\.0/);
  assert.match(script, /"%NVM_EXE%" use 26\.10\.0/);
  assert.match(script, /LOCALAPPDATA%\\nvm\\nvm\.exe/);
  assert.match(script, /Clearing nvm npm temp files and retrying Node\.js 8\.17\.0/);
  assert.match(script, /nvm-npm-\*/);
  assert.match(script, /:install_8_17_0/);
  assert.match(script, /TRY_8_17_0% GEQ 3/);
  var relaunch = script.slice(script.indexOf('Continuing setup with nvm Node.js.'));
  assert.equal(relaunch.indexOf('Program Files\\nodejs'), -1);
});

test('chocolatey node is uninstalled without winget', function () {
  var script = handoff.buildScript({
    pid: 9,
    directPath: 'C:\\ProgramData\\chocolatey\\bin\\node.exe',
    removalMethod: 'choco',
    restoreVersion: '22.23.5',
    projectNode: '22.23.5',
    scriptPath: 'D:\\spfx-setup\\bin\\spfx-setup.js',
    cwd: 'D:\\work',
    target: 'online',
    spfx: '1.21.1',
    name: 'Portal',
    webpart: 'HelloWorld'
  });
  assert.match(script, /choco uninstall nodejs -y/);
  assert.equal(script.indexOf('winget uninstall'), -1);
  assert.match(script, /:install_22_23_5/);
  assert.match(script, /Clearing nvm npm temp files and retrying Node\.js 22\.23\.5/);
});
