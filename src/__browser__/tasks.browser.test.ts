// The Tasks view (BL-079 row, BL-053, BL-PM-005, BL-PM-008's task link, BL-052 live reload), TESTS-002.4.
import { Browser, Page } from 'playwright-core';
import { readFileSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { browserTest, Env, launch, makeEnv, makeProject, noSideScroll, read, routeJs, serve, Served, specArchiver, taskMover, until, waitToast, waitView } from './harness';

let browser: Browser;
let env: Env;
let srv: Served;
beforeAll(async () => (browser = await launch()));
afterAll(async () => browser.close());
beforeEach(async () => {
  env = makeEnv();
  // A known row at the top of each movable section, beside the fixture's own rows (BL-099), so the tests
  // below find their rows by these IDs.
  const lines = read(env.tasks()).split('\n');
  for (const [heading, line] of [['Current Sprint', '| CS-901 |  |  | Fixture sprint row |'], ['Backlog', '| BL-901 |  |  | Fixture backlog row |']]) {
    const at = lines.findIndex(l => l.trim() === `## ${heading}`);
    lines.splice(lines.findIndex((l, i) => i > at && /^\|---/.test(l)) + 1, 0, line);
  }
  writeFileSync(env.tasks(), lines.join('\n'));
  srv = await serve(env, [env.project]);
});
afterEach(async () => {
  await srv.close();
  env.cleanup();
});
const b = () => browser;

/** The table rows of one `## <heading>` section of tasks.md, as lines. */
function rowsIn(text: string, heading: string): string[] {
  const lines = text.split('\n');
  const start = lines.findIndex(l => l.trim() === `## ${heading}`);
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).filter(l => /^\| (?!ID |# |-)/.test(l) && !/^\|---/.test(l)); // not the header row of either table shape
}
const idOf = (row: string) => row.split('|')[1].trim();
/** The row button for section/index on the board. */
const row = (page: Page, col: string, i: number) => page.locator(`#boardMode .row[data-col="${col}"][data-i="${i}"]`);
const archive = () => readFileSync(join(env.project, '.specs', 'planning', 'tasks-archive.md'), 'utf-8');
/** Opens the New task dialog from the top bar and chooses the lane (BL-225); the cursor ends in Description. */
const newTask = async (page: Page, col: string) => {
  await page.click('#newTask');
  await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
  if (col !== 'backlog') { await page.click(`#ntLane [data-v="${col}"]`); await page.focus('#taskIn'); }
};
const focusNew = (page: Page) => page.waitForFunction(() => document.activeElement?.id === 'newTask');
/** The shortcut prefix the menu prints on this machine (BL-226). */
const altKey = (page: Page) => page.evaluate(() => (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌥' : 'Alt+'));

browserTest('Alt+ArrowRight moves a Backlog row to Current Sprint as one line, and the toast Undo puts the file back byte for byte', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const before = read(env.tasks());
  const first = rowsIn(before, 'Backlog')[0];
  const sprint = rowsIn(before, 'Current Sprint').length;
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(first), 'the row in Current Sprint on disk');
  const after = read(env.tasks());
  expect(after.split('\n').sort()).toEqual(before.split('\n').sort()); // the same lines: one moved, none changed
  expect(rowsIn(after, 'Current Sprint')[sprint]).toBe(first);
  await waitToast(page, new RegExp(`${idOf(first)} moved from ## Backlog to ## Current Sprint`));
  await page.waitForFunction(i => document.activeElement?.matches(`#boardMode .row[data-col="currentSprint"][data-i="${i}"]`) ?? false, sprint);
  await page.click('#toast .tact');
  await until(() => read(env.tasks()) === before, 'tasks.md back as it was');
});

browserTest('dragging a Current Sprint row onto the Backlog moves it there', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const first = rowsIn(read(env.tasks()), 'Current Sprint')[0];
  await row(page, 'currentSprint', 0).dragTo(page.locator('#boardMode .gl[data-col="backlog"] .gh'));
  await until(() => rowsIn(read(env.tasks()), 'Backlog').includes(first), 'the row in Backlog on disk');
  expect(rowsIn(read(env.tasks()), 'Current Sprint')).not.toContain(first);
});

for (const section of ['backlog', 'currentSprint'] as const) {
  browserTest(`New Task adds the next ID to ${section === 'backlog' ? 'Backlog' : 'Current Sprint'}, selects the row and opens the inspector`, b, async open => {
    const { page } = await open(srv, '#board');
    await waitView(page, 'v-board');
    const before = read(env.tasks());
    const id = taskMover.nextTaskId(section === 'backlog' ? 'BL' : 'CS', [before, archive()]);
    await newTask(page, section);
    await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
    await page.fill('#taskIn', 'Browser suite task');
    await page.click('#taskGo');
    const heading = section === 'backlog' ? 'Backlog' : 'Current Sprint';
    await until(() => rowsIn(read(env.tasks()), heading).includes(`| ${id} | feat | P2 | Browser suite task |`), 'the new row on disk');
    expect(read(env.tasks()).split('\n').length).toBe(before.split('\n').length + 1);
    await waitToast(page, new RegExp(`${id} added to ## ${heading}`));
    const index = rowsIn(read(env.tasks()), heading).length - 1;
    await page.waitForFunction(() => document.querySelector('#insp')!.classList.contains('open'));
    expect(await page.locator('#insp .ih .id').first().textContent()).toBe(id);
    expect(await row(page, section, index).getAttribute('class')).toContain('sel');
  });
}

browserTest(
  'New Task shows the server reason in the dialog for a description with | and writes nothing',
  b,
  async open => {
    const { page } = await open(srv, '#board');
    await waitView(page, 'v-board');
    const before = read(env.tasks());
    await newTask(page, 'backlog');
    await page.fill('#taskIn', 'a | b');
    await page.click('#taskGo');
    await page.locator('#taskErr').waitFor({ state: 'visible' });
    expect(await page.locator('#taskErr').textContent()).toContain('cannot contain |');
    expect(await page.inputValue('#taskIn')).toBe('a | b');
    expect(read(env.tasks())).toBe(before);
  },
  [/status of 422/],
);

browserTest(
  'New Task on a file changed after the page loaded shows the 409 text in the dialog and writes nothing',
  b,
  async open => {
    // live reload slowed to a minute, so the page still holds the old hash when the dialog is sent
    const slow = await serve(env, [env.project], { pollMs: 60000 });
    try {
      const { page } = await open(slow, '#board');
      await waitView(page, 'v-board');
      const changed = read(env.tasks()).replace('# Task Tracking', '# Task Tracking\n\nEdited outside the page.');
      writeFileSync(env.tasks(), changed);
      await newTask(page, 'backlog');
      await page.fill('#taskIn', 'Stale task');
      await page.click('#taskGo');
      await page.locator('#taskErr').waitFor({ state: 'visible' });
      expect(await page.locator('#taskErr').textContent()).toBe(taskMover.NEW_STALE_ERROR);
      expect(read(env.tasks())).toBe(changed);
    } finally {
      await slow.close();
    }
  },
  [/status of 409/],
);

browserTest('--read-only has no Add or Archive buttons, no drag handles and no Home tile', b, async open => {
  const completed = addCompletedRows(40); // past the limit, so Archive would be due with a token (BL-TB-06)
  const ro = await serve(env, [env.project], { readOnly: true });
  try {
    const { page } = await open(ro, '#board');
    await waitView(page, 'v-board');
    await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="completed"]').length === n, completed);
    expect(await page.locator('#newTask').isHidden()).toBe(true); // BL-225: in the page, shown only with the token
    expect(await page.locator('#boardMode [data-add]').count()).toBe(0); // BL-TB-05: the lane headers' Add buttons need the token
    expect(await page.locator('#boardMode [data-archive]').count()).toBe(0); // BL-TB-06: so does Archive
    expect(await page.locator('#homeBtn').isHidden()).toBe(true);
    expect(await page.locator('#boardMode .row[draggable="true"]').count()).toBe(0);
    await row(page, 'backlog', 0).click({ button: 'right' }); // BL-TB-11: the card menu without the token holds the two read items only
    await menuOpen(page);
    expect(await menuLabels(page)).toEqual(['Open details', 'Copy ID']);
    expect(await page.locator('#cardMenu .mh').count()).toBe(0);
    await page.keyboard.press('Escape');
    await menuClosed(page);
    await row(page, 'review', 0).click(); // BL-113: History shown, no Approve or Send back footer, the menu's two items
    await page.waitForFunction(() => document.querySelector('#insp')!.classList.contains('open'));
    expect(await page.locator('#insp .hist').count()).toBe(1);
    expect(await page.locator('#inspFoot').count()).toBe(0);
    await page.keyboard.press('Escape');
    await row(page, 'review', 0).click({ button: 'right' });
    await menuOpen(page);
    expect(await menuLabels(page)).toEqual(['Open details', 'Copy ID']);
  } finally {
    await ro.close();
  }
});

browserTest('a row written to tasks.md outside the page appears through live reload, without a page load', b, async open => {
  const t = await open(srv, '#board');
  await waitView(t.page, 'v-board');
  const lines = read(env.tasks()).split('\n');
  const sep = lines.findIndex((l, i) => i > lines.findIndex(x => x.trim() === '## Current Sprint') && /^\|---/.test(l));
  lines.splice(sep + 1, 0, '| CS-900 |  |  | Written outside the page |');
  writeFileSync(env.tasks(), lines.join('\n'));
  await t.page.locator('#boardMode .gl[data-col="currentSprint"] .row', { hasText: 'Written outside the page' }).waitFor();
  expect(t.loads).toBe(1);
});

browserTest('the inspector link opens tasks.md at the row line, and follows the row when lines are written above it', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await row(page, 'backlog', 0).click();
  const link = page.locator('#insp .actions a');
  await link.waitFor();
  const lineOf = async () => Number(/:(\d+)$/.exec((await link.getAttribute('href'))!)![1]);
  const n = await lineOf();
  const first = rowsIn(read(env.tasks()), 'Backlog')[0];
  expect(read(env.tasks()).split('\n')[n - 1]).toBe(first);
  expect(await link.getAttribute('href')).toMatch(/^vscode:\/\/file\/.*\/\.specs\/planning\/tasks\.md:\d+$/);
  writeFileSync(env.tasks(), read(env.tasks()).replace('## Backlog', 'Two lines\nwritten above.\n## Backlog'));
  await page.waitForFunction(m => (document.querySelector('#insp .actions a')?.getAttribute('href') ?? '').endsWith(':' + m), n + 2);
});

// BL-TB-01: the board is the only Tasks view; no List mode and no List/Board switch. BL-TB-04: the lanes run
// Backlog, Current Sprint, Completed, on screen (left edges at the harness's 1280px) as well as in the DOM.
browserTest('Tasks is the board alone: no switch, no list, the lanes in order, every Backlog row shown', b, async open => {
  const lines = read(env.tasks()).split('\n');
  const at = lines.findIndex(l => l.trim() === '## Backlog');
  const sep = lines.findIndex((l, i) => i > at && /^\|---/.test(l));
  lines.splice(sep + 1, 0, ...[2, 3, 4, 5, 6, 7].map(n => `| BL-90${n} |  |  | Fixture backlog row ${n} |`)); // nine Backlog rows in all
  writeFileSync(env.tasks(), lines.join('\n'));
  const backlog = rowsIn(read(env.tasks()), 'Backlog').length;
  expect(backlog).toBeGreaterThan(6);
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="backlog"]').length === n, backlog);
  expect(await page.locator('#modeSeg').count()).toBe(0);
  expect(await page.locator('#listMode').count()).toBe(0);
  expect(await page.locator('#boardMode').isVisible()).toBe(true);
  expect(await page.$$eval('#boardMode .gl[data-col]', els => els.map(e => (e as HTMLElement).dataset.col))).toEqual(['backlog', 'currentSprint', 'review', 'completed', 'wontDo']); // BL-113: five lanes
  const lefts = await page.$$eval('#boardMode .gl[data-col]', els => els.map(e => e.getBoundingClientRect().left));
  for (let k = 1; k < lefts.length; k++) expect(lefts[k - 1]).toBeLessThan(lefts[k]);
  expect(await page.locator('#boardMode [data-more="backlog"]').count()).toBe(0);
  expect(await page.locator('#boardMode .gl[data-col="backlog"] .row').last().textContent()).toContain('Fixture backlog row two');
});

/** Thirty more Backlog rows in the fixture, more than fit a 900px-high lane (BL-TB-03). */
function addBacklogRows(): number {
  const lines = read(env.tasks()).split('\n');
  const at = lines.findIndex(l => l.trim() === '## Backlog');
  const sep = lines.findIndex((l, i) => i > at && /^\|---/.test(l));
  lines.splice(sep + 1, 0, ...Array.from({ length: 30 }, (_, n) => `| BL-9${String(n + 10)} |  |  | Fixture backlog row ${n + 10} with a longer description so that the card wraps onto two lines |`));
  writeFileSync(env.tasks(), lines.join('\n'));
  return rowsIn(read(env.tasks()), 'Backlog').length;
}
/** `count` more Completed rows in the fixture (three columns): 30 are more than fit a 900px-high lane (BL-TB-07); 40 put the section past its 25-line limit (BL-TB-06, BL-123). */
function addCompletedRows(count = 30): number {
  const lines = read(env.tasks()).split('\n');
  const at = lines.findIndex(l => l.trim() === '## Completed');
  const sep = lines.findIndex((l, i) => i > at && /^\|---/.test(l));
  lines.splice(sep + 1, 0, ...Array.from({ length: count }, (_, n) => `| 9${String(n + 10)} | [CD-fixture-9${String(n + 10)}] | Fixture completed row ${n + 10} with a longer description so that the card wraps onto two lines |`));
  writeFileSync(env.tasks(), lines.join('\n'));
  return rowsIn(read(env.tasks()), 'Completed').length;
}
/** The `Archive` button in the Completed lane's header (BL-TB-06). */
const laneArchive = (page: Page) => page.locator('#boardMode .gl[data-col="completed"] .gh [data-archive]');
const stamp = (s: string) => s.replace(/## Archived on \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g, '## Archived on <T>');
/** Write a Current Sprint row outside the page and wait for the live reload that draws it (the payload, branch included, is rebuilt). */
async function reloadThrough(page: Page, id: string): Promise<void> {
  const rev = Number(await page.evaluate(() => document.documentElement.dataset.rev || 0));
  const lines = read(env.tasks()).split('\n');
  const sep = lines.findIndex((l, i) => i > lines.findIndex(x => x.trim() === '## Current Sprint') && /^\|---/.test(l));
  lines.splice(sep + 1, 0, `| ${id} |  |  | Written outside the page |`);
  writeFileSync(env.tasks(), lines.join('\n'));
  await page.waitForFunction(r => Number(document.documentElement.dataset.rev || 0) > r, rev);
}
/** What `specpilot archive` would move from the fixture's tasks.md now (forced: within the limit too, D8): tasks.md after, the block (timestamp masked), the count, the section's lines. */
function archivePlan(force = false): { after: string; block: string; moved: number; lines: number } {
  const lines = read(env.tasks()).split('\n');
  const plan = specArchiver.planCompletedArchive(lines, force)!;
  return { after: [...lines.slice(0, plan.start), ...lines.slice(plan.end)].join('\n'), block: stamp(specArchiver.completedArchiveBlock(lines, plan)), moved: plan.end - plan.start, lines: taskMover.completedArchiveStatus(lines.join('\n')).lines };
}
const HEAD = () => join(env.project, '.git', 'HEAD');
const archOpen = (page: Page) => page.waitForFunction(() => document.querySelector('#archVeil')!.classList.contains('open'));
const archClosed = (page: Page) => page.waitForFunction(() => !document.querySelector('#archVeil')!.classList.contains('open'));
const focusOnArchive = (page: Page) => page.waitForFunction(() => document.activeElement?.hasAttribute('data-archive') ?? false);
const gateText = (page: Page, i: number) => page.locator('#archGates .gate').nth(i).textContent();
// BL-127: the Archive branch gate's consequence sentence, and the activity gate a write from outside the page adds
const ARCHIVE_RISK = "The archive is written to this branch's planning/tasks.md, so it is committed with this branch's work, and merging the branch can conflict with tasks.md changes made on the default branch.";
const ACTIVITY_GATE = /^\.specs\/planning\/tasks\.md changed on disk \d+ seconds? ago, not from this page: an agent or editor may still be working on the specs\. If it saves planning\/tasks\.md from a copy it read before the archive, the archive is lost; if it edits after, its edit can fail or land on the wrong row because the rows moved under it\. Archive anyway\.$/;
const busyOpen = (page: Page) => page.waitForFunction(() => document.querySelector('#busyVeil')!.classList.contains('open'));
const busyClosed = (page: Page) => page.waitForFunction(() => !document.querySelector('#busyVeil')!.classList.contains('open'));
const pageScrolls = (page: Page) => page.evaluate(() => { const c = document.querySelector('#content')!; return c.scrollHeight > c.clientHeight; });
const laneBox = (page: Page, col: string) => page.locator(`#boardMode .gl[data-col="${col}"] .box`);
/** [scrollHeight, clientHeight, header top, box bottom, scrollTop] of a lane's box. */
const laneGeom = (page: Page, col: string) =>
  page.evaluate(c => {
    const gl = document.querySelector(`#boardMode .gl[data-col="${c}"]`)!;
    const box = gl.querySelector('.box')!;
    return [box.scrollHeight, box.clientHeight, gl.querySelector('.gh')!.getBoundingClientRect().top, box.getBoundingClientRect().bottom, box.scrollTop];
  }, col);

// BL-TB-03: the board takes the window's height; a lane with more rows than fit scrolls inside its own box, header
// in place; the page does not scroll, with the inspector open either; a live reload keeps the box's scroll.
browserTest('the lanes fit the window at 1280px: the page does not scroll, a long lane does inside its box, and live reload keeps the box\'s scroll', b, async open => {
  const backlog = addBacklogRows();
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="backlog"]').length === n, backlog);
  expect(await pageScrolls(page)).toBe(false);
  const [sh, ch, ghTop, boxBottom] = await laneGeom(page, 'backlog');
  expect(sh).toBeGreaterThan(ch);
  expect(ghTop).toBeGreaterThanOrEqual(0);
  expect(boxBottom).toBeLessThanOrEqual(900);
  for (const col of ['currentSprint', 'completed']) {
    const [s2, c2] = await laneGeom(page, col);
    expect(s2).toBe(c2);
  }
  await laneBox(page, 'backlog').evaluate(b => { b.scrollTop = b.scrollHeight; });
  const [, , ghTop2, boxBottom2, top] = await laneGeom(page, 'backlog');
  expect(top).toBeGreaterThan(0);
  expect(ghTop2).toBe(ghTop);
  expect(boxBottom2).toBe(boxBottom);
  expect(await page.evaluate(() => document.querySelector('#content')!.scrollTop)).toBe(0);
  expect(await page.evaluate(() => document.querySelector('#boardMode .gl[data-col="backlog"] .box')!.lastElementChild!.getBoundingClientRect().bottom)).toBeLessThanOrEqual(900);
  await row(page, 'backlog', backlog - 1).click(); // the last row, in view at the box's end
  await page.waitForFunction(() => document.querySelector('#insp')!.classList.contains('open'));
  expect(await pageScrolls(page)).toBe(false);
  const kept = (await laneGeom(page, 'backlog'))[4];
  expect(kept).toBeGreaterThan(0);
  const lines = read(env.tasks()).split('\n');
  const sep = lines.findIndex((l, i) => i > lines.findIndex(x => x.trim() === '## Current Sprint') && /^\|---/.test(l));
  lines.splice(sep + 1, 0, '| CS-900 |  |  | Written outside the page |');
  writeFileSync(env.tasks(), lines.join('\n'));
  await page.waitForFunction(() => document.documentElement.dataset.rev === '1');
  expect((await laneGeom(page, 'backlog'))[4]).toBe(kept);
});

