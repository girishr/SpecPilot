# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- **One `New task` button on the Tasks page** (BL-225): a yellow `New task` button at the top opens the dialog, which now picks the lane, the type and the priority with rows of buttons and opens on Backlog, Feature and P2. It replaces the `+ Add` buttons in the Backlog and Current Sprint headers.
- **A `Move` link on Backlog and Current Sprint cards** (BL-226): it opens the card's menu in place of `⋯`. The menu reads `Move to <Lane>`, `Move to top`, `Move up`, `Move down`, then `Copy "Do it" prompt` (a sentence to paste to your agent), `Open details` and `Copy ID`, with roomier rows on every lane. `<Lane>, top` is gone: move the card, then `Move to top`.
- **Drag and drop shows where the card will land** (BL-227): the lane is ringed, a line marks the exact place, and the drop lands there. A drop on a lane's header now lands first, not last. A saved move glides into place, by drag, menu, keyboard, Send back, Undo or your agent's edit (not with reduced motion). If `tasks.md` changes while you hold a card, nothing moves and the page says why.

### Removed

- **The `+ Add` buttons in the lane headers** (BL-225): use `New task` at the top of the Tasks page.

### Added

- **Linked items in a task's details** (BL-223): the `specpilot serve` details panel lists what a task is linked to, in groups (Requirements, Decisions, Milestones, Tests, Threats, Components, Tasks). Two items are linked only when the text of one names the exact ID of the other in your `.specs/` files, so `BL-21` never matches `BL-211` and nothing is guessed from wording. A task opens in the panel; any other item opens its page, scrolled to it.
- **Filter and List view on the Tasks page** (BL-222): filter tasks by ID or description, or by `P1`, `Features`, `Bugs` or `Chores`; lane headers read `3 of 12` while a filter is on. `Board` / `List` shows the same cards as lanes or as one full-width row per task, and the choice is remembered per browser. List view returns after its removal in 2.17.0, now as a layout of the same board. Keyboard moves and drags land where you see them with a filter on.
- **ID blocks, lane colours and a review badge** (BL-221): each task card shows its ID as a block in its lane's colour (`BL` over `014`), and the left menu's Tasks row shows a yellow `<n> to review` badge while Review rows wait for you.

## [2.22.0] - 2026-11-28

### Added

- **`specpilot compact --report`** (BL-204): before any agent reads your specs, see what compact touches and may save. One row per file (`tasks.md`, `prompts.md`, `context.md`, `requirements.md`): its size, estimated tokens (bytes ÷ 4), the saving (exact for what `specpilot archive` moves, likely for the agent's part), and the tokens a task avoids per read and over a task (`--calls <n>`, default 50). The last line is the agent run's one-off cost and how many reads pay it back, or `Nothing for the agent to compact.`. `/specpilot-compact` shows the report first and asks before it reads anything; `--apply --dry-run` adds the exact before and after per file.
- **Explorer shows each spec file's size, line count and estimated tokens** (BL-205): every row in the `specpilot serve` Explorer now ends with, for example, `12.4 KB · 318 lines · ~3.2k tokens`, so you can see which `.specs/` files cost your agent the most to read. Tokens are estimated as bytes ÷ 4; models count a little differently.
- **`/specpilot-compact` also shortens `requirements.md`** (BL-203): the agent rewrites the largest requirements (at most 10 per run, each at least 4 KB) to what the project does now, keeping every command, flag, number, exact message, path, security rule and cited ID, and dropping who asked, Spec Report narration and replaced behaviour. The rewrites go to `.specs/development/compact-requirements.md`; `specpilot compact --apply --dry-run` shows each one's bytes before and after and the backticked strings and IDs it drops, and your typed `apply` applies it with the context plan, all or nothing. `--apply` rewrites each item in place, keeps the original byte for byte in `project/requirements-archive.md`, and refuses a rewrite that is stale, longer, not one list item or not ending in the same `[REQ-…]` key. `specpilot compact` now also lists requirements items, largest first, with their key and size. Items without a bracketed key are never rewritten.
- **`specpilot compact` and `/specpilot-compact` shrink `context.md`** (BL-202): `context.md` keeps every decision ever made, so agents spend tokens on entries that no longer bind the work. Run `/specpilot-compact` in your AI IDE: it runs `specpilot archive` first, reads `context.md`, and writes a plan (`.specs/development/compact-plan.md`) of which entries to archive or keep and why. It never picks a Won't do task's context, a drop on purpose, a security decision or an entry that still binds. You review the plan (edit it or tell the agent), then type `apply`: `specpilot compact --apply` moves the picked entries byte for byte to `development/context-archive.md`, leaves one marker line per entry in `context.md`, checks that the markers expand back to the original, and refuses an entry whose task is still open. `specpilot compact` alone lists each entry's status (`finished`, `completed`, `open`, `unknown`, `no-id`, `no-lead`). `/specpilot-compact` needs the CLI installed. New instruction files, and `specpilot backfill` for existing ones, add a routing-table row telling agents to search the `*-archive.md` files for an ID or decision they cannot find, or for a rewritten requirement's earlier wording in `project/requirements-archive.md` (BL-206). `specpilot archive` is unchanged.

### Changed

- **`specpilot refine --update` updates the description in `project.yaml` too** (BL-201): until now only `requirements.md` got the new overview, so the `specpilot serve` Overview still showed the old description. The `description:` line is now one more change in the diff preview, quoted where YAML needs it, with every other line of `project.yaml` kept. When the file has no top-level `description:` line, or does not parse, refine says so and leaves it as it is. Plain `refine`, which only adds context to the overview, does not touch `project.yaml`.
- **The docs live at https://docs.specpilot.dev** (BL-207): the README's Full Guide link goes there, and `docs/GUIDE.md` is now a short page that links each old section to its new page, so the docs have one source. The README's comparison link, which pointed at a missing `docs/comparison.md`, now goes to the SpecPilot vs GitHub Spec Kit post.

### Fixed

- **Completed rows on Overview stay inside their card** (BL-196): in `specpilot serve`, a Completed row in Overview's Recent activity with a long ID cell, for example from a `| ID | Task | Date |` table, ran off the card's right edge. The `#` and ID part now wraps, at most two lines and 40 characters wide; normal IDs look as before.
- **Prompt log rows on Overview show the entry, not the table line** (BL-197): in `specpilot serve`, Overview's Recent activity showed a `## Prompt History` row of `prompts.md` as written, pipes and backticks included. Each row now shows its text, cells joined by ` · ` and code rendered, with its date beside it as the Commits rows show theirs; a `## Latest Entries` item shows its text with its date moved beside it.
- **`specpilot list` shows what `init` accepts** (BL-200): it printed a fixed catalog with Java and spring-boot, which `init` refuses, no Kotlin or Swift, and a `docs.md` no command writes. It now reads the languages and frameworks from the setup questions, so it cannot fall behind: under each language `generic (no framework)`, then its frameworks. `--verbose` lists the files `init` writes in `.specs/`. An unknown `--lang` is refused as `init` refuses it, with exit 1 instead of `No templates found`.
- **`specpilot backfill --no-prompts` no longer asks for your handle** (BL-199): with `team.devPrefix` missing it now uses the first contributor, as the flag says. The command read a flag name Commander never sets.
- **`specpilot refine --update` no longer empties `tasks.md`** (BL-198): after replacing the overview it rewrote every `.specs/` file from the templates, so Backlog rows, decisions, the prompt log and hand edits to `project.yaml` were lost. It now creates only the missing spec and IDE files and keeps every existing one byte for byte, `project.yaml` included, so its `ides` list is no longer rewritten (BL-168's normalising and its reset to `[vscode]` are gone; the files still follow the list). `--update`'s help now reads `Replace the overview and create missing spec and IDE files`.
- **SpecPilot's old Cursor rules file is found and fixed** (BL-194): projects set up before v2.1.0 have Cursor's rules in `.cursor/rules/project.mdc`, which SpecPilot no longer looked for, so `specpilot serve` showed Cursor's rules file as missing, and regenerating left both files with the rules loaded twice. Now `specpilot migrate --cursor-rules` renames it to `specpilot.mdc` (never over an existing one), `--remove-old` removes it when both exist, and `specpilot validate`, `specpilot backfill` and `serve`'s startup output warn. On the `serve` page's Instructions view the file gets an `old name` pill and a Rename button, or with both files Remove old file, Keep both (remembered on this machine in `~/.specpilot/cursor-rules.json`) and Compare. A `project.mdc` that is your own rule (without SpecPilot's front matter) is left alone.

## [2.21.0] - 2026-11-18

### Added

- **A banner on the `serve` page when Node.js has known security holes** (BL-190): when `specpilot serve` runs on a Node.js outside the supported range, the page shows an amber banner above everything, on Home and every project: the version, what the November 2026 Node.js security releases fixed, the versions to update to, and a link to the advisory. `×` hides it for that browser tab. A short form fits narrow windows.
- **A warning when Node.js has known security holes** (BL-189): on a Node.js outside the supported range (an unpatched 22, 24 or 26, or 25 and older), every `specpilot` command first prints a three-line warning on stderr: what the November 2026 Node.js security releases fixed, the versions to update to, and the advisory link. The command still runs, its exit code is the same and stdout is untouched; `--version` and `--help` print nothing extra.
- **Overview, each project's landing page** (BL-171): `specpilot serve` opens each project on Overview, with cards for the project (from `project.yaml`), the task lanes and their counts, Review and Current Sprint rows, the latest roadmap release, recent activity (this clone's commits, `prompts.md` entries, Completed rows), the AI IDE files (the Agent Guidance card since BL-191) and the newest spec files. Every text is the files' own, and every count opens the view that lists it. Commits are read from `.git/logs/HEAD`; no `git` command is run.
- **Resize the details panel** (BL-TB-02): with `specpilot serve`, drag the left edge of the details panel (a task or a file) to make it wider or narrower, from 320px to all but 160px of the window's content area; arrow keys, Home and End do the same on the focused edge, and a double-click goes back to 400px. The width is remembered in this browser. In a narrow window the panel stays as it was.
- **Edit a Backlog task's description in the details panel** (BL-TB-08): with `specpilot serve`, a Backlog card's details panel has an `Edit` button. It opens the description as `tasks.md` has it; Enter or Save writes it back into that one cell, by the rules New Task uses (one line, no `|`, at most 4000 characters), and Escape or Cancel leaves it. Rows in other lanes, and `--read-only`, have no Edit. If the file changed on disk meanwhile, nothing is written and the page shows the file as it is.
- **`specpilot validate` checks `architecture/api.yaml`** (BL-177): it reports a file that does not parse (with the line), an OpenAPI file missing `info.title`, `info.version` or `paths`, and a path `{name}` with no matching path parameter, as errors; a root key that is neither OpenAPI nor `x-` is a warning that `--fix` renames to `x-<key>`, the form new REST projects get since BL-176.
- **The Commands view lists Devin Desktop's workflows** (BL-175): Windsurf is now Devin Desktop, whose docs name `.devin/workflows/` as its workflows folder. `specpilot serve` and `specpilot_read_spec` list and read the `.md` files there, after the other command folders, under Yours. SpecPilot still writes `.windsurf/workflows/` and `.windsurfrules`, which Devin Desktop reads as legacy files.
- **The Skills view lists Windsurf's project skills** (BL-164): skills in `.devin/skills/` and the older `.windsurf/skills/`, the folders Windsurf's docs (now Devin Desktop) name, are listed under Yours and open, and `specpilot_read_spec` reads them. Nothing else in `.devin/` or `.windsurf/` is read.
- **`--ide` for `init` and `add-specs`** (BL-159): `specpilot init my-app --no-prompts --ide cursor` sets up Cursor instead of GitHub Copilot, and records it in `project.yaml`. Takes `claude-code`, `cursor`, `vscode`, `windsurf`, `antigravity` or `codex`, skips the IDE question, and with `init --dry-run` lists that IDE's files. An unknown name stops before anything is asked or written.

### Fixed

- **Browse… opens the folder dialog at once on macOS** (BL-187): in `specpilot serve`, the macOS folder dialog took about 2 seconds to appear, and could open behind the browser. It now comes to the front in about half a second.
- **Restarting `specpilot serve` keeps the rail's order** (BL-186): the projects it reopens now come back in the order they were first added to `~/.specpilot/projects.json`, so the project you opened last no longer jumps to the front, and its `#<n>/` links and MCP project number stay the same. Which projects reopen when there are more than 20 is still decided pinned first, then most recently opened.
- **Back and Forward move between sections** (BL-192): in `specpilot serve`, opening a section (a sidebar row, a project tile, Home, a link on Overview) now adds a browser history entry, so Back returns to the section before and Forward to the one after. Moves the page makes on its own, such as going Home when the shown project closes, add none, so Back never loops.
- **Removing an open project on Home closes it** (BL-166): its tile stayed on the rail until `specpilot serve` restarted. Now its tile goes, a page showing it goes to Home with `<name> was closed.`, and its routes and MCP number stop working, while every other project keeps its number. Opening it again gives it a new number. Since a closed number is never reused, one run can open at most 100 projects in all (20 at a time, as before).
- **`specpilot refine --update` follows the IDEs `project.yaml` lists** (BL-168): it wrote VS Code's files and reset `ides` to `[vscode]`, whatever the project used. It now writes the files for the first listed IDE and keeps the list (`ides: []` stays empty); a project with no `ides` list gets VS Code's files as before.
- **A new REST project's `api.yaml` is valid OpenAPI 3.0** (BL-176): `init` and `add-specs` wrote `project`, `version` and `lastUpdated` at the top of the file, and `databases`, `auth_strategy` and `realtime` after `paths`, which OpenAPI 3.0 does not allow, so a strict validator rejected every REST project's `api.yaml`. They are now written `x-project`, `x-version`, `x-lastUpdated`, `x-databases`, `x-auth_strategy` and `x-realtime`, OpenAPI's extension form, with the same values. GraphQL and CLI files are unchanged. Existing files are not rewritten.
- **The Instructions view says why a file is absent** (BL-161): every absent instruction file read `not in this repo`, so a Cursor project's `CLAUDE.md` and Copilot file looked missing. Now a file for an IDE the project does not use reads `not needed` and names the IDEs it uses; a file for an IDE it uses but lacks reads `missing` and names that IDE. The IDEs come from `project.yaml`'s `ides` list, or without one from the instruction files present.
- **Connect Your AI IDE gives each IDE its own config** (BL-157): the card on Home and the Setup view gave one line in Claude Code's format and named only `.mcp.json`, which VS Code (`servers`), Codex (TOML) and the others do not take as pasted. Both now have a button per IDE, Claude Code, Cursor, VS Code, Windsurf, Codex and Antigravity, chosen from the project's instruction file until you pick one, and show that IDE's file, config and note; Copy copies what is shown. The terminal labels its line `Claude Code (.mcp.json):` and points other IDEs at the page.
- **The Skills view lists every IDE's project skills folder** (BL-156): it read only `.claude/skills/`, so a Cursor project's `.cursor/skills/` skills were missing. It now also lists `.agents/skills/` (Cursor, Codex, Copilot), `.cursor/skills/`, `.github/skills/` (Copilot) and `.agent/skills/` (Antigravity), under Yours. Every file in a skill's folder is shown, scripts included; the rest of those IDE folders stays out.
- **The left menu no longer labels Commands and Skills as `.claude/`** (BL-155): those two rows showed `.claude/commands/` and `.claude/skills/` in every project, whatever its IDE. They now show their names only.
- **`specpilot backfill` no longer adds Copilot files to other IDEs' projects** (BL-154): it created `.github/copilot-instructions.md` whenever it was missing, then treated that file as a sign of Copilot and wrote `.github/prompts/`. It now updates that file only when it exists. A project with no instruction file at all gets a warning and nothing created. If an earlier backfill added these to a project that does not use Copilot, remove both `.github/copilot-instructions.md` and `.github/prompts/specpilot-*` by hand, or the prompts come back on the next backfill.
- **The Commands and Instructions views list every IDE's files** (BL-152): `specpilot serve` showed only Claude Code's and Copilot's, so a Cursor project's 8 `specpilot-*` commands showed as 0. The views now list `.cursor/commands/`, `.windsurf/workflows/`, `.agent/workflows/` and `.codex/prompts/`, and the instruction files `.cursor/rules/specpilot.mdc`, `.windsurfrules`, `.antigravity/rules.md` and `CODEX_INSTRUCTIONS.md` (Instructions now counts 7). Each is added by exact name; the rest of those IDE folders, such as `.cursor/mcp.json`, stays out.

