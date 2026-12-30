#!/usr/bin/env bash
# Pull-based content sync for api.marsharbel.com. Runs ON the VPS from cron
# (every 5 minutes). No credentials: the repo is public, read over https.
# Installed at /opt/content-api/pull-sync.sh. Writes the data dir status marker
# that /api/v1/health exposes as .sync, so a failed or stalled pull is visible.
set -uo pipefail
BASE=/opt/content-api; REPO=$BASE/repo; DATA=$BASE/data
STATUS=$DATA/.sync-status.json; LAST=$BASE/.last-good-commit; LOG=$BASE/sync.log
URL=https://github.com/jnrahme/marsharbel.git; BRANCH=stage
exec 9>"$BASE/sync.lock"; flock -n 9 || exit 0
now() { date -u +%Y-%m-%dT%H:%M:%SZ; }
good="$(cat "$LAST" 2>/dev/null || true)"
write() { # write <ok> <commit> <error>
  printf '{"ok":%s,"at":"%s","commit":"%s","lastGoodCommit":"%s","error":"%s"}\n' "$1" "$(now)" "$2" "$good" "$3" > "$STATUS.tmp"
  mv "$STATUS.tmp" "$STATUS"; chown 1000:1000 "$STATUS"
}
fail() { echo "$(now) FAIL $1" >> "$LOG"; write false "${commit:-}" "$1"; exit 1; }
commit=""
if [ ! -d "$REPO/.git" ]; then
  git clone -q --depth 1 --filter=blob:none --sparse --branch "$BRANCH" "$URL" "$REPO" >>"$LOG" 2>&1 || fail "clone failed"
  git -C "$REPO" sparse-checkout set content services/content-api >>"$LOG" 2>&1 || fail "sparse-checkout failed"
else
  git -C "$REPO" fetch -q --depth 1 origin "$BRANCH" >>"$LOG" 2>&1 || fail "fetch failed"
  git -C "$REPO" reset -q --hard FETCH_HEAD >>"$LOG" 2>&1 || fail "reset failed"
fi
commit="$(git -C "$REPO" rev-parse HEAD)" || fail "rev-parse failed"
C=$REPO/content
changes=0
sync_dir() { # sync_dir <src> <dst> <delete?>
  local out; out="$(rsync -ai --no-owner --no-group ${3:+--delete} "$1" "$2" 2>>"$LOG")" || fail "rsync failed: $2"
  [ -n "$out" ] && changes=$((changes+1)); return 0
}
sync_dir "$C/news/" "$DATA/news/" 1
sync_dir "$C/news-feed/" "$DATA/news-feed/" 1
sync_dir "$C/rosary/" "$DATA/rosary/"
sync_dir "$C/prayers/" "$DATA/prayers/"
sync_dir "$C/saint-of-day.json" "$DATA/saint-of-day.json"
sync_dir "$REPO/services/content-api/server.mjs" "$BASE/app/server.mjs"
if [ "$changes" -gt 0 ]; then
  chown -R 1000:1000 "$DATA" "$BASE/app"
  docker restart marsharbel-content-api >>"$LOG" 2>&1 || fail "container restart failed"
  sleep 3
  [ "$(docker inspect -f '{{.State.Running}}' marsharbel-content-api 2>/dev/null)" = true ] || fail "container not running after restart"
  ( cd "$C" && sha256sum news/*.json news-feed/*.json prayers/*.json saint-of-day.json ) > "$BASE/.expected.sha" || fail "sha list failed"
  ( cd "$DATA" && sha256sum -c --quiet "$BASE/.expected.sha" ) >>"$LOG" 2>&1 || fail "sha256 mismatch repo vs data"
  echo "$(now) SYNC $commit changed=$changes" >> "$LOG"
fi
echo "$commit" > "$LAST"; good="$commit"
write true "$commit" ""
