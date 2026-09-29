# CI runner switch: GitHub-hosted ⇄ self-hosted VPS

This runbook covers both repos, **ashok_payroll_api** and **ashok_payroll_client**. The same file lives in each.

Deploy workflows can run in one of two places:

| Mode | Where jobs run | Costs Actions minutes | Typical pipeline time |
|---|---|---|---|
| **VPS (current default)** | Self-hosted runner `srv1010550` on the VPS | No | API about 8 min, client about 8 min. One job runs at a time, so parallel pushes queue |
| **GitHub-hosted** | GitHub's `ubuntu-latest` | Yes | Usually faster: a fresh machine per job, parallel jobs, no memory pressure |

A single variable, `CI_RUNNER`, selects the mode. **Switching needs no code change and no commit.**

| `CI_RUNNER` value | Result |
|---|---|
| not set, or any value other than `github` | self-hosted VPS runner |
| `github` | GitHub-hosted `ubuntu-latest` |

The variable is read when a run is queued. A switch therefore applies to the **next** run you start: a push, *Re-run jobs*, or *Run workflow*. Runs already queued are not affected.

---

## 1. Switch to GitHub-hosted runners

Do this when Actions minutes are available again, or when the VPS runner is down or too slow.

1. **Set the variable to `github` in both repos.**
   - **UI:** repo → Settings → Secrets and variables → Actions → **Variables** tab → *New repository variable*. Name `CI_RUNNER`, value `github`.
   - **CLI:** run these with an account that has admin rights on the repos:
     ```bash
     gh variable set CI_RUNNER --body github --repo Jeevan-Tech-Digital-Innovations/ashok_payroll_api
     gh variable set CI_RUNNER --body github --repo Jeevan-Tech-Digital-Innovations/ashok_payroll_client
     ```
   - A single org-level variable also works (Org → Settings → Secrets and variables → Actions → Variables). A repo-level variable overrides an org-level one.
2. **Start a run.** Push, or open Actions → workflow → *Run workflow* → choose the branch.
3. **Verify.** Open any job and expand *Set up job*. It should say `Runner name: 'GitHub Actions …'` and `Image: ubuntu-24.04`.
4. **Optional: free the VPS memory the runner uses while idle** (about 100 MB):
   ```bash
   ssh root@168.231.103.17
   systemctl stop actions.runner.Jeevan-Tech-Digital-Innovations.srv1010550.service
   systemctl disable actions.runner.Jeevan-Tech-Digital-Innovations.srv1010550.service   # stops it starting on boot
   ```
   You can leave the service running. Jobs only reach it when `CI_RUNNER` is not `github`.

## 2. Switch back to the VPS runner

Do this when Actions minutes run out again, or when you want deploys to cost nothing.

1. **Make sure the runner is online.** Org → Settings → Actions → Runners → `srv1010550` must show **Idle**. If it shows *Offline*, run:
   ```bash
   ssh root@168.231.103.17
   systemctl enable --now actions.runner.Jeevan-Tech-Digital-Innovations.srv1010550.service
   systemctl status  actions.runner.Jeevan-Tech-Digital-Innovations.srv1010550.service
   ```
2. **Check the runner's labels.** They must include `self-hosted`, `Linux`, `X64` and **`payroll-vps`**. Label matching ignores case. If `payroll-vps` is missing, jobs wait forever with *"Waiting for a runner to pick up this job"*. Add it with the gear icon next to *Labels* on the runner's page.
3. **Check that swap is on.** Without swap, the client build runs the VPS out of memory:
   ```bash
   swapon --show        # expect /swapfile 4G
   ```
4. **Remove the variable, or set it to anything other than `github`, in both repos:**
   ```bash
   gh variable delete CI_RUNNER --repo Jeevan-Tech-Digital-Innovations/ashok_payroll_api
   gh variable delete CI_RUNNER --repo Jeevan-Tech-Digital-Innovations/ashok_payroll_client
   ```
   If an org-level `CI_RUNNER=github` exists, delete that too, or set it to `self-hosted`.
5. **Start a run and verify.** *Set up job* should say `Runner name: 'srv1010550'`.

**While on the VPS:** don't push staging and production for both apps at the same moment if you can avoid it. The single runner works through them one after another, which is why a run shows about 20 minutes in the GitHub UI when most of that time is spent queued.

---

## 3. Where this is wired in the code

Every job in these files uses the same `runs-on` expression:

- `ashok_payroll_api`: `.github/workflows/deploy.yml` (4 jobs) and `.github/workflows/secret-scan.yml` (1 job)
- `ashok_payroll_client`: `.github/workflows/deploy.yml` (3 jobs)

