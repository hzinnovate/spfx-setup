'use strict';

function parseNodeVersion(raw) {
  var match = String(raw || '').match(/v?(\d+\.\d+\.\d+)/);
  return match ? match[1] : null;
}

function planNode(detection, projectNode) {
  if (!projectNode) {
    return { ok: false, message: 'The selected SharePoint version has no Node.js version.' };
  }
  if (detection.kind === 'other') {
    return {
      ok: false,
      message: 'Node.js is managed by ' + detection.manager + ' (' + detection.nodePath + '). This tool moves a direct Node.js install over to nvm. It leaves ' + detection.manager + ' in place. Install nvm yourself, or remove ' + detection.manager + ', then run the command again.'
    };
  }
  if (detection.kind === 'direct' && !detection.version) {
    return {
      ok: false,
      message: 'Node.js is installed at ' + detection.nodePath + ', but its version could not be read. It was not removed.'
    };
  }

  if (detection.kind === 'none') {
    return {
      ok: true,
      installNvm: !detection.nvmPresent,
      removeDirect: false,
      restoreVersion: null,
      defaultVersion: projectNode,
      projectNode: projectNode,
      previousVersion: null
    };
  }

  if (detection.kind === 'direct') {
    return {
      ok: true,
      installNvm: true,
      removeDirect: true,
      restoreVersion: detection.version,
      defaultVersion: detection.version,
      projectNode: projectNode,
      previousVersion: detection.version,
      directPath: detection.nodePath
    };
  }

  var existingDefault = detection.defaultVersion || detection.version || projectNode;
  return {
    ok: true,
    installNvm: false,
    removeDirect: false,
    restoreVersion: null,
    defaultVersion: existingDefault,
    projectNode: projectNode,
    previousVersion: detection.version || null
  };
}

function describePlan(plan, spec) {
  var lines = [];
  lines.push('SharePoint: ' + spec.product);
  lines.push('SPFx packages: ' + spec.spfx);
  lines.push('Generator: @microsoft/generator-sharepoint@' + spec.generator);
  lines.push('Toolchain: ' + spec.toolchain);
  lines.push('Node.js for this project: ' + plan.projectNode + ' (nvm, .nvmrc)');
  if (plan.removeDirect) {
    lines.push('Direct Node.js ' + plan.previousVersion + ' at ' + plan.directPath + ' will be reinstalled with nvm and kept as the default.');
    lines.push('The direct installation will then be removed so other projects keep using the same version through nvm.');
  } else if (plan.previousVersion && plan.previousVersion !== plan.projectNode) {
    lines.push('Existing nvm Node.js ' + plan.previousVersion + ' stays available. The nvm default stays ' + plan.defaultVersion + '.');
  } else if (!plan.previousVersion) {
    lines.push('nvm will install Node.js ' + plan.projectNode + ' and use it as the default.');
  }
  lines.push('This project switches to Node.js ' + plan.projectNode + ' only inside its folder (nvm use / .nvmrc).');
  return lines.join('\n');
}

module.exports = {
  parseNodeVersion: parseNodeVersion,
  planNode: planNode,
  describePlan: describePlan
};
