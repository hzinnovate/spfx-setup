'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var os = require('os');
var path = require('path');
var doctor = require('../lib/doctor');
var cli = require('../lib/cli');

function project(dir, version, nvmrc) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
    dependencies: { '@microsoft/sp-core-library': '~' + version },
    devDependencies: { '@microsoft/sp-build-web': version }
  }, null, 2));
  if (nvmrc) fs.writeFileSync(path.join(dir, '.nvmrc'), nvmrc + '\n');
}

test('doctor names the Node version for an existing SharePoint 2019 project', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-doctor-'));
  project(dir, '1.4.1', '8.17.0');
  var result = doctor.diagnose(dir, { version: '22.19.0' });
  assert.equal(result.ok, true);
  assert.match(result.report, /Nothing was installed or removed/);
  assert.match(result.report, /SharePoint Server 2019/);
  assert.match(result.report, /Node\.js required: 8\.17\.0/);
  assert.match(result.report, /nvm use 8\.17\.0/);
  assert.match(result.report, /gulp trust-dev-cert/);
  assert.match(result.report, /Serve: gulp serve/);
});

test('doctor accepts a matching Node.js version', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-doctor-'));
  project(dir, '1.4.1', '8.17.0');
  var result = doctor.diagnose(dir, { version: '8.17.0' });
  assert.match(result.report, /matches this project/);
  assert.equal(result.report.indexOf('nvm use 8.17.0'), -1);
});

test('doctor does not create a project or change the machine', async function () {
  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-doctor-'));
  var dir = path.join(root, 'Demo');
  project(dir, '1.18.2', '18.20.8');
  var code = await cli.main(['doctor', '--cwd', dir]);
  assert.equal(code, 0);
  assert.equal(fs.existsSync(path.join(root, 'Demo', 'src')), false);
});

test('creating a project still rejects an unknown argument', async function () {
  await assert.rejects(function () {
    return cli.main(['--unknown']);
  }, /Unknown argument/);
});
