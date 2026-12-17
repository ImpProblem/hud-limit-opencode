#!/bin/sh
# Install hud-limit-opencode into the OpenCode plugins directory.
set -eu

repo="ImpProblem/hud-limit-opencode"
target="${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins/usage-hud"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

printf 'Скачиваю %s...\n' "$repo"
curl -fsSL "https://codeload.github.com/$repo/tar.gz/refs/heads/main" -o "$tmp/repo.tgz"
tar -xzf "$tmp/repo.tgz" -C "$tmp"

mkdir -p "$target"
cp -R "$tmp/hud-limit-opencode-main/." "$target/"

printf '\nГотово: %s\n' "$target"
printf 'Теперь полностью закрой и открой OpenCode (Cmd+Q).\n'
printf 'При первом запуске разреши плагин «Usage pills» (capability server-write).\n'
printf 'Настройки плашек: Settings → Extensions → Plugins → «Плашки над вводом».\n'
