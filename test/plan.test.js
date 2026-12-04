"use strict";

const assert = require("assert");
const test = require("node:test");
const { main } = require("../bin/spfx-setup");
const {
  loadCatalog,
  recommendedVersion,
  findVersion,
  isValidProjectName,
  buildPlan,
  parseArgs,
} = require("../lib/plan");

test("online recommended plan matches the current Heft toolchain", () => {
  const catalog = loadCatalog();
  const version = recommendedVersion(catalog, "online");
  assert.equal(version.spfx, "1.24.1");
  assert.equal(version.node, "26.14.0");
  assert.equal(version.toolchain, "Heft");
  assert.equal(version.generator, "@microsoft/generator-sharepoint@1.24.1");

  const plan = buildPlan(version, "hello-world");
  assert.equal(
    plan.packages,
    "yo@5.1.0, @microsoft/generator-sharepoint@1.24.1"
  );
  assert.deepEqual(plan.command, [
    "# Config list: config/serve.json, config/package-solution.json, package.json, .yo-rc.json",
    "npm install --global yo@5.1.0 @microsoft/generator-sharepoint@1.24.1",
    "mkdir hello-world",
    "cd hello-world",
    "yo @microsoft/sharepoint",
    "npx heft trust-dev-cert",
    "npx heft start",
  ]);
  assert.ok(plan.configs.includes("config/serve.json"));
});

test("older Heft releases stay on Node.js 22.23.5", () => {
  const catalog = loadCatalog();
  for (const spfx of ["1.23.2", "1.22.2"]) {
    const version = findVersion(catalog, "online", spfx);
    assert.equal(version.node, "22.23.5");
    assert.equal(version.toolchain, "Heft");
  }
});

test("on-premises plans stay off the SharePoint Online releases", () => {
  const catalog = loadCatalog();
  const server = catalog.versions.filter((version) => version.target === "server");
  assert.deepEqual(
    server.map((version) => version.spfx),
    ["1.4.1", "1.1.0"]
  );
  assert.equal(findVersion(catalog, "server", "1.24.1"), null);
  const classic = buildPlan(findVersion(catalog, "server", "1.1.0"), "classic-webpart");
  assert.ok(classic.command.includes("export NODE_NO_HTTP2=1"));
  assert.equal(classic.serve, "gulp serve");
});

test("project names reject empty, numeric, and spaced values", () => {
  assert.equal(isValidProjectName(""), false);
  assert.equal(isValidProjectName("1web"), false);
  assert.equal(isValidProjectName("hello world"), false);
  assert.equal(isValidProjectName("a"), false);
  assert.equal(isValidProjectName("hello-world"), true);
  const plan = buildPlan(recommendedVersion(loadCatalog(), "online"), "hello world");
  assert.equal(plan.command, null);
});

test("argument parser accepts the documented flags", () => {
  assert.deepEqual(
    parseArgs(["node", "spfx-setup", "--target", "server", "--spfx", "1.4.1", "--name", "intranet", "--json"]),
    {
      target: "server",
      spfx: "1.4.1",
      name: "intranet",
      list: false,
      json: true,
      help: false,
    }
  );
  assert.throws(() => parseArgs(["node", "spfx-setup", "--target", "cloud"]));
});

test("cli prints the command for a valid project and rejects a bad one", () => {
  const logs = [];
  const errors = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (line) => logs.push(String(line));
  console.error = (line) => errors.push(String(line));
  try {
    main(["node", "spfx-setup", "--name", "hello-world"]);
    assert.equal(process.exitCode, undefined);
    assert.match(logs.join("\n"), /heft start/);
    logs.length = 0;
    main(["node", "spfx-setup", "--name", "bad name"]);
    assert.equal(process.exitCode, 1);
    assert.match(errors.join("\n"), /valid project name/);
  } finally {
    console.log = originalLog;
    console.error = originalError;
    process.exitCode = undefined;
  }
});