```yaml
runs-on: ${{ vars.CI_RUNNER == 'github' && 'ubuntu-latest' || fromJSON('["self-hosted","linux","x64","payroll-vps"]') }}
```

- **To make GitHub-hosted the permanent default**, so that an unset variable means GitHub, swap the two branches in every job:
  ```yaml
  runs-on: ${{ vars.CI_RUNNER == 'vps' && fromJSON('["self-hosted","linux","x64","payroll-vps"]') || 'ubuntu-latest' }}
  ```
  After that change the switch value becomes `vps` instead of `github`, so update the tables above.
- The expression is repeated in each job because `runs-on` can read `vars` but not the workflow-level `env`.
- **Test database port (API only):** the API's `verify` job maps its Postgres service to host port **55432**, not 5432. On the VPS, port 5432 is the live staging database. With 5432, the service container would fail to start and *Resolve migrations* would connect to staging. Keep `55432` in both places: `services.postgres.ports` and the `-Dflyway.url` in *Resolve migrations*. Port 55432 works on GitHub-hosted runners as well.
- **Client Dockerfile:** `GENERATE_SOURCEMAP=false` and `NODE_OPTIONS=--max-old-space-size=3072` keep the React build within the VPS's memory. They are harmless on GitHub-hosted runners, so leave them in place.

---

## 4. The VPS runner at a glance

| Item | Value |
|---|---|
| Runner name | `srv1010550` (the VPS hostname). Registered at **org level**, so all org repos can use it |
| Labels | `self-hosted`, `Linux`, `X64`, `payroll-vps` |
| Install dir | `/opt/actions-runner-org` |
| Runs as | `github-runner`, a non-root user in the `docker` group |
| Service | `actions.runner.Jeevan-Tech-Digital-Innovations.srv1010550.service` (systemd, enabled on boot) |
| Logs | `journalctl -u actions.runner.Jeevan-Tech-Digital-Innovations.srv1010550 -f` and `/opt/actions-runner-org/_diag/` |
| Swap | `/swapfile`, 4 GB, listed in `/etc/fstab` |
| Updates | The runner updates itself when GitHub releases a new version |

SSH to the VPS may need the VPN, because some networks block the server's IP directly.

---

## 5. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Job stuck on *"Waiting for a runner to pick up this job"* | VPS mode, and the runner is offline or missing the `payroll-vps` label | Section 2, steps 1–2. Or switch to GitHub-hosted (Section 1) |
| Job fails with exit code **137**, or the kernel log shows `Out of memory` | The React or Maven build ran the VPS out of RAM | Check `swapon --show` and `journalctl -k \| grep -i "out of memory"`. Avoid parallel pushes. Switch to GitHub-hosted for heavy days |
| GitHub-hosted runs fail immediately with a billing or spending-limit message | Actions minutes used up | Switch to the VPS (Section 2) |
| API *Test & Migration Safety* fails on the VPS with "port is already allocated" | Someone changed the Postgres port back to 5432 | Restore 55432 (Section 3) |
| VPS disk filling up | Build cache and old images | `docker builder prune -af` and `docker image prune -af --filter "until=168h"`. Check with `df -h /` |
| Leftover `buildx_buildkit_builder-*` containers after a killed job | The job was killed before its cleanup step ran | `docker ps -a --filter name=buildx_buildkit_builder -q \| xargs -r docker rm -f`, but only when no job is running |
| Runner removed or needs re-registering | Removed from GitHub, or the VPS was rebuilt | See below |

**Re-registering the runner.** Get a token from Org → Settings → Actions → Runners → *New runner* → Linux x64, copying the value after `--token`. It is single-use and valid for 1 hour. Then run:

```bash
ssh root@168.231.103.17
cd /opt/actions-runner-org
./svc.sh stop && ./svc.sh uninstall                      # only if a service already exists
sudo -u github-runner ./config.sh remove --token <TOKEN>  # only if the old registration still exists
sudo -u github-runner ./config.sh --unattended --replace \
  --url https://github.com/Jeevan-Tech-Digital-Innovations \
  --token <TOKEN> --name srv1010550 --labels payroll-vps --work _work
./svc.sh install github-runner && ./svc.sh start && ./svc.sh status
```

---

## 6. Known gap

The API deploy job's *Wait for application health* step polls `/actuator/health`. It can pass as soon as the **old** container answers, before Coolify has swapped in the new one. After a deploy, confirm the new container is the one running:

- **Client:** compare `https://<ui-domain>/version.txt` with the commit SHA.
- **API:** check the container's creation time in Coolify, or run `docker ps` on the VPS.
