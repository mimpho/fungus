---
name: fungus-branch-close
description: "Cierra una rama de Fungus: checklist de docs, commits, título/descripción del PR y, con «integra y sube», push, PR a main y squash merge con los checks en verde; parada de los servicios locales y prompt de la siguiente tarea. Úsala con «integra», «integra y sube», «cerramos la rama» o cuando la rama esté lista."
---

# Fungus — branch close

Runs the close of a `feat/*`, `fix/*` or `chore/*` branch before it is squashed into its epic (or into `main` for project-wide chores). Source of truth: `system/workflows.spec.md` ("Branch close checklist", "PR preparation") and the Git section of `CLAUDE.md`.

## When it applies

- The user says "integra", "squash", "prepara la PR", "cerramos la rama", or similar.
- The user says the branch is finished, the QA passed or it is ready. Do not wait for the keyword: the documentation checklist runs anyway.
- It does NOT apply to the final merge of an epic into `main` (that has its own retrospective and a PR with a merge commit) nor to opening an epic.

## Phase A — always (no git writes)

1. Read-only state: `git branch --show-current`, `git status`, `git diff --stat`, `git log --oneline` against the parent branch. Confirm which branch it is and what changed.
2. Documentation checklist, in this order, all in English:
   - `CHANGELOG.md`: entry under `[Unreleased]` for everything that changed.
   - `memory/pending.md`: remove or update the block of this branch; completed items leave, they are not archived.
   - the epic's plan file in `memory/` (phase table and an «as built» section), if it has one.
   - `memory/decisions.md`: any architectural decision, with the discarded alternatives.
   - `memory/gotchas.md`: any new trap found while working.
   - `system/project.spec.md` and `README.md`: only if the roadmap, stack or endpoints changed.
   - if endpoints changed: also `docs/backend_architecture.md`.
3. Prepare, inline in the chat and each in its own fenced block:
   - the commit message of the code (Conventional Commit, English, scope from the allowed list);
   - the commit message of the docs (`docs: update changelog and pending for <branch>`);
   - the PR title (Conventional Commit, ≤72 chars, never a branch name or a command, because the squash title stays in the history);
   - the PR body with `## Summary`, `## Manual steps` (env vars, buckets, data loads, who does each; Alembic migrations are not a manual step: the deploy applies them at start-up, so list them only to say so) and `## Testing checklist`.
4. State what was and was not verified (build, tests, visual check by the human) and anything left for the human.

## Phase B — only when the human asks explicitly ("integra", "haz los commits", or a yes to «¿Integro y subo?»)

Staging and committing are local and reversible. Pushing and merging are Phase B2, only after a yes to «¿Integro y subo?».

1. Show `git status` and `git diff --stat` before touching the index.
2. Stage explicit paths only. Never `git add -A` or `git add .`. Never stage `backend/.env`, `.env.local`, `local-data/`, dumps or anything with credentials; if one of them appears in `status`, stop and say so. Files the branch did not make (for example an untracked `.claude/launch.json`) stay out.
3. Two commits, code first and docs after, using the messages of Phase A, with no attribution to Claude in commits or PR (Marcos's global rule, over the session's default trailers).
   Commit with explicit paths (`git commit -- <paths>`) so that whatever is already in the index (a `git rm` stages at once) does not slip into the wrong commit; a staged deletion of the branch's code goes in the code commit. Run each `git add` / `git commit` as its own command: a failing `git add` inside a `&&` chain does not stop the next line of a multi-line command.
4. Show `git log --oneline -3` as proof.
5. If the commit leaves a `.lock` file or fails, report it and stop; do not force anything and do not ask for broader permissions.

## Phase B2 — «Integra y sube» (only after a yes to «¿Integro y subo?»)

