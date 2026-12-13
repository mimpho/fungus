# workflows.spec.md — Fungus

> Defines the lifecycle of changes: from idea to production.
> Covers git, documentation and session close protocol.

> **Claude trigger**: whenever the user says "integra", "squash", "merge a epic", "prepara la PR", or similar — Claude's first action is to run the doc checklist in the Integration section. Code comes second. The same goes when the user says a branch is finished or its QA passed: the checklist runs without waiting for the keyword. Commits are only made when the human asks explicitly. **«Integra y sube»** (since 2026-12-08) is the whole integration in one step: when a branch is ready Claude asks «¿Integro y subo?», and a yes covers the checklist, the commits, the push, the PR into `main` and its squash merge once the checks are green (see «Integra y sube» in the Integration section and `CLAUDE.md`, Git).

---

## Change lifecycle

```
Backlog (pending.md)
    │
    ▼
📋 DRAFT
    Task identified. Branch created. No code yet.
    │
    ▼
🔨 IMPLEMENTATION
    Code written. Tests if applicable. Documentation in progress.
    │
    ▼
🔍 REVIEW
    Manual QA: git checkout <branch>. Linting. Build ok.
    │
    ▼
✅ LIVE
    Squash merge to epic branch. PR to main. Release tag.
    Documentation updated. Item removed from pending.md.
```

---

## Git — Branching strategy

### Branch types

| Type | Pattern | Target | Description |
|---|---|---|---|
| Epic | `epic/<name>` | `main` | Covers a full MINOR. Named by what it does, no version. E.g. `epic/observatory` |
| Feature | `feat/<epic>-<topic>` | epic branch | One feature. E.g. `feat/observatory-scoring-v2` |
| Fix (epic) | `fix/<epic>-<topic>` | epic branch | One fix inside the epic |
| Chore (code) | `chore/<epic>-<topic>` | epic branch | One maintenance task inside the epic |
| Fix / Chore (project) | `fix/<name>`, `chore/<name>` | `main` via PR | Cross-cutting fixes, docs, config; not part of any epic |

**Rule**: branches that belong to an epic are always cut from the epic branch, not from `main`; the epic slug in the name says which one. This avoids conflicts when the epic branch has changes that `main` does not yet have.

### Versioning

Epics are **not numbered while they are planned or in development**: the roadmap is ordered by priority and reprioritising is just moving a row. The version is assigned **when the epic is merged into `main`**: next free MINOR, tag `vX.Y.0` right after the merge. The version therefore reflects delivery order, not planning order.

Legacy: `epic/v8-android` and its `feat/v8-*` branches keep their names (v8.x stays reserved for the Android app). Epics created from 2026-10-10 follow the rule above.

**`main` has branch protection** — never direct push. Every change, including one-line doc fixes, goes through a PR.

### Cadence

An epic is merged into `main` (and so deployed) at least every two to three weeks. If its scope is bigger than that, it is closed at the last coherent delivery and the rest moves to a follow-up epic with its own PRD (see Epic lifecycle). Reason: `epic/observatory` ran for 25 days (2026-10-10 → 2026-11-04) before its first deployment, which then had to put five migrations, a new bucket and a set of new environment variables in production at once.

### Integration

```
feat/<epic>-*          ──squash──▶  epic/<epic>  ──PR, merge commit──▶  main
fix/<epic>-*           ──squash──▶
chore/<epic>-* (code)  ──squash──▶

chore/* (project-wide)  ──squash──▶  main (directly)
```