// BL-TB-07: Completed shows every row, no Show All; a long Completed lane scrolls inside its box like the others.
browserTest('Completed shows every row at 1280px with no Show All, and a long Completed lane scrolls inside its box', b, async open => {
  const completed = addCompletedRows();
  expect(completed).toBeGreaterThan(8);
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="completed"]').length === n, completed);
  expect(await page.locator('#boardMode [data-more]').count()).toBe(0);
  expect(await page.locator('#boardMode .gl[data-col="completed"] .gh .cnt').textContent()).toBe(String(completed));
  expect(await pageScrolls(page)).toBe(false);
  const [sh, ch] = await laneGeom(page, 'completed');
  expect(sh).toBeGreaterThan(ch);
  await laneBox(page, 'completed').evaluate(b => { b.scrollTop = b.scrollHeight; });
  // The last drawn row is the file's first (Completed is newest first): the first row addCompletedRows() wrote.
  const last = page.locator('#boardMode .gl[data-col="completed"] .row').last();
  expect(await last.textContent()).toContain('CD-fixture-910');
  expect(await last.evaluate(e => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(900);
  expect(await page.evaluate(() => document.querySelector('#content')!.scrollTop)).toBe(0);
});

// BL-225 (reverses D7 of BL-TB-05): one `New task` button in the top bar and no Add on any lane; the dialog picks the lane
// (next ID, a multi-line field that Enter submits), and focus comes back to the button.
browserTest('New task sits in the top bar on the Tasks view only, no lane has an Add, the dialog follows the lane with the next ID, Enter adds, and focus comes back', b, async open => {
  const backlog = addBacklogRows();
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="backlog"]').length === n, backlog);
  expect(await page.locator('#boardMode [data-add]').count()).toBe(0);
  expect(await page.locator('.tb .right > :first-child').getAttribute('id')).toBe('newTask');
  expect((await page.locator('#newTask').textContent())!.trim()).toBe('New task');
  expect(await page.locator('#newTask').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 216, 77)'); // the review badge's yellow
  expect(await page.locator('#boardMode [data-archive]').count()).toBe(1); // BL-TB-06 (D8): Archive is always in the Completed header
  expect(await page.locator('#taskSec').count()).toBe(0);
  expect(await pageScrolls(page)).toBe(false);
  await page.click('.srow[data-v="overview"]');
  await waitView(page, 'v-overview');
  expect(await page.locator('#newTask').isHidden()).toBe(true);
  await page.click('.srow[data-v="board"]');
  await waitView(page, 'v-board');
  expect(await page.locator('#newTask').isVisible()).toBe(true);
  // a live reload keeps focus on the button
  await page.focus('#newTask');
  const lines = read(env.tasks()).split('\n');
  const sep = lines.findIndex((l, i) => i > lines.findIndex(x => x.trim() === '## Current Sprint') && /^\|---/.test(l));
  lines.splice(sep + 1, 0, '| CS-900 |  |  | Written outside the page |');
  writeFileSync(env.tasks(), lines.join('\n'));
  await page.waitForFunction(() => document.documentElement.dataset.rev === '1');
  await focusNew(page);
  // Current Sprint chosen in the dialog; the hint is the ID the server will give; Enter adds with the defaults
  const before = read(env.tasks());
  const id = taskMover.nextTaskId('CS', [before, archive()]);
  await newTask(page, 'currentSprint');
  expect(await page.evaluate(() => document.activeElement!.tagName)).toBe('TEXTAREA');
  expect(await page.locator('#taskTitle').textContent()).toBe('New task');
  expect(await page.locator('#taskIn').getAttribute('placeholder')).toBe('What should your agent do?');
  expect(await page.locator('#taskNext').textContent()).toBe(id);
  await page.keyboard.type('Lane header task');
  await page.keyboard.press('Enter');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(`| ${id} | feat | P2 | Lane header task |`), 'the new row on disk');
  expect(read(env.tasks()).split('\n').length).toBe(before.split('\n').length + 1);
  await page.waitForFunction(() => document.querySelector('#insp')!.classList.contains('open'));
  expect(await page.locator('#insp .ih .id').first().textContent()).toBe(id);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#insp')!.classList.contains('open'));
  await focusNew(page);
  await page.click('#newTask'); // it opens on Backlog; the hint follows the lane, and moved on with the file
  await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
  expect(await page.locator('#ntLane [aria-checked="true"]').getAttribute('data-v')).toBe('backlog');
  expect(await page.locator('#taskNext').textContent()).toBe(taskMover.nextTaskId('BL', [read(env.tasks()), archive()]));
  await page.click('#ntLane [data-v="currentSprint"]');
  expect(await page.locator('#taskNext').textContent()).toBe(taskMover.nextTaskId('CS', [read(env.tasks()), archive()]));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#taskVeil')!.classList.contains('open'));
  await focusNew(page);
  // Cancel and a click on the backdrop return to it too
  await newTask(page, 'backlog');
  await page.click('#taskCancel');
  await page.waitForFunction(() => !document.querySelector('#taskVeil')!.classList.contains('open'));
  await focusNew(page);
  await newTask(page, 'backlog');
  await page.mouse.click(4, 4);
  await page.waitForFunction(() => !document.querySelector('#taskVeil')!.classList.contains('open'));
  await focusNew(page);
  // BL-TB-06 (D8): the fixture's one-row Completed opens the Archive dialog with nothing to archive and the action disabled
  await laneArchive(page).click();
  await archOpen(page);
  expect(await page.locator('#archGates .gate').count()).toBe(3); // BL-127: the row written from outside above adds the activity gate
  expect(await gateText(page, 0)).toBe('On main.');
  expect(await page.locator('#archGates .gate.off').textContent()).toBe('Nothing to archive: ## Completed has 1 row, and an archive keeps the newest 10.');
  expect(await page.locator('#archGates input').count()).toBe(1);
  expect(await page.locator('#archGates input').getAttribute('data-gate')).toBe('activity');
  expect(await page.locator('#archGo').isDisabled()).toBe(true);
  await page.waitForFunction(() => document.activeElement?.matches('#archGates input') ?? false);
  await page.keyboard.press('Escape');
  await archClosed(page);
  await focusOnArchive(page);
});

// BL-TB-06 (D8): `Archive` is always in the Completed lane header and opens the `Archive oldest Completed rows` dialog, which lists the gates
// (the CLI's branch guard, the 25-line limit, BL-123) from the latest payload with a box to tick for each that warns; Archive runs the
// Completed step with the CLI's plan and block; within the limit a ticked limit gate sends {force:true}.
browserTest('Archive sits in the Completed header; past the limit on main the dialog has no box to tick, one click archives the oldest rows as the CLI does, and the next open says nothing is left', b, async open => {
  const completed = addCompletedRows(40);
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="completed"]').length === n, completed);
  expect(await page.locator('#boardMode [data-archive]').count()).toBe(1);
  expect(await laneArchive(page).count()).toBe(1);
  expect(await laneArchive(page).textContent()).toContain('Archive');
  expect(await laneArchive(page).getAttribute('aria-label')).toBe('Archive the oldest Completed rows to planning/tasks-archive.md');
  const [left, top, bottom, cntRight, ghTop, ghBottom] = await page.evaluate(() => {
    const gh = document.querySelector('#boardMode .gl[data-col="completed"] .gh')!;
    const r = gh.querySelector('[data-archive]')!.getBoundingClientRect();
    const h = gh.getBoundingClientRect();
    return [r.left, r.top, r.bottom, gh.querySelector('.cnt')!.getBoundingClientRect().right, h.top, h.bottom];
  });
  expect(left).toBeGreaterThanOrEqual(cntRight); // right of the count, inside the header
  expect(top).toBeGreaterThanOrEqual(ghTop);
  expect(bottom).toBeLessThanOrEqual(ghBottom);
  // a live reload keeps focus on the button
  await laneArchive(page).focus();
  await reloadThrough(page, 'CS-900');
  await focusOnArchive(page);
  const { after, block, moved, lines } = archivePlan();
  expect(moved).toBeGreaterThan(0);
  const archiveBefore = archive();
  await laneArchive(page).click();
  await archOpen(page);
  expect(await page.locator('#archTitle').textContent()).toBe('Archive oldest Completed rows');
  expect(await page.locator('#archGates .gate').count()).toBe(3);
  expect(await page.locator('#archGates .gate.ok').count()).toBe(2); // on main, over the limit: neither warns
  expect(await gateText(page, 0)).toBe('On main.');
  expect(await gateText(page, 1)).toBe(`## Completed is ${lines} lines, over its 25-line limit: ${moved} rows move, the newest ${completed - moved} stay.`);
  // BL-127: the reload written from outside above is activity, a warned gate last with a box to tick
  expect(await page.locator('#archGates input').count()).toBe(1);
  expect(await gateText(page, 2)).toMatch(ACTIVITY_GATE);
  expect(await page.locator('#archGo').isDisabled()).toBe(true);
  await page.check('#archGates input[data-gate="activity"]');
  expect(await page.locator('#archGo').isEnabled()).toBe(true);
  await page.focus('#archGo');
  for (const key of ['h', '1', 'j']) await page.keyboard.press(key); // the open dialog swallows the page's single-key shortcuts
  expect(await page.evaluate(() => document.querySelector('#archVeil')!.classList.contains('open'))).toBe(true);
  await waitView(page, 'v-board');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('archGo');
  await page.click('#archGo');
  await until(() => read(env.tasks()) === after, 'tasks.md without the archived rows');
  expect(stamp(archive())).toBe(archiveBefore + block);
  await waitToast(page, new RegExp(`^Moved ${moved} rows from ## Completed to planning/tasks-archive.md$`));
  await archClosed(page);
  expect(await page.locator('#boardMode .gl[data-col="completed"] .gh .cnt').textContent()).toBe(String(completed - moved));
  expect(await page.locator('#boardMode .row[data-col="completed"]').count()).toBe(completed - moved);
  expect(await page.locator('#boardMode [data-archive]').count()).toBe(1); // still there: it opens the dialog, due or not
  await focusOnArchive(page);
  // the next open: nothing left to archive, the action disabled, Escape returns to the button
  await laneArchive(page).click();
  await archOpen(page);
  expect(await page.locator('#archGates .gate.off').textContent()).toBe('Nothing to archive: ## Completed has 10 rows, and an archive keeps the newest 10.');
  expect(await page.locator('#archGo').isDisabled()).toBe(true);
  // BL-127: the outside write is still within its 120 seconds (the page's own archive is not activity): focus on its box
  expect(await page.locator('#archGates input').getAttribute('data-gate')).toBe('activity');
  await page.waitForFunction(() => document.activeElement?.matches('#archGates input') ?? false);
  await page.keyboard.press('Escape');
  await archClosed(page);
  await focusOnArchive(page);
});

browserTest('off main and within the limit the dialog warns twice, Archive waits for both ticks, a redraw keeps a tick and shows the new branch, and a ticked limit gate forces the rows past the newest 10', b, async open => {
  const completed = addCompletedRows(19); // 20 rows, 25 lines: within the limit
  writeFileSync(HEAD(), 'ref: refs/heads/feature\n');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="completed"]').length === n, completed);
  const archiveBefore = archive();
  await laneArchive(page).click();
  await archOpen(page);
  expect(await page.locator('#archGates .gate').count()).toBe(2);
  expect(await page.locator('#archGates .gate.warn').count()).toBe(2);
  expect(await page.locator('#archGates input').count()).toBe(2);
  expect(await gateText(page, 0)).toBe(`On branch feature. Archive is recommended only on the default branch after merging. ${ARCHIVE_RISK} Archive on this branch anyway.`);
  expect(await gateText(page, 1)).toBe('## Completed is 25 lines, within its 25-line limit. Archive 10 rows anyway; the newest 10 stay.');
  expect(await page.locator('#archGo').isDisabled()).toBe(true);
  await page.waitForFunction(() => document.activeElement?.matches('#archGates input') ?? false); // focus starts on the first box
  await page.check('#archGates input[data-gate="force"]');
  expect(await page.locator('#archGo').isDisabled()).toBe(true); // one of two
  // the branch switched after the last payload: the open dialog redraws at the next one, the tick kept
  writeFileSync(HEAD(), 'ref: refs/heads/other\n');
  await reloadThrough(page, 'CS-900');
  expect(await gateText(page, 0)).toMatch(/^On branch other\. /);
  expect(await page.isChecked('#archGates input[data-gate="force"]')).toBe(true);
  expect(await page.locator('#archGo').isDisabled()).toBe(true);
  await page.check('#archGates input[data-gate="branch:other"]');
  expect(await page.locator('#archGo').isDisabled()).toBe(true); // BL-127: the reload from outside is activity, a third box
  await page.check('#archGates input[data-gate="activity"]');
  expect(await page.locator('#archGo').isEnabled()).toBe(true);
  await page.click('#archCancel'); // nothing written, focus back on the button
  await archClosed(page);
  await focusOnArchive(page);
  expect(archive()).toBe(archiveBefore);
  expect(rowsIn(read(env.tasks()), 'Completed')).toHaveLength(completed);
  // a detached HEAD is guarded like the CLI's HEAD: the gate names the commit; every box starts unticked
  writeFileSync(HEAD(), 'a'.repeat(40) + '\n');
  await reloadThrough(page, 'CS-901');
  await laneArchive(page).click();
  await archOpen(page);
  expect(await gateText(page, 0)).toBe(`On branch ${'a'.repeat(40)}. Archive is recommended only on the default branch after merging. ${ARCHIVE_RISK} Archive on this branch anyway.`);
  expect(await page.locator('#archGates input:checked').count()).toBe(0);
  await page.keyboard.press('Escape');
  await archClosed(page);
  await focusOnArchive(page);
  // no .git: no branch to warn about; the limit gate alone, ticked, forces the archive
  rmSync(join(env.project, '.git'), { recursive: true, force: true });
  await reloadThrough(page, 'CS-902');
  await laneArchive(page).click();
  await archOpen(page);
  expect(await gateText(page, 0)).toBe('No git branch.');
  expect(await page.locator('#archGates input').count()).toBe(2); // the limit and the activity of the reload
  expect(await page.locator('#archGo').isDisabled()).toBe(true);
  await page.check('#archGates input[data-gate="activity"]');
  const { after, block, moved } = archivePlan(true);
  expect(moved).toBe(10);
  await page.check('#archGates input[data-gate="force"]');
  expect(await page.locator('#archGo').isEnabled()).toBe(true);
  await page.click('#archGo');
  await until(() => read(env.tasks()) === after, 'tasks.md without the forced rows');
  expect(stamp(archive())).toBe(archiveBefore + block);
  await waitToast(page, new RegExp(`^Moved ${moved} rows from ## Completed`));
  await archClosed(page);
  await focusOnArchive(page);
  expect(await page.locator('#boardMode .row[data-col="completed"]').count()).toBe(10);
});

// BL-123: the dialog's numbers come from tasks.archive (limit 25, keep 10), the rows that stay from the board; at 420px in each state, both themes.
for (const light of [false, true]) {
  browserTest(`the Archive dialog names the payload's limit and keep and the rows that stay, within, over (fewer than 10 fit) and with nothing left, at 420px (${light ? 'light' : 'dark'})`, b, async open => {
    const dialog = async () => {
      const { page } = await open(srv, '#board', { width: 420, light });
      await waitView(page, 'v-board');
      await laneArchive(page).click();
      await archOpen(page);
      return page;
    };
    // within: 20 rows in 25 lines (the fixture's section has 5 lines that are not rows)
    addCompletedRows(19);
    let page = await dialog();
    expect(await gateText(page, 1)).toBe('## Completed is 25 lines, within its 25-line limit. Archive 10 rows anyway; the newest 10 stay.');
    expect(await noSideScroll(page)).toBe(true);
    // over, with 12 note lines: 17 lines that are not rows, so only 8 rows fit in 25
    const lines = read(env.tasks()).split('\n');
    lines.splice(lines.findIndex(l => l.trim() === '## Completed') + 1, 0, ...Array(12).fill('> note'));
    writeFileSync(env.tasks(), lines.join('\n'));
    page = await dialog();
    expect(await gateText(page, 1)).toBe('## Completed is 37 lines, over its 25-line limit: 12 rows move, the newest 8 stay.');
    expect(await noSideScroll(page)).toBe(true);
    await page.click('#archGo');
    await waitToast(page, /^Moved 12 rows from ## Completed to planning\/tasks-archive.md$/);
    await archClosed(page);
    // nothing left: 8 rows, fewer than the keep
    await laneArchive(page).click();
    await archOpen(page);
    expect(await page.locator('#archGates .gate.off').textContent()).toBe('Nothing to archive: ## Completed has 8 rows, and an archive keeps the newest 10.');
    expect(await noSideScroll(page)).toBe(true);
  });
}

browserTest(
  'a tasks.md changed after the page loaded shows the 409 text in the Archive dialog, which stays open, and writes nothing',
  b,
  async open => {
    const completed = addCompletedRows(40);
    const slow = await serve(env, [env.project], { pollMs: 60000 }); // the page still holds the old hash when Archive is clicked
    try {
      const { page } = await open(slow, '#board');
      const narrow = (await open(slow, '#board', { width: 420 })).page; // the error state at 420px too, on a page that also holds the old hash
      const narrowLight = (await open(slow, '#board', { width: 420, light: true })).page; // and in the light theme (BL-123)
      for (const pg of [page, narrow, narrowLight]) {
        await waitView(pg, 'v-board');
        await pg.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="completed"]').length === n, completed);
      }
      const archiveBefore = archive();
      const changed = read(env.tasks()).replace('# Task Tracking', '# Task Tracking\n\nEdited outside the page.');
      writeFileSync(env.tasks(), changed);
      for (const pg of [page, narrow, narrowLight]) {
        await laneArchive(pg).click();
        await archOpen(pg);
        await pg.click('#archGo');
        await pg.locator('#archErr').waitFor({ state: 'visible' });
        expect(await pg.locator('#archErr').textContent()).toBe(taskMover.ARCHIVE_STALE_ERROR);
        expect(await pg.evaluate(() => document.querySelector('#archVeil')!.classList.contains('open'))).toBe(true);
        expect(await pg.locator('#archGo').isEnabled()).toBe(true); // the gates redrawn from the fresh payload: still on main, still over the limit
      }
      expect(await noSideScroll(narrow)).toBe(true);
      expect(await noSideScroll(narrowLight)).toBe(true);
      expect(read(env.tasks())).toBe(changed);
      expect(archive()).toBe(archiveBefore);
    } finally {
      await slow.close();
    }
  },
  [/status of 409/],
);