For a `feat/*`, `fix/*`, `chore/*` or `docs/*` branch whose PR goes into `main` (not an epic's feature branch, not the epic → `main` PR). The yes covers every step; no further question unless something below stops it.

1. `git push -u origin <branch>`.
2. Open the PR into `main` with the title and body of Phase A: `gh pr create --base main --head <branch> --title "<title>" --body-file <file>`, the body written to a temporary file outside the repo (the scratchpad). In the desktop app, bind the PR to the session (its PR tools) so the app follows its checks.
3. Merge with squash once all checks are green and it is mergeable: `gh pr merge <n> --auto --squash --delete-branch` where the repository allows auto-merge; otherwise wait for the checks (the app's notice, or one `gh pr checks <n> --watch`) and run `gh pr merge <n> --squash --delete-branch`. Check that the squash title is the PR title.
4. **Stop and tell Marcos, without merging,** when a check fails, the PR has conflicts, or a review comment asks for changes: say which, with the PR's link.
5. After GitHub reports it merged: `git fetch`, delete the local branch (`git branch -D <branch>`, this branch only), and cut the next work branch from `origin/main` when there is one (`git switch -c <next> origin/main`). Never check out `main` itself.
6. Report the PR's link, the squash commit's hash in `origin/main`, and what the deploy brings that needs Marcos (Render settings, data loads). A tag, if one is due, is still Marcos's: give the command with the hash.

## Phase C — stop the local services (after Phase B)

The task is closed in this session: the services it started are stopped here, and the next task's session starts its own (Phase D).

1. List the servers this session started (`preview_list`) and stop each one (`preview_stop`): `api` (8000) and `dev` (5173).
2. Check that ports 8000 and 5173 are free (`lsof -nP -iTCP:<port> -sTCP:LISTEN`). If a process this session did not start still holds one, do not kill it: say which process it is (command and working directory) and ask.
3. Leave the browser pane as it was: reset any emulated viewport (`resize_window` preset `desktop`) and confirm the `localStorage` keys touched during the QA are back to their values.
4. Say in one line that the services are stopped.

## Phase D — prompt for the next task (always, after Phase A)

Read `memory/pending.md` (and the epic's plan file) and decide whether there is another task left in the same epic.

- If there is: write a prompt ready to copy and paste into a new session, in its own fenced block, in Spanish (the working language), self-contained so the new session does not depend on this conversation. It contains:
  - the task and its place in the epic; the branch to cut and from where (`git checkout <epic> && git pull --ff-only && git checkout -b feat/<epic>-<topic>`, run by the human);
  - what to read first (the `system/` files, `memory/pending.md` and the epic's PRD and plan, pointing at the exact block, including the «as built» sections of the tasks already done);
  - how to start the local services (when the task is checked in the browser): the `api` and `dev` configurations of `.claude/launch.json`. `api` must be on port 8000, because the front end points there (`VITE_API_BASE`): if it gets another port, stop it and tell the human instead of going on. `dev` on 5173. If a port is already taken by a process the new session did not start, say which one and ask before stopping it. Check that `http://localhost:8000/api/v1/health` answers `ok`. The local back end starts without migrations and refreshes the zones' weather from Open-Meteo at start-up only when it is stale, which is normal. Which database it uses depends on `backend/.env` (it may be a local one without fresh forecast: see `memory/gotchas.md`); never print its values. Open the page in the built-in browser and wait for the human to log in (the login is theirs);
  - the scope in and out; the open decisions that need the human before code (as a table of options); the constraints that apply (git scope of `CLAUDE.md`, docs in English, texts in ES/CA/EN in `src/data/i18n.js`, sizes in px and colours from `src/styles/tokens.css`, SQL against production only applied by the human); and how it is verified (what Claude checks, what the human checks on screen, `localStorage` keys restored at the end). No secrets, no coordinates of foraging spots, no values of environment variables.
- If there is not: say so, and propose the epic close (retrospective, PR into `main` with a merge commit, tag) instead of inventing a task.

## Never, in any phase

`rebase`, `stash`, `reset`, `tag`, force pushes, checking out `epic/*` or `main`, pushing to them other than through a PR, or the epic → `main` PR. Those are the human's. `push`, the PR, its squash merge and `branch -D` of the merged branch only in Phase B2; `checkout`/`switch` between work branches as `CLAUDE.md` allows.

## Closing the message

When the branch is ready and Phase B2 has not run, end with the one question «¿Integro y subo?». Only if the human prefers to do it by hand, give the exact next commands, **one command per fenced `bash` block, each on a single line** (no `\` continuations, no `&&` chains, no `$` prompt, no output inside the block): the desktop app only shows a Run button on single-line shell blocks. In order:

1. `git push -u origin <branch>`, then open the PR with the prepared title and body (the PR is opened and integrated on GitHub with *Squash and merge*; never give `git merge --squash` or `git commit` to integrate it from the command line).
2. After the QA is confirmed and the PR is squashed on GitHub, the local clean-up, one after the other and the next only if the previous one succeeded: `git checkout <epic>`, `git pull --ff-only` (brings the squash commit in), `git branch -D <branch>` (force, because a squash leaves the branch tip unreachable).