### Changed

- **Overview redesigned** (BL-191): a top band with the project, Open Tasks, an IDE button that follows your project's IDE, the lane counts and the Type and Priority chips; then two columns that stack on their own (Review, Current Sprint, Recent activity; Roadmap, Security, Agent Guidance) and the newest spec files. Review always shows, `All <n> in Tasks` is always there, and a roadmap with no release is flagged with the fix and a prompt to copy. The left menu's Automation group is now Agent Guidance.
- **Projects open on Overview, not Tasks** (BL-171): starting `serve`, clicking a project tile, opening, cloning or setting up a project, and an unknown route now land on Overview. Tasks keeps its row, and `1` still opens it.
- **Settings in the left rail** (BL-UI-02): the light/dark toggle and Quit SpecPilot move into a Settings menu, the cog at the foot of the rail, in place of their two tiles.
- `specpilot serve` prints each open project's `.specs/` folder at startup, `Specs: <folder>/.specs`, beside the `No .specs/ in <folder>` line a folder without one already gets (BL-CL-02).
- The `specpilot-archive` command's branch warning says what archiving on a branch means, as the page's Archive dialog does (BL-128): the archive is written to that branch's `planning/tasks.md`, so it is committed with the branch's work, and merging can conflict with `tasks.md` changes on the default branch. Run `specpilot backfill` to refresh an unedited copy.
- The README, `docs/GUIDE.md` and the `--ide` help call Windsurf `Windsurf (Devin Desktop)` (BL-175). The value is still `windsurf`.
- `.windsurf/skills/` is no longer refused by `specpilot serve` and `specpilot_read_spec` (BL-164): it was left out while Windsurf's docs named no skills folder.
- **Breaking: Node.js `^22.23.5 || ^24.22.3 || >=26.13.1` is required** (BL-170): `engines` allowed `>=16.0.0`, which took in Node.js versions that no longer get security fixes (16 to 21, 23, 25) and 22, 24 and 26 releases from before the November 2026 security releases. Upgrade Node.js to a patched 22, 24 or 26 before you update SpecPilot. npm warns on install outside the range and does not block it; since this release SpecPilot itself warns too, on every command (BL-189) and on the `serve` page (BL-190). README states the requirement.
- **The Completed archive limit is 25 lines, and an archive keeps the newest 10 rows** (BL-123): it was 40 lines and 20 rows, and is now the same limit as the init.specpilot.dev connector's. 10, not 20, so a section is not back at the limit after one more completion. A `## Completed` section of 26 to 40 lines that passed before now gets the `specpilot validate` warning; run `specpilot archive`. Run `specpilot backfill` to update the `specpilot-archive` command in existing projects. The page's Archive dialog shows the new numbers.
- **Command files no longer name Claude Code in other IDEs' folders** (BL-160): the `specpilot-archive` and `specpilot-backfill` commands, the same for every IDE, explained a script detail with "Claude Code replaces…"; they now say "some AI IDEs". `specpilot_read_spec`'s description no longer gives `CLAUDE.md` as its example. `specpilot backfill` and Regenerate All update earlier generated copies as before.
- **Setup records your IDE, and later commands follow it** (BL-158): `init`, `add-specs`, the page's guided setup and `specpilot_setup_project` write `ides: [<your choice>]` to `.specs/project/project.yaml`. `specpilot backfill`, Regenerate All and `specpilot_regenerate_commands` then write commands for those IDEs, instead of every IDE whose instruction file happens to exist (a Codex project no longer gets Copilot's prompts too), and the page's Open in Cursor and Connect Your AI IDE card follow it. Projects without the line work as before. `specpilot validate` warns about an unknown value.
- **Home says what the page is for** (BL-165): its heading is now "The command center for your spec-driven projects.", the line under it names what the page lays out (tasks, architecture, test plan, security model, and your AI IDE's instructions, commands and skills), and a first benefit row, "Tests and security, not just tasks", points at the test plan, threat model and security decisions. The `package.json` description and `specpilot --help` no longer describe SpecPilot as only initializing projects. In a window 1100px wide or more Home is laid out in two columns under the logo, heading and line: the three buttons and Recent projects on the left, the benefit rows and Connect Your AI IDE on the right, the server line under both. A narrower window keeps one column, with Recent projects now above the benefit rows. The browser tab now reads "SpecPilot", or the project's name and "SpecPilot", where it read "SpecPilot Local".
- `specpilot_read_spec` on the local MCP endpoint reads the same added files, as it reads what the page shows (BL-152).
- `specpilot_read_spec` also reads the four added skills folders (BL-156).

### Removed

- Regenerate All's `Not listed on this page` result line: every folder it writes is now listed (BL-152).

## [2.20.0] - 2026-11-01

### Added

- **A Design & UI step in the setup questions** (BL-129): `specpilot_setup_questions` asks, after Security & NFR, whether the project has design assets (`Yes` or `No`), then the Figma link, design system and design notes when it has, and the UI style either way; a project without a graphical UI skips them. `specpilot_setup_project` takes the five answers and writes a `## Design & UI` section into `architecture/architecture.md`, the same lines init.specpilot.dev writes. Without the answers every file is as before.

### Changed

- **A clone from the `specpilot serve` page no longer downloads Git LFS files** (BL-146): they stay as pointer files; run `git lfs pull` in the folder to fetch them. git-lfs does not keep to the transports SpecPilot allows git.
- **A new task can no longer contain `Approved <date>` or `Sent back <date>`** (BL-146): only Approve and Send back write those markers, on the page and through `specpilot_new_task`.
- **A `specpilot serve` page shown inside another tool's frame no longer displays** (BL-142, BL-143): for example an editor's built-in browser; open the page in a browser tab. Not checked in any editor.

- **SpecPilot's commands no longer write through any symbolic link in the project, also one that points inside it** (BL-130): a `CLAUDE.md` linked to `AGENTS.md` is reported `Skipped` by `backfill`, and a `.specs` folder linked to a shared folder is refused by every command that writes. Replace the link with the file to have it updated.

### Fixed

- **Stopping `specpilot serve` with a page open no longer hangs** (BL-146): Ctrl+C, `kill`, Quit or `serve --stop` could wait forever when the page's live-update stream reconnected at that moment; the server now drops every connection when it stops. This needs Node 18.2 or later; on older Node the hang can still happen.
- **Programs SpecPilot starts no longer inherit `SPECPILOT_MCP_TOKEN`** (BL-146, security audit run-1): `git`, the folder dialog and the browser opened by `serve --open` get the environment without any `SPECPILOT_*` variable. Setup over MCP also refuses when the folder it was asked for changed before the write.
- **Another page can no longer cut the `specpilot serve` page off its live updates or read its data** (BL-144, security audit run-1): a page on another site or port could hold all 8 event streams, so the real page stopped updating; it is now refused before it takes one, as are its reads of the page's data. The page also reconnects by itself when its stream is refused, instead of staying stale until a reload.
- **No other page can frame the `specpilot serve` page or clear its saved settings** (BL-143, security audit run-1): another site could show the page in a frame and trick a click on Regenerate All, Approve or Remove; every response now refuses framing. A frame from another page also cleared the theme and dismissed notes since BL-142; it no longer does.
- **A service worker or cached script left on the `specpilot serve` port by another program can no longer take the page's token** (BL-142, security audit run-1): the page now gets its token only on a real page load, a leftover worker is removed (with this origin's saved theme and dismissed notes), and the page's scripts and stylesheet load with a per-start version and an integrity check. Checked in Chromium; Firefox and Safari are not yet checked.
- **A crafted line in a spec file can no longer freeze the `specpilot serve` page** (BL-138, security audit run-1): several patterns in the page's Markdown renderer slowed down badly on long crafted input (unclosed links, a long table separator, a heading or list item with a U+2028 line separator), so one `tasks.md` row could hang the tab whenever the project was shown. Every pattern now runs in linear time and renders as before, except that a link target containing `[` is no longer a link and a lone `|` followed by spaces no longer starts a table.
- **A crafted `project.yaml` can no longer make SpecPilot do a lot of work to read it** (BL-137, security audit run-1): YAML merge keys (`<<`) let a small file expand to a very large one on every page load, MCP list call and startup of `specpilot serve`, and in `validate`. Repository YAML is now read without merge keys and only up to 256 KB; `validate` reports a larger `project.yaml` as not parsed. A `project.yaml` that relied on `<<: *anchor` to supply its fields, or on a `!!set`, `!!omap`, `!!pairs`, `!!binary` or `!!timestamp` tag, now reads without them or fails to parse.
- **`add-specs` and guided setup no longer follow links while analysing a project, and the analysis is bounded** (BL-136, security audit run-1): the code analysis followed linked folders, so file names from outside the project could land in `architecture.md`, and two links to the project folder or a file linked to `/dev/zero` could make it run until memory ran out, stopping `specpilot serve`. It now skips every link (also one inside the project), looks at most 2000 entries and 20 folders deep, reads at most 1 MB per file and 8 MB in all, and reads `package.json` and the other manifests only when each is a regular file of at most 64 KB.
- **Task moves, new tasks, review actions, field edits and the Completed archive no longer write through a linked folder** (BL-135, security audit run-1): in `specpilot serve` and the MCP task tools, a `.specs` or `.specs/planning` that was a symbolic link sent the write to the folder it points to. Each write now checks every folder on the way and refuses with `<folder> is a symbolic link, so nothing was written.`; a `tasks.md` that is not a regular file is refused before it is read.
- **`validate` and `specpilot_validate_specs` no longer read a spec file through a symbolic link** (BL-134, security audit run-1): a `project.yaml` linked to a file outside the project returned lines of that file in the YAML error, to the terminal or to the AI agent, and a link to `/dev/zero` stopped `specpilot serve`. Every spec file is now read through the same guard the page uses; a linked file, a file under a linked folder or anything but a regular file is reported as not read. YAML errors now give the reason, line and column without quoting the file. A `.specs` folder that is itself a symbolic link (a shared-specs setup) is no longer followed: `validate` reports each required file as not read; replace the link with the folder.
- **Text from a repository can no longer send escape sequences to your terminal** (BL-133, security audit run-1): headings, table cells, file names, YAML errors and the `package.json` name that `validate`, `archive`, `refine`, `add-specs` and `migrate` print used to reach the terminal as written, so a cloned repository could hide or fake output, set the window title, or emit link and clipboard sequences. Control characters other than tab and line feed are now removed from that text before it is printed; SpecPilot's own colours are unchanged. A few `add-specs` and `refine` progress lines now print in the standard info colour.
- **On Windows, `serve --open` and `archive` no longer start a program found in the project folder** (BL-132, security audit run-1): `serve --open` started `cmd` by its bare name and `archive` ran `git` to read the branch, so a cloned repository's `cmd.exe` or `git.bat` could run. `serve --open` now starts `cmd.exe` from the Windows folder, and `archive` reads the branch from `.git/HEAD` without starting `git`. On a detached HEAD, `archive`'s warning now shows the commit id instead of `HEAD`.
- **A project name with line breaks no longer adds lines to the Claude Code skill or breaks the generated YAML** (BL-131, security audit run-1): `add-specs` takes the name from `package.json`, so a cloned repository could put extra instructions into `SKILL.md`. The skill's `Project:` and `Language:` lines now turn each run of control characters into one space, and the front matter, `project.yaml` and `api.yaml` quote or escape such a name so it reads back as written. A name without control characters is written as before.
- **`archive`, `refine`, `validate --fix`, `backfill` and the `.gitattributes` merge no longer write through a linked file or folder** (BL-130, security audit run-1): a cloned repository's `.specs/planning/tasks-archive.md` linked to `~/.zshrc` used to get the moved Completed lines appended to it. Every write inside the project now looks at each folder on the way and at the file with `lstat`, refuses a link with `<path> is a symbolic link, so nothing was written.`, and replaces a file through a temp file and `rename`, as `specpilot serve` already did. `archive` reports the file as not archived, `backfill` as skipped, `refine` stops with exit 1 before writing.
- **`init`, `add-specs` and `refine --update` no longer write through a linked folder** (BL-077, security audit run-1): when a folder on the way to a file they would write, such as a cloned repository's `.claude` linked to `~/.claude`, is a symbolic link or not a folder, they write nothing and stop with `<folder> is a symbolic link, so nothing was written.`, as guided setup already did.

## [2.19.0] - 2026-10-25

### Added

- **A warning before a move or Archive while work is in progress** (BL-127): on a branch other than `main` or `master`, or within two minutes of a `.specs/` change the page did not make, a move from the Tasks board opens a blocking dialog that says what could happen, with `Cancel` (the default) and `Move anyway`; Archive adds an activity check to its own dialog. Approve and Send back never ask, and with neither signal a move is one action with Undo, as before.
- **Type and Priority on tasks** (BL-125): Backlog, Current Sprint and Review in `.specs/planning/tasks.md` may be `| ID | Type | Priority | Description |` tables, Type `feat`, `bug` or `chore` and Priority `P1`, `P2` or `P3`, either empty; `| ID | Description |` stays valid, and the header names tell the two apart. The Tasks board shows Priority and Type on each card's bottom line, before the `Approved` chip, with P1 in the warning colour. The task details set them with two radio groups that write at once (`POST /api/tasks/fields`, the move route's checks; one of the set or nothing, never typed text), and New Task offers the same two for a typed lane. The local MCP's `specpilot_new_task` takes `type` and `priority`, and the new `specpilot_set_task` sets or clears them. A row moved from a table without the columns into one with them gets two empty cells; the other way, two empty cells are dropped and a row with a value is refused. A warning on the Tasks view and in `specpilot validate` says when the three lanes' shapes differ, and `validate` names a Type or Priority outside the set. A project whose three tables are all `| ID | Description |` gets a Note on the Tasks view (not a warning: nothing is wrong) saying why its cards have no Type or Priority, with `Copy prompt` for your AI IDE to add the columns. Nothing rewrites an existing file.
- **A warning when a table in `planning/tasks.md` has the wrong number of columns** (BL-120): a `## Completed` headed `| ID | Task |`, two columns where the lane reads three, put every row under `Rows that could not be parsed` with no word why, and a wider table ran its extra cells into each description. The Tasks view now says which lane cannot read its table, how many columns it has against the board's, and how to fix it, with `Open tasks.md in VS Code` and `Copy prompt` for your AI IDE; `specpilot validate` warns the same, with no `--fix`. `GET /api/specs` and `specpilot_list_tasks` carry `tasks.headings.columnsFound`.
- **Instruction files and the local MCP name the tasks.md table shapes** (BL-122): the Tasks mandate in generated `CLAUDE.md`, Copilot, Cursor, Windsurf and Antigravity files now says `| ID | Description |` under Backlog, Current Sprint and Review and `| # | ID | Description |` under Completed, one row per task, where it only said to keep the table format; an agent had written Completed with two columns. `specpilot_list_tasks` describes the columns of every section, and the MCP instructions ask an agent that edits tasks.md by hand to keep them. `specpilot backfill` adds the line to a file without one; an older line stays as it is (BL-119).

