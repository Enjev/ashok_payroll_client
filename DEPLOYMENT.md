# Deployment

| Branch           | Deploys to  | How                                                        |
|------------------|-------------|------------------------------------------------------------|
| `deploy/staging` | staging     | push / merge                                               |
| `main`           | production  | merge a pull request; the deploy then waits for approval   |

## Release flow
1. Work lands on `development`.
2. Merge `development` into `deploy/staging` and test on staging.
3. Open a pull request from `deploy/staging` (or the tested commit) into `main`.
4. The **PR Checks** workflow must pass and a reviewer must approve the pull request. Checks run only for pull requests into `main`; staging has no gate.
5. After the merge, **Build & Deploy** runs. The `production` GitHub Environment asks its required
   reviewers to approve before the deploy job starts, then the pipeline waits for `/actuator/health`.

## One-time GitHub settings (not in code)
- Branch protection on `main`: pull request required, at least one approval, required status check
  **Typecheck, Test & Build**, no direct pushes or force-pushes.
- Environment `production`: required reviewers, and *Deployment branches* limited to `main`.
- Environment `staging`: *Deployment branches* limited to `deploy/staging`.

## Rollback
Revert the merge with a pull request into `main` (the pipeline redeploys), or re-run **Build & Deploy**
from an earlier commit of `main`. Each deploy also pushes an image tagged `production-<commit sha>`.

## Notes
The API address is baked into the image at build time (`REACT_APP_API_BASE_URL`, an environment
secret), so staging and production are built separately rather than promoting one image.
