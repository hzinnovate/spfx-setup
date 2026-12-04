'use strict';

// Versions follow Microsoft's SPFx compatibility table and the generator's
// own Node engine range. Node patch numbers are the latest LTS of that line
// as published on nodejs.org (December 2026).

var CATALOG = [
  online('1.24.1', '26.14.0', '5.1.0', 'heft', true, false),
  online('1.23.2', '22.23.5', '5.1.0', 'heft', false, true),
  online('1.22.2', '22.23.5', '5.1.0', 'heft', false, true),
  online('1.21.1', '22.23.5', '5.1.0', 'gulp', false, true),
  online('1.20.0', '18.20.8', '5.1.0', 'gulp', false, true),
  online('1.19.0', '18.20.8', '5.1.0', 'gulp', false, true),
  online('1.18.2', '18.20.8', '5.1.0', 'gulp', false, true),
  online('1.17.4', '16.20.2', '4.3.1', 'gulp', false, true),
  online('1.16.1', '16.20.2', '4.3.1', 'gulp', false, true),
  online('1.15.2', '16.20.2', '4.3.1', 'gulp', false, true),
  online('1.14.0', '14.21.3', '4.3.1', 'gulp', false, true),
  online('1.12.1', '14.21.3', '4.3.1', 'gulp', false, true),
  online('1.11.0', '10.24.1', '3.1.1', 'gulp', false, true),
  online('1.10.0', '10.24.1', '3.1.1', 'gulp', false, true),
  onPrem({
    spfx: '1.5.1',
    generator: '1.5.1',
    node: '8.17.0',
    yo: '3.1.1',
    environment: 'spo',
    domainIsolatedFlag: false,
    product: 'SharePoint Server Subscription Edition (23H1 or later)',
    label: 'SharePoint Server Subscription Edition (23H1+)    SPFx 1.5.1    Node.js 8.17.0'
  }),
  onPrem({
    spfx: '1.4.1',
    generator: '1.10.0',
    node: '8.17.0',
    yo: '3.1.1',
    environment: 'onprem19',
    domainIsolatedFlag: true,
    product: 'SharePoint Server 2019',
    label: 'SharePoint Server 2019    SPFx 1.4.1    Node.js 8.17.0'
  }),
  onPrem({
    spfx: '1.1.0',
    generator: '1.10.0',
    node: '8.17.0',
    yo: '3.1.1',
    environment: 'onprem',
    domainIsolatedFlag: true,
    product: 'SharePoint Server 2016 Feature Pack 2',
    label: 'SharePoint Server 2016 Feature Pack 2    SPFx 1.1.0    Node.js 8.17.0',
    http2Workaround: true,
    provisionList: false
  })
];

function online(spfx, node, yo, toolchain, recommended, domainIsolatedFlag) {
  var parts = ['SPFx ' + spfx];
  if (recommended) parts.push('recommended');
  if (toolchain === 'gulp' && spfx === '1.21.1') parts.push('last Gulp release');
  parts.push(toolchain === 'heft' ? 'Heft' : 'Gulp');
  parts.push('Node.js ' + node);
  return {
    target: 'online',
    spfx: spfx,
    generator: spfx,
    node: node,
    yo: yo,
    toolchain: toolchain,
    environment: 'spo',
    domainIsolatedFlag: domainIsolatedFlag,
    propertyPane: 'modern',
    provisionList: true,
    http2Workaround: false,
    recommended: recommended,
    product: 'SharePoint Online',
    label: parts.join('    ')
  };
}

function onPrem(spec) {
  return {
    target: 'onprem',
    spfx: spec.spfx,
    generator: spec.generator,
    node: spec.node,
    yo: spec.yo,
    toolchain: 'gulp',
    environment: spec.environment,
    domainIsolatedFlag: spec.domainIsolatedFlag,
    propertyPane: 'legacy',
    provisionList: spec.provisionList !== false,
    http2Workaround: !!spec.http2Workaround,
    recommended: false,
    product: spec.product,
    label: spec.label
  };
}

function listFor(target) {
  return CATALOG.filter(function (item) {
    return item.target === target;
  });
}

function findVersion(target, spfx) {
  var matches = listFor(target).filter(function (item) {
    return item.spfx === spfx;
  });
  return matches.length ? matches[0] : null;
}

function globalPackages(spec) {
  var packages = [
    'yo@' + spec.yo,
    '@microsoft/generator-sharepoint@' + spec.generator
  ];
  if (spec.toolchain === 'gulp') {
    packages.push('gulp-cli@2.3.0');
  }
  return packages;
}

function publicCatalog() {
  var serveCommands = require('./runfile').serveCommands;
  return CATALOG.map(function (item) {
    return {
      target: item.target,
      spfx: item.spfx,
      generator: item.generator,
      node: item.node,
      toolchain: item.toolchain,
      environment: item.environment,
      domainIsolatedFlag: item.domainIsolatedFlag,
      product: item.product,
      label: item.label,
      recommended: !!item.recommended,
      http2Workaround: !!item.http2Workaround,
      provisionList: !!item.provisionList,
      packages: globalPackages(item),
      serve: serveCommands(item)
    };
  });
}

module.exports = {
  CATALOG: CATALOG,
  listFor: listFor,
  findVersion: findVersion,
  globalPackages: globalPackages,
  publicCatalog: publicCatalog
};
