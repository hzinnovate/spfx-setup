'use strict';

var fs = require('fs');
var os = require('os');
var path = require('path');
var spawn = require('child_process').spawn;
var dist = require('./windows-node-dist');

function cmdQuote(value) {
  return '"' + String(value).replace(/%/g, '%%').replace(/"/g, '""') + '"';
}

function buildScript(options) {
  var helperPath = options.helperPath || path.join(os.tmpdir(), 'spfx-setup-node-dist.ps1');
  var versions = [options.restoreVersion];
  if (options.projectNode !== options.restoreVersion) versions.push(options.projectNode);
  var lines = [
    '@echo off',
    'setlocal',
    'echo.',
    'echo Waiting for the current Node.js process to exit.',
    'set /a WAIT=0',
    ':waitnode',
    'tasklist /FI "PID eq ' + options.pid + '" 2>nul | findstr /C:" ' + options.pid + ' " >nul',
    'if errorlevel 1 goto nodedone',
    'set /a WAIT+=1',
    'if %WAIT% GEQ 30 (',
    '  echo Node.js did not exit. Close other Node.js windows and run spfx-setup again.',
    '  exit /b 1',
    ')',
    'ping -n 2 127.0.0.1 >nul',
    'goto waitnode',
    ':nodedone',
    'echo.',
    'echo Uninstalling the direct Node.js installation.'
  ];
  if (options.removalMethod === 'choco') {
    lines.push('choco uninstall nodejs -y');
  } else {
    lines.push('winget uninstall -e --id OpenJS.NodeJS.LTS --disable-interactivity --accept-source-agreements');
    lines.push('winget uninstall -e --id OpenJS.NodeJS --disable-interactivity --accept-source-agreements');
  }
  lines.push('if exist ' + cmdQuote(options.directPath) + ' (');
  lines.push('  echo Node.js is still at ' + options.directPath + '.');
  lines.push('  echo Uninstall it, then run spfx-setup again.');
  lines.push('  exit /b 1');
  lines.push(')');
  lines.push('echo.');
  lines.push('echo Installing nvm-windows if it is missing.');
  lines.push('set "NVM_EXE="');
  lines.push('if exist "%ProgramFiles%\\nvm\\nvm.exe" set "NVM_EXE=%ProgramFiles%\\nvm\\nvm.exe"');
  lines.push('if exist "%LOCALAPPDATA%\\nvm\\nvm.exe" set "NVM_EXE=%LOCALAPPDATA%\\nvm\\nvm.exe"');
  lines.push('if exist "%APPDATA%\\nvm\\nvm.exe" set "NVM_EXE=%APPDATA%\\nvm\\nvm.exe"');
  lines.push('if not defined NVM_EXE (');
  lines.push('  winget install -e --id CoreyButler.NVMforWindows --disable-interactivity --accept-package-agreements --accept-source-agreements');
  lines.push('  if exist "%ProgramFiles%\\nvm\\nvm.exe" set "NVM_EXE=%ProgramFiles%\\nvm\\nvm.exe"');
  lines.push('  if exist "%LOCALAPPDATA%\\nvm\\nvm.exe" set "NVM_EXE=%LOCALAPPDATA%\\nvm\\nvm.exe"');
  lines.push('  if exist "%APPDATA%\\nvm\\nvm.exe" set "NVM_EXE=%APPDATA%\\nvm\\nvm.exe"');
  lines.push(')');
  lines.push('if not defined NVM_EXE (');
  lines.push('  echo nvm.exe was not found. Install nvm-windows, open a new terminal, and run spfx-setup again.');
  lines.push('  exit /b 1');
  lines.push(')');
  lines.push('for %%I in ("%NVM_EXE%") do set "NVM_HOME=%%~dpI"');
  lines.push('set "PATH=%NVM_HOME%;%PATH%"');
  versions.forEach(function (version) {
    lines = lines.concat(dist.handoffInstallLines(version, helperPath));
  });
  lines.push('echo.');
  lines.push('echo Selecting Node.js ' + options.restoreVersion + '.');
  lines.push('"%NVM_EXE%" use ' + options.restoreVersion);
  lines.push('set "NODE_EXE="');
  lines.push('if exist "%NVM_HOME%v' + options.restoreVersion + '\\node.exe" set "NODE_EXE=%NVM_HOME%v' + options.restoreVersion + '\\node.exe"');
  lines.push('if exist "%NVM_HOME%' + options.restoreVersion + '\\node.exe" set "NODE_EXE=%NVM_HOME%' + options.restoreVersion + '\\node.exe"');
  lines.push('if not defined NODE_EXE (');
  lines.push('  echo Node.js ' + options.restoreVersion + ' was not found under nvm.');
  lines.push('  exit /b 1');
  lines.push(')');
  lines.push('for %%I in ("%NODE_EXE%") do set "PATH=%%~dpI;%PATH%"');
  lines.push('echo.');
  lines.push('echo Continuing setup with nvm Node.js.');
  var relaunch = [
    '"%NODE_EXE%"',
    cmdQuote(options.scriptPath),
    '--target', options.target,
    '--spfx', options.spfx,
    '--name', options.name,
    '--webpart', options.webpart,
    '--cwd', cmdQuote(options.cwd),
    '--yes'
  ];
  lines.push(relaunch.join(' '));
  lines.push('exit /b %ERRORLEVEL%');
  lines.push('');
  return lines.join('\r\n');
}

function start(options) {
  var helperPath = path.join(os.tmpdir(), 'spfx-setup-node-dist-' + process.pid + '.ps1');
  var file = path.join(os.tmpdir(), 'spfx-setup-handoff-' + process.pid + '.cmd');
  fs.writeFileSync(helperPath, dist.helperScript());
  options.helperPath = helperPath;
  fs.writeFileSync(file, buildScript(options));
  console.log('');
  console.log('Node.js has to close before it can be uninstalled.');
  console.log('Setup continues in a new window. Leave that window open.');
  var child = spawn('cmd.exe', ['/d', '/c', 'start', '""', '/D', options.cwd, file], {
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  });
  child.unref();
  process.exit(0);
}

module.exports = {
  buildScript: buildScript,
  start: start
};
