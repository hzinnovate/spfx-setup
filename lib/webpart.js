'use strict';

var fs = require('fs');
var path = require('path');

function buildWebPartSource(model) {
  var templatePath = path.join(__dirname, 'templates', 'config-webpart.ts');
  var template = fs.readFileSync(templatePath, 'utf8');
  return template
    .replace('__IMPORTS__', importsFor(model.propertyPane))
    .replace(/__CLASS__/g, model.className)
    .replace('__WELCOME_JSON__', JSON.stringify(model.welcomeText))
    .replace('__SITE_JSON__', JSON.stringify(model.siteUrl))
    .replace('__LOCALHOST_JSON__', JSON.stringify(model.localhostUrl))
    .replace('__SERVE_JSON__', JSON.stringify(model.serveCommand))
    .replace('__PROJECT_JSON__', JSON.stringify(model.listDescription));
}

function importsFor(propertyPane) {
  if (propertyPane === 'legacy') {
    return [
      "import { Version } from '@microsoft/sp-core-library';",
      'import {',
      '  BaseClientSideWebPart,',
      '  IPropertyPaneConfiguration,',
      '  PropertyPaneTextField',
      "} from '@microsoft/sp-webpart-base';"
    ].join('\n');
  }
  return [
    "import { Version } from '@microsoft/sp-core-library';",
    'import {',
    '  IPropertyPaneConfiguration,',
    '  PropertyPaneTextField',
    "} from '@microsoft/sp-property-pane';",
    "import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';"
  ].join('\n');
}

function findWebPartFile(projectDir, className) {
  var root = path.join(projectDir, 'src', 'webparts');
  if (!fs.existsSync(root)) return null;
  var expected = className + '.ts';
  var found = walk(root).filter(function (file) {
    return path.basename(file) === expected;
  });
  if (found.length) return found[0];
  var fallback = walk(root).filter(function (file) {
    return /WebPart\.tsx?$/.test(path.basename(file));
  });
  return fallback.length ? fallback[0] : null;
}

function walk(dir) {
  var entries = fs.readdirSync(dir);
  var files = [];
  entries.forEach(function (entry) {
    var full = path.join(dir, entry);
    var stat = fs.statSync(full);
    if (stat.isDirectory()) files = files.concat(walk(full));
    else files.push(full);
  });
  return files;
}

module.exports = {
  buildWebPartSource: buildWebPartSource,
  findWebPartFile: findWebPartFile
};