// BL-112 (D10): a Warning per missing heading and a Note per unknown one above the lanes; Copy prompt; warnings collapse for the
// session into a strip; a hidden note stays hidden across a reload; a fixed file clears every message.
const tasksFile = () => join(env.project, '.specs', 'planning', 'tasks.md');
const msgsAfterRawAndBeforeLanes = (page: Page) => page.evaluate(() => {
  const after = (a: string, b: string) => (document.querySelector(a)!.compareDocumentPosition(document.querySelector(b)!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  return after('#gRaw', '#gHead') && after('#gHead', '#gConv') && after('#gHead', '#boardMode');
});

browserTest('a missing heading shows a Warning and an unknown heading a Note at 1280px and 420px; Copy prompt, the session strip, a note hidden across a reload, and a fixed file clearing them', b, async open => {
  const before = read(env.tasks());
  const odd = '## <b>Parked</b> & co';
  writeFileSync(env.tasks(), before.replace('## Backlog', '### backlog') + `\n${odd}\n\n| ID | Description |\n|---|---|\n| PK-001 | Parked row |\n| PK-002 | Parked row two |\n\n## Later\n\nNothing tabled yet.\n`);
  const wide = (await open(srv, '#board')).page;
  const narrow = (await open(srv, '#board', { width: 420 })).page;
  for (const page of [wide, narrow]) {
    await waitView(page, 'v-board');
    await page.locator('#gHead .msg.warn').waitFor({ state: 'visible' });
    const warn = (await page.locator('#gHead .msg.warn').textContent())!;
    expect(warn).toContain('Warning The Backlog lane is empty: tasks.md has no "## Backlog" heading');
    expect(warn).toContain('The file has "### backlog" instead, so the rows under it are not shown.');
    expect(warn).toContain('Fix: edit .specs/planning/tasks.md and rename "### backlog" to "## Backlog", best done by your AI IDE so that anything referring to the section is updated too.');
    const notes = await page.locator('#gHead .msg.info').allTextContents();
    expect(notes).toHaveLength(2);
    expect(notes[0]).toContain(`Note "${odd}" is not a board lane, so its 2 rows are not shown here`);
    expect(notes[0]).toContain('The board shows Backlog, Current Sprint, Review and Completed. The rows stay in tasks.md.'); // the four required lanes (BL-113)
    expect(notes[1]).toContain('Note "## Later" is not a board lane, so its rows would not be shown here (it has no rows)');
    expect(await page.locator('#gHead b').count()).toBe(0); // the heading is text, not markup
    for (const href of await page.locator('#gHead a.btn').evaluateAll(as => as.map(a => a.getAttribute('href')))) expect(href).toBe(routeJs.editorUrl(tasksFile()));
    expect(await page.locator('#boardMode .row', { hasText: 'Parked row' }).count()).toBe(0);
    expect(await page.locator('#boardMode .row', { hasText: 'Fixture backlog row' }).count()).toBe(0); // under ### backlog, which no lane reads
    expect(await msgsAfterRawAndBeforeLanes(page)).toBe(true);
  }
  expect(await noSideScroll(narrow)).toBe(true);
  // Copy prompt: the literal sentence for the AI IDE
  await narrow.click('#gHead .msg.warn [data-prompt]');
  await waitToast(narrow, /Copied\./);
  expect(await narrow.evaluate(() => navigator.clipboard.readText())).toBe('In .specs/planning/tasks.md, rename the heading "### backlog" to "## Backlog" so SpecPilot\'s Tasks board reads the section, and update anything that refers to it.');
  // the warnings collapse for the session into a strip; Show brings them back; the notes stay
  await narrow.click('#gHead .msg.warn [data-hidewarn]');
  await narrow.locator('#gHead .msgbar').waitFor({ state: 'visible' });
  expect(await narrow.locator('#gHead .msgbar').textContent()).toContain('1 warning about tasks.md');
  expect(await narrow.locator('#gHead .msg.warn').count()).toBe(0);
  expect(await narrow.locator('#gHead .msg.info').count()).toBe(2);
  expect(await noSideScroll(narrow)).toBe(true);
  await narrow.click('#gHead .msgbar [data-showwarn]');
  await narrow.locator('#gHead .msg.warn').waitFor({ state: 'visible' });
  expect(await narrow.locator('#gHead .msgbar').count()).toBe(0);
  // hiding the Parked note keeps it hidden across a reload; the Later note stays shown
  await narrow.locator('#gHead .msg.info [data-hidenote]').first().click();
  await narrow.waitForFunction(() => document.querySelectorAll('#gHead .msg.info').length === 1);
  expect(await narrow.locator('#gHead .msg.info').textContent()).toContain('"## Later"');
  await narrow.reload();
  await waitView(narrow, 'v-board');
  await narrow.locator('#gHead .msg.warn').waitFor({ state: 'visible' });
  expect(await narrow.locator('#gHead .msg.info').count()).toBe(1);
  expect(await narrow.locator('#gHead .msg.info').textContent()).toContain('"## Later"');
  expect(await noSideScroll(narrow)).toBe(true);
  // the file put right: every message goes and the Backlog rows return
  writeFileSync(env.tasks(), before);
  for (const page of [wide, narrow]) {
    await page.locator('#gHead').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.querySelectorAll('#boardMode .row[data-col="backlog"]').length > 0);
  }
});

browserTest('a `## backlog` heading gets one Warning and no Note, and a lane with no heading at all gets the no-candidate prompt naming its columns', b, async open => {
  const lines = read(env.tasks()).split('\n');
  const at = lines.findIndex(l => l.trim() === '## Completed');
  writeFileSync(env.tasks(), lines.slice(0, at).join('\n').replace('## Backlog', '## backlog') + '\n');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(() => document.querySelectorAll('#gHead .msg.warn').length === 2);
  expect(await page.locator('#gHead .msg.info').count()).toBe(0);
  const warns = await page.locator('#gHead .msg.warn').allTextContents();
  expect(warns[0]).toContain('Warning The Backlog lane is empty: tasks.md has no "## Backlog" heading');
  expect(warns[0]).toContain('The file has "## backlog" instead');
  expect(warns[1]).toContain('Warning The Completed lane is empty: tasks.md has no "## Completed" heading');
  expect(warns[1]).toContain('The board reads "## Backlog", "## Current Sprint", "## Review" and "## Completed".'); // BL-113
  expect(warns[1]).toContain('Fix: edit .specs/planning/tasks.md and add a "## Completed" section, best done by your AI IDE');
  await page.locator('#gHead .msg.warn [data-prompt]').nth(1).click();
  await waitToast(page, /Copied\./);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('In .specs/planning/tasks.md, add a "## Completed" section (a table with #, ID and Description columns) so SpecPilot\'s Tasks board reads it, and update anything that refers to it.');
});

// BL-116: a known section whose tasks are plain lines or a list, not a table: a Warning per section, counted in the session strip
browserTest('a section whose tasks are lines or a list, not a table, gets a Warning per section at 1280px and 420px, counted in the strip', b, async open => {
  const before = read(env.tasks());
  const lines = before.split('\n');
  const bounds = (h: string): [number, number] => {
    const s = lines.findIndex(l => l.trim() === h);
    const e = lines.findIndex((l, i) => i > s && /^## /.test(l));
    return [s, e < 0 ? lines.length : e];
  };
  const [cs, ce] = bounds('## Completed'); // the later section first, so the earlier indices hold
  lines.splice(cs + 1, ce - cs - 1, '', '1. [CD-fixture-001] Listed, not tabled (2026-10-20)', '');
  const [bs, be] = bounds('## Backlog');
  lines.splice(bs + 1, be - bs - 1, '', '[BL-001] Line one', '[BL-002] Line two', '[BL-003] Line three', '');
  writeFileSync(env.tasks(), lines.join('\n'));
  const wide = (await open(srv, '#board')).page;
  const narrow = (await open(srv, '#board', { width: 420 })).page;
  for (const page of [wide, narrow]) {
    await waitView(page, 'v-board');
    await page.waitForFunction(() => document.querySelectorAll('#gHead .msg.warn').length === 2);
    const warns = await page.locator('#gHead .msg.warn').allTextContents();
    expect(warns[0]).toContain('Warning The Backlog lane shows none of the 3 lines under "## Backlog"');
    expect(warns[0]).toContain('They are not table rows. The board reads a markdown table with ID, Type, Priority and Description columns.');
    expect(warns[0]).toContain('Fix: edit .specs/planning/tasks.md and turn the section into a table with ID, Type, Priority and Description columns, one row per task, best done by your AI IDE so that every task keeps its ID and references.');
    expect(warns[1]).toContain('Warning The Completed lane shows none of the 1 line under "## Completed"');
    expect(warns[1]).toContain('a markdown table with #, ID and Description columns.');
    expect(await page.locator('#gHead .msg.info').count()).toBe(0);
    expect(await page.locator('#boardMode .row[data-col="backlog"]').count()).toBe(0);
    expect(await page.locator('#boardMode .row[data-col="completed"]').count()).toBe(0);
    expect(await page.locator('#boardMode .row[data-col="currentSprint"]').count()).toBeGreaterThan(0); // the untouched section still reads
  }
  expect(await noSideScroll(narrow)).toBe(true);
  await narrow.locator('#gHead .msg.warn [data-prompt]').nth(1).click();
  await waitToast(narrow, /Copied\./);
  expect(await narrow.evaluate(() => navigator.clipboard.readText())).toBe('In .specs/planning/tasks.md, turn the "## Completed" section into a markdown table with #, ID and Description columns, one row per task, keeping every task and its ID, so SpecPilot\'s Tasks board reads it.');
  await narrow.click('#gHead .msg.warn [data-hidewarn]');
  await narrow.locator('#gHead .msgbar').waitFor({ state: 'visible' });
  expect(await narrow.locator('#gHead .msgbar').textContent()).toContain('2 warnings about tasks.md');
  expect(await noSideScroll(narrow)).toBe(true);
  writeFileSync(env.tasks(), before);
  for (const page of [wide, narrow]) {
    await page.locator('#gHead').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.querySelectorAll('#boardMode .row[data-col="backlog"]').length > 0);
  }
});

// BL-120: a table whose header has another column count than its lane reads: a Warning per section, after the others, counted in the strip
browserTest('a table with the wrong column count gets a Warning per section at 1280px and 420px, counted in the strip', b, async open => {
  const before = read(env.tasks());
  const lines = before.split('\n');
  const header = (h: string, row: string, sep: string) => {
    const s = lines.findIndex(l => l.trim() === h);
    const i = lines.findIndex((l, j) => j > s && /^\|[\s:|-]+$/.test(l.trim()));
    lines.splice(i - 1, 2, row, sep);
  };
  const cs = lines.findIndex(l => l.trim() === '## Completed'); // the later section first, so the earlier indices hold
  const ce = lines.findIndex((l, i) => i > cs && /^## /.test(l));
  lines.splice(cs + 1, ce - cs - 1, '', '| ID | Task |', '|---|---|', '| CD-fixture-002 | Two cells, not three |', '| CD-fixture-003 | Another two-cell row |', '');
  header('## Backlog', '| ID | Description | Owner | Due |', '|---|---|---|---|');
  writeFileSync(env.tasks(), lines.join('\n'));
  const wide = (await open(srv, '#board')).page;
  const narrow = (await open(srv, '#board', { width: 420 })).page;
  for (const page of [wide, narrow]) {
    await waitView(page, 'v-board');
    await page.waitForFunction(() => document.querySelectorAll('#gHead .msg.warn').length === 3);
    const warns = await page.locator('#gHead .msg.warn').allTextContents();
    // BL-125: Backlog names neither of its shapes, so the title names both, and the lanes' shapes now differ
    expect(warns[0]).toContain('Warning The Backlog lane cannot read its table: it has 4 columns, ID, Description, Owner and Due; the board reads ID, Type, Priority and Description, or ID and Description');
    expect(warns[0]).toContain("The extra columns show inside each row's description.");
    expect(warns[0]).toContain('Fix: edit .specs/planning/tasks.md and give the table ID, Type, Priority and Description columns, one row per task, best done by your AI IDE so that every task keeps its ID and text.');
    expect(warns[2]).toContain('Warning Backlog, Current Sprint and Review have different table shapes');
    expect(warns[1]).toContain('Warning The Completed lane cannot read its table: it has 2 columns, the board reads 3');
    expect(warns[1]).toContain('2 rows are listed under Rows that could not be parsed.');
    expect(await page.locator('#boardMode .row[data-col="completed"]').count()).toBe(0);
    expect(await page.locator('#boardMode .row[data-col="backlog"]').count()).toBeGreaterThan(0); // more columns still read, extras in the description
  }
  expect(await noSideScroll(narrow)).toBe(true);
  await narrow.locator('#gHead .msg.warn [data-prompt]').nth(1).click();
  await waitToast(narrow, /Copied\./);
  expect(await narrow.evaluate(() => navigator.clipboard.readText())).toBe('In .specs/planning/tasks.md, turn the "## Completed" section into a markdown table with #, ID and Description columns, one row per task (numbered from 1 with the oldest entry first), keeping every task\'s ID and text, so SpecPilot\'s Tasks board reads it.');
  await narrow.click('#gHead .msg.warn [data-hidewarn]');
  await narrow.locator('#gHead .msgbar').waitFor({ state: 'visible' });
  expect(await narrow.locator('#gHead .msgbar').textContent()).toContain('3 warnings about tasks.md');
  expect(await noSideScroll(narrow)).toBe(true);
  writeFileSync(env.tasks(), before);
  for (const page of [wide, narrow]) {
    await page.locator('#gHead').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.querySelectorAll('#boardMode .row[data-col="completed"]').length > 0);
  }
});

browserTest('the tasks.md intro sits above the lanes, folded on load, and stays open through a live reload', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  expect(await page.evaluate(() => (document.querySelector('#gConv')!.compareDocumentPosition(document.querySelector('#boardMode')!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0)).toBe(true);
  expect(await page.locator('#gIntro').getAttribute('open')).toBeNull();
  expect(await page.locator('#gIntro .box').isVisible()).toBe(false);
  await page.click('#introSum');
  expect(await page.locator('#gIntro').getAttribute('open')).not.toBeNull();
  expect(await page.locator('#gIntro .box').textContent()).toContain('Task ID conventions');
  const lines = read(env.tasks()).split('\n');
  const sep = lines.findIndex((l, i) => i > lines.findIndex(x => x.trim() === '## Current Sprint') && /^\|---/.test(l));
  lines.splice(sep + 1, 0, '| CS-900 |  |  | Written outside the page |');
  writeFileSync(env.tasks(), lines.join('\n'));
  await page.waitForFunction(() => document.documentElement.dataset.rev === '1');
  expect(await page.locator('#gIntro').getAttribute('open')).not.toBeNull();
});

browserTest('the Tasks view, a task\'s details, the New Task dialog, the card menu and Archive have no sideways scroll at 420px; the lanes stack and the page scrolls', b, async open => {
  const backlog = addBacklogRows();
  const completed = addCompletedRows(40); // past the limit: Archive is drawn (BL-TB-06)
  writeFileSync(join(env.project, '.git', 'HEAD'), 'ref: refs/heads/feature\n');
  const { page } = await open(srv, '#board', { width: 420 });
  await waitView(page, 'v-board');
  await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="backlog"]').length === n, backlog);
  await page.waitForFunction(n => document.querySelectorAll('#boardMode .row[data-col="completed"]').length === n, completed); // BL-TB-07: every Completed row
  expect(await page.locator('#boardMode [data-more]').count()).toBe(0);
  expect(await noSideScroll(page)).toBe(true);
  expect(await pageScrolls(page)).toBe(true); // BL-TB-03: one column at its natural height, no lane scrolls on its own
  for (const col of ['backlog', 'currentSprint', 'completed']) {
    const [sh, ch] = await laneGeom(page, col);
    expect(sh).toBe(ch);
  }
  await row(page, 'backlog', 0).click();
  await page.waitForFunction(() => document.querySelector('#insp')!.classList.contains('open'));
  expect(await noSideScroll(page)).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#insp')!.classList.contains('open'));
  await newTask(page, 'backlog');
  await page.waitForFunction(() => document.querySelector('#taskVeil')!.classList.contains('open'));
  expect(await noSideScroll(page)).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#taskVeil')!.classList.contains('open'));
  await page.click('#introSum'); // the intro open (BL-TB-03)
  await page.waitForFunction(() => document.querySelector('#gIntro')!.hasAttribute('open'));
  expect(await noSideScroll(page)).toBe(true);
  expect(await pageScrolls(page)).toBe(true);
  // BL-225: the top bar's button inside the window, the dialog with a lane chosen, its empty-description error, and focus back on the button
  expect(await page.locator('#boardMode .gh [data-add]').count()).toBe(0);
  expect(await page.locator('#newTask').evaluate(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height >= 32; })).toBe(true);
  await newTask(page, 'currentSprint');
  await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
  expect(await page.locator('#ntLane [aria-checked="true"]').textContent()).toBe('Current Sprint');
  expect(await noSideScroll(page)).toBe(true);
  await page.click('#taskGo');
  await page.locator('#taskErr').waitFor({ state: 'visible' });
  expect(await page.locator('#taskErr').textContent()).toBe('Type a description for the task.');
  expect(await noSideScroll(page)).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#taskVeil')!.classList.contains('open'));
  await focusNew(page);
  expect(await noSideScroll(page)).toBe(true);
  // BL-TB-11: the ⋯ button shown without hover and inside the window; the menu open; a move from it with the Undo toast; Escape back to the card
  const dots = page.locator('#boardMode .card [data-menu="backlog:0"]');
  expect(await dots.evaluate(e => getComputedStyle(e).opacity)).toBe('1');
  const [dLeft, dRight] = await dots.evaluate(e => { const r = e.getBoundingClientRect(); return [r.left, r.right]; });
  expect(dLeft).toBeGreaterThanOrEqual(0);
  expect(dRight).toBeLessThanOrEqual(420);
  await dots.click();
  await menuOpen(page);
  expect(await noSideScroll(page)).toBe(true);
  const [mLeft, mRight] = await page.locator('#cardMenu').evaluate(e => { const r = e.getBoundingClientRect(); return [r.left, r.right]; });
  expect(mLeft).toBeGreaterThanOrEqual(0);
  expect(mRight).toBeLessThanOrEqual(420);
  await page.keyboard.press('Escape');
  await menuClosed(page);
  await rowFocused(page, 'backlog', 0);
  const beforeMenuMove = read(env.tasks());
  const menuRow = rowsIn(beforeMenuMove, 'Backlog')[0];
  await dots.click();
  await menuOpen(page);
  await page.locator('#cardMenu [role=menuitem]').first().click(); // Current Sprint, the lane's end
  await busyOpen(page); // BL-127: on a branch the move asks first
  expect(await noSideScroll(page)).toBe(true);
  await page.click('#busyGo');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(menuRow), 'the row in Current Sprint on disk');
  await waitToast(page, new RegExp(`${idOf(menuRow)} moved from ## Backlog to ## Current Sprint`));
  expect(await noSideScroll(page)).toBe(true);
  await page.click('#toast .tact');
  await until(() => read(env.tasks()) === beforeMenuMove, 'tasks.md back as it was');
  expect(await noSideScroll(page)).toBe(true);
  // BL-TB-06 (D8): Archive in the Completed header; the dialog warning about the branch; the archived state; nothing to archive
  expect(await laneArchive(page).count()).toBe(1);
  const [aLeft, aRight, ghLeft, ghRight] = await page.evaluate(() => {
    const gh = document.querySelector('#boardMode .gl[data-col="completed"] .gh')!;
    const r = gh.querySelector('[data-archive]')!.getBoundingClientRect();
    const h = gh.getBoundingClientRect();
    return [r.left, r.right, h.left, h.right];
  });
  expect(aLeft).toBeGreaterThanOrEqual(ghLeft);
  expect(aRight).toBeLessThanOrEqual(ghRight);
  expect(aRight).toBeLessThanOrEqual(420);
  const { after, moved } = archivePlan();
  await laneArchive(page).click();
  await archOpen(page);
  expect(await page.locator('#archGates .gate.warn').count()).toBe(1); // the branch; the limit gate is passed
  expect(await gateText(page, 0)).toMatch(/^On branch feature\. Archive is recommended/);
  expect(await page.locator('#archGo').isDisabled()).toBe(true);
  expect(await noSideScroll(page)).toBe(true);
  await page.check('#archGates input');
  await page.click('#archGo');
  await until(() => read(env.tasks()) === after, 'tasks.md without the archived rows');
  await waitToast(page, new RegExp(`^Moved ${moved} rows from ## Completed`));
  await archClosed(page);
  expect(await page.locator('#boardMode .row[data-col="completed"]').count()).toBe(completed - moved);
  expect(await noSideScroll(page)).toBe(true);
  expect(await pageScrolls(page)).toBe(true);
  await laneArchive(page).click(); // nothing left: the dialog says so
  await archOpen(page);
  expect(await page.locator('#archGates .gate.off').count()).toBe(1);
  expect(await page.locator('#archGo').isDisabled()).toBe(true);
  expect(await noSideScroll(page)).toBe(true);
  await page.keyboard.press('Escape');
  await archClosed(page);
  await focusOnArchive(page);
});

// BL-TB-11: a card's context menu, built from the move table the server sends.
const menuOpen = (page: Page) => page.waitForFunction(() => !(document.querySelector('#cardMenu') as HTMLElement).hidden);
const menuClosed = (page: Page) => page.waitForFunction(() => (document.querySelector('#cardMenu') as HTMLElement).hidden);
/** The items' labels, without the key hints. */
const menuLabels = (page: Page) => page.$$eval('#cardMenu [role=menuitem]', els => els.map(e => e.firstChild!.textContent));
const itemFocused = (page: Page, k: number) => page.waitForFunction(n => document.activeElement === document.querySelectorAll('#cardMenu [role=menuitem]')[n], k);
const rowFocused = (page: Page, col: string, i: number) =>
  page.waitForFunction(([c, n]) => document.activeElement?.matches(`#boardMode .row[data-col="${c}"][data-i="${n}"]`) ?? false, [col, i] as [string, number]);
/** The item whose label (its first text node, before any key hint) is `label`. */
async function item(page: Page, label: string) {
  const k = await page.$$eval('#cardMenu [role=menuitem]', (els, l) => els.findIndex(e => e.firstChild!.textContent === l), label);
  expect(k).toBeGreaterThanOrEqual(0);
  return page.locator('#cardMenu [role=menuitem]').nth(k);
}

