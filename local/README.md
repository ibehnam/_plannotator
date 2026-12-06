# local/: this fork's own build

`mine` is Plannotator's newest release with these commits on it, in order:

1. This directory: the build tooling, never offered upstream.
2. **A highlight covers its whole selection** (`bridge-script.ts`). The bridge painted only the first
   48 client rects of a selection, so a selection over many text runs (a PDF paragraph whose
   citations split its lines) stopped short of its end. The screen now bounds the work, never the
   selection.
3. **A text selection keeps its position** (`html-anchor.ts`, the bridge, `useHtmlAnnotation.ts`):
   the element a selection starts in and its character offsets are saved with the annotation, so a
   quote that occurs more than once is restored on its own occurrence, not the first.
4. **The position is exported** (`parser.ts`): one line after the comment,
   ``- **selection** `#p8-37` chars 12-16``. An annotation without a position exports as before.
5. That line, described in `docs/agent-guides/guides-and-shared-ui.md` (its own commit, so a
   conflict there can be skipped).
6. **Linked documents are history entries** (`packages/editor/hooks/useDocumentHistory.ts`, App):
   each document the reviewer opens is an entry of the tab's history, addressed by its path below
   the reviewed file's folder (else `/?doc=`), so the browser's Back and Forward, a reload and a
   pasted address reach the review's pages.
7. **A page's storage lasts the review** (`frameStorage.ts`, HtmlViewer's `frameStorage`, the
   sandbox shim): a page's localStorage and sessionStorage are kept in the review tab's own
   sessionStorage and seed every later page (md2web's theme).
8. **A page's own history calls move the review's history** (HtmlViewer's `onPageHistory`, the
   shim, the link guard): a page's own Back works for a person's click in it, one step at a time,
   never out of the review.
9. **A linked HTML page has no size cap** (`reference-handlers.ts`), as the reviewed one has none.
10. **Back and Forward, named** (`HistorySteps.tsx`, DocBadges, TableOfContents,
    HtmlSurfaceControls, the compact menu), beside the jump to the root, which names the root.
11. **A page open leaves the sidebar alone**, so Wide and Focus survive moving between pages.
12. **Wide and Focus are remembered** for the next review (`annotateViewChoice`, a cookie).
13. **No block outline on a page open**: Vim's BLOCK starts on the first key (`useVimSelection`,
    the bridge's `focus-vim`).
14. Those, described in the agent guides (its own commit, as 5).
15. **An HTML page opens in Interact** (App's `htmlAnnotateArmed`): its own controls answer the
    first click, and `Mod+Shift+A` arms Annotate. *Superseded by 23.*
16. That, described in the agent guides (its own commit, as 5).
17. **Escape closes a composer opened over an HTML page, wherever focus is** (the bridge's
    `set-host-overlay` and `overlay-escape`; `release-focus` as the composer opens). *Its key path is
    superseded by 25 and 26; `release-focus` stays.*
18. **The done screen's tab closes after a review that followed links** (`packages/server/close-tab.ts`:
    the server closes it through the browser's AppleScript on macOS).
19. **An HTML page takes Markdown's annotation modes** (`utils/annotationModes`): the toolstrip above
    the page, Markup, Comment, Redline and Label with Shift+1 to 4, Delete and the label picker; a
    pinned element opens the composer in Markup. *Its `mode-key` path is superseded by 25 and 26.*
20. Those, described in the agent guides (its own commit, as 5).
21. **Escape closes a visible composer with focus on the app's body** (HtmlViewer's composer rung),
    as after a click back into an HTML page; described with 17 in the agent guides.
22. **Mod+Enter is the header's primary** (App's `primaryAvailable`, read by the header, the compact
    rows and the key): with a linked page open, annotate's Done sends, as the header shows it.
23. **Select and Pinpoint are one remembered choice on every surface** (`utils/inputMethod`, one
    cookie): an HTML or live-app page is armed in Pinpoint; the toolstrip, the compact control, the
    Alt keys and `Mod+Shift+A` (Markdown too) set it, and Escape never does; no header pen, no
    "Annotate page".