### Changed

- **Archive's branch check says what could happen** (BL-127): off the default branch the gate adds that the archive is committed with the branch's work and that merging it can conflict with `tasks.md` changes on the default branch. The `specpilot-archive` command's text is unchanged (BL-128).
- **The wrong-columns warning knows the two shapes** (BL-125): for Backlog, Current Sprint and Review it compares the header's column names, not only their count, so a four-column `ID, Status, Priority, Description` table is reported; its title names what the table has and both shapes the board reads, and its `Copy prompt` asks for the typed table, an existing priority as P1 to P3 and any status worth keeping at the start of the description. Completed and Won't do are checked as before.
- **The tasks.md template, the Tasks mandate and the agent instructions** (BL-125): `init` and `validate --fix` write the typed header for the three lanes; the Tasks line in generated `CLAUDE.md`, Copilot, Cursor, Windsurf and Antigravity files and the onboarding prompt name both shapes and the values. `specpilot backfill` leaves an existing Tasks line as it is (BL-119).

## [2.18.0] - 2026-10-21

### Fixed

- **The onboarding prompt described `planning/tasks.md` wrongly** (BL-117): its File Structure line told the AI `## Backlog/In Progress/Completed with TASK-XXX IDs`, so an AI populating a fresh project wrote plain lines under a heading the Tasks board does not read. Both prompts, greenfield and brownfield, now say to keep `## Backlog`, `## Current Sprint` and `## Completed` exactly, to hold each as a markdown table (`| ID | Description |`; `| # | ID | Description |` under Completed) with one row per task, and to use the `BL`, `CS` and `CD-<handle>` IDs; the brownfield prompt asks for next steps as Backlog rows. `init`, `add-specs` and the Setup view write the corrected `development/onboarding.md`; copy it again for a project set up before.

### Added

- **A Review lane on the Tasks board, for the person's check before work counts as done** (BL-113): `planning/tasks.md` gains `## Review`, a table like Backlog. An agent moves finished work from Current Sprint to Review, never straight to Completed; the lane's header says `Review HITL` (human-in-the-loop). A Review card's details panel has `Approve` and `Send back` at its foot: `Approve` appends `Approved <date>` to the row and shows an `Approved` chip, with `Undo`; the toast and the panel then say the next step, telling your agent to wrap it up, with a `Copy prompt` for that line; `Send back` opens a note box (`What needs fixing? (optional)`, 200 characters, `Cmd/Ctrl+Enter` sends, `Escape` cancels), appends `Sent back <date>: <note>` (or `Sent back <date>.`) and moves the row to the top of Current Sprint so the agent picks it up next, with `Undo`; a drag or `Alt+←` out of Review is a Send back without a note, so a row never leaves Review without a marker and an approved row that comes back is not approved any more; the panel lists a row's earlier `Sent back` notes under `History`. The card's menu offers both too. Dragging a card onto Completed, or `Alt+→` from Review, answers with a toast saying the agent writes the Completed entry once the card is approved, instead of refusing in silence. Only a Review row marked `Approved` gets its Completed entry, which the agent still writes by hand with the number, CD ID and commit; the page never writes it. `init` writes the new section; a project from before gets the board's warning and `specpilot validate`'s, with the prompt to add it. Not shown with `--read-only` (History still is).
- **The `## Won't do` section is shown** (BL-113): a read-only lane after Completed, folded to a narrow strip by default (its title opens it), with the row's Reason in the details panel; the lane appears only when the file has the section, and nothing warns when it does not.
- **`POST /api/tasks/review`** (BL-113): the route behind Approve and Send back and their undos, with the task routes' checks (`If-Match`, token, Origin, JSON) under the same write lock; it changes one row's description cell and nothing else. `GET /api/specs` and `specpilot_list_tasks` carry `tasks.review` (each row with `approved` and `history`) and `tasks.wontDo`.
- **A close button on every toast, and every toast stays 8 seconds** (BL-UI-03): the `×` hides a toast early; a toast without an action used to go after 2.6 seconds, too fast to read, and now every toast stays 8 seconds unless dismissed.

- **`specpilot validate` checks the section headings of `planning/tasks.md`** (BL-111): it warns when `## Backlog`, `## Current Sprint` or `## Completed` is missing, naming the `## ` headings the file has instead, since the Tasks board and the task writer read those three headings and a renamed one silently empties a lane. `specpilot validate --fix` renames a heading when the match is unambiguous (the same name in another case or at another level, `## backlog`, `### Backlog`); anything else stays a warning for you to resolve.

- **Warnings and notes about `planning/tasks.md`'s section headings on the Tasks view** (BL-112): when the file lacks `## Backlog`, `## Current Sprint` or `## Completed`, a warning above the lanes says which lane is empty and why (`The file has "### backlog" instead`), how to fix it by editing the file, best done by your AI IDE so related references follow, with `Open tasks.md in VS Code` and `Copy prompt` buttons; it can be hidden for the session, leaving a one-line strip with `Show`. When the file has a `## ` heading the board does not know, a note says that its rows are not shown here and how many there are; it can be hidden for the project until the headings change. `GET /api/specs` and `specpilot_list_tasks` carry the same report as `tasks.headings`.
- **A warning when a section of `planning/tasks.md` holds tasks as lines, not a table** (BL-116): the board reads only markdown table rows, so a `## Backlog` written as `[BL-001] text` lines, or the numbered Completed list the `init` template still writes, showed an empty lane with no word why. The Tasks view now says the lane shows none of the section's lines, how to turn them into a table with the lane's columns (best done by your AI IDE), with `Open tasks.md in VS Code` and `Copy prompt`; `specpilot validate` warns with the same facts. `tasks.headings.untabled` carries the counts on `GET /api/specs` and `specpilot_list_tasks`.

### Changed

- **Task moves know the Review lane** (BL-113): the move table is `{backlog: ['currentSprint'], currentSprint: ['backlog', 'review'], review: ['currentSprint']}`, so `Alt+→`, a drag or `Move to Review` takes a Current Sprint row to Review and the reverse brings it back (a plain move, no note); `POST /api/tasks/move` and `specpilot_move_task` accept `review`, and a move to `completed` is refused with the rule: write the Completed row by hand once the Review row is marked Approved. The generated Process Mandates Tasks line (every instruction file) and the MCP server's `instructions` state the same rule; the onboarding prompt names the four headings. `specpilot backfill` does not replace an existing Tasks line (BL-119).
- **Every view fills the window** (BL-113): the Tasks board and the list views were capped at 880px and a spec file at 1060px; with five lanes the board needed the room, and now no view has a cap: the board, the lists, a spec file and the Setup view take the whole content column at any width. Home keeps its centred welcome column.
- **`specpilot validate` also warns when `## Review` is missing** (BL-113), and the `planning/tasks.md` it creates with `--fix` carries that heading with its table too. `## Won't do` is read when present and never warned on.
- **A new project's `planning/tasks.md` is written as tables** (BL-118): `init`, `add-specs` and the Setup view write `| ID | Description |` tables under `## Backlog` and `## Current Sprint` and a `| # | ID | Description |` table under `## Completed`, with the first entry `| 1 | [CD-<handle>-001] | Initialise .specs directory (<date>) |` as a row, in place of `[TODO]` placeholders and a numbered list. The Tasks board shows the entry from the first start, New Task and moves work without a hand-written table header, and the warning BL-116 raised on the old list is gone. Projects created before keep working; `specpilot archive` still handles a list-shaped Completed. Since BL-113 `## Review` is written too, between Current Sprint and Completed.

- **`specpilot validate --fix` runs its fixes whenever it has one** (BL-111), not only when validation failed: a run with warnings only and a fixable heading now applies the rename, re-validates and shows the result. The `planning/tasks.md` it creates when the file is missing now has the `## Backlog`, `## Current Sprint` and `## Completed` headings.

## [2.17.0] - 2026-10-19

### Added

