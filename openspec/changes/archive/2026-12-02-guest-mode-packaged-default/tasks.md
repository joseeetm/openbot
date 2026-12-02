# Tasks

## 1. Guest mode from the packaged app

- [x] 1.1 Read `openbotGuestMode` from `process.resourcesPath/app.asar/package.json` in `src/main/guest-mode/guest-mode.ts`, decoded with an Effect Schema. Verified with `bun -e` cases: `true`, `"true"`, `false`, missing, broken JSON, a number; headless stays off.
- [x] 1.2 Build the fork AppImage with `--config.extraMetadata.openbotGuestMode=true` and check the field in `dist/builder-effective-config.yaml` in `.github/workflows/fork-release.yml`. Verified the YAML parses and the check pattern.

## 2. Install script and docs

- [x] 2.1 Remove the `~/.profile` change from `scripts/fork/install-guest.sh`. Verified with `bash -n`.
- [x] 2.2 Update `docs/guest-mode.md` and `changelog.d/feat-guest-install-dock.md`.
