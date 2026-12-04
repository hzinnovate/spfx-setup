'use strict';

var fs = require('fs');
var run = require('./exec').run;
var tryRunSync = require('./exec').tryRunSync;

function planRemoval(info) {
  if (info.platform === 'win32') {
    return {
      method: info.chocolatey ? 'choco' : 'winget',
      summary: info.chocolatey
        ? 'choco uninstall nodejs -y'
        : 'winget uninstall OpenJS.NodeJS and OpenJS.NodeJS.LTS'
    };
  }
  if (info.dpkg) {
    return { method: 'apt', summary: 'sudo apt-get remove -y nodejs npm' };
  }
  if (info.brewFormula) {
    return { method: 'brew', formula: info.brewFormula, summary: 'brew uninstall ' + info.brewFormula };
  }
  if (info.snap) {
    return { method: 'snap', summary: 'sudo snap remove node' };
  }
  var normalized = String(info.nodePath || '').replace(/\\/g, '/');
  if (normalized === '/usr/local/bin/node') {
    return { method: 'usr-local', summary: 'Remove the official Node.js files under /usr/local' };
  }
  return {
    method: 'unknown',
    summary: 'Node.js at ' + info.nodePath + ' is not a known installer layout, so it was not removed.'
  };
}

function probeRemoval(nodePath) {
  var info = {
    platform: process.platform,
    nodePath: nodePath,
    dpkg: false,
    brewFormula: null,
    snap: false,
    chocolatey: false
  };
  if (process.platform === 'win32') {
    info.chocolatey = nodePath.toLowerCase().indexOf('chocolatey') !== -1;
    return info;
  }
  var dpkg = tryRunSync('dpkg', ['-S', nodePath]);
  info.dpkg = dpkg.ok && dpkg.stdout.indexOf('nodejs') !== -1;
  if (nodePath === '/snap/bin/node' || nodePath.indexOf('/snap/') === 0) info.snap = true;
  var brew = tryRunSync('brew', ['--prefix']);
  if (brew.ok) {
    var prefix = brew.stdout.trim();
    if (nodePath.indexOf(prefix) === 0) {
      var formula = tryRunSync('brew', ['list', '--formula']);
      var names = formula.ok ? formula.stdout.split(/\s+/) : [];
      if (names.indexOf('node') !== -1 && nodePath.indexOf('/node@') === -1) info.brewFormula = 'node';
      var versioned = nodePath.match(/node@\d+/);
      if (versioned && names.indexOf(versioned[0]) !== -1) info.brewFormula = versioned[0];
    }
  }
  return info;
}

async function removeDirectNode(nodePath, commands) {
  var info = probeRemoval(nodePath);
  var plan = planRemoval(info);
  if (plan.method === 'unknown') {
    throw new Error(plan.summary + ' Uninstall that Node.js yourself, install nvm, and run this command again.');
  }
  commands.push(plan.summary);
  if (plan.method === 'apt') {
    var aptEnv = Object.assign({}, process.env, { DEBIAN_FRONTEND: 'noninteractive' });
    try {
      await asRoot(['apt-get', 'remove', '-y', 'nodejs', 'npm'], aptEnv);
    } catch (error) {
      await asRoot(['apt-get', 'remove', '-y', 'nodejs'], aptEnv);
    }
  } else if (plan.method === 'brew') {
    await run('brew', ['uninstall', plan.formula], { stdio: 'inherit' });
  } else if (plan.method === 'snap') {
    await asRoot(['snap', 'remove', 'node'], process.env);
  } else if (plan.method === 'usr-local') {
    await asRoot([
      'rm', '-rf',
      '/usr/local/bin/node',
      '/usr/local/bin/npm',
      '/usr/local/bin/npx',
      '/usr/local/bin/corepack',
      '/usr/local/lib/node_modules',
      '/usr/local/include/node',
      '/usr/local/share/doc/node',
      '/usr/local/share/man/man1/node.1'
    ], process.env);
  } else if (plan.method === 'choco') {
    await run('choco', ['uninstall', 'nodejs', '-y'], { stdio: 'inherit' });
  } else if (plan.method === 'winget') {
    await wingetUninstall('OpenJS.NodeJS.LTS');
    await wingetUninstall('OpenJS.NodeJS');
  }
  if (fs.existsSync(nodePath)) {
    throw new Error('Node.js is still at ' + nodePath + '. Uninstall it from the system, then run this command again.');
  }
}

async function asRoot(args, env) {
  if (process.platform !== 'win32' && typeof process.getuid === 'function' && process.getuid() !== 0) {
    await run('sudo', args, { stdio: 'inherit', env: env });
    return;
  }
  await run(args[0], args.slice(1), { stdio: 'inherit', env: env });
}

async function wingetUninstall(id) {
  try {
    await run('winget', ['uninstall', '-e', '--id', id, '--accept-source-agreements'], { stdio: 'inherit' });
  } catch (error) {
    // The other Node.js package id may be the one that is installed.
  }
}

module.exports = {
  planRemoval: planRemoval,
  probeRemoval: probeRemoval,
  removeDirectNode: removeDirectNode
};