- **A context menu on every card of the Tasks board** (BL-TB-11): right-click a card, click the `⋯` button at its top right (shown when the card is hovered or focused; always shown on narrow windows and touch screens), or press `Shift+F10` on a focused card. The menu offers `Move to <lane>` for each lane the card may go to (the lane's end, or `<lane>, top` for its first place), `Move up` and `Move down`, `Open details` and `Copy ID`, with the `Alt`+arrow hints where a key does the same move. A move from the menu is the same one-line move as a drag or an `Alt`+arrow, with the same toast and `Undo`. Completed cards, and every card with `--read-only`, offer `Open details` and `Copy ID` only. Arrow keys walk the menu, `Escape` closes it and returns focus to the card.
- **`GET /api/specs` carries `tasks.moves`** (BL-TB-11): the table of allowed lane moves, `{backlog: ['currentSprint'], currentSprint: ['backlog']}`, which the server now enforces for `POST /api/tasks/move` (the same moves as before: Backlog and Current Sprint either way, reordering within each, never Completed) and the page builds its card menu, drop targets and `Alt`+arrow keys from, so a new lane is a table entry, not page code. `specpilot_list_tasks` on the MCP endpoint returns it too.
- **`Archive` in the Completed lane header of the Tasks board** (BL-TB-06): the Completed lane's header has an `Archive` button that opens an `Archive oldest Completed rows` dialog. The dialog says what the action does and lists the checks that apply, each with its state: the branch (as `specpilot archive` warns, archive on the default branch after merging) and `## Completed`'s 40-line limit (what `specpilot validate` warns about), with how many rows would move. A check that warns has a box to tick; `Archive` is enabled once every box is ticked. One click then does what `specpilot archive` does for that section: the oldest rows move, byte for byte, into a timestamped block at the end of `planning/tasks-archive.md`, the newest 20 stay, and the lane shows what is left. Within the limit you can still archive, knowingly: tick the limit check. `prompts.md` is not touched. Not shown with `--read-only`.
- **`POST /api/tasks/archive`** (BL-TB-06): the route behind that dialog, with the task routes' checks (`If-Match`, token, Origin, JSON `{}` or `{force: true}` to archive a section within its limit), under the same write lock; `GET /api/specs` carries `tasks.archive`, the section's line count and the rows an archive would move now, and `specpilot_list_tasks` returns it too. The `specpilot serve` startup hint now names `.specs/planning/tasks-archive.md` among the files the page writes.
- **`+ Add` in the Backlog and Current Sprint lane headers of the Tasks board** (BL-TB-05): each of the two lanes a row can be added to has an `Add` button at the right of its header, always in view while the rows scroll; it opens the New Task form for that lane, titled `New Task · Backlog` or `New Task · Current Sprint`, which now shows the ID the row will get (`Next ID BL-116`) and has a multi-line description field (`Enter` adds the task; a row cannot hold a line break). Completed has none, since new rows go only to Backlog and Current Sprint. Not shown with `--read-only`.
- **`GET /api/specs` carries `tasks.nextIds`** (BL-TB-05): `{backlog, currentSprint}`, the IDs a new task would get right now, by the same rule as `POST /api/tasks/new`, or `null` when `tasks-archive.md` cannot be read. `specpilot_list_tasks` on the MCP endpoint returns it too.

### Changed

- **`specpilot serve` in a folder without `.specs/` no longer exits 1** (BL-080): it starts with the remembered projects (below), or with no project open when there are none, and the page shows Home in that case, where you open, clone or start a project; the current directory is not served (`specpilot serve .` names it). `--read-only` still exits 1 there.
- **`~/.specpilot/projects.json` is created on the first `specpilot serve` of any project** (BL-080): every served project is recorded at startup, so Recent projects lists it next time. Until now the file was created only when a folder was first opened from the page, and command-line folders were recorded only once it existed. The startup line reads `Projects are remembered in ~/.specpilot/projects.json.`
- **`specpilot serve` reopens the remembered projects at startup** (BL-114): after the folders you name (or the current directory), every remembered project that has `.specs/` is served too, pinned and most recently opened first, up to 20 in all, so a restart shows the same rail; the terminal lists them and says `Reopened <k> remembered projects from ~/.specpilot/projects.json.` A remembered folder without `.specs/` stays on Home's list to click, a missing one is skipped, an unreadable one is named (`Not reopened: …`), and reopening never changes the file or runs setup's clean-up in that folder. `--read-only` reopens nothing.
- **`GET /api/specs` carries `specpilotVersion` at the top level** (BL-080), no longer under `project`. With no project served it answers `{project: null, projects: [], files: {}, specpilotVersion, mcp}`, and `GET /api/events` without `project` is then a server-level stream (`mcp`, `setup` and `clone` events, never `change`) that counts toward the cap of 8.
- **The Tasks board's lanes run Backlog, Current Sprint, Completed** (BL-TB-04), left to right (top to bottom on narrow windows), so a row moves rightward as it progresses; `Alt+Right` from Backlog and `Alt+Left` from Current Sprint now go the way the screen shows. Until now Current Sprint came first.
- **The Tasks board fits the window** (BL-TB-03): on windows wider than 900px no lane runs past the bottom of the window: a lane with more rows than fit scrolls on its own, header in place, as a Trello list does; the page itself no longer scrolls. The `Rows that could not be parsed` group and the tasks.md intro moved above the lanes, the intro folded under `planning/tasks.md`. Narrow windows stack the lanes and scroll the page as before.

### Removed

- **The List mode of the Tasks view in `specpilot serve`, and the List/Board switch** (BL-TB-01): Tasks is the board alone now, its three lanes side by side (one column on narrow windows), with every Backlog row shown. Links that end in `/board` still open Tasks.
- **The `Show All` button of the Tasks board's Completed lane** (BL-TB-07): Completed shows every row now, newest first; on windows wider than 900px a long Completed lane scrolls inside its own box like the other lanes (BL-TB-03). Until now the lane showed eight rows and a `Show All <n>` button.
- **The `New Task` button in the Tasks toolbar, and the `Section` picker in its form** (BL-TB-05): the `Add` button in a lane's header is the way to a new task now, and the lane it sits in is the section. The row written and the server's checks are unchanged.

## [2.16.0] - 2026-10-14

### Fixed

- **The `specpilot-validate` slash command no longer reports `architecture/api.yaml` as missing** (BL-108): like `specpilot validate` since 2.15.0, it treats the file as optional, so a project set up with API paradigm None passes. `specpilot backfill` and Regenerate All update an unedited copy of the command.
- **`specpilot init --dry-run` lists the files `init` really writes** (BL-083): the list now comes from the generator, so it includes the eight `.github/prompts/specpilot-*.prompt.md` commands and `.gitattributes`, marks `architecture/api.yaml` as not written for API paradigm None, and says the files outside `.specs/` are VS Code's (the IDE you choose decides them).
- **`specpilot add-specs --no-analysis` skips the codebase analysis** (BL-074): the flag had no effect, so the analysis always ran.

### Removed

- **`specpilot add-specs --deep-analysis`** (BL-074): it never changed what `add-specs` did; there is no deeper analysis behind it. Passing it now fails with `error: unknown option '--deep-analysis'`, so drop it from scripts: the output is the same without it.

## [2.15.0] - 2026-10-13

### Added

- **Two setup tools on the local MCP endpoint of `specpilot serve`** (BL-104): `specpilot_setup_questions` and `specpilot_setup_project` let your AI IDE set up a folder the Setup view points at: it reads what SpecPilot detects, answers what it can from the code, asks you the rest, then writes `.specs/` and the instruction files (and creates a new project's folder) and runs `specpilot validate`. They only work on a folder you named, opened or cloned that has no `.specs/`, or on the new project's folder you entered on the page. The server sends the IDE the order to follow.

### Changed

- **A folder without `.specs/` is set up by your AI IDE** (BL-103): in `specpilot serve`, opening or cloning such a folder, or Start a New Project, shows the Setup view: connect your AI IDE to the local MCP endpoint (with a Connected status that names the IDE), paste one line into it, and follow the Progress rows (Read the code, Answer the questions, Write the files, Validate), which follow your IDE's calls (BL-104). For a new project you enter the name and parent folder, which the page checks with the server when you leave a field; the folder is created only by your IDE, and only there. When `.specs/` appears the page opens the project.
- **`specpilot serve` serves the local MCP endpoint by default** (BL-105): no flag needed, and the terminal prints the config line for your AI IDE on every start; `--no-mcp` leaves it out. `--mcp` is still accepted. A `SPECPILOT_MCP_TOKEN` that is too short now stops `specpilot serve` (unless `--no-mcp`), as it did with `--mcp`.
- **The local MCP endpoint takes requests up to 64 KB and offers nine tools** (BL-104), four with `--read-only` as before.

### Removed

- **The New Project chat and the guided-setup chat in `specpilot serve`** (BL-103), with their routes (`/api/setup`, `/api/projects/new`, `/api/preview`) and the page's copy of the chat rules (`/assets/chat-core.js`): the Setup view above replaces them. `specpilot init` and `specpilot add-specs` are unchanged.

### Fixed

- **`specpilot validate` no longer fails a project set up with API paradigm None** (BL-107): `architecture/api.yaml`, which such a project never gets, is now optional, so a fresh project validates without errors. The `specpilot-validate` slash command still lists it as required (BL-108).

## [2.14.0] - 2026-10-11

### Added

- **Regenerate All and `specpilot backfill` refresh the Claude Code skill** (BL-PM-012): `.claude/skills/specpilot-project/SKILL.md` is re-rendered from the project's `project.yaml` (name, language, framework, platforms, package manager, test framework, repository URL, license) when it is still SpecPilot's own; a skill you edited is kept and reported, as your commands are. Its `Framework:` line, which earlier versions left as `{{framework}}`, is filled.
- **Guided setup detects more** (BL-095): on existing code, `specpilot serve`'s guided setup and `specpilot add-specs` also find the package manager (from the lock file), the test framework, the repository URL (from `.git/config`; never one carrying a password or token) and the license, show them as detected and write them to `project.yaml` and `quality/tests.md`. The test framework of a Swift project is not detected yet.
- **Browse for the parent folder too** (BL-097): in `specpilot serve`, the Clone a Repository sheet's Parent folder and the New Project chat's parent-folder question have the same `Browse…` button as Open a Project.
- **Stop `specpilot serve` from the terminal or the page** (BL-098): `specpilot serve --stop` stops the server running on this machine (`--port` for one not on 4321), and the page's rail has a Quit button that does the same after asking. Both stop it the way Ctrl+C does, a running clone included. A `--read-only` server is stopped with Ctrl+C.
- **`specpilot backfill` adds the MCP Tasks line** (BL-088): existing `CLAUDE.md`, `.github/copilot-instructions.md`, Cursor's `.mdc`, `.windsurfrules` and `.antigravity/rules.md` get the Tasks process mandate that new files have had since 2.13.0, added to their Process Mandates section; nothing else in them changes.
- **Browse for a folder in `specpilot serve`** (BL-PM-011): a `Browse…` button beside the Open a Project sheet's folder path opens your system's folder dialog on this machine (macOS, Linux with `zenity` or `kdialog`, Windows) and fills in the folder you pick; `Open` still opens it. Nothing is read or opened until you click `Open`.

### Changed

- **`specpilot backfill` reports the Claude Code skill as updated, added or kept** (BL-PM-012), with the reason when kept, instead of checking it for stale sections.

### Removed

- **`specpilot backfill`'s stale check of `SKILL.md`** (BL-PM-012): replaced by the refresh above.

### Fixed

- **`specpilot archive` dates a prompts.md entry by its leading date** (BL-092): an entry that mentions another date (an MCP revision, a deadline) no longer makes the log look out of order, which had made archive refuse the whole file. The `specpilot-archive` command does the same.
- **The `specpilot-archive` and `specpilot-backfill` commands work when given an argument in Claude Code** (BL-093): their scripts no longer contain `$0` or `$1`, which Claude Code replaces with the command's arguments. Run `specpilot backfill` or Regenerate All to refresh existing copies.
- **No test code in the npm package** (BL-096): the compiled test fixture `dist/__tests__/` no longer ships.

## [2.13.0] - 2026-10-10

### Added

- **Local MCP endpoint in `specpilot serve`** (BL-PM-007): `specpilot serve --mcp` also answers MCP at `http://127.0.0.1:<port>/mcp`, so Claude Code, Cursor and other AI IDEs on this machine can list projects and tasks, read spec files, add and move tasks, run `specpilot validate`'s checks and regenerate command files. The tools run the page's own code behind the page's checks (loopback, Host, the token, JSON only, the read and write allowlists, one write lock); a task write needs the `sha256` it last read and is refused when `tasks.md` changed since. Requests from web pages are refused. Off by default; with `--read-only` only the read tools. The token is new on each start, or `SPECPILOT_MCP_TOKEN` (32 characters or more) when set; SpecPilot never writes it anywhere. Home shows a Connect Your AI IDE card with the one-line config and a Copy button when `--mcp` is on; if you put the line in `.mcp.json`, the card says to add that file to `.gitignore`, since it then holds the token.
- **MCP revision `2026-07-28` on `specpilot serve --mcp`** (BL-089): the local endpoint also speaks the current MCP revision, which has no `initialize` handshake: each request carries its version, and its `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers must match the request body or it is refused before any tool runs. `server/discover` lists the revisions served. Clients on `2025-11-25` and `2025-06-18` work as before, on the same URL and config line.
- **Tasks line in generated instruction files** (BL-PM-007): `CLAUDE.md`, `.github/copilot-instructions.md`, Cursor's `.mdc`, `.windsurfrules` and `.antigravity/rules.md` get one more process mandate: use the SpecPilot MCP tools for tasks when connected, otherwise edit `.specs/planning/tasks.md` and keep its table format. New files only; `specpilot backfill` does not add it yet (BL-088).
- **Open in AI IDE and per-file Open in VS Code in `specpilot serve`** (BL-PM-010, BL-PM-013): a menu beside Open in VS Code offers Open in Cursor when the project has SpecPilot's Cursor rules file, and, while `development/onboarding.md` exists, sends the onboarding prompt to Cursor through its prompt link or copies it for Claude Code and other IDEs. The file view and the Instructions, Commands and Skills details panels get Open in VS Code for that file. Links only: no route, no process, no write.
- **Clone progress in `specpilot serve`** (BL-PM-009): while a clone runs, the Clone a Repository sheet shows git's own stage and percentage (`Receiving objects 42% · 0:13`, then `Resolving deltas`, `Updating files`), sent over the page's live-reload stream as a stage and a number only, never the URL or the folder; git now runs with `--progress`. When git gives no percentage, the sheet shows the moving bar and the elapsed time as before.
- **Guided setup shows what it detected** (BL-PM-016): in `specpilot serve`, the detected language, framework and project name appear as answered rows marked `detected`, and a platform found in the project (React Native, Next.js, React or Vue / Nuxt from `package.json`, iOS Native from an Xcode project) is filled in and can be changed, so the chat starts at the first question it still needs.

### Changed

- **Guided setup intro** (BL-PM-016): the intro of guided setup opens with its paragraph as the heading and the `Detected …` line under it; `Hey, I'm SpecPilot` and `Runs on this machine. Nothing leaves it.` are gone there. The New Project intro is unchanged.

### Removed

- **Saved setups** (BL-PM-016): the Setups list and the answers kept in the browser (`sp-setups`) are gone from both chats; answers stay while the page is open, and a reload starts again. The page removes the old key once.

## [2.12.0] - 2026-10-09

### Added

- **Remove from list on Home, and the SpecPilot wordmark** (BL-PM-014): each Recent project on the `specpilot serve` Home screen has a Remove from list button, as the Open a Project sheet does (the folder is not touched), and the SpecPilot name now sits beside Home's logo as on specpilot.dev, drawn from the Sixtyfour font's outlines inside the page, so nothing is downloaded (the font's SIL Open Font License ships as `ui/OFL-Sixtyfour.txt`).
- **Open in VS Code from the `specpilot serve` page** (BL-PM-008): an icon on every project view, and beside each Recent project on Home whose folder exists, opens that project's folder in VS Code through a `vscode://file/` link, and a task's details panel has Open tasks.md in VS Code, which opens the file at that task's line. The server starts no process and has no new route; VS Code asks before it opens anything.
- **Commands and Skills split, and Regenerate All, in the `specpilot serve` page** (BL-PM-006): the Commands and Skills views group their files under From SpecPilot (`specpilot-*` commands whose bytes match a released SpecPilot version; the `specpilot-project` skill) and Yours (everything else, including an edited `specpilot-*` command). Regenerate All runs `specpilot backfill`'s command step for the shown project: it adds missing `specpilot-*` commands and updates unedited ones for each IDE in use, keeps everything else, and shows what it did, including kept files and the command folders the page does not list. Skills, instruction files and `.specs/` are not written. Not with `--read-only`. The startup line says command files can be written too.
- **New Task in the `specpilot serve` page** (BL-PM-005): a New Task button on the Tasks view opens a small form for a description and a section (Backlog by default, or Current Sprint). SpecPilot adds one row to that section's table in `planning/tasks.md` with the next free ID (BL-### or CS-###, counting the IDs in `tasks-archive.md` too), writes the description as you typed it, and changes nothing else in the file. The new row is selected and opened in the details panel. A description with a line break or a `|` is refused with the reason. Not available with `--read-only`.

### Changed

- **New projects start from Home in `specpilot serve`** (BL-PM-014): the `+` tile in the left rail now shows Home, with Open a Project Folder ready, instead of opening the Open a Project sheet; the sheet opens from Home's Open a Project Folder and Clone a Repository.
- **`specpilot backfill` writes no command file through a linked folder** (BL-PM-006): when `.claude`, `.claude/commands`, `.github`, `.github/prompts` or another folder on the way is a symbolic link or not a folder, the command file is kept and listed (`kept: folder is a symbolic link or not a folder`) instead of being created through it. A command file that cannot be written is listed (`kept: could not be written: <code>`) and the other files are still handled, where before the run stopped with an error.

## [2.11.0] - 2026-10-08

### Added

- **The whole init.specpilot.dev setup chat in the `specpilot serve` page** (BL-PM-004b): Start a New Project and the setup of a folder without `.specs/` ask the web chat's questions in its order and eight steps, with its pickers (platform tabs, starter chips, cards, grouped and categorized choices, `Other` entries), its recommendations and warnings, a note under each question naming the files it fills, and the language and framework suggested from the platforms you pick. The extra answers fill the matching sections of the spec files; a setup that answers only the questions `specpilot init` asks writes the same files as before. Unfinished setups are kept in your browser and listed beside the chat until you create the project, and the recap can preview every file before anything is written.

### Fixed

- **Answers are written into the spec files as typed**: `< 100ms`, `Q&A` or `"quoted"` used to land as `&lt; 100ms`, `Q&amp;A` and `&quot;quoted&quot;`, because the templates HTML-escaped every value although the files are Markdown and YAML. A handle, `--lang` or `--framework` typed at the terminal, or a project name `add-specs` reads from `package.json`, that holds one of those characters is now quoted where it goes into YAML, so the files still read back. Output is otherwise byte for byte the same.

## [2.10.0] - 2026-10-07

### Changed

- **The spec templates and everything that renders them now live in a pure core** (`src/core/`: no file system, no Node API, checked by lint and a test), and `init`, `add-specs`, `refine --update` and `specpilot serve` write what it returns (BL-032, phase 1). Every file is byte for byte what 2.9.0 wrote, pinned by a test recorded on 2.9.0's generator. One difference in kind: every date in a generated project now comes from one value, where three separate clock reads could straddle midnight.

### Added

- **The templates accept 23 optional answers**, each rendered only when given (BL-032, phase 2): platforms; access control, special considerations and accessibility notes; architecture pattern, active users, team size, deployment targets, offline databases and sync strategy, integrations and other APIs, response-time and availability targets; databases, auth strategy and realtime transports; compliance and CI/CD; security concerns; build timeline; constraint detail; testing strategy. No command asks them yet: the chat of `specpilot serve` will (BL-PM-004b), and init.specpilot.dev's answers map onto them once it adopts the core. A project generated without them is unchanged.

### Fixed

- **`project.yaml` now reads back as written** (BL-085, folded into BL-032): `name:` and `description:` are quoted when YAML needs it (a description containing `: `, a name that looks like a number), and a description containing `&`, `<`, `>`, `"`, `'`, `` ` `` or `=` is written as typed, where it used to be HTML-encoded (`Don&#x27;t`). Any other value is written exactly as before.

## [2.9.0] - 2026-10-06

### Added

- **Guided setup, one question at a time, in the `specpilot serve` page** (BL-PM-004): Start a New Project and the setup of a folder without `.specs/` ask the questions `specpilot init` and `specpilot add-specs` ask, one at a time, as a chat: a friendly line per question with the CLI's own question under it, step dividers, a progress bar, chips or a field with Continue and Skip, and a recap of your answers by step, with the files that will be written folded inside, before anything is written. Tap any answer, in the thread or the recap, to change it; you come straight back. A project name or handle that would be refused is caught at its own question. A Brownfield new project is no longer asked the four project-context questions, which `init` does not write for Brownfield. The files written are the same as before, byte for byte what the CLI writes. This replaces the New tab of the Open a Project sheet and the setup form. No new route and no new file outside the project; `--read-only` turns it off.
- **Start a new project from the `specpilot serve` page** (BL-PM-003): Home has a Start a New Project button (it opened a New tab in the Open a Project sheet until BL-PM-004 replaced that with the chat above). Give a parent folder and a project name, answer the questions `specpilot init` asks, and the page creates the folder (or uses it when it exists and is empty), writes the same files `init` writes there, and opens the project. Nothing that exists is changed: a folder with content is refused (open it from the Folder tab to add `.specs/` to it), and a run that fails removes what it created. The request is protected like the other write routes, and `--read-only` turns it off.
- **Clone a repository from the `specpilot serve` page** (BL-PM-002): Home has a Clone a Repository button and the Open a Project sheet has a Clone tab. Give a repository URL, a parent folder and, if you like, a folder name (it is filled with the repository's name as you type the URL); while the clone runs the sheet shows a moving bar and the elapsed time; the page runs your installed `git clone` and opens the result, on its Tasks view when the repository has `.specs/` and in guided setup when it has none. Only `https://` and SSH URLs (`git@host:path`, `ssh://`) are accepted, and an https URL must not contain a user name or password: git uses your credential helper and ssh keys as it does in a terminal. Submodules are not cloned. The target folder must not exist or must be empty. git is never asked a question it would wait on: a repository that needs a login it cannot get fails with git's own message (its last `fatal:` line and the line before it), and a clone that takes longer than 10 minutes is stopped. Your ssh setup is used as it is. A clone that fails, is stopped or is cancelled removes what it downloaded. The request is protected like the other write routes, and `--read-only` turns it off. This is the first time SpecPilot starts a program for the page and the first time it uses the network; it does so only for a clone you ask for. Needs `git` on your `PATH`.

### Changed

- `specpilot serve` now stops the same way on `kill` (SIGTERM) and a closed terminal (SIGHUP) as on Ctrl+C: it stops a running clone, removes what it downloaded, closes and exits 0, waiting at most 5 seconds for that clean-up (BL-PM-002).
- `specpilot serve`: a project whose `project.yaml` has no `name` is shown under its folder's name (`dev`) in the header, the sidebar, the rail tile and the page title, where the whole path used to stand (rail initials `DD` for `~/Documents/dev`). The path stays in the tooltip and the sub-line (BL-PM-002).
- `specpilot init` takes its API-paradigm and IDE choices, its handle message and its language list from the module `add-specs` and the page already share (BL-075). What it asks and writes is unchanged.

## [2.8.0] - 2026-10-04

### Added

- **Open another project from the `specpilot serve` page, and have it remembered** (BL-067): a `+` tile in the left rail opens the Open a Project sheet; type a folder path (or `~/…`) and it is served alongside the others, with guided setup if it has no `.specs/` yet. Folders you open are listed under Recent projects next time, remembered in `~/.specpilot/projects.json` (paths and last-opened times only; the file is created the first time you open a folder from the page, and a folder you name on the command line is added to it only once that file exists). Remove from list forgets a folder without touching it. Projects already on the server keep their numbers. The request is protected like task moves and setup (per-session token, Origin check, JSON only); the home folder, the root of a drive and folders that are already open are refused; a `projects.json` that cannot be read is left exactly as it is and the page says so. `--read-only` turns the tile and the registry off. This is the first file SpecPilot writes outside a project. No Clone tab or folder picker yet.
- **A Home screen in `specpilot serve`** (BL-PM-001): the logo at the top of the left rail is now a Home tile, and `#home` goes to the same place. Home is the mockup's welcome column: the logo, "Your specs, as a board.", an Open a Project Folder button (the same sheet as the `+` tile), two lines on what the page does (files are the truth; nothing leaves this machine), your Recent projects with path, last-opened time (written like `4 Oct 2026, 07:08`, also in the sheet) and, for projects already open, the git branch, and the server's address and version; click a project to open it. Press `h` (outside a text field) to go Home. It uses the routes that were already there: nothing new is read or written. `specpilot serve` still starts on the first project's Tasks view, and `--read-only` has no Home. Start a New Project, Clone a Repository and the AI IDE card are not there yet.

## [2.7.1] - 2026-10-03

### Fixed

- **`specpilot add-specs`, `specpilot init` and `specpilot refine --update` no longer replace files you already have** (BL-073). Run in a project with its own `.vscode/settings.json`, `.cursor/rules/specpilot.mdc`, `SKILL.md`, a `specpilot-*` command file or similar, they used to overwrite it. Now any file outside `.specs/` that already exists is left exactly as it is and listed at the end as kept, the same keep rule `specpilot serve` guided setup follows. The overwrite / append / skip question for an existing `CLAUDE.md` or `.github/copilot-instructions.md` is gone: those files are kept too, so `--no-prompts` is no longer needed to avoid the existing-file question; it still skips the setup questions. Run `specpilot backfill` afterwards to merge the missing SpecPilot sections into kept files. `.gitattributes` still gets its missing `merge=union` lines, and the command now says how many it appended.

## [2.7.0] - 2026-10-03

### Added

- **`specpilot serve` can set up `.specs/` in a folder that has none** (BL-055): name the folder on the command line (`specpilot serve ../new-project`, or `specpilot serve .`) and its page asks the questions `specpilot add-specs` asks, then creates the same files that command creates. It only creates files that are missing: one that already exists (for example your own `.gitattributes`, `CLAUDE.md` or `.vscode/settings.json`) is left exactly as it is, and the page lists it before and after; run `specpilot backfill` to add SpecPilot sections to kept instruction files. An interrupted setup leaves a marked `.specpilot-setup-*` folder, which the next `specpilot serve` removes. The page cannot choose a folder, the request is protected like task moves (per-session token, Origin check, JSON only), and `--read-only` turns setup off. Until now `serve` stopped with an error when a named folder had no `.specs/`; running `specpilot serve` with no folder in a directory without `.specs/` still does.

## [2.6.0] - 2026-10-02

### Fixed

- **`specpilot backfill` no longer re-adds mandates to projects created by SpecPilot 2.0.0 or later** (BL-066). It checked `.github/copilot-instructions.md` for the wording SpecPilot used before 2.0.0 and `project.yaml` for a `rules:` section that 2.0.0 stopped writing, so on a fresh project it would append all 8 mandates again in different words and 9 rules to `project.yaml`. It now checks copilot-instructions.md in the wording the file already uses, and leaves a `project.yaml` without `rules:` alone.
- **`specpilot validate` no longer fails a fresh project with "Missing MANDATE for prompt tracking in project.yaml rules"** (BL-066). A `project.yaml` without a `rules:` section is how SpecPilot has generated it since 2.0.0; the mandates are in your AI agent file.
- **`specpilot backfill` no longer adds a convention line and `## Multi-Dev Notes` to a fresh `planning/tasks.md`** (BL-069). It looked for `CD-<your handle>-###` while `init` writes `CD-{devPrefix}-###`, and it still added the Multi-Dev Notes section that 2.0.0 removed from new projects. Either form of the convention line now counts, and Multi-Dev Notes is no longer added; an existing section is left alone.

### Added

- **`specpilot serve` can serve several projects at once** (BL-054): `specpilot serve ../api ../web` serves every folder you name from one server on one port, each with its own tasks, files and live reload; switch between them in the left rail. Running `specpilot serve` with no folders works exactly as before. The project list is fixed when the server starts: the page cannot add a folder, and nothing is stored outside your projects.

### Changed

- **`specpilot validate` and `specpilot archive`: the `## Completed` limit in `planning/tasks.md` is now 40 lines (was 25), and archive keeps the newest 20 rows** (BL-060). A table-shaped Completed section used to fit only about 17 rows, and archive kept exactly as many as fit, so the next completion brought the warning back. There is now room for at least 10 completions between archives. **Run `specpilot backfill`** to refresh the `/specpilot-archive` command, which carries its own copy of the limit.

## [2.5.0] - 2026-10-01

### Fixed

- **`specpilot backfill` now updates installed `specpilot-*` command files** (BL-058): until now it only added missing command files, so fixes to a command never reached projects that already had it. A command file is now replaced when it is byte for byte a version an earlier SpecPilot generated (checked by SHA-256 against every version since 2.2.0); a file you changed is never written. **Run `specpilot backfill` to pick up the `/specpilot-archive` fixes from 2.2.4 (BL-057, table-shaped `## Completed` sections) and 2.4.0 (BL-061, archiving the oldest `prompts.md` entries).** Use `--dry-run` to preview.
- Files that are kept are listed with the reason, and the command still exits 0: `kept: modified` (delete it and re-run `specpilot backfill` to get the latest version), `kept: CRLF line endings` (a known version saved with Windows line endings), or a symbolic link, which is never written through.
- Codex: the in-repo reference copies in `.codex/prompts/` are added and updated the same way when `CODEX_INSTRUCTIONS.md` exists. Nothing outside the project is touched; copy them to `~/.codex/prompts/` yourself.

## [2.4.0] - 2026-09-29

### Added

- **Move tasks in `specpilot serve`** (BL-053): drag a row, or use `Alt+Up/Down` and `Alt+Left/Right`, to reorder tasks or move them between `## Backlog` and `## Current Sprint`. A move changes exactly one line of `.specs/planning/tasks.md` (the row is cut and pasted unchanged) and every other byte stays as it was; Undo is one click. If the file changed on disk since the page loaded, the move is refused and the page shows the current file. Protected by a per-session token, an Origin check and JSON-only requests; `--read-only` turns moves off. `tasks.md` is the only file the server can write.

### Fixed

- **`specpilot archive` archived the newest `prompts.md` entries instead of the oldest** (BL-061): every version from 1.5.1 through 2.3.0 moved the entries at the top of the log, which is right only for a log written oldest first. In a log written newest first under `## Latest Entries`, it kept the oldest entries and moved the most recent ones. Nothing was deleted: the moved entries are in `development/prompts-archive.md` under an `## Archived on <date>` header and can be copied back.
- **In generated `prompts.md` files, `specpilot archive` moved the boilerplate instead of the log** (BL-061): a generated `prompts.md` keeps its log in a `## Prompt History` table and has no `## Latest Entries` heading, so every version from 1.5.1 through 2.3.0 fell back to the lines just after the front matter. If yours went over 100 lines and you ran `specpilot archive`, the `## Overview`, `## Archive Policy` and `## Re-Anchor Prompt` sections may have been moved to `development/prompts-archive.md`; copy them back from there.
- **How archiving `prompts.md` works now** (BL-061): the archiver reads each entry's own date (`Month D, YYYY`, abbreviated months such as `Sept. 3, 2025`, or `YYYY-MM-DD`; for a table row, its Date cell) to tell which end is older, moves whole oldest entries only, never moves boilerplate, and refuses with a plain message, changing nothing, when there is no log section or the dates do not run one way. `specpilot validate` reports the same reason. The `/specpilot-archive` slash command has the same fix, but existing projects keep their current copy of that command until they replace it (BL-058 tracks updating installed command files).

## [2.3.0] - 2026-09-29

### Added

- **`specpilot serve`: a read-only local web UI over your `.specs/`** (BL-051): `specpilot serve [--port <n>] [--poll <ms>] [--open]` serves the current project at `http://127.0.0.1:4321/` with Tasks, Roadmap, Requirements, Explorer, Architecture, Tests, Security, Instructions, Commands and Skills views. Everything shown is the files' own text, verbatim, and open pages update themselves when a file changes (BL-052): the server polls the allowlisted files every second (`--poll <ms>`, minimum 250) and pushes changed paths over server-sent events, while keeping your place on the page. Loopback only, Host-checked, allowlisted to `.specs/` and your generated instruction and command files, and no route writes to disk. No new dependencies.

### Removed

- **Unused `fs-extra` dependency** (BL-056): declared since the first release but never imported. `@types/fs-extra` removed with it.

## [2.2.4] - 2026-09-27

### Fixed

- **`specpilot archive` did nothing on a table-shaped `## Completed` section while `specpilot validate` kept telling you to run it** (BL-057): `archiveTasks()` only recognised numbered-list entries, so a Completed section written as a markdown table was never archived. Tables are now supported: the body rows are the entries, the header and separator stay in place and are repeated above the moved rows in `tasks-archive.md`, and rows move by position, byte for byte, oldest first. Validator and archiver now share one decision (`planCompletedArchive()`), so `validate` warns about the Completed section only when `archive` would move something, and after `archive` runs the warning is gone. Numbered-list sections (the generated template) archive exactly as before.
- **The `specpilot-archive` slash command could still sweep sections after `## Completed` into the archive**: its embedded `archive_tasks()` measured the section to end-of-file, the bug fixed in the CLI in 2.2.1 but never ported to this independent bash copy. It now bounds the section at the next `## ` heading, handles table-shaped sections, and uses the same arithmetic as the CLI. **Existing projects do not get this fix automatically**: `specpilot backfill` never overwrites an existing command file. To get it after upgrading, delete each IDE's copy of the command — `.claude/commands/specpilot-archive.md`, `.cursor/commands/specpilot-archive.md`, `.windsurf/workflows/specpilot-archive.md`, `.agent/workflows/specpilot-archive.md`, `.github/prompts/specpilot-archive.prompt.md` — and run `specpilot backfill`. Codex users must re-copy `.codex/prompts/specpilot-archive.md` into `~/.codex/prompts/` themselves, because backfill skips Codex and the working copy lives outside the repo; for the same reason backfill does not refresh the project's `.codex/prompts/` reference copy either, so regenerate that file first (for example, run `specpilot init` in a scratch directory with Codex selected and take its `.codex/prompts/specpilot-archive.md`).

### Changed

- **Internal: shared section-bounds helper and pure spec reader** (BL-050, `specpilot serve` Phase 0 groundwork; no user-visible change): new `src/utils/markdownSections.ts` `findSectionBounds()` is now the single TypeScript source of the "a `## ` section ends at the next `## ` heading, not EOF" rule, used by `specArchiver.ts` (`archiveTasks()`, `archivePrompts()`) and `specValidator.ts` (`validateLineLimits()`) with identical behaviour. New `src/utils/specReader.ts` is a pure, fs-free parser from `.specs/` file contents to per-file metadata and `tasks.md` Backlog / Current Sprint / Completed rows, cell text verbatim. 10 new tests (216 → 226).

## [2.2.3] - 2026-08-02

### Fixed

- **`specpilot init`'s success screen scrolled past before it could be read** (CS-091): the generated file tree, next-steps text, and onboarding prompt dump printed back-to-back in one uninterrupted burst of `console.log` calls, so the file tree was gone from the terminal before a user could read it. `logger.ts`'s `displayInitSuccess()` split into `displayInitTree()` and `displayInitNextSteps()`; `init.ts` now inserts an `inquirer` "Press Enter to continue..." gate between the tree and the next-steps text, and a second "Press Enter to see your onboarding prompt..." gate before the dump — both skipped automatically when `--no-prompts` is set, so CI/scripted runs are unaffected. `add-specs.ts` updated to the renamed logger methods.

## [2.2.2] - 2026-08-01

### Fixed

- **`specpilot backfill` falsely reported CLAUDE.md, Cursor, Windsurf, and Antigravity rule files as missing all 8 critical mandates**: `specBackfiller.ts`'s `MD_MANDATES` fingerprints only matched the verbose phrasing used in `copilot-instructions.md` (e.g. `"NEVER commit"`), but `buildCriticalMandatesMarkdown()` generates those four IDE-native files with terser wording (e.g. `"No commit unless asked."`). Every project's CLAUDE.md/Cursor/Windsurf/Antigravity file would show as missing mandates it already had, and running `backfill` for real would append a duplicate, differently-worded mandate block. Added `TERSE_MD_MANDATES` matching the actual generated wording and routed the four IDE-native file checks to use it instead.

## [2.2.1] - 2026-07-30

### Fixed

- **`specpilot backfill` could never fix the "Missing MANDATE for prompt tracking" error** (CS-090): `specBackfiller.ts`'s `YAML_MANDATES` only listed the 8 `rules.critical` mandates, so the `rules.process` prompt-tracking mandate that `specValidator.ts` checks for was never written — `specpilot validate` reported an error that `specpilot backfill` structurally could not resolve. Added `YAML_PROCESS_MANDATES` and rewrote `insertYamlMandates()` to target `rules.critical` and `rules.process` independently.
- **`specpilot backfill` corrupted `project.yaml` when it had no `rules:` key**: the fallback appended a bare, two-space-indented `critical:` block with no parent `rules:` key, which YAML silently nested under whatever top-level key happened to precede it (e.g. producing `dependencies.critical`), leaving the mandates invisible to the validator. Now emits a proper top-level `rules:` block.
- **`specpilot archive` silently destroyed any `tasks.md` section after `## Completed`**: `archiveTasks()` assumed `## Completed` ran to end-of-file, so a following section (e.g. `## Multi-Dev Notes`) was swept into `tasks-archive.md` while the active `## Completed` section was left holding unrelated lines. The Completed section is now bounded by the next `## ` heading and trailing content is preserved; `specValidator.ts`'s line-limit check measures the same way so the warning and the archiver cannot disagree. Compounding this, `backfillTasksMd()` appended `## Multi-Dev Notes` at end-of-file when no `## Backlog` existed — placing SpecPilot's own generated section exactly where the archiver would eat it; it now inserts before `## Completed`.
- **Dead and incorrect `validate --fix` paths removed**: `addMandatesToProjectYaml()` guarded on `rule.includes('prompt')`, which the critical mandate "unless prompt**ed** by the developer" satisfies while the validator requires `/prompts/i` — so it believed the mandate already existed and wrote nothing, while the validator kept erroring. It also used `yaml.dump()`, destroying all comments and rewriting quoting. Both it and `createInitialPromptsEntry()` were unreachable (nothing ever pushed `add-mandates`/`create-prompts-entry` into `fixable`) and are deleted; `specpilot backfill` already handles this via comment-preserving text insertion.
- **`autoFix()` could write arbitrary files into `.specs/`**: the `fix.startsWith('create-')` catch-all treated any such token as a filename; now constrained to the validator's `requiredFiles`.
- **`planning/roadmap.md` never got a staleness warning**: `validateStaleDates()` iterated `requiredFiles`, which omits `roadmap.md`; it is now checked explicitly without making its absence an error.

## [2.2.0] - 2026-07-06

### Added

- **Slash Command Generator — Core Infrastructure** (CS-079): new `src/utils/slashCommandGenerator.ts`, parallel to `ideConfigGenerator.ts`; commands defined once as `{ name, description, body }` and routed per IDE (Claude Code → `.claude/commands/`, Cursor → `.cursor/commands/`, Windsurf → `.windsurf/workflows/`, Antigravity → `.agent/workflows/`, GitHub Copilot → `.github/prompts/*.prompt.md`, Codex → `.codex/prompts/` reference copy with a one-time manual-copy notice); wired into `SpecGenerator.generateSpecs()`; `SLASH_COMMANDS` starts empty and is populated incrementally by upcoming tasks.
- **Eight `specpilot-*` slash commands** (CS-080–087): `status`, `reanchor`, `report`, `sync`, `refine <description>`, `validate`, `archive`, and `backfill`, populating `SLASH_COMMANDS` end to end. `validate`, `archive`, and `backfill` embed deterministic bash scripts (rather than relying on model judgment for line-counting or fingerprint checks) that were extracted and run against real/synthetic fixtures before merging.
- **CLI-side slash command backfill** (CS-088): `specpilot backfill` now also detects and generates missing `specpilot-*` command files for whichever IDEs are already in use, reusing the same `SLASH_COMMANDS` definitions as the generator so CLI-side and web-app-side output never drift apart; never overwrites an existing command file.

### Fixed

- **`specpilot validate` failing on every freshly-scaffolded project**: `specValidator.ts` still listed `development/docs.md` as a required file and cross-referenced it from `development/context.md`, even though `docs.md` generation was removed from `specFileGenerator.ts` back in 2.0.0 (CS-069). Every new project created via `init`/`add-specs` failed validation immediately with `Missing required file: development/docs.md`. Removed all 3 stale references; `specValidator.test.ts` updated to match (required-file count 11 → 10).

## [2.1.0] - 2026-06-28

### Changed

- **Code Philosophy + Code Rules in all generated AI instruction files** (CS-074): new `buildCodePhilosophyMarkdown()` in `ideConfigGenerator.ts` injected into `buildCopilotInstructions()` (GitHub Copilot, Cursor, Windsurf, Antigravity), `buildClaudeMd()`, and `buildClaudeMdSection()`; same 14-item block added to SKILL.md and CODEX_INSTRUCTIONS.md in `agentConfigGenerator.ts`; `specBackfiller.ts` extended with `CODE_SECTIONS` constant — backfill now detects missing Code Philosophy / Code Rules sections and appends them; total checks per IDE file increased 8→10; 3 new tests (190 → 192).
- **Rename Cursor output file to `specpilot.mdc`** (CS-077): `ideConfigGenerator.ts` now writes `.cursor/rules/specpilot.mdc` instead of `project.mdc`; `specBackfiller.ts` backfills `specpilot.mdc`; migration warning emitted when old `project.mdc` exists but `specpilot.mdc` does not (no auto-rename); 2 new tests (188 → 190); swept all `project.mdc` references in `.specs/`, `README.md`, `docs/GUIDE.md`.
- **Rename `VSCode` IDE label to `GitHub Copilot`** (CS-076): display name only change in `init.ts` and `add-specs.ts` (`{ name: 'VSCode' }` → `{ name: 'GitHub Copilot' }`); internal value stays `'vscode'`; all `VSCode` label references updated in `.specs/` docs, `README.md`, `docs/GUIDE.md`, and `CHANGELOG.md`.
- **Rename `Cowork` IDE option to `Claude Code`** (CS-075): `init.ts` and `add-specs.ts` display name updated; internal value changed from `'cowork'` to `'claude-code'`; `agentConfigGenerator.ts` and `ideConfigGenerator.ts` routing updated; CLAUDE.md header reference updated.

## [2.0.1] - 2026-06-26

### Changed

- **Claude Code replaces Cowork as an IDE option**: the `cowork` choice is now `claude-code` in the IDE prompts of `init` and `add-specs` and in the IDE and agent config generators, and the generated `CLAUDE.md` header no longer mentions Cowork.

### Fixed

- **`onboarding.md` references**: the logger, `init`'s required-file list and the post-init `.specs/` tree name `onboarding.md` instead of the removed `docs.md`.
- **IDE choice names**: the IDE choices of `init` and `add-specs` are explicit name/value pairs, so their display names are capitalised correctly (e.g. VSCode).

## [2.0.0] - 2026-06-26

### Changed

- **Terse AI agent mandates** (CS-066): rewrote all 8 critical mandates in `ideConfigGenerator.ts` to compact caveman style ("No commit unless asked" vs "NEVER commit"); mandate 5 now tiered (Trivial → `tasks.md`, Feature → `requirements.md` + `tasks.md`, Architectural → all files + `CHANGELOG.md`); mandate 8 now tiered spec-first gate (Trivial → no gate, Feature → read 1–2 files, Architectural → full Spec Report + `yes, proceed`); replaced static "Read in this order" list with on-demand `buildContextRoutingTable()` keyed by task type across all 4 IDE config builders.
- **Token-optimized `project.yaml` template** (CS-067): removed entire `rules:` block (`critical:`, `process:`, `preferences:`) and `ai_context:` block from generated `project.yaml`; replaced with single comment `# Rules and mandates: see your AI agent configuration file (single source of truth)`.
- **Onboarding prompt extracted to `onboarding.md`** (CS-068/CS-072): both onboarding prompts removed from `prompts.md`; new `generateOnboardingMd()` writes `.specs/development/onboarding.md` with a self-destruct header and the correct greenfield or brownfield prompt selected via new `projectType` option; `init` and `add-specs` now prompt for project type and print the onboarding prompt to stdout after generation; `generateSpecs()` return type changed to `{ onboardingPrompt: string }`; `.specs/README.md` Quick Start rewritten to point to `onboarding.md`.
- **`docs.md` removed from generated output** (CS-069): deleted `generateDocsMd()` — spec file conventions are enforced by `specpilot validate`, the update checklist duplicated mandate #5, and the CLI reference belongs in SpecPilot's own docs, not every user project.
- **Conditional `api.yaml` generation** (CS-070): new `apiParadigm` option (`rest` | `cli` | `graphql` | `none`) on `TemplateContext` and `SpecGeneratorOptions`; `generateApiYaml()` emits only the matching section or skips the file entirely for `none`; `inferApiParadigm()` auto-detects from framework (e.g. `react` → `none`, `express` → `rest`); interactive list prompt added to `init` and `add-specs`.
- **Slimmer `prompts.md` template** (CS-071): removed "Common Commands" (SpecPilot CLI docs) and "AI Agent Guidelines" (duplicates AI config file mandates) sections from generated `prompts.md`.
- **Terse generated spec file templates** (CS-073): stripped instructional prose, `## Cross-References` footer blocks, and verbose multi-line `[TODO: ...]` filler from all `generateXxx()` template strings; skeleton is now: front-matter + section headers with stable IDs + one `[TODO]` per section.

## [1.8.0] - 2026-06-06

### Added

- **Kotlin and Swift language support** (CD-girishr-008/CS-065/BL-034): `specpilot init` and `specpilot add-specs` now support `--lang kotlin` and `--lang swift`; `frameworks.ts` adds `kotlin → [android, spring, ktor, compose]` and `swift → [ios, swiftui, vapor]`; `projectDetector.ts` auto-detects Kotlin projects from `build.gradle` / `build.gradle.kts` / `settings.gradle.kts` (with Spring Boot, Ktor, Android, Compose framework sniffing) and Swift projects from `Package.swift` / `.xcodeproj` / `.xcworkspace` (with Vapor, SwiftUI, iOS framework sniffing); `templateEngine.ts` adds 4 base templates (`kotlin-project.yaml`, `kotlin-architecture.md`, `swift-project.yaml`, `swift-architecture.md`) and 7 framework-specific `project.yaml` variants with tailored dependency sections and build commands (`./gradlew build` for Kotlin, `swift build` for Swift); 25 new tests, 144 → 169 total; closes BL-034.

## [1.7.0] - 2026-05-28

### Added

- **IDE/Agent prompt in `specpilot add-specs`** (CD-girishr-007/CS-063): `specpilot add-specs` now prompts for IDE/Agent preference using the same 6-choice list as `specpilot init` (vscode, Cursor, Windsurf, Antigravity, Cowork, Codex) instead of always defaulting to `vscode`; the selected IDE is passed to `specGenerator.generateSpecs()` so the correct AI context file is generated for existing projects; respects `--no-prompts` flag (defaults to `vscode` when skipped); closes BL-029.
- **Purpose descriptions in generated spec files** (CD-girishr-006/CS-062): generated `.specs/` markdown templates now include a one-line front-matter `description:` field so each file's role is immediately clear during onboarding (`requirements.md`, `architecture.md`, `tasks.md`, `roadmap.md`, `tests.md`, `docs.md`, `context.md`, `prompts.md`, `threat-model.md`, `security-decisions.md`); generated `architecture/api.yaml` now includes a `# Purpose:` header comment (YAML config file, no markdown front-matter).
- **IDE file backfill in `specpilot backfill`** (CD-girishr-005/CS-061): `SpecBackfiller` now detects existing `.cursor/rules/project.mdc`, `CLAUDE.md`, `.windsurfrules`, `.antigravity/rules.md`, and `.claude/skills/specpilot-project/SKILL.md` by filesystem presence; mandate-bearing IDE files are checked against `MD_MANDATES` and receive an appended backfill block for missing mandates; Cowork SKILL.md is structural-check only and reports `action='stale'` with a regeneration hint instead of auto-patching; `BackfillResult.ideFiles` and CLI display support added; 15 new tests, 129 → 144 total.
- **`specBackfiller.test.ts`** (CD-girishr-003/CS-060): new 7th test suite covering all backfiller logic that shipped without tests in CS-055/CS-057 — `backfillProjectYaml()` (fingerprint detection, 3 insertion strategies: after last MANDATE line / under `critical:` key / appended block; skipped/updated/missing paths), `backfillCopilotInstructions()` (file absent → created; all mandates present → skipped; partial → appends backfill block), `backfillTasksMd()` (devPrefix convention line + Multi-Dev Notes section; ordering check; dry-run guard), `ensureDevPrefix()` / `writeDevPrefix()` (inserts `team:` block after `license:` line; inserts inside existing `team:` block without duplicating key), `readContributorsFirst()` (inline array / block list / fallback); dry-run for all three targets; 24 new tests, 105 → 129 total.

## [1.6.7] - 2026-05-01

### Changed

- **Remove Kiro IDE support** (CD-123): Kiro was never shipped (all settings keys were aspirational/undocumented); dropped from `ideConfigGenerator.ts` (`IDE_OVERRIDES` + `IDE_DIRS`), `init.ts` choices, `docs/GUIDE.md`, `README.md`, and all `.specs/` files; BL-032 (Kiro steering file) removed from backlog.

## [1.6.6] - 2026-04-26

### Changed

- **`CLAUDE.md` router for Cowork** (CD-girishr-002/CS-059): `specpilot init` with IDE = Cowork now generates a project-root `CLAUDE.md` instead of `.github/copilot-instructions.md`; file is intentionally lean — critical mandates inline + ordered pointer list to `.specs/` files and `.claude/skills/specpilot-project/SKILL.md` + Re-Anchor footer; existing-file handling mirrors `copilot-instructions.md`: `[o]verwrite / [a]ppend / [s]kip` with prompts, auto-skip + yellow warning with `--no-prompts`; `generateClaudeMd()`, `buildClaudeMd()`, `buildClaudeMdSection()` added to `IdeConfigGenerator`; `'cowork'` case added to `generateAiContextFile()`; 3 new tests (102 → 105); closes BL-023 and BL-028.
- **IDE-routed AI context files** (CD-girishr-001/CS-058): `specpilot init` now generates the IDE-native AI context file instead of always generating `.github/copilot-instructions.md`; Cursor → `.cursor/rules/project.mdc` (YAML front-matter with `alwaysApply: true` + mandates body); Windsurf → `.windsurfrules` (plain markdown, project root); Antigravity → `.antigravity/rules.md` (plain markdown); VSCode and Codex continue to generate `.github/copilot-instructions.md`; `generateAiContextFile()` method added to `IdeConfigGenerator` routing to three new private helpers (`generateCursorRules`, `generateWindsurfRules`, `generateAntigravityRules`); `specGenerator.ts` updated to call `generateAiContextFile()` instead of the unconditional `generateCopilotInstructions()` call; closes BL-027 and BL-031.
- **Branch warning for `specpilot archive`** (CD-120/CS-054): before archiving, `archiveCommand()` detects the current git branch via `execSync('git rev-parse --abbrev-ref HEAD')`; if not `main` or `master`, prints a yellow warning and prompts `Continue? [y/N]`; declining aborts with no file changes; `--force` flag bypasses the prompt; git detection failure (non-git repo) is silently ignored; `--force` option added to `archive` command in `cli.ts`.
- **Backfill `tasks.md` devPrefix ID conventions** (CD-121/CS-055): `specpilot backfill` now also patches `planning/tasks.md` for existing projects — reads `team.devPrefix` from `project.yaml`, inserts the `CD-{devPrefix}-###` convention line after the `CS-###` line if absent, and inserts a `## Multi-Dev Notes` callout section before `## Backlog` if absent; `BackfillResult` extended with `tasksMd` field; `backfill.ts` output updated to show all three files.
- **Backfill `team.devPrefix` into `project.yaml` when missing** (CD-122/CS-057): `specpilot backfill` now handles the case where `team.devPrefix` is absent (e.g. projects initialized before CS-051) — reads `contributors[0]` from `project.yaml` as the suggested handle (fallback: `os.userInfo().username`), prompts the user interactively, and writes `team:\n  devPrefix: "{handle}"` into `project.yaml` using text-based insertion before proceeding to patch `tasks.md`; `--no-prompts` accepts the suggestion silently; `BackfillOptions.noPrompts` added; `--no-prompts` flag added to `backfill` CLI command.
- **Lower `specpilot archive` thresholds** (CD-119/CS-056): `planning/tasks.md` now archives when `## Completed` exceeds **25 lines** (was 150); `development/prompts.md` now archives when the file exceeds **100 lines** (was 300); keep sizes reduced to 20 entries and 80 lines respectively; `specValidator.ts` warning thresholds updated to match; Archive Policy text in generated `prompts.md` updated to 100 lines; `cli.ts` archive command description updated; `docs/GUIDE.md` threshold references updated.

## [1.6.5] - 2026-04-25

### Added

- **Mandatory short handle prompt with `devPrefix` ID conventions in generated templates** (CD-118/CS-053): `init.ts` and `add-specs.ts` now prompt with the agreed text explaining that the handle is used as a prefix in task IDs (e.g. `CD-jsmith-001`) and prompt IDs (e.g. `PROMPT-jsmith-001`); accepts GitHub/GitLab/Bitbucket username or any short tag; prompt loops until non-empty when `--prompts` is enabled; `--no-prompts` falls back to `os.userInfo().username`; removed `git config user.name` dependency; generated `tasks.md` template updated: ID conventions now show `CD-{devPrefix}-###` and `PROMPT-{devPrefix}-###`, new `## Multi-Dev Notes` callout added advising pull before appending, prefixed IDs, and archive on default branch only; generated `prompts.md` conventions updated to show prefixed ID examples.
- **Generate `.gitattributes` with `merge=union` for spec files** (CD-117/CS-052): `specpilot init` and `specpilot add-specs` now generate `.gitattributes` at project root with `merge=union` rules for `.specs/development/prompts*.md`, `.specs/planning/tasks.md`, and `CHANGELOG.md`; prevents git merge conflicts when multiple developers append to these files on separate branches; if `.gitattributes` already exists, only the missing lines are appended — existing content is never overwritten; implemented in `IdeConfigGenerator.generateGitAttributes()`, called unconditionally from `SpecGenerator.generateSpecs()`.
- **GitHub username prompt and `devPrefix` in generated `project.yaml`** (CD-116/CS-051): `init.ts` and `add-specs.ts` now prompt `'Enter your GitHub username (used in spec file contributors and as your dev prefix for task/prompt IDs):'` instead of the generic name prompt; default is `git config user.name` (falling back to `'your-username'`); value flows into `contributors: [{{author}}]` front-matter (unchanged pipeline) and is also written as `team.devPrefix` in generated `project.yaml` to namespace task and prompt IDs (e.g. `CD-girishr-001`).
- **`specpilot backfill` command** (CD-115/CS-050): new `src/utils/specBackfiller.ts` uses fingerprint-based detection (not yaml.dump) to find mandates missing from `project.yaml` and `copilot-instructions.md`; text-based insertion preserves all comments, emoji, and formatting; if `copilot-instructions.md` does not exist it is created in full; `src/commands/backfill.ts` prints a per-file result summary; registered in `cli.ts` as `backfill` / alias `bf` with `--dir`, `--specs-name`, `--dry-run`; welcome screen and `--help` aliases line updated; `migrate` description corrected everywhere from "Migrate between spec versions" to "Convert legacy `.project-spec` folder (rarely needed)".

## [1.6.4] - 2026-04-12

### Added

- **Per-command options reference in README and GUIDE.md** (CD-114/CS-045): added `### Per-Command Options` table to `README.md` listing all flags for all 7 commands with a `specpilot <command> --help` pointer; fixed 6 **Options:** sections in `docs/GUIDE.md` to match `cli.ts` ground truth — removed phantom `--prompts, -p` from `init` and `refine`, corrected `--verbose` (no short form `-v`) in `validate` and `list`, added missing `--dir`/`--specs-name` to `init` and `refine`, added missing `--lang`/`--framework`/`--no-prompts` to `add-specs`, added missing **Options:** block to `migrate`.
- **Spec-First review gate mandate for AI changes** (CD-113/CS-049): live `.specs/project/project.yaml`, generated `project.yaml` in `templateEngine.ts`, live `.github/copilot-instructions.md`, and generated copilot instructions in `ideConfigGenerator.ts` now require the AI to read relevant `.specs/` files, update affected specs first, present a **Spec Report**, and wait for explicit developer `yes, proceed` before touching code or non-spec files; generation tests expanded accordingly.
- **Handle existing `copilot-instructions.md` during `specpilot add-specs`** (CD-110/CS-047): `generateCopilotInstructions()` in `ideConfigGenerator.ts` now checks whether `.github/copilot-instructions.md` already exists; if absent, writes the full file as before; if present with `--no-prompts`, auto-skips and prints a warning with the SpecPilot mandates block for manual merging; if present with prompts enabled, asks the user `[o]verwrite / [a]ppend / [s]kip`; overwrite replaces the file, append adds a `## SpecPilot Mandates` section; `generateSpecs()` in `specGenerator.ts` accepts a new `noPrompts` option and forwards it; `add-specs.ts` passes `!options.prompts`; 5 new tests added (96 → 101 total).
- **Actionable guidance after `specpilot validate` failure** (CD-108): when validation fails, a `📋 AI Fix Prompts` block is printed with copy-pasteable prompts for each content-level issue (mandate check, cross-reference gaps, missing front-matter); developers paste these directly to their AI assistant for safe, format-preserving fixes.
- **Two-phase `specpilot validate` output** (CD-110): Phase 1 (missing files) shows only the `--fix` hint with "re-run after for content guidance" — AI prompts suppressed; Phase 2 (all files present, content issues only) shows only AI prompts — `--fix` hint suppressed; the two are never shown simultaneously, removing the "which do I run?" ambiguity.
- **Security files created with full starter templates by `--fix`** (CD-109): `specpilot validate --fix` now writes `security/threat-model.md` and `security/security-decisions.md` with proper YAML front-matter, labelled sections (SEC-001.1–SEC-004, ADR-001/002), and structured [TODO] placeholders; also emits AI fix prompts guiding the user to fill in attack surface, real threats, and ADR decisions based on their actual codebase.

### Fixed

- **`specpilot validate` never showing content guidance after `--fix`** (CD-111/BUG-003): when `--fix` created missing files and re-validation passed, the AI fill-in prompts for newly created files (e.g. security starters) were silently discarded; `validate.ts` now captures the pre-fix prompts, merges them with any new prompts from re-validation, and always displays them after `--fix` — either as "Next step — fill in the newly created files" (success path) or "content guidance for your AI assistant" (still-failing path).
- **`specpilot validate` false-positive mandate errors** (CD-108): broadened mandate detection from an over-strict regex to a simple `/mandate/i && /prompts/i` per-rule check — eliminates spurious "Missing MANDATE" errors when the mandate is present but worded differently.
- **`specpilot validate` cross-reference errors no longer fail validation** (CD-108): filename-presence checks are advisory — downgraded from errors to warnings; fix prompts generated instead of blocking validation.
- **`specpilot validate` now checks `security/` subfolder** (CD-108): `security/threat-model.md` and `security/security-decisions.md` added to `requiredFiles`; both missing files are auto-creatable via `--fix`.
- **`specpilot validate --fix` `add-mandates` path no longer rewrites `project.yaml`** (CD-108): `yaml.dump()` serialisation destroyed comments and emoji — replaced with an AI fix prompt instead.

## [1.6.3] - 2026-03-30

### Fixed

- **`ERR_REQUIRE_ESM` crash on startup** (BUG): chalk v5+ is ESM-only and incompatible with the CommonJS build; downgraded `chalk` dependency from `^5.6.2` to `^4.1.2` (last CommonJS-compatible release). All chalk API usage (`chalk.green`, `chalk.blue`, etc.) is identical between v4 and v5 — no source changes required.

## [1.6.2] - 2026-03-22

### Fixed

- **README Project Structure tree updated to include `security/` subfolder** (docs): `threat-model.md` and `security-decisions.md` entries added; tree now reflects the full generated `.specs/` folder structure introduced in v1.6.0.

## [1.6.1] - 2026-03-18

### Added

- **Document command aliases in README and GUIDE.md** (CD-104/CS-044): added aliases tip blockquote below the Commands table in `README.md` listing all 7 aliases with an example; added matching aliases table in `docs/GUIDE.md` after the `## Commands Reference` heading.
- **Aliases in welcome screen and `--help` output** (CD-105/CS-046): `displayWelcome()` in `logger.ts` now shows an Aliases line listing all 7 short forms; tip text updated to reference per-command `--help`; `.addHelpText('after', ...)` added to `cli.ts` printing aliases table and per-command options note.

## [1.6.0] - 2026-03-17

### Added

- **`security/` subfolder generated during `specpilot init`** (CD-103/CS-033): `generateAll()` in `specFileGenerator.ts` now creates `security/threat-model.md` and `security/security-decisions.md` starter templates with YAML front-matter and ADR-style placeholder sections; `security/` mkdir added to `specGenerator.ts` subfolders; dry-run list in `init.ts` updated (+3 entries); `specTreePrinter.ts` updated with 2 new entries; 2 new tests added (96 total).

## [1.5.1] - 2026-03-16

### Added

- **Rename `specify` command to `refine`** (CD-102/CS-043): `src/commands/specify.ts` renamed to `src/commands/refine.ts`; exported function renamed `specifyCommand` → `refineCommand`; interface `SpecifyOptions` → `RefineOptions`; command registered as `refine` (alias `ref`) in `cli.ts` with updated description; welcome screen, generated `docs.md` template, README, `docs/GUIDE.md`, and all `.specs/` reference files updated to use `refine`.
- **Post-init `.specs/` tree display** (CD-101/CS-041): After `specpilot init` and `specpilot add-specs` success, the generated `.specs/` folder is now displayed as a tree with one-line descriptions for each file. Shared helper `src/utils/specTreePrinter.ts` provides hardcoded `SPEC_ENTRIES` list and `getSpecTreeLines(specsName)` function; called from `Logger.displayInitSuccess()` in `logger.ts`.
- **`specpilot init --dry-run` flag** (CD-100/CS-034): `initCommand()` now accepts `--dry-run`; when set, skips all interactive prompts and file creation — prints the full list of files and directories that would be created (14 files, 9 dirs) and exits cleanly without writing anything. Option registered in `cli.ts`.
- **Archive guidance in generated `prompts.md`** (CD-099/CS-031): `generatePromptsMd()` in `specFileGenerator.ts` now includes a `## Archive Policy` section instructing users to run `specpilot archive` when the file exceeds 300 lines; explains that older entries move to `prompts-archive.md` automatically and `--dry-run` is available; no stub file generated during init.
- **`specpilot archive` command** (CD-098/CS-038): New `SpecArchiver` class (`src/utils/specArchiver.ts`) archives `development/prompts.md` when > 300 lines (moves older entries to `prompts-archive.md`) and `planning/tasks.md` Completed section when > 150 lines (moves to `tasks-archive.md`); archived blocks are appended with a timestamped header; `--dry-run` flag previews changes without writing; command registered in `cli.ts` with alias `ar`; welcome screen updated.
- **`specpilot validate` stale-date warnings** (CD-096/CS-029): `validateStaleDates()` added to `SpecValidator` — warns when any `.md` spec file has a `lastUpdated` front-matter field older than 90 days.
- **`specpilot validate` line-limit warnings** (CD-096/CS-029): `validateLineLimits()` added to `SpecValidator` — warns when `development/prompts.md` exceeds 300 lines or the `## Completed` section of `planning/tasks.md` exceeds 150 lines, with a hint to run `specpilot archive`.
- **Jest types added to `tsconfig.json`** (CD-096): Added `"jest"` to the `types` array so `ts-jest` can resolve `describe`/`it`/`expect` globals in test files.

### Fixed

- **`specpilot validate` crash on nested `rules` in `project.yaml`** (CD-097): `flattenRules()` helper added to `SpecValidator` — flattens nested `critical`/`process`/`preferences` rule sub-arrays into a single list before mandate checks; fixes `rules.some is not a function` error and the spurious "should have a rules section" warning.

- **`## Assumptions` section added to generated `requirements.md`** (CD-093/CS-027): `generateRequirementsMd()` in `specFileGenerator.ts` now includes a labelled `## Assumptions` section with 3 placeholder items and a reviewer note; placed before `## Cross-References`.
- **`## Assumptions` section added to generated `architecture.md`** (CD-094/CS-028): `getArchitectureTemplate()` in `templateEngine.ts` now appends a `## Assumptions` section with 3 placeholder items and a reviewer note; placed after `## Monitoring and Observability`.
- **`.specs/security/` folder added** (CD-095/CS-020): New `threat-model.md` documents 3 threats — path traversal [SEC-002.1], template injection [SEC-002.2], supply chain [SEC-002.3] — with impact/likelihood/mitigation tables. New `security-decisions.md` records 4 ADR-style decisions (allowlist regex, no network calls, Handlebars auto-escaping, minimal dependencies). Updated `architecture.md` (v1.7, ARCH-004.13) and `docs.md` (v1.4, `security/` added to protected structure).

### Fixed

(CD-089/CS-042): TypeScript frameworks now lists React, Express, Next.js, Nest.js, Vue, Angular (removed non-existent CLI entry); JavaScript section corrected to React + Express only with a note that no framework prompt is shown; Python section corrected to FastAPI, Django, Flask, Streamlit (removed `Data Science` which was not a valid framework value); `specify` command signature changed from `<desc>` to `[desc]` to reflect optional argument.

- **Welcome screen missing commands fixed** (CD-090): `migrate` and `specify` added to hardcoded Available Commands list in `displayWelcome()` in `logger.ts`; fixed missing space in `add-specs` entry; commands now listed in logical usage order with consistent column alignment.
- **README Project Structure expanded** (CD-091): Tree now shows all 10 generated files with inline descriptions; redundant `### Key Files` bullet list removed.
- **Cross-document doc audit** (CD-092): `docs/GUIDE.md` Project Structure tree updated to match README (alphabetical folders, all 10 files, `copilot-instructions.md` note added); `docs/GUIDE.md` framework tables corrected (TypeScript: added Nest.js/Vue/Angular, removed CLI; JavaScript: React+Express only with note; Python: replaced `Data Science` with Flask and Streamlit); `.specs/development/docs.md` pre-commit checklist and Protected Structure section now reference `.github/copilot-instructions.md`.

## [1.5.0] - 2026-03-08

### Changed

- **`project/requirements.md` rewritten to v1.3** (CD-080): Restructured into sub-sections (REQ-002.A–F). Added `specify` command with diff/confirmation [REQ-002.A.6], project context prompts during `init` [REQ-002.B.1], `--no-prompts` flag [REQ-002.B.6], IDE settings generation for VSCode/Cursor/Windsurf/Kiro/Antigravity [REQ-002.E.2], cloud agent config for Cowork/Codex [REQ-002.E.3], dual onboarding prompts [REQ-002.F.4], new `## Assumptions [REQ-004]` section, path-injection NFR [REQ-003.4].
- **`prompts.md` archived and trimmed** (CD-081): Manually archived `prompts.md` (447 lines) to new `prompts-archive.md`; active file trimmed to 56 lines; 300-line Archive Policy section added; `tasks.md` Completed header updated with 150-line limit guidance.
- **`architecture.md` Assumptions section added** (CD-082): New `## Assumptions [ARCH-007]` section (v1.5 → v1.6) — Node.js ≥16 + CommonJS [ARCH-007.1], cross-platform paths [ARCH-007.2], offline-only [ARCH-007.3], single root [ARCH-007.4], write access [ARCH-007.5], tsc to dist/ [ARCH-007.6], no global state [ARCH-007.7].
- **CS-022 and CS-030 closed as won't do** (CD-083/084): `status: active` on all files adds no value since all files are currently active; field will be used organically when files become deprecated or archived.
- **“Read before describe” mandate added** (CD-085/CS-039): Added critical mandate to `copilot-instructions.md`, live `project.yaml`, and generated `project.yaml` template in `templateEngine.ts` — AI must never describe or quote file contents without first reading the file via a tool call; if not read, must say so explicitly.
- **"Never implement unless asked" mandate added** (CD-086/CS-040): Added as critical rule #7 to `copilot-instructions.md`, live `project.yaml`, and generated `project.yaml` template in `templateEngine.ts` — AI must not write code or make file changes unless developer explicitly asks; if next step seems obvious, ask first.
- **Generated `api.yaml` is now a dual-section template** (CD-087/CS-023): `generateApiYaml()` in `specFileGenerator.ts` rewritten to produce a generic spec with both a `cli:` section and an OpenAPI 3.0.3 `paths:` section; each section is preceded by a comment instructing the user to remove whichever does not apply; replaces the previous minimal OpenAPI-only stub.
- **Generated `api.yaml` expanded to three-option template** (CD-088): Added OPTION C (GraphQL) with `endpoint`, `queries`, and `mutations` stubs; added top-level `project` and `version` fields; OPTION A (REST API), OPTION B (CLI), OPTION C (GraphQL) — each labelled and independently removable.

### Added

- **`.github/copilot-instructions.md` generation** (CD-076): New `generateCopilotInstructions()` in `ideConfigGenerator.ts`; called from `specGenerator.ts` unconditionally for every `specpilot init` regardless of IDE choice; contains project name/stack, 5 critical mandates, process mandates, and a Re-Anchor note; 1 new test added (73 total)
- **Re-Anchor Prompt in generated `prompts.md`** (CD-077): `## Re-Anchor Prompt` section added to `generatePromptsMd()` template — a ready-to-paste prompt that re-establishes all critical rules for AI agents mid-session (triggered when session > 1 hour / > 20 exchanges)

### Changed

- **Tiered `project.yaml` rules** (CD-074): Generated `project.yaml` rules restructured from flat list into three tiers: 🔴 critical (git/deploy gates, .specs immutability, proactive spec-update), 🟡 process (spec-first, context, tracking, prompts), 🟢 preferences (best practices, TDD, semver). npm-specific deploy mandate replaced with generic "Never deploy, publish, or release."
- **`docs.md` template corrected** (CD-073): `generateDocsMd()` rewritten with correct front-matter schema and CLI subcommands (`list`, `validate`, `migrate`, `specify`)

### Removed

- **`project/project-plan.md` removed from generated `.specs/` structure** (CS-024):
  - `generateProjectPlanMd()` removed from `specFileGenerator.ts`
  - File no longer generated during `specpilot init` or `specpilot add-specs`
  - Removed from `specValidator.ts` required files list (9 required files, down from 10)
  - Removed cross-reference validation rule for `project-plan.md`
- **`blessed` dependency removed** (FIX-001): Unused terminal UI library removed from `package.json`
- **`TemplateRegistry` class removed** (FIX-013): Template catalog inlined as static `TEMPLATES` constant in `list.ts`; empty `src/templates/` directory deleted
- **`spec-update-template.md` generation removed** (FIX-015): Removed `generateSpecUpdateTemplateMd()` and its call from `specFileGenerator.ts`

### Added

- **ESLint linting** (FIX-010): Added `@typescript-eslint/parser` and `@typescript-eslint/eslint-plugin`; created `.eslintrc.json`; updated `lint` script in `package.json`
- **72 tests across 5 suites** (FIX-014): Added `specValidator.test.ts` (17), `projectMigrator.test.ts` (11), `projectDetector.test.ts` (17), `templateEngine.test.ts` (24); total now 72
- **Diff preview and confirmation for `specify` command** (FIX-019): Collects all pending changes, shows line-level diff, prompts for confirmation before writing; `--no-prompts` flag skips confirmation
- **Dual onboarding prompts** (FIX-018): `init` (new project) bakes 4 context-question answers into a planning-focused prompt; `add-specs` (existing project) uses a codebase-analysis prompt
- **`src/utils/frameworks.ts`** (FIX-006): Extracted shared `getFrameworksForLanguage()` utility from duplicated code across `init.ts` and `add-specs.ts`

### Changed

- **`roadmap.md` template expanded** (CS-024): Merged charter content (objectives, success criteria, risks) from removed `project-plan.md` into `roadmap.md`
- **`agentConfigGenerator.ts`** (CS-024): Codex Instructions template updated to reference `planning/roadmap.md` instead of `project/project-plan.md`
- **`specGenerator.ts` refactored into 4 files** (FIX-011): Split 1,298-line file into `specFileGenerator.ts` (642 lines), `ideConfigGenerator.ts` (137 lines), `agentConfigGenerator.ts` (238 lines); `specGenerator.ts` is now an 81-line coordinator
- **IDE settings deduplicated** (FIX-012): Single `getBaseSettings()` + per-IDE `IDE_OVERRIDES` map in `ideConfigGenerator.ts`; all IDE-specific override keys marked `// ASPIRATIONAL`
- **`tasks.md` template updated** (CS-032): Generated file now uses `BL-###` / `CS-###` / `CD-###` ID convention with numbered list format, ID stability notes, and archive guidance

### Fixed

- **`lowercase` Handlebars helper** (FIX-002): Was calling `str.slice(1)` instead of `str.toLowerCase()`
- **Hardcoded version string in `logger.ts`** (FIX-003): Welcome screen now reads version dynamically from `package.json`
- **Hardcoded `lastUpdated` date in spec generator** (FIX-004): Now uses `new Date().toISOString().split('T')[0]` instead of a static date
- **Unused `Command` imports** (FIX-005): Removed from all 6 command files (`init.ts`, `validate.ts`, `migrate.ts`, `list.ts`, `specify.ts`, `add-specs.ts`)
- **Project name validation** (FIX-007): Replaced denylist with allowlist regex `^[a-zA-Z0-9][a-zA-Z0-9._-]*$` to prevent Handlebars template injection
- **Migration file paths** (FIX-008): Corrected subfolder paths in `projectMigrator.ts` (e.g. `architecture/architecture.md`, `project/requirements.md`)
- **Duplicate `[1.2.2]` CHANGELOG entries** (FIX-009): Merged into single entry

## [1.4.0] - 2026-02-07

### Added

- **IDE Workspace Settings Generation** (CS-008): Complete support for 5 AI-first code editors
  - VSCode configuration with Copilot integration settings
  - Cursor IDE settings with cursor-specific AI context configuration
  - Windsurf IDE workspace settings with windsurf-specific AI features
  - Kiro IDE configuration with kiro-specific context awareness
  - Antigravity IDE settings with antigravity-specific AI integration
  - IDE selection prompt during project initialization
  - Automatic generation of IDE-specific workspace folders for code and .specs
  - IDE-specific `extensions.json` with workspace recommendations
  - Workspace folder configuration for seamless .specs integration in AI context

### Changed

- Enhanced project initialization to prompt user for preferred AI IDE
- Improved spec generator with IDE-specific configuration routing

## [1.3.0] - 2025-11-07

### Added

- **Gemini-Style Graphical CLI Interface**: Complete visual overhaul with ASCII art logos
  - Added `blessed` dependency for advanced terminal UI capabilities
  - Implemented comprehensive logo display system in `logger.ts`
  - Added ASCII art SpecPilot logo with vertical layout for professional presentation
  - Integrated logos across all CLI commands (init, validate, list, migrate, specify, add-specs)
  - Strategic logo placement before prompts and results for enhanced user experience

### Changed

- **CLI User Experience**: Upgraded from basic text output to branded, graphical interface
  - All commands now display SpecPilot logo before key interactions
  - Improved visual consistency across the entire CLI application
  - Enhanced professional appearance similar to Gemini Code interface

### Fixed

- **Package.json Formatting**: Added missing newline at end of file for proper formatting

## [1.2.2] - 2025-10-27

### Added

- Initial release of SpecPilot SDD CLI
- **Core Commands**:
  - `specpilot <project>` - Initialize new SDD projects
  - `specpilot validate` - Validate specifications and mandates
  - `specpilot migrate` - Migrate from complex to simplified structure
  - `specpilot list` - Show available templates
- **Template System**:
  - TypeScript templates (Generic, React, Express, Next.js, CLI)
  - Python templates (Generic, FastAPI, Django, Data Science)
  - Java templates (Generic, Spring Boot)
  - Framework-specific content generation

- **Specification Files Generation**:
  - Simplified 8-file `.specs/` structure
  - `project.yaml` - Configuration + rules + AI context
  - `architecture.md` - Architecture decisions + patterns
  - `requirements.md` - Functional/non-functional requirements
  - `api.yaml` - OpenAPI specifications
  - `tests.md` - Test strategy + coverage plans
  - `tasks.md` - Task tracking (backlog/sprint/completed)
  - `context.md` - Development memory + learnings
  - `prompts.md` - **MANDATED** AI interaction tracking
  - `docs.md` - Development guidelines + deployment

- **Key Features**:
  - Automatic prompt tracking mandate enforcement
  - Migration from complex to simplified structures
  - Validation with auto-fix capabilities
  - Comprehensive template system
  - Production-ready project initialization

### Technical Details

- Built with TypeScript and Node.js
- Uses Commander.js for CLI functionality
- Handlebars for templating
- Comprehensive test suite with Jest
- NPM-ready packaging

### Breaking Changes

- None (initial release)

### Fixed

- **Specify Command**: Fixed file path references to use correct subfolder structure
  - Updated project.yaml path from `.specs/project.yaml` to `.specs/project/project.yaml`
  - Updated requirements.md path to `.specs/project/requirements.md`
  - Updated context.md path to `.specs/development/context.md`
  - Updated prompts.md path to `.specs/development/prompts.md`
  - Resolves "project.yaml not found" error when running specify in valid projects
- **CS-012**: Enhanced migrate command with better error messages and guidance
  - Added migration necessity detection to prevent confusion
  - Provides helpful suggestions when migrate is used incorrectly
  - Detects when target structure already exists
  - Clear documentation on when to use init vs add-specs vs migrate

### Changed

- **Documentation**: Updated CHANGELOG.md with missing version entries (1.2.1, 1.2.0, 1.1.4)
- **README**: Fixed unclosed code block causing rendering issues in documentation

## [1.2.1] - 2025-10-26

### Added

- **AI Onboarding Enhancement**: Comprehensive AI onboarding prompt in generated `.specs/prompts.md`
- **Project Documentation**: Added `.specs/README.md` with detailed onboarding guidance for AI assistants
- **Enhanced CLI Messages**: Improved success messages with detailed next steps and project information

### Changed

- **Onboarding Experience**: CLI now provides comprehensive guidance for new users and AI assistants
- **Documentation**: Enhanced project specs with operational mandates and AI interaction guidelines

### Fixed

- **README.md Rendering**: Fixed unclosed code block causing rendering issues in documentation

## [1.2.0] - 2025-10-26

### Added

- **AI Onboarding Prompt**: Standardized AI onboarding prompt added to all generated `.specs/prompts.md` files
- **Enhanced Project Guidance**: Improved CLI success messages with detailed next steps for specification-driven development

### Changed

- **Onboarding Process**: Streamlined first-time user experience with comprehensive AI assistant guidance
- **Documentation Standards**: Updated all generated specs to include AI interaction best practices

## [1.1.4] - 2025-10-25

### Added

- **Project Onboarding Documentation**: Added `.specs/README.md` with comprehensive AI prompt guidance
- **Enhanced AI Integration**: Improved prompts.md with standardized onboarding content for AI assistants

### Changed

- **CLI Success Messages**: Enhanced with detailed next steps and project structure guidance
- **Documentation**: Improved AI assistant integration documentation

## [1.1.3] - 2025-10-18

### Added

- **CS-010**: JavaScript language support - Added JavaScript templates and detection for Node.js projects
- **AI Onboarding**: Added AI onboarding prompt to prompts.md for new projects
- **CS-011**: Enhanced folder structure display - Architecture.md now shows nested directory trees instead of flat lists

### Changed

- **Project Detection**: Improved language detection to distinguish between TypeScript and JavaScript projects
- **Template Engine**: Added JavaScript-specific templates alongside existing TypeScript templates

### Fixed

- **Architecture Display**: Folder structures now display as proper nested trees with indentation
- **Language Support**: JavaScript projects are now properly detected and templated

## [1.1.2] - 2025-10-12

### Added

- **CS-004**: Existing .specs folder detection - Prevents duplicate project initialization with informative error messages
- **CS-005**: Developer name prompting - Prompts for developer name during init and replaces "Your Name" placeholders in generated specs
- **CS-009**: Enhanced `add-specs` command - Adds .specs folder to existing projects with intelligent codebase analysis
- **Project Detector**: Auto-detects language/framework from package.json, requirements.txt, setup.py, pyproject.toml
- **Code Analyzer**: Scans codebase for TODOs/FIXMEs, analyzes tests, extracts architecture information
- **Codebase Analysis**: Automatic TODO/FIXME parsing with line numbers and file locations
- **Test Detection**: Identifies test frameworks (Jest, Pytest, Mocha, etc.) and counts test cases
- **Architecture Extraction**: Analyzes project structure, components, and file types

### Changed

- **Git Mandates**: Added project rules requiring developer prompts for all git commit/push operations
- **Init Command**: Now prompts for developer name and displays existing project info if .specs already exists
- **CLI Commands**: Added `add-specs` command (alias: `add`) with options for --no-analysis and --deep-analysis
- **Project Detection**: Defaults to TypeScript for Node.js projects when language cannot be explicitly determined

### Fixed

- Existing project initialization now provides helpful next steps instead of silently failing
- Developer attribution in generated spec files now uses actual developer name
- Language detection improved for JavaScript/TypeScript projects

### Technical Details

- New utilities: `projectDetector.ts`, `codeAnalyzer.ts`
- New command: `src/commands/add-specs.ts`
- Analysis features: TODO parsing, test framework detection, component extraction
- Smart directory exclusion: node_modules, dist, .git, **pycache**, venv

## [1.1.1] - 2025-10-11

### Added

- **CS-009**: Comprehensive metadata conventions and stable ID system
- YAML front-matter metadata headers for all spec files
- Stable ID format for sections and items (REQ-001, ARCH-002, etc.)
- Enhanced spec validation with cross-reference checking
- Complete `.specs/` subfolder structure (project/, architecture/, planning/, quality/, development/)
- Comprehensive documentation in `.specs/development/docs.md`

### Changed

- **README**: Added table of contents, prerequisites, and improved examples
- **Validator**: Updated to handle subfolder structure and validate metadata
- **Templates**: Aligned with current TypeScript/Python support
- **Documentation**: Removed references to unsupported features

### Fixed

- Cross-references now use correct subfolder paths
- Validation properly detects missing files in subfolder structure
- Command examples updated to match actual CLI interface