browserTest('a card\'s menu opens by right-click, Shift+F10 and the ⋯ button; its items come from the move table; a move from it is one line with Undo, a Completed card offers details and Copy ID only', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const before = read(env.tasks());
  const first = rowsIn(before, 'Backlog')[0];
  const sprint = rowsIn(before, 'Current Sprint').length;
  // Every card has one menu button: a `Move` link, always visible, on Backlog and Current Sprint (BL-226); the ⋯ button on the
  // other lanes, transparent at 1280px until the card is hovered or focused.
  expect(await page.locator('#boardMode .card [data-menu]').count()).toBe(await page.locator('#boardMode .row[data-col]').count());
  expect(await page.locator('#boardMode .gl:is([data-col="backlog"],[data-col="currentSprint"]) .card .dots').count()).toBe(0);
  expect(await page.locator('#boardMode .gl:is([data-col="review"],[data-col="completed"],[data-col="wontDo"]) .card .mv').count()).toBe(0);
  for (const c of ['review', 'completed', 'wontDo']) expect(await page.locator(`#boardMode .gl[data-col="${c}"] .card .dots`).count()).toBe(await page.locator(`#boardMode .row[data-col="${c}"]`).count()); // ⋯ stays on the lanes a card does not leave freely
  const dots = page.locator('#boardMode .card .mv[data-menu="backlog:0"]');
  expect(await dots.textContent()).toBe('Move');
  expect(await dots.getAttribute('aria-label')).toBe(`Move ${idOf(first)}`);
  expect(await dots.evaluate(e => [getComputedStyle(e).opacity, getComputedStyle(e).textDecorationLine, +getComputedStyle(e).fontWeight >= 700])).toEqual(['1', 'underline', true]);
  expect(await row(page, 'backlog', 0).locator('.chev').count()).toBe(0);
  const rdots = '#boardMode .card .dots[data-menu="review:0"]';
  expect(await page.locator(rdots).evaluate(e => getComputedStyle(e).opacity)).toBe('0');
  await row(page, 'review', 0).hover();
  await page.waitForFunction(q => getComputedStyle(document.querySelector(q)!).opacity === '1', rdots);
  await page.mouse.move(5, 5);
  await page.waitForFunction(q => getComputedStyle(document.querySelector(q)!).opacity === '0', rdots);
  await row(page, 'review', 0).focus();
  await page.waitForFunction(q => getComputedStyle(document.querySelector(q)!).opacity === '1', rdots);
  const alt = await altKey(page);
  // Right-click: the items in order, the hint on the key's move, no Move up on the first card; arrows wrap; Escape back to the card.
  await row(page, 'backlog', 0).click({ button: 'right' });
  await menuOpen(page);
  expect(await menuLabels(page)).toEqual(['Move to Current Sprint', 'Move down', 'Copy "Do it" prompt', 'Open details', 'Copy ID']);
  expect(await page.locator('#cardMenu .mh').count()).toBe(0); // the `Move to` heading is gone; a thin line between the groups
  expect(await page.locator('#cardMenu [role=separator]').count()).toBe(3);
  expect(await page.locator('#cardMenu [role=menuitem] .hint').allTextContents()).toEqual([alt + '→', alt + '↓']);
  expect(await page.locator('#cardMenu [role=menuitem]').first().evaluate(e => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(38);
  expect(await page.locator('#cardMenu [role=menuitem]').first().getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowRight');
  await itemFocused(page, 0);
  await page.keyboard.press('ArrowUp');
  await itemFocused(page, 4);
  await page.keyboard.press('ArrowDown');
  await itemFocused(page, 0);
  await page.keyboard.press('End');
  await itemFocused(page, 4);
  await page.keyboard.press('Home');
  await itemFocused(page, 0);
  await page.keyboard.press('End');
  await itemFocused(page, 4);
  await page.locator('#cardMenu [role=separator]').first().click(); // a press inside the menu (here on a line between groups) does not close it
  await menuOpen(page);
  await itemFocused(page, 4);
  await page.keyboard.press('Escape');
  await menuClosed(page);
  await rowFocused(page, 'backlog', 0);
  expect(await dots.getAttribute('aria-expanded')).toBe('false');
  // Shift+F10 on the focused card; the default target is the lane's end; the toast's Undo puts the file back.
  await page.keyboard.press('Shift+F10');
  await menuOpen(page);
  expect(await dots.getAttribute('aria-expanded')).toBe('true');
  await (await item(page, 'Move to Current Sprint')).click();
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(first), 'the row in Current Sprint on disk');
  const after = read(env.tasks());
  expect(after.split('\n').sort()).toEqual(before.split('\n').sort());
  expect(rowsIn(after, 'Current Sprint')[sprint]).toBe(first);
  await waitToast(page, new RegExp(`${idOf(first)} moved from ## Backlog to ## Current Sprint`));
  await rowFocused(page, 'currentSprint', sprint);
  await page.click('#toast .tact');
  await until(() => read(env.tasks()) === before, 'tasks.md back as it was');
  await rowFocused(page, 'backlog', 0);
  // The Move link; from the end of Current Sprint, `Move to top` puts the row first; Move down swaps it with the next row.
  await dots.click();
  await menuOpen(page);
  await (await item(page, 'Move to Current Sprint')).click();
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint')[sprint] === first, 'the row last in Current Sprint');
  await rowFocused(page, 'currentSprint', sprint);
  await row(page, 'currentSprint', sprint).click({ button: 'right' });
  await menuOpen(page);
  expect(await menuLabels(page)).toEqual(['Move to Backlog', 'Move to Review', 'Move to top', 'Move up', 'Copy "Do it" prompt', 'Open details', 'Copy ID']); // Review since BL-113
  expect(await page.locator('#cardMenu [role=menuitem] .hint').allTextContents()).toEqual([alt + '←', alt + '→', alt + '↑']);
  await (await item(page, 'Move to top')).click();
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint')[0] === first, 'the row first in Current Sprint');
  await waitToast(page, new RegExp(`${idOf(first)} moved within ## Current Sprint`));
  await rowFocused(page, 'currentSprint', 0);
  await row(page, 'currentSprint', 0).click({ button: 'right' });
  await menuOpen(page);
  expect(await menuLabels(page)).toEqual(['Move to Backlog', 'Move to Review', 'Move down', 'Copy "Do it" prompt', 'Open details', 'Copy ID']);
  await (await item(page, 'Move down')).click();
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint')[1] === first, 'the row second in Current Sprint');
  await waitToast(page, new RegExp(`${idOf(first)} moved within ## Current Sprint`));
  await rowFocused(page, 'currentSprint', 1);
  // the prompt to paste to an agent
  await row(page, 'currentSprint', 1).click({ button: 'right' });
  await menuOpen(page);
  await (await item(page, 'Copy "Do it" prompt')).click();
  await waitToast(page, /^Copied\.$/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Do ${idOf(first)} from .specs/planning/tasks.md. Move it to Review when it is ready for me.`);
  await rowFocused(page, 'currentSprint', 1);
  // A Completed card: Open details and Copy ID only; Copy ID puts the ID cell on the clipboard; Open details opens the inspector on it.
  const doneId = rowsIn(before, 'Completed')[0].split('|')[2].trim();
  await row(page, 'completed', 0).click({ button: 'right' });
  await menuOpen(page);
  expect(await menuLabels(page)).toEqual(['Open details', 'Copy ID']);
  expect(await page.locator('#cardMenu .mh').count()).toBe(0);
  await (await item(page, 'Copy ID')).click();
  await waitToast(page, /^Copied\.$/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(doneId);
  await rowFocused(page, 'completed', 0);
  await page.keyboard.press('Shift+F10');
  await menuOpen(page);
  await (await item(page, 'Open details')).click();
  await page.waitForFunction(() => document.querySelector('#insp')!.classList.contains('open'));
  expect(await page.locator('#insp .ih .pill').textContent()).toBe('Completed');
  expect(await page.locator('#insp .ih .id').last().textContent()).toBe(doneId);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#insp')!.classList.contains('open'));
  // A live reload closes an open menu and leaves focus on its card; a click outside closes it too.
  await row(page, 'backlog', 0).click({ button: 'right' });
  await menuOpen(page);
  await reloadThrough(page, 'CS-902');
  await menuClosed(page);
  await rowFocused(page, 'backlog', 0);
  await row(page, 'backlog', 0).click({ button: 'right' });
  await menuOpen(page);
  await page.mouse.click(5, 5);
  await menuClosed(page);
});

// ---- BL-113: the Review lane (Approve, Send back, History), the Won't do strip, the toast's × (BL-UI-03)
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** Open, and done sliding in, so positions read after it are settled (BL-163). One predicate: getAnimations() flushes style, so it sees the slide in the same poll as the class. */
const inspOpen = (page: Page) => page.waitForFunction(() => { const el = document.querySelector('#insp')!; return el.classList.contains('open') && el.getAnimations().length === 0; });
const inspClosed = (page: Page) => page.waitForFunction(() => !document.querySelector('#insp')!.classList.contains('open'));
const formOpen = (page: Page) => page.waitForFunction(() => !(document.querySelector('#rvForm') as HTMLElement | null)?.hidden && document.activeElement?.id === 'rvNote');
const formClosed = (page: Page) => page.waitForFunction(() => (document.querySelector('#rvForm') as HTMLElement | null)?.hidden === true);
const toastHidden = (page: Page, timeout = 10000) => page.waitForFunction(() => !document.querySelector('#toast')!.classList.contains('show'), undefined, { timeout });
/** The fixture's Review row, as the file has it. */
const REVIEW_ROW = '| CS-801 | chore |  | Fixture review row Sent back 2026-10-01: an earlier note |';
/** The row with `suffix` appended inside its cell, before the closing pipe. */
const mark = (suffix: string) => REVIEW_ROW.slice(0, -2) + suffix + ' |';

browserTest('the five lanes: the Review header\'s HITL abbr and empty text, the Won\'t do strip folded by default, opened and closed by its title, read-only with the Reason in the panel; lanes without their heading are not drawn', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const hitl = page.locator('#boardMode .gl[data-col="review"] .gh abbr.hitl');
  expect(await hitl.textContent()).toBe('HITL');
  expect(await hitl.getAttribute('title')).toBe('Human-in-the-loop: you check the agent\'s work here before it counts as done');
  expect(await hitl.getAttribute('aria-label')).toBe('Human-in-the-loop: you check the agent\'s work here before it counts as done');
  expect(await page.locator('#boardMode .gl[data-col="review"] .gh .cnt').textContent()).toBe('1');
  expect(await page.locator('#boardMode .gl[data-col="review"] .gh [data-add]').count()).toBe(0); // no Add on Review
  // no view has a width cap (the developer's call, 2026-10-21): the board fills the content column at 1280px and at 1920px, and the file view too
  const fills = (p: Page) => p.evaluate(() => { const c = document.querySelector('#content')!; const cs = getComputedStyle(c); return Math.abs(document.querySelector('#v-board')!.getBoundingClientRect().width - (c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight))) < 1; });
  expect(await fills(page)).toBe(true);
  expect(await page.locator('#v-board').evaluate(e => e.getBoundingClientRect().width)).toBeGreaterThan(880);
  const wide = (await open(srv, '#board', { width: 1920 })).page;
  await waitView(wide, 'v-board');
  await wide.waitForFunction(() => document.querySelectorAll('#boardMode .gl[data-col]').length === 5);
  expect(await fills(wide)).toBe(true);
  expect(await wide.locator('#v-board').evaluate(e => e.getBoundingClientRect().width)).toBeGreaterThan(1060);
  expect(await wide.locator('#v-file').evaluate(e => getComputedStyle(e).maxWidth)).toBe('none'); // the other views have none either
  await wide.close();
  // the strip: folded, the box hidden, a narrow column; the title opens it
  const strip = page.locator('#boardMode .gl[data-col="wontDo"]');
  expect(await strip.getAttribute('class')).toContain('fold');
  expect(await strip.locator('.box').isHidden()).toBe(true);
  expect(await strip.locator('[data-fold]').getAttribute('aria-expanded')).toBe('false');
  expect(await strip.evaluate(e => e.getBoundingClientRect().width)).toBeLessThan(60);
  expect(await page.locator('#boardMode .row[data-col="wontDo"]').first().isVisible()).toBe(false);
  await strip.locator('[data-fold]').click();
  await page.waitForFunction(() => document.querySelector('#boardMode .gl[data-col="wontDo"] [data-fold]')?.getAttribute('aria-expanded') === 'true');
  expect(await page.locator('#boardMode .gl[data-col="wontDo"]').getAttribute('class')).not.toContain('fold');
  expect(await page.locator('#boardMode .row[data-col="wontDo"]').count()).toBe(1);
  expect(await page.locator('#boardMode .row[data-col="wontDo"]').isVisible()).toBe(true);
  expect(await page.locator('#boardMode .row[data-col="wontDo"][draggable="true"]').count()).toBe(0); // read-only, like Completed
  expect(await page.locator('#boardMode .gl[data-col="wontDo"] .gh [data-add]').count()).toBe(0);
  await page.waitForFunction(() => document.activeElement?.hasAttribute('data-fold') ?? false); // focus stays on the title through the redraw
  await row(page, 'wontDo', 0).click({ button: 'right' });
  await menuOpen(page);
  expect(await menuLabels(page)).toEqual(['Open details', 'Copy ID']);
  await (await item(page, 'Open details')).click();
  await inspOpen(page);
  expect(await page.locator('#insp .ih .pill').first().textContent()).toBe("Won't do");
  expect(await page.locator('#insp .gl .gh', { hasText: 'Reason' }).count()).toBe(1);
  expect(await page.locator('#insp .desc').last().textContent()).toBe('Not needed');
  await page.keyboard.press('Escape');
  await inspClosed(page);
  await page.locator('#boardMode .gl[data-col="wontDo"] [data-fold]').click();
  await page.waitForFunction(() => document.querySelector('#boardMode .gl[data-col="wontDo"] [data-fold]')?.getAttribute('aria-expanded') === 'false');
  expect(await page.locator('#boardMode .gl[data-col="wontDo"] .box').isHidden()).toBe(true);
  // an empty Review lane says so; without its heading the lane is not drawn and the Warning says "not shown"; without Won't do: no lane, no warning
  const before = read(env.tasks());
  writeFileSync(env.tasks(), before.replace(REVIEW_ROW + '\n', ''));
  await page.waitForFunction(() => document.querySelector('#boardMode .gl[data-col="review"] .empty') !== null);
  expect(await page.locator('#boardMode .gl[data-col="review"] .empty').textContent()).toBe('Nothing waiting for you. Agents move finished work here.');
  const lines = before.split('\n');
  const cut = (heading: string) => {
    const s = lines.findIndex(l => l.trim() === heading);
    const e = lines.findIndex((l, i) => i > s && /^## /.test(l));
    return [...lines.slice(0, s), ...lines.slice(e < 0 ? lines.length : e)].join('\n');
  };
  const lanesAre = (page: Page, cols: string[]) => page.waitForFunction(c => Array.from(document.querySelectorAll('#boardMode .gl[data-col]')).map(e => (e as HTMLElement).dataset.col).join() === c, cols.join());
  writeFileSync(env.tasks(), cut('## Review'));
  await lanesAre(page, ['backlog', 'currentSprint', 'completed', 'wontDo']);
  await page.locator('#gHead .msg.warn').waitFor({ state: 'visible' });
  expect(await page.locator('#gHead .msg.warn').textContent()).toContain('Warning The Review lane is not shown: tasks.md has no "## Review" heading');
  writeFileSync(env.tasks(), cut("## Won't do"));
  await lanesAre(page, ['backlog', 'currentSprint', 'review', 'completed']);
  await page.locator('#gHead').waitFor({ state: 'hidden' });
  writeFileSync(env.tasks(), before);
  await page.waitForFunction(() => document.querySelectorAll('#boardMode .gl[data-col]').length === 5);
});

browserTest('Approve from the panel appends the dated marker as one line, shows the chip, toasts with Undo and ×; Undo puts the file back; the × hides a toast early and a toast left alone hides on its timer', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const before = read(env.tasks());
  await row(page, 'review', 0).click();
  await inspOpen(page);
  expect(await page.locator('#insp .hist').count()).toBe(1); // History: the fixture's earlier note
  expect(await page.locator('#insp .hist .hd').textContent()).toBe('Sent back 2026-10-01');
  expect(await page.locator('#insp .hist .hn').textContent()).toBe('an earlier note');
  expect(await page.locator('#rvForm').isHidden()).toBe(true);
  await page.click('#rvApprove');
  const approved = mark(` Approved ${today()}`);
  await until(() => rowsIn(read(env.tasks()), 'Review')[0] === approved, 'the Approved marker on disk');
  const after = read(env.tasks());
  expect(after.split('\n').length).toBe(before.split('\n').length);
  expect(after.split('\n').filter(l => !before.split('\n').includes(l))).toEqual([approved]); // one line changed
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="review"] .chip.green')?.textContent === 'Approved');
  await waitToast(page, /^CS-801 approved: marked in planning\/tasks\.md\. Next: tell your agent to wrap it up; it writes the Completed entry\./); // D14
  expect(await page.locator('#toast .tact').textContent()).toBe('Undo');
  expect(await page.locator('#toast .tx').getAttribute('aria-label')).toBe('Dismiss');
  await inspOpen(page); // the panel stays, on the same row, without an Approve button now
  expect(await page.locator('#rvApprove').count()).toBe(0);
  expect(await page.locator('#rvSend').count()).toBe(1);
  expect(await page.locator('#insp .ih .pill').last().textContent()).toBe('Approved');
  expect(await page.locator('#rvDone').textContent()).toBe(`Approved ${today()}. Tell your agent to wrap it up: it writes the Completed entry (number, CD ID, commit) and the row leaves Review.`); // D14
  expect(await page.locator('#rvCopy').count()).toBe(1); // Copy prompt itself is checked in the 420px case: its toast would replace this one's Undo
  await page.waitForFunction(() => document.activeElement?.id === 'rvSend' || document.activeElement?.id === 'rvCopy');
  await page.click('#toast .tact');
  await until(() => read(env.tasks()) === before, 'tasks.md back as it was');
  await waitToast(page, /^CS-801 is no longer marked Approved/);
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="review"] .chip.green') === null);
  expect(await page.locator('#rvApprove').count()).toBe(1);
  expect(await page.locator('#rvDone').count()).toBe(0);
  // BL-UI-03: × hides the toast before its 8 s timer (the toast is shown again by Copy ID); a toast left alone hides by itself (D13: every toast 8 s)
  await page.keyboard.press('Escape');
  await inspClosed(page);
  await row(page, 'backlog', 0).click({ button: 'right' });
  await menuOpen(page);
  await (await item(page, 'Copy ID')).click();
  await waitToast(page, /^Copied\.$/);
  const t0 = Date.now();
  await page.click('#toast .tx');
  await toastHidden(page);
  expect(Date.now() - t0).toBeLessThan(1500);
  await row(page, 'backlog', 0).click({ button: 'right' });
  await menuOpen(page);
  await (await item(page, 'Copy ID')).click();
  await page.waitForFunction(() => document.querySelector('#toast')!.classList.contains('show') && /^Copied\.$/.test(document.querySelector('#toast')!.textContent ?? '')); // shown again (the hidden toast still holds the old text)
  const t1 = Date.now();
  await toastHidden(page, 12000); // the 8 s timer
  expect(Date.now() - t1).toBeGreaterThan(7000);
});

browserTest('Send back with a note (a line break and a | typed) writes one space and \\|, moves the row to the top of Current Sprint, closes the panel and toasts; Undo restores the file; no note gives the dot form; Escape and Cmd+Enter; the menu items', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const before = read(env.tasks());
  await row(page, 'review', 0).click();
  await inspOpen(page);
  await page.click('#rvSend');
  await formOpen(page);
  expect(await page.locator('#rvApprove').isHidden()).toBe(true);
  expect(await page.locator('#rvSend').isHidden()).toBe(true);
  expect(await page.locator('#inspFoot label').textContent()).toBe('What needs fixing? (optional)');
  expect(await page.locator('#rvCount').textContent()).toBe('0/200');
  await page.keyboard.type('tests | docs');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('missing');
  expect(await page.locator('#rvCount').textContent()).toBe('20/200');
  // Escape cancels and returns focus to Send back; the typed text is not sent
  await page.keyboard.press('Escape');
  await formClosed(page);
  await page.waitForFunction(() => document.activeElement?.id === 'rvSend');
  await inspOpen(page);
  expect(read(env.tasks())).toBe(before);
  await page.click('#rvSend');
  await formOpen(page);
  expect(await page.inputValue('#rvNote')).toBe(''); // a fresh box
  await page.keyboard.type('tests | docs');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('missing');
  await page.click('#rvGo');
  const sent = mark(` Sent back ${today()}: tests \\| docs missing`);
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint')[0] === sent, 'the row first in Current Sprint with the note (D12)');
  const after = read(env.tasks());
  expect(after.split('\n').length).toBe(before.split('\n').length);
  expect(rowsIn(after, 'Review')).toEqual([]);
  expect(after.split('\n').filter(l => !before.split('\n').includes(l))).toEqual([sent]);
  await inspClosed(page);
  await waitToast(page, /^Sent CS-801 back to Current Sprint/);
  await page.waitForFunction(i => document.activeElement?.matches(`#boardMode .row[data-col="currentSprint"][data-i="${i}"]`) ?? false, 0);
  expect(await row(page, 'currentSprint', 0).textContent()).toContain('tests \\| docs missing'); // the cell as the file has it, backslash included
  await row(page, 'currentSprint', 0).click(); // ...and in the panel's Description box
  await inspOpen(page);
  expect(await page.locator('#insp .desc').first().textContent()).toContain('tests \\| docs missing');
  await page.keyboard.press('Escape');
  await inspClosed(page);
  await page.click('#toast .tact');
  await until(() => read(env.tasks()) === before, 'tasks.md back as it was');
  await waitToast(page, /^CS-801 is back in ## Review/);
  await page.waitForFunction(() => document.activeElement?.matches('#boardMode .row[data-col="review"][data-i="0"]') ?? false);
  // a plain move back after a send back keeps the note, which History then lists with its backslash
  await row(page, 'review', 0).click();
  await inspOpen(page);
  await page.click('#rvSend');
  await formOpen(page);
  await page.keyboard.type('a | b');
  await page.click('#rvGo');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint')[0] === mark(` Sent back ${today()}: a \\| b`), 'the second note on disk');
  await inspClosed(page);
  await waitToast(page, /^Sent CS-801 back to Current Sprint/);
  await page.waitForFunction(i => document.activeElement?.matches(`#boardMode .row[data-col="currentSprint"][data-i="${i}"]`) ?? false, 0);
  await page.keyboard.press('Alt+ArrowRight'); // Current Sprint → Review, the line as it is
  await until(() => rowsIn(read(env.tasks()), 'Review')[0] === mark(` Sent back ${today()}: a \\| b`), 'the row back in Review with its note');
  await waitToast(page, /moved from ## Current Sprint to ## Review/);
  await row(page, 'review', 0).click();
  await inspOpen(page);
  expect(await page.locator('#insp .hist .hn').allTextContents()).toEqual(['an earlier note', 'a \\| b']);
  await page.keyboard.press('Escape');
  await inspClosed(page);
  const rev = Number(await page.evaluate(() => document.documentElement.dataset.rev || 0));
  writeFileSync(env.tasks(), before); // the fixture as it was for the rest of the case
  await page.waitForFunction(r => Number(document.documentElement.dataset.rev || 0) > r, rev); // its reload drawn, so the next send has its hash (BL-163)
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="review"] .chip.green') === null && document.querySelectorAll('#boardMode .row[data-col="currentSprint"]').length === 2);
  // no note: the dot form, sent with Cmd/Ctrl+Enter from the box; the History of a row that was sent back before lists both notes when it comes back
  await row(page, 'review', 0).click();
  await inspOpen(page);
  await page.click('#rvSend');
  await formOpen(page);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
  const dot = mark(` Sent back ${today()}.`);
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint')[0] === dot, 'the dot form on disk');
  await inspClosed(page);
  await waitToast(page, /^Sent CS-801 back to Current Sprint/);
  // the context menu of a Review card: Approve and Send back… first, then the table's items; Send back… opens the panel with the box open
  await page.click('#toast .tact');
  await until(() => read(env.tasks()) === before, 'tasks.md back as it was');
  await waitToast(page, /^CS-801 is back in ## Review/); // the page has applied the payload (a menu opened before that would close on the redraw)
  await page.waitForFunction(() => document.activeElement?.matches('#boardMode .row[data-col="review"][data-i="0"]') ?? false);
  await row(page, 'review', 0).click({ button: 'right' });
  await menuOpen(page);
  expect(await menuLabels(page)).toEqual(['Approve', 'Send back…', 'Open details', 'Copy ID']); // D16: no plain move out of Review
  expect(await page.locator('#cardMenu .mh').count()).toBe(0);
  await (await item(page, 'Send back…')).click();
  await inspOpen(page);
  await formOpen(page);
  await page.keyboard.press('Escape');
  await formClosed(page);
  await page.keyboard.press('Escape');
  await inspClosed(page);
  await row(page, 'review', 0).click({ button: 'right' });
  await menuOpen(page);
  await (await item(page, 'Approve')).click();
  await until(() => rowsIn(read(env.tasks()), 'Review')[0] === mark(` Approved ${today()}`), 'the Approved marker on disk');
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="review"] .chip.green')?.textContent === 'Approved'); // drawn by the page's apply
  await page.keyboard.press('Escape'); // the panel the menu's Approve opened
  await inspClosed(page);
  await row(page, 'review', 0).click({ button: 'right' });
  await menuOpen(page);
  expect(await menuLabels(page)).toEqual(['Send back…', 'Open details', 'Copy ID']); // approved: no Approve item
  await page.keyboard.press('Escape');
  await menuClosed(page);
  // D15: a Review card cannot go to Completed from the page; a drag onto the lane and Alt+→ say why instead of refusing in silence
  const hint = /^Nothing moves to Completed from here\. Approve the card in Review, then tell your agent to wrap it up: it writes the Completed entry\.$/;
  const fileBeforeHint = read(env.tasks());
  await row(page, 'review', 0).dragTo(page.locator('#boardMode .gl[data-col="completed"] .gh'));
  await waitToast(page, hint);
  expect(read(env.tasks())).toBe(fileBeforeHint);
  expect(await page.locator('#boardMode .gl.drop').count()).toBe(0);
  await page.click('#toast .tx');
  await toastHidden(page);
  await row(page, 'review', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await waitToast(page, hint);
  expect(read(env.tasks())).toBe(fileBeforeHint);
  expect(rowsIn(read(env.tasks()), 'Review')[0]).toBe(mark(` Approved ${today()}`)); // still in Review
  // D16: Alt+← and a drag out of Review are Send backs without a note, so an approved row loses its Approved state on the way out (the dot marker is now last) and comes back unapproved
  await row(page, 'review', 0).focus();
  await page.keyboard.press('Alt+ArrowLeft');
  const out = mark(` Approved ${today()} Sent back ${today()}.`);
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint')[0] === out, 'the approved row sent back without a note, first in Current Sprint');
  await waitToast(page, /^Sent CS-801 back to Current Sprint/);
  await page.waitForFunction(() => document.activeElement?.matches('#boardMode .row[data-col="currentSprint"][data-i="0"]') ?? false);
  await page.keyboard.press('Alt+ArrowRight'); // back to Review as a plain move: no chip now
  await busyOpen(page); // BL-127: the fixture was written from outside above, so the move into Review asks first
  await page.click('#busyGo');
  await until(() => rowsIn(read(env.tasks()), 'Review')[0] === out, 'the row back in Review');
  await page.waitForFunction(() => document.querySelectorAll('#boardMode .row[data-col="review"]').length === 1 && document.querySelector('#boardMode .row[data-col="review"] .chip.green') === null);
  await row(page, 'review', 0).dragTo(page.locator('#boardMode .gl[data-col="currentSprint"] .gh'));
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint')[0] === mark(` Approved ${today()} Sent back ${today()}. Sent back ${today()}.`), 'a drag out of Review is a Send back too');
});

browserTest('a Send back refused by the server (the file changed under a slow poll) shows the text in the footer with the note kept; the Review panel, its note box, its error, the strip and the lanes have no sideways scroll at 420px', b, async open => {
  const slow = await serve(env, [env.project], { pollMs: 60000 });
  try {
    const { page } = await open(slow, '#board', { width: 420 });
    await waitView(page, 'v-board');
    expect(await page.$$eval('#boardMode .gl[data-col]', els => els.map(e => (e as HTMLElement).dataset.col))).toEqual(['backlog', 'currentSprint', 'review', 'completed', 'wontDo']);
    expect(await noSideScroll(page)).toBe(true);
    await page.locator('#boardMode .gl[data-col="wontDo"] [data-fold]').click();
    await page.waitForFunction(() => document.querySelector('#boardMode .gl[data-col="wontDo"] [data-fold]')?.getAttribute('aria-expanded') === 'true');
    expect(await noSideScroll(page)).toBe(true);
    await row(page, 'review', 0).click();
    await inspOpen(page);
    expect(await noSideScroll(page)).toBe(true); // idle: the footer in view once the panel has slid in
    await page.waitForFunction(() => { const r = document.querySelector('#inspFoot')!.getBoundingClientRect(); return r.left >= 0 && r.right <= 420 && r.bottom <= innerHeight; });
    await page.click('#rvSend');
    await formOpen(page);
    expect(await noSideScroll(page)).toBe(true); // the note box open
    const changed = read(env.tasks()).replace('# Task Tracking', '# Task Tracking\n\nEdited outside the page.');
    writeFileSync(env.tasks(), changed);
    await page.keyboard.type('kept note');
    await page.click('#rvGo');
    await page.locator('#rvErr').waitFor({ state: 'visible' });
    expect(await page.locator('#rvErr').textContent()).toBe(taskMover.REVIEW_STALE_ERROR);
    expect(await page.inputValue('#rvNote')).toBe('kept note');
    expect(read(env.tasks())).toBe(changed);
    expect(await noSideScroll(page)).toBe(true); // the error shown
    // a note the server refuses (over 200 code points, past the box's own limit) shows its reason the same way
    await page.evaluate(() => { (document.querySelector('#rvNote') as HTMLTextAreaElement).value = 'x'.repeat(201); });
    await page.click('#rvGo');
    await page.waitForFunction(() => document.querySelector('#rvErr')?.textContent === 'The note is longer than 200 characters.');
    expect(read(env.tasks())).toBe(changed);
    expect(await noSideScroll(page)).toBe(true);
    await page.keyboard.press('Escape');
    await formClosed(page);
    await page.click('#rvApprove'); // the page now holds the fresh hash: the approve lands, with its toast's Undo and × inside the window
    await until(() => rowsIn(read(env.tasks()), 'Review')[0] === mark(` Approved ${today()}`), 'the Approved marker on disk');
    await waitToast(page, /^CS-801 approved: marked/);
    expect(await noSideScroll(page)).toBe(true); // the approved row's note and Copy prompt in the footer at 420px
    expect(await page.locator('#rvDone').textContent()).toBe(`Approved ${today()}. Tell your agent to wrap it up: it writes the Completed entry (number, CD ID, commit) and the row leaves Review.`);
    await page.click('#rvCopy'); // D14: the wrap-up line for the agent
    await waitToast(page, /^Copied\.$/);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('CS-801 is approved in .specs/planning/tasks.md: write its Completed entry with the number, CD ID and commit, and remove the row from ## Review.');
    const [tl, tr] = await page.locator('#toast').evaluate(e => { const r = e.getBoundingClientRect(); return [r.left, r.right]; });
    expect(tl).toBeGreaterThanOrEqual(0);
    expect(tr).toBeLessThanOrEqual(420);
    expect(await noSideScroll(page)).toBe(true);
  } finally {
    await slow.close();
  }
}, [/status of 409/, /status of 422/]);

// ---- BL-125: Type and Priority. The fixture's three moving lanes are typed: BL-001 feat P1, CS-001 bug P2, CS-801 chore.

/** The row of the fixture's file with this ID. */
const fileRow = (id: string) => read(env.tasks()).split('\n').find(l => l.startsWith(`| ${id} |`));
/** The texts and classes on a card's bottom line, in order. */
const trail = (page: Page, col: string, i: number) => row(page, col, i).locator('.trail > span').evaluateAll(els => els.map(e => `${e.className}:${e.textContent}`));
/** The fixture with Current Sprint's table plain again: the shape a file from before BL-125 has. */
function plainSprint(): void {
  const lines = read(env.tasks()).split('\n');
  const at = lines.findIndex(l => l.trim() === '## Current Sprint');
  const end = lines.findIndex((l, i) => i > at && /^## /.test(l));
  lines.splice(at + 1, end - at - 1, '', '| ID | Description |', '|---|---|', '| CS-001 | Fixture sprint row |', '');
  writeFileSync(env.tasks(), lines.join('\n'));
}

browserTest('the card shows Priority, then Type, then Approved on its bottom line; P1 stands out; an empty cell shows nothing', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const i = await page.$$eval('#boardMode .row[data-col="backlog"]', els => els.findIndex(e => e.textContent!.includes('Fixture backlog row one')));
  expect(await trail(page, 'backlog', i)).toEqual(['pill chip pri v-p1:P1', 'pill chip ty v-feat:feat']);
  expect(await trail(page, 'backlog', 0)).toEqual([]); // BL-901: empty cells
  expect(await trail(page, 'review', 0)).toEqual(['pill chip ty v-chore:chore']);
  // every value its own colour: P1 red and P2 orange differ, feat violet differs from both
  const ink = (sel: string) => page.locator(sel).first().evaluate(e => getComputedStyle(e).color);
  const [p1, p2, feat] = [await ink('#boardMode .chip.v-p1'), await ink('#boardMode .chip.v-p2'), await ink('#boardMode .chip.v-feat')];
  expect(new Set([p1, p2, feat]).size).toBe(3);
  // the chips sit left of the Move link (BL-226: it took the chevron's place on these cards), and the description keeps the full card width above them
  const [desc, chip, chev] = await row(page, 'backlog', i).evaluate(r => [r.querySelector('.ttl')!.getBoundingClientRect(), r.querySelector('.trail .pri')!.getBoundingClientRect(), r.parentElement!.querySelector('.mv')!.getBoundingClientRect()].map(x => ({ l: x.left, r: x.right, t: x.top, b: x.bottom })));
  expect(chip.t).toBeGreaterThanOrEqual(desc.b - 1);
  expect(chip.r).toBeLessThan(chev.l);
  // Approve: the Approved chip comes after Type
  await row(page, 'review', 0).click();
  await inspOpen(page);
  await page.click('#rvApprove');
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="review"] .chip.green')?.textContent === 'Approved');
  expect(await trail(page, 'review', 0)).toEqual(['pill chip ty v-chore:chore', 'pill green chip:Approved']);
});

browserTest('inspOpen() returns once the panel has finished sliding in (BL-163)', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.locator('#insp').evaluate(e => void (e.style.transitionDuration = '2s')); // a slide long enough to be caught mid-way; the CSP refuses a style tag
  await row(page, 'backlog', 0).click();
  await inspOpen(page);
  expect(await page.locator('#insp').evaluate(e => [getComputedStyle(e).transform, e.getAnimations().length])).toEqual(['none', 0]);
});

browserTest('the detail panel sets Priority and Type on choice, arrow keys move and choose, and the card follows', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await row(page, 'backlog', 0).click(); // BL-901, both empty
  await inspOpen(page);
  expect(await page.locator('#tfPri [aria-checked="true"]').getAttribute('id')).toBe('tfPri-none');
  expect(await page.locator('#tfPri').getAttribute('role')).toBe('radiogroup');
  expect(await page.locator('#tfPri').getAttribute('aria-labelledby')).toBe('tfPriL');
  // below the Description; the labels inside the box's padding; the two groups' left edges in line
  const box = (sel: string) => page.locator(sel).evaluate(e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, b: r.bottom }; });
  const [desc, tf, priL, pri, type] = [await box('#insp .desc'), await box('#tfBox'), await box('#tfPriL'), await box('#tfPri'), await box('#tfType')];
  expect(tf.t).toBeGreaterThan(desc.b);
  expect(priL.l - tf.l).toBeGreaterThanOrEqual(8);
  expect(Math.abs(pri.l - type.l)).toBeLessThan(1);
  await page.click('#tfPri-P2');
  await until(() => fileRow('BL-901') === '| BL-901 |  | P2 | Fixture backlog row |', 'P2 on disk');
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="backlog"][data-i="0"] .trail .pri')?.textContent === 'P2');
  await page.waitForFunction(() => { // the chosen radio in the card's colour, once its colour transition has run
    const chip = document.querySelector('#boardMode .row[data-col="backlog"][data-i="0"] .trail .pri');
    return !!chip && getComputedStyle(document.getElementById('tfPri-P2')!).color === getComputedStyle(chip).color;
  });
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('tfPri-P2'); // focus stays on the choice through the redraw
  await page.keyboard.press('ArrowLeft'); // P1
  await until(() => fileRow('BL-901') === '| BL-901 |  | P1 | Fixture backlog row |', 'P1 on disk');
  await page.waitForFunction(() => document.activeElement?.id === 'tfPri-P1' && document.activeElement?.getAttribute('aria-checked') === 'true');
  await page.click('#tfType-bug');
  await until(() => fileRow('BL-901') === '| BL-901 | bug | P1 | Fixture backlog row |', 'bug on disk');
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="backlog"][data-i="0"] .trail .ty')?.textContent === 'bug');
  await page.click('#tfPri-none');
  await until(() => fileRow('BL-901') === '| BL-901 | bug |  | Fixture backlog row |', 'Priority cleared on disk');
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="backlog"][data-i="0"] .trail .pri') === null);
});

