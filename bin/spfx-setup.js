#!/usr/bin/env node
"use strict";

const {
  loadCatalog,
  versionsFor,
  recommendedVersion,
  findVersion,
  buildPlan,
  formatPlan,
  parseArgs,
  helpText,
} = require("../lib/plan");

function targetLabel(catalog, target) {
  const match = catalog.targets.find((item) => item.id === target);
  return match ? match.label : target;
}

function printList(catalog, target) {
  const versions = versionsFor(catalog, target);
  console.log(targetLabel(catalog, target));
  for (const version of versions) {
    const mark = version.recommended ? " recommended" : "";
    console.log(
      `  ${version.spfx}  ${version.toolchain}  Node.js ${version.node}${mark}`
    );
  }
}

function main(argv) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  if (options.help) {
    console.log(helpText());
    return;
  }

  const catalog = loadCatalog();

  if (options.list) {
    if (argv.includes("--target")) {
      printList(catalog, options.target);
    } else {
      for (const target of catalog.targets) {
        printList(catalog, target.id);
        console.log("");
      }
    }
    return;
  }

  const version = options.spfx
    ? findVersion(catalog, options.target, options.spfx)
    : recommendedVersion(catalog, options.target);

  if (!version) {
    console.error(
      `No SPFx ${options.spfx} plan for ${targetLabel(catalog, options.target)}.`
    );
    process.exitCode = 1;
    return;
  }

  const plan = buildPlan(version, options.name);
  if (options.name && !plan.command) {
    console.error(
      "Enter a valid project name to build the command. Use letters, numbers, and hyphens, starting with a letter."
    );
    process.exitCode = 1;
    return;
  }

  if (options.json) {
    console.log(JSON.stringify(plan, null, 2));
  } else {
    console.log(formatPlan(plan));
  }
}

if (require.main === module) {
  main(process.argv);
}

module.exports = { main };
