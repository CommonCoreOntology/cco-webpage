(()=>{
const one=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)],root=document.body.dataset.root;
const local=location.protocol==='file:';
function offline(href){
 if(!local||!href||!href.startsWith('.'))return href;
 return href.replace(/\/(?=$|[?#])/,'/index.html')
}
function localize(container=document){if(local)container.querySelectorAll('a[href]').forEach(a=>a.setAttribute('href',offline(a.getAttribute('href'))))}
// Preserve bookmarks to the previous standalone module list.
if(document.body.dataset.page==='explore'&&!window.localRoute){
 location.replace(offline(root+'ontology-map/#modules'));
 return;
}
localize();
one('.skip').addEventListener('click',e=>{
 e.preventDefault(); const main=one('#main');main.tabIndex=-1;main.focus({preventScroll:true});main.scrollIntoView();
});

const nav=one('#site-menu'), hamburger=one('#toggle-menu');
const panels=all('.navgroup button');
function closeMenus(keep){
 for(const b of panels)if(b!==keep){b.setAttribute('aria-expanded','false');b.nextElementSibling.hidden=true}
 if(!keep){nav.classList.remove('active');hamburger.setAttribute('aria-expanded','false')}
}
panels.forEach(b=>b.onclick=()=>{closeMenus(b);const panel=b.nextElementSibling;panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',!panel.hidden)});
hamburger.onclick=()=>{if(nav.classList.contains('active'))closeMenus();else{nav.classList.add('active');hamburger.setAttribute('aria-expanded','true');nav.querySelector('.navitem').focus({preventScroll:true})}};
document.addEventListener('click',e=>{if(!e.target.closest('.mast')||e.target.closest('a'))closeMenus()});
document.addEventListener('focusin',e=>{if(!e.target.closest('.mast') || e.target.closest('.navtools') && e.target!==hamburger)closeMenus()});
const dlg=one('#site-search'),results=one('#sitehits'),q=one('#sitequery');
const normal=s=>String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').trim();
// Keep the two searches consistent. Exact abbreviations preserve case (m, M).
window.CCO_searchTerms=function(records,input){
 const raw=input.trim(),value=normal(raw);
 if(!value)return records;
 const tokens=value.split(/\s+/);
 const codeRank=t=>t.symbols?.includes(raw)?2:t.acronyms?.includes(raw)?1:0;
 function match(t){
  if(codeRank(t))return true;
  t.search??=normal([t.name,t.iri,...t.alt,...(t.preferred||[])].join(' '));
  return tokens.every(v=>t.search.includes(v))
 }
 function rank(t){
  const code=codeRank(t);
  if(code)return -code;
  const name=normal(t.name);
  return name===value||normal(t.id)===value||normal(t.iri)===value?0:name.startsWith(value)?1:2
 }
 return records.filter(match).sort((a,b)=>rank(a)-rank(b))
};
let loading;
function show(){
 const needle=normal(q.value),words=needle.split(/\s+/),matches=v=>words.every(x=>v.includes(x));
 results.replaceChildren();
 function heading(s){let a=document.createElement('div');a.className='kicker';a.textContent=s;results.append(a)}
 function item(path,title,cat){
  let a=document.createElement('a');a.href=offline(root+path);
  const label=document.createElement('span'),meta=document.createElement('small');
  label.textContent=title;meta.textContent=cat;a.append(label,meta);a.onclick=()=>{dlg.close();closeMenus()};
  results.append(a)
 }
 if(!needle){heading('Popular destinations');for(const page of ['get-started/','classes-and-relations/','design-patterns/','extensions/','downloads/','office-hours/']){
  const row=window.CCO_PAGES.find(r=>r[0]===page);if(row)item(...row)
 }return}
 const pages=window.CCO_PAGES.filter(t=>matches(normal(t.slice(1).join(' ')))).sort((a,b)=>Number(normal(b[1]).includes(needle))-Number(normal(a[1]).includes(needle)));
 const terms=window.CCO_searchTerms(window.CCO_TERMS||[],q.value);
 if(terms.length){heading('Terms');for(const t of terms.slice(0,5))item('classes-and-relations/#'+t.id,t.name,t.module+(t.deprecated?' · Deprecated':''));if(terms.length>5)item('classes-and-relations/?module=all&old=yes&q='+encodeURIComponent(q.value),'See all matching terms','Term browser')}
 if(pages.length){heading('Pages and resources');for(let p of pages.slice(0,15))item(...p)}
 if(!results.children.length)heading(window.CCO_TERMS?'No results. Try a shorter search.':loading==='error'?'Term index unavailable. Try the term browser.':'Searching terms…')
}
function openSearch(){
 closeMenus();if(!dlg.open)dlg.showModal();q.value='';q.focus();show();
 if(!window.CCO_TERMS&&!loading){
  const script=document.createElement('script');loading='busy';
  script.src=document.body.dataset.termsUrl;script.onload=show;script.onerror=()=>{loading='error';show()};document.head.append(script)
 }
}
all('[data-find]').forEach(b=>b.onclick=openSearch);
one('#end-search').onclick=()=>dlg.close();
dlg.onclick=e=>{const r=dlg.getBoundingClientRect();if(e.target===dlg&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dlg.close()};
q.oninput=show;
dlg.onkeydown=e=>{
 const hits=all('#sitehits a'),i=hits.indexOf(document.activeElement);
 if(e.key==='Enter'&&e.target===q&&hits.length){e.preventDefault();hits[0].click()}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const j=i+(e.key==='ArrowDown'?1:-1);(hits[j]||q).focus()}
};
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||document.querySelector('#modal[open]'))return;
 if(e.key==='Escape'&&!dlg.open){
  const expanded=panels.find(b=>!b.nextElementSibling.hidden);
  const mobile=nav.classList.contains('active');
  closeMenus();
  if(mobile)hamburger.focus();else if(expanded)expanded.focus()
 }
 if((e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key==='k'))&&!e.target.matches('textarea,input,select,[contenteditable]')){e.preventDefault();openSearch()}
});
const stamp=one('time[data-checked]');
if(stamp&&Date.now()-Date.parse(stamp.dateTime)>3*60*60*1000){
 stamp.parentNode.append(' · Check GitHub for newer updates.');
}
for(const catalog of all('[data-filterlist]')){
 const items=[...catalog.querySelectorAll('[data-entry]')],input=catalog.querySelector('input[type=search]'),pickers=[...catalog.querySelectorAll('select')],clear=catalog.querySelector('[data-reset]'),status=catalog.querySelector('[data-count]'),empty=catalog.querySelector('[data-empty]');
 const historical=[...catalog.querySelectorAll('[data-history] [data-entry]')];
 function filter(){
  const text=normal(input.value).split(/\s+/);let n=0;
  for(const row of items){
    const hay=normal(row.textContent+' '+row.dataset.entry);
    row.hidden=!(text.every(v=>hay.includes(v))&&pickers.every(el=>!el.value||row.dataset[el.name]===el.value));if(!row.hidden)n++
  }
  const selected=catalog.querySelector('select[name=status]')?.value;
  const searching=input.value.trim()||pickers.some(p=>p.name!=='status'&&p.value);
  let showEmptyGroup=false;
  for(const section of catalog.querySelectorAll('[data-project-group]')){
   const group=section.dataset.projectGroup;
   const rows=[...section.querySelectorAll('[data-entry]')].filter(row=>row.dataset.status===group);
   const visible=rows.filter(row=>!row.hidden).length;
   const history=section.querySelector('[data-history]');
   const showHistory=history?.querySelector('[data-entry]:not([hidden])');
   if(history)history.hidden=!showHistory;
   const showTable=visible>0||(!rows.length&&!searching&&(!selected||selected===group));
   section.querySelector('table').hidden=!showTable;
   section.hidden=!showTable&&!showHistory;
   if(showTable&&!visible)showEmptyGroup=true;
   const link=catalog.querySelector('[data-group-link="'+section.id+'"]');
   const unavailable=history&&!section.querySelector('[data-checked]');
   for(const badge of [link.querySelector('span'),section.querySelector('.table-count')]){
    badge.textContent=unavailable?'—':visible;
   }
   if(section.hidden){link.setAttribute('aria-disabled','true');link.removeAttribute('href')}
   else{link.removeAttribute('aria-disabled');link.setAttribute('href','#'+section.id)}
  }
  const past=historical.filter(item=>!item.hidden).length;
  status.textContent=(n-past)+' of '+(items.length-historical.length)+' '+catalog.dataset.filterlist;
  if(past)status.textContent+=' + '+past+' past candidate'+(past===1?'':'s');
  empty.hidden=!!n||showEmptyGroup;
 }
 clear.onclick=()=>{input.value='';for(let p of pickers)p.value='';filter();input.focus()};
 for(const p of pickers)p.onchange=filter;
 input.oninput=filter;filter();
 function goAnchor(){
  const id=location.hash.slice(1);if(!id)return;
  const el=document.getElementById(id)?.closest('[data-entry],[data-project-group]');
  if(!el||!catalog.contains(el))return;
  if(el.hidden){input.value='';pickers.forEach(p=>p.value='');filter()}
  const evidence=el.matches('[data-entry]')&&el.querySelector('details.proof');if(evidence)evidence.open=true;
  el.scrollIntoView({block:'start'});
 }
 goAnchor();window.addEventListener('hashchange',goAnchor);
}
})();
