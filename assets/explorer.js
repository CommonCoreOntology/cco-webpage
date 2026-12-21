(()=>{
const $=id=>document.getElementById(id);
const records=window.CCO_TERMS,archive=window.CCO_HISTORY;
const byId=new Map([...records,...archive.archive].map(t=>[t.id,t]));
const search=$('term-q'),mod=$('term-module'),kind=$('term-kind'),old=$('oldterms'),list=$('terms-list'),detail=$('term');
const params=()=>new URLSearchParams(location.search);
const norm=x=>String(x).normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').trim();
for(let t of records)t.search=norm([t.iri,t.name,...t.alt,...t.preferred||[]].join(' '));
const step=32;
const cases=$('case-select'),readCases=document.querySelectorAll('[data-read]');
let shown=[],page=0,selected;
function el(tag,text,cls){
 const o=document.createElement(tag);if(cls)o.className=cls;if(text!=null)o.textContent=text;return o
}
function choose(t){
 selected=t;
 const pick=byId.get(t);
 detail.replaceChildren();
 if(!pick){
  detail.append(el('h2',t?'Unknown identifier':'No matching terms'),el('p',t?'This identifier is outside the directory. Choose another term from the list.':'Try a different name or reset the filters.'));
  return
 }
 const tags=el('div',null,'labels');
 for(let value of [pick.module,pick.kind,pick.deprecated?'Deprecated':''].filter(Boolean))tags.append(el('span',value,'tag'));
 detail.append(tags,el('h2',pick.name));
 if(pick.module==='Historical')detail.append(el('p','From the former CCO directory. This entry is outside the current core index. Its historical label and definition may have changed.','alert'));
 if(pick.deprecated)detail.append(el('p','This term was marked as deprecated in the indexed release. Avoid using it in new models.','alert'));
 const strip=el('div',null,'iristrip'),code=el('code',pick.iri),copy=el('button','Copy IRI','reset');copy.type='button';
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(pick.iri);copy.textContent='Copied';setTimeout(()=>copy.textContent='Copy IRI',1800)}
 catch{const range=document.createRange();range.selectNodeContents(code);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);copy.textContent='Selected'}};
 strip.append(code,copy);detail.append(strip);
 detail.append(el('p',pick.definition||'No English definition is recorded for this entry.','definition'));
 function group(label,items,links=false){
  if(!items?.length)return;
  const section=el('div',null,'relation');section.append(el('h3',label));const block=el('div',null,links?'labels':'textnotes');
  for(const i of items){
   if(links&&byId.has(i)){let a=el('a',byId.get(i).name,'termlink');a.href='#'+i;a.title=i;block.append(a)}
   else block.append(el(links?'span':'p',i))
  }
  section.append(block);detail.append(section)
 }
 group('Also known as',[...new Set([...(pick.alt||[]),...(pick.preferred||[])])].filter(n=>n!==pick.name));
 group(pick.kind==='Named individual'?'Instance of':pick.kind==='Class'?'Subclass of':'Subproperty of',pick.parents,true);
 for(const [k,heading] of [['domain','Domain'],['range','Range'],['inverse','Inverse relation'],['datatypes','Data types']])group(heading,pick[k],true);
 const children=records.filter(a=>a.parents.includes(pick.id)&&(old.checked||!a.deprecated));
 for(const [label,values] of [['Direct subclasses',children.filter(t=>t.kind==='Class')],['Subproperties',children.filter(t=>t.kind.endsWith('property'))],['Named individuals',children.filter(t=>t.kind==='Named individual')]])group(label,values.map(t=>t.id),true);
 group('Examples',pick.examples);group('Notes',pick.notes);
 const open=el('a',pick.module==='Historical'?'Original directory':'Open release source','txtlink');
 open.href=pick.module==='Historical'?'https://github.com/CommonCoreOntology/cco-webpage/blob/61a7d292584f3df17b85fd7869dc5db51beb1948/docs/classes-and-relations/index.html':detail.dataset.source;
 detail.append(open);
}
function draw(){
 list.replaceChildren();
 const n=shown.length;
 $('matches-label').textContent=n.toLocaleString('en-US')+(n===1?' term':' terms');
 for(const t of shown.slice(page*step,(page+1)*step)){
  let a=el('a');a.href='#'+t.id;
  if(t.id===selected)a.setAttribute('aria-current','true');
  a.append(el('strong',t.name),el('small',t.module+' · '+t.kind));list.append(a);
 }
 $('page-no').textContent=n?(page+1)+' of '+Math.ceil(n/step):'No matches';
 $('prev-term').disabled=page===0;$('next-term').disabled=(page+1)*step>=n;
 list.scrollTop=0;
}
function filter(){
 const value=norm(search.value),words=value.split(/\s+/);
 const ids=cases.selectedOptions[0]?.dataset.terms?.split(' ');
 for (let a of readCases)a.hidden=cases.value!==a.dataset.read;
 shown=records.filter(t=>(!ids||ids.includes(t.id))&&(mod.value==='all'||(mod.value?t.module===mod.value:t.module!=='BFO'))&&(!kind.value||t.kind===kind.value)&&(old.checked||!t.deprecated)&&words.every(v=>t.search.includes(v)));
 function rank(t){const name=norm(t.name);return name===value||norm(t.id)===value?0:name.startsWith(value)?1:2}
 if(value)shown.sort((a,b)=>rank(a)-rank(b))
}
function restore(){
 const query=params();cases.value=query.get('case')||'';if(cases.selectedIndex<0)cases.value='';search.value=query.get('q')||'';mod.value=query.get('module')||(cases.value?'all':'');kind.value=query.get('kind')||'';old.checked=query.has('old');
 let raw;try{raw=decodeURIComponent(location.hash.slice(1))}catch{raw='invalid'}
 const id=byId.has(raw)?raw:Object.hasOwn(archive.aliases,raw)?archive.aliases[raw]:raw;
 const record=byId.get(id);
 filter();
 if(record&&record.module!=='Historical'&&!shown.includes(record)){
  cases.value='';mod.value=record.module==='BFO'?'BFO':'';kind.value='';search.value='';old.checked=record.deprecated;filter()
 }
 const target=id||(!location.search&&byId.has('ont00001043')?'ont00001043':shown[0]?.id);
 const i=shown.findIndex(t=>t.id===target);page=i<0?0:Math.floor(i/step);
 choose(target);draw();
 const row=list.querySelector('[aria-current]');if(row)list.scrollTop=row.offsetTop-list.offsetTop-65;
}
function fresh(){
 const next=new URL(location.href);next.search='';next.hash='';
 for(const [k,v] of [['case',cases.value],['q',search.value],['module',mod.value],['kind',kind.value],['old',old.checked?'yes':'']])if(v)next.searchParams.set(k,v);
 try{history.replaceState(null,'',next)}catch{}
 filter();page=0;choose(shown[0]?.id);draw()
}
$('term-reset').onclick=()=>{cases.value='';search.value='';mod.value='';kind.value='';old.checked=false;fresh();search.focus()};
cases.onchange=()=>{mod.value=cases.value?'all':'';kind.value='';search.value='';old.checked=false;fresh()};
search.oninput=fresh;for(const s of [mod,kind,old])s.onchange=fresh;
function changePage(direction){
 page+=direction; const target=shown[page*step];
 if(!target)return;
 const next=new URL(location.href);next.hash=target.id;
 try{history.replaceState(null,'',next)}catch{}
 choose(target.id); draw()
}
$('prev-term').onclick=()=>changePage(-1);$('next-term').onclick=()=>changePage(1);
window.addEventListener('hashchange',()=>{restore();if(innerWidth<790)detail.scrollIntoView({block:'start'});else if(document.querySelector('.browser-grid').getBoundingClientRect().top<0)document.querySelector('.browser-grid').scrollIntoView()});
list.addEventListener('click',e=>{if(e.target.closest('a')?.hash===location.hash&&innerWidth<790)detail.scrollIntoView()});
restore();
if(location.hash&&innerWidth<790)detail.scrollIntoView({block:'start'});
})();
