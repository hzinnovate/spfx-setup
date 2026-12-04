'use strict';

var fs = require('fs');
var path = require('path');
var mkdirp = require('./mkdirp');
var assets = require('./assets');
var webpart = require('./webpart');
var serveCommands = require('./runfile').serveCommands;

function projectModel(spec, projectName, webPart) {
  var commands = serveCommands(spec);
  var siteUrl = spec.target === 'online'
    ? 'https://your-tenant.sharepoint.com/sites/dev'
    : 'https://sharepoint.contoso.com/sites/dev';
  return {
    projectName: projectName,
    className: webPart.className,
    propertyPane: spec.propertyPane,
    welcomeText: 'Welcome to ' + projectName,
    siteUrl: siteUrl,
    localhostUrl: commands.localhost,
    serveCommand: commands.start,
    listDescription: 'Configuration for ' + projectName
  };
}

function customizeProject(projectDir, spec, projectName, webPart) {
  var model = projectModel(spec, projectName, webPart);
  fs.writeFileSync(path.join(projectDir, '.nvmrc'), spec.node + '\n');
  var webPartFile = webpart.findWebPartFile(projectDir, webPart.className);
  if (!webPartFile) {
    throw new Error('The generator did not create a web part file under src/webparts.');
  }
  fs.writeFileSync(webPartFile, webpart.buildWebPartSource(model));
  if (spec.http2Workaround) {
    writeServeHelper(projectDir);
  }
  if (spec.provisionList) {
    var ids = assets.createIds();
    var assetModel = {
      ids: ids,
      welcomeText: model.welcomeText,
      siteUrl: model.siteUrl,
      localhostUrl: model.localhostUrl,
      serveCommand: model.serveCommand,
      listDescription: model.listDescription
    };
    var assetDir = path.join(projectDir, 'sharepoint', 'assets');
    mkdirp(assetDir);
    fs.writeFileSync(path.join(assetDir, 'elements.xml'), assets.buildElementsXml(assetModel));
    fs.writeFileSync(path.join(assetDir, 'schema.xml'), assets.buildSchemaXml(assetModel));
    patchSolutionFile(projectDir, ids.feature);
  }
  return model;
}

function writeServeHelper(projectDir) {
  var scriptsDir = path.join(projectDir, 'scripts');
  mkdirp(scriptsDir);
  var helper = [
    "'use strict';",
    "process.env.NODE_NO_HTTP2 = '1';",
    "var spawn = require('child_process').spawn;",
    "var child = spawn('gulp', ['serve'], { stdio: 'inherit', shell: true, env: process.env });",
    "child.on('exit', function (code) { process.exit(code || 0); });",
    ''
  ].join('\n');
  fs.writeFileSync(path.join(scriptsDir, 'serve-sp2016.js'), helper);
  var packagePath = path.join(projectDir, 'package.json');
  if (!fs.existsSync(packagePath)) return;
  var pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  pkg.scripts = pkg.scripts || {};
  if (!pkg.scripts.start) {
    pkg.scripts.start = 'node ./scripts/serve-sp2016.js';
  }
  fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n');
}

function patchSolutionFile(projectDir, featureId) {
  var solutionPath = path.join(projectDir, 'config', 'package-solution.json');
  if (!fs.existsSync(solutionPath)) {
    throw new Error('config/package-solution.json was not created.');
  }
  var original = fs.readFileSync(solutionPath, 'utf8').replace(/^\uFEFF/, '');
  var pkg = JSON.parse(original);
  assets.patchPackageSolution(pkg, featureId);
  fs.writeFileSync(solutionPath, JSON.stringify(pkg, null, 2) + '\n');
}

module.exports = {
  projectModel: projectModel,
  customizeProject: customizeProject
};
