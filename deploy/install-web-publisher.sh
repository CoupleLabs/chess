#!/usr/bin/env bash
# Run as root on the Web host. The single argument is the CI public key file.
set -euo pipefail
account=chess-web-deploy
web=/srv/chess-web
home=/var/lib/chess-web-deploy
receiver=/usr/local/libexec/chess-receive-web
source_dir=$(cd "$(dirname "$0")" && pwd)
[[ $EUID == 0 && $# == 1 && -L "$web/current" && -s "$web/current/index.html" ]]
read -r key_type key_data _ < "$1"
[[ $key_type == ssh-ed25519 && $key_data =~ ^[A-Za-z0-9+/=]+$ ]]
ssh-keygen -lf "$1" >/dev/null

if ! id "$account" >/dev/null 2>&1; then
    useradd --system --user-group --no-create-home --home-dir "$home" --shell /bin/sh "$account"
fi
[[ $(getent passwd "$account" | cut -d: -f6) == "$home" ]]
install -d -o root -g root -m 755 "$home" "$home/.ssh" "$(dirname "$receiver")"
install -o root -g root -m 755 "$source_dir/receive-web.py" "$receiver"
install -d -o "$account" -g "$account" -m 755 "$web/actions"
# Preserve the active content when delegating future switches to the publisher.
if [[ $(readlink "$web/current") != "$web/actions/live" ]]; then
    old=$(readlink -f "$web/current")
    ln -sfnT "$old" "$web/actions/live"
    scratch=$(mktemp -d "$web/.publisher-XXXXXXXX")
    trap 'rmdir "$scratch"' EXIT
    ln -s "$web/actions/live" "$scratch/current"
    mv -Tf "$scratch/current" "$web/current"
fi
key_file=$(mktemp "$home/.ssh/.key-XXXXXXXX")
printf 'restrict,command="%s" %s %s\n' "$receiver" "$key_type" "$key_data" > "$key_file"
chmod 644 "$key_file"
mv -Tf "$key_file" "$home/.ssh/authorized_keys"