browserTest('New Task offers Priority and Type for a typed lane and writes them', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const id = taskMover.nextTaskId('BL', [read(env.tasks()), archive()]);
  await newTask(page, 'backlog');
  await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
  expect(await page.locator('#taskFields').isVisible()).toBe(true);
  expect(await page.locator('#ntPri [aria-checked="true"]').getAttribute('id')).toBe('ntPri-P2'); // BL-225: it opens with Feature and P2
  expect(await page.locator('#ntType [aria-checked="true"]').textContent()).toBe('Feature');
  expect(await page.locator('#taskFields [role="radio"]').allTextContents()).toEqual(['Backlog', 'Current Sprint', 'Feature', 'Bug', 'Chore', 'None', 'P1', 'P2', 'P3', 'None']);
  await page.fill('#taskIn', 'Typed from the dialog');
  await page.click('#ntPri-P3');
  await page.click('#ntType-chore');
  // the chosen buttons in the colours the cards use (no write here: checkRadio() alone), once the colour transition has run:
  // Priority and Type as their chips, the lane as its ID block
  await page.waitForFunction(() => {
    const probe = (s: string, p: 'color' | 'backgroundColor') => { const e = document.createElement('span'); e.className = s; document.body.append(e); const c = getComputedStyle(e)[p]; e.remove(); return c; };
    const of = (id: string, p: 'color' | 'backgroundColor' = 'color') => getComputedStyle(document.getElementById(id)!)[p];
    return of('ntPri-P3') === probe('pill chip v-p3', 'color') && of('ntType-chore') === probe('pill chip v-chore', 'color') && of('ntPri-P2') !== of('ntPri-P3')
      && of('ntLane-backlog', 'backgroundColor') === probe('idb l-backlog', 'backgroundColor') && of('ntLane-backlog') === probe('idb l-backlog', 'color');
  });
  await page.click('#ntLane [data-v="currentSprint"]');
  await page.waitForFunction(() => { const e = document.createElement('span'); e.className = 'idb l-currentSprint'; document.body.append(e); const c = getComputedStyle(e).backgroundColor; e.remove(); return getComputedStyle(document.getElementById('ntLane-currentSprint')!).backgroundColor === c; });
  await page.click('#ntLane [data-v="backlog"]');
  await page.click('#taskGo');
  await until(() => fileRow(id) === `| ${id} | chore | P3 | Typed from the dialog |`, 'the typed row on disk');
});

browserTest('a plain Current Sprint: the panel says it has no columns, New Task offers none, the shapes warning shows, a valued row cannot move in', b, async open => {
  plainSprint();
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#gHead .msg.warn')).some(e => e.textContent!.includes('Backlog, Current Sprint and Review have different table shapes')));
  const warn = (await page.locator('#gHead .msg.warn').allTextContents()).find(t => t.includes('different table shapes'))!;
  expect(warn).toContain('Current Sprint has no Type and Priority columns, so a row with a Type or Priority cannot move into it.');
  await page.locator('#gHead .msg.warn', { hasText: 'different table shapes' }).locator('[data-prompt]').click();
  await waitToast(page, /Copied\./);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('In .specs/planning/tasks.md, give the Current Sprint table ID, Type, Priority and Description columns, with empty Type and Priority cells in every row, so SpecPilot\'s Tasks board can move rows between lanes.');
  await row(page, 'currentSprint', 0).click();
  await inspOpen(page);
  expect(await page.locator('#tfNote').textContent()).toBe("This lane's table has no Type and Priority columns. Add them to set Priority and Type here.");
  expect(await page.locator('#insp [role="radiogroup"]').count()).toBe(0);
  await page.keyboard.press('Escape');
  await newTask(page, 'currentSprint');
  await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
  expect(await page.locator('#taskFields [role="radiogroup"]').count()).toBe(1); // the Lane row alone: a plain lane has no Type or Priority
  await page.click('#ntLane [data-v="backlog"]');
  expect(await page.locator('#taskFields [role="radiogroup"]').count()).toBe(3);
  expect(await page.locator('#ntType [aria-checked="true"]').textContent()).toBe('Feature');
  await page.click('#taskCancel');
  // BL-001 has feat and P1: Alt+Right toward Current Sprint is refused with the reason, the file unchanged
  const before = read(env.tasks());
  const i = await page.$$eval('#boardMode .row[data-col="backlog"]', els => els.findIndex(e => e.textContent!.includes('Fixture backlog row one')));
  await row(page, 'backlog', i).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await waitToast(page, /Current Sprint has no Type and Priority columns, so moving BL-001 there would drop its values/);
  expect(read(env.tasks())).toBe(before);
  // BL-901 has neither: it moves, its two empty cells dropped
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await until(() => fileRow('BL-901') === '| BL-901 | Fixture backlog row |', 'the row moved plain');
}, [/status of 422/]);

browserTest('with --read-only the panel shows Priority and Type as text', b, async open => {
  const ro = await serve(env, [env.project], { readOnly: true });
  try {
    const { page } = await open(ro, '#board');
    await waitView(page, 'v-board');
    const i = await page.$$eval('#boardMode .row[data-col="backlog"]', els => els.findIndex(e => e.textContent!.includes('Fixture backlog row one')));
    await row(page, 'backlog', i).click();
    await inspOpen(page);
    expect(await page.locator('#insp .tfv').textContent()).toBe('Priority P1 · Type feat');
    expect(await page.locator('#insp [role="radiogroup"]').count()).toBe(0);
  } finally {
    await ro.close();
  }
});

browserTest('Priority and Type at 420px: the panel idle, a write in progress, a refused write with the earlier choice restored, the plain-lane line and the shapes warning, with no sideways scroll', b, async open => {
  const slow = await serve(env, [env.project], { pollMs: 60000 }); // the page keeps the old hash while the file changes under it
  try {
    const { page } = await open(slow, '#board', { width: 420 });
    await waitView(page, 'v-board');
    await row(page, 'backlog', 0).click();
    await inspOpen(page);
    expect(await noSideScroll(page)).toBe(true); // idle
    let release: () => void = () => undefined;
    const held = new Promise<void>(r => (release = r));
    await page.route('**/api/tasks/fields**', async route => {
      await held;
      await route.continue();
    });
    await page.click('#tfPri-P3');
    await page.waitForFunction(() => document.querySelector('#tfBox')?.getAttribute('aria-busy') === 'true');
    expect(await noSideScroll(page)).toBe(true); // in progress
    await page.waitForFunction(() => { // coloured while the write is out
      const e = document.createElement('span'); e.className = 'pill chip v-p3'; document.body.append(e); const c = getComputedStyle(e).color; e.remove();
      return document.querySelector('#tfBox')?.getAttribute('aria-busy') === 'true' && getComputedStyle(document.getElementById('tfPri-P3')!).color === c;
    });
    release();
    await until(() => fileRow('BL-901') === '| BL-901 |  | P3 | Fixture backlog row |', 'P3 on disk');
    await page.unroute('**/api/tasks/fields**');
    await page.waitForFunction(() => document.querySelector('#tfPri-P3')?.getAttribute('aria-checked') === 'true' && document.querySelector('#tfBox')?.getAttribute('aria-busy') === null);
    const changed = read(env.tasks()).replace('# Task Tracking', '# Task Tracking\n\nEdited outside the page.');
    writeFileSync(env.tasks(), changed);
    await page.click('#tfPri-P1');
    await page.locator('#tfErr').waitFor({ state: 'visible' });
    expect(await page.locator('#tfErr').textContent()).toBe(taskMover.FIELDS_STALE_ERROR);
    expect(await page.locator('#tfPri [aria-checked="true"]').getAttribute('id')).toBe('tfPri-P3'); // the earlier choice, as the file has it
    expect(read(env.tasks())).toBe(changed);
    expect(await noSideScroll(page)).toBe(true); // the error
  } finally {
    await slow.close();
  }
  plainSprint();
  const { page } = await open(srv, '#board', { width: 420 });
  await waitView(page, 'v-board');
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#gHead .msg.warn')).some(e => e.textContent!.includes('different table shapes')));
  expect(await noSideScroll(page)).toBe(true); // the shapes warning
  await row(page, 'currentSprint', 0).click();
  await inspOpen(page);
  await page.locator('#tfNote').waitFor({ state: 'visible' });
  expect(await noSideScroll(page)).toBe(true); // the plain-lane line
}, [/status of 409/]);

/** The fixture's three moving lanes plain: a project from before BL-125. */
function allPlain(): void {
  writeFileSync(env.tasks(), read(env.tasks()).replace(/\| ID \| Type \| Priority \| Description \|\n\|---\|---\|---\|---\|/g, '| ID | Description |\n|---|---|').replace(/^(\| [A-Z]+-\d+ \|)[^|\n]*\|[^|\n]*\|/gm, '$1'));
}

