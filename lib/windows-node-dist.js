'use strict';

var fs = require('fs');
var os = require('os');
var path = require('path');
var run = require('./exec').run;

function windowsArch() {
  var arch = process.env.PROCESSOR_ARCHITEW6432 || process.arch || process.env.PROCESSOR_ARCHITECTURE || '';
  var text = String(arch).toLowerCase();
  if (text === 'x86' || text === 'ia32') return 'x86';
  return 'x64';
}

function distFileName(version, arch) {
  return 'node-v' + version + '-win-' + (arch || windowsArch()) + '.zip';
}

function distUrl(version, arch) {
  return 'https://nodejs.org/dist/v' + version + '/' + distFileName(version, arch);
}

function psQuote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

function helperScript() {
  return [
    'param(',
    '  [Parameter(Mandatory = $true)][string]$Version,',
    '  [Parameter(Mandatory = $true)][string]$NvmHome',
    ')',
    '$ErrorActionPreference = "Stop"',
    'if ($env:PROCESSOR_ARCHITEW6432 -eq "AMD64" -or $env:PROCESSOR_ARCHITECTURE -eq "AMD64") {',
    '  $arch = "x64"',
    '} else {',
    '  $arch = "x86"',
    '}',
    '$file = "node-v$Version-win-$arch.zip"',
    '$url = "https://nodejs.org/dist/v$Version/$file"',
    '$zip = Join-Path $env:TEMP ("spfx-setup-" + $file)',
    '$root = Join-Path $env:TEMP ("spfx-setup-node-" + $Version)',
    'if (Test-Path $root) { Remove-Item $root -Recurse -Force }',
    'Write-Host "Downloading Node.js $Version from nodejs.org."',
    'Invoke-WebRequest -Uri $url -OutFile $zip',
    'Expand-Archive -Path $zip -DestinationPath $root -Force',
    '$src = Join-Path $root ("node-v$Version-win-$arch")',
    'if (-not (Test-Path (Join-Path $src "node.exe"))) {',
    '  throw "The Node.js $Version download did not contain node.exe."',
    '}',
    '$dest = Join-Path $NvmHome ("v" + $Version)',
    'if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }',
    'New-Item -ItemType Directory -Force -Path $dest | Out-Null',
    'Copy-Item (Join-Path $src "*") $dest -Recurse -Force',
    'if (-not (Test-Path (Join-Path $dest "node.exe"))) {',
    '  throw "Node.js $Version was downloaded, but $dest is incomplete."',
    '}',
    'Write-Host "Installed Node.js $Version into $dest."',
    ''
  ].join('\r\n');
}

async function installFromDist(nvmHome, version, commands) {
  var arch = windowsArch();
  var fileName = distFileName(version, arch);
  var url = distUrl(version, arch);
  var zipPath = path.join(os.tmpdir(), 'spfx-setup-' + fileName);
  var extractRoot = path.join(os.tmpdir(), 'spfx-setup-node-' + version + '-' + process.pid);
  var unpackDir = path.join(extractRoot, 'node-v' + version + '-win-' + arch);
  var target = path.join(nvmHome, 'v' + version);
  commands.push('download ' + url);
  console.log('Downloading Node.js ' + version + ' from nodejs.org.');
  if (fs.existsSync(extractRoot)) {
    fs.rmSync(extractRoot, { recursive: true, force: true });
  }
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
  }
  var script = [
    '$ErrorActionPreference = "Stop"',
    'Invoke-WebRequest -Uri ' + psQuote(url) + ' -OutFile ' + psQuote(zipPath),
    'New-Item -ItemType Directory -Force -Path ' + psQuote(extractRoot) + ' | Out-Null',
    'Expand-Archive -Path ' + psQuote(zipPath) + ' -DestinationPath ' + psQuote(extractRoot) + ' -Force'
  ].join('; ');
  await run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], {
    stdio: 'inherit'
  });
  if (!fs.existsSync(path.join(unpackDir, 'node.exe'))) {
    throw new Error('The Node.js ' + version + ' download did not contain node.exe.');
  }
  fs.mkdirSync(target, { recursive: true });
  fs.readdirSync(unpackDir).forEach(function (name) {
    fs.renameSync(path.join(unpackDir, name), path.join(target, name));
  });
  try { fs.rmSync(extractRoot, { recursive: true, force: true }); } catch (ignore) { /* temp */ }
  try { fs.unlinkSync(zipPath); } catch (ignore) { /* temp */ }
  if (!fs.existsSync(path.join(target, 'node.exe'))) {
    throw new Error('Node.js ' + version + ' was downloaded, but ' + target + ' is incomplete.');
  }
  commands.push('installed Node.js ' + version + ' from nodejs.org into ' + target);
}

function handoffInstallLines(version, helperPath) {
  var label = String(version).replace(/\./g, '_');
  var quotedHelper = '"' + String(helperPath).replace(/%/g, '%%').replace(/"/g, '""') + '"';
  return [
    'echo.',
    'echo Installing Node.js ' + version + ' with nvm.',
    '"%NVM_EXE%" install ' + version,
    'if exist "%NVM_HOME%v' + version + '\\node.exe" if exist "%NVM_HOME%v' + version + '\\npm.cmd" goto installed_' + label,
    'if exist "%NVM_HOME%' + version + '\\node.exe" if exist "%NVM_HOME%' + version + '\\npm.cmd" goto installed_' + label,
    'echo nvm could not finish Node.js ' + version + '. Installing the official Windows build.',
    'for /d %%D in ("%TEMP%\\nvm-npm-*") do rd /s /q "%%D" 2>nul',
    'for /d %%D in ("%TEMP%\\nvm-install-*") do rd /s /q "%%D" 2>nul',
    'if exist "%NVM_HOME%v' + version + '" rd /s /q "%NVM_HOME%v' + version + '" 2>nul',
    'if exist "%NVM_HOME%' + version + '" rd /s /q "%NVM_HOME%' + version + '" 2>nul',
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -File ' + quotedHelper + ' -Version ' + version + ' -NvmHome "%NVM_HOME%"',
    'if errorlevel 1 exit /b 1',
    'if exist "%NVM_HOME%v' + version + '\\node.exe" if exist "%NVM_HOME%v' + version + '\\npm.cmd" goto installed_' + label,
    'if exist "%NVM_HOME%' + version + '\\node.exe" if exist "%NVM_HOME%' + version + '\\npm.cmd" goto installed_' + label,
    'echo Could not install Node.js ' + version + '.',
    'exit /b 1',
    ':installed_' + label
  ];
}

module.exports = {
  windowsArch: windowsArch,
  distFileName: distFileName,
  distUrl: distUrl,
  helperScript: helperScript,
  installFromDist: installFromDist,
  handoffInstallLines: handoffInstallLines
};
