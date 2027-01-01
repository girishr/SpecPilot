/* Linked items (BL-223, REQ-002.H.83). Finds the IDs the spec files define and the items whose text
   names them. Two items are linked when the text of one names an ID the other owns, in either
   direction; a name is the exact ID, never part of a longer one, and nothing is guessed from wording.
   No DOM and no file access: the page hands in file texts and task rows. Loaded as /assets/links.js
   in the browser and required directly by the Jest tests. */
(function (root) {
/* The files read, each with the group its items are listed under, and the groups in the order drawn. */
const LINK_FILES={'project/requirements.md':'Requirements','development/context.md':'Decisions','security/security-decisions.md':'Decisions','planning/roadmap.md':'Milestones','quality/tests.md':'Tests','security/threat-model.md':'Threats','architecture/architecture.md':'Components'};
const LINK_GROUPS=['Requirements','Decisions','Milestones','Tests','Threats','Components','Tasks'];
const ID='[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+(?:\\.[A-Za-z0-9]+)*';
const WHOLE=new RegExp('^'+ID+'$'),NAMED=new RegExp('(^|[^A-Za-z0-9])('+ID+')','g'),BRACKETED=new RegExp('\\[('+ID+')\\]','g');
/* Every ID a text names. The match is greedy, so `BL-21` is not found in `BL-211`, nor
   `REQ-002.H.7` in `REQ-002.H.78`; a full stop after an ID is not part of it. */
function names(text){const out=new Set();let m;NAMED.lastIndex=0;while((m=NAMED.exec(text)))out.add(m[2]);return out;}
/* The bracketed IDs at one end of a text, and the text without them. */
function ends(text){
  const ids=[];let t=text.trim();
  for(;;){const m=/^\[([^\]\s]+)\]\s*/.exec(t);if(!m||!WHOLE.test(m[1]))break;ids.push(m[1]);t=t.slice(m[0].length);}
  for(;;){
    const s=t.replace(/[^A-Za-z0-9\]]+$/,''); // what may follow the last ID: spaces, a tick, a full stop
    if(!s.endsWith(']'))break;
    const k=s.lastIndexOf('['),id=k<0?'':s.slice(k+1,-1);
    if(!WHOLE.test(id))break;
    ids.push(id);t=s.slice(0,k).trim();
  }
  return {ids,rest:t};
}
/* What an item owns: the bracketed IDs of a heading; those at the start or end of a list item; a table
   row's first cell when it is one ID, and the bracketed IDs that end its last cell. */
function own(it){
  if(it.kind==='h'){it.ids=[];let m;BRACKETED.lastIndex=0;while((m=BRACKETED.exec(it.text)))it.ids.push(m[1]);it.title=it.text.replace(BRACKETED,'').trim();}
  else if(it.kind==='li'){const e=ends(it.text);it.ids=e.ids;it.title=e.rest;}
  else{
    const cells=it.text.replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
    const first=cells[0].replace(/^\[(.*)\]$/,'$1');it.ids=[];
    if(WHOLE.test(first)){it.ids.push(first);cells.shift();}
    if(cells.length){const e=ends(cells[cells.length-1]);it.ids.push(...e.ids);cells[cells.length-1]=e.rest;}
    it.title=cells.filter(Boolean).join(' | ');
  }
  it.ids=[...new Set(it.ids)];
}
/* The headings, list items and table rows of one file, front matter and code fences left out. A line
   that continues a list item belongs to it. */
function itemsOf(file,src){
  const out=[],lines=String(src).split('\n');let fence=false,last=null,n=0;
  if(lines[0].trim()==='---'){const e=lines.findIndex((l,i)=>i>0&&l.trim()==='---');if(e>0)n=e+1;}
  for(;n<lines.length;n++){
    const l=lines[n];let m,kind,text;
    if(/^\s*(```|~~~)/.test(l)){fence=!fence;last=null;continue;}
    if(fence)continue;
    if(!l.trim()){last=null;continue;}
    if((m=/^#{1,6}\s+(.*)$/.exec(l))){kind='h';text=m[1];}
    else if((m=/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(l))){kind='li';text=m[1];}
    else if(/^\s*\|/.test(l)){if(/^[\s:|-]+$/.test(l)){last=null;continue;}kind='tr';text=l.trim();}
    else{if(last&&last.kind==='li'){last.src+='\n'+l;last.text+=' '+l.trim();}continue;}
    last={file,kind,line:n+1,src:l,text};out.push(last);
  }
  out.forEach(own);
  return out;
}
/* The index: every task row (`{ids, text, title, col, i}`) and every item of the files given
   (`{path: text}`; a file not given is skipped). An ID a task row owns stays the task's: a decision
   or test entry logged under it is linked to the task and never owns the ID. */
function linkIndex(files,tasks){
  const items=[],taken=new Set();
  (tasks||[]).forEach(t=>{const ids=t.ids.filter(Boolean);ids.forEach(x=>taken.add(x));items.push({group:'Tasks',ids,text:t.text,title:t.title,col:t.col,i:t.i});});
  Object.keys(LINK_FILES).forEach(f=>{
    if(typeof files[f]!=='string')return;
    itemsOf(f,files[f]).forEach(it=>{it.group=LINK_FILES[f];it.ids=it.ids.filter(x=>!taken.has(x));items.push(it);});
  });
  items.forEach(it=>{it.names=names(it.text);});
  return {items};
}
/* What the task at col/i is linked to: `[{group, items}]` in the drawn order, groups with no item left out. */
function linksOf(index,col,i){
  const me=index.items.find(x=>x.group==='Tasks'&&x.col===col&&x.i===i);
  if(!me)return [];
  const named=(a,b)=>b.ids.some(x=>a.names.has(x));
  const out=index.items.filter(it=>it!==me&&(named(me,it)||named(it,me)));
  return LINK_GROUPS.map(g=>({group:g,items:out.filter(it=>it.group===g)})).filter(g=>g.items.length);
}
const api={LINK_FILES,LINK_GROUPS,linkIndex,linksOf};
if(typeof module==='object'&&module.exports)module.exports=api;else Object.assign(root,api);
})(this);
