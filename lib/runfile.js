'use strict';

function serveCommands(spec) {
  if (spec.toolchain === 'heft') {
    return {
      start: 'npm start',
      trust: 'npm run trust-dev-cert',
      build: 'npm run build',
      package: 'npx heft build --production && npx heft package-solution --production',
      localhost: 'https://localhost:4321'
    };
  }
  var start = spec.http2Workaround ? 'npm start' : 'gulp serve';
  return {
    start: start,
    trust: 'gulp trust-dev-cert',
    build: 'gulp bundle --ship',
    package: 'gulp bundle --ship && gulp package-solution --ship',
    localhost: 'https://localhost:4321'
  };
}

function debugUrl(spec) {
  if (spec.target === 'online') {
    return [
      'SharePoint Online workbench retired on 1 December 2026.',
      'Create a page on your site and open it with the local debug manifest:',
      'https://YOUR-TENANT.sharepoint.com/sites/YOUR-SITE/SitePages/YOUR-PAGE.aspx?debug=true&noredir=true&debugManifestsFile=https://localhost:4321/temp/manifests.js',
      'Accept loading debug scripts from https://localhost:4321 when SharePoint asks.'
    ].join('\n');
  }
  return [
    'Local workbench:',
    'https://localhost:4321/temp/workbench.html',
    'Hosted workbench on the server:',
    'https://YOUR-SERVER/sites/YOUR-SITE/_layouts/15/workbench.aspx'
  ].join('\n');
}

function buildSetupText(report) {
  var spec = report.spec;
  var commands = serveCommands(spec);
  var lines = [];
  lines.push('SPFx project setup');
  lines.push('==================');
  lines.push('');
  lines.push('Project: ' + report.projectName);
  lines.push('Folder: ' + report.projectDir);
  lines.push('Web part: ' + report.webPartName);
  lines.push('SharePoint: ' + spec.product);
  lines.push('SPFx version in the project: ' + spec.spfx);
  lines.push('Yeoman generator: @microsoft/generator-sharepoint@' + spec.generator);
  lines.push('Toolchain: ' + (spec.toolchain === 'heft' ? 'Heft' : 'Gulp'));
  lines.push('Node.js for this project: ' + spec.node);
  lines.push('Node is selected with nvm. The version is pinned in .nvmrc.');
  lines.push('');
  lines.push('Node.js on this machine');
  lines.push('-----------------------');
  lines.push(report.nodeSummary);
  lines.push('');
  lines.push('Packages installed for Node.js ' + spec.node);
  lines.push('---------------------------------------');
  report.packages.forEach(function (pkg) {
    lines.push('- ' + pkg);
  });
  lines.push('Project dependencies were installed with npm install inside the project folder.');
  lines.push('Those packages live in this project only.');
  lines.push('');
  lines.push('Commands that were run');
  lines.push('----------------------');
  report.commands.forEach(function (command, index) {
    lines.push((index + 1) + '. ' + command);
  });
  lines.push('');
  lines.push('Use the Node.js version for this project');
  lines.push('---------------------------------------');
  lines.push('cd ' + report.projectName);
  lines.push('nvm use');
  if (report.platform === 'win32') {
    lines.push('On Windows, nvm-windows switches Node.js for the whole machine.');
    lines.push('When you leave this project, run: nvm use ' + report.defaultVersion);
  } else {
    lines.push('The nvm default stays ' + report.defaultVersion + ', so other projects keep their Node.js version.');
    lines.push('Open a new terminal if nvm was just installed, then run nvm use in this folder.');
  }
  lines.push('');
  lines.push('Run the local server');
  lines.push('---------------------');
  lines.push(commands.start);
  lines.push('');
  lines.push('Local server');
  lines.push(commands.localhost);
  lines.push('');
  lines.push('Open the web part');
  lines.push('-----------------');
  lines.push(debugUrl(spec));
  lines.push('');
  lines.push('Trust the development certificate the first time');
  lines.push('------------------------------------------------');
  lines.push(commands.trust);
  lines.push('');
  lines.push('Build the SharePoint package');
  lines.push('----------------------------');
  lines.push(commands.package);
  lines.push('Package file: sharepoint/solution/' + report.packageName + '.sppkg');
  lines.push('Upload that file to the app catalog, then add the app to a site.');
  lines.push('');
  lines.push('Config list');
  lines.push('-----------');
  lines.push('Name: Config');
  lines.push('Address after the app is installed: Lists/Config');
  lines.push('The list is created when the app is added to a site.');
  if (spec.provisionList) {
    lines.push('The package feature provisions the list, its columns, and a Welcome item.');
  }
  lines.push('The web part also creates the list if it is missing and the current user can manage lists.');
  lines.push('Columns: Title, WelcomeText, SiteUrl, LocalhostUrl, ServeCommand.');
  lines.push('The ' + report.webPartName + ' web part reads WelcomeText from the first item and renders it.');
  lines.push('Change the text in the Config list. You do not need to rebuild the package for that.');
  lines.push('Default welcome text: ' + report.welcomeText);
  lines.push('');
  if (spec.http2Workaround) {
    lines.push('SharePoint 2016 local server');
    lines.push('----------------------------');
    lines.push('Node.js 8 uses HTTP/2 by default. SPFx 1.1 needs HTTP/1.');
    lines.push('Start the server with NODE_NO_HTTP2=1.');
    lines.push('Windows Command Prompt: set NODE_NO_HTTP2=1&& gulp serve');
    lines.push('');
  }
  if (report.error) {
    lines.push('Setup did not finish');
    lines.push('--------------------');
    lines.push(report.error);
    lines.push('');
  }
  return lines.join('\n');
}

module.exports = {
  serveCommands: serveCommands,
  buildSetupText: buildSetupText
};