**feat/fix/chore → epic**: squash merge. One logical commit per feature, with Conventional Commits message. On GitHub, every PR into an `epic/*` branch is integrated with *Squash and merge* and the commit title is the PR title; never *Create a merge commit* (retro of `epic/observatory-navigation`: #164 and #174 entered with «Merge pull request #… from …»). The repository's squash default is set to «Pull request title», and merge commits are only for the epic → `main` PR (see below).

> ⚠️ **BEFORE the squash and merge on GitHub**, complete the doc checklist below. No exceptions — not even for small branches.

**Doc checklist (run this first, every time):**

1. `CHANGELOG.md` — add entry under `[Unreleased]` for everything that changed
2. `memory/pending.md` — remove or update the active block for this branch; mark completed items in the epic's task list
3. The epic's plan file (`memory/<epic-slug>-plan.md`) — update phase status if applicable
4. `memory/decisions.md` — record any new architectural decision
5. Commit doc changes on the feature branch: `docs: update changelog and pending for feat/…`

Only after those file edits are in place does git start. Git follows the scope in `CLAUDE.md` (Git section): when the human asks explicitly, or says «integra», Claude stages explicit paths and makes the commits (code and docs in separate commits).

**«Integra y sube» (Marcos, 2026-12-08) — for `feat/*`, `fix/*`, `chore/*` and `docs/*` branches whose PR goes into `main`.** Claude asks «¿Integro y subo?» when the branch is ready; Marcos's yes (the word or the button) is the permission for the whole sequence, with no separate question for each step:

1. The doc checklist above.
2. Two commits, code then docs, explicit paths only.
3. `git push -u origin <branch>`.
4. The PR into `main`, with the title and body of the `fungus-branch-close` skill (PR preparation section below).
5. The merge with *Squash and merge*, once all checks are green and GitHub says it is mergeable: GitHub's auto-merge with squash where the repository allows it, otherwise Claude merges when the checks end. The remote branch is deleted with the merge.
6. Locally: the merged branch may be deleted (`git branch -D <that branch>`, only after GitHub reports the PR merged) and the next work branch is cut from `origin/main` after a `git fetch`.

**Claude stops and tells Marcos, without merging,** when a check fails, the PR has conflicts, or a review comment asks for changes. It reports the PR's link and its state at the end.

**Why:** Marcos cannot judge back-end code line by line, so reading the PR adds his time and no safety. The decision he keeps is whether the branch goes in, and Claude always asks it before step 2.

**Still only the human's:** tags; checking out `epic/*` or `main`; pushing to them other than through a PR; force pushes; the epic → `main` PR with *Create a merge commit* (below); SQL that changes production. Without the yes, Claude prepares the commits, the title and the body and stops, as before. (Exception: an express epic, next section, for the epic it names.)

**Express epic (Marcos, 2026-12-10) — tasks committed straight on the epic branch.** For an epic where only Marcos writes code and nobody reviews each task, the per-task branch, PR, pipelines and squash cost more than they give. An epic is express when its plan says so on a line `Mode: express (decided <date>)`; without that line the rules above hold. The first one is `epic/observatory-zones-of-interest`, from T2 on (T1 already went through PR #259). In an express epic, and **only on that epic's branch**:

1. Claude may `git switch` to the epic branch (clean working tree first, or changes that travel harmlessly; it says which branch it moved to) and `git pull --ff-only` it.
2. One commit per task, with the code and its docs (CHANGELOG, `pending.md`, the plan's «As built», `decisions.md`, `gotchas.md` as the checklist says) together, or two (code, then docs) when the task is large. Conventional Commit in English, scope from the allowed list, no attribution to Claude, explicit paths only. The message stays in the epic's history, so it is written as a squash title would be.
3. When the task is ready Claude asks one question, «¿Integro?»; Marcos's yes covers the doc checklist, the commit and `git push origin <epic-branch>` (plain, never `--force`). No PR, no squash, no `docs/*` or `feat/*` branch for the task.
4. **Before each commit Claude runs, locally, what the pipelines would have run**: the whole backend suite (`tests/unit` and, when a migration or the database is touched, `tests/integration` against a local Postgres), `ruff check app/`, and `npm run build` when the front end changed; it reports the result. A failing one stops the commit: Claude says what failed and does not push. Check `git branch --show-current` is the epic branch right before committing (other sessions may share the checkout).
5. `ci.yml` runs on every push to `epic/**` (and on pull requests into `epic/**` and `main`), so each task's push starts one run of the pipelines: it no longer blocks anything (there is no PR to wait for), and Claude does not wait for it; Marcos looks at it when a push is red, and Claude fixes it with a new commit on the epic. Running locally first (point 4) is what keeps it green. To stop those runs altogether, `epic/**` would come out of the `push` trigger of `ci.yml`, a separate chore that Marcos decides; the epic's PR into `main` runs the pipelines in any case.
6. A task that goes wrong is undone with a `git revert` of its commit, never a rebase or a reset: those stay Marcos's, like force pushes, as does the epic → `main` PR (*Create a merge commit*), the tags, checking out `main`, and SQL that changes production. The epic's migrations reach production only with that PR's deploy.
7. A task that is a side change (a fix that is not part of the epic) still goes by its own `fix/*` or `chore/*` branch and PR into `main`.
8. **Prerequisite on GitHub:** the ruleset on `epic/**` requires pull requests (a plain push is rejected with GH013), so Marcos adds himself (repository admin) to its bypass list (Settings → Rules → Rulesets), once. Without it an express epic cannot push; the push then says «Bypassed rule violations» and goes through. Done 2026-12-10.

**Epic → main**: a PR from `epic/<name>` into `main`, integrated on GitHub with *Create a merge commit* (never *Squash*, never *Rebase*: they would flatten the epic's history, and the merge commit is the visible boundary in the graph). It cannot be a local `git merge` + `git push origin main`: the `main` ruleset requires a PR and its checks (Unit tests, Lint (ruff), Integration tests), so the push is rejected (GH013; seen closing `epic/observatory-species-filter`, whose local merge had to be thrown away and redone as PR #186). The PR title is the merge commit's title, so it is the Conventional Commit `chore: merge epic/<name> — release vX.Y.0`.

Steps, all by the human (Claude only prepares the title and body):

```bash
git checkout epic/observatory && git pull --ff-only
git push -u origin epic/observatory
# GitHub: open the PR epic/observatory → main, wait for the checks, «Create a merge commit»
git checkout main && git pull --ff-only
git log -1 --format='%H %P'   # the merge commit: two parents
git tag -a vX.Y.0 <that hash> -m "vX.Y.0: Observatory complete"
git push origin vX.Y.0
```

The tag goes only once the merge is in `origin/main`, with the commit hash written out, and it is pushed on its own (no `--tags`). A later docs PR does not move it.

**One-branch epic (retro v7.9, `epic/observatory-zone-time`):** an epic may live on a single branch, `feat/<epic>`, with commits per task (code, then docs), when separate branches would cost more in integrations than they give. It has no `epic/<epic>` branch and no squash: at the close `feat/<epic>` gets the PR into `main` itself, with *Create a merge commit*, so `main` keeps its commits one by one. The PRD says at kick-off that the epic works this way. The retrospective and the release commits are on the branch before that PR. Then, all by the human: push, PR once the checks are green, and the tag as in «Epic → main». The PR title is still `chore: merge epic/<epic> — release vX.Y.0`; check that the merge box proposes it as the commit title, and not «Merge pull request #…».

**Syncing a feature branch with its epic**: rebase, never merge.

```bash
git fetch origin
git rebase epic/observatory
```

**Syncing an epic with `main`** (only when `main` has a change the epic lacks, such as a hotfix): merge `main` into the epic, never rebase, from a clean working tree and before the epic's own PR. The merge commit is expected in the epic's history. Do it locally and push the merge itself (no `chore/*-sync-main` PR in between, which cost two history entries in `epic/observatory-navigation`); if the `epic/*` ruleset refuses the direct push, say so and switch it off for that push.

```bash
git checkout epic/observatory && git merge main
```

### Invariable rules

| Rule | Reason |
|---|---|
| Never rebase `epic/*` or `main` | Shared branches — rewriting history breaks everyone's local copy |
| Never `push --force` to `epic/*` or `main` | Same reason |
| QA before squash | `git checkout <branch>` for manual QA. Only provide the local clean-up commands after QA is confirmed and the PR is squashed on GitHub |
| Never push to `main` | The ruleset requires a PR and its checks; an epic goes in by PR with *Create a merge commit* (see Epic → main). A local merge pushed to `main` is rejected (GH013) |
| Tag after every epic merged into main | `git tag -a vX.Y.0 <merge hash>` once the merge is in `origin/main` (after `git pull --ff-only`), with the next free MINOR (the version is assigned here, not before); pushed on its own with `git push origin vX.Y.0` |
| Delete feature branches after merge | Use `git branch -D` (force) — squash leaves the tip unreachable |

### Cheatsheet

> Commands below are for the **human** to run in their terminal, except what `CLAUDE.md` (Git section) lets Claude do: read-only commands, `fetch`, `pull --ff-only`, and `add <explicit paths>` + `commit` on feature, fix, chore and docs branches when asked; `checkout`/`switch` between those branches; and, after a yes to «¿Integro y subo?», the push of that branch, its PR into `main`, the squash merge and the deletion of that merged branch. `rebase`, `tag`, force pushes and anything on `epic/*` or `main` stay with the human.

```bash
# New feature
git checkout epic/observatory
git checkout -b feat/observatory-scoring-v2

# Sync while working
git fetch origin && git rebase epic/observatory

# QA — checkout for manual inspection
git checkout feat/observatory-scoring-v2

# After QA passes: Squash and merge on GitHub (the PR is integrated there, not from the command line), then clean up locally
git checkout epic/observatory
git pull --ff-only
git branch -D feat/observatory-scoring-v2

# Phase close — PR epic → main («Create a merge commit»), then the tag
git push -u origin epic/observatory
# (GitHub: PR into main, checks green, «Create a merge commit»)
git checkout main
git pull --ff-only
git log -1 --format='%H %P'
git tag -a vX.Y.0 <merge hash> -m "vX.Y.0: Observatory complete"
git push origin vX.Y.0
```

---

## Commit format — Conventional Commits

```
<type>(<scope>): <short description>

[optional body]
```

**Types**: `feat` · `fix` · `chore` · `docs` · `refactor` · `test` · `perf`
**Scopes**: `ingest` · `scoring` · `api` · `db` · `connector` · `frontend` · `auth` · `admin` · `config`

**Squash titles:** the title of a PR is the commit that stays in `epic/*` and `main`, so it is a Conventional Commit like any other. Never a branch name (`Feat/observatory-…`), a shell command or a merge message.

```
feat(auth): add Google OAuth2 signin with One Tap
fix(scoring): correct seasonal factor for August (48, not 45)
chore(db): add migration 010 for oauth provider fields
docs(system): update project.spec.md with v7 roadmap
```

---

## Epic lifecycle

Every epic (`epic/<slug>`) follows three mandatory ceremonies in addition to the regular branch/PR workflow.

---

### 1. Epic kick-off (before the first feature branch)

Produce two documents in `memory/`:

**`memory/<epic-slug>-prd.md`** — the product contract. Written before any code. Sections:

| Section | Content |
|---|---|
| Problem / Why | What user problem does this phase solve? Why now? |
| Scope — In | Features that MUST ship for this epic to be considered done |
| Scope — Out | Explicit exclusions (reduces scope creep during development) |
| User flows | The 2–4 primary flows in plain language (not technical) |
| Open questions | Unresolved product decisions that would block development — must all be answered before the first commit |
| Definition of Done | Measurable criteria to declare the epic complete |
| Deployment readiness | What must be true to put it in production: licence and attribution of every external source and dataset, new environment variables (name, where they are set, expected value), new buckets or services, the order of the migrations and who applies each one, and the quota plan for any bulk load against an external API |

**`memory/<epic-slug>-plan.md`** — the technical plan. Can be started during kick-off and refined early in development. Sections: stack decisions, folder structure, API endpoints, risks. See `memory/android-twa-plan.md` as reference.

**Gate:** no feature branch is opened until all Open questions in the PRD are answered and the DoD and the Deployment readiness section are written.

**Scope check (retro of `epic/observatory-map`):** at kick-off, mark every task that needs a back-end endpoint, new data or a migration. Such tasks do not go in a front-end epic: they get their own epic (a front-end fixture that will be redone is not a delivery), so the front-end epic can be merged into `main` on its own.

**Data behind each figure (retro v7.8, `epic/observatory-meteo`):** for every figure a screen is going to show, check at kick-off with a read-only query what is stored: which magnitude it really is (not what a label calls it), and since which date. What is missing gets its decision in the PRD: how it is captured, whether the past is backfilled or the feature starts incomplete. The wind layer found at its own specification that only the daily maximum was stored, and shipped without history.

**Deployment constraints say what happens otherwise (retro v7.8):** a condition about when or how to deploy (a time of day, an order, a wait) is written with its reason and with what happens if it is not met, so the human can decide. «Merge before the nightly refresh» read as a quota limit; it only meant the layer would be empty until the refresh.

**Components with states:** a component with several states or behaviours (accordion, sticky bar, placeholder, popover) is agreed with a table of options before it is coded, with the states it has and what stays the same height; the visual iterations then adjust details, not the model.

**What a drawing shows (retro v7.9):** the drawings of a component show it with the fullest content it can have, at 360 px and in the dark theme besides any other size or theme, and say what it hides or replaces. In `epic/observatory-zone-time` a header button was built that hid the corner's notes and photos, and the calendar's dark colours took several rounds once built.

**Stacked components (retro of `epic/observatory-species-filter`):** when several elements share an edge (the phone's bottom sheets: tab bar, species, point), the kick-off table also gives, per device, the **order of the stack, what folds when another one opens, what only a tap on it unfolds, and what really closes**. T4 settled these live (accordion, fold instead of close, desktop column) after building positions one by one, and the stack had to be rebuilt as one column in the page's flow. Stacked elements go in the same flow container, never positioned one by one from measured heights.

**Where each control sits:** the same kick-off table gives, for every new control, its place on desktop and on phone (Vista moved twice in `epic/observatory-navigation`, and on the phone it only found its place in T2).

**Heavy work and transitions:** a change that holds the main thread (a new base map, a layer picture) is not started in the same click as a transition (a folding sheet, a colour swap): run it after the transition ends, and do not put `transition-colors` on elements that swap fill and text colour together. See `memory/gotchas.md`, «Frontend — transitions and busy threads».

**Real phone (Marcos, 2026-11-30; replaces «a gesture is checked with a finger before its task closes»):** testing on a real phone is not a condition of any task, epic, release or check after a deploy, and it is not noted as pending, unless Marcos asks for it. He does his own QA on desktop and phone after publishing, and nothing waits for him to confirm it. Claude still says what it checked: synthetic touch events and the QA pane (it paints no idle frames) only prove the logic.

**Local services and external quota (retro v7.8):** before starting a local service or loading data, check which processes already hold the ports (an API may be running with its scheduled jobs on), say what each process will spend of an external quota (Open-Meteo), and offer the cheapest way to get the data needed first (altered answers, part of the cells) before a full load.

**Experiments:** a task that Marcos wants to see live before deciding is built as an experiment: its own folder, one hook-in line in the page and a switch (`localStorage`), with the recipe to remove it written in the plan («as built»), as in T4 of `epic/observatory-species-filter`. Anything it removes or reworks outside its scope (the old territory ranking, the phone's tab bar) is said in the plan and in the CHANGELOG, or gets its own task.

**Pixel alignment:** controls that must line up with another element (a ×, a handle) use px, not `rem` (base 18 px), and fixed heights where a neighbour's position depends on them; a scroll bar changes the width of what it holds, so a sheet that must not scroll gets its height from its content with a few px of slack (`memory/gotchas.md`, «Frontend — bottom sheets»).

**Open points when a task is accepted (retro v7.9):** when Marcos accepts a task, a general approval included («va bien», «lo dejamos»), Claude lists its open points in the same message, and before the next task starts each one is recorded as **checked** (by whom), **loose end** (in `memory/pending.md`) or **discarded** (Marcos). None stays only as «not done» in the plan. In `epic/observatory-zone-time` two tasks reached the release with their checks open.

**Token and colour refactors (retro v7.10, `feat/design-system`):** a task that moves colours into tokens without changing a pixel takes a snapshot of every computed custom property (dark and light) before and after, and a capture of the computed colours of the components it touches before it starts; the token snapshot alone does not prove a component did not move. A colour change is shown as options side by side with the measured contrast and applied only for the one chosen.

**Contrast exceptions in the PRD (retro v7.10):** a PRD with a contrast target lists, at kick-off, the pairs that are already known not to reach it (gold on the ground, muted text on a coloured card) and says whether they are decided in the epic or left as listed exceptions, so they are not found in the last task.

**A refactor epic adds no feature (retro v7.10):** a new component or icon (`BigCta`, the «Ver ficha» scene) inside a refactor or palette epic gets its own line in the PRD or its own branch; otherwise it brings its own design rounds into a task that is meant to change no pixel.

**Height in the options of a form (retro of `feat/corner-field-data`):** when options for a form or a sheet are shown side by side, each says how many px it takes at 375 px wide and what the biggest field (the editor) gets from it; the four kind cards of T8b looked fine and cost the height the description needed.

**Things stuck to an edge in a modal (retro of `feat/corner-field-data`):** a footer or bar that sticks to the bottom (or top) of a dialog is measured in both containers (the desktop box, whose scroll element has the padding, and the phone's sheet, whose inner div has it) with the distance to the edge at the top, the middle and the end of the scroll: it must be 0 in the three. `space-y-*` cancels a negative margin on the last child.

**A button on a coloured card has its token from the start (retro of `feat/corner-field-data`):** a chip or button drawn over a card of the zone (olive, ground) is a token pair in `tokens.css` and on `/admin/design-system` the first time it is drawn, not a black at an alpha written in the component and corrected later.

**Surfaces and journeys, for an epic with roles or several places where one object shows (retro v7.12, `epic/observatory-zones-of-interest`):** the PRD carries (a) a **table of surfaces**: every place the object appears (the map's card, the observed zone's card, the dialog, the list…), and each task says which of them it touches; (b) **Gherkin scenarios only for the journeys** that take more than one step or more than one role (for example «an administrator publishes, unpublishes and publishes again», «a normal user sees the zone and keeps it as a corner»), written before building and tried by the human at the close of the task with **each role** (the administrator's account alone hid the photos and the buttons a normal user lacked). Not a scenario per screen: that would make the plan heavy.

**Ownership and uniqueness are decided before the migration (retro v7.12):** a table of cases (who owns the row, what the unique key allows, what happens on publishing, unpublishing and deleting the account) is agreed with the human before writing it. Migration 031 was built and thrown away the same day for lack of it.

**Mock-ups side by side before building a visual choice (retro v7.12):** for a new card, a switch or a button layout, Claude draws the options next to each other and builds the one the human picks (it worked for the switch and the list's card, and each wrong guess built blind cost a rework).

**Contrast per task:** a UI task of an epic with a contrast target in its PRD (≥ 4.5:1 for text) measures it in the light and the dark theme before it closes, with the real surface behind the text; it does not wait for the last task (T5 of `epic/observatory-navigation` found failures from T1–T4). Disabled items are exempt.

---

### 2. Epic retrospective (before epic → main merge)

Held at the close of the epic, before the epic's PR into `main`. Output: concrete improvements to `workflows.spec.md` (this file). The retro is not a document — it produces changes.

Mandatory questions:

| Question | Purpose |
|---|---|
| What slowed us down? | Identify friction in tooling, process, or communication |
| What decisions were taken too late? | Should have been in the PRD Open questions |
| What did we build that we then had to change? | Signals missing upfront design |
| What would we do differently in the next epic? | Concrete process improvements |
| Does the workflow need updating? | If yes, apply changes to this file in the same session |

The retrospective is a conversation between Claude and the human. Claude leads with observations from the git log and memory files; the human confirms or adds context. Changes are committed with `docs(system): retro vX.Y — <summary of improvements>`.

---

### On closing a task (PATCH: vX.Y.Z → vX.Y.Z+1)

| File | What to update |
|---|---|
| `CHANGELOG.md` | Add entry in `[Unreleased]` under the appropriate type |
| `backend/pyproject.toml` | Bump patch version |
| `system/project.spec.md` | If stack, architecture or endpoints changed |

### On closing a phase/milestone (MINOR: vX.Y → vX.Y+1)

Everything above, plus:

| File | What to update |
|---|---|
| `CHANGELOG.md` | Consolidated phase entry with all Added/Fixed items |
| `memory/pending.md` | Remove the completed phase block; promote next milestone to "🚀 Next" |
| `system/project.spec.md` → Roadmap | Mark phase as ✅, add next if applicable |
| `README.md` | Roadmap, endpoints if changed |

**Mandatory order — always in this sequence before preparing the PR:**

1. Update `CHANGELOG.md` — add the phase entry under `[Unreleased]`
2. Update `memory/pending.md` — remove the completed block, promote the next one
3. Update `system/project.spec.md` and `README.md` if roadmap or stack changed
4. Commit all doc changes on the feature branch with `docs: close vX.Y — …`
5. Push the feature branch
6. Prepare the PR (title + body inline in chat — see [PR preparation](#pr-preparation))

**Version before the PR (retro v7.8):** the version bump and the release docs are committed in the branch before its PR. Nothing reaches `main` without them (temperature did, and needed two more PRs).

**Checks recorded point by point (retro v7.8):** for the QA and for the checks after a deploy, Claude gives a short list, and each point is written down as done, failed or not done. A general «it goes well» is written as such, with the points left unrecorded. The list is recorded before the next delivery starts.

**Git process after the PR is merged:**
1. `git pull --ff-only`, then `git tag -a vX.Y.0 <merge hash> -m "..."` and `git push origin vX.Y.0` (only for an epic's merge into `main`; see Epic → main)
2. Apply SQL migrations on Supabase if any

### On making a relevant architectural decision

| File | What to update |
|---|---|
| `memory/decisions.md` | Record decision, discarded alternatives, reason |
| `system/project.spec.md` | If it affects the general architecture |
| `docs/backend_architecture.md` | If it affects the backend design |

### On adding or changing an endpoint

| File | What to update |
|---|---|
| `system/project.spec.md` → Backend endpoints | Endpoints table |
| `docs/backend_architecture.md` | API Endpoints section |

### Single responsibility per file

| File | Responsibility | Rule |
|---|---|---|
| `CHANGELOG.md` | Complete history | Never deleted. Everything that happened lives here. |
| `memory/pending.md` | Active task queue | Completed items are **removed** — not archived. |
| `memory/archive/` | Closed PRDs, plans, roadmaps and spikes | A document moves here when all its tasks are built or moved to a live document; its row in `memory/archive/README.md` says where what is left lives, and links to it are fixed. `memory/` keeps only what is to do or in progress (since 2026-12-08). |
| `system/project.spec.md` → Roadmap | Quick-reference table | Status only (✅/🚧/🗂), no task detail. |
| `README.md` | Public project view | Summary roadmap, stack, deploy URLs. |
| `docs/diagrams/` | Visual documentation | All Mermaid diagrams (`.mermaid`). Naming: `<subject>_<type>.mermaid` — e.g. `auth_sequence.mermaid`, `zones-flow.mermaid`. Never place diagrams directly in `docs/`. |

**When a task closes**: entry in `CHANGELOG.md` + remove item from `pending.md`. Do not copy the same detail into multiple files.

---

## Testing strategy

### What is tested

| Layer | What | How | Priority |
|---|---|---|---|
| Scoring algorithm | `score_pa21`, `score_thermal`, `compute_oi` | Pure unit tests, no DB or I/O | Must-have |
| API routers | Response shape, status codes, query params | `pytest` + `httpx.AsyncClient` with test DB | High |
| Ingest service | Daily fetch → upsert → cache refresh | Mock connector, real DB | Medium |
| Weather connectors | HTTP parsing, retry, fallback | Mock `httpx` (no real API calls) | Medium |

### What is not tested

- Alembic migrations (Alembic guarantees correctness)
- FastAPI internals (Pydantic, OpenAPI)
- External APIs (Open-Meteo, Google AI)
- Frontend code

### Test layout

```
backend/tests/
├── conftest.py           ← fixtures: test DB, async client, make_zone
├── unit/
│   └── test_scoring.py  ← pure functions, no external dependencies
└── integration/
    ├── test_routes_health.py
    ├── test_routes_zones.py
    └── test_ingest.py
```

### Commands

```bash
cd backend
pytest                                    # all tests
pytest tests/unit/                        # unit only (fast, no DB)
pytest --cov=app --cov-report=term-missing
```

### CI

GitHub Actions runs the full suite on every push to `main`, `epic/**`, `feat/**`, `fix/**` and `chore/**` and on pull requests into `epic/**` and `main` (`.github/workflows/ci.yml`; a PR from a feature branch therefore runs twice, see the CI-waits chore in `memory/pending.md`; for an express epic see «Express epic»). Uses `postgis/postgis:16-3.4` as a service for integration tests.

---

## Business decision documentation

When topics arise around monetisation, business model, premium features, pricing, gamification or commercial roadmap, Claude should:

1. Contribute actively to the discussion
2. At the end, propose documenting it in `memory/business.md`
3. If the user agrees, update the file in the same session

`memory/business.md` is private (`.gitignore`) and is the source of truth for business decisions.

---

## Documentation language

**All documentation in this project must be written in English.** This applies to:
- `system/` spec files
- `docs/` guides and references
- `memory/` files (decisions, pending, gotchas, scoring, tech-debt)
- `migrations/README.md`
- Root files: `README.md`, `CHANGELOG.md`, `CLAUDE.md`, `AGENTS.md`
- PR titles, bodies, and commit messages

Inline code comments in source files may use Spanish where the domain language is naturally Spanish (e.g. species names, UI strings in `i18n.js`), but all prose documentation must be in English.

---

## Branch close checklist

This is the expanded reference for the doc checklist summarised in the Integration section above. Same rules, more detail.

**Claude must not skip this checklist.** Triggers: "integra", "squash", "merge a epic", "prepara la PR". First action is always docs — not git. Also when the user says a branch is finished or its QA passed.

| # | Item | Applies to |
|---|---|---|
| 1 | `CHANGELOG.md` — add entry in `[Unreleased]` under the right type | Every branch |
| 2 | `memory/pending.md` — remove the active block for this branch; update completed items in the epic task list | Every branch |
| 3 | `memory/<epic-slug>-plan.md` — update phase status table (✅ / 🟡 / ⬜) if this epic has a plan file | Epics with a plan doc |
| 4 | `memory/decisions.md` — record any new architectural decision taken during implementation | If decisions were made |
| 5 | `system/project.spec.md` — update roadmap status or stack if changed | If roadmap/stack changed |
| 6 | `README.md` — update roadmap or endpoints if changed | If roadmap/stack changed |
| 7 | Commit all doc changes on the feature branch: `docs: close feat/… — update changelog and pending` | After steps 1–6 |

**Epic plan convention:** when an epic is large enough to warrant its own plan (multiple feature branches, cross-cutting decisions), create `memory/<epic-slug>-plan.md` at epic kickoff. The slug matches the epic branch name — e.g. `epic/observatory-meteo` → `memory/observatory-meteo-plan.md`. Not every epic needs one; simple single-feature epics can rely solely on `pending.md`.

---

## PR preparation

When preparing a PR, always provide title and body **inline in the chat as separate fenced code blocks** so the human can copy/paste each one directly into GitHub. Never write them as files on disk. With «Integra y sube» (Integration section) Claude opens the PR itself with that title and body (`gh pr create`, the body passed from a temporary file outside the repo) and squash-merges it into `main` once its checks are green; outside it, and always for an epic → `main` PR, Claude never merges to `main`.

**Rules — all mandatory:**

| Field | Rule |
|---|---|
| Language | **English only** — title and body |
| Title format | Conventional Commits, ≤72 chars — in its own ` ``` ` block |
| Body format | Markdown — in its own ` ``` ` block |
| Body sections | `## Summary` · `## Manual steps` · `## Testing checklist` |

**Example output format:**

**Title**
```
feat(auth): add Google OAuth2 signin flow
```

**Body**
```markdown
## Summary
- <bullet 1>
- <bullet 2>

## Manual steps
- [ ] Create the `corner-photos` bucket in Supabase (migrations are not a manual step: the deploy applies them at start-up)
- [ ] Set GOOGLE_CLIENT_ID in Render env vars

## Testing checklist
- [ ] Google signin flow in dev
- [ ] JWT issued correctly after OAuth callback
- [ ] Existing email/password login unaffected
```
