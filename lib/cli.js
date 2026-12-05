'use strict';

var fs = require('fs');
var path = require('path');
var versions = require('./versions');
var names = require('./names');
var yoArgs = require('./yo-args');
var nodePlan = require('./node-plan');
var nodeInfo = require('./node-info');
var prompts = require('./prompts');
var nvm = require('./nvm');
var removeDirect = require('./remove-direct-node');
var customize = require('./customize');
var runfile = require('./runfile');
var doctor = require('./doctor');
var tryRunSync = require('./exec').tryRunSync;

var TARGETS = [
  { id: 'online', label: 'SharePoint Online' },
  { id: 'onprem', label: 'SharePoint Server (on-premises)' }
];

function parseArgs(argv) {
  var options = {
    yes: false,
    dryRun: false,
    help: false,
    doctor: false,
    cwd: '',
    target: '',
    spfx: '',
    name: '',
    webpart: ''
  };
  var args = argv.slice();
  if (args[0] === 'doctor') {
    options.doctor = true;
    args = args.slice(1);
  }
  for (var i = 0; i < args.length; i++) {
    var arg = args[i];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--yes' || arg === '-y') options.yes = true;
    else if (arg === '--doctor') options.doctor = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--target') options.target = requiredValue(args, ++i, arg);
    else if (arg === '--spfx') options.spfx = requiredValue(args, ++i, arg);
    else if (arg === '--name') options.name = requiredValue(args, ++i, arg);
    else if (arg === '--webpart') options.webpart = requiredValue(args, ++i, arg);
    else if (arg === '--cwd') options.cwd = requiredValue(args, ++i, arg);
    else throw new Error('Unknown argument: ' + arg + '. Run spfx-setup --help.');
  }
  return options;
}

function requiredValue(argv, index, flag) {
  if (index >= argv.length || !argv[index] || argv[index].indexOf('--') === 0) {
    throw new Error(flag + ' needs a value.');
  }
  return argv[index];
}

function printHelp() {
  console.log([
    'spfx-setup',
    '',
    'Create a SharePoint Framework project in the current folder.',
    'Pick SharePoint Online or on-premises, then a version, a project name,',
    'and the first web part name. The tool installs the matching Node.js',
    'version with nvm, installs Yeoman and the Microsoft generator, scaffolds',
    'the project, adds a Config list, and writes SETUP.txt.',
    '',
    'Other projects keep the Node.js version that was already installed.',
    'A direct Node.js install is moved to nvm before the SharePoint version is added.',
    '',
    'Options',
    '  --target online|onprem',
    '  --spfx <version>',
    '  --name <project>',
    '  --webpart <name>     Default: HelloWorld',
    '  --cwd <folder>       Folder that will contain the new project',
    '  doctor               Check an existing project. Nothing is installed or removed',
    '  --yes                Remove a direct Node.js install without asking again',
    '  --dry-run            Print the plan and do not change the machine',
    '  --help',
    ''
  ].join('\n'));
}

async function main(argv) {
  var options = parseArgs(argv || []);
  if (options.help) {
    printHelp();
    return 0;
  }
  if (options.doctor) {
    var doctorDir = path.resolve(options.cwd || process.cwd());
    var result = doctor.diagnose(doctorDir, currentNode());
    console.log(result.report);
    return result.ok ? 0 : 1;
  }
  var prompter = null;
  try {
    var parentDir = path.resolve(options.cwd || process.cwd());
    var answers = await resolveAnswers(options, parentDir, function () {
      if (!prompter) prompter = prompts.createPrompter();
      return prompter;
    });
    var projectDir = path.join(parentDir, answers.projectName);
    var detection = currentNode();
    var plan = nodePlan.planNode(detection, answers.spec.node);
    if (!plan.ok) throw new Error(plan.message);
    console.log('');
    console.log(nodePlan.describePlan(plan, answers.spec));
    console.log('Project folder: ' + projectDir);
    console.log('Web part: ' + answers.webPart.display);
    console.log('Global packages: ' + versions.globalPackages(answers.spec).join(', '));
    console.log('Generator command: yo ' + yoArgs.buildYoArgs(answers.spec, answers.projectName, answers.webPart.display).join(' '));
    if (plan.removeDirect) {
      var removalPlan = removeDirect.planRemoval(removeDirect.probeRemoval(plan.directPath));
      console.log('Direct Node.js removal: ' + removalPlan.summary);
      if (removalPlan.method === 'unknown' && !options.dryRun) {
        throw new Error(removalPlan.summary);
      }
    }
    if (options.dryRun) {
      console.log('\nDry run only. Nothing was installed or removed.');
      return 0;
    }
    if (plan.removeDirect && !options.yes) {
      if (!process.stdin.isTTY) {
        throw new Error('Refusing to remove the direct Node.js install without a terminal. Re-run with --yes to confirm.');
      }
      if (!prompter) prompter = prompts.createPrompter();
      var confirmText = process.platform === 'win32'
        ? '\nUninstall the direct Node.js, then install that same version with nvm? [y/N] '
        : '\nInstall that Node.js version with nvm, then remove the direct install? [y/N] ';
      var confirm = await prompter.ask(confirmText);
      if (confirm.toLowerCase() !== 'y' && confirm.toLowerCase() !== 'yes') {
        console.log('Stopped. Node.js was not changed.');
        return 1;
      }
    }
    if (prompter) {
      prompter.close();
      prompter = null;
    }
    await execute(parentDir, projectDir, answers, plan, detection);
    return 0;
  } finally {
    if (prompter) prompter.close();
  }
}

