# Firefox / AMO build

Big Ugly Orange Face keeps one TypeScript codebase. Chrome is built with `npm run build` into `dist/`. Firefox is built with `npm run build:firefox` into `dist-firefox/`.

The Firefox package is bundled with esbuild (not minified). AMO needs this source package and these steps to reproduce `dist-firefox/`.

## Reviewer build environment

This package was produced on:

- Ubuntu 24.04 / Linux x86_64 is fine; the AMO default Ubuntu 24.04 environment is also fine
- Node.js 22 or newer (`package.json` `engines.node`)
- npm 10 or newer

AMO’s default reviewer image currently uses Node 24.14.0 and npm 11.9.0. That matches this project. If a reviewer uses another Node 22+ release, the bundled JavaScript should still match because `package-lock.json` pins esbuild.

No commercial, hosted, or GUI tools are required.

## Reproduce the Firefox add-on

From the root of the source package:

```sh
npm ci
npm run build:firefox
```

The unpacked Firefox extension is `dist-firefox/`. `dist-firefox/manifest.json` must match the submitted add-on. The submitted zip is the contents of `dist-firefox/` with `manifest.json` at the zip root:

```sh
npm run package:firefox
```

That writes:

- `big-ugly-orange-face-<version>-firefox.zip` — AMO upload
- `big-ugly-orange-face-<version>-firefox-source.zip` — this source package

To lint the unpacked build:

```sh
npx web-ext lint --source-dir=dist-firefox
```

`web-ext` is a development helper. It is not required to reproduce the add-on files.

## What differs from Chrome

- Firefox uses `browser_specific_settings.gecko.id` `buof@automadic.ai`.
- Firefox requires version 152.0 or later. That floor covers Manifest V3, `world: MAIN` content scripts, `location.ancestorOrigins` (used for per-site exceptions inside frames), and the Firefox 152 fix for extensions reading `ancestorOrigins`.
- Firefox background runs as an event page (`background.scripts`). Firefox does not run `background.service_worker`.
- `data_collection_permissions.required` is `["none"]`.
- Chrome output is unchanged: `npm run build` still writes the Chrome Manifest V3 service-worker build to `dist/`.

All other features use the same source: frosting, reveal and re-frost, popup, settings, site exceptions, the More from Automadic block, the first-install welcome tab, and the uninstall URL.
