function paint(){
  const complete=E.graph(state),view=overviewFor(state);
  g=diagramView(complete,state);drawPanel();drawRoleGuide();
  $('exampleChoice').hidden=!view;
  if(view){
    $('exampleText').textContent=state.fullExample?'The full example includes all supporting steps.':view.text;
    byAct('example').textContent=state.fullExample?'Show overview':'Show full example';
    byAct('example').setAttribute('aria-expanded',String(!!state.fullExample))
  }
  byAct('undo').disabled=!undo.length;byAct('redo').disabled=!redo.length;
  $('types').checked=state.types;$('flow').value=state.flow;
  const empty=!g.nodes.length;
  for(const act of ['export','find','fit','plus','minus'])byAct(act).disabled=empty;
  const total=state.types?complete.edges.length:E.graph({...state,types:true}).edges.length;
  $('stat').textContent=(g===complete?'':'Overview · ')+`${g.nodes.length} ${g.nodes.length===1?'node':'nodes'} · ${g.edges.length} of ${total} connections shown`;
  $('data').querySelector('summary').textContent=(g===complete?'':'Overview · ')+'Relationships and their sources';
  $('reflow').hidden=!count(state.positions);
  $('inspector').hidden=true;$('hint').hidden=false;
  $('hint').textContent=empty?'No patterns selected.':'Select a node or relation to see which patterns use it.';
  if(empty){
    const next=E.next(state)[0];
    rendered=null;plane.style.transform='';
    plane.innerHTML=`<div class="blank">${next?'Add a suggested step to begin.':'Choose a pattern to start a graph.'}${next?button('add',actionTitle(next),'primary',next,'plus'):''}</div>`
  }else drawGraph(true);
  const anonymous=g.nodes.some(n=>n.anonymous),annotations=g.edges.some(e=>e.annotation);
  $('ruleNote').hidden=!anonymous&&!annotations;
  $('ruleNote').textContent=[
    anonymous?'Read the arrows leaving an anonymous class together. “Only” constrains each possible target without requiring one. Select the class for details.':'',
    annotations?'A label connects an individual to its text, shown in a literal box.':''
  ].filter(Boolean).join(' ');
  drawFacts()
}
function graphOptions(clean=false){
  return {width:viewport.clientWidth||900,height:viewport.clientHeight||500,flow:state.flow,
    positions:state.positions,selected:clean?null:selected,highlight:!clean&&highlight?uniq(units(highlight).flatMap(k=>steps[k].values.map(E.expressions(flat(state.items)).resolve))):[]}
}
function drawGraph(fit=false){
  if(!g.nodes.length||$('workspace').hidden)return;
  rendered=renderGraph(g.nodes,g.edges,graphOptions());plane.innerHTML=rendered.svg;
  for(const el of plane.querySelectorAll('[data-edge]')){
    el.setAttribute('role','button');el.setAttribute('tabindex','0');
    el.setAttribute('aria-label',el.querySelector('title').textContent)
  }
  if(selected!==null||edgeFocus!==null){
    const e=g.edges[edgeFocus];
    for(const el of plane.querySelectorAll('[data-node],[data-edge],[data-arc]')){
      const show=e?[e.from,e.to].includes(el.dataset.node)||Number(el.dataset.edge??el.dataset.arc)===edgeFocus:
        el.dataset.node===selected||el.dataset.related;
      el.classList.toggle('dim',!show)
    }
  }
  if(fit)fitGraph(true)
}
function transform(){
  plane.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;
  $('fit').title='Fit graph to window · '+Math.round(scale*100)+'%'
}
function fitGraph(initial=false){
  if(!rendered||!g.nodes.length)return;
  const w=viewport.clientWidth,h=viewport.clientHeight;
  scale=Math.min(initial?1.25:1.4,(w-(initial?4:6))/rendered.width,(h-(initial?5:6))/rendered.height);
  tx=(w-rendered.width*scale)/2;ty=(h-rendered.height*scale)/2;transform()
}
function zoom(z,x=viewport.clientWidth/2,y=viewport.clientHeight/2){
  const n=Math.max(.025,Math.min(5,z));
  tx=x-(x-tx)*n/scale;ty=y-(y-ty)*n/scale;scale=n;transform()
}
function centerNode(id){
  const svg=plane.firstElementChild;if(!svg||!rendered?.positions[id])return;
  const p=rendered.positions[id],v=svg.viewBox.baseVal;
  scale=Math.max(1,scale);tx=viewport.clientWidth/2-(p.x-v.x)*scale;
  ty=viewport.clientHeight/2-(p.y-v.y)*scale;transform()
}
function sources(keys){
  return uniq([...keys].map(k=>k==='seed'?'Salt crystal':E.custom(k)?steps[k].code:source(k))).join(' + ')
}
const relationOf=e=>e.isType?'type':e.label;
const vocabularyName=tone=>({bfo:'BFO',cco:'CCO',external:'RDF / external',example:'Example'})[tone];
const labelOf=id=>{
  const n=g.byId.get(id);
  return n?.anonymous?'Anonymous class ('+n.sub+')':g.name(id)
};
const termHTML=id=>`<span data-tone="${g.tone(id)}">${esc(labelOf(id))}</span>`;
function restrictionText(n){
  if(!n?.anonymous)return '';
  const clauses=n.conditions.map(({q,p,to})=>{
    const target=termHTML(to);
    if(q==='class')return `<li>Subclass of ${target}</li>`;
    const mode=q==='some'?'at least one member of ':E.kind(to)==='literal'?'the literal ':'the individual ';
    return `<li>${termHTML(p)} · ${mode}${target}</li>`
  }).join('');
  const required=g.edges.filter(e=>e.to===n.id&&e.qual==='only');
  const note=required.map(e=>`${termHTML(e.from)} → <b data-tone="${e.tone}">${esc(e.label)}</b> → this class. No target is required.`).join(' ');
  return `<div>${note} ${clauses?'Each member meets the following conditions together.':'Add a condition to complete this class.'}</div>
    <ul class="conditions">${clauses}</ul>${n.conditions.some(c=>c.to==='ur:earth')?'<div>Earth names the site for this location constraint.</div>':''}`
}
function inspect(html){
  $('hint').hidden=true;$('inspector').hidden=false;
  $('inspector').innerHTML=button('unselect','Clear focus','quiet')+html
}
function pick(id,center=false){
  if(!g.byId.has(id))return;
  if(modal.open)modal.close();
  highlight=edgeFocus=null;selected=id;moreNext=false;drawPanel();
  const n=g.byId.get(id),types=[...(g.types.get(id)?.keys()||[])];
  const lexical=g.edges.some(e=>e.annotation&&e.to===id);
  const typedLiteral=n.kind==='literal'&&id.includes('^^');
  inspect(`<div><b data-tone="${n.tone}">${esc(n.label)}</b> &nbsp; ${n.anonymous?'OWL class expression':n.kind==='literal'?(lexical?'Display label':'Literal'):vocabularyName(n.tone)+' · '+n.kind} · ${esc(sources(n.by))}</div>
    ${n.anonymous||n.kind==='literal'?'':`<div class="mono" data-tone="${n.tone}">${esc(g.project(id))}</div>`}
    ${typedLiteral?`<div>Datatype · ${esc(id.split('^^')[1])}</div>`:''}
    ${lexical?'<div>This text labels an individual. It is shown as a literal annotation.</div>':''}
    ${types.length?`<div>Type · ${types.map(termHTML).join(', ')}</div>`:''}
    ${restrictionText(n)}
    ${!n.anonymous&&E.candidates(state,id).length?button('adapt','Extend this entity','extend','','plus'):''}`);
  drawGraph();if(center)centerNode(id)
}
function edgeDetail(i){
  const e=g.edges[i];if(!e)return;
  selected=highlight=null;edgeFocus=i;drawGraph();drawPanel();
  const anon=[g.byId.get(e.from),g.byId.get(e.to)].find(n=>n?.anonymous);
  inspect(`<div><b data-tone="${e.tone}">${esc(relationOf(e))}</b> &nbsp; ${vocabularyName(e.tone)} · ${e.annotation?'display annotation':e.qual?'restriction':'relation'} · ${esc(sources(e.by))}</div>
    <div class="mono" data-tone="${e.tone}">${esc(e.isType?'rdf:type':g.project(e.property))}</div>
    <div>${termHTML(e.from)} → <span data-tone="${e.tone}">${esc(relationOf(e))}</span> → ${termHTML(e.to)}</div>
    ${restrictionText(anon)}
    ${e.annotation?'<p>The literal gives the display text for this individual. The label adds no measurement or time boundary.</p>':''}`)
}
function drawFacts(){
  const facts=[],seen=new Set();
  for(const e of g.edges.filter(e=>!e.isType)){
    const k=[...e.by][0],s=steps[k];
    if(!e.annotation&&!s.properties.length){
      if(!seen.has(k))facts.push({...e,from:s.values[0],label:'all different',group:s.values});
      seen.add(k)
    }else facts.push(e)
  }
  for(const [from,classes] of g.types)for(const [to,by] of classes)facts.push({from,to,by,isType:true,tone:'external'});
  const term=id=>g.byId.get(id)?.anonymous?termHTML(id):`<span data-tone="${g.tone(id)}" title="${esc(g.project(id))}">${esc(labelOf(id))}</span>`;
  function row(e){
    const items=uniq([...e.by].map(k=>k==='seed'?'<small>Salt crystal</small>':button('explain',E.custom(k)?steps[k].code:source(k),'quiet',k,'',templates[steps[k].code].name)));
    return `<tr><td>${term(e.from)}</td><td data-tone="${e.tone}" title="${esc(e.isType?'rdf:type':e.property?g.project(e.property):'')}">${esc(relationOf(e))}${e.annotation?'<small class="displayOnly">Display annotation</small>':e.qual==='some'?'<small class="displayOnly">Required class filler</small>':e.qual==='value'?'<small class="displayOnly">Fixed value</small>':''}</td>
      <td>${(e.group?e.group.slice(1):[e.to]).map(term).join(', ')}</td><td>${items.join(' ')}</td></tr>`
  }
  const page=i=>{
    $('readable').innerHTML=facts.length?`<div class="tablewrap"><table><thead><tr><th>Subject</th><th>Relation</th><th>Object</th><th>Pattern</th></tr></thead><tbody>${facts.slice(i*50,i*50+50).map(row).join('')}</tbody></table></div><div id="tablePager"></div>`:'Choose a pattern to see its relationships.';
    if(facts.length)pageControls('tablePager',facts.length,50,i,page)
  };
  page(0)
}
function fullscreen(){
  if(document.fullscreenElement){document.exitFullscreen();return}
  const board=$('board');
  if(board.requestFullscreen)board.requestFullscreen().catch(()=>document.body.classList.toggle('full'));
  else document.body.classList.toggle('full')
}
