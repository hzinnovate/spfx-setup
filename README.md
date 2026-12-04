# spfx-setup

One command creates a SharePoint Framework project for the SharePoint version you choose. It installs that version's Node.js with nvm, installs Yeoman and the matching Microsoft generator, scaffolds the project in the current folder, adds a **Config** list, and writes `SETUP.txt` with the run commands and URLs.

SharePoint, SharePoint Framework, and SPFx are trademarks of Microsoft. This package is not affiliated with or endorsed by Microsoft.

## Kaise chalana hai

Jis folder mein project banana hai, terminal wahan khol kar yeh command chalao. Global install ki zaroorat nahi:

```bash
npx spfx-setup
```

Is repo ke andar se:

```bash
npm test
node bin/spfx-setup.js
```

Tool yeh poochega:

1. SharePoint Online ya on-premises?
2. Us target ki available version list
3. Project name?
4. First web part name? Enter dabane se naam `HelloWorld` rehta hai

Phir yeh hota hai:

- Agar Node seedha (direct) laga hai, nvm install hota hai, wahi purani Node version nvm se dobara lagti hai, aur default wahi rehti hai. Direct install uske baad hat jati hai, taake doosre projects ki Node na badle.
- SharePoint version ke mutabiq Node nvm se install hoti hai aur sirf is project ke `.nvmrc` mein pin hoti hai.
- `yo` aur `@microsoft/generator-sharepoint` usi Node par install hote hain.
- Current folder mein project ke naam ki directory ban ti hai.
- Web part SharePoint ki **Config** list se welcome text parhta hai aur page par dikhata hai.
- Project root par `SETUP.txt` mein Node version, packages, commands, localhost URL, aur serve command likhi hoti hai.

Agar machine par Node pehle se nahi hai, pehle koi bhi current Node.js install karo, phir yeh command chalao. Tool us install ko nvm par shift kar dega.

Direct Node hatane se pehle tool dobara confirm karta hai. Bina pooche aage badhana ho to `--yes` use karo.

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
