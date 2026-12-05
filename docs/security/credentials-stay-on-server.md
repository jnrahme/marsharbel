# Credentials stay on the server

Rule (Joey, 2026-12-03): deploy keys, SSH keys, tokens and passwords that reach a server are never stored in GitHub (repo secrets, workflow files or commits). Servers pull what they need; GitHub never holds a way into a server.

## How content reaches the API
`/opt/content-api/pull-sync.sh` runs from root cron on the VPS every 5 minutes. It fetches the public `stage` branch anonymously and syncs content. `/api/v1/health` shows `.sync` (`ok`, `commit`, `ageSeconds`, `stale`). `stale` is true when the last pull failed or is older than 15 minutes.

## Guard
`scripts/ci/check_no_deploy_secrets.py` runs in `.github/workflows/deploy-secret-guard.yml` on every PR and every push to stage/main. It fails when:
- a workflow references a credential-shaped secret (`VPS_*`, anything with SSH, PRIVATE_KEY, DEPLOY_KEY, KNOWN_HOSTS, PEM);
- a workflow installs SSH credentials (ssh-agent actions, `ssh-add`, writing `~/.ssh`);
- a tracked file contains a private key block.
The only exception path is `config/security/allowed-workflow-secrets.json`, and an entry needs Joey's explicit approval recorded with the date.

## Before touching any repo secret
Setting a repo secret is a credential-placement decision, not a prep step. Do not run `gh secret set` for key material. If a design seems to need it, stop and ask Joey first.

## Rotating the VPS admin key
`scripts/ops/rotate_vps_admin_key.sh` (dry run by default; `--execute` after Joey says go). It generates a new key locally, adds it, proves the new key logs in, then removes the old key by fingerprint, then confirms the old key is refused and the pull-cron is healthy. Afterwards store the new private key in the vault and delete the plaintext copy.
Check before executing: the old key (`paperclip-install-20260930`, fingerprint `SHA256:bgBORYp3tNDsDWSbUDSpaTzPxroC9hlI55te1529jUU`) is one of 8 root keys. Anything else that still uses it (the Paperclip install, other vault consumers) loses access when it is removed.