24. **The Escape that closes a draft over an HTML page is used** (the bridge): one Escape, one rung.
25. **A key pressed in an HTML page is the review's too** (the link guard's keys, HtmlViewer's
    `forwardPageKeys`, `bindingDescriptor`, `pageKeyClaims`): the surface's Cmd chords, and Escape
    while an overlay is open, are taken before the page; every other key the page did not use
    follows; each runs the app's own handler, as on Markdown. The Inbox and live apps keep upstream's.
26. **Patch 17's and 19's key messages retired**: the page's Escape and Shift+1 to 4 come through
    the link guard.
27. **The done screen's tab closes whatever opened it** (`close-tab.ts`'s held request and
    `settleSession`, `useAutoClose`'s early ask): a tab that cannot close itself asks the server as
    the done screen appears, the server closes it when the countdown ends and stays up for it; the
    browsers are checked at once, and a timeout or an ended session says so. The Pi extension's
    servers route `/api/close-tab` to the same handler (vendored), as upstream's route parity asks.
28. Those, described in the agent guides (its own commit, as 5).
29. **Only a lone Alt switches Select and Pinpoint** (`hooks/useInputMethodSwitch`): Alt with Cmd, Ctrl
    or Shift held, or with another key while it is down, is a chord (a Hyper key's Escape, Alt+1); a
    tap's revert outlives renders, so taps never leave Pinpoint stuck.
30. **The done screen names no agent** (`CompletionOverlay`, both apps' subtitles): what was sent back,
    or that nothing was, and that the tab can close.
31. Those, described in the agent guides (its own commit, as 5).
32. **A Place of Mind, a theme** (`themes/a-place-of-mind.css`, the registry, `syntaxTheme`): aplaceofmind.com's
    Blueberry Mango (dark) and its warm light scheme, JuliaMono for code, One Dark Pro and One Light for its code
    colours. Its secondary is a second accent, the site's keyword orchid, as in Plannotator's own theme: the toolstrip
    draws Markup's hover in it, which a surface secondary made near-invisible (`themeContrast.test.ts` guards it).
33. **Back and Forward give each page its place** (`useDocumentHistory`'s `plannotatorPlace`, the bridge's
    `page-place` and `restore-place`, HtmlViewer's `onPagePlace` and `initialPlace`, `useLinkedDoc.restoreScrollAnchor`):
    each history entry keeps where the reader was on its page (an HTML page's own scroll in its frame, a drawn page's
    first block in view), written as the reader moves and before another page opens, and given back on Back, Forward
    and a reload; two entries of one page keep a place each.
34. That, described in the agent guides (its own commit, as 5).
35. **With plan review off, a review gate may ask for one plan's review** (`apps/hook/server/plan-review-gate.ts`,
    the plan hook in `index.ts`): where the person's own `PLANNOTATOR_PLAN_REVIEW` (or `planReview`) turns plan
    review off, the `ExitPlanMode` permission request runs `PLANNOTATOR_PLAN_REVIEW_GATE` with `/bin/sh -c`, the
    hook event on its stdin. Exit 0 within 5 s opens the classic review; anything else gives no decision, as
    upstream does, and with no gate nothing runs. A host's own plan card never asks it. Its suites also keep the one
    upstream behaviour it needs: with plan review off, the mod passes `ExitPlanMode` on.
36. That, described in the agent guides (`environment.md`, its own commit, as 5).
37. **The display name is AGY** (`INBOX_AGENT_LABELS`, `packages/core/agents.ts`, `GuideViewer`, `harnesses.ts`, the
    server, inbox, install-script, marketing and agent-guide text, the README, and the tests that assert it): Google
    renamed Gemini CLI to AGY, so every label and line of prose that said "Gemini CLI" says "AGY". The origin id
    `gemini-cli`, the `gemini` command, `apps/gemini`, `~/.gemini` and the env var names stay. Text that explains the
    old integration's mechanics (the `BeforeTool` hook, `exit_plan_mode`, the policy file, the memory section, the
    version bounds) says "the pre-rebrand Gemini CLI's", because AGY has none of them. The mobile contract's
    `Words.swift` and `words.json` follow the labels (`bun scripts/mobile/words.ts`, checked by `--check` and
    `scripts/mobile/check.ts`); `feedbackSearch.data.json` keeps its two GitHub titles.
38. **The `plannotator-last` skill names AGY's way** (`apps/skills/claude/plannotator-last/SKILL.md`; doc-only): one
    paragraph above its command: in agy, `plannotator last` cannot read the session; the agent runs the tmux annotate
    plugin's `annotate-last` through `run_command` (`NotificationTimeoutSeconds` 1800, `WaitMsBeforeAsync` 10000), ends
    its turn, and AGY backgrounds the command and hands its output over when the person submits.
39. **AGY is detected by its own markers** (`apps/hook/server/detect-origin.ts`): AGY 1.5.18 sets no `GEMINI_CLI`; in the
    commands it runs it sets `ANTIGRAVITY_AGENT=1` and `ANTIGRAVITY_CONVERSATION_ID`, and a hook process gets only the
    second. Either one, or `GEMINI_CLI` (the pre-rebrand Gemini CLI's), gives `gemini-cli`, in the chain's old place;
    `PLANNOTATOR_ORIGIN` still wins, and no marker is `claude-code` as before.
40. That, described in the agent guides (`environment.md`, its own commit, as 5).
41. **A comment keeps its highlight across page scroll or click, and markers stay small and translucent**
    (`bridge-script.ts`, `useHtmlAnnotation.ts`): an open composer or label picker snapshots its selection
    target and sends it on `create-mark`, and the bridge stashes a selection cleared by scrolling out of
    view or clicking in the page (falling back to `restoreAnnotation` when nodes changed), so saving after
    roaming a PDF still highlights the selected runs; `.pn-marker` shrinks from 25 px to 16 px (`12 px`
    edge inset, superscript offset on ranges) with translucent fill (`0.28` at rest, `0.45` when selected
    or hovered) so text beneath stays readable.
42. **Content-only zoom, non-overlapping comment popover, Tab preset cycling, instant highlight commit, and above-highlight markers**
    (`contentZoom.ts`, `commentPresets.ts`, `comment-presets.ts`, `CommentPopover.tsx`, `Viewer.tsx`,
    `HtmlViewer.tsx`, `useHtmlAnnotation.ts`, `bridge-script.ts`, `App.tsx`, server `/api/plan`):
    intercepts `Cmd+=`/`Cmd+-`/`Cmd+0` and trackpad pinch (`wheel` with `ctrlKey`) in both parent and
    iframe to zoom only the document surface (`--pn-zoom` on PDF renders, `body.style.zoom` on general
    HTML, `article.style.zoom` on Markdown/text) while keeping chrome and popups at 100%; sizes the HTML
    selection anchor to its full bounding box and uses union mark rects + side-margin fallback so
    `CommentPopover` never covers selected text; loads `PLANNOTATOR_PRESETS_FILE` YAML presets into
    `CommentPopover` for `Tab`/`Shift+Tab` and stepper cycling (inserting `instruction || label`); skips
    smooth `scroll-to` / 2 s blue focus cover on freshly created marks and reuses `pendingRange` directly
    so highlights paint immediately on `Cmd+Enter`; places range markers (`14 px`) strictly above the
    highlight's top-right edge (`translate(-100%, -100%)` at `last.top`) and spreads colliding markers
    horizontally (`16 px` step across each row band) so adjacent labels never overlap.
43. **Click a placed marker to edit inline, PDF page indicator, and compact top bars** (`bridge-script.ts`,
    `useHtmlAnnotation.ts`, `HtmlViewer.tsx`, `CommentPopover.tsx`, `AnnotationToolstrip.tsx`,
    `AppHeader.tsx`, `App.tsx`): clicking a `.pn-marker` button on an HTML/PDF page posts `mark-edit`
    (carrying the annotation's anchor rect) ahead of `mark-click`, opening `CommentPopover` pre-filled
    with the annotation's text and attachments, focused in the textarea (releasing iframe focus),
    skipping `scroll-to` so the page stays put, and tracking scroll/zoom via `track-mark-rect` /
    `mark-rect`; `Cmd+Enter` saves via `onEditAnnotation`, and `Escape` (from the textarea, popover
    controls, or parent/iframe capture rungs) discards edits without writing a draft. Paginated PDF
    renders emit `page-number` (`{ current, total }`) on load, scroll, resize, and zoom so the HTML
    toolstrip displays `Page N / M` dead-center between the toolstrip and zoom controls; desktop
    `AppHeader` (`h-9`) and compact `AnnotationToolstrip` (`h-6`) tighten both top bars for more
    content space.
44. **Delete from inline marker edit popover and avoid double focus-highlight** (`CommentPopover.tsx`,
    `useHtmlAnnotation.ts`, `HtmlViewer.tsx`, `App.tsx`): `CommentPopover` takes an optional `onDelete`
    action wired by `HtmlViewer` to `onDeleteAnnotation` (removing the highlight via `remove-mark` and
    recording undo history); `mark-edit` no longer posts `focus-mark`, so clicking a marker never stacks
    a persistent `.pn-hl-focus` glow on top of `.pn-hl-comment`.
45. **Clean comment highlights without bottom underline** (`bridge-script.ts`, `theme.css`): removes the
    `border-bottom: 2px solid ...` underline from `.pn-hl-comment`, `PRINT_HL_COMMENT`, and
    `.annotation-highlight.comment` so comment highlights paint a clean translucent fill only.
46. **Merge adjacent same-line highlight rects on PDF pages** (`bridge-script.ts`): merges touching or
    overlapping client rects on the same visual line in `rangeClientRects` on PDF renders
    (`data-pn-pdf-zoom`) so word-level PDF text-layer spans paint as one seamless bar per line without
    rounded corner notches or doubled-alpha overlap seams, while keeping distinct lines, column gutters,
    and general HTML highlight rects untouched.
47. **Rounded-square marker badges and lossless JSON / Markdown notes import-export**
    (`bridge-script.ts`, `notesExchange.ts`, `ExportModal.tsx`, `ImportModal.tsx`, `PlanHeaderMenu.tsx`,
    `AppHeader.tsx`, `App.tsx`): replaces the speech-bubble `.pn-marker-icon` SVG with a centered
    rounded-square badge (`viewBox="0 0 24 24"`, no tail); adds lossless `plannotator-notes` v1 JSON
    export alongside existing Markdown export (with document-derived filenames) and an always-available
    Import Notes flow (Options menu + Export modal, not gated on `sharingEnabled`) that imports both
    `.json` and `.md` exports (file upload, drag-and-drop, or paste; Merge or Replace), immediately
    restoring highlights, badge numbers, and drafts on PDF/HTML and Markdown documents.

`main` mirrors `upstream/main` and is never committed to.

## The patch guard

Each code patch has a suite that fails without it (audit of 2026-11-24, `mine` at `b0457d956`, on the
build host, no binary build; `mine` itself: 398 and 493 pass, 0 fail). "Without": the patch's non-test
changes reverse-applied on `mine`, the test files and `tests/dom-test-list.txt` kept, every listed suite
run. "Before": where a later patch changed the same lines, `mine` at the patch's parent with the test
files and the DOM list as the patch left them, its own suites run. Every suite below is in `suites`.

| Patch | Commit | Check | Suites that fail |
|---|---|---|---|
| 2 | `32acfe96b` | without | `srcdoc` |
| 3 | `ebdf797d6` | before | `html-anchor`, `HtmlViewer.reopenComment`, `htmlPinpointProtocol`, `srcdoc` |
| 4 | `4fed86158` | without | `parser` |
| 6 | `0a6fdc22d` | before | `useDocumentHistory` |
| 7 | `cf3dea5d2` | before | `frameStorage`, `HtmlViewer.frameHost`, `sandboxShim` |
| 8 | `ab17966f8` | before | `HtmlViewer.frameHost`, `linkGuard`, `sandboxShim` |
| 9 | `88880f01a` | without | `reference-handlers` |
| 10 | `9c676fb00` | before | `App.bundleBackScroll`, `DocBadges` (then the run hung, 900 s) |
| 11 | `e06db1b92` | without | `App.annotateView` |
| 12 | `45d064aad` | without | `App.annotateView` |
| 13 | `cbf9b3942` | without | `Viewer.vimMode.integration`, `srcdoc`, `useVimSelection` |
| 15 | `a79f4c898` | before | `App.htmlChrome` (superseded by 23, whose suites guard it now) |
| 17 | `248f56145` | before | `htmlPinpointProtocol`, `srcdoc` |
| 18 | `0b2fe5abb` | before | `close-tab`, `useAutoClose` |
| 19 | `077d2f42e` | before | `App.htmlChrome`, `htmlPinpointProtocol`, `srcdoc`, `annotationModes` |
| 21 | `91a8bfda9` | before | `htmlPinpointProtocol` |
| 22 | `d7eed5144` | without | `App.decisionControl` |
| 23 | `6f65860b9` | before | `App.htmlChrome`, `inputMethod` |
| 24 | `03559c468` | without | `srcdoc` |
| 25 | `c141183c5` | before | `App.htmlChrome`, `htmlPinpointProtocol`, `linkGuard`, `shortcuts` |
| 26 | `29038a7ed` | without | `srcdoc` |
| 27 | `5446db3ee` | before | `annotate-command`, `close-tab`, `useAutoClose` |
| 29 | `192045c2b` | without | `App.htmlChrome`, `useInputMethodSwitch` |
| 30 | `2fc423eaa` | without | `App.decisionControl`, `useAutoClose` |
| 32 | `0866429ab` with `2ba5b4036` | without | `themeContrast` |
| 32 (secondary) | `2ba5b4036` | without | `themeContrast` |
| 33 | `58015139f` | without | `useDocumentHistory`, `HtmlViewer.frameScale`, `HtmlViewer.pagePlace`, `bridgePagePlace` |
| 35 | `5d2c81a43` | without | `apps/hook/server/plan-review-gate` |
| 37 | `a6328fd00` | without | `connectLine`, `connectSteps`, `agentNoteDialog`, `inbox-agents`, `inbox-agents-settings`, `inbox-agent-notes`, `uninstall`, `inbox-connect-cli`, `inbox-help` |
| 39 | `26b527e88` | without | `detect-origin` |
| 41 | `3519ea206` | without | `srcdoc`, `htmlPinpointProtocol` |
| 42 | `13c6e1963` | without | `comment-presets`, `contentZoom`, `CommentPopover.within`, `CommentPopover.within.dom`, `srcdoc` |
| 43 | `bf329bba0` | without | `srcdoc`, `htmlPinpointProtocol` |
| 44 | `c5a47bf9a` | without | `htmlPinpointProtocol` |
| 45 | `a9e0d0ff9` | without | `srcdoc` |
| 46 | `b9ba115bc` | without | `srcdoc` |
| 47 | `HEAD` | without | `srcdoc`, `notesExchange` |

`apps/hook/hooks/mod/plan-review-gate` passes without 35 by design: it guards upstream's mod, not the patch.
Patches 37 and 39 were checked on 2026-11-26 (`mine` at `0edc5ab5f`, on the build host, in a scratch tree, after the
build's bundles: the CLI suites run the built page). The 15 unit-test files patch 37 changed, the system fixture's suite
and the 37 suites that `suites` held before, 53 in all, gave 1326 pass, 0 fail, 2 skip as `mine` is. Without 37 (its
two doc and comment edits that 39 and 40 touch left in): 1311 pass, 15 fail, 2 skip. 13 are in the nine suites of
its row: `connectLine` 2, `connectSteps` 2, `agentNoteDialog` 1, `inbox-agents` 1, `inbox-agents-settings` 2,
`inbox-agent-notes` 1, `uninstall` 1, `inbox-connect-cli` 2, `inbox-help` 1. The other two, `inbox-agents`' "a grandchild
holding the CLI's output open does not hold the run" and `uninstall`'s "uninstall stops its running workers", pass with
37 and passed without it in an earlier run of this audit (13 fail then): cause not identified. The six other suites 37
changed (`limits`, `agents`, `plan-approval-notes` in the server and in Pi, `inbox-guidance-parity`, the system fixture's)
pass without it: their changes are test names, comments and labels the test passes in, so they guard nothing and are
not in `suites`. Without 39: 1319 pass, 7 fail, all in `detect-origin` (the AGY markers, the override, the chain's order).
A replay changes the commit names; check each new code patch the same way before it is listed.
On 2026-11-25 patches 27 and 35 gained `windowsHide: true` on their spawns (`close-tab.ts`,
`plan-review-gate.ts`), which upstream's `tests/windows-hide-guard.test.ts` asks of every spawn; that
suite is now in `suites` too, so each build runs it, and the commits from patch 27 on have new names.
Patch 27 also routes `/api/close-tab` on the Pi extension's three servers, through the same handler
(vendored, `handleCloseTabRoute`), which upstream's `tests/parity/route-parity.test.ts` asks of every
route; that suite, `tests/parity/vendor-parity.test.ts` and the route's own Pi suite are in `suites`.

## Setup, once per machine

- `local/build.env` (git-ignored): `BUILD_HOST=<ssh host>`, a Mac on Apple silicon with Homebrew's
  bash and coreutils and Bun at upstream's floor in `~/.bun/bin`; and `CHECK=<path>`, a browser check
  run as `uv run --script "$CHECK" check --plannotator BIN` that exits 0 only when the patches work.
- `ln -s "$PWD/local/rebuild.sh" ~/.local/bin/plannotator-rebuild`
- `git config rerere.enabled true`

## Use

- `plannotator-rebuild --check`: the installed build, the release `mine` is on, and how many
  releases came after it.
- `plannotator-rebuild --replay` (or `--to TAG`): replays `mine` onto the newest release, syncs the
  tree with its Git data to the build host's `~/.cache/plannotator-build/src`, builds it with
  upstream's CI recipe, runs `bun run typecheck`, the Pi extension's vendor step and forty-eight
  suites in upstream's test sandbox, each test allowed 30 s, since the build host scans each new
  executable at its first exec. `--full` runs upstream's whole unit suite on `mine` and on the
  release's own checkout instead, and stops only on a test that fails on `mine` and passes on the
  release (some of upstream's own tests fail on the build host), and fails again when its file runs
  once more on `mine`; one that passes then is reported as intermittent. The release's result is
  kept per tag and build host, so an unchanged release runs only `mine`'s half. It stages the binary at
  `~/.cache/plannotator-build/plannotator`, and runs the browser check on it. It pushes nothing
  and installs nothing. With `--newer-than REV` and no `--to`, it stops first (exit 5) unless a
  release is newer than REV's.
- `plannotator-rebuild --newest`: fetches the release tags and prints the newest release.
- `plannotator-rebuild --push`: tags `mine` `mine-<release>.<n>` (a commit that has its tag keeps
  it) and pushes `mine` (`--force-with-lease`) and the tag.
- `plannotator-rebuild --install`: installs the staged binary over `~/.local/bin/plannotator` by a
  rename. The binary it replaces is kept as `~/.local/bin/plannotator-previous`.
- `--push` and `--install` accept only a staged binary built from `mine` as it is.
- `plannotator-rebuild` (or `--to TAG`): `--replay`, `--push` and `--install` in one run, in that
  order, each only when the one before it passed.
- The exit status names the outcome: 0 done, 1 failed, 2 a wrong argument, 3 a conflict, 4 a failed
  browser check, 5 no newer release, 75 a transient failure (no network, the build host does not
  answer, or the browser check could not run). The tmux annotate plugin's daily update runs these
  steps in a clone of its own, and reads them.
- A conflict aborts the replay, names the files, and leaves `mine` as it was. Replay by hand
  (`git rebase --onto <new> <old> mine`; rerere remembers each resolution), read
  `git range-diff <old>..<old mine> <new>..mine`, then run `plannotator-rebuild` again.
- `--stage`: build and test `mine` as it is; install nothing.
- `--rollback`: put back `~/.local/bin/plannotator-official`, the official binary kept at the first
  install (and again after `plannotator update`). To go back one build of this fork:
  `mv ~/.local/bin/plannotator-previous ~/.local/bin/plannotator`.

## What the build is

- `plannotator --version` prints `<release>+mine.<sha7>`. Update checks read that as a development
  build: no update notice, no auto-update, and no daily ping (`__PLANNOTATOR_RELEASE__` stays
  undefined). The install also sets `autoUpdate` and `updateCheck` to `false` in
  `~/.plannotator/config.json`, every other key kept.
- `plannotator update` and the official installer put the official build back. Run
  `plannotator-rebuild` again afterwards; it keeps that official binary as the new rollback copy.
- The Guided Review viewer: a release pins the viewer `guides.show` publishes for it, and a viewer
  built from these commits is published nowhere. So the pin is built from a clean tree of the
  release tag and embedded only when `guides.show` serves both of its files with the pinned integrity;
  otherwise upstream's fallback pin (an older published viewer) is.

## A pull request from a patch

```sh
git fetch upstream
git switch -c fix/<name> upstream/main
git cherry-pick <the patch's commit on mine>
bun run test:sandbox <its suites> && bun run typecheck
git push -u origin fix/<name>   # then open the PR against backnotprop/plannotator
```