browserTest('all three lanes plain: a Note, not a Warning, says why there is no Type or Priority, with its prompt; hidden, it stays hidden through a reload; at 420px too', b, async open => {
  allPlain();
  expect(rowsIn(read(env.tasks()), 'Backlog')).toContain('| BL-001 | Fixture backlog row one |');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.locator('#gHead .msg.info', { hasText: 'Type and Priority are off' }).waitFor();
  expect(await page.locator('#gHead .msg.warn').count()).toBe(0);
  const note = page.locator('#gHead .msg.info', { hasText: 'Type and Priority are off' });
  expect(await note.textContent()).toContain('Note Type and Priority are off: Backlog, Current Sprint and Review have no Type and Priority columns');
  expect(await note.textContent()).toContain('Add the columns to show Priority and Type on each card and set them in the task details. Rows keep their text; each gets two empty cells.');
  await note.locator('[data-prompt]').click();
  await waitToast(page, /Copied\./);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("In .specs/planning/tasks.md, give the Backlog, Current Sprint and Review tables ID, Type, Priority and Description columns, with empty Type and Priority cells in every row, keeping every task's ID and text, so SpecPilot's Tasks board can show and set Type and Priority.");
  expect(await row(page, 'backlog', 0).locator('.trail .chip').count()).toBe(0);
  const narrow = (await open(srv, '#board', { width: 420 })).page;
  await waitView(narrow, 'v-board');
  await narrow.locator('#gHead .msg.info', { hasText: 'Type and Priority are off' }).waitFor();
  expect(await noSideScroll(narrow)).toBe(true);
  await note.locator('[data-hidenote]').click();
  await note.waitFor({ state: 'detached' });
  await page.reload();
  await waitView(page, 'v-board');
  await row(page, 'backlog', 0).waitFor();
  expect(await page.locator('#gHead .msg.info', { hasText: 'Type and Priority are off' }).count()).toBe(0);
  // one lane typed again: the note gives way to the shapes warning
  writeFileSync(env.tasks(), read(env.tasks()).replace('## Backlog\n\n| ID | Description |\n|---|---|\n| BL-901 | Fixture backlog row |\n| BL-001 | Fixture backlog row one |\n| BL-002 | Fixture backlog row two |', '## Backlog\n\n| ID | Type | Priority | Description |\n|---|---|---|---|\n| BL-901 |  |  | Fixture backlog row |\n| BL-001 | feat | P1 | Fixture backlog row one |\n| BL-002 |  |  | Fixture backlog row two |'));
  await page.locator('#gHead .msg.warn', { hasText: 'different table shapes' }).waitFor();
  expect(await page.locator('#gHead .msg.info', { hasText: 'Type and Priority are off' }).count()).toBe(0);
});

// BL-127 (REQ-002.H.59): a move from the page asks first while the project is on a branch other than main or master, or
// while a .specs/ file changed in the last 120 s not from the page; the dialog says what could happen. Send back, by any
// gesture, and the Completed hint never ask.
const BRANCH_TEXT = (branch: string) => `You are on branch ${branch}, not the default branch. The move is written to this branch's planning/tasks.md, so it is committed with this branch's work, and merging the branch can conflict with tasks.md changes made on the default branch.`;
const MOVE_ACTIVITY = (file: string) => new RegExp(`^${file} changed on disk \\d+ seconds? ago, not from this page: an agent or editor may still be working on the specs\\. If it saves planning/tasks\\.md from a copy it read before your move, your move is lost; if it edits after, its edit can fail or land on the wrong row because the rows moved under it\\. Wait until it is done, or ask it to make the move\\.$`);
const TASKS_FILE = '\\.specs/planning/tasks\\.md';
const busyTexts = (page: Page) => page.locator('#busyBody .gate').allTextContents();
const busyIsOpen = (page: Page) => page.evaluate(() => document.querySelector('#busyVeil')!.classList.contains('open'));
/** Both buttons inside the window (the 420px checks). */
const busyButtonsInView = (page: Page) => page.evaluate(() => ['#busyCancel', '#busyGo'].every(s => {
  const r = document.querySelector(s)!.getBoundingClientRect();
  return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
}));

browserTest('on a branch a move asks first with the branch paragraph; Cancel, Escape and the backdrop write nothing; a reorder asks too; Move anyway moves and its Undo does not ask', b, async open => {
  writeFileSync(HEAD(), 'ref: refs/heads/feature\n');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const before = read(env.tasks());
  const first = rowsIn(before, 'Backlog')[0];
  await row(page, 'backlog', 0).dragTo(page.locator('#boardMode .gl[data-col="currentSprint"] .gh'));
  await busyOpen(page);
  expect(await page.locator('#busyVeil .sheet').getAttribute('role')).toBe('alertdialog');
  expect(await page.locator('#busyTitle').textContent()).toBe('Move BL-901 while work is in progress?');
  expect(await busyTexts(page)).toEqual([BRANCH_TEXT('feature')]);
  await page.waitForFunction(() => document.activeElement?.id === 'busyCancel');
  await page.click('#busyCancel');
  await busyClosed(page);
  await rowFocused(page, 'backlog', 0);
  expect(read(env.tasks())).toBe(before);
  await page.keyboard.press('Alt+ArrowRight');
  await busyOpen(page);
  await page.keyboard.press('Escape');
  await busyClosed(page);
  await rowFocused(page, 'backlog', 0);
  await page.keyboard.press('Alt+ArrowRight');
  await busyOpen(page);
  await page.mouse.click(5, 5); // the backdrop
  await busyClosed(page);
  expect(read(env.tasks())).toBe(before);
  await row(page, 'backlog', 0).focus(); // a reorder within the lane rewrites tasks.md too
  await page.keyboard.press('Alt+ArrowDown');
  await busyOpen(page);
  await page.keyboard.press('Escape');
  await busyClosed(page);
  expect(read(env.tasks())).toBe(before);
  await page.keyboard.press('Alt+ArrowRight');
  await busyOpen(page);
  await page.click('#busyGo');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(first), 'the row in Current Sprint on disk');
  await waitToast(page, /^BL-901 moved from ## Backlog to ## Current Sprint/);
  await page.click('#toast .tact');
  await until(() => read(env.tasks()) === before, 'tasks.md back as it was');
  expect(await busyIsOpen(page)).toBe(false);
});

browserTest('after a write from outside the page a move asks with the activity paragraph; two files name one and 1 more; with a detached HEAD too both paragraphs, branch first', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await reloadThrough(page, 'CS-900');
  const before = read(env.tasks());
  await row(page, 'backlog', 0).click({ button: 'right' });
  await menuOpen(page);
  await (await item(page, 'Move to Current Sprint')).click();
  await busyOpen(page);
  const one = await busyTexts(page);
  expect(one).toHaveLength(1);
  expect(one[0]).toMatch(MOVE_ACTIVITY(TASKS_FILE));
  await page.keyboard.press('Escape');
  await busyClosed(page);
  expect(read(env.tasks())).toBe(before);
  // two spec files in one reload: tasks.md named, the other counted
  const rev = Number(await page.evaluate(() => document.documentElement.dataset.rev || 0));
  const req = join(env.project, '.specs', 'project', 'requirements.md');
  writeFileSync(req, read(req) + '\nWritten outside the page.\n');
  writeFileSync(env.tasks(), read(env.tasks()).replace('| CS-900 |', '| CS-903 |'));
  await page.waitForFunction(r => Number(document.documentElement.dataset.rev || 0) > r, rev);
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await busyOpen(page);
  expect((await busyTexts(page))[0]).toMatch(MOVE_ACTIVITY(`${TASKS_FILE} and 1 more file`));
  await page.keyboard.press('Escape');
  await busyClosed(page);
  // a detached HEAD and activity: both paragraphs, the branch first, the commit named
  writeFileSync(HEAD(), 'a'.repeat(40) + '\n');
  await reloadThrough(page, 'CS-904');
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await busyOpen(page);
  const both = await busyTexts(page);
  expect(both).toHaveLength(2);
  expect(both[0]).toBe(BRANCH_TEXT('a'.repeat(40)));
  expect(both[1]).toMatch(MOVE_ACTIVITY(TASKS_FILE));
  await page.keyboard.press('Escape');
  await busyClosed(page);
  // Archive shows both gates, each needing its tick
  await laneArchive(page).click();
  await archOpen(page);
  expect(await page.locator('#archGates input[data-gate^="branch:"]').count()).toBe(1);
  expect(await page.locator('#archGates input[data-gate="activity"]').count()).toBe(1);
  await page.keyboard.press('Escape');
  await archClosed(page);
});

browserTest('on main with nothing written from outside, moves go through with no dialog, the page\'s own echo included; the window runs out after 120 seconds', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const first = rowsIn(read(env.tasks()), 'Backlog')[0];
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(first), 'the first move on disk');
  await waitToast(page, /^BL-901 moved from ## Backlog to ## Current Sprint/);
  await page.waitForTimeout(1500); // six polls: the echo of the page's own move has been drawn (nothing to wait on, it draws nothing)
  const second = rowsIn(read(env.tasks()), 'Backlog')[0];
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(second), 'the second move on disk');
  expect(await busyIsOpen(page)).toBe(false);
  // activity, then the clock 120 seconds on: no dialog
  await page.clock.install();
  await reloadThrough(page, 'CS-900');
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await busyOpen(page);
  await page.keyboard.press('Escape');
  await busyClosed(page);
  await page.clock.fastForward(120000);
  const third = rowsIn(read(env.tasks()), 'Backlog')[0];
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(third), 'the third move on disk');
  expect(await busyIsOpen(page)).toBe(false);
});

browserTest('Send back by any gesture and the Completed hint never ask, on a branch after a write from outside', b, async open => {
  writeFileSync(HEAD(), 'ref: refs/heads/feature\n');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await reloadThrough(page, 'CS-900');
  const before = read(env.tasks());
  const inSprint = () => rowsIn(read(env.tasks()), 'Current Sprint')[0]?.startsWith('| CS-801 |') ?? false;
  const undo = async () => {
    await waitToast(page, /^Sent CS-801 back to Current Sprint/);
    expect(await busyIsOpen(page)).toBe(false);
    await page.click('#toast .tact');
    await until(() => read(env.tasks()) === before, 'tasks.md back as it was');
    await waitToast(page, /^CS-801 is back in ## Review/);
  };
  await row(page, 'review', 0).focus();
  await page.keyboard.press('Alt+ArrowRight'); // toward Completed: the hint, nothing written
  await waitToast(page, /^Nothing moves to Completed from here\./);
  expect(await busyIsOpen(page)).toBe(false);
  expect(read(env.tasks())).toBe(before);
  await page.keyboard.press('Alt+ArrowLeft');
  await until(inSprint, 'Alt+← sent the row back');
  await undo();
  await row(page, 'review', 0).dragTo(page.locator('#boardMode .gl[data-col="currentSprint"] .gh'));
  await until(inSprint, 'the drag sent the row back');
  await undo();
  await row(page, 'review', 0).click();
  await inspOpen(page);
  await page.click('#rvSend');
  await formOpen(page);
  await page.click('#rvGo');
  await until(inSprint, 'the panel sent the row back');
  await undo();
});

browserTest('Move anyway after the row left its lane writes nothing and says so; with a stale page it is refused with the move\'s 409 text, at 420px too', b, async open => {
  writeFileSync(HEAD(), 'ref: refs/heads/feature\n');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await busyOpen(page);
  writeFileSync(env.tasks(), read(env.tasks()).replace(/^\| BL-901 \|.*\n/m, '')); // gone while the dialog is open
  await until(async () => (await page.locator('#boardMode .row[data-col="backlog"]').allTextContents()).every(t => !t.includes('BL-901')), 'the reload drawn');
  const gone = read(env.tasks());
  await page.click('#busyGo');
  await waitToast(page, /^BL-901 is no longer in ## Backlog\. Nothing was moved\.$/);
  expect(read(env.tasks())).toBe(gone);
  const slow = await serve(env, [env.project], { pollMs: 60000 }); // the page keeps the old hash
  try {
    const narrow = (await open(slow, '#board', { width: 420 })).page;
    await waitView(narrow, 'v-board');
    const changed = read(env.tasks()).replace('# Task Tracking', '# Task Tracking\n\nEdited outside the page.');
    writeFileSync(env.tasks(), changed);
    await row(narrow, 'backlog', 0).focus();
    await narrow.keyboard.press('Alt+ArrowRight');
    await busyOpen(narrow);
    await narrow.click('#busyGo');
    await waitToast(narrow, new RegExp(`^${taskMover.STALE_ERROR.replace(/[.]/g, '\\.')}`));
    expect(read(env.tasks())).toBe(changed);
    expect(await noSideScroll(narrow)).toBe(true); // the error state at 420px
  } finally {
    await slow.close();
  }
}, [/status of 409/]);

browserTest('a project switch while the dialog is open closes it, and neither project\'s tasks.md is written', b, async open => {
  writeFileSync(HEAD(), 'ref: refs/heads/feature\n');
  const other = makeProject(join(env.home, 'dev'), 'other-project'); // the fixture again: BL-001 in both
  const two = await serve(env, [env.project, other]);
  try {
    const { page } = await open(two, '#board');
    await waitView(page, 'v-board');
    const mine = read(env.tasks()), theirs = read(env.tasks(other));
    expect(rowsIn(mine, 'Backlog')[1]).toMatch(/^\| BL-001 \|/);
    await row(page, 'backlog', 1).focus();
    await page.keyboard.press('Alt+ArrowRight');
    await busyOpen(page);
    await page.evaluate(() => { location.hash = '#1/board'; });
    await busyClosed(page);
    await page.waitForFunction(() => document.querySelector('#projList .tile[data-project="1"]')?.getAttribute('aria-current') === 'true');
    expect(read(env.tasks())).toBe(mine);
    expect(read(env.tasks(other))).toBe(theirs);
  } finally {
    await two.close();
  }
});

browserTest('the dialog at 420px: idle, the branch paragraph, both, the activity paragraph alone, and a move in progress, with no sideways scroll and both buttons in view', b, async open => {
  writeFileSync(HEAD(), 'ref: refs/heads/feature\n');
  const { page } = await open(srv, '#board', { width: 420 });
  await waitView(page, 'v-board');
  expect(await noSideScroll(page)).toBe(true); // idle
  const check = async (n: number) => {
    await row(page, 'backlog', 0).focus();
    await page.keyboard.press('Alt+ArrowRight');
    await busyOpen(page);
    expect(await busyTexts(page)).toHaveLength(n);
    expect(await noSideScroll(page)).toBe(true);
    expect(await busyButtonsInView(page)).toBe(true);
  };
  await check(1); // the branch
  await page.keyboard.press('Escape');
  await busyClosed(page);
  await reloadThrough(page, 'CS-900');
  await check(2); // the branch and the activity
  await page.keyboard.press('Escape');
  await busyClosed(page);
  writeFileSync(HEAD(), 'ref: refs/heads/main\n');
  await reloadThrough(page, 'CS-902');
  await check(1); // the activity alone
  expect((await busyTexts(page))[0]).toMatch(MOVE_ACTIVITY(TASKS_FILE));
  const first = rowsIn(read(env.tasks()), 'Backlog')[0];
  await page.click('#busyGo');
  expect(await noSideScroll(page)).toBe(true); // the move in progress
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(first), 'the row in Current Sprint on disk');
  await waitToast(page, /^BL-901 moved from ## Backlog to ## Current Sprint/);
  expect(await noSideScroll(page)).toBe(true);
});

// ---------------------------------------------------------------------------------------------------------------
// BL-221, BL-222, BL-223 (REQ-002.H.81 to H.83): the review badge, the ID block and lane colours; the filter and
// List view; Linked items in the details panel. Rows and spec lines are written here, beside the fixture's own.
// ---------------------------------------------------------------------------------------------------------------
const badge = (page: Page) => page.locator('.srow[data-v="board"] .meta');
const badgeIs = (page: Page, text: string) => page.waitForFunction(t => document.querySelector('.srow[data-v="board"] .meta')?.textContent === t, text);
/** Lane headers as `col: text`, e.g. `backlog: Backlog 1 of 3`. */
const counts = (page: Page) => page.$$eval('#boardMode .gl[data-col]', els => els.map(e => `${(e as HTMLElement).dataset.col}: ${e.querySelector('.cnt')!.textContent}`));
const shownIds = (page: Page, col: string) => page.$$eval(`#boardMode .row[data-col="${col}"] .id`, els => els.map(e => e.textContent));
const pick = (page: Page, v: string) => page.click(`#tPick [data-v="${v}"]`);
/** Add lines at the top of a `## <heading>` table of the fixture's tasks.md. */
function addRows(heading: string, ...rows: string[]): void {
  const lines = read(env.tasks()).split('\n');
  const at = lines.findIndex(l => l.trim() === `## ${heading}`);
  lines.splice(lines.findIndex((l, i) => i > at && /^\|---/.test(l)) + 1, 0, ...rows);
  writeFileSync(env.tasks(), lines.join('\n'));
}
const specFile = (rel: string) => join(env.project, '.specs', rel);
const append = (rel: string, text: string) => writeFileSync(specFile(rel), read(specFile(rel)) + text);

browserTest('the Tasks row says how many Review rows wait for you: after Approve, its Undo, Send back and its Undo; tasks.md at 0', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await badgeIs(page, '1 to review');
  expect(await badge(page).getAttribute('class')).toContain('badge');
  expect(await badge(page).evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual(['rgb(255, 216, 77)', 'rgb(27, 26, 0)']);
  expect(await badge(page).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true); // never cut off
  await row(page, 'review', 0).click();
  await page.click('#rvApprove');
  await badgeIs(page, 'tasks.md'); // an approved row waits for the agent
  expect(await badge(page).getAttribute('class')).not.toContain('badge');
  await waitToast(page, /CS-801 approved/);
  await page.click('#toast .tact');
  await badgeIs(page, '1 to review');
  await page.waitForFunction(() => !!document.querySelector('#rvApprove'));
  await page.click('#rvSend');
  await page.click('#rvGo');
  await badgeIs(page, 'tasks.md');
  await waitToast(page, /Sent CS-801 back/);
  await page.click('#toast .tact');
  await badgeIs(page, '1 to review');
  // on another view of the same project the count stays, and the selected row still shows it whole
  await page.click('.srow[data-v="explorer"]');
  await waitView(page, 'v-explorer');
  expect(await badge(page).textContent()).toBe('1 to review');
});

browserTest('a card shows its ID as a block in the lane colour: prefix over number, a long prefix cut, a second ID and the row number kept', b, async open => {
  addRows('Completed', '| 3 | [CD-girishr-227] [BL-211] | Two IDs in one cell |');
  addRows('Backlog', '| BL-TB-08 |  |  | A two-part prefix |', '| NOHYPHEN |  |  | An ID with no hyphen |', '| |  |  | A row with an empty ID and averyveryverylongwordwithoutanybreakatallthatgoesonandonandonandonandon https://example.com/a/very/long/url/that/must/wrap |');
  const { page } = await open(srv, '#board', { light: true });
  await waitView(page, 'v-board');
  const block = (col: string, i: number) => row(page, col, i).locator('.idb').evaluate(el => ({ lines: Array.from(el.children).map(c => c.textContent), title: el.getAttribute('title'), bg: getComputedStyle(el).backgroundColor, ink: getComputedStyle(el).color }));
  const at = async (col: string, id: string) => (await page.$$eval(`#boardMode .row[data-col="${col}"]`, (els, want) => els.findIndex(e => e.querySelector('.idb')!.getAttribute('title') === want), id));
  expect(await block('backlog', await at('backlog', 'BL-001'))).toEqual({ lines: ['BL', '001'], title: 'BL-001', bg: 'rgb(90, 108, 148)', ink: 'rgb(255, 255, 255)' });
  expect((await block('backlog', await at('backlog', 'BL-TB-08'))).lines).toEqual(['BL-TB', '08']);
  expect((await block('backlog', await at('backlog', 'NOHYPHEN'))).lines).toEqual(['NOHYPHEN']);
  expect((await block('currentSprint', 0)).bg).toBe('rgb(185, 83, 0)');
  expect((await block('review', 0)).bg).toBe('rgb(109, 63, 224)');
  const done = await page.$$eval('#boardMode .row[data-col="completed"]', els => els.findIndex(e => e.textContent!.includes('Two IDs in one cell')));
  const two = page.locator('#boardMode .row[data-col="completed"]').nth(done);
  expect(await two.locator('.idb').evaluate(el => ({ lines: Array.from(el.children).map(c => c.textContent), title: el.getAttribute('title'), bg: getComputedStyle(el).backgroundColor }))).toEqual({ lines: ['CD', '227'], title: 'CD-girishr-227', bg: 'rgb(11, 122, 64)' });
  expect(await two.locator('.also').innerText()).toBe('3 · BL-211');
  expect(await two.locator('.id').textContent()).toBe('[CD-girishr-227] [BL-211]'); // the cell as written stays in the card's name
  // the block is the card's full height and its first thing; no dot is left on a card; every lane header has its mark
  const geo = await row(page, 'backlog', 0).evaluate(r => { const a = r.getBoundingClientRect(), k = r.querySelector('.idb')!.getBoundingClientRect(); return [Math.round(k.left - a.left), Math.round(k.height - a.height)]; });
  expect(geo).toEqual([0, 0]);
  expect(await page.locator('#boardMode .row .st').count()).toBe(0);
  expect(await page.$$eval('#boardMode .gl[data-col] .gh .lm', els => els.map(e => e.className))).toEqual(['lm l-backlog', 'lm l-currentSprint', 'lm l-review', 'lm l-completed', 'lm l-wontDo']);
  // a long word, a URL, a long ID and an empty ID never widen a card past its lane
  expect(await page.$$eval('#boardMode .gl[data-col="backlog"] .card', els => els.every(c => c.scrollWidth <= c.clientWidth + 1 && c.getBoundingClientRect().right <= c.closest('.gl')!.getBoundingClientRect().right + 1))).toBe(true);
  expect(await noSideScroll(page)).toBe(true);
  // the details panel's header carries the same block
  await row(page, 'review', 0).click();
  await inspOpen(page);
  expect(await page.locator('#insp .ih .idb').evaluate(el => [Array.from(el.children).map(c => c.textContent).join('-'), getComputedStyle(el).backgroundColor])).toEqual(['CS-801', 'rgb(109, 63, 224)']);
  // dark theme: the same lanes in their dark values, with dark text
  const dark = await open(srv, '#board');
  await waitView(dark.page, 'v-board');
  expect(await dark.page.locator('#boardMode .row[data-col="backlog"] .idb').first().evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual(['rgb(132, 148, 187)', 'rgb(15, 23, 42)']);
});

browserTest('the filter: text against ID and description, each button, `m of n`, the no-match line, Escape, and the buttons hidden on plain tables', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  expect(await counts(page)).toEqual(['backlog: 3', 'currentSprint: 2', 'review: 1', 'completed: 1', 'wontDo: 1']);
  expect(await page.locator('label[for="tFilter"]').textContent()).toBe('Filter tasks');
  await page.fill('#tFilter', 'SPRINT row'); // case ignored, in the description
  expect(await counts(page)).toEqual(['backlog: 0 of 3', 'currentSprint: 2 of 2', 'review: 0 of 1', 'completed: 0 of 1', 'wontDo: 0 of 1']);
  expect(await page.locator('#boardMode .gl[data-col="backlog"] .empty').innerText()).toBe('Nothing matches the filter.');
  await page.fill('#tFilter', 'bl-00'); // in the ID
  expect(await shownIds(page, 'backlog')).toEqual(['BL-001', 'BL-002']);
  await pick(page, 'P1'); // combines with the text
  expect(await shownIds(page, 'backlog')).toEqual(['BL-001']);
  expect(await page.locator('#tPick [data-v="P1"]').getAttribute('aria-checked')).toBe('true');
  expect(await page.locator('#tPick [data-v="all"]').getAttribute('aria-checked')).toBe('false');
  await page.fill('#tFilter', '');
  await pick(page, 'feat');
  expect([await shownIds(page, 'backlog'), await shownIds(page, 'currentSprint'), await shownIds(page, 'review')]).toEqual([['BL-001'], [], []]);
  await pick(page, 'bug');
  expect([await shownIds(page, 'backlog'), await shownIds(page, 'currentSprint'), await shownIds(page, 'review')]).toEqual([[], ['CS-001'], []]);
  await pick(page, 'chore');
  expect([await shownIds(page, 'backlog'), await shownIds(page, 'currentSprint'), await shownIds(page, 'review')]).toEqual([[], [], ['CS-801']]);
  // Completed rows have no Type or Priority: with a button chosen they match nothing and say so
  expect(await page.locator('#boardMode .gl[data-col="completed"] .empty').innerText()).toBe('Nothing matches the filter.');
  expect((await counts(page))[3]).toBe('completed: 0 of 1');
  // j steps through the cards shown only
  await page.locator('#title').click();
  await page.keyboard.press('j');
  await page.waitForFunction(() => document.querySelector('#insp .ih .id')?.textContent === 'CS-801');
  // Escape in the box clears the text and leaves the panel open
  await page.fill('#tFilter', 'zzz');
  expect(await page.locator('#boardMode .row[data-col]').count()).toBe(0);
  await page.focus('#tFilter');
  await page.keyboard.press('Escape');
  expect(await page.inputValue('#tFilter')).toBe('');
  expect(await page.locator('#insp').getAttribute('class')).toContain('open');
  await pick(page, 'all');
  expect(await counts(page)).toEqual(['backlog: 3', 'currentSprint: 2', 'review: 1', 'completed: 1', 'wontDo: 1']);
  // a task opened from the palette that the filter hides clears the filter
  await page.fill('#tFilter', 'sprint');
  await page.keyboard.press('Escape'); // the panel closed first? no: the box has no focus now, so Escape closes the panel
  await page.click('#palBtn');
  await page.fill('#palIn', 'BL-002');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#insp .ih .id')?.textContent === 'BL-002');
  expect(await page.inputValue('#tFilter')).toBe('');
  expect(await shownIds(page, 'backlog')).toContain('BL-002');
  // every lane plain: the buttons go, the text filter stays
  writeFileSync(env.tasks(), read(env.tasks()).replace(/\| ID \| Type \| Priority \| Description \|\n\|---\|---\|---\|---\|/g, '| ID | Description |\n|---|---|').replace(/^\| ((?:BL|CS)-\d+) \|[^|]*\|[^|]*\| /gm, '| $1 | '));
  await page.waitForFunction(() => (document.querySelector('#tPick') as HTMLElement).hidden);
  expect(await page.locator('#tFilter').isVisible()).toBe(true);
});

browserTest('List view: one full-width row per task in the lane order, the same cards and moves, the choice kept across a reload', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  expect(await page.locator('#tView [data-v="board"]').getAttribute('aria-checked')).toBe('true');
  const cards = await page.locator('#boardMode .card').count();
  await page.click('#tView [data-v="list"]');
  expect(await page.locator('#boardMode').getAttribute('class')).toBe('board list');
  expect(await page.$$eval('#boardMode .gl[data-col]', els => els.map(e => (e as HTMLElement).dataset.col))).toEqual(['backlog', 'currentSprint', 'review', 'completed', 'wontDo']);
  expect(await page.locator('#boardMode .card').count()).toBe(cards);
  const tops = await page.$$eval('#boardMode .gl[data-col]', els => els.map(e => e.getBoundingClientRect().top));
  for (let k = 1; k < tops.length; k++) expect(tops[k - 1]).toBeLessThan(tops[k]);
  const wide = await page.evaluate(() => { const m = document.querySelector('#boardMode')!.getBoundingClientRect().width; return Array.from(document.querySelectorAll('#boardMode .card')).every(c => (c as HTMLElement).offsetParent === null || c.getBoundingClientRect().width > m - 24); });
  expect(wide).toBe(true);
  expect(await page.evaluate(() => [localStorage.getItem('sp-tasks-view'), location.hash])).toEqual(['list', '#board']);
  // the same card: its block, chips and menu, and a keyboard move that lands in the file
  expect(await row(page, 'backlog', 1).locator('.idb').getAttribute('title')).toBe('BL-001');
  expect(await row(page, 'backlog', 1).locator('.trail .chip').count()).toBe(2);
  const first = rowsIn(read(env.tasks()), 'Backlog')[0];
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(first), 'the row in Current Sprint on disk');
  await page.reload();
  await waitView(page, 'v-board');
  await page.waitForFunction(() => document.querySelector('#boardMode')!.classList.contains('list') && document.querySelector('#tView [data-v="list"]')!.getAttribute('aria-checked') === 'true');
  await page.click('#tView [data-v="board"]');
  expect(await page.evaluate(() => [localStorage.getItem('sp-tasks-view'), document.querySelector('#boardMode')!.className])).toEqual(['board', 'board']);
});

