# spfx-setup

One command creates a SharePoint Framework project for the SharePoint version you choose. It installs that version's Node.js with nvm, installs Yeoman and the matching Microsoft generator, scaffolds the project in the current folder, adds a **Config** list, and writes `SETUP.txt` with the run commands and URLs.

SharePoint, SharePoint Framework, and SPFx are trademarks of Microsoft. This package is not affiliated with or endorsed by Microsoft.

## How to run it

Open a terminal in the folder where the project should be created. A global install is not required:

```bash
npx spfx-setup
```

From this repository:

```bash
npm test
node bin/spfx-setup.js
```

The tool asks:

1. SharePoint Online or on-premises?
2. A version from that target's list
3. Project name?
4. First web part name? Press Enter to keep `HelloWorld`

Then it:

- If Node.js is installed directly, installs nvm, reinstalls that same version with nvm, and keeps it as the default. The direct install is removed afterward, so other projects keep the same Node.js version.
- Installs the Node.js version for the chosen SharePoint release with nvm and pins it only in this project's `.nvmrc`.
- Installs `yo` and `@microsoft/generator-sharepoint` on that Node.js version.
- Creates a directory named after the project in the current folder.
- Makes the web part read the welcome text from a SharePoint **Config** list and show it on the page.
- Writes `SETUP.txt` in the project root with the Node.js version, packages, commands, localhost URL, and serve command.

If Node.js is not installed yet, install any current Node.js release first, then run this command. The tool moves that install onto nvm.

The tool asks again before it removes a direct Node.js install. Pass `--yes` to continue without that prompt.

## Web planner

`npm start` serves a page on port 8741. It shows the same version list, Node.js version, packages, and the command to run. It does not install Node or create a SharePoint project. The install still happens on your computer:

```bash
node bin/spfx-setup.js
```

## Run

```bash
node bin/spfx-setup.js
```

From another directory, after this repo is on the machine:

```bash
node /path/to/spfx-setup/bin/spfx-setup.js
```

Non-interactive:

```bash
node bin/spfx-setup.js --target online --spfx 1.24.1 --name Portal --webpart HelloWorld
```

Print the plan without changing the machine:

```bash
node bin/spfx-setup.js --target onprem --spfx 1.4.1 --name Intranet --dry-run
```

## What the project contains

The web part renders the **Welcome text** column from the first item in a list named **Config**. The same item stores the site URL, localhost URL, and serve command. Edit that list item in SharePoint to change the text. A rebuild is not required.

On SPFx 1.4 and newer, the package feature creates the list when the app is added to a site. The web part also creates the list if it is missing and the current user can manage lists. SharePoint 2016 (SPFx 1.1) does not package feature assets, so the web part creates the list at runtime.

`SETUP.txt` in the project root records the Node version, installed packages, commands, localhost URL, and the serve command.

## Versions

SharePoint Online choices include SPFx 1.24.1 (Heft, Node.js 26) through the older Gulp releases. On-premises choices are:

| Server | SPFx packages | Generator | Node.js |
| --- | --- | --- | --- |
| Subscription Edition, feature update 23H1 or later | 1.5.1 | 1.5.1 | 8.17.0 |
| SharePoint Server 2019 | 1.4.1 | 1.10.0 with `--environment onprem19` | 8.17.0 |
| SharePoint Server 2016 Feature Pack 2 | 1.1.0 | 1.10.0 with `--environment onprem` | 8.17.0 |

Node.js patch numbers are the latest LTS of each supported major from nodejs.org. A direct install is replaced by the same version under nvm, and that version stays the nvm default. The SharePoint project gets its own version through `.nvmrc` and `nvm use`.

On Windows, nvm-windows switches Node.js for the whole machine. After setup, the previous version is selected again. Use `nvm use` in this project, and `nvm use <previous>` when you go back to other work. The terminal may need to be run as Administrator so nvm-windows can create its Node.js symlink.

## Tests

```bash
npm test
```

## License

Running the package from npm, including `npx spfx-setup`, is allowed. Copying this source or using it to build another product is not. See [LICENSE](LICENSE).
