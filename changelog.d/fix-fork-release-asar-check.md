### Fixed

- The fork release workflow publishes again. It checked a file that electron-builder 26 no longer
  writes; it now reads the packaged `package.json` in `app.asar` to check that guest mode is on.