browserTest('with a filter on, Alt+ArrowDown and a drag move a card past the hidden ones to the place shown, on disk', b, async open => {
  addRows('Backlog', '| BL-903 |  |  | A hidden row |', '| BL-904 | feat | P1 | A second P1 row |'); // Backlog: BL-903, BL-904 (P1), BL-901, BL-001 (P1), BL-002
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const order = () => rowsIn(read(env.tasks()), 'Backlog').map(idOf);
  expect(order()).toEqual(['BL-903', 'BL-904', 'BL-901', 'BL-001', 'BL-002']);
  await pick(page, 'P1');
  expect(await shownIds(page, 'backlog')).toEqual(['BL-904', 'BL-001']);
  expect(await page.$$eval('#boardMode .row[data-col="backlog"]', els => els.map(e => (e as HTMLElement).dataset.i))).toEqual(['1', '3']); // the index in the unfiltered lane
  await row(page, 'backlog', 1).focus();
  await page.keyboard.press('Alt+ArrowDown'); // past BL-901, which is hidden, to after BL-001
  await until(() => order().join() === 'BL-903,BL-901,BL-001,BL-904,BL-002', 'BL-904 after BL-001 on disk');
  await page.waitForFunction(() => document.activeElement?.matches('#boardMode .row[data-col="backlog"][data-i="3"]') ?? false);
  expect(await shownIds(page, 'backlog')).toEqual(['BL-001', 'BL-904']);
  // the menu's Move up is the same move, back again
  await page.keyboard.press('Shift+F10');
  await page.locator('#cardMenu [role="menuitem"]', { hasText: 'Move up' }).click();
  await until(() => order().join() === 'BL-903,BL-901,BL-904,BL-001,BL-002', 'BL-904 before BL-001 on disk');
  await page.waitForFunction(() => document.querySelectorAll('#boardMode .row[data-col="backlog"] .id')[0]?.textContent === 'BL-904');
  // a drag onto the lower half of the other visible card lands just after that card in the file
  const to = (await row(page, 'backlog', 3).boundingBox())!;
  await row(page, 'backlog', 2).dragTo(row(page, 'backlog', 3), { targetPosition: { x: to.width / 2, y: to.height - 4 } });
  await until(() => order().join() === 'BL-903,BL-901,BL-001,BL-904,BL-002', 'BL-904 dropped after BL-001 on disk');
  expect(read(env.tasks()).split('\n').filter(l => /^\| BL-90[34] /.test(l))).toEqual(['| BL-903 |  |  | A hidden row |', '| BL-904 | feat | P1 | A second P1 row |']); // the lines themselves unchanged
});

browserTest('a live reload leaves the filter box focused with its text and cursor, and draws the new row through the filter', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.fill('#tFilter', 'backlog');
  await page.focus('#tFilter');
  await page.evaluate(() => (document.querySelector('#tFilter') as HTMLInputElement).setSelectionRange(2, 2));
  const rev = Number(await page.evaluate(() => document.documentElement.dataset.rev || 0));
  addRows('Backlog', '| BL-905 |  |  | A backlog row from the agent |', '| BL-906 |  |  | Something else |');
  await page.waitForFunction(r => Number(document.documentElement.dataset.rev || 0) > r, rev);
  expect(await page.evaluate(() => { const f = document.querySelector('#tFilter') as HTMLInputElement; return [document.activeElement === f, f.value, f.selectionStart]; })).toEqual([true, 'backlog', 2]);
  expect(await shownIds(page, 'backlog')).toEqual(['BL-905', 'BL-901', 'BL-001', 'BL-002']);
  expect((await counts(page))[0]).toBe('backlog: 4 of 5');
});

browserTest('Linked items: what the files name, in groups; a requirement opens its page scrolled and marked, a task opens in the panel, none says so', b, async open => {
  append('project/requirements.md', '\n- The export is planned in BL-001 [REQ-900.1]\n- Nobody names this one [REQ-900.2]\n');
  append('development/context.md', '\n- **BL-001 decision (2027-01-01)**: keep it small.\n');
  addRows('Backlog', '| BL-907 |  |  | Follows BL-001, not BL-0011 |', '| BL-0011 |  |  | A longer ID that names nothing |');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const i = await page.$$eval('#boardMode .row[data-col="backlog"] .id', els => els.findIndex(e => e.textContent === 'BL-001'));
  await page.locator('#boardMode .row[data-col="backlog"]').nth(i).click();
  await page.waitForSelector('#links .lk');
  expect(await page.$$eval('#links .lkg', els => els.map(g => `${g.querySelector('.gh')!.textContent}: ${Array.from(g.querySelectorAll('.lk .lt')).map(l => l.textContent).join(' / ')}`))).toEqual([
    'Requirements 1: REQ-900.1 The export is planned in BL-001',
    'Decisions 1: BL-001 decision (2027-01-01): keep it small.',
    'Tasks 1: BL-907 Follows BL-001, not BL-0011',
  ]);
  expect(await page.locator('#links .lk .idb').first().getAttribute('title')).toBe('REQ-900.1');
  expect(await page.evaluate(() => document.activeElement?.closest('#links'))).toBeNull(); // the entries arrive without taking focus
  // a task opens in the panel
  await page.locator('#links .lk', { hasText: 'BL-907' }).click();
  await page.waitForFunction(() => document.querySelector('#insp .ih .id')?.textContent === 'BL-907');
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#links .lk .lt')).map(l => l.textContent).join() === 'BL-0011 A longer ID that names nothing,BL-001 Fixture backlog row one'); // BL-907 names both, each exactly
  // no links: one quiet line that says only what the files mention
  await page.keyboard.press('Escape');
  const j = await page.$$eval('#boardMode .row[data-col="backlog"] .id', els => els.findIndex(e => e.textContent === 'BL-002'));
  await page.locator('#boardMode .row[data-col="backlog"]').nth(j).click();
  await page.waitForFunction(() => document.querySelector('#links .note')?.textContent === 'No linked items. Nothing else in .specs/ names BL-002.');
  // a requirement opens its page, scrolled to the item and marked
  await page.keyboard.press('Escape');
  await page.locator('#boardMode .row[data-col="backlog"]').nth(i).click();
  await page.locator('#links .lk', { hasText: 'REQ-900.1' }).click();
  await waitView(page, 'v-file');
  await page.waitForSelector('#fileBody .marked');
  expect(await page.locator('#fileBody .marked').innerText()).toBe('The export is planned in BL-001 [REQ-900.1]');
  expect(await page.evaluate(() => location.hash)).toBe('#file/project/requirements.md');
  expect(await page.locator('#fileBody .marked').evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; })).toBe(true);
  // the decision has no ID of its own: found by its text
  await page.click('.srow[data-v="board"]');
  await page.locator('#boardMode .row[data-col="backlog"]').nth(i).click();
  await page.locator('#links .lk', { hasText: 'keep it small' }).click();
  await waitView(page, 'v-file');
  await page.waitForSelector('#fileBody .marked');
  expect(await page.locator('#fileBody .marked').innerText()).toBe('BL-001 decision (2027-01-01): keep it small.');
});

browserTest('Linked items read each file once, follow a live reload, and work with --read-only beside the badge and the filter', b, async open => {
  append('project/requirements.md', '\n- The sprint row is CS-001 [REQ-900.3]\n');
  const ro = await serve(env, [env.project], { readOnly: true });
  try {
    const { page } = await open(ro, '#board');
    await waitView(page, 'v-board');
    const asked: string[] = [];
    page.on('request', r => { if (r.url().includes('/api/file')) asked.push(new URL(r.url()).searchParams.get('p')!); });
    await badgeIs(page, '1 to review');
    const sprint = await page.$$eval('#boardMode .row[data-col="currentSprint"] .id', els => els.findIndex(e => e.textContent === 'CS-001'));
    await page.locator('#boardMode .row[data-col="currentSprint"]').nth(sprint).click();
    await page.waitForFunction(() => document.querySelector('#links .lk .lt')?.textContent === 'REQ-900.3 The sprint row is CS-001');
    await page.keyboard.press('Escape');
    await row(page, 'backlog', 0).click();
    await page.waitForSelector('#links .note');
    expect(asked.filter(p => p === '.specs/project/requirements.md')).toHaveLength(1); // two panels, one read
    expect(new Set(asked).size).toBe(asked.length);
    await page.fill('#tFilter', 'sprint');
    expect((await counts(page))[1]).toBe('currentSprint: 2 of 2');
    await page.fill('#tFilter', '');
    // the file changes on disk: the open panel's entries follow
    await page.keyboard.press('Escape');
    await page.locator('#boardMode .row[data-col="currentSprint"]').nth(sprint).click();
    await page.waitForSelector('#links .lk');
    const rev = Number(await page.evaluate(() => document.documentElement.dataset.rev || 0));
    append('project/requirements.md', '- And CS-001 again [REQ-900.4]\n');
    await page.waitForFunction(r => Number(document.documentElement.dataset.rev || 0) > r, rev);
    await page.waitForFunction(() => document.querySelectorAll('#links .lk').length === 2);
  } finally {
    await ro.close();
  }
});

for (const light of [false, true]) {
  browserTest(`the Tasks page at 420px, ${light ? 'light' : 'dark'}: idle, a filter with no match, List view and the panel with Linked items, with no sideways scroll`, b, async open => {
    append('project/requirements.md', '\n- The export is planned in BL-001 with averyveryverylongwordwithoutanybreakatallthatgoesonandonandon [REQ-900.1]\n');
    addRows('Completed', '| 3 | [CD-girishr-227] [BL-211] | Two IDs in one cell |');
    const { page } = await open(srv, '#board', { width: 420, light });
    await waitView(page, 'v-board');
    expect(await noSideScroll(page)).toBe(true);
    expect(await page.$$eval('#taskBar .seg button', els => els.every(e => e.getBoundingClientRect().height >= 40))).toBe(true); // 40px targets
    await page.fill('#tFilter', 'zzz');
    expect(await page.locator('#boardMode .gl[data-col="backlog"] .empty').innerText()).toBe('Nothing matches the filter.');
    expect(await noSideScroll(page)).toBe(true);
    await page.fill('#tFilter', '');
    await page.click('#tView [data-v="list"]');
    expect(await noSideScroll(page)).toBe(true);
    expect(await page.$$eval('#boardMode .card', els => els.every(c => c.getBoundingClientRect().right <= window.innerWidth))).toBe(true);
    await row(page, 'backlog', 1).click(); // BL-001
    await inspOpen(page);
    await page.waitForSelector('#links .lk');
    expect(await noSideScroll(page)).toBe(true);
    expect(await page.$$eval('#links .lk', els => els.every(e => e.getBoundingClientRect().right <= window.innerWidth && e.scrollWidth <= e.clientWidth + 1))).toBe(true);
  });
}

browserTest('Linked items when a file cannot be read: one line names it, the rest of the panel works, at 420px and with reduced motion', b, async open => {
  append('development/context.md', '\n- **BL-001 decision (2027-01-01)**: keep it small.\n');
  const { page } = await open(srv, '#board', { width: 420 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(u => u.pathname === '/api/file' && u.searchParams.get('p') === '.specs/project/requirements.md', r => r.fulfill({ status: 500, body: 'no' }));
  await waitView(page, 'v-board');
  await row(page, 'backlog', 1).click(); // BL-001
  await inspOpen(page);
  await page.waitForSelector('#links .lk');
  expect(await page.locator('#links > .note').innerText()).toBe('Could not read .specs/project/requirements.md.');
  expect(await page.$$eval('#links .lkg .gh', els => els.map(e => e.textContent))).toEqual(['Decisions 1']);
  expect(await page.locator('#insp #rvApprove, #insp #edBtn').count()).toBe(1); // Edit is still there
  expect(await noSideScroll(page)).toBe(true);
  await page.locator('#links .lk').click();
  await waitView(page, 'v-file');
  await page.waitForSelector('#fileBody .marked');
  expect(await page.locator('#fileBody .marked').evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; })).toBe(true);
}, [/500 \(Internal Server Error\)/]);

browserTest('a linked item that cannot be found on its page leaves the page at its top, and a later open of that page scrolls nowhere', b, async open => {
  append('project/requirements.md', '\n' + 'Filler line.\n\n'.repeat(80) + '### The export [REQ-900.5] with its ID in the middle\n');
  addRows('Backlog', '| BL-908 |  |  | Does REQ-900.5 |');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await row(page, 'backlog', 0).click();
  await page.locator('#links .lk', { hasText: 'The export' }).click();
  await waitView(page, 'v-file');
  await page.waitForFunction(() => document.querySelector('#fileBody')!.textContent!.includes('with its ID in the middle'));
  await page.waitForTimeout(300); // time for a scroll that must not come
  expect(await page.evaluate(() => [document.querySelectorAll('.marked').length, document.querySelector('#content')!.scrollTop])).toEqual([0, 0]);
  await page.click('.srow[data-v="explorer"]');
  await page.click('.srow[data-f="project/requirements.md"]');
  await waitView(page, 'v-file');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => [document.querySelectorAll('.marked').length, document.querySelector('#content')!.scrollTop])).toEqual([0, 0]);
});

// ---- BL-225, BL-226, BL-227 (REQ-002.H.84 to H.86): the New task dialog, the Move link and menu, drag and drop ----
browserTest('New task: a lane change keeps the text and the choices, None and None write empty cells, and the row goes to the chosen lane', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.click('#newTask');
  await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
  await page.fill('#taskIn', 'Keeps its text');
  await page.click('#ntType-bug');
  await page.click('#ntPri-P1');
  const state = () => page.evaluate(() => [(document.querySelector('#taskIn') as HTMLTextAreaElement).value, ...['ntLane', 'ntType', 'ntPri'].map(g => document.querySelector(`#${g} [aria-checked="true"]`)!.textContent)]);
  await page.focus('#ntPri-P1'); // a live reload with the dialog open keeps focus on the same button
  append('development/context.md', '\nA line written outside the page.\n');
  addRows('Backlog', '| BL-970 |  |  | Written while the dialog is open |');
  await page.waitForFunction(() => document.documentElement.dataset.rev === '1');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('ntPri-P1');
  await page.click('#ntLane [data-v="currentSprint"]');
  expect(await state()).toEqual(['Keeps its text', 'Current Sprint', 'Bug', 'P1']);
  await page.focus('#ntLane [aria-checked="true"]'); // the arrow keys choose too, and focus stays in the row
  await page.keyboard.press('ArrowLeft');
  expect(await state()).toEqual(['Keeps its text', 'Backlog', 'Bug', 'P1']);
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('ntLane-backlog');
  const id = taskMover.nextTaskId('CS', [read(env.tasks()), archive()]);
  await page.click('#ntLane [data-v="currentSprint"]');
  await page.click('#ntType-none');
  await page.click('#ntPri-none');
  await page.click('#taskGo');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(`| ${id} |  |  | Keeps its text |`), 'the row in Current Sprint with empty cells');
  // a second add writes the file's word for the type, not the button's
  const id2 = taskMover.nextTaskId('BL', [read(env.tasks()), archive()]);
  await page.keyboard.press('Escape');
  await page.click('#newTask');
  await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
  await page.fill('#taskIn', 'A bug');
  await page.click('#ntType-bug');
  await page.click('#ntPri-P1');
  await page.click('#taskGo');
  await until(() => fileRow(id2) === `| ${id2} | bug | P1 | A bug |`, 'the Backlog row with bug and P1');
});

