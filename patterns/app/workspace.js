const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const iconPaths={
 library:'M4 4v16M9 4v16M13 5l4-1 4 15-4 1z', settings:'M3 6h6m4 0h8M3 18h11m4 0h3M3 12h12m4 0h2 M11 4a2 2 0 1 0 .01 0M17 10a2 2 0 1 0 .01 0M16 16a2 2 0 1 0 .01 0',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5', link:'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l2-2',
 undo:'M9 5 4 10l5 5M4 10h11a5 5 0 0 1 0 10h-3',redo:'M15 5l5 5-5 5M20 10H9a5 5 0 0 0 0 10h3',search:'M16.5 16.5 21 21 M10.5 3a7.5 7.5 0 1 0 .01 0',
 graph:'M12 2a3 3 0 1 0 .01 0M5 16a3 3 0 1 0 .01 0M19 16a3 3 0 1 0 .01 0M6 16l5-8m2 0 5 8M8 19h8',
 list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',fit:'M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4M7 9h10v6H7z',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',help:'M9 8a3 3 0 1 1 4 2.83c-.6.3-1 .8-1 2.17m0 3.6v.1M12 2a10 10 0 1 0 .01 0',
 arrow:'M4 12h16m-6-6 6 6-6 6',down:'m6 9 6 6 6-6',layout:'M3 4h18v16H3zM10 4v16m0-10h11', check:'m4 12 5 5L20 6',
 layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5', info:'M12 11v5m0-9v.1M12 2a10 10 0 1 0 .01 0',
 restart:'M4 11a8 8 0 1 1 2 7M4 5v6h6', copy:'M9 9h11v12H9zM5 16H3V3h11v2',
 star:'M12 2v20M2 12h20M5 5l14 14M5 19 19 5'
};
const icon=k=>`<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class="icon" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${iconPaths[k]}"/></svg>`;
document.querySelectorAll('i[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const E=createComposer(JSON.parse($('catalog').textContent));
const {examples,templates,actions,steps,source,units,closure,flat,uniq,salt,own}=E, count=o=>Object.keys(o).length;
const ids=Object.keys(examples).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})), templateIds=Object.keys(templates).sort();
const byAct=a=>document.querySelector(`[data-act="${a}"]`);
const button=(a,text,cls='',id='',ico='',title='')=>`<button type="button" class="${cls}" data-act="${a}" data-id="${esc(id)}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${ico?icon(ico):''}${esc(text)}</button>`;
const code=k=>`<span class="code">${esc(k)}</span>`;
const actionTitle=id=>id==='salt'?'Salt crystal':actions[id]?.title||templates[steps[id].code].name;
const closeButton=()=>button('close','','','','close','Close');
/* Website shell. Keep display preferences and automatic inclusions separate
   from the recipe engine, so earlier composition links remain readable. */
