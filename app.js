(function () {
  const PROJECT_NAME = /^[A-Za-z][A-Za-z0-9-]{1,63}$/;
  const state = {
    catalog: null,
    target: "online",
    spfx: "1.24.1",
    name: "",
  };

  const targetsEl = document.getElementById("targets");
  const versionsEl = document.getElementById("versions");
  const titleEl = document.getElementById("plan-title");
  const rowsEl = document.getElementById("plan-rows");
  const noteEl = document.getElementById("plan-note");
  const nameEl = document.getElementById("project-name");
  const commandEl = document.getElementById("command-box");
  const copyEl = document.getElementById("copy");

  function formatPackage(pkg) {
    return pkg.version ? pkg.name + "@" + pkg.version : pkg.name;
  }

  function currentVersion() {
    return state.catalog.versions.find(function (version) {
      return version.target === state.target && version.spfx === state.spfx;
    });
  }

  function commandLines(version, name) {
    if (!PROJECT_NAME.test(name)) {
      return null;
    }
    const lines = (version.env || []).slice();
    lines.push(
      "npm install --global " + version.packages.map(formatPackage).join(" ")
    );
    lines.push("mkdir " + name);
    lines.push("cd " + name);
    lines.push("yo @microsoft/sharepoint");
    if (version.trust) {
      lines.push(version.trust);
    }
    lines.push(version.serve);
    return lines;
  }

  function renderTargets() {
    targetsEl.replaceChildren();
    state.catalog.targets.forEach(function (target) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice";
      button.textContent = target.label;
      button.setAttribute("aria-pressed", String(target.id === state.target));
      button.addEventListener("click", function () {
        state.target = target.id;
        const versions = state.catalog.versions.filter(function (version) {
          return version.target === state.target;
        });
        const stillThere = versions.some(function (version) {
          return version.spfx === state.spfx;
        });
        if (!stillThere) {
          const recommended = versions.find(function (version) {
            return version.recommended;
          });
          state.spfx = (recommended || versions[0]).spfx;
        }
        render();
      });
      targetsEl.appendChild(button);
    });
  }

  function renderVersions() {
    versionsEl.replaceChildren();
    state.catalog.versions
      .filter(function (version) {
        return version.target === state.target;
      })
      .forEach(function (version) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "version";
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(version.spfx === state.spfx));
        const title = document.createElement("strong");
        title.textContent = version.recommended
          ? version.title + " · recommended"
          : version.title;
        const summary = document.createElement("span");
        summary.textContent = version.summary;
        button.append(title, summary);
        button.addEventListener("click", function () {
          state.spfx = version.spfx;
          render();
        });
        versionsEl.appendChild(button);
      });
  }

  function addRow(label, value, extra) {
    const row = document.createElement("div");
    row.className = "row";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    if (extra) {
      const sub = document.createElement("span");
      sub.className = "sub";
      sub.textContent = extra;
      dd.appendChild(sub);
    }
    row.append(dt, dd);
    rowsEl.appendChild(row);
  }

  function renderPlan() {
    const version = currentVersion();
    titleEl.textContent = version.title;
    rowsEl.replaceChildren();
    addRow("SPFx", version.spfx);
    addRow("Generator", version.generator);
    addRow("Toolchain", version.toolchain);
    addRow("Node.js", version.node, version.nodeNote || "");
    addRow("React", version.react);
    addRow("Packages", version.packages.map(formatPackage).join(", "));
    addRow("Serve", version.serve);
    addRow("Config list", version.configs.join(", "));
    noteEl.hidden = !version.note;
    noteEl.textContent = version.note || "";

    const lines = commandLines(version, state.name);
    if (!lines) {
      commandEl.className = "command waiting";
      commandEl.textContent = "Enter a valid project name to build the command.";
      copyEl.hidden = true;
    } else {
      commandEl.className = "command";
      commandEl.textContent = lines.join("\n");
      copyEl.hidden = false;
    }
  }

  function render() {
    renderTargets();
    renderVersions();
    renderPlan();
  }

  nameEl.addEventListener("input", function () {
    state.name = nameEl.value.trim();
    renderPlan();
  });

  copyEl.addEventListener("click", function () {
    const text = commandEl.textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        copyEl.textContent = "Copied";
        setTimeout(function () {
          copyEl.textContent = "Copy command";
        }, 1200);
      });
    }
  });

  fetch("catalog.json")
    .then(function (response) {
      if (!response.ok) {
        throw new Error("Could not load catalog.json");
      }
      return response.json();
    })
    .then(function (catalog) {
      state.catalog = catalog;
      render();
    })
    .catch(function (error) {
      titleEl.textContent = "Catalog unavailable";
      commandEl.textContent = error.message;
    });
})();
