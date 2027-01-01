// ui/links.js (BL-223, REQ-002.H.83): the IDs the spec files define and the items whose text names them.
interface Item { group: string; ids: string[]; title: string; file?: string; col?: string; i?: number }
interface Task { ids: string[]; text: string; title: string; col: string; i: number }
const { linkIndex, linksOf, LINK_FILES, LINK_GROUPS } = require('../../ui/links.js') as {
  linkIndex: (files: Record<string, string>, tasks: Task[]) => { items: Item[] };
  linksOf: (index: { items: Item[] }, col: string, i: number) => { group: string; items: Item[] }[];
  LINK_FILES: Record<string, string>;
  LINK_GROUPS: string[];
};

const task = (col: string, i: number, ids: string[], text: string): Task => ({ ids, text, title: text, col, i });
/** The linked items of the task at col/i as `Group: id-or-title` lines, in the drawn order. */
const linked = (files: Record<string, string>, tasks: Task[], col = 'backlog', i = 0) =>
  linksOf(linkIndex(files, tasks), col, i).flatMap(g => g.items.map(it => `${g.group}: ${it.ids[0] || it.title}`));

const REQS = 'project/requirements.md';
const CTX = 'development/context.md';

describe('ui/links.js', () => {
  test('every file it reads has a group, and the groups are drawn in the stated order', () => {
    expect(LINK_GROUPS).toEqual(['Requirements', 'Decisions', 'Milestones', 'Tests', 'Threats', 'Components', 'Tasks']);
    for (const g of Object.values(LINK_FILES)) expect(LINK_GROUPS).toContain(g);
  });

  test('a name is the exact ID: BL-21 is not in BL-211, REQ-002.H.7 is not in REQ-002.H.78, a full stop ends an ID', () => {
    const files = {
      [REQS]: ['- Seven [REQ-002.H.7]', '- Seventy-eight [REQ-002.H.78]', '- Names BL-211 only [REQ-002.H.9]'].join('\n'),
    };
    expect(linked(files, [task('backlog', 0, ['BL-21'], 'Does REQ-002.H.78 first')])).toEqual(['Requirements: REQ-002.H.78']);
    expect(linked(files, [task('backlog', 0, ['BL-211'], 'Ends with REQ-002.H.7.')])).toEqual(['Requirements: REQ-002.H.7', 'Requirements: REQ-002.H.9']);
  });

  test('a link holds in both directions: the task names the item, or the item names the task', () => {
    const files = {
      [REQS]: ['- Named by the task [REQ-001.1]', '- Names the task, BL-014 [REQ-001.2]', '- Neither [REQ-001.3]'].join('\n'),
      'security/threat-model.md': '### A threat [SEC-002.1]\n\nProse that names BL-014 is not an item.',
      'planning/roadmap.md': '- Ship the export, see BL-014 [ROADMAP-002.1] ✅',
    };
    expect(linked(files, [task('backlog', 0, ['BL-014'], 'Export, as REQ-001.1 and SEC-002.1 say')])).toEqual([
      'Requirements: REQ-001.1', 'Requirements: REQ-001.2', 'Milestones: ROADMAP-002.1', 'Threats: SEC-002.1',
    ]);
  });

  test('where an ID is defined: a heading, the start or end of a list item, a table row; not the middle of a line', () => {
    const files = {
      'security/security-decisions.md': ['### [SEC-004.1] Starts its heading', '- A line that has [SEC-004.2] in its middle only', '| SEC-004.3 | A table row |', '|---|---|'].join('\n'),
    };
    const got = linked(files, [task('backlog', 0, ['BL-001'], 'Needs SEC-004.1, SEC-004.2 and SEC-004.3')]);
    expect(got).toEqual(['Decisions: SEC-004.1', 'Decisions: SEC-004.3']);
  });

  test('a Completed cell with two IDs owns both, and other task rows are listed under Tasks', () => {
    const tasks = [
      task('completed', 0, ['CD-girishr-227', 'BL-211'], 'Shipped the guide'),
      task('backlog', 0, ['BL-300'], 'Follow-up to BL-211'),
      task('backlog', 1, ['BL-301'], 'Follow-up to CD-girishr-227'),
      task('backlog', 2, ['BL-302'], 'Unrelated'),
    ];
    const idx = linkIndex({}, tasks);
    expect(linksOf(idx, 'completed', 0)).toEqual([{ group: 'Tasks', items: [expect.objectContaining({ col: 'backlog', i: 0 }), expect.objectContaining({ col: 'backlog', i: 1 })] }]);
    expect(linksOf(idx, 'backlog', 2)).toEqual([]);
  });

  test('a decision logged under a task ID is linked to the task and does not take the ID from it', () => {
    const files = {
      [CTX]: ['- **BL-113 architect decision (2026-10-20)**: a new route', '- Restates the row [BL-113]'].join('\n'),
      [REQS]: '- Review lane (BL-113) [REQ-002.H.55]',
    };
    const idx = linkIndex(files, [task('review', 0, ['BL-113'], 'Review lane'), task('backlog', 0, ['BL-400'], 'After BL-113')]);
    expect(idx.items.filter(it => it.ids.includes('BL-113')).map(it => it.group)).toEqual(['Tasks']); // the task alone owns it
    expect(linksOf(idx, 'review', 0).map(g => [g.group, g.items.length])).toEqual([['Requirements', 1], ['Decisions', 2], ['Tasks', 1]]);
    // BL-400 names BL-113: it reaches the task, never the decisions logged under that ID
    expect(linksOf(idx, 'backlog', 0)).toEqual([{ group: 'Tasks', items: [expect.objectContaining({ col: 'review', i: 0 })] }]);
  });

  test('a missing file is skipped, an ID no item owns links to nothing, and an ID defined in two files is listed twice', () => {
    expect(linked({}, [task('backlog', 0, ['BL-001'], 'Names REQ-999.9 and TESTS-001.1')])).toEqual([]);
    const files = {
      'security/threat-model.md': '## Out of Scope [SEC-004]',
      'security/security-decisions.md': '## Decisions [SEC-004]',
    };
    expect(linked(files, [task('backlog', 0, ['BL-001'], 'Under SEC-004, not REQ-999.9')])).toEqual(['Decisions: SEC-004', 'Threats: SEC-004']);
  });

  test('front matter and code fences hold no items; a line that continues a list item belongs to it', () => {
    const files = {
      [REQS]: ['---', 'fileID: REQ-001', 'note: BL-014', '---', '- A requirement', '  that goes on and names BL-014 [REQ-001.4]', '', '```', '- BL-014 in a fence [REQ-001.5]', '```'].join('\n'),
    };
    const got = linksOf(linkIndex(files, [task('backlog', 0, ['BL-014'], 'Export')]), 'backlog', 0);
    expect(got).toHaveLength(1);
    expect(got[0].items.map(it => [it.ids, it.title])).toEqual([[['REQ-001.4'], 'A requirement that goes on and names BL-014']]);
  });

  test('a long line is read in linear time', () => {
    const line = '- ' + '[REQ-1.1 '.repeat(20000) + 'x'.repeat(20000);
    const t0 = Date.now();
    linkIndex({ [REQS]: line }, [task('backlog', 0, ['BL-001'], 'x')]);
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});
