#!/usr/bin/env node
'use strict';

function allowInstall(env, cwd) {
  if (String(env && env.npm_command || '') === 'exec') return true;
  var parts = String(cwd || '').split(/[\\/]/);
  return parts.indexOf('node_modules') === -1;
}

function main() {
  if (allowInstall(process.env, process.cwd())) return;
  console.error('npm install does not set up SharePoint.');
  console.error('npx --yes spfx-setup');
  process.exit(1);
}

if (require.main === module) main();

module.exports = {
  allowInstall: allowInstall
};
