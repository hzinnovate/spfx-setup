'use strict';

var fs = require('fs');
var path = require('path');
var versions = require('./versions');
var serveCommands = require('./runfile').serveCommands;

var PACKAGE_KEYS = [
  '@microsoft/sp-build-web',
  '@microsoft/sp-core-library',
  '@microsoft/sp-webpart-base'
];

function readJson(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function dependencyVersion(pkg) {
  var groups = [pkg.dependencies || {}, pkg.devDependencies || {}];
  for (var i = 0; i < PACKAGE_KEYS.length; i++) {
    var key = PACKAGE_KEYS[i];
    for (var g = 0; g < groups.length; g++) {
      if (groups[g][key]) return groups[g][key];
    }
  }
  return '';
}

function matchSpec(versionText) {
  var match = String(versionText || '').match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return null;
  var exact = match[3] ? match[1] + '.' + match[2] + '.' + match[3] : '';
  if (exact) {
    var found = versions.CATALOG.filter(function (item) {
      return item.spfx === exact;
    });
    if (found.length === 1) return found[0];
  }
  var prefix = match[1] + '.' + match[2] + '.';
  var loose = versions.CATALOG.filter(function (item) {
    return item.spfx.indexOf(prefix) === 0;
  });
  return loose.length === 1 ? loose[0] : null;
}

function readNvmrc(projectDir) {
  var file = path.join(projectDir, '.nvmrc');
  if (!fs.existsSync(file)) return '';
  return fs.readFileSync(file, 'utf8').trim();
}

function diagnose(projectDir, detection) {
  var lines = ['SPFx doctor', 'Nothing was installed or removed.', ''];
  var pkg = readJson(path.join(projectDir, 'package.json'));
  if (!pkg) {
    lines.push('No package.json was found in ' + projectDir + '.');
    lines.push('Open an SPFx project folder and run: npx spfx-setup doctor');
    return { ok: false, report: lines.join('\n') };
  }
  var declared = dependencyVersion(pkg);
  var spec = matchSpec(declared);
  if (!spec) {
    lines.push('This folder is not a recognized SPFx project.');
    lines.push(declared
      ? 'Found a SharePoint package version ' + declared + ', and it is not in the supported list.'
      : 'package.json has no @microsoft/sp-core-library or @microsoft/sp-build-web dependency.');
    return { ok: false, report: lines.join('\n') };
  }
  var commands = serveCommands(spec);
  var nvmrc = readNvmrc(projectDir);
  var current = detection && detection.version ? detection.version : '';
  lines.push('Project: ' + projectDir);
  lines.push('SPFx packages: ' + spec.spfx);
  lines.push('SharePoint: ' + spec.product);
  lines.push('Toolchain: ' + (spec.toolchain === 'heft' ? 'Heft' : 'Gulp'));
  lines.push('Node.js required: ' + spec.node);
  lines.push(nvmrc
    ? '.nvmrc: ' + nvmrc
    : 'This project has no .nvmrc. Create one containing ' + spec.node + '.');
  if (nvmrc && nvmrc !== spec.node) {
    lines.push('.nvmrc says ' + nvmrc + '. This SharePoint release needs ' + spec.node + '.');
  }
  lines.push(current
    ? 'Node.js on this machine: ' + current
    : 'Node.js was not found on this machine.');
  if (current === spec.node) {
    lines.push('The selected Node.js matches this project.');
  } else {
    lines.push('Select the project Node.js with: nvm use ' + spec.node);
  }
  lines.push('Serve: ' + commands.start);
  lines.push('Certificate, before the first serve: ' + commands.trust);
  if (spec.http2Workaround) {
    lines.push('SharePoint 2016 needs HTTP/1. Start with: npm start');
  }
  return { ok: true, report: lines.join('\n') };
}

module.exports = {
  diagnose: diagnose,
  matchSpec: matchSpec
};
