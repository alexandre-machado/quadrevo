# Workflow security

## Current controls

- Workflows request read-only repository contents access. Checkouts do not retain credentials.
- Third-party actions are pinned to full commit SHAs.
- Pull requests run validation without deployment secrets. No workflow uses pull_request_target.
- Cloudflare deployment and Microsoft Store access checks run from main. Store releases require tags on a commit reachable from main.
- Deployment credentials are passed only to the steps that need them. The Store access check reports status codes without printing response bodies.

## Repository settings

Repository-level secrets can be used by workflows that trusted writers can modify. Limit write access and review changes to .github/workflows/, scripts/, and dependency lockfiles.

For stronger isolation, move deployment secrets into separate GitHub environments for Cloudflare and Microsoft Store. Configure deployment branch restrictions and required reviewers where the plan supports them. Update the jobs to reference those environments before removing repository-level copies. Creating an environment alone does not enable protection.

Enable branch protection or rulesets for main and require the Validate Quadrevo check when supported. Consider enforcing full-SHA action pinning in repository Actions settings. Keep fork pull-request workflows restricted to read-only tokens and without access to secrets.

Use a Cloudflare token scoped to the required account and Worker operations. Rotate any older broadly scoped token. Keep Microsoft Store credentials limited to the required product and submission role. Review credential expiration and rotate credentials when appropriate.

## Before making the repository public

Review the complete Git history for local paths, old binaries, and diagnostic traces. Deleting a file from the current branch does not remove earlier versions. Any history rewrite requires a coordinated plan and explicit authorization. Enable GitHub secret scanning and push protection when available.
