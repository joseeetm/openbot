# Guest mode

Guest mode opens the desktop app without an OpenBot account. It is for a person who uses a team of
agents on one computer and does not connect to it from another device.

## Install on Linux

The fork publishes an x86_64 AppImage in its GitHub releases. Install the latest version:

```bash
curl -fsSL https://raw.githubusercontent.com/joseeetm/openbot/main/scripts/fork/install-guest.sh | bash
```

The script:

1. downloads the AppImage of the latest release and checks it against `SHA256SUMS-linux.txt`;
2. installs it as `~/Applications/OpenBot.AppImage`;
3. adds OpenBot to the application menu (`~/.local/share/applications/openbot.desktop` and its icon),
   with the same entry that the app writes, so the app keeps it;
4. on GNOME, pins OpenBot to the dock (`org.gnome.shell favorite-apps`). On other desktops, pin it
   from the application menu.

Start OpenBot from the dock. The AppImage of this fork always opens in guest mode: it needs no
environment variable and no new sign-in to your desktop.

Install one release, for example to go back to an earlier one. Use the release name without
`guest-v`:

```bash
curl -fsSL https://raw.githubusercontent.com/joseeetm/openbot/main/scripts/fork/install-guest.sh | bash -s -- 0.81.3-r2
```

| Variable | Default | Use |
| --- | --- | --- |
| `OPENBOT_INSTALL_DIR` | `~/Applications` | Folder of `OpenBot.AppImage` |
| `OPENBOT_FORK_OWNER` | `joseeetm` | GitHub owner of the fork |
| `OPENBOT_FORK_REPO` | `openbot` | GitHub repository of the fork |
| `OPENBOT_PIN` | `1` | Set to `0` to not pin OpenBot to the dock |

### Update

The AppImage looks for updates in the releases of this fork, not of `nightly-labs/openbot`. When the
OpenBot version goes up (for example from `0.81.3-r4` to `0.81.4-r1`), Settings > Updates shows it
and installs it. A new `rN` of the same OpenBot version does not show there: run the install command
again to get it.

### Uninstall

```bash
gsettings set org.gnome.shell favorite-apps "$(gsettings get org.gnome.shell favorite-apps | sed "s/, 'openbot.desktop'//; s/'openbot.desktop', //; s/'openbot.desktop'//")"
rm -f ~/Applications/OpenBot.AppImage ~/.local/share/applications/openbot.desktop ~/.local/share/icons/openbot.png
```

An earlier version of the script added `export OPENBOT_GUEST_MODE=1` to `~/.profile`. It does no harm,
but you can remove it:

```bash
sed -i '/^export OPENBOT_GUEST_MODE=1$/d' ~/.profile
```

Your agents and chats stay in `~/.config/OpenBot`.

### How a release is made

Each push to `main` runs `.github/workflows/fork-release.yml`. It builds the AppImage with the updater
pointed at this fork and with guest mode on (the field `"openbotGuestMode": true` in the packaged
`package.json`), and publishes the release `guest-v<version>-r<N>` with
`OpenBot-<version>-x86_64.AppImage`, `latest-linux.yml` and `SHA256SUMS-linux.txt`.

- `<version>` is the OpenBot version in `package.json`. The fork does not change it.
- `<N>` counts the builds of that version: `r1` for the first one, then `r2`, `r3`...

The suffix is only in the release name. The app version stays the OpenBot version, because the
updater does not install a prerelease version such as `0.81.3-r2`.

The workflow does not start `release.yml`: that workflow runs on `v*.*.*` tags, and the fork tags are
`guest-v*`. On GitHub, enable Actions in the fork once (Actions tab).

## Turn it on with a variable

An AppImage from this fork has guest mode on. For other builds, the app uses guest mode when it starts
with the environment variable `OPENBOT_GUEST_MODE` set to `1`. Other values, and no value, keep the
sign-in screen.

For development: `OPENBOT_GUEST_MODE=1 OPENBOT_DEV_REMOTE_ROLE=none bun run dev`. Without
`OPENBOT_DEV_REMOTE_ROLE=none`, `bun run dev` signs in to a development account at start.

An AppImage from `nightly-labs/openbot` has no guest mode and updates from upstream.

## What changes

- The app does not show the sign-in screen or the language step before it. It opens the first-run
  flow, or the workspace when the setup is complete.
- The app does not contact the account service at start, so it also opens with no network.
- You act as the local person with no session (`local`, shown as "You"). This identity is the same
  at each start, so agents, chats, channels and read marks stay.
- The app does not change the database and does not write new files. A profile that you used in
  guest mode opens with all its data when you start without the variable.

## What is not available

These need an account session, and the app hides them in the same way as when you are signed out:
joined servers, hosted servers, OpenBot credits and media models, the wallet, the phone and watch
apps, and the browser extension. Settings does not show the Profile, Billing, Invite friends and Phone
connection tabs, and the sidebar does not show the phone app card. The "Link analytics to my account"
switch stays, but with no account it links nothing: analytics use a random install ID. Provider
sign-ins (Claude Code, Codex and others) do not need an OpenBot account and work as usual.

Guest mode applies to the desktop app only. Server mode, a hosted server and the child process of a
server on this computer ignore the variable.

## Code

The new code is in two folders:

- `src/main/guest-mode/guest-mode.ts`: reads the variable and the `openbotGuestMode` field of the
  packaged `package.json`.
- `src/renderer/src/features/guest/guest-workspace-account.ts`: gives the workspace an account object
  for the local person.
- `src/renderer/src/features/guest/guest-settings.ts`: the Settings tabs that guest mode hides.

Hook points in existing files. Check them after each rebase:

| File | Change |
| --- | --- |
| `src/main/central-auth-manager.ts` | Option `startSignedOut`: `#initialize` sets `signed_out` with no network call. |
| `src/main/account-service-access.ts` | `createCentralAuthManager` passes `startSignedOut`. |
| `src/main/application-services.ts` | Passes `desktopGuestMode(...)` to `createCentralAuthManager` and to `HostService` (`signedOutReader`). |
| `src/main/host-service.ts` | Option `signedOutReader`: with no session, `#currentAgentReaderId()` returns `local` in place of a 401. |
| `packages/contracts/src/ipc-app-auth.ts` | Optional field `AppInfo.guestMode`. |
| `src/main/ipc/app-handlers.ts` | `app:get-info` adds `guestMode: true` when the variable is set. |
| `src/preload/app-decoding.ts` | Decodes `guestMode` as an optional boolean (test in `app-decoding.test.ts`). |
| `src/renderer/src/AppView.tsx` | The access gate uses `workspaceAccount(...)` in place of `visibleSignedInAccount()`. |
| `src/renderer/src/features/settings/settings-tabs.ts` | `settingsTabShown()` takes `guestMode` and hides `GUEST_HIDDEN_SETTINGS_TABS`. |
| `src/renderer/src/features/settings/SettingsModal.tsx` | Passes `guestMode`; `guestSafeSettingsTab()` opens General in place of a hidden tab. |
| `src/renderer/src/features/window/SettingsPage.tsx`, `src/renderer/src/global-search-sources.ts` | Pass `guestMode` to `settingsTabShown()` so search does not list hidden tabs. |
| `src/renderer/src/features/settings/setting-link-targets.ts`, `WorkspaceConversation.tsx`, `WorkspaceChannelConversation.tsx` | Pass `guestMode`, so an agent's settings link does not open a hidden tab. |
| `src/renderer/src/features/sidebar/WorkspaceSidebar.tsx` | No phone app card in guest mode. |

After a rebase, run `bun run scripts/guest-mode-smoke.ts`.
