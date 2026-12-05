'use strict';

var fs = require('fs');
var os = require('os');
var path = require('path');
var run = require('./exec').run;

var NVM_VERSION = 'v0.41.0';

function shQuote(value) {
  return "'" + String(value).replace(/'/g, "'\\''") + "'";
}

function displayCommand(parts) {
  return parts.map(function (part) {
    var text = String(part);
    if (/[\s"]/.test(text)) return '"' + text.replace(/"/g, '\\"') + '"';
    return text;
  }).join(' ');
}

function nvmDirectory(env) {
  if (env.NVM_DIR) return env.NVM_DIR;
  var home = env.HOME || env.USERPROFILE || os.homedir();
  return path.join(home, '.nvm');
}

function commandExists(name) {
  if (process.platform === 'win32') return false;
  try {
    require('child_process').execFileSync('/bin/sh', ['-c', 'command -v ' + name], { stdio: 'ignore' });
    return true;
  } catch (error) {
    return false;
  }
}

function windowsNvmExe(env) {
  var candidates = [];
  if (env.NVM_HOME) candidates.push(path.join(env.NVM_HOME, 'nvm.exe'));
  if (env.ProgramFiles) candidates.push(path.join(env.ProgramFiles, 'nvm', 'nvm.exe'));
  candidates.push('C:\\Program Files\\nvm\\nvm.exe');
  if (env.LOCALAPPDATA) candidates.push(path.join(env.LOCALAPPDATA, 'nvm', 'nvm.exe'));
  if (env.APPDATA) candidates.push(path.join(env.APPDATA, 'nvm', 'nvm.exe'));
  for (var i = 0; i < candidates.length; i++) {
    if (candidates[i] && fs.existsSync(candidates[i])) return candidates[i];
  }
  return null;
}

function childEnv(base, nodeVersion) {
  var env = {};
  Object.keys(base).forEach(function (key) {
    env[key] = base[key];
  });
  var major = parseInt(String(nodeVersion).split('.')[0], 10);
  if (major < 16) delete env.NODE_OPTIONS;
  env.CI = 'true';
  return env;
}

async function bashNvm(dir, body, cwd, env) {
  var file = path.join(os.tmpdir(), 'spfx-setup-' + process.pid + '-' + Date.now() + '.sh');
  var script = [
    '#!/bin/bash',
    'export NVM_DIR=' + shQuote(dir),
    '. "$NVM_DIR/nvm.sh"',
    body,
    'status=$?',
    'if [ "$status" -ne 0 ]; then exit "$status"; fi',
    ''
  ].join('\n');
  fs.writeFileSync(file, script, { mode: 493 });
  try {
    await run('bash', [file], { cwd: cwd, env: env || process.env, stdio: 'inherit' });
  } finally {
    try { fs.unlinkSync(file); } catch (ignore) { /* temp script */ }
  }
}

async function installNvm(env, commands) {
  if (process.platform === 'win32') {
    var existing = windowsNvmExe(env);
    if (existing) {
      commands.push('nvm already installed at ' + existing);
      return { dir: path.dirname(existing), exe: existing };
    }
    var winget = ['winget', 'install', '-e', '--id', 'CoreyButler.NVMforWindows', '--accept-package-agreements', '--accept-source-agreements'];
    commands.push(displayCommand(winget));
    try {
      await run(winget[0], winget.slice(1), { stdio: 'inherit' });
    } catch (error) {
      throw new Error('Could not install nvm-windows. Install it from https://github.com/coreybutler/nvm-windows/releases and run this command again.\n' + error.message);
    }
    var installed = windowsNvmExe(process.env);
    if (!installed) {
      throw new Error('nvm-windows installed, but nvm.exe was not found. Open a new terminal and run this command again.');
    }
    return { dir: path.dirname(installed), exe: installed };
  }

  var dir = nvmDirectory(env);
  var script = path.join(dir, 'nvm.sh');
  if (fs.existsSync(script)) {
    commands.push('nvm already installed at ' + dir);
    return { dir: dir, exe: null };
  }
  if (!commandExists('curl') && !commandExists('wget')) {
    throw new Error('curl or wget is required to install nvm.');
  }
  var url = 'https://raw.githubusercontent.com/nvm-sh/nvm/' + NVM_VERSION + '/install.sh';
  var installer = commandExists('curl')
    ? 'curl -fsSL ' + shQuote(url) + ' | bash'
    : 'wget -qO- ' + shQuote(url) + ' | bash';
  commands.push(installer);
  var installEnv = childEnv(env, '22.0.0');
  installEnv.NVM_DIR = dir;
  await run('bash', ['-c', installer], { stdio: 'inherit', env: installEnv });
  if (!fs.existsSync(script)) {
    throw new Error('nvm install finished, but ' + script + ' is missing.');
  }
  return { dir: dir, exe: null };
}

function windowsNodeReady(handle, version) {
  var dir = windowsVersionDir(handle, version);
  return fs.existsSync(path.join(dir, 'node.exe')) &&
    (fs.existsSync(path.join(dir, 'npm.cmd')) || fs.existsSync(path.join(dir, 'npm')));
}

function clearWindowsNvmInstallResidue(handle, version) {
  var tempRoot = os.tmpdir();
  try {
    fs.readdirSync(tempRoot).forEach(function (name) {
      if (name.indexOf('nvm-npm-') !== 0) return;
      try {
        fs.rmSync(path.join(tempRoot, name), { recursive: true, force: true });
      } catch (ignore) { /* temp folder may be locked */ }
    });
  } catch (ignore) { /* temp folder may be unavailable */ }
  ['v' + version, version].forEach(function (folder) {
    var dir = path.join(handle.dir, folder);
    if (!fs.existsSync(dir)) return;
    var ready = fs.existsSync(path.join(dir, 'node.exe')) &&
      (fs.existsSync(path.join(dir, 'npm.cmd')) || fs.existsSync(path.join(dir, 'npm')));
    if (!ready) {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch (ignore) { /* incomplete install folder */ }
    }
  });
}

async function installNode(handle, version, commands) {
  if (process.platform === 'win32') {
    if (windowsNodeReady(handle, version)) {
      commands.push('nvm already has Node.js ' + version);
      return;
    }
    commands.push('nvm install ' + version);
    try {
      await run(handle.exe, ['install', version], { stdio: 'inherit' });
    } catch (ignore) {
      // nvm-windows 1.2.x fails on older npm zips. Fall back to nodejs.org.
    }
    if (windowsNodeReady(handle, version)) return;
    clearWindowsNvmInstallResidue(handle, version);
    console.log('nvm could not finish Node.js ' + version + '. Installing the official Windows build.');
    await require('./windows-node-dist').installFromDist(handle.dir, version, commands);
    if (!windowsNodeReady(handle, version)) {
      throw new Error('Could not install Node.js ' + version + ' from nvm or nodejs.org.');
    }
    return;
  }
  commands.push('nvm install ' + version);
  await bashNvm(handle.dir, 'nvm install ' + shQuote(version));
}

async function setDefault(handle, version, commands) {
  if (process.platform === 'win32') return;
  commands.push('nvm alias default ' + version);
  await bashNvm(handle.dir, 'nvm alias default ' + shQuote(version));
}

async function useNode(handle, version, commands) {
  if (process.platform !== 'win32') return;
  commands.push('nvm use ' + version);
  await run(handle.exe, ['use', version], { stdio: 'inherit' });
  var symlink = process.env.NVM_SYMLINK || 'C:\\Program Files\\nodejs';
  if (fs.existsSync(path.join(symlink, 'node.exe'))) {
    process.env.PATH = symlink + path.delimiter + process.env.PATH;
    process.env.NVM_SYMLINK = symlink;
  }
}

function windowsVersionDir(handle, version) {
  var named = path.join(handle.dir, 'v' + version);
  if (fs.existsSync(named)) return named;
  return path.join(handle.dir, version);
}

function windowsCommand(handle, version, command) {
  var file = path.join(windowsVersionDir(handle, version), command + '.cmd');
  if (fs.existsSync(file)) return file;
  return command;
}

function preferWindowsNode(env, nodeDir) {
  var pathKey = 'Path';
  Object.keys(env).forEach(function (key) {
    if (key.toLowerCase() === 'path') pathKey = key;
  });
  var next = nodeDir + path.delimiter + (env[pathKey] || '');
  env[pathKey] = next;
  env.Path = next;
  env.PATH = next;
}

async function runWithNode(handle, version, command, args, cwd, baseEnv, commands) {
  var parts = [command].concat(args || []);
  if (process.platform === 'win32') {
    var nodeDir = windowsVersionDir(handle, version);
    var env = childEnv(baseEnv, version);
    preferWindowsNode(env, nodeDir);
    commands.push(displayCommand(parts));
    await run(windowsCommand(handle, version, command), args, { cwd: cwd, env: env, stdio: 'inherit' });
    return;
  }
  commands.push('nvm exec ' + version + ' ' + displayCommand(parts));
  var quoted = parts.map(shQuote).join(' ');
  await bashNvm(
    handle.dir,
    'nvm exec ' + shQuote(version) + ' ' + quoted,
    cwd,
    childEnv(baseEnv, version)
  );
}

module.exports = {
  NVM_VERSION: NVM_VERSION,
  displayCommand: displayCommand,
  installNvm: installNvm,
  installNode: installNode,
  clearWindowsNvmInstallResidue: clearWindowsNvmInstallResidue,
  windowsNodeReady: windowsNodeReady,
  setDefault: setDefault,
  useNode: useNode,
  runWithNode: runWithNode
};
