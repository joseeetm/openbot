# Proposal

## Why

The fork AppImage needed `OPENBOT_GUEST_MODE=1` in the desktop session. A session that started before the install script wrote `~/.profile` opened the app with the sign-in screen from the dock, until the person signed out and in again.

## What Changes

- The fork CI builds the AppImage with `"openbotGuestMode": true` in the packaged `package.json` (`extraMetadata`).
- The main process turns on guest mode when this field is `true` or `"true"`, or when `OPENBOT_GUEST_MODE=1`. Headless modes still ignore both.
- The install script no longer changes `~/.profile`. It adds OpenBot to the application menu and pins it to the GNOME dock.

## Capabilities

### New Capabilities

### Modified Capabilities
- `desktop-guest-mode`: guest mode also turns on from a field in the packaged app, not only from the environment variable.

## Impact

- `src/main/guest-mode/guest-mode.ts`, `.github/workflows/fork-release.yml`, `scripts/fork/install-guest.sh`, `docs/guest-mode.md`.
- No upstream file changes. Builds without the field behave as before.
