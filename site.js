(function () {
  var state = {
    catalog: [],
    target: 'online',
    spfx: '1.24.1',
    nodeKind: 'nvm'
  };

  var targets = document.getElementById('targets');
  var versions = document.getElementById('versions');
  var nodeKinds = document.getElementById('node-kinds');
  var projectInput = document.getElementById('project-name');
  var webpartInput = document.getElementById('webpart-name');
  var currentWrap = document.getElementById('current-node-wrap');
  var currentInput = document.getElementById('current-node');

  fetch('/catalog.json')
    .then(function (response) {
      if (!response.ok) throw new Error('Catalog did not load.');
      return response.json();
    })
    .then(function (catalog) {
      state.catalog = catalog;
      renderTargets();
      renderNodeKinds();
      renderVersions();
      renderPlan();
    })
    .catch(function () {
      setText('plan-title', 'The version list did not load.');
    });

  projectInput.addEventListener('input', renderPlan);
  webpartInput.addEventListener('input', renderPlan);
  currentInput.addEventListener('input', renderPlan);
  document.getElementById('copy').addEventListener('click', copyCommand);

  function renderTargets() {
    targets.textContent = '';
    [
      { id: 'online', label: 'SharePoint Online' },
      { id: 'onprem', label: 'SharePoint Server (on-premises)' }
    ].forEach(function (item) {
      targets.appendChild(pressButton(item.label, state.target === item.id, function () {
        state.target = item.id;
        var first = versionsFor(state.target)[0];
        state.spfx = first ? first.spfx : '';
        renderTargets();
        renderVersions();
        renderPlan();
      }));
    });
  }

  function renderNodeKinds() {
    nodeKinds.textContent = '';
    [
      { id: 'nvm', label: 'Already using nvm' },
      { id: 'direct', label: 'Direct Node.js install' },
      { id: 'none', label: 'No Node.js yet' }
    ].forEach(function (item) {
      nodeKinds.appendChild(pressButton(item.label, state.nodeKind === item.id, function () {
        state.nodeKind = item.id;
        renderNodeKinds();
        renderPlan();
      }));
    });
  }

  function renderVersions() {
    versions.textContent = '';
    versionsFor(state.target).forEach(function (item) {
      var button = pressButton('', state.spfx === item.spfx, function () {
        state.spfx = item.spfx;
        renderVersions();
        renderPlan();
      });
      button.className = 'version';
      var title = document.createElement('strong');
      title.textContent = item.product + (item.recommended ? ' · recommended' : '');
      var detail = document.createElement('span');
      detail.textContent = 'SPFx ' + item.spfx + ' · ' + toolchainName(item) + ' · Node.js ' + item.node;
      button.appendChild(title);
      button.appendChild(detail);
      versions.appendChild(button);
    });
  }

  function renderPlan() {
    var spec = selected();
    if (!spec) return;
    currentWrap.hidden = state.nodeKind !== 'direct';
    setText('plan-title', spec.product);

    var project = normalizeProjectName(projectInput.value);
    var webPart = normalizeWebPartName(webpartInput.value);
    var current = state.nodeKind === 'direct' ? normalizeNodeVersion(currentInput.value) : { name: '' };
    setHint('project-error', project.error);
    setHint('webpart-error', webPart.error);
    setHint('current-node-error', state.nodeKind === 'direct' ? current.error : '');

    fillFacts(document.getElementById('facts'), [
      ['SPFx', spec.spfx],
      ['Generator', '@microsoft/generator-sharepoint@' + spec.generator],
      ['Toolchain', toolchainName(spec)],
      ['Node.js', spec.node],
      ['Packages', spec.packages.join(', ')]
    ]);

    var ready = !project.error && !webPart.error && !current.error;
    var command = ready
      ? 'node bin/spfx-setup.js --target ' + spec.target + ' --spfx ' + spec.spfx + ' --name ' + project.name + ' --webpart ' + webPart.name
      : 'Enter a valid project name to build the command.';
    setText('command', command);
    document.getElementById('copy').disabled = !ready;

    fillFacts(document.getElementById('after'), [
      ['Open', 'cd ' + (project.name || 'project-name') + ' && nvm use ' + spec.node],
      ['Certificate', spec.serve.trust],
      ['Serve', spec.serve.start],
      ['Local URL', spec.serve.localhost],
      ['Package', spec.serve.package]
    ]);

    var config = 'The project adds a SharePoint list named Config. The web part renders its Welcome text. Columns also store the site URL, localhost URL, and serve command.';
    if (!spec.provisionList) {
      config += ' SharePoint 2016 creates that list when the web part runs, because SPFx 1.1 cannot package the list feature.';
    } else {
      config += ' The list is created when the app is added to a site.';
    }
    if (spec.http2Workaround) {
      config += ' The local server must start with NODE_NO_HTTP2=1. npm start does that.';
    }
    config += ' ' + nodeStory(spec, current.name);
    setText('config-note', config);
  }

  function nodeStory(spec, currentName) {
    if (state.nodeKind === 'direct') {
      var shown = currentName || 'the current version';
      return 'Direct Node.js ' + shown + ' is reinstalled with nvm and stays the default, then the direct install is removed. This project pins Node.js ' + spec.node + ' in .nvmrc.';
    }
    if (state.nodeKind === 'none') {
      return 'nvm installs Node.js ' + spec.node + ' and that version becomes the default.';
    }
    return 'The existing nvm default stays in place. This project pins Node.js ' + spec.node + ' in .nvmrc.';
  }

  function selected() {
    var matches = state.catalog.filter(function (item) {
      return item.target === state.target && item.spfx === state.spfx;
    });
    return matches[0] || null;
  }

  function versionsFor(target) {
    return state.catalog.filter(function (item) { return item.target === target; });
  }

  function pressButton(label, pressed, onClick) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'option';
    button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    if (label) button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  function fillFacts(list, rows) {
    list.textContent = '';
    rows.forEach(function (row) {
      var wrap = document.createElement('div');
      var term = document.createElement('dt');
      var value = document.createElement('dd');
      term.textContent = row[0];
      value.textContent = row[1];
      wrap.appendChild(term);
      wrap.appendChild(value);
      list.appendChild(wrap);
    });
  }

  function setText(id, value) {
    document.getElementById(id).textContent = value;
  }

  function setHint(id, message) {
    var node = document.getElementById(id);
    node.textContent = message || '';
    node.className = message ? 'hint error' : 'hint';
  }

  function normalizeProjectName(input) {
    var name = String(input || '').trim().replace(/\s+/g, '-');
    if (!name) return { error: 'Enter a project name.' };
    if (!/^[A-Za-z][A-Za-z0-9._-]*$/.test(name)) {
      return { error: 'Start with a letter. Use letters, numbers, dots, underscores, or hyphens.' };
    }
    return { name: name };
  }

  function normalizeWebPartName(input) {
    var raw = String(input || '').trim();
    if (!raw) return { name: 'HelloWorld' };
    var spaced = raw.replace(/[^A-Za-z0-9]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim();
    var parts = spaced.split(/\s+/).filter(Boolean);
    if (!parts.length || !/^[A-Za-z]/.test(parts[0])) {
      return { error: 'Web part name must start with a letter.' };
    }
    return {
      name: parts.map(function (part) {
        var lower = part.toLowerCase();
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      }).join('')
    };
  }

  function normalizeNodeVersion(input) {
    var value = String(input || '').trim().replace(/^v/, '');
    if (!value) return { error: 'Enter the current Node.js version, such as 22.14.0.' };
    if (!/^\d+\.\d+\.\d+$/.test(value)) return { error: 'Use a version like 22.14.0.' };
    return { name: value };
  }

  function toolchainName(spec) {
    return spec.toolchain === 'heft' ? 'Heft' : 'Gulp';
  }

  function copyCommand() {
    var text = document.getElementById('command').textContent;
    var status = document.getElementById('copy-status');
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      status.textContent = 'Select the command and copy it.';
      return;
    }
    navigator.clipboard.writeText(text).then(function () {
      status.textContent = 'Copied.';
    }).catch(function () {
      status.textContent = 'Select the command and copy it.';
    });
  }
})();
