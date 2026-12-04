---
description: Team-safe Git synchronization, verification, and Cloudflare Workers deployment rules for Cortex Universal Code Platform.
---

# Team Git and Deployment Guardrails

1. **Sync Before Commit, Push, or Deploy**:
   - Before committing, pushing, or deploying from local workspace files, run `git fetch origin` and check `git log HEAD..origin/main --oneline` for teammate commits.
   - If `origin/main` has new commits, merge `origin/main` cleanly into `main` first (`git merge origin/main`), preserving both local and teammate changes, and resolve any conflicts without discarding either side.
2. **GitHub Auto-Sync by Default (No Blind Manual Deploys)**:
   - Default deployment path is committing verified changes on `main` and pushing to `origin/main` so Cloudflare Workers Git auto-sync deploys combined team code cleanly.
   - Never run manual Cloudflare CLI deploys (`npm run deploy:vinext`, `wrangler deploy`) unless the user explicitly asks for a manual deploy **or** an urgent rollback/hotfix requires it—and even then, **only** after fetching/merging `origin/main`, verifying tests pass, and pushing `main` so GitHub and live stay 1:1.
3. **Required Verification & Zero-Emoji Governance**:
   - Before pushing to `origin/main`, run `npm run lint` and `npm test` after the final edit/merge and confirm zero failures.
   - Never include emojis in source files, docs, tests, or Git commit messages (`TC4.1` and `TC4.2` enforce zero-emoji governance).
4. **Never Overwrite Uninspected User/Teammate Edits**:
   - Before resetting, reverting, or restoring files, inspect `git status` and `git diff` (and check timestamps/worktrees if teammates or external tools edited files), and confirm destructive history rewrites (`git reset --hard`, `git push --force`) with the user first.
