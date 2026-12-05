'use strict';

var path = require('path');
var parseNodeVersion = require('./node-plan').parseNodeVersion;

function detectNode(deps) {
  var env = deps.env || {};
  var platform = deps.platform;
  var home = env.HOME || env.USERPROFILE || '';
  var nvmDir = env.NVM_DIR || (home ? path.join(home, '.nvm') : '');
  var nvmScript = nvmDir ? path.join(nvmDir, 'nvm.sh') : '';
  var nvmScriptExists = !!(nvmScript && deps.exists(nvmScript));
  var nvmExe = findWindowsNvm(deps, env);
  var nodePath = lookupNode(deps);
  var nodeVersion = null;
  if (nodePath && deps.nodeVersion) {
    nodeVersion = parseNodeVersion(deps.nodeVersion);
  }

  var other = otherManager(nodePath, env);
  if (other) {
    return {
      kind: 'other',
      manager: other,
      nodePath: nodePath,
      version: nodeVersion,
      nvmDir: nvmDir,
      nvmPresent: nvmScriptExists || !!nvmExe
    };
  }

  if (managedByNvm(nodePath, nvmDir, nvmExe, env, platform)) {
    return {
      kind: 'nvm',
      manager: 'nvm',
      nodePath: nodePath,
      version: nodeVersion,
      defaultVersion: parseNodeVersion(deps.nvmDefault || ''),
      nvmDir: nvmDir,
      nvmExe: nvmExe,
      nvmPresent: true
    };
  }

  if (nodePath) {
    return {
      kind: 'direct',
      manager: 'direct',
      nodePath: nodePath,
      version: nodeVersion,
      nvmDir: nvmDir,
      nvmExe: nvmExe,
      nvmPresent: nvmScriptExists || !!nvmExe
    };
  }

  return {
    kind: 'none',
    manager: 'none',
    nodePath: null,
    version: null,
    nvmDir: nvmDir,
    nvmExe: nvmExe,
    nvmPresent: nvmScriptExists || !!nvmExe
  };
}

function lookupNode(deps) {
  if (deps.nodePath) return deps.nodePath;
  return null;
}

function findWindowsNvm(deps, env) {
  var candidates = [];
  if (env.NVM_HOME) candidates.push(path.join(env.NVM_HOME, 'nvm.exe'));
  if (env.ProgramFiles) candidates.push(path.join(env.ProgramFiles, 'nvm', 'nvm.exe'));
  candidates.push('C:\\Program Files\\nvm\\nvm.exe');
  if (env.LOCALAPPDATA) candidates.push(path.join(env.LOCALAPPDATA, 'nvm', 'nvm.exe'));
  if (env.APPDATA) candidates.push(path.join(env.APPDATA, 'nvm', 'nvm.exe'));
  for (var i = 0; i < candidates.length; i++) {
    if (candidates[i] && deps.exists(candidates[i])) return candidates[i];
  }
  return null;
}

function managedByNvm(nodePath, nvmDir, nvmExe, env, platform) {
  if (platform === 'win32') {
    if (nvmExe) return true;
    if (env.NVM_SYMLINK && nodePath) {
      var link = env.NVM_SYMLINK.replace(/\\/g, '/').toLowerCase();
      var current = nodePath.replace(/\\/g, '/').toLowerCase();
      if (current.indexOf(link) === 0) return true;
    }
    return false;
  }
  if (!nodePath) return false;
  var normalized = nodePath.replace(/\\/g, '/').toLowerCase();
  if (nvmDir) {
    var dir = nvmDir.replace(/\\/g, '/').toLowerCase();
    if (normalized.indexOf(dir) !== -1) return true;
  }
  return normalized.indexOf('/.nvm/versions/node/') !== -1;
}

function otherManager(nodePath, env) {
  if (!nodePath && !env.FNM_DIR && !env.VOLTA_HOME && !env.ASDF_DIR) return null;
  var normalized = String(nodePath || '').replace(/\\/g, '/').toLowerCase();
  if (env.FNM_MULTISHELL_PATH || env.FNM_DIR || normalized.indexOf('/fnm/') !== -1 || normalized.indexOf('/.fnm/') !== -1 || normalized.indexOf('fnm_multishell') !== -1) {
    return 'fnm';
  }
  if (env.VOLTA_HOME || normalized.indexOf('/volta/') !== -1) return 'volta';
  if (env.ASDF_DIR || normalized.indexOf('/asdf/') !== -1) return 'asdf';
  if (normalized.indexOf('/.n/bin/') !== -1 || normalized.indexOf('/n/bin/node') !== -1) return 'n';
  return null;
}

module.exports = {
  detectNode: detectNode
};