const modal=$('modal'), viewport=$('viewport'), plane=$('plane'), panel=$('panel');
const toast=t=>{clearTimeout(timeout);$('toast').textContent=t;$('toast').hidden=false;timeout=setTimeout(()=>$('toast').hidden=true,3000)};
const initial=document.documentElement.dataset.start||'';
let state,selected=null,edgeFocus=null,highlight=null,g,rendered,undo=[],redo=[],scale=1,tx=0,ty=0,timeout,lib;
let moreNext=false,sidePage=0,homePage=0;
const starters={
 measurement:['M1','Describe a measurement result, its value, unit and reference.'],
 space:['S1','Connect places, spatial regions, coordinates and reference systems.'],
 time:['S5','Place events in time and show how they relate to one another.'],
 grounding:['salt','Start with a salt crystal. Connect solubility to lattice structure and dissolving in water.'],
 gdc:['G1','Relate roles to information content and follow a conclusion into a second argument.'],
 information:['P2','Distinguish information from the different carriers that bear it.'],
 roles:['P7','Show who participates in a process and which roles they realize.'],
 design:['P11','Connect a plan or a specification to what it prescribes.'],
 modal:['U1','Distinguish what a description calls for from what exists.'],
 operations:['A102','Combine processes, participants and records in worked examples.']
};
const families=Object.keys(starters);
// The first GDC page holds four ordinary catalog entries. All four use
// the same controls and dependency checks as the rest of the library.
const gdcFirst=['G1','P1','G2','G20'];
const browseIds=families.flatMap(key=>{
  const rank=id=>key==='gdc'&&gdcFirst.includes(id)?gdcFirst.indexOf(id)-gdcFirst.length:Number(id.startsWith('A'));
  return ids.filter(id=>examples[id].family===key).sort((a,b)=>rank(a)-rank(b))
});
const explicit=s=>s.items.filter(id=>!s.auto.includes(id));
// An overview is a projection of one complete selection. Guided or combined
// compositions always expose every selected step, including custom bindings.
function overviewFor(s){
  if(s.walk)return null;
  const chosen=explicit(s),id=chosen[0],view=examples[id]?.overview;
  if(!view||chosen.length!==1)return null;
  const included=closure(id);
  return included.length===s.items.length&&included.every(k=>s.items.includes(k))?view:null
}
function diagramView(full,s){
  const view=overviewFor(s);
  if(!view||s.fullExample)return full;
  // Restrict relations to the curated steps, then follow type assertions and
  // labels for those endpoints, including declarations inherited from earlier steps.
  const keys=new Set(view.steps);
  const chosen=e=>!e.isType&&!e.annotation&&[...e.by].some(k=>keys.has(k));
  const anchors=new Set(full.edges.filter(chosen).flatMap(e=>[e.from,e.to]));
  const edges=full.edges.filter(e=>e.isType||e.annotation?anchors.has(e.from):chosen(e));
  const visible=new Set(edges.flatMap(e=>[e.from,e.to]));
  const nodes=full.nodes.filter(n=>visible.has(n.id));
  const types=new Map([...full.types].filter(([k])=>anchors.has(k)));
  const facts=new Map([...full.facts].filter(([,v])=>v.keys.some(k=>keys.has(k))));
  return {...full,nodes,edges,types,facts,byId:new Map(nodes.map(n=>[n.id,n]))}
}
function start(id,walk=false,previous={}){
  const s=E.create(id,walk,previous);
  return {...s,types:id==='salt'?false:previous.types??true,flow:'auto',auto:examples[id]&&!walk?s.items.slice(0,-1):[]}
}
function decodeLink(fragment){
  if(!fragment||fragment==='#main')return start('M1');
  const s=E.read(fragment);
  if(!fragment.startsWith('#cco1=')){
    const chosen=fragment.slice(1).split('+');
    return {...s,flow:'auto',types:s.home!=='salt',auto:s.home==='salt'?[]:s.items.filter(k=>!chosen.includes(k))}
  }
  const [,,,,,,flow='auto',auto=[],view]=JSON.parse(decodeURIComponent(fragment.slice(6)));
  if(![undefined,'overview','full'].includes(view)||!['auto','LR','TB'].includes(flow)||!Array.isArray(auto)||auto.length>s.items.length||
    !auto.every(k=>typeof k==="string"&&(own(examples,k)||own(salt.actions,k))&&s.items.includes(k)))throw Error('Invalid view');
  // Older saved views include the whole drawing and may have positioned nodes.
  return {...s,flow,auto,...(overviewFor({...s,auto})?{fullExample:view!=='overview'}:{})}
}
function encodeLink(s){
  const chosen=explicit(s),view=overviewFor(s);
  if(!(view&&s.fullExample)&&s.types&&s.profile==='11'&&!s.walk&&s.flow==='auto'&&!count(s.positions)&&chosen.length&&chosen.every(k=>own(examples,k))){
    const hash='#'+chosen.join('+');
    try{
      const other=decodeLink(hash);
      if(s.home===other.home&&s.items.join('|')===other.items.join('|'))return hash
    }catch{/* Fall back to a complete composition. */}
  }
  const current=E.save(s);
  if(!s.auto.length&&s.flow==='auto'&&!view)return current;
  const spec=JSON.parse(decodeURIComponent(current.slice(6)));
  return '#cco1='+encodeURIComponent(JSON.stringify([...spec,s.flow,s.auto,...(view?[s.fullExample?'full':'overview']:[])]))
}
// The website preview embeds pages in an iframe. Downloaded copies use
// their own address and have no dependency on the surrounding preview.
const editorRoute=()=>window.localRoute||location;
function linkAddress(){
  const url=window.localRoute?window.parent.location.href:location.href;
  return url.split('#')[0]+encodeLink(state)
}
function sync(){
  try{
    if(window.localRoute)window.setRoute(null,'',encodeLink(state));
    else history.replaceState(null,'',linkAddress())
  }catch{}
}
function configureFamily(){
  $('search').value='';
  const id=state.home;
  const family=examples[id]?.family||(id==='salt'?'grounding':'');
  $('family').value=family;
  sidePage=Math.max(0,Math.floor(browseIds.filter(k=>examples[k].family===family).indexOf(id)/4));
  $('data').open=false;moreNext=false
}
function change(s,options={}){
  if(options.undo!==false){undo.push(state);if(undo.length>160)undo.shift();redo=[]}
  const reset=options.home||s.home!==state.home;
  state=s;selected=highlight=edgeFocus=null;
  $('home').hidden=true;$('workspace').hidden=false;
  if(reset)configureFamily();
  if(modal.open)modal.close();
  sync();paint();
  if(options.home){
    window.scrollTo(0,0);
    if(innerWidth<=730&&g.nodes.length)$('board').scrollIntoView({block:'start'})
  }
}
function historyStep(back){
  const a=back?undo:redo,b=back?redo:undo;
  if(a.length){b.push(state);change(a.pop(),{undo:false})}
}
window.addEventListener('hashchange',()=>{
  if(editorRoute().hash==='#main'){sync();return}
  try{change(decodeLink(editorRoute().hash),{home:true})}
  catch{toast('Unknown or incompatible composition. Your work is unchanged.');sync()}
});
function loadPattern(id,walk=false){
  const s=start(id,walk,{profile:state.profile,types:id==='blank'?false:true});
  // Honor “Open complete” during a guided build.
  if(state.walk&&state.home===id&&overviewFor(s))s.fullExample=true;
  change(s,{home:true})
}
function addStep(id){
  if(!E.available(state,id)){toast('Choose an available step.');return}
  change(E.add(state,id))
}
function saltStart(id){
  let s=start('salt',true,state);
  for(const k of closure(id))s=E.add(s,k);
  change({...s,auto:s.items.slice(0,-1)},{home:true})
}
function choose(id){
  if(state.auto.includes(id)){change({...state,auto:state.auto.filter(k=>k!==id)});return}
  if(state.items.includes(id)){removeStep(id);return}
  if(own(salt.actions,id)){
    if(state.home!=='salt'){
      if(!state.items.length){saltStart(id);return}
      drawMatches();
      show('Open the salt walkthrough?', '<p>This step belongs to the salt walkthrough. You can undo the switch to restore your current graph.</p>',
        button('close','Cancel')+button('saltStart','Open step','primary',id));return
    }
  }else if(!state.items.length&&state.home!=='salt'&&!state.walk){
    const s=start(id,false,state);
    change({...s,flow:state.flow});return
  }
  // A checkbox in a guided build completes that part of the same recipe.
  if(state.walk&&own(examples,state.home)&&closure(state.home).includes(id)){
    let s=state;
    for(const k of E.plan(id))if(!E.present(s.items,k))s=E.add(s,k);
    change(s);return
  }
  if(state.walk&&!state.items.length&&state.home!=='salt'){loadPattern(id);return}
  // Add prerequisites and the chosen pattern in one history entry.
  let s={...state,auto:state.auto.slice()};
  for(const k of closure(id)){
    if(E.present(s.items,k))continue;
    if(!E.available(s,k)){
      drawMatches();
      show('Start a separate graph?',`<p><b>${esc(actionTitle(id))}</b> needs a different starting point. Open it on its own, or use the suggested steps to extend the current graph. Undo will restore this graph.</p>`,
        button('close','Cancel')+button('open','Open pattern','primary',id));return
    }
    s=E.add(s,k);
    if(k!==id&&s.items.includes(k))s.auto.push(k)
  }
  change(s)
}
function removeStep(id,confirmed=false){
  let after=E.remove(state,id);
  const lost=explicit(state).filter(k=>k!==id&&!after.items.includes(k));
  if(lost.length&&!confirmed){
    drawMatches();
    show('Remove dependent steps?',`<p>Removing <b>${esc(actionTitle(id))}</b> also removes the steps that require it.</p><ul>${lost.map(k=>`<li>${esc(actionTitle(k))}</li>`).join('')}</ul><p>You can undo this change.</p>`,
      button('close','Cancel')+button('confirmremove',`Remove ${lost.length+1} steps`,'primary',id));return
  }
  // Retire an automatic inclusion only if every surviving explicit use,
  // including typed extensions, would still have its support.
  for(const k of [...after.auto].reverse()){
    if(!after.items.includes(k))continue;
    const trial=E.remove(after,k);
    if(explicit(after).every(q=>trial.items.includes(q)))after=trial
  }
  const auto=after.auto.filter(k=>after.items.includes(k));
  let home=state.home;
  if(!state.walk&&home!=='salt'&&!explicit(after).includes(home)&&after.items.length){
    home=explicit(after).find(k=>own(examples,k))||'blank'
  }
  change({...after,home,auto,walk:state.walk})
}
function pageControls(target,n,per,current,go,short=false){
  const root=$(target);root.hidden=n<=per;root.replaceChildren();
  if(root.hidden)return;
  const count=Math.ceil(n/per);
  root.innerHTML=`<div class="pager"><button aria-label="Previous page">${short?'‹':'Previous'}</button><small>${current+1} / ${count}</small><button aria-label="Next page">${short?'›':'Next'}</button></div>`;
  const [prev,next]=root.querySelectorAll('button');
  prev.disabled=!current;next.disabled=current>=count-1;
  prev.onclick=()=>go(current-1);next.onclick=()=>go(current+1)
}
function searchIds(needle,family=''){
  const query=needle.trim().toLowerCase();
  if(!query)return family==='salt'?Object.keys(salt.actions):browseIds.filter(k=>!family||examples[k].family===family);
  if(own(examples,query.toUpperCase()))return [query.toUpperCase()];
  if(own(salt.actions,query.toUpperCase()))return [query.toUpperCase()];
  const words=query.split(/\s+/);
  const library=browseIds.filter(k=>{const text=tokens(k);return words.every(w=>text.includes(w))});
  const walkthrough=Object.keys(salt.actions).filter(k=>{
    const a=salt.actions[k];
    const text=[k,'salt crystal',a.title,a.short,a.note,...a.local.map(subjects)].join(' ').toLowerCase();
    return words.every(w=>text.includes(w))
  }).sort((a,b)=>Number(actions[b].title.toLowerCase().includes(query))-Number(actions[a].title.toLowerCase().includes(query)));
  return family==='salt'||query==='salt crystal'?[...walkthrough,...library]:[...library,...walkthrough]
}
function menu(){
  $('familyGrid').innerHTML=families.map(f=>{
    const [id,desc]=starters[f];
    return `<button class="family" data-act="open" data-id="${id}"><span class="glyph">${icon('layers')}</span><span class="familybody"><span class="ft">${esc(E.c.families[f])}</span><span class="desc">${esc(desc)}</span><span class="start">Start with ${esc(actionTitle(id))}</span></span><span class="arrow" aria-hidden="true">${icon('arrow')}</span></button>`
  }).join('');
  $('family').innerHTML='<option value="">All types</option>'+families.map(f=>`<option value="${f}">${esc(E.c.families[f])}</option>`).join('')
}
function goHome(){
  $('workspace').hidden=true;$('home').hidden=false;
  $('homeSearch').value='';homePage=0;findStart();window.scrollTo(0,0)
}
function findStart(){
  const query=$('homeSearch').value.trim();
  $('familyGrid').hidden=!!query;$('results').hidden=!query;
  if(!query)return;
  const found=searchIds(query);
  $('matchCount').textContent=found.length===1?'1 match':found.length+' matches';
  $('hits').innerHTML=found.slice(homePage*12,homePage*12+12).map(k=>`<button data-act="${own(salt.actions,k)?'saltStart':'open'}" data-id="${k}" class="item"><span class="id">${k}</span><span><b>${esc(actionTitle(k))}</b><small>${esc(E.c.families[actions[k].family]||"Realizables and their grounds · Salt crystal")}</small></span></button>`).join('')||'<p class="small padded">Try a shorter term or clear the search to browse by type.</p>';
  pageControls('homePage',found.length,12,homePage,n=>{homePage=n;findStart();$('results').scrollIntoView({block:'start'})})
}
function drawMatches(){
  const needle=$('search').value.trim(),family=$('family').value;
  const walking=state.home==='salt'&&family==='grounding';
  const results=searchIds(needle,walking?'salt':family),n=results.length;
  const extra=$('familyExtras');
  extra.innerHTML=family==='grounding'?walking?button('open','Browse grounding patterns','quiet','R1'):button('open','Salt crystal · walkthrough','quiet','salt'):
    /^salt( crystal)?$/i.test(needle)?button('open','Salt crystal · Realizables and their grounds','quiet','salt'):'';
  extra.hidden=!extra.innerHTML;
  const completed=new Set(flat(state.items));
  const label=needle?' match':walking?' step':' pattern';
  $('scope').textContent=n+label+(n===1?'':needle?'es':'s');
  const slice=results.slice(sidePage*4,sidePage*4+4);
  $('matches').innerHTML=slice.map(k=>{
    const a=actions[k],included=units(k).every(s=>completed.has(s)),automatic=state.auto.includes(k);
    const partial=included&&!state.items.includes(k),sub=automatic?'Included automatically':partial?'Built in steps':a.requires.length?'Includes '+a.requires.join(' + '):E.c.families[a.family]||'Salt crystal';
    return `<label class="item ${included?'on':''}"><input type="checkbox" data-pattern="${k}" ${included&&!automatic?'checked':''} ${partial?'disabled':''}><span><b>${esc(a.title)}</b><small>${esc(sub)}</small></span><span class="id">${k}</span></label>`
  }).join('')||'<p class="small padded">No matches. Try another term.</p>';
  for(const check of $('matches').querySelectorAll('input')){
    check.indeterminate=state.auto.includes(check.dataset.pattern);
    check.onchange=()=>{
      const id=check.dataset.pattern;
      choose(id);
      if(!modal.open)$('matches').querySelector('[data-pattern="'+id+'"]')?.focus({preventScroll:true})
    }
  }
  pageControls('page',n,4,sidePage,i=>{sidePage=i;drawMatches();$('matches').scrollTop=0},true)
}
$('homeSearch').oninput=()=>{homePage=0;findStart()};
$('search').oninput=()=>{sidePage=0;drawMatches()};
$('family').onchange=()=>{
  sidePage=0;$('search').value='';
  drawMatches()
};
$('flow').onchange=()=>change({...state,flow:$('flow').value,positions:{}});
function drawPanel(){
  drawMatches();
  const list=explicit(state),n=list.length,walk=state.walk&&own(examples,state.home),isSalt=state.home==='salt';
  $('clear').disabled=!state.items.length&&!isSalt&&!walk;
  $('graphname').textContent=isSalt?'Salt crystal':walk?actionTitle(state.home):n>1?'Combined pattern':n?actionTitle(list[0]):'Design pattern';
  $('chosen').innerHTML=list.map(k=>`<div class="chip"><button data-act="step" data-id="${esc(k)}" title="View details">${esc(actionTitle(k))}</button><button class="drop" data-act="remove" data-id="${esc(k)}" aria-label="Remove ${esc(actionTitle(k))}"><strong>×</strong></button></div>`).join('');
  $('dependencies').textContent=state.auto.length?'Also included · '+state.auto.join(', ')+'. Select an included pattern to keep it independently.':n?'Switch types or search to add another pattern.':isSalt?'Start with one salt crystal.':walk?'Add a suggested step to begin.':'Choose a pattern from the list.';
  const next=E.next(state,selected),hasRelated=k=>units(k).some(j=>steps[j].values.includes(E.sourceTerm(selected)));
  const focus=selected&&next.some(hasRelated),showNext=focus?next.filter(hasRelated):next;
  const matching=focus?`<p class="small">Connected to <b>${esc(labelOf(selected))}</b> ${button('unselect','Clear','quiet')}</p>`:'';
  const personal=n&&!showNext.length?personalNext():'';
  const links=isSalt?button('reset','Start over','quiet'):own(examples,state.home)&&(n===1||walk)?
    button(walk?'open':'walk',walk?'Open complete':'Build in steps','quiet',state.home):'';
  let progress='';
  if(walk){
    const plan=E.plan(state.home),built=plan.filter(k=>flat(state.items).includes(k)).length;
    progress=`<div class="progress"><progress value="${built}" max="${plan.length}"></progress>${built} of ${plan.length}</div>`
  }
  $('suggestions').innerHTML=`<div class="row spread"><h3>Suggested next</h3>${links}</div>${progress}${matching}${showNext.length?showNext.slice(0,moreNext?undefined:3).map(suggestion).join(''):personal||'<p class="small">Choose a pattern or browse subpatterns to begin.</p>'}${showNext.length>3?button('morenext',moreNext?'Show fewer':'View all ('+showNext.length+')','quiet'):''}`
}
