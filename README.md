# spfx-setup

Pick a SharePoint Framework release and see the same plan on the page and from the command line: Node.js version, global packages, serve command, and the config files the generator creates.

The page and the command do not install Node.js, npm packages, or SharePoint. They print the plan. You run the printed commands on your computer after selecting that Node.js version.

Versions follow the [SharePoint Framework compatibility reference](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/compatibility) and Microsoft's setup guides for the [Heft toolchain](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/set-up-your-development-environment) and the [gulp toolchain](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/set-up-your-development-environment-gulp-toolchain).

## Page

Open `index.html` from a local static server (the page loads `catalog.json`):

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080`. Choose SharePoint Online or SharePoint Server, pick a release, and enter a project name to build the command.

## Command

```bash
node bin/spfx-setup.js
node bin/spfx-setup.js --name hello-world
node bin/spfx-setup.js --target server --spfx 1.4.1 --name intranet
node bin/spfx-setup.js --list
node bin/spfx-setup.js --json
```

A project name starts with a letter and may contain letters, numbers, and hyphens.

```text
SPFx setup plan
Target: SharePoint Online
SPFx: 1.24.1 (recommended)
Toolchain: Heft
Node.js: 26.14.0
Packages: yo@5.1.0, @microsoft/generator-sharepoint@1.24.1
```

With `--name hello-world`, the command also prints:

```bash
npm install --global yo@5.1.0 @microsoft/generator-sharepoint@1.24.1
mkdir hello-world
cd hello-world
yo @microsoft/sharepoint
npx heft trust-dev-cert
npx heft start
```

Heft is not installed globally. `npx` runs the Heft CLI from the project the generator creates.

`yo @microsoft/sharepoint` is still interactive. Answer its prompts for the component type, name, and framework. For SharePoint Server, choose the on-premises target so generator 1.10.0 scaffolds SPFx 1.4.1 or 1.1.0.

## Releases in the catalog

| Where | SPFx | Toolchain | Node.js |
| --- | --- | --- | --- |
| SharePoint Online (recommended) | 1.24.1 | Heft | 26.14.0 |
| SharePoint Online | 1.23.2 | Heft | 22.23.5 |
| SharePoint Online | 1.22.2 | Heft | 22.23.5 |
| SharePoint Online | 1.21.1 | Gulp | 22.23.5 |
| SharePoint Online | 1.20.0 | Gulp | 18.20.8 |
| SharePoint Online | 1.18.2 | Gulp | 18.20.8 |
| SharePoint Server 2019 and Subscription Edition | 1.4.1 | Gulp | 8.17.0 |
| SharePoint Server 2016 Feature Pack 2 | 1.1.0 | Gulp | 8.17.0 |

SPFx 1.24.1 also supports Node.js 22.14.0+ and Node.js 24. Node.js 26.14.0 is the recommended LTS for a new project.

## Tests

```bash
npm test
```
