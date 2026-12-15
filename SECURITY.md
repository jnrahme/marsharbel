# Security

## Reporting a vulnerability

If you believe marsharbel.com or this repository has a vulnerability, report it privately. Use **Report a vulnerability** on the [Security tab](https://github.com/jnrahme/marsharbel/security) of `jnrahme/marsharbel`.

Do not open a public issue for a vulnerability. Do not include tokens, private keys, or a working exploit in a public place, a pull request, or a commit.

Ordinary bugs and content corrections go through a pull request into `stage`.

## What is live

`stage` is production. A merge to `stage` publishes marsharbel.com. `main` is updated by the `promote/stage-to-main` pull request. It is not the deploy source. The deploy path is described in [docs/ci/README.md](docs/ci/README.md).

## Credentials

Deploy keys, SSH keys, tokens, and passwords that reach a server stay on that server. They are not stored in GitHub: not in a workflow, not in a commit, and not as a repository secret. The rule, the guard, and key rotation are in [docs/security/credentials-stay-on-server.md](docs/security/credentials-stay-on-server.md).

`.github/workflows/deploy-secret-guard.yml` runs `scripts/ci/check_no_deploy_secrets.py` on every pull request and on every push to `stage` and `main`. It fails when:

- a workflow references a credential-shaped secret (`VPS_*`, or a name containing `SSH`, `PRIVATE_KEY`, `DEPLOY_KEY`, `KNOWN_HOSTS`, or `PEM`)
- a workflow installs SSH credentials
- a tracked file contains a private key block

The only exception list is `config/security/allowed-workflow-secrets.json`. An entry needs Joey's approval recorded with the date.

Pull-request previews use the Netlify token already configured for `.github/workflows/pr-preview.yml` (`NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`). Do not add a secret that would let GitHub log into the production server. If a design seems to need one, stop and ask before running `gh secret set`.

This repository is public. Do not commit passwords, tokens, keys, or personal analytics exports.

## Actions

Workflows pin third-party GitHub Actions to a full commit SHA. A trailing comment records the release that tag resolved to, without moving to a newer major or minor: `actions/checkout` v4.4.0, `actions/setup-node` v4.4.0, `actions/setup-python` v5.6.0, `actions/upload-artifact` v4.6.2, `actions/download-artifact` v4.3.0, and `nwtgck/actions-netlify` v3.0.0. The Playwright image used by QA, Browser quality, UI layout, and UI visual diff is pinned by digest to `mcr.microsoft.com/playwright:v1.63.0-noble` in those workflow files. Those jobs exit if the installed `@playwright/test` is not 1.63.0.
