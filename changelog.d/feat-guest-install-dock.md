### Added

- The AppImage of this fork opens in guest mode with no environment variable, from the dock, the
  application menu and `openbot://` links.
- The install script adds OpenBot to the application menu and, on GNOME, pins it to the dock. Set
  `OPENBOT_PIN=0` to not pin it. The script no longer changes `~/.profile`.
