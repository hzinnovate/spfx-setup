"use strict";

const fs = require("fs");
const path = require("path");

const PROJECT_NAME = /^[A-Za-z][A-Za-z0-9-]{1,63}$/;

function loadCatalog(catalogPath) {
  const file = catalogPath || path.join(__dirname, "..", "catalog.json");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function versionsFor(catalog, target) {
  return catalog.versions.filter((version) => version.target === target);
}

function recommendedVersion(catalog, target) {
  const versions = versionsFor(catalog, target);
  return versions.find((version) => version.recommended) || versions[0] || null;
}

function findVersion(catalog, target, spfx) {
  return (
    catalog.versions.find(
      (version) => version.target === target && version.spfx === spfx
    ) || null
  );
}

function isValidProjectName(name) {
  return typeof name === "string" && PROJECT_NAME.test(name);
}

function formatPackage(pkg) {
  return pkg.version ? `${pkg.name}@${pkg.version}` : pkg.name;
}

function formatPackages(version) {
  return version.packages.map(formatPackage).join(", ");
}

function commandLines(version, projectName) {
  if (!isValidProjectName(projectName)) {
    return null;
  }
  const lines = [];
  if (Array.isArray(version.env)) {
    lines.push(...version.env);
  }
  lines.push(
    `npm install --global ${version.packages.map(formatPackage).join(" ")}`
  );
  lines.push(`mkdir ${projectName}`);
  lines.push(`cd ${projectName}`);
  lines.push("yo @microsoft/sharepoint");
  if (version.trust) {
    lines.push(version.trust);
  }
  lines.push(version.serve);
  return lines;
}

function buildPlan(version, projectName) {
  const name = projectName || "";
  const valid = isValidProjectName(name);
  return {
    target: version.target,
    title: version.title,
    recommended: Boolean(version.recommended),
    spfx: version.spfx,
    generator: version.generator,
    toolchain: version.toolchain,
    node: version.node,
    nodeNote: version.nodeNote || "",
    react: version.react,
    typescript: version.typescript,
    packages: formatPackages(version),
    serve: version.serve,
    trust: version.trust,
    configs: version.configs.slice(),
    note: version.note || "",
    projectName: valid ? name : "",
    command: valid ? commandLines(version, name) : null,
  };
}

function formatPlan(plan) {
  const lines = [
    "SPFx setup plan",
    `Target: ${plan.title}`,
    `SPFx: ${plan.spfx}${plan.recommended ? " (recommended)" : ""}`,
    `Generator: ${plan.generator}`,
    `Toolchain: ${plan.toolchain}`,
    `Node.js: ${plan.node}`,
  ];
  if (plan.nodeNote) {
    lines.push(`Node.js note: ${plan.nodeNote}`);
  }
  lines.push(`React: ${plan.react}`);
  lines.push(`TypeScript: ${plan.typescript}`);
  lines.push(`Packages: ${plan.packages}`);
  lines.push(`Trust dev certificate: ${plan.trust}`);
  lines.push(`Serve: ${plan.serve}`);
  lines.push("Config list:");
  for (const file of plan.configs) {
    lines.push(`  - ${file}`);
  }
  if (plan.note) {
    lines.push(`Note: ${plan.note}`);
  }
  lines.push("");
  lines.push(
    "This command does not install Node.js or SharePoint. It prints the plan. Run the script on your computer after switching to the Node.js version above."
  );
  if (!plan.command) {
    lines.push(
      "Enter a valid project name to build the command. Use letters, numbers, and hyphens, starting with a letter."
    );
  } else {
    lines.push("");
    lines.push("Command on your computer:");
    lines.push(plan.command.join("\n"));
  }
  return lines.join("\n");
}

function parseArgs(argv) {
  const options = {
    target: "online",
    spfx: "",
    name: "",
    list: false,
    json: false,
    help: false,
  };
  const rest = argv.slice(2);
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === "--list") {
      options.list = true;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--target" || arg === "--spfx" || arg === "--name") {
      const value = rest[i + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`Missing value for ${arg}`);
      }
      options[arg.slice(2)] = value;
      i += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (options.target !== "online" && options.target !== "server") {
    throw new Error('Target must be "online" or "server".');
  }
  return options;
}

function helpText() {
  return [
    "spfx-setup — print the Node.js version, packages, serve command, and config list for a SharePoint Framework release.",
    "",
    "Usage:",
    "  spfx-setup [--target online|server] [--spfx <version>] [--name <project>] [--json]",
    "  spfx-setup --list [--target online|server]",
    "",
    "The command does not install Node.js, npm packages, or SharePoint.",
    "Pass --name to print the shell commands for that project folder.",
  ].join("\n");
}

module.exports = {
  PROJECT_NAME,
  loadCatalog,
  versionsFor,
  recommendedVersion,
  findVersion,
  isValidProjectName,
  formatPackages,
  commandLines,
  buildPlan,
  formatPlan,
  parseArgs,
  helpText,
};