browserTest('New task on a plain lane hides Type and Priority and sends neither; a project with no tasks.md has no New task button', b, async open => {
  plainSprint();
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const bodies: string[] = [];
  page.on('request', r => { if (r.url().includes('/api/tasks/new')) bodies.push(r.postData() || ''); });
  const id = taskMover.nextTaskId('CS', [read(env.tasks()), archive()]);
  await newTask(page, 'currentSprint');
  expect(await page.locator('#ntType, #ntPri').count()).toBe(0);
  await page.fill('#taskIn', 'Plain lane task');
  await page.click('#taskGo');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(`| ${id} | Plain lane task |`), 'the two-cell row on disk');
  expect(Object.keys(JSON.parse(bodies[0])).sort()).toEqual(['description', 'section']);
  rmSync(env.tasks());
  await page.waitForFunction(() => document.querySelectorAll('#boardMode .row').length === 0);
  expect(await page.locator('#newTask').isHidden()).toBe(true);
});

browserTest('the Move menu opens above its link near the bottom edge and stays in the window, Enter runs the focused item, and List view has the same link and menu', b, async open => {
  const n = addBacklogRows();
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  await page.waitForFunction(k => document.querySelectorAll('#boardMode .row[data-col="backlog"]').length === k, n);
  await page.locator('#boardMode .gl[data-col="backlog"] .box').evaluate(x => { x.scrollTop = x.scrollHeight; });
  const last = rowsIn(read(env.tasks()), 'Backlog')[n - 1];
  const link = page.locator(`#boardMode .card .mv[data-menu="backlog:${n - 1}"]`);
  await link.click();
  await menuOpen(page);
  const [mTop, mBottom, mLeft, mRight, lTop, w, h] = await page.evaluate(k => {
    const m = document.querySelector('#cardMenu')!.getBoundingClientRect(), l = document.querySelector(`#boardMode .card .mv[data-menu="backlog:${k}"]`)!.getBoundingClientRect();
    return [m.top, m.bottom, m.left, m.right, l.top, innerWidth, innerHeight];
  }, n - 1);
  expect(mBottom).toBeLessThanOrEqual(lTop); // above the link: below it there is no room
  expect(mTop).toBeGreaterThanOrEqual(0);
  expect(mBottom).toBeLessThanOrEqual(h);
  expect(mLeft).toBeGreaterThanOrEqual(0);
  expect(mRight).toBeLessThanOrEqual(w);
  expect(await menuLabels(page)).toEqual(['Move to Current Sprint', 'Move to top', 'Move up', 'Copy "Do it" prompt', 'Open details', 'Copy ID']);
  await itemFocused(page, 0);
  await page.keyboard.press('Enter');
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').includes(last), 'the last Backlog row in Current Sprint');
  await waitToast(page, new RegExp(`${idOf(last)} moved from ## Backlog to ## Current Sprint`));
  // List view: the same link, the same menu, inside the window; Escape puts focus back on the card
  await page.click('#tView [data-v="list"]');
  await page.waitForFunction(() => document.querySelector('#boardMode')!.classList.contains('list'));
  expect(await page.locator('#boardMode .gl[data-col="backlog"] .card .mv').count()).toBe(n - 1);
  expect(await page.locator('#boardMode .gl[data-col="review"] .card .dots').count()).toBeGreaterThan(0);
  await page.locator('#boardMode .card .mv[data-menu="backlog:1"]').click();
  await menuOpen(page);
  expect(await menuLabels(page)).toEqual(['Move to Current Sprint', 'Move to top', 'Move up', 'Move down', 'Copy "Do it" prompt', 'Open details', 'Copy ID']);
  expect(await page.evaluate(() => { const m = document.querySelector('#cardMenu')!.getBoundingClientRect(); return m.top >= 0 && m.bottom <= innerHeight && m.left >= 0 && m.right <= innerWidth; })).toBe(true);
  await page.keyboard.press('Escape');
  await menuClosed(page);
  await rowFocused(page, 'backlog', 1);
});

/** Presses on a card and starts a real drag; resolves once the page has marked the drag (just after dragstart). */
async function hold(page: Page, col: string, i: number): Promise<void> {
  await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running')); // a glide from the move before has ended
  const r = (await row(page, col, i).boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + 10);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 + 4, r.y + 14, { steps: 3 });
  await page.waitForFunction(() => document.querySelector('#boardMode')!.classList.contains('dragging'));
}
/** Moves the held card to a point, then twice more by a pixel: the browser sends dragover as the pointer moves. */
async function over(page: Page, x: number, y: number): Promise<void> {
  for (const d of [0, 1, 2]) { await page.mouse.move(x + d, y + d, d ? undefined : { steps: 4 }); await page.waitForTimeout(80); }
}
/** The lanes with the ring, and the line: its lane and its distance from the top of that lane's box. */
const dragState = (page: Page) => page.evaluate(() => {
  const l = document.querySelector('#boardMode .dline');
  return {
    ring: Array.from(document.querySelectorAll('#boardMode .gl.drop')).map(g => (g as HTMLElement).dataset.col),
    line: l ? { col: (l.closest('.gl') as HTMLElement).dataset.col, top: Math.round(l.getBoundingClientRect().top - l.parentElement!.getBoundingClientRect().top), y: l.getBoundingClientRect().top, hidden: l.getAttribute('aria-hidden') } : null,
  };
});
/** What a finished or cancelled drag must not leave behind. */
const leftBehind = async (page: Page) => {
  await page.waitForFunction(() => !document.querySelector('.board.fly')); // the copy of a card that flew between lanes is removed when it lands
  return page.locator('#boardMode .drag, #boardMode .drop, #boardMode.dragging, .dline, .board.fly, .flown').count();
};
const laneEl = (page: Page, col: string) => page.locator(`#boardMode .gl[data-col="${col}"]`);
const mid = async (page: Page, sel: string) => { const r = (await page.locator(sel).boundingBox())!; return [r.x + r.width / 2, r.y + r.height / 2, r.y, r.y + r.height] as const; };

browserTest('a drag rings only a lane the card may move to, starting with its own, stretches the lanes, and a cancelled drag leaves nothing and moves nothing', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const before = read(env.tasks());
  const heights = () => page.$$eval('#boardMode .gl[data-col]:not(.fold)', els => els.map(e => Math.round(e.getBoundingClientRect().height)));
  const rest = await heights();
  const board = Math.round((await page.locator('#boardMode').boundingBox())!.height);
  expect(Math.min(...rest)).toBeLessThan(board); // a lane is only as tall as its cards (REQ-002.H.48)
  await hold(page, 'backlog', 0);
  expect((await dragState(page)).ring).toEqual(['backlog']); // its own lane first
  expect(await heights()).toEqual(rest.map(() => board)); // every lane as tall as the board for the drag
  expect(await row(page, 'backlog', 0).evaluate(e => getComputedStyle(e).opacity)).toBe('0.4');
  const sprint = await mid(page, '#boardMode .gl[data-col="currentSprint"]');
  await over(page, sprint[0], sprint[3] - 30);
  let s = await dragState(page);
  expect(s.ring).toEqual(['currentSprint']);
  expect(s.line!.col).toBe('currentSprint');
  expect(s.line!.hidden).toBe('true');
  // the ring is drawn inside the lane's edge: 2px in the focus colour, nothing moved
  expect(await laneEl(page, 'currentSprint').evaluate(e => { const r = getComputedStyle(e, '::after'); return [r.borderTopWidth, r.borderTopStyle, r.position, r.pointerEvents, getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)']; })).toEqual(['2px', 'solid', 'absolute', 'none', true]);
  const review = await mid(page, '#boardMode .gl[data-col="review"]');
  await over(page, review[0], review[1]);
  expect(await dragState(page)).toEqual({ ring: [], line: null }); // Backlog rows do not move to Review
  const done = await mid(page, '#boardMode .gl[data-col="completed"]');
  await over(page, done[0], done[1]);
  expect(await dragState(page)).toEqual({ ring: [], line: null });
  await waitToast(page, /Nothing moves to Completed from here/);
  await over(page, sprint[0], sprint[1]);
  expect((await dragState(page)).ring).toEqual(['currentSprint']);
  await page.keyboard.press('Escape'); // cancelled
  await page.mouse.up();
  await page.waitForFunction(() => !document.querySelector('#boardMode')!.classList.contains('dragging'));
  expect(await leftBehind(page)).toBe(0);
  expect(await heights()).toEqual(rest);
  expect(read(env.tasks())).toBe(before);
});

browserTest('the line shows where the card lands and the file agrees: on the header first, between two cards, in its own place nothing, below the last card last, and in an empty lane', b, async open => {
  const lines = read(env.tasks()).split('\n'); // an empty Current Sprint, and three known rows first in Backlog
  writeFileSync(env.tasks(), lines.filter(l => !rowsIn(lines.join('\n'), 'Current Sprint').includes(l)).join('\n'));
  addRows('Backlog', '| BL-951 |  |  | Drag row one |', '| BL-952 |  |  | Drag row two |', '| BL-953 |  |  | Drag row three |');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const ids = () => rowsIn(read(env.tasks()), 'Backlog').map(idOf);
  const total = ids().length;
  const moves: string[] = [];
  page.on('request', r => { if (r.url().includes('/api/tasks/move')) moves.push(r.postData() || ''); });
  const card = (i: number) => mid(page, `#boardMode .card:has(.row[data-col="backlog"][data-i="${i}"])`);
  const boxTop = async (col: string) => (await page.locator(`#boardMode .gl[data-col="${col}"] .box`).boundingBox())!.y;
  // on the lane's header: first (it landed last before BL-227)
  await hold(page, 'backlog', 2);
  const head = await mid(page, '#boardMode .gl[data-col="backlog"] .gh');
  await over(page, head[0], head[1]);
  let s = await dragState(page);
  expect(s.ring).toEqual(['backlog']);
  expect(s.line!.top).toBe(0);
  await page.mouse.up();
  await until(() => ids().slice(0, 3).join() === 'BL-953,BL-951,BL-952', 'BL-953 first in Backlog');
  await rowFocused(page, 'backlog', 0);
  expect(await leftBehind(page)).toBe(0);
  // between two cards: just under the middle of the second card, so after it
  await hold(page, 'backlog', 0);
  const [c1, c2] = [await card(1), await card(2)];
  await over(page, c1[0], c1[1] + 4);
  s = await dragState(page);
  expect(s.line!.y).toBeGreaterThanOrEqual(c1[3] - 1); // in the gap between the second and the third card
  expect(s.line!.y + 3).toBeLessThanOrEqual(c2[2] + 1);
  await page.mouse.up();
  await until(() => ids().slice(0, 3).join() === 'BL-951,BL-953,BL-952', 'BL-953 second in Backlog');
  await rowFocused(page, 'backlog', 1);
  // in its own place: nothing is sent and nothing changes
  const sent = moves.length, file = read(env.tasks());
  await hold(page, 'backlog', 1);
  const own = await card(1);
  await over(page, own[0], own[3] - 6);
  expect((await dragState(page)).line!.y).toBeLessThan(own[2]); // the line is in the gap above it, where it already is
  await page.mouse.up();
  await page.waitForFunction(() => !document.querySelector('#boardMode')!.classList.contains('dragging'));
  await page.waitForTimeout(300);
  expect(moves.length).toBe(sent);
  expect(read(env.tasks())).toBe(file);
  expect(await page.locator('#busyVeil.open').count()).toBe(0);
  expect(await leftBehind(page)).toBe(0);
  // below the last card, in the stretched lane: last
  await hold(page, 'backlog', 0);
  const lane = await mid(page, '#boardMode .gl[data-col="backlog"]');
  const lastCard = await card(total - 1);
  expect(lane[3]).toBeGreaterThan(lastCard[3] + 12); // the stretched lane reaches below its last card
  await over(page, lane[0], lastCard[3] + 6); // in the lane, under its last card (and above the toast of the move before)
  expect((await dragState(page)).line!.y).toBeGreaterThanOrEqual(lastCard[3] - 4); // at the end of a full lane the line sits on the last card's lower edge
  await page.mouse.up();
  await until(() => ids()[total - 1] === 'BL-951', 'BL-951 last in Backlog');
  await rowFocused(page, 'backlog', total - 1);
  // an empty lane: the line at its top, the card its only row
  await hold(page, 'backlog', 0);
  const empty = await mid(page, '#boardMode .gl[data-col="currentSprint"]');
  await over(page, empty[0], empty[2] + 200); // anywhere in the lane, well under its header
  s = await dragState(page);
  expect(s.ring).toEqual(['currentSprint']);
  expect(Math.abs(s.line!.y - await boxTop('currentSprint'))).toBeLessThanOrEqual(1);
  await page.mouse.up();
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').map(idOf).join() === 'BL-953', 'BL-953 alone in Current Sprint');
  expect(moves.map(m => JSON.parse(m).toIndex)).toEqual([0, 1, total - 1, 0]);
  expect(await leftBehind(page)).toBe(0);
});

browserTest('a Review card dragged to Current Sprint shows the line at the top wherever the pointer is, and lands first', b, async open => {
  addRows('Current Sprint', '| CS-951 |  |  | Sprint row one |', '| CS-952 |  |  | Sprint row two |');
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const id = idOf(rowsIn(read(env.tasks()), 'Review')[0]);
  await hold(page, 'review', 0);
  const lane = await mid(page, '#boardMode .gl[data-col="currentSprint"]');
  await over(page, lane[0], lane[3] - 12); // far below the last card
  const s = await dragState(page);
  expect(s.ring).toEqual(['currentSprint']);
  expect(s.line).toMatchObject({ col: 'currentSprint', top: 0 });
  await page.mouse.up();
  await until(() => idOf(rowsIn(read(env.tasks()), 'Current Sprint')[0]) === id, 'the Review row first in Current Sprint');
  expect(await leftBehind(page)).toBe(0);
});

browserTest('a tasks.md change while a card is held waits for the drag to end, and the drop then moves nothing and says why', b, async open => {
  const { page } = await open(srv, '#board');
  await waitView(page, 'v-board');
  const held = idOf(rowsIn(read(env.tasks()), 'Backlog')[0]);
  await hold(page, 'backlog', 0);
  const lane = await mid(page, '#boardMode .gl[data-col="currentSprint"]');
  await over(page, lane[0], lane[1]);
  addRows('Backlog', '| BL-960 |  |  | Written by an agent while the card is held |'); // index 0 now names another row
  const changed = read(env.tasks());
  await page.waitForTimeout(1200); // several polls: the reload is held, so the board is the one the drag started on
  expect(await page.evaluate(() => document.documentElement.dataset.rev || '0')).toBe('0');
  expect(await shownIds(page, 'backlog')).not.toContain('BL-960');
  expect((await dragState(page)).ring).toEqual(['currentSprint']);
  await page.mouse.up();
  await waitToast(page, /planning\/tasks\.md changed on disk since this page loaded\. The move was not made\./); // the server's refusal: the request carried the hash the drag started on
  await page.waitForFunction(() => document.querySelector('#boardMode .row[data-col="backlog"] .id')?.textContent === 'BL-960'); // the board now shows the file
  expect((await shownIds(page, 'backlog')).slice(0, 2)).toEqual(['BL-960', held]);
  expect(read(env.tasks())).toBe(changed); // neither the held card nor the one now at its index moved
  expect(await leftBehind(page)).toBe(0);
  // a change to another file does not stop the drop
  await page.waitForTimeout(400);
  await hold(page, 'backlog', 0);
  await over(page, lane[0], lane[1]);
  append('development/context.md', '\nA line an agent wrote.\n');
  await page.waitForTimeout(800);
  await page.mouse.up();
  await page.locator('#busyVeil.open #busyGo').click(); // BL-127: the page saw .specs/ change, so it asks first
  await until(() => rowsIn(read(env.tasks()), 'Current Sprint').map(idOf).includes('BL-960'), 'BL-960 in Current Sprint');
  // a redraw of the board under a held card ends the drag, so later changes still reload
  await hold(page, 'backlog', 0);
  await page.fill('#tFilter', 'Fixture'); // the filter redraws the board
  await page.waitForFunction(() => !document.querySelector('#boardMode')!.classList.contains('dragging'));
  await page.mouse.up();
  expect(await leftBehind(page)).toBe(0);
  const rev = await page.evaluate(() => document.documentElement.dataset.rev);
  addRows('Backlog', '| BL-961 |  |  | Fixture row written after the drag |');
  await page.waitForFunction(r => document.documentElement.dataset.rev !== r, rev);
  expect(await shownIds(page, 'backlog')).toContain('BL-961');
}, [/status of 409/]);

browserTest('a saved move glides: within a lane the cards slide, between lanes a copy flies and is removed; nothing glides on load, while filtering, on the List switch or with reduced motion', b, async open => {
  const { page } = await open(srv, '#board');
  await page.addInitScript(() => {
    const w = window as unknown as { __an: number }, o = Element.prototype.animate;
    w.__an = 0;
    Element.prototype.animate = function (this: Element, ...a: Parameters<Element['animate']>) { w.__an++; return o.apply(this, a); };
  });
  await page.reload();
  await waitView(page, 'v-board');
  await page.waitForSelector('#boardMode .row');
  const an = () => page.evaluate(() => (window as unknown as { __an: number }).__an);
  expect(await an()).toBe(0); // first load
  await page.fill('#tFilter', 'Fixture');
  await page.fill('#tFilter', '');
  await page.click('#tView [data-v="list"]');
  await page.click('#tView [data-v="board"]');
  expect(await an()).toBe(0);
  const first = idOf(rowsIn(read(env.tasks()), 'Backlog')[0]);
  await row(page, 'backlog', 0).focus();
  await page.keyboard.press('Alt+ArrowDown');
  await waitToast(page, new RegExp(`${first} moved within ## Backlog`));
  expect(await an()).toBe(2); // the two cards that changed places
  await rowFocused(page, 'backlog', 1);
  await page.keyboard.press('Alt+ArrowRight');
  await waitToast(page, new RegExp(`${first} moved from ## Backlog to ## Current Sprint`));
  expect(await page.locator('.board.fly[aria-hidden="true"] .card').count()).toBe(1); // the copy above the board, hidden from screen readers
  expect(await page.locator('.board.fly').evaluate(e => getComputedStyle(e).pointerEvents)).toBe('none');
  await page.waitForFunction(() => !document.querySelector('.board.fly, .flown'));
  await page.waitForFunction(i => document.activeElement?.matches(`#boardMode .row[data-col="currentSprint"][data-i="${i}"]`) ?? false, rowsIn(read(env.tasks()), 'Current Sprint').length - 1);
  // reduced motion: the move is made, nothing is animated
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const n = await an();
  await page.keyboard.press('Alt+ArrowUp');
  await waitToast(page, new RegExp(`${first} moved within ## Current Sprint`));
  await page.keyboard.press('Alt+ArrowLeft');
  await waitToast(page, new RegExp(`${first} moved from ## Current Sprint to ## Backlog`));
  expect(await an()).toBe(n);
  expect(await page.locator('.board.fly').count()).toBe(0);
  // the ring and the line stay with reduced motion
  await hold(page, 'backlog', 0);
  const c = await mid(page, '#boardMode .card:has(.row[data-col="backlog"][data-i="1"])');
  await over(page, c[0], c[1] + 4);
  const s = await dragState(page);
  expect(s.ring).toEqual(['backlog']);
  expect(s.line!.col).toBe('backlog');
  await page.keyboard.press('Escape');
  await page.mouse.up();
});

for (const light of [false, true]) {
  browserTest(`New task, the Move menu and a drag at 420px, ${light ? 'light' : 'dark'}: the dialog idle and with a refusal, the open menu, a drag in progress, with no sideways scroll`, b, async open => {
    addRows('Backlog', '| BL-971 | feat | P1 | A card with chips at a narrow width |');
    const { page } = await open(srv, '#board', { width: 420, light });
    await waitView(page, 'v-board');
    const inWindow = (sel: string) => page.locator(sel).evaluate(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; });
    expect(await inWindow('#newTask')).toBe(true);
    expect(await noSideScroll(page)).toBe(true);
    await page.click('#newTask');
    await page.waitForFunction(() => document.activeElement?.id === 'taskIn');
    expect(await noSideScroll(page)).toBe(true);
    expect(await inWindow('#taskFields')).toBe(true);
    expect(await page.locator('#ntPri-P2').evaluate(e => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(40);
    await page.fill('#taskIn', 'a | b');
    await page.click('#taskGo');
    await page.locator('#taskErr').waitFor({ state: 'visible' }); // the server's refusal, the text kept
    expect(await page.inputValue('#taskIn')).toBe('a | b');
    expect(await noSideScroll(page)).toBe(true);
    expect(await inWindow('#taskErr')).toBe(true);
    await page.click('#taskCancel');
    // the Move link: 40px to touch, clear of the chips, its menu inside the window
    const link = '#boardMode .card .mv[data-menu="backlog:0"]';
    expect(await page.locator(link).evaluate(e => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(40);
    expect(await page.locator(link).evaluate(e => { const l = e.getBoundingClientRect(); return Array.from(e.parentElement!.querySelectorAll('.chip')).every(c => c.getBoundingClientRect().right <= l.left); })).toBe(true);
    await page.click(link);
    await menuOpen(page);
    expect(await inWindow('#cardMenu')).toBe(true);
    expect(await noSideScroll(page)).toBe(true);
    await page.keyboard.press('Escape');
    await menuClosed(page);
    // a drag in progress: the ring and the line, nothing wider than the window
    await hold(page, 'backlog', 0);
    const c = await mid(page, '#boardMode .card:has(.row[data-col="backlog"][data-i="1"])');
    await over(page, c[0], c[1] + 4);
    const s = await dragState(page);
    expect(s.ring).toEqual(['backlog']);
    expect(s.line!.col).toBe('backlog');
    expect(await inWindow('.dline')).toBe(true);
    expect(await noSideScroll(page)).toBe(true);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('#boardMode')!.classList.contains('dragging'));
    expect(await leftBehind(page)).toBe(0);
  }, [/422 \(Unprocessable Entity\)/]);
}
