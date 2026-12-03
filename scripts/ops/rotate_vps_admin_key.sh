#!/usr/bin/env bash
# Rotate the VPS root admin SSH key. DRY RUN by default: prints what it would do.
# Run only after Joey says go.  Usage:
#   scripts/ops/rotate_vps_admin_key.sh                 # dry run
#   scripts/ops/rotate_vps_admin_key.sh --execute       # do it
# Env: OLD_KEY (path to current private key), NEW_KEY (path for the new key, default /tmp/vps-admin-new/id)
# The new private key never goes to GitHub. Afterwards store it in the vault (tools vault update) so
# future runs use it, and delete the plaintext copy.
set -euo pipefail
HOST=root@187.124.94.28
OLD_KEY=${OLD_KEY:-/tmp/vps-ssh/id}
NEW_KEY=${NEW_KEY:-/tmp/vps-admin-new/id}
OLD_FP=${OLD_FP:-SHA256:bgBORYp3tNDsDWSbUDSpaTzPxroC9hlI55te1529jUU}   # paperclip-install-20260930
EXEC=0; [ "${1:-}" = "--execute" ] && EXEC=1
ssh_old() { ssh -i "$OLD_KEY" -o StrictHostKeyChecking=no "$HOST" "$@"; }
step() { echo "== $*"; }
run() { if [ "$EXEC" = 1 ]; then "$@"; else echo "   [dry-run] $*"; fi; }

step "1. generate new keypair (local only)"
run mkdir -p "$(dirname "$NEW_KEY")"
run ssh-keygen -q -t ed25519 -N '' -C "vps-admin-$(date +%Y%m%d)" -f "$NEW_KEY"

step "2. back up authorized_keys and add the new public key"
run ssh_old 'cp -p /root/.ssh/authorized_keys /root/.ssh/authorized_keys.bak-$(date +%Y%m%d%H%M)'
if [ "$EXEC" = 1 ]; then ssh_old 'cat >> /root/.ssh/authorized_keys' < "$NEW_KEY.pub"; else echo "   [dry-run] append $NEW_KEY.pub to authorized_keys"; fi

step "3. prove the NEW key logs in BEFORE anything is revoked"
run ssh -i "$NEW_KEY" -o StrictHostKeyChecking=no -o IdentitiesOnly=yes "$HOST" 'echo new-key-ok'

step "4. revoke the old key by fingerprint ($OLD_FP) using the NEW key"
# Remote filter, fed on stdin. Takes the authorized_keys path and fingerprint; keeps every other line.
FILTER='set -e; f="$1"; old="$2"; tmp=$(mktemp)
while IFS= read -r line || [ -n "$line" ]; do
  [ -z "$line" ] && continue
  fp=$(printf "%s\n" "$line" | ssh-keygen -lf - 2>/dev/null | awk "{print \$2}")
  [ "$fp" = "$old" ] || printf "%s\n" "$line" >> "$tmp"
done < "$f"
cp "$tmp" "$f"; chmod 600 "$f"; rm -f "$tmp"; ssh-keygen -lf "$f"'
if [ "$EXEC" = 1 ]; then
  ssh -i "$NEW_KEY" -o IdentitiesOnly=yes "$HOST" bash -s -- /root/.ssh/authorized_keys "$OLD_FP" <<<"$FILTER"
else echo "   [dry-run] drop the authorized_keys line whose fingerprint is $OLD_FP, keep all others"; fi

step "5. confirm old key is refused and pull-cron is healthy"
if [ "$EXEC" = 1 ]; then
  if ssh -i "$OLD_KEY" -o IdentitiesOnly=yes -o BatchMode=yes "$HOST" true 2>/dev/null; then echo "FAIL: old key still works"; exit 1; else echo "old key refused: ok"; fi
  ssh -i "$NEW_KEY" -o IdentitiesOnly=yes "$HOST" '/opt/content-api/pull-sync.sh; cat /opt/content-api/data/.sync-status.json'
  curl -fsS https://api.marsharbel.com/api/v1/health; echo
else echo "   [dry-run] run /opt/content-api/pull-sync.sh via new key; require health .sync.ok=true, stale=false"; fi
