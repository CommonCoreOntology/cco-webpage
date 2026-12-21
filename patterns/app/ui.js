const icons={
 ruler:'<path d="M3 17 17 3l4 4L7 21zM14 6l2 2m-5 1 2 2m-5 1 2 2m-5 1 2 2"/>',
 pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.6"/>',
 flow:'<path d="M7 6h5a4 4 0 0 1 4 4v3m-8 5h4m3-7 1 2 2-2"/><rect x="2" y="3" width="6" height="6" rx="1"/><rect x="2" y="15" width="6" height="6" rx="1"/><path d="m12 18 5-4 5 4-5 4z"/>',
 layers:'<path d="m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5"/>'};
let chosen=new Set(),data=build(chosen),spec=null,pos=null,svg='',focus=null,selectedTab='triples',homePage=0,sidePage=0,tablePage=0,zoom=1;
const per=12;
function pager(el,total,page,step,go){
 el.replaceChildren();el.hidden=total<=step;if(el.hidden)return;
 el.innerHTML='<div class="pager"><button aria-label="Previous page">Previous</button><small>'+(page+1)+' / '+Math.ceil(total/step)+'</small><button aria-label="Next page">Next</button></div>';
 const [prev,next]=el.querySelectorAll('button');prev.disabled=!page;next.disabled=(page+1)*step>=total;
 prev.onclick=()=>go(page-1);next.onclick=()=>go(page+1)
}
function menu(){
 $('familyGrid').innerHTML=R.families.map(f=>'<button class="family" data-start="'+esc(f.start)+'"><span class="glyph"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+(icons[f.icon]||icons.layers)+'</svg></span><span class="familybody"><span class="ft">'+esc(f.title)+'</span><span class="desc">'+esc(f.description)+'</span><span class="start">Start with '+esc(byId.get(f.start).title)+'</span></span><span class="arrow" aria-hidden="true"><svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 10h14m-6-6 6 6-6 6"/></svg></span></button>').join('');
 $('family').innerHTML='<option value="">All types</option>'+R.families.map(f=>'<option value="'+esc(f.id)+'">'+esc(f.title)+'</option>').join('');
}
function goHome(){
 $('linkWarning').hidden=true;
 if(location.hash){try{history.replaceState(null,'',location.href.split('#')[0])}catch{}}
 $('workspace').hidden=true;$('home').hidden=false;$('homeSearch').value='';homePage=0;findStart();window.scrollTo(0,0)
}
function findStart(){
 const query=$('homeSearch').value.trim();$('familyGrid').hidden=!!query;$('results').hidden=!query;
 if(!query)return;
 const f=matches(query);$('found').textContent=f.length===1?'1 match':f.length+' matches';
 $('hits').innerHTML=f.slice(homePage*per,homePage*per+per).map(b=>'<button data-start="'+esc(b.id)+'" class="item"><span class="id">'+esc(b.id)+'</span><span><b>'+esc(b.title)+'</b><small>'+esc(families.get(b.family).title)+'</small></span></button>').join('')||'<p class="small padded">Try a shorter term or clear the search to browse by type.</p>';
 pager($('homePage'),f.length,homePage,per,n=>{homePage=n;findStart();$('results').scrollIntoView({block:'start'})})
}
function start(key){
 $('linkWarning').hidden=true;
 const b=byId.get(key);if(!b)return;
 chosen=new Set([key]);sidePage=0;$('home').hidden=true;$('workspace').hidden=false;
 $('family').value=b.family;$('search').value='';$('types').checked=true;$('flow').value='auto';
 $('data').open=false;selectedTab='triples';update();window.scrollTo(0,0);if(matchMedia('(max-width:730px)').matches)$('board').scrollIntoView({block:'start'});
}
function library(){
 const needle=$('search').value.trim(),filtered=matches(needle,needle?'':$('family').value);
 $('scope').textContent=filtered.length+(filtered.length===1?' pattern':' patterns')+(needle?' across all types':'');
 $('matches').innerHTML=filtered.slice(sidePage*per,sidePage*per+per).map(b=>{
  const auto=data.seen.has(b.id)&&!chosen.has(b.id),sub=auto?'Included automatically':b.requires.length?'Includes '+b.requires.join(' + '):families.get(b.family).title;
  return '<label class="item '+(data.seen.has(b.id)?'on':'')+'"><input type="checkbox" data-pattern="'+esc(b.id)+'" '+(chosen.has(b.id)?'checked':'')+'><span><b>'+esc(b.title)+'</b><small>'+esc(sub)+'</small></span><span class="id">'+esc(b.id)+'</span></label>'
 }).join('')||'<p class="small" style="padding:12px 0">No matches. Try another term.</p>';
 for(const checkbox of $('matches').querySelectorAll('input')){
  let bid=checkbox.dataset.pattern;checkbox.indeterminate=data.seen.has(bid)&&!chosen.has(bid);
  checkbox.onchange=()=>{chosen.has(bid)?chosen.delete(bid):chosen.add(bid);update();
   const el=[...$('matches').querySelectorAll('input')].find(n=>n.dataset.pattern===bid);if(el)el.focus({preventScroll:true})}
 }
 pager($('page'),filtered.length,sidePage,per,n=>{sidePage=n;library();$('matches').scrollTop=0});
}
function update(){
 try{history.replaceState(null,'',location.href.split('#')[0]+(chosen.size?'#'+[...chosen].join('+'):''))}catch{}
 data=build(chosen);tablePage=0;focus=null;library();
 $('chosen').innerHTML=[...chosen].map(i=>'<button class="chip" data-drop="'+esc(i)+'" aria-label="Remove '+esc(byId.get(i).title)+'">'+esc(byId.get(i).title)+' <strong>×</strong></button>').join('');
 const auto=data.parts.filter(b=>!chosen.has(b.id)).map(b=>b.id);
 $('dependencies').textContent=auto.length?'Also included · '+auto.join(', ')+'. Select an included pattern to keep it independently.':chosen.size?'Switch types or search to add another pattern.':'Choose a pattern from the list.';
 $('clear').disabled=!chosen.size;
 $('graphname').textContent=chosen.size>1?'Combined pattern':chosen.size?byId.get([...chosen][0]).title:'Design pattern';
 draw();inspect()
}
function showFocus(which){
 focus=which;
 const nodeSet=new Set(),edgeSet=new Set();
 if(which){
  if(which.kind==='node')nodeSet.add(which.num);
  spec.edges.forEach((e,i)=>{
   if((which.kind==='edge'&&i===which.num)||(which.kind==='node'&&[e.from,e.to].includes(which.num))){
    nodeSet.add(e.from);nodeSet.add(e.to);edgeSet.add(i);
   }
  })
 }
 for(const el of $('drawing').querySelectorAll('[data-node],[data-edge],[data-arc]')){
  const node=el.hasAttribute('data-node'),i=Number(el.dataset.node??el.dataset.arc??el.dataset.edge);
  el.classList.toggle('dim',!!which&&!(node?nodeSet:edgeSet).has(i));el.classList.toggle('active',!!which&&i===which.num&&node===(which.kind==='node'));
 }
 if(!which){$('reader').textContent=chosen.size?'Select a node or relation to see its identifier and the patterns that use it.':'No patterns selected.';return}
 const idx=which.num,isNode=which.kind==='node',rec=isNode?spec.nodes[idx]:spec.edges[idx],t=isNode?rec:rec.p;
 const details=isNode?(rec.types.size?'Type · '+[...rec.types].join(', '):''):(rec.a.name+' → '+rec.p.name+' → '+rec.o.name);
 $('reader').innerHTML='<button class="quiet" id="unfocus">Clear focus</button><div><b style="color:'+t.color+'">'+esc(t.name)+'</b> &nbsp; '+esc(t.origin)+' · '+(isNode?rec.shape:'relation')+' · '+esc([...rec.sources].join(' + '))+'</div><div class="mono">'+esc(t.key)+'</div>'+(details?'<div>'+esc(details)+'</div>':'');
 $('unfocus').onclick=()=>showFocus(null)
}
function setSize(reset=false){
 if(!pos)return;
 let v=$('viewport'),z=Math.min(1.25,(v.clientWidth-4)/pos.w,(v.clientHeight-5)/pos.h);
 if(reset)zoom=Math.max(z,.46);
 const cx=(v.scrollLeft+v.clientWidth/2)/(v.scrollWidth||1),cy=(v.scrollTop+v.clientHeight/2)/(v.scrollHeight||1);
 $('drawing').style.width=Math.ceil(pos.w*zoom)+'px';
 $('drawing').style.height=Math.ceil(pos.h*zoom)+'px';
 v.scrollLeft=reset?0:cx*v.scrollWidth-v.clientWidth/2;v.scrollTop=reset?0:cy*v.scrollHeight-v.clientHeight/2;
}
function draw(){
 spec=plan(data,$('types').checked);const v=$('viewport');
 $('stat').textContent=spec.nodes.length+' nodes · '+spec.edges.length+' visible edges · '+data.triples.length+' triples';
 $('drawing').style.cssText='';svg='';pos=null;
 if(spec.nodes.length){
  pos=positionGraph(spec,$('flow').value,v.clientWidth,v.clientHeight);
  svg=svgFor(spec,pos);$('drawing').innerHTML=svg;setSize(true);
 }else{$('drawing').innerHTML='<p class="blank">Choose a pattern to start a graph.</p>'}
 for(const i of ['svg','more','less','fit'])$(i).disabled=!svg;
 $('ttl').disabled=!data.triples.length;
 showFocus(null)
}
function inspect(){
 if(!$('data').open)return;
 const parent=$('dataContents');
 for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===selectedTab));
 if(selectedTab==='turtle'){parent.innerHTML='<pre></pre>';parent.firstChild.textContent=data.ttl;return}
 const cells=ts=>ts.map(t=>'<td class="mono" style="color:'+t.color+'" title="'+esc(t.key)+'">'+esc(t.v==='a'?'rdf:type':t.v)+'</td>').join('');
 parent.innerHTML='<div class="tablewrap"><table><thead><tr><th>Subject</th><th>Relation</th><th>Object</th><th>From</th></tr></thead><tbody>'+data.triples.slice(tablePage*50,tablePage*50+50).map(t=>'<tr>'+cells([t.a,t.p,t.o])+'<td>'+esc([...t.sources].join(', '))+'</td></tr>').join('')+'</tbody></table></div><div id="tablePager"></div>';
 pager($('tablePager'),data.triples.length,tablePage,50,n=>{tablePage=n;inspect()})
}
function save(ext){
 const type=ext==='ttl'?'text/turtle':'image/svg+xml';
 const blob=new Blob([ext==='ttl'?data.ttl:svg],{type:type+';charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='CCO-'+(data.parts.length<=8?data.parts.map(b=>b.id).join('-'):'combined-pattern')+'.'+ext;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('ttl').onclick=()=>save('ttl');$('svg').onclick=()=>save('svg');
$('clear').onclick=()=>{chosen.clear();update()};
$('home').onclick=e=>{const target=e.target.closest('[data-start]');if(target)start(target.dataset.start)};
$('back').onclick=$('brand').onclick=goHome;
$('homeSearch').oninput=()=>{homePage=0;findStart()};
$('homeSearch').onkeydown=e=>{if(e.key==='Enter'&&e.target.value.trim())$('hits').querySelector('button')?.click()};
$('family').onchange=()=>{$('search').value='';sidePage=0;library()};
$('search').oninput=()=>{sidePage=0;library()};
$('chosen').onclick=e=>{const chip=e.target.closest('[data-drop]');if(chip){chosen.delete(chip.dataset.drop);update()}};
$('types').onchange=$('flow').onchange=draw;
$('fit').onclick=()=>{zoom=Math.min(1.4,($('viewport').clientWidth-6)/pos.w,($('viewport').clientHeight-6)/pos.h);setSize()};
$('less').onclick=()=>{zoom=Math.min(zoom,Math.max(.16,zoom/1.22));setSize()};
$('more').onclick=()=>{zoom=Math.min(4,zoom*1.22);setSize()};
$('drawing').onclick=e=>{
 const el=e.target.closest('[data-node],[data-edge],[data-arc]');if(!el){showFocus(null);return}
 const kind=el.hasAttribute('data-node')?'node':'edge',num=Number(el.dataset[kind]??el.dataset.arc);
 showFocus(focus?.kind===kind&&focus?.num===num?null:{kind,num})
};
$('drawing').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}};
$('expand').hidden=!document.fullscreenEnabled;
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('board').requestFullscreen()}catch(_){$('expand').hidden=true}};
$('data').ontoggle=inspect;for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{selectedTab=b.dataset.tab;inspect()};
let resizeTimer;
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!$('workspace').hidden)draw()},100)});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&focus)showFocus(null)});
// Selection links work under a project path and on custom domains.
const hosted=location.protocol==='https:'||location.protocol==='http:';
$('siteLink').hidden=!hosted;
function readSelection(){
 const keys=location.hash.slice(1).split('+');
 if(keys.every(key=>byId.has(key))){
   start(keys[0]);
   if(keys.length>1){chosen=new Set(keys);update()}
 }else if(location.hash){
   $('home').hidden=false;$('workspace').hidden=true;
   $('homeSearch').value='';findStart();
   $('linkWarning').hidden=false;
 }else{goHome()}
}
menu();findStart();readSelection();
window.addEventListener('hashchange',readSelection);
