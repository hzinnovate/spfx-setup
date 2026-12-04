'use strict';

var spawn = require('child_process').spawn;
var execFileSync = require('child_process').execFileSync;

function run(command, args, options) {
  options = options || {};
  return new Promise(function (resolve, reject) {
    var child = spawn(command, args || [], {
      cwd: options.cwd,
      env: options.env || process.env,
      stdio: options.stdio || 'inherit',
      shell: !!options.shell,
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
  return execFileSync(command, args || [], {
    cwd: options.cwd,
    env: options.env || process.env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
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
  tryRunSync: tryRunSync
};
