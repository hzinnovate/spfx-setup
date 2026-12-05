'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var os = require('os');
var path = require('path');
var versions = require('../lib/versions');
var names = require('../lib/names');
var customize = require('../lib/customize');
var webpart = require('../lib/webpart');
var assets = require('../lib/assets');
var runfile = require('../lib/runfile');
var cli = require('../lib/cli');

test('web part source reads the Config list', function () {
  var modern = webpart.buildWebPartSource({
    className: 'HelloWorldWebPart',
    propertyPane: 'modern',
    welcomeText: 'Welcome to Portal',
    siteUrl: 'https://contoso.sharepoint.com/sites/dev',
    localhostUrl: 'https://localhost:4321',
    serveCommand: 'npm start',
    listDescription: 'Configuration for Portal'
  });
  assert.match(modern, /class HelloWorldWebPart/);
  assert.match(modern, /@microsoft\/sp-property-pane/);
  assert.match(modern, /LIST_TITLE = 'Config'/);
  assert.match(modern, /Welcome to Portal/);
  assert.equal(modern.indexOf('?.'), -1);

  var legacy = webpart.buildWebPartSource({
    className: 'HelloWorldWebPart',
    propertyPane: 'legacy',
    welcomeText: 'Welcome to Portal',
    siteUrl: 'https://sharepoint.contoso.com',
    localhostUrl: 'https://localhost:4321',
    serveCommand: 'npm start',
    listDescription: 'Configuration for Portal'
  });
  assert.match(legacy, /@microsoft\/sp-webpart-base/);
  assert.equal(legacy.indexOf('@microsoft/sp-property-pane'), -1);
});

test('Config list xml escapes text and package-solution deploys the feature', function () {
  var ids = assets.createIds();
  var xml = assets.buildElementsXml({
    ids: ids,
    welcomeText: 'Welcome <team>',
    siteUrl: 'https://contoso.sharepoint.com',
    localhostUrl: 'https://localhost:4321',
    serveCommand: 'gulp serve',
    listDescription: 'Configuration'
  });
  assert.match(xml, /Title="Config"/);
  assert.match(xml, /Welcome &lt;team&gt;/);
  assert.match(xml, /Name="WelcomeText"/);
  assert.match(assets.buildSchemaXml({ ids: ids }), /ContentTypeRef ID="/);

  var patched = assets.patchPackageSolution({
    solution: { name: 'portal', skipFeatureDeployment: true, features: [{ title: 'portal Feature', assets: {} }] },
    paths: { zippedPackage: 'solution/portal.sppkg' }
  }, ids.feature);
  assert.equal(patched.solution.skipFeatureDeployment, false);
  assert.deepEqual(patched.solution.features[0].assets.elementManifests, ['elements.xml']);
  assert.deepEqual(patched.solution.features[0].assets.elementFiles, ['schema.xml']);
});

test('customize writes the web part, list, and node pin', function () {
  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-setup-'));
  var project = path.join(root, 'Portal');
  fs.mkdirSync(path.join(project, 'src', 'webparts', 'helloWorld'), { recursive: true });
  fs.mkdirSync(path.join(project, 'config'), { recursive: true });
  fs.writeFileSync(path.join(project, 'src', 'webparts', 'helloWorld', 'HelloWorldWebPart.ts'), 'export default class Placeholder {}\n');
  fs.writeFileSync(path.join(project, 'config', 'package-solution.json'), JSON.stringify({
    solution: { name: 'portal', skipFeatureDeployment: true },
    paths: { zippedPackage: 'solution/portal.sppkg' }
  }));
  fs.writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'portal', scripts: {} }));

  var spec = versions.findVersion('online', '1.18.2');
  var webPart = names.normalizeWebPartName('HelloWorld');
  customize.customizeProject(project, spec, 'Portal', webPart);

  assert.equal(fs.readFileSync(path.join(project, '.nvmrc'), 'utf8').trim(), '18.20.8');
  var source = fs.readFileSync(path.join(project, 'src', 'webparts', 'helloWorld', 'HelloWorldWebPart.ts'), 'utf8');
  assert.match(source, /Welcome to Portal/);
  assert.match(fs.readFileSync(path.join(project, 'sharepoint', 'assets', 'elements.xml'), 'utf8'), /Title="Config"/);
  var solution = JSON.parse(fs.readFileSync(path.join(project, 'config', 'package-solution.json'), 'utf8'));
  assert.equal(solution.solution.skipFeatureDeployment, false);
  assert.equal(solution.solution.features[0].assets.elementManifests[0], 'elements.xml');
});

