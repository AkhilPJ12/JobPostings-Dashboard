# Shipping a change

1. Create a short-lived branch from the latest `dev`. Open a draft PR into `dev`, add regression tests for the behavior and mark it ready after testing.
2. Require branch policy, application verification and database contracts. Resolve review threads and update the branch before merging. Direct pushes and force pushes to either long-lived branch are blocked.
3. After the checks on `dev` pass, open a PR from this repository's `dev` into `main`. Merge with a merge commit after the checks pass. Keep `dev` for the next change. If the release commit puts it behind `main`, sync via a PR from `main` to `dev` before the next release.

Use Node 24 and pnpm 9.15.9. Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test:coverage --runInBand`, `pnpm exec playwright install chromium` and `pnpm test:smoke`. Coverage includes scraper code and is informational during development. The smoke test builds into .next-smoke and uses local RPC fixtures on ports 43129 and 43130. CI also exercises migrations on disposable PostgreSQL 16.

Register each source in lib/modules/ingestion/registry.ts. The startup suite checks every registered CLI and company argument without network calls. Include parser fixtures for source-specific changes. The production schedule reports each actual run separately and marks incomplete batches as failures. Keep live credentials out of PR checks.
