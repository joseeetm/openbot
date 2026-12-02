#!/usr/bin/env bash
set -euo pipefail

owner="${OPENBOT_FORK_OWNER:-joseeetm}"
repo="${OPENBOT_FORK_REPO:-openbot}"
version="${1:-latest}"
install_dir="${OPENBOT_INSTALL_DIR:-$HOME/Applications}"
target="$install_dir/OpenBot.AppImage"
profile="$HOME/.profile"

fail() {
  echo "$1" >&2
  exit 1
}

for tool in curl sha256sum sed grep install; do
  command -v "$tool" >/dev/null 2>&1 || fail "Install $tool, then run this again."
done

if [ "$(uname -m)" != "x86_64" ]; then
  fail "This fork publishes an x86_64 AppImage only."
fi

if [ "$version" = "latest" ]; then
  base="https://github.com/$owner/$repo/releases/latest/download"
else
  base="https://github.com/$owner/$repo/releases/download/guest-v${version#v}"
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

curl -fsSL "$base/latest-linux.yml" -o "$work/latest-linux.yml" ||
  fail "No release found at $base. Check the version and the fork releases."
asset=$(sed -n "s/^path: *['\"]\{0,1\}\([^'\"]*\)['\"]\{0,1\} *$/\1/p" "$work/latest-linux.yml" | head -n 1)
release_version=$(sed -n "s/^version: *['\"]\{0,1\}\([^'\"]*\)['\"]\{0,1\} *$/\1/p" "$work/latest-linux.yml" | head -n 1)
[ -n "$asset" ] || fail "The release has no AppImage in latest-linux.yml."

echo "Downloading OpenBot $release_version ($asset)..."
curl -fL --progress-bar "$base/$asset" -o "$work/$asset"
curl -fsSL "$base/SHA256SUMS-linux.txt" -o "$work/SHA256SUMS-linux.txt"
grep -F "  $asset" "$work/SHA256SUMS-linux.txt" >"$work/expected.txt" ||
  fail "SHA256SUMS-linux.txt has no line for $asset."
(cd "$work" && sha256sum --check --status expected.txt) || fail "The download does not match its SHA256 sum."

mkdir -p "$install_dir"
install -m 0755 "$work/$asset" "$target"
echo "Installed OpenBot $release_version at $target."

if grep -qsx 'export OPENBOT_GUEST_MODE=1' "$profile"; then
  echo "Guest mode is already on in $profile."
else
  printf '\nexport OPENBOT_GUEST_MODE=1\n' >>"$profile"
  echo "Turned on guest mode in $profile. Sign out and sign in again before the first start."
fi

data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
desktop_file="$data_home/applications/openbot.desktop"
icon_file="$data_home/icons/openbot.png"
icon_url="https://raw.githubusercontent.com/$owner/$repo/main/build/icon-production.png"

mkdir -p "$data_home/icons" "$data_home/applications"
if curl -fsSL "$icon_url" -o "$work/openbot.png"; then
  install -m 0644 "$work/openbot.png" "$icon_file"
else
  echo "The icon did not download. OpenBot installs it at the first start." >&2
fi

quoted_target=$(printf '%s' "$target" | sed 's/["`$\\]/\\&/g')
printf '%s\n' \
  "[Desktop Entry]" \
  "Type=Application" \
  "Name=OpenBot" \
  "Comment=A local-first multi-agent desktop workspace." \
  "Exec=\"$quoted_target\" %U" \
  "Icon=$icon_file" \
  "Terminal=false" \
  "Categories=Development;" \
  "StartupWMClass=openbot" \
  "MimeType=x-scheme-handler/openbot;" >"$work/openbot.desktop"
install -m 0644 "$work/openbot.desktop" "$desktop_file"
echo "Added OpenBot to the application menu."

pin_to_dock() {
  local favorites
  favorites=$(gsettings get org.gnome.shell favorite-apps)
  case "$favorites" in
    *"'openbot.desktop'"*)
      echo "OpenBot is already in the dock."
      return
      ;;
    "@as []" | "[]")
      favorites="['openbot.desktop']"
      ;;
    *)
      favorites="${favorites%]}, 'openbot.desktop']"
      ;;
  esac
  gsettings set org.gnome.shell favorite-apps "$favorites"
  echo "Pinned OpenBot to the dock."
}

if [ "${OPENBOT_PIN:-1}" != "1" ]; then
  echo "Skipped the dock: OPENBOT_PIN is not 1."
elif command -v gsettings >/dev/null 2>&1 && gsettings list-schemas 2>/dev/null | grep -qx org.gnome.shell; then
  pin_to_dock || echo "Could not pin OpenBot to the dock. Pin it from the application menu." >&2
else
  echo "No GNOME dock found. Pin OpenBot from the application menu of your desktop."
fi

echo "Start it from the dock, the application menu or: $target"