test('SharePoint 2016 gets the HTTP/1 serve helper and no feature xml', function () {
  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-setup-'));
  var project = path.join(root, 'Classic');
  fs.mkdirSync(path.join(project, 'src', 'webparts', 'helloWorld'), { recursive: true });
  fs.writeFileSync(path.join(project, 'src', 'webparts', 'helloWorld', 'HelloWorldWebPart.ts'), 'export default class Placeholder {}\n');
  fs.writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'classic', scripts: { build: 'gulp bundle' } }));
  var spec = versions.findVersion('onprem', '1.1.0');
  customize.customizeProject(project, spec, 'Classic', names.normalizeWebPartName('HelloWorld'));
  assert.equal(fs.existsSync(path.join(project, 'sharepoint', 'assets', 'elements.xml')), false);
  assert.match(fs.readFileSync(path.join(project, 'scripts', 'serve-sp2016.js'), 'utf8'), /NODE_NO_HTTP2/);
  var pkg = JSON.parse(fs.readFileSync(path.join(project, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.start, 'node ./scripts/serve-sp2016.js');
  assert.equal(pkg.scripts.build, 'gulp bundle');
});

test('setup notes include node, packages, commands, and the local URL', function () {
  var spec = versions.findVersion('online', '1.24.1');
  var text = runfile.buildSetupText({
    spec: spec,
    projectName: 'Portal',
    projectDir: '/work/Portal',
    webPartName: 'HelloWorld',
    nodeSummary: 'Node.js was already managed by nvm.',
    packages: versions.globalPackages(spec),
    commands: ['nvm install 26.14.0', 'npm install --global yo@5.1.0'],
    platform: 'linux',
    defaultVersion: '22.23.5',
    welcomeText: 'Welcome to Portal',
    packageName: 'portal',
    error: ''
  });
  assert.match(text, /Node\.js for this project: 26\.14\.0/);
  assert.match(text, /@microsoft\/generator-sharepoint@1\.24\.1/);
  assert.match(text, /nvm install 26\.14\.0/);
  assert.match(text, /https:\/\/localhost:4321/);
  assert.match(text, /npm start/);
  assert.match(text, /Name: Config/);
  assert.match(text, /WelcomeText/);
  assert.match(text, /The nvm default stays 22\.23\.5/);

  var classic = runfile.buildSetupText({
    spec: versions.findVersion('onprem', '1.1.0'),
    projectName: 'Classic',
    projectDir: '/work/Classic',
    webPartName: 'HelloWorld',
    nodeSummary: 'Moved.',
    packages: ['yo@3.1.1'],
    commands: ['nvm install 8.17.0'],
    platform: 'linux',
    defaultVersion: '20.11.0',
    welcomeText: 'Welcome to Classic',
    packageName: 'classic',
    error: ''
  });
  assert.match(classic, /NODE_NO_HTTP2/);
  assert.match(classic, /gulp trust-dev-cert/);
});

test('dry run prints the plan and does not create the project', async function () {
  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-setup-'));
  var code = await cli.main([
    '--target', 'online',
    '--spfx', '1.18.2',
    '--name', 'SamplePortal',
    '--webpart', 'HelloWorld',
    '--cwd', root,
    '--dry-run'
  ]);
  assert.equal(code, 0);
  assert.equal(fs.existsSync(path.join(root, 'SamplePortal')), false);
});

test('an existing project folder is rejected before setup starts', async function () {
  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'spfx-setup-'));
  fs.mkdirSync(path.join(root, 'Dummy'));
  await assert.rejects(function () {
    return cli.main([
      '--target', 'onprem',
      '--spfx', '1.1.0',
      '--name', 'Dummy',
      '--webpart', 'HelloWorld',
      '--cwd', root,
      '--dry-run'
    ]);
  }, /already exists/);
});
