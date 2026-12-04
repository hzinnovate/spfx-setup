'use strict';

function buildYoArgs(spec, projectName, webPartName) {
  var args = [
    '@microsoft/sharepoint',
    '--solution-name', projectName,
    '--component-type', 'webpart',
    '--component-name', webPartName,
    '--component-description', 'Reads the welcome text from the Config list',
    '--framework', 'none',
    '--package-manager', 'npm',
    '--skip-feature-deployment', 'false',
    '--skip-install',
    '--no-insight'
  ];
  if (spec.environment) {
    args.push('--environment', spec.environment);
  }
  if (spec.domainIsolatedFlag) {
    args.push('--is-domain-isolated', 'false');
  }
  return args;
}

module.exports = {
  buildYoArgs: buildYoArgs
};