function existingProjectMessage(parentDir, projectName) {
  return 'A folder named ' + projectName + ' already exists in ' + parentDir + '.\n' +
    'Choose another project name, or delete that folder and run the command again.';
}

async function resolveAnswers(options, parentDir, getPrompter) {
  var target = options.target;
  if (!target) {
    var picked = await prompts.select(getPrompter(), 'Where does SharePoint run?', TARGETS);
    target = picked.id;
  }
  if (target !== 'online' && target !== 'onprem') {
    throw new Error('--target must be online or onprem.');
  }
  var available = versions.listFor(target);
  var spec = options.spfx ? versions.findVersion(target, options.spfx) : null;
  if (options.spfx && !spec) {
    throw new Error('SPFx ' + options.spfx + ' is not in the ' + target + ' list. Run without --spfx to see the versions.');
  }
  if (!spec) {
    var heading = target === 'online'
      ? 'SharePoint Online versions'
      : 'SharePoint Server versions';
    spec = await prompts.select(getPrompter(), heading, available);
  }
  var projectName = '';
  if (options.name) {
    projectName = names.normalizeProjectName(options.name);
    if (fs.existsSync(path.join(parentDir, projectName))) {
      throw new Error(existingProjectMessage(parentDir, projectName));
    }
  } else {
    while (true) {
      var typed = await getPrompter().ask('\nProject name? ');
      projectName = names.normalizeProjectName(typed);
      if (!fs.existsSync(path.join(parentDir, projectName))) break;
      console.log('');
      console.log('A folder named ' + projectName + ' already exists in ' + parentDir + '.');
      console.log('Choose another name, or delete that folder and enter the same name again.');
    }
  }
  var webPartInput = options.webpart;
  if (!webPartInput) {
    webPartInput = await getPrompter().ask('First web part name? [HelloWorld] ');
  }
  var webPart = names.normalizeWebPartName(webPartInput);
  return {
    spec: spec,
    projectName: projectName,
    webPart: webPart
  };
}

