function subjects(key){
  const s=steps[key],v=s.values,p=s.properties;
  if(!p.length)return v.map(g.name).join(' · ');
  if(/^U[1-8]$/.test(s.origin)){
    const nested=s.origin==='U7'||state.items.some(k=>source(k)==='U7');
    const name=k=>E.classCaption(k)&&(nested||!['ur:Targeting','ur:Response'].includes(k))?
      'Anonymous class ('+E.classCaption(k)+')':g.name(k);
    if(p.length===1)return [name(v[0]),g.name(p[0])+(s.code==='LG03'?' only':''),name(v[1])].join(' → ')
  }
  return [g.name(v[0]),g.name(p[0]),g.name(v[1])].join(' → ')+(p.length>1?' · '+g.name(p[1])+' → '+g.name(v[2]):'')
}
function subjectMarkup(k){
  const s=steps[k];
  const ids=uniq([...s.properties,...s.values].filter(t=>g.tone(t)==='bfo'));
  const parts=subjects(k).split(' → ');
  return parts.map(t=>ids.some(i=>g.name(i)===t)?`<span data-tone="bfo">${esc(t)}</span>`:esc(t)).join(' → ')
}
function personalNext(){
  const codes=uniq(E.candidates(state,selected).map(p=>p.code));
  const ordered=['BE01','BE02','BE05','PR01','PR03','ME01','ME04','IN01'].filter(k=>codes.includes(k));
  return uniq([...ordered,...codes]).slice(0,3).map(k=>`<button class="suggestion" data-act="bind" data-id="${k}"><span><strong>${esc(templates[k].name)}</strong><small>Choose entities · ${k}</small></span><span class="plus">${icon('plus')}</span></button>`).join('')
}
function suggestion(id){
  const action=actions[id], s=steps[id];
  const subtitle=action?.short||(action?`${id} · ${E.c.families[action.family]}`:subjects(id));
  return `<button class="suggestion" data-act="add" data-id="${id}" title="${esc(action?.note||templates[s.code].form)}"><span><strong>${esc(actionTitle(id))}</strong><small>${action?esc(subtitle):subjectMarkup(id)}</small></span><span class="plus">${icon('plus')}</span></button>`
}
function show(title,content,foot=''){
  modal.className='';modal.innerHTML=`<div class="between dialogtop"><h2 id="dialogtitle">${esc(title)}</h2>${closeButton()}</div>${content}${foot?`<div class="dialogfoot">${foot}</div>`:''}`;
  if(!modal.open)modal.showModal();modal.scrollTop=0
}
function detailText(id){
  const a=actions[id],guide=E.x.guides[id],notes=uniq(closure(id).flatMap(k=>(E.terms.notes[k]||[]).map(r=>r.note))),proposal=uniq(closure(id).flatMap(k=>actions[k].proposal||[]));
  return `<p>${esc(a.note)}</p>${guide?`<div class="note">${esc(guide)}</div>`:''}
    ${closure(id).includes('M1')?'<div class="note">Here the target is lattice structure. The salt walkthrough distinguishes the distance between (200) planes as the measured quality.</div>':''}
    ${notes.map(n=>`<div class="note">${esc(n)}</div>`).join('')}
    ${proposal.length?`<div class="tags">${proposal.map(q=>`<span class="tag amber">${esc(q.replace(/ #\d+/g,''))}</span>`).join('')}</div>`:''}
    ${a.requires.length?`<p class="sub">Requires ${a.requires.map(q=>esc(actions[q].title)).join(' and ')}.</p>`:''}`
}
function stepDetail(id){
  const a=actions[id],s=steps[id];
  const brief=!state.fullExample&&explicit(state).includes(id)&&overviewFor(state);
  const keys=brief?brief.steps:units(id);
  highlight=id;selected=null;drawGraph();drawPanel();
  const contents=keys.map(k=>{
    const n=steps[k],t=templates[n.code],v=n.values;
    return `<div class="detail"><div class="row">${code(n.code)} <b>${esc(t.name)}</b></div><p>${esc(t.form)}</p><p class="sub">${subjectMarkup(k)}</p></div>`
  }).join('');
  const intro=brief?`<p>${esc(brief.text)}</p><p class="sub">Overview · ${keys.length} of ${a.expanded.length} steps</p>`:
    a?detailText(id):`<p>${esc(actions[s.origin].note)}</p>`;
  show(actionTitle(id),intro+`<hr>${contents}`,(brief?button('example','Show full example','border'):'')+button('close','Done','primary'));
}
function settings(){
  const controls=Object.entries(E.profiles).map(([k,p],i)=>`<section class="profile"><label for="profile${i}">${p.name}</label><select id="profile${i}"><option value="1" ${state.profile[i]==='1'?'selected':''}>3.0 draft</option><option value="0" ${state.profile[i]==='0'?'selected':''}>Example vocabulary</option></select><details><summary>Compare terms</summary><table><tr><th>Example</th><th>3.0 draft</th></tr>${Object.entries(p.terms).map(([id,[iri,label]])=>`<tr><td>${esc(E.labels[id]||id)}</td><td>${esc(label)}<br><span class="identifier">${esc(iri)}</span></td></tr>`).join('')}</table></details></section>`).join('');
  show('Terminology',`<p>Choose the vocabulary for each area. These changes apply to the diagram, statements, shared composition, SVG and TTL.</p>${controls}<div class="note">CCO 3.0 terminology is under review. Example vocabulary keeps the earlier local names and identifiers.</div>`,button('close','Cancel','border')+button('apply','Apply changes','primary'))
}
function library(tab='patterns',query='',category=''){
  lib={tab,query,category};
  const options=tab==='patterns'?Object.entries(E.c.families):[...new Set(templateIds.map(k=>templates[k].group))].map(t=>[t,t]);
  const nav=[['patterns','Patterns',ids.length],['blocks','Subpatterns',templateIds.length],['compatible','Compatible',E.next(state).length]];
  modal.className='library';
  modal.innerHTML=`<div class="libbody"><div class="libtop"><div class="between dialogtop"><h2 id="dialogtitle">Pattern library</h2><div class="tools">${button('new','New composition','textbtn','','plus')}${closeButton()}</div></div>
    <div class="search">${icon('search')}<input type="search" id="libSearch" placeholder="Name, term or identifier" aria-label="Search the library" value="${esc(query)}">
    ${tab==='compatible'?'':`<select id="libFamily" aria-label="Filter by type"><option value="">All types</option>${options.map(([k,v])=>`<option value="${esc(k)}" ${category===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`}</div>
    <nav class="libnav">${nav.map(([k,title,n])=>`<button data-act="tab" data-id="${k}" aria-pressed="${k===tab}">${title}<span class="num">${n}</span></button>`).join('')}</nav></div><div id="libResults"></div></div>`;
  if(!modal.open)modal.showModal();
  $('libSearch').oninput=e=>{lib.query=e.target.value;results()};
  if($('libFamily'))$('libFamily').onchange=e=>{lib.category=e.target.value;results()};
  results();if(innerWidth>800)$('libSearch').focus();
}
function tokens(id){
  const a=examples[id],k=E.plan(id),terms=uniq(k.flatMap(j=>{const s=steps[j];return [s.code,templates[s.code].name,...s.values,...s.properties,...s.types.flat()]}));
  return [id,a.title,a.note,E.c.families[a.family],...(a.tags||[]),E.x.guides[id],E.x.questions[id],a.family==='modal'?'descriptions specifications':'',...terms.flatMap(t=>[t,g.name(t),g.project(t),E.labels[t]])].join(' ').toLowerCase()
}
function results(){
  const q=lib.query.trim().toLowerCase(), matches=s=>q.split(/\s+/).every(x=>s.toLowerCase().includes(x));
  const category=lib.category,root=$('libResults');
  let body='';
  const group=(title,arr,cb)=>arr.length?`<div class="category">${esc(title)} <span class="num">${arr.length}</span></div>${arr.map(cb).join('')}`:'';
  const entry=(type,id,name,count)=>`<details class="entry" data-kind="${type}" data-key="${id}" name="library"><summary>${code(id)}<span>${esc(name)}</span><small>${esc(count)}</small>${icon('down')}</summary><div class="detail"></div></details>`;
  if(lib.tab==='patterns'){
    const saltMatch=(!category||category==='grounding')&&matches('Salt crystal realizables and their grounds sodium chloride solubility dissolving lattice structure measurement reporting interplanar Å 2.80 0.280 nm qualitative ground');
    const active=browseIds.filter(id=>(!category||examples[id].family===category)&&(!q||matches(tokens(id))));
    if(active.includes(q.toUpperCase()))active.splice(0,active.length,q.toUpperCase());
    for(const [k,v] of Object.entries(E.c.families)){
      const list=active.filter(id=>examples[id].family===k);
      if(k==='grounding'&&saltMatch)list.unshift('salt');
      body+=group(v,list,id=>id==='salt'?`<div class="between note"><div><b>Salt crystal</b><p class="sub">Walkthrough · Solubility, grounding and measurement</p></div>${button('open','Open','border','salt','arrow')}</div>`:entry('pattern',id,examples[id].title,examples[id].expanded.length+' steps'))
    }
  } else if(lib.tab==='blocks'){
    const active=templateIds.filter(k=>{
      const t=templates[k];return (!category||t.group===category)&&matches([k,t.group,t.name,t.form,...t.properties.flatMap(p=>[p,g.name(p),g.project(p)]),...Object.keys(t.usage)].join(' '))
    });
    for(const v of new Set(templateIds.map(k=>templates[k].group))){
      body+=group(v,active.filter(k=>templates[k].group===v),k=>entry('template',k,templates[k].name,count(templates[k].usage)+' patterns'))
    }
  } else {
    const next=E.next(state,selected).filter(id=>matches([actionTitle(id),id,actions[id]?.note,steps[id]?subjects(id):''].join(' ')));
    body=group('Available now',next,suggestion)+(q?'':adaptButtons());
  }
  root.innerHTML=body||`<div class="note">${q?'No matches. Try a shorter term or another type.':'No matching additions. Open a pattern or select a different type.'}</div>`;root.scrollTop=0;
  for(const el of root.querySelectorAll('details.entry')){
    el.ontoggle=()=>{
      if(!el.open)return;
      const k=el.dataset.key;
      el.lastElementChild.innerHTML=el.dataset.kind==='pattern'?patternCard(k):templateCard(k);
      requestAnimationFrame(()=>{if(el.getBoundingClientRect().bottom>root.getBoundingClientRect().bottom)root.scrollTop+=el.getBoundingClientRect().top-root.getBoundingClientRect().top-35})
    }
  }
}
function patternCard(k){
  const e=examples[k],canAdd=E.available(state,k),stepsUsed=uniq(e.expanded.map(s=>steps[s].code));
  return detailText(k)+`<div class="tags">${stepsUsed.map(t=>button('template',t,'tag blue',t,'',templates[t].name)).join('')}</div><div class="dialogfoot">
    ${canAdd?button('add','Add to composition','border',k,'plus'):''}${button('walk','Build in steps','border',k,'layers')}${button('open','Open pattern','primary',k,'arrow')}</div>`
}
function bindingOptions(code){
  const a=E.candidates(state,selected).filter(p=>p.code===code);
  return a.length?a:E.candidates(state).filter(p=>p.code===code)
}
function bindForm(code){
  const opts=bindingOptions(code),t=templates[code];
  if(!opts.length)return;
  const typeLabel=(opt,i)=>opt.slots[i]?opt.slots[i].map(g.name).join(' + '):g.name(steps[opt.key].values[i]);
  const patternLabel=opt=>{
    const s=steps[opt.key];
    let words=typeLabel(opt,0);
    for(let i=0;i<s.properties.length;i++)words+=' → '+g.name(s.properties[i])+' → '+typeLabel(opt,i+1);
    return words
  };
  show(t.name,`<p>${esc(t.form)}</p><label for="formChoice">Relationship and types</label><select id="formChoice" style="width:100%">${opts.map((o,i)=>`<option value="${i}">${esc(patternLabel(o))}</option>`).join('')}</select>
   <div id="fields"></div><div class="note">${g.nodes.length?'Reuse at least one existing entity. Only entities with the required asserted types appear here. ':''}Names appear as entered. For an unnamed example, use a numeral as in “salt crystal 1”. Confirm that the relationship holds in your example.</div><p role="alert" id="bindError"></p>`,button('blocks','Subpatterns','border')+button('bindapply','Add subpattern','primary',code,'plus'));
  const draw=()=>{
    const opt=opts[+$('formChoice').value],s=steps[opt.key];
    const startIndex=opt.matches.findIndex(a=>a.includes(selected)),preferred=['BE01','BE02','ME01','ME04'].includes(code)?1:0,chosen=startIndex>=0?startIndex:opt.matches[preferred]?.length?preferred:opt.matches.findIndex(a=>a.length);
    $('fields').innerHTML=opt.slots.map((cs,i)=>{
      const field=`<label for="slot${i}">${i?termHTML(s.properties[i-1]):'Subject'} · ${cs?cs.map(termHTML).join(' + '):termHTML(s.values[i])}</label>`;
      if(!cs)return `<div class="note">${esc(g.name(s.properties[i-1]))} → <b>${esc(g.name(s.values[i]))}</b></div>`;
      const use=i===chosen?(startIndex>=0?selected:opt.matches[i][0]):'';
      return field+`<select id="slot${i}" style="width:100%"><option value="">Create a new instance</option>${opt.matches[i].map(v=>`<option value="${esc(v)}" ${v===use?'selected':''}>Reuse · ${esc(g.name(v))}</option>`).join('')}</select>
        <input id="fresh${i}" aria-label="Name for new ${esc(typeLabel(opt,i))}" style="margin-top:6px;width:100%" maxlength="64" placeholder="Name the new instance" ${use?'hidden':''}>`
    }).join('');
    opt.slots.forEach((cs,i)=>{if(cs)$('slot'+i).onchange=e=>{$('fresh'+i).hidden=!!e.target.value}});
    $('bindError').textContent=''
  };
  $('formChoice').onchange=draw;draw()
}
function bindApply(code){
  const opt=bindingOptions(code)[+$('formChoice').value],args=opt.slots.map((cs,i)=>cs?$('slot'+i).value||'+'+$('fresh'+i).value:null);
  try{change(E.bind(state,opt.key,args))}catch(error){$('bindError').textContent=error.message}
}
function adaptButtons(){
  const choices=E.candidates(state,selected),codes=uniq(choices.map(p=>p.code));
  return codes.length?`<h3>Use your own entities</h3><p class="sub">Select a subpattern and choose which entities to reuse.</p>${codes.map(k=>button('bind',templates[k].name,'pick',k,'plus')).join('')}`:''
}
function templateCard(k){
  const t=templates[k],possible=E.next(state).filter(q=>units(q).some(s=>steps[s].code===k));
  const bindings=E.authored.filter(key=>steps[key].code===k&&E.available(state,key));
  const seen=new Set();
  const ready=uniq([...possible,...bindings]).filter(q=>{
    if(state.home==='salt'&&!own(salt.actions,q))return false;
    const sig=units(q).map(k=>E.emit(steps[k]).at(-1)).join('|');
    if(seen.has(sig))return false;seen.add(sig);return true
  });
  const list=Object.keys(t.usage).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  return `<p>${esc(t.form)}</p>${bindingOptions(k).length?button('bind','Choose entities','browse',k,'plus'):''}${ready.length?`<h3>Use with this composition</h3>${ready.map(suggestion).join('')}`:'<p class="sub">Open an example below to use this subpattern with its required entities.</p>'}
   <h3>Used in ${list.length} ${list.length===1?'pattern':'patterns'}</h3>${list.map(id=>button('recipe',id+' · '+examples[id].title,'pick',id,'arrow')).join('')}`
}
function findNode(){
  show('Find an entity',`<div class="search">${icon('search')}<input id="nodequery" type="search" placeholder="Search this diagram" aria-label="Search this diagram"></div><div id="found"></div>`);
  const filter=()=>{$('found').innerHTML=g.nodes.filter(n=>[n.id,n.label,g.project(n.id)].join(' ').toLowerCase().includes($('nodequery').value.toLowerCase())).map(n=>`<button class="pick" data-act="findnode" data-id="${esc(n.id)}"><span data-tone="${n.tone}">${esc(labelOf(n.id))}</span><small>${n.kind}</small></button>`).join('')||'<p>No matching entities.</p>'};
  $('nodequery').oninput=filter;filter();$('nodequery').focus()
}
function share(){
  const local=!!window.localRoute||!/^https?:$/.test(location.protocol), url=linkAddress();
  show('Share composition',`<p>${local?'This file runs locally. A local link works on this computer. To send the diagram to someone else, save a self-contained copy or send the composition code to open in another copy.':'The link restores the steps, vocabulary, type display and manual layout. Anyone with access to this page can use it.'}</p>
    <label for="shareLink">${local?'Local link':'Composition link'}</label><textarea id="shareLink" readonly>${esc(url)}</textarea>
    <div class="dialogfoot">${button('copy','Copy link','primary','','link')}${button('copycode','Copy code','border','','copy')}${button('snapshot','Save HTML copy','border','','download')}</div>
    <hr><label for="incoming">Open a shared link or code</label><input id="incoming" placeholder="Paste a link or composition code" style="width:100%"><p id="shareStatus" aria-live="polite" class="sub"></p>`,button('import','Open composition','border'))
}
async function copy(codeOnly){
  const text=codeOnly?encodeLink(state):linkAddress();
  try{await navigator.clipboard.writeText(text)}catch{
    const area=$('shareLink'); area.value=text;area.select();
    let ok=false;try{ok=document.execCommand('copy')}catch{}
    if(ok)area.value=linkAddress();
    if(!ok){$('shareStatus').textContent='The text is selected. Use your browser’s Copy command.';return}
  }
  $('shareStatus').textContent=codeOnly?'Composition code copied.':'Link copied.'
}
function download(text,type,name){
  const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000)
}
function snapshot(){
  const original=document.implementation.createHTMLDocument('CCO · Design patterns');
  original.documentElement.lang='en';
  original.documentElement.dataset.start=encodeLink(state);
  original.head.insertAdjacentHTML('afterbegin','<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">');
  const style=original.createElement('style');
  style.textContent=portableEditor.querySelector('#portableCSS').textContent;
  original.head.append(style);
  original.body.className='fieldwork';
  original.body.append(portableEditor.cloneNode(true));
  download('<!doctype html>\n'+original.documentElement.outerHTML,'text/html','CCO-'+state.home+'-composition.html');
}
function exportSVG(){
  const opts=graphOptions(true);
  const result=renderGraph(g.nodes,g.edges,opts),caption=$('graphname').textContent+(overviewFor(state)&&!state.fullExample?' · Overview':'');
  const text=result.svg.replace(/<title>[^<]*<\/title>/,()=>`<title>${esc(caption)} · CCO 3.0</title>`)
    .replace('</desc>',()=>` ${esc($('ruleNote').textContent)} ${esc(g.edges.map(e=>[labelOf(e.from),e.label,labelOf(e.to)].join(' ')).join('. '))}</desc>`);
  download(text,'image/svg+xml','CCO-'+state.home+'.svg');
}
function exportTurtle(){
  if(!g.nodes.length)return;
  const id=state.home==='salt'?'salt':explicit(state).length===1&&own(examples,explicit(state)[0])?explicit(state)[0]:'composition';
  download(E.turtle(state),'text/turtle;charset=utf-8','CCO-'+id+'.ttl')
}
function help(){
  show('Using the composer',`<p>Check a pattern to add it. A dash marks an included prerequisite. Check it to keep it independently when you remove the pattern that needed it.</p><p>Select a step under <b>Suggested next</b> to extend the example. Select a shape to inspect its connections. Choose <b>Extend this entity</b> to reuse it in another subpattern.</p>
  <ol><li><b>Choose Realizables and their grounds, then Salt crystal.</b> Add the interplanar distance, measure it and report the result twice. Compare the two reports with a repeat measurement.</li>
  <li><b>Build another example.</b> Use Pattern types to start a graph. In the pattern library, open a complete pattern or choose <b>Build in steps</b>. A subpattern is a reusable set of assertions with specific entities filled in.</li>
  <li><b>Edit.</b> Use × to remove a step. The composer warns you if later steps require it. Undo and redo also work across examples.</li>
  <li><b>Explore.</b> Drag the canvas or a node. Use the zoom buttons or click the canvas and scroll. Use the magnifier to find a node. Select an arrow label to inspect its direction. The type arrow connects an individual to a class. An anonymous class combines its outgoing conditions. A relation ending in “only” limits possible targets without requiring a target.</li></ol>
  <p><b>Save TTL</b> downloads the composition as RDF Turtle. It includes the steps you added, their prerequisites and all assigned types. A diagram overview or a hidden type does not remove assertions from this file. Use <b>Save SVG</b> for a picture of the current view.</p>
  <p>CCO 3.0 terms are provisional. Suggestions follow the available identifiers and prerequisites. They do not verify the truth of a composition.</p>`,button('close','Done','primary'))
}
function perform(a,k){
  switch(a){
    case 'bind':bindForm(k);break;
    case 'bindapply':bindApply(k);break;
    case 'showBoard':$('board').scrollIntoView({block:'start'});break;
    case 'showPanel':$('panel').scrollIntoView({block:'start'});break;
    case 'home':goHome();break;
    case 'saltStart':saltStart(k);break;
    case 'return':$('home').hidden=true;$('workspace').hidden=false;paint();window.scrollTo(0,0);break;
    case 'clear':{
      const f=$('family').value;
      change({...start('blank',false,state),flow:state.flow});
      $('family').value=f;sidePage=0;drawMatches();break
    }
    case 'morenext':moreNext=!moreNext;drawPanel();break;
    case 'example':
      if(overviewFor(state))change({...state,fullExample:!state.fullExample,positions:{}});
      break;
    case 'open':loadPattern(k);break;
    case 'walk':loadPattern(k,true);break;
    case 'new':loadPattern('blank');library('blocks');break;
    case 'library':library();break;
    case 'adapt':show('Extend '+labelOf(selected),adaptButtons());break;
    case 'blocks':library('blocks');break;
    case 'tab':library(k);break;
    case 'template':show(templates[k].name,templateCard(k),button('blocks','All subpatterns','border'));break;
    case 'recipe':show(examples[k].title,patternCard(k));break;
    case 'details':show(actionTitle(k),detailText(k),button('close','Done','primary'));break;
    case 'step':case 'explain':stepDetail(k);break;
    case 'add':addStep(k);break;
    case 'remove':case 'confirmremove':removeStep(k,a==='confirmremove');break;
    case 'undo':case 'redo':historyStep(a==='undo');break;
    case 'reset':if(state.home==='blank')loadPattern('blank');else loadPattern(state.home,true);break;
    case 'close':modal.close();break;
    case 'types':change({...state,types:!state.types,positions:{}});break;
    case 'fit':fitGraph();break;
    case 'plus':zoom(scale*1.2);break;
    case 'minus':zoom(scale/1.2);break;
    case 'full':fullscreen();break;
    case 'reflow':change({...state,positions:{}});break;
    case 'unselect':$('inspector').hidden=true;$('hint').hidden=false;highlight=selected=edgeFocus=null;drawGraph();drawPanel();break;
    case 'findnode':pick(k,true);break;
    case 'find':findNode();break;
    case 'help':help();break;
    case 'settings':settings();break;
    case 'apply':change({...state,profile:$('profile0').value+$('profile1').value,positions:{}});break;
    case 'export':exportSVG();break;
    case 'turtle':exportTurtle();break;
    case 'share':share();break;
    case 'copy':case 'copycode':copy(a==='copycode');break;
    case 'snapshot':snapshot();break;
    case 'import':{
      const raw=$('incoming').value.trim();
      try{
        if(!raw.includes('#')||raw.endsWith('#'))throw Error();
        change(decodeLink(raw.slice(raw.indexOf('#'))),{home:true})
      }catch{$('shareStatus').textContent='The composition is incomplete or unavailable in this version.'}
      break
    }
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(b&&!b.disabled){if(b.matches('a'))e.preventDefault();perform(b.dataset.act,b.dataset.id)}
  if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}
});
modal.addEventListener('close',()=>{if(highlight){highlight=null;drawGraph();drawPanel()}});
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||modal.open||$('site-search')?.open||e.target.matches('input:not([type=checkbox]),select,textarea'))return;
  if(e.key==='Escape'){if(selected||!$('inspector').hidden)perform('unselect');else document.body.classList.remove('full')}
  if((e.metaKey||e.ctrlKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();historyStep(e.key.toLowerCase()==='z'&&!e.shiftKey)}
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();library()}
  const n=e.target.closest('[data-node],[data-edge]');
  if(n&&['Enter',' '].includes(e.key)){
    e.preventDefault();if(n.dataset.node)pick(n.dataset.node);else edgeDetail(+n.dataset.edge)
  }
});
let drag=null;
viewport.onpointerdown=e=>{
  if(e.button!==0||!rendered||drag)return;
  const n=e.target.closest('[data-node]'),ed=e.target.closest('[data-edge],[data-arc]'),edge=ed?.dataset.edge??ed?.dataset.arc;
  drag={pid:e.pointerId,x:e.clientX,y:e.clientY,ox:tx,oy:ty,n,node:n?.dataset.node,edge,moved:false};viewport.setPointerCapture(e.pointerId);
};
viewport.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.pid)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(x,y)<5)return;
  drag.moved=true;viewport.classList.add('dragging');
  if(drag.node){drag.n.style.transform=`translate(${rendered.positions[drag.node].x+x/scale}px,${rendered.positions[drag.node].y+y/scale}px)`;drag.n.style.opacity='.65'}
  else{tx=drag.ox+x;ty=drag.oy+y;transform()}
};
viewport.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.pid)return;
  const d=drag;drag=null;viewport.classList.remove('dragging');
  if(!d.moved){
    if(d.node)pick(d.node);else if(d.edge!=null)edgeDetail(+d.edge);else perform('unselect');
  }else if(d.node){
    const p=rendered.positions[d.node],x=Math.round(p.x+(e.clientX-d.x)/scale),y=Math.round(p.y+(e.clientY-d.y)/scale);
    change({...state,positions:{...state.positions,[d.node]:{x,y}}})
  }
};
viewport.onpointercancel=()=>{drag=null;viewport.classList.remove('dragging');drawGraph()};
viewport.addEventListener('wheel',e=>{
  if(!rendered||(!e.ctrlKey&&!e.metaKey&&!document.fullscreenElement&&!viewport.matches(':focus-within')))return;e.preventDefault();const r=viewport.getBoundingClientRect();
  zoom(scale*Math.exp(-Math.sign(e.deltaY)*.12),e.clientX-r.left,e.clientY-r.top)
},{passive:false});
let resizeTimer;
new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!$('workspace').hidden&&g.nodes.length)drawGraph(true)},75)}).observe(viewport);
// Capture the unmodified editor alone. The native navigation, site-wide
// search and relative website resources do not travel in an offline copy.
const portableEditor=document.querySelector('.composer').cloneNode(true);
try{state=decodeLink(editorRoute().hash||initial)}
catch{state=start('M1');toast('This link is unavailable in this edition. Showing Measurement result.')}
// Show the graph below the site navigation on phones. Keep tab order in
// sync with the visible order, including when the screen rotates.
const narrow=matchMedia('(max-width:730px)');
function arrangeColumns(){
  const columns=$('panel').parentElement;
  const first=narrow.matches?columns.querySelector('.diagram-column'):$('panel');
  if(columns.firstElementChild!==first)columns.prepend(first)
}
arrangeColumns();
narrow.addEventListener('change',arrangeColumns);
menu();configureFamily();paint();
