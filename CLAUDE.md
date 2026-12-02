@AGENTS.md

# This fork

This repository is a fork of [`nightly-labs/openbot`](https://github.com/nightly-labs/openbot). It
adds one thing: **guest mode**. The desktop app opens without an OpenBot account, so a person can run
a team of AI agents on their own Linux computer while they work. There is no remote access in this
fork: no joined servers, no web client, no phone or watch.

The rules in `AGENTS.md` apply. This file adds the rules of the fork.

## Scope

- Desktop app only. Server mode, hosted servers, the web client, mobile and the watch stay as upstream.
- Guest mode is permanent: the person acts as the local person with no session (`local`, shown as
  "You"). There is no move from guest data to an account.
- The fork does not fix or add upstream features. It keeps upstream behavior and adds guest mode only.

## Keep the fork diff small

Upstream ships almost every day, so each line that the fork changes in an upstream file can conflict
at the next merge.

- Put new code in the fork folders: `src/main/guest-mode/`, `src/renderer/src/features/guest/` and
  `scripts/fork/`.
- In an upstream file, change as few lines as possible, and add the file to the hook point table in
  [`docs/guest-mode.md`](docs/guest-mode.md#code).
- Do not move, rename or reformat upstream code.

## How guest mode turns on

`src/main/guest-mode/guest-mode.ts` turns it on when `OPENBOT_GUEST_MODE=1`, or when the packaged
`package.json` has `"openbotGuestMode": true`. The fork CI adds that field, so a fork AppImage always
opens in guest mode. Headless modes ignore both.

For development: `OPENBOT_GUEST_MODE=1 OPENBOT_DEV_REMOTE_ROLE=none bun run dev`.

## Releases

Each push to `main` runs `.github/workflows/fork-release.yml`. It publishes the x86_64 AppImage as the
release `guest-v<version>-r<N>`:

- `<version>` is the OpenBot version in `package.json`. The fork never changes it, because the updater
  does not install a prerelease version.
- `<N>` counts the builds of that version.

The AppImage updates from the releases of this fork. `scripts/fork/install-guest.sh` installs the
latest release, adds OpenBot to the application menu and pins it to the GNOME dock.

## Merge a new upstream version

```bash
git remote add upstream https://github.com/nightly-labs/openbot.git
git fetch upstream
git switch -c sync/upstream-<version> origin/main
git merge upstream/main
```

Then:

1. Resolve conflicts in the hook point files of [`docs/guest-mode.md`](docs/guest-mode.md#code).
2. Search for new calls to `getSignedInUser()` and `#currentAgentReaderId()` in
   `src/main/host-service.ts`. A new local path that needs a session gives a 401 in guest mode.
3. Run `bun run typecheck:node`, `bun run typecheck:renderer` and `bun run test:changed`.
4. Run the smoke check of the real app:
   `DISPLAY=:1 bun scripts/guest-mode-smoke.ts` (the report is in `.openbot-build/guest-mode-smoke/`).
5. Open the pull request to `main` of this fork. The merge publishes the release.

## Specs

OpenSpec is set up in `openspec/`. The behavior of guest mode is in
[`openspec/specs/desktop-guest-mode/spec.md`](openspec/specs/desktop-guest-mode/spec.md). A change to
that behavior goes through a new OpenSpec change.

## Pull requests

Open pull requests to `main` of this fork (`joseeetm/openbot`), never to `nightly-labs/openbot`.