function currentNode() {
  var nodePath = '';
  if (process.platform === 'win32') {
    var where = tryRunSync('where.exe', ['node']);
    if (where.ok) nodePath = firstLine(where.stdout);
  } else {
    var which = tryRunSync('/bin/sh', ['-c', 'command -v node || true']);
    if (which.ok) nodePath = firstLine(which.stdout);
  }
  var version = '';
  if (nodePath) {
    var reported = tryRunSync(nodePath, ['-v']);
    if (reported.ok) version = reported.stdout.trim();
  }
  var nvmDefault = '';
  if (process.platform !== 'win32') {
    var dir = process.env.NVM_DIR || path.join(process.env.HOME || '', '.nvm');
    var script = path.join(dir, 'nvm.sh');
    if (fs.existsSync(script)) {
      var quoted = "'" + script.replace(/'/g, "'\\''") + "'";
      var alias = tryRunSync('bash', ['-c', '. ' + quoted + ' && nvm version default']);
      if (alias.ok) nvmDefault = alias.stdout.trim();
    }
  }
  return nodeInfo.detectNode({
    env: process.env,
    platform: process.platform,
    exists: function (file) { return fs.existsSync(file); },
    nodePath: nodePath || null,
    nodeVersion: version,
    nvmDefault: nvmDefault
  });
}

function firstLine(text) {
  var line = String(text || '').trim().split(/\r?\n/)[0] || '';
  return line.trim();
}

async function execute(parentDir, projectDir, answers, plan, detection) {
  var commands = [];
  var spec = answers.spec;
  console.log('\n[1/6] Preparing nvm');
  var handle;
  if (process.platform === 'win32' && plan.removeDirect) {
    console.log('Removing the direct Node.js installation before nvm-windows is installed.');
    require('./windows-handoff').start({
      pid: process.pid,
      directPath: plan.directPath,
      removalMethod: removeDirect.planRemoval(removeDirect.probeRemoval(plan.directPath)).method,
      restoreVersion: plan.restoreVersion,
      projectNode: plan.projectNode,
      scriptPath: process.argv[1],
      cwd: parentDir,
      target: spec.target,
      spfx: spec.spfx,
      name: answers.projectName,
      webpart: answers.webPart.display
    });
    return;
  }
  handle = await nvm.installNvm(process.env, commands);
  if (plan.restoreVersion) {
    console.log('\n[2/6] Reinstalling Node.js ' + plan.restoreVersion + ' with nvm');
    await nvm.installNode(handle, plan.restoreVersion, commands);
    await nvm.setDefault(handle, plan.restoreVersion, commands);
  } else {
    console.log('\n[2/6] Keeping the existing Node.js version');
  }
  if (process.platform !== 'win32' && plan.removeDirect) {
    console.log('Removing the direct Node.js installation.');
    await removeDirect.removeDirectNode(plan.directPath, commands);
  }
  console.log('\n[3/6] Installing Node.js ' + plan.projectNode + ' for this project');
  await nvm.installNode(handle, plan.projectNode, commands);
  await nvm.setDefault(handle, plan.defaultVersion, commands);

  var switched = false;
  var failure = null;
  var model = null;
  try {
    if (process.platform === 'win32') {
      await nvm.useNode(handle, plan.projectNode, commands);
      switched = true;
    }
    console.log('\n[4/6] Installing Yeoman and the SharePoint generator');
    var packages = versions.globalPackages(spec);
    await nvm.runWithNode(
      handle,
      plan.projectNode,
      'npm',
      ['install', '--global'].concat(packages),
      parentDir,
      process.env,
      commands
    );
    console.log('\n[5/6] Creating the SharePoint project');
    var generatorArgs = yoArgs.buildYoArgs(spec, answers.projectName, answers.webPart.display);
    await nvm.runWithNode(handle, plan.projectNode, 'yo', generatorArgs, parentDir, process.env, commands);
    if (!fs.existsSync(path.join(projectDir, 'package.json'))) {
      throw new Error('The SharePoint generator did not create ' + projectDir + '.');
    }
    console.log('\n[6/6] Adding the Config list, web part, and project dependencies');
    model = customize.customizeProject(projectDir, spec, answers.projectName, answers.webPart);
    await nvm.runWithNode(handle, plan.projectNode, 'npm', ['install'], projectDir, process.env, commands);
  } catch (error) {
    failure = error;
  } finally {
    if (switched) {
      try {
        await nvm.useNode(handle, plan.defaultVersion, commands);
      } catch (restoreError) {
        console.error('Could not switch nvm back to Node.js ' + plan.defaultVersion + '.');
        console.error('Run: nvm use ' + plan.defaultVersion);
      }
    }
  }
  if (fs.existsSync(projectDir)) {
    writeSetup(projectDir, answers, plan, detection, commands, model, failure);
  }
  if (failure) throw failure;
  var commands = runfile.serveCommands(spec);
  console.log('\nProject ready: ' + projectDir);
  console.log('Setup notes: ' + path.join(projectDir, 'SETUP.txt'));
  console.log('Start it with: cd ' + answers.projectName + ' && nvm use ' + spec.node + ' && ' + commands.trust + ' && ' + commands.start);
}

function writeSetup(projectDir, answers, plan, detection, commands, model, failure) {
  var welcome = model ? model.welcomeText : 'Welcome to ' + answers.projectName;
  var text = runfile.buildSetupText({
    spec: answers.spec,
    projectName: answers.projectName,
    projectDir: projectDir,
    webPartName: answers.webPart.display,
    nodeSummary: nodeSummary(plan, detection),
    packages: versions.globalPackages(answers.spec),
    commands: commands,
    platform: process.platform,
    defaultVersion: plan.defaultVersion,
    welcomeText: welcome,
    packageName: packageBaseName(projectDir, answers.projectName),
    error: failure ? failure.message : ''
  });
  fs.writeFileSync(path.join(projectDir, 'SETUP.txt'), text);
}

function packageBaseName(projectDir, projectName) {
  var solutionPath = path.join(projectDir, 'config', 'package-solution.json');
  try {
    var pkg = JSON.parse(fs.readFileSync(solutionPath, 'utf8'));
    if (pkg.paths && pkg.paths.zippedPackage) {
      return path.basename(pkg.paths.zippedPackage, '.sppkg');
    }
  } catch (error) {
    return names.kebab(projectName);
  }
  return names.kebab(projectName);
}

function nodeSummary(plan, detection) {
  if (plan.removeDirect) {
    return [
      'Node.js ' + plan.previousVersion + ' was installed directly at ' + plan.directPath + '.',
      'That version was reinstalled with nvm and kept as the default (' + plan.defaultVersion + ').',
      'The direct installation was removed.',
      'This project uses Node.js ' + plan.projectNode + ' through nvm and does not change that default.'
    ].join('\n');
  }
  if (detection.kind === 'nvm') {
    return [
      'Node.js was already managed by nvm' + (detection.version ? ' (' + detection.version + ').' : '.'),
      'Nothing was uninstalled.',
      'The nvm default stays ' + plan.defaultVersion + '.',
      'This project pins Node.js ' + plan.projectNode + ' in .nvmrc.'
    ].join('\n');
  }
  return [
    'Node.js was not installed.',
    'nvm installed Node.js ' + plan.projectNode + ' and set it as the default.'
  ].join('\n');
}

module.exports = {
  main: main,
  parseArgs: parseArgs,
  currentNode: currentNode
};
