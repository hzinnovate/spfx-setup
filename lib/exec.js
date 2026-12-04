'use strict';

var path = require('path');
var spawn = require('child_process').spawn;
var execFileSync = require('child_process').execFileSync;

var WINDOWS_CMD = { npm: true, npx: true, yo: true };

function resolveCommand(command) {
  if (process.platform !== 'win32') return command;
  var name = String(command || '');
  if (!name || /[\\/]/.test(name) || path.extname(name)) return name;
  if (!WINDOWS_CMD[name.toLowerCase()]) return name;
  return name + '.cmd';
}

function needsWindowsShell(command) {
  return process.platform === 'win32' && path.extname(command).toLowerCase() === '.cmd';
}

function run(command, args, options) {
  options = options || {};
  var resolved = resolveCommand(command);
  return new Promise(function (resolve, reject) {
    var child = spawn(resolved, args || [], {
      cwd: options.cwd,
      env: options.env || process.env,
      stdio: options.stdio || 'inherit',
      shell: !!options.shell || needsWindowsShell(resolved),
      windowsHide: true
    });
    var stdout = '';
    var stderr = '';
    if (child.stdout) {
      child.stdout.on('data', function (chunk) { stdout += chunk; });
    }
    if (child.stderr) {
      child.stderr.on('data', function (chunk) { stderr += chunk; });
    }
    child.on('error', function (error) {
      error.command = command;
      reject(error);
    });
    child.on('close', function (code) {
      var result = { code: code, stdout: stdout, stderr: stderr };
      if (code === 0) {
        resolve(result);
        return;
      }
      var error = new Error(command + ' exited with code ' + code + (stderr ? '\n' + stderr : ''));
      error.result = result;
      reject(error);
    });
  });
}

function runSync(command, args, options) {
  options = options || {};
  var resolved = resolveCommand(command);
  return execFileSync(resolved, args || [], {
    cwd: options.cwd,
    env: options.env || process.env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: needsWindowsShell(resolved),
    windowsHide: true
  });
}

function tryRunSync(command, args, options) {
  try {
    return { ok: true, stdout: runSync(command, args, options) };
  } catch (error) {
    return { ok: false, error: error, stdout: error.stdout ? String(error.stdout) : '' };
  }
}

module.exports = {
  run: run,
  runSync: runSync,
  tryRunSync: tryRunSync,
  resolveCommand: resolveCommand
};
