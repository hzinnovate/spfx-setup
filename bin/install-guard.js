#!/usr/bin/env node
'use strict';

function allowInstall(env, cwd) {
  if (String(env && env.npm_command || '') === 'exec') return true;
  var parts = String(cwd || '').split(/[\\/]/);
  return parts.indexOf('node_modules') === -1;
}

function main() {
  if (allowInstall(process.env, process.cwd())) return;
  console.error('spfx-setup is not installed into a project.');
  console.error('Run it with:');
  console.error('');
  console.error('  npx --yes spfx-setup');
  console.error('');
  process.exit(1);
}

if (require.main === module) main();

module.exports = {
  allowInstall: allowInstall
};
