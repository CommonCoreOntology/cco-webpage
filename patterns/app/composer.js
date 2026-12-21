'use strict';
const $=s=>document.getElementById(s), esc=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const R=JSON.parse($('catalog').textContent),byId=new Map(R.blocks.map(b=>[b.id,b])),families=new Map(R.families.map(f=>[f.id,f]));
const prefixes=Object.fromEntries(Array.from(R.prefix.matchAll(/@prefix (\w+): <([^>]+)>/g),m=>[m[1],m[2]]));
const rdf='http://www.w3.org/1999/02/22-rdf-syntax-ns#',xsd='http://www.w3.org/2001/XMLSchema#';
const palette={BFO:'#000000',CCO:'#124ac8',Example:'#7330aa',QUDT:'#4b606f',RDF:'#4b606f',External:'#4b606f'};
const facts=new Map(),knownOrigins=new Map(),knownKinds=new Map(),knownLabels=new Map();
function expand(v){
 if(v==='a')return rdf+'type';
 if(/^[+-]?(?:\d*\.\d+|\d+)(?:[eE][+-]?\d+)?$/.test(v))return '"'+v+'"^^<'+xsd+(/[eE]/.test(v)?'double':v.includes('.')?'decimal':'integer')+'>';
 if(v==='true'||v==='false')return '"'+v+'"^^<'+xsd+'boolean>';
 if(v[0]==='"'){
  const m=v.match(/^("(?:\\.|[^"\\])*")(@[\w-]+|\^\^.+)?$/s);
  if(!m)throw Error('Invalid quoted example literal');
  const suffix=m[2]||'',type=suffix.startsWith('@')?suffix.toLowerCase():'^^<'+(suffix?expand(suffix.slice(2)):xsd+'string')+'>';
  return JSON.stringify(JSON.parse(m[1]))+type;
 }
 if(v[0]==='<'&&v.endsWith('>'))return v.slice(1,-1);
 const i=v.indexOf(':');if(i>0&&Object.hasOwn(prefixes,v.slice(0,i)))return prefixes[v.slice(0,i)]+v.slice(i+1);
 throw Error('Unrecognized name '+v)
}
for(const [v,value] of Object.entries(R.vocabulary))knownOrigins.set(expand(v),value);
for(const [v,value] of Object.entries(R.kinds))knownKinds.set(expand(v),value);
for(const [v,value] of Object.entries(R.labels))knownLabels.set(expand(v),value);
function term(v){
 if(facts.has(v))return facts.get(v);
 const key=expand(v),lit=key.startsWith('"'),isType=key===rdf+'type';
 const origin=knownOrigins.get(key)||(lit||key.startsWith('https://example.org/')?'Example':key.startsWith(rdf)?'RDF':key.startsWith('http://qudt.org/')?'QUDT':key.startsWith('http://purl.obolibrary.org/obo/BFO_')?'BFO':key.startsWith('https://www.commoncoreontologies.org/ont')?'CCO':'External');
 const name=knownLabels.get(key)||(lit?v.split('^^')[0]:v);
 const info={v,key,origin,lit,isType,name,color:palette[origin]||palette.External,kind:knownKinds.get(key)};
 facts.set(v,info);return info;
}
const tidy=q=>q.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
if (byId.size!==R.blocks.length)throw Error('Duplicate pattern ID');
const index=R.blocks.map(b=>({b,s:tidy([b.id,b.title,families.get(b.family).title,...(b.tags||[]),...b.triples.flat().map(v=>{let t=term(v);return v+' '+t.name+' '+t.key+' '+t.origin})].join(' '))}));
function matches(q,family=''){
 const words=tidy(q).split(/\s+/).filter(Boolean);
 return index.filter(x=>(!family||x.b.family===family)&&words.every(s=>x.s.includes(s))).map(x=>x.b)
}
function build(chosen){
 const visiting=new Set(),seen=new Set(),parts=[];
 function visit(i){
  if(seen.has(i))return;
  if(visiting.has(i)||!byId.has(i))throw Error('Invalid dependency '+i);
  visiting.add(i);const b=byId.get(i);b.requires.forEach(visit);visiting.delete(i);
  seen.add(i);parts.push(b)
 }
 [...chosen].sort().forEach(visit);
 const map=new Map(),entities=new Map(),classes=new Set();
 for(const b of parts)for(const vs of b.triples){
  const [a,p,o]=vs.map(term),k=JSON.stringify([a.key,p.key,o.key]);
  if(!map.has(k))map.set(k,{a,p,o,sources:new Set(),text:vs.join(' ')+' .'});
  map.get(k).sources.add(b.id);
  for(const t of [a,o]){
   if(!entities.has(t.key))entities.set(t.key,{...t,sources:new Set(),types:new Set()});
   entities.get(t.key).sources.add(b.id);
  }
  if(p.isType){classes.add(o.key);entities.get(a.key).types.add(o.name)}
 }
 for(const n of entities.values())n.shape=n.lit?'literal':n.kind==='class'||classes.has(n.key)?'class':'instance';
 const triples=[...map.values()];
 const ttl='# Provisional CCO examples · '+R.version+'\n'+R.prefix+triples.map(t=>t.text).join('\n')+'\n';
 return {entities,parts,triples,seen,ttl};
}
const CTX=document.createElement('canvas').getContext('2d');
function width(s,size=15,bold=600){
 CTX.font=bold+' '+size+'px Arial, sans-serif';
 return Math.ceil(CTX.measureText(s).width*1.06)
}
function wordWrap(text,max,size){
 let lines=[],cur='';
 for(let w of text.split(/\s+/)){
  if(cur&&width(cur+' '+w,size)>max){lines.push(cur);cur=''}
  if(width(w,size)>max){
   let part='';for(const l of w){if(part&&width(part+l,size)>max){lines.push(part);part=''}part+=l}w=part
  }
  cur+=(cur?' ':'')+w
 }
 if(cur)lines.push(cur);return lines.length?lines:['']
}
function sizeNode(t){
 const diamond=t.shape==='instance',literal=t.shape==='literal',sz=15;
 const lines=wordWrap(t.name,diamond?120:175,sz);
 const text=Math.max(...lines.map(l=>width(l,sz)));
 let w=Math.max(literal?78:114,text+34),h=Math.max(48,lines.length*18+23);
 if(diamond){
  h=lines.length*34+42;
  w=Math.max(139,Math.ceil((text+16)/(1-((lines.length-1)*18+19)/h)));
 }
 return {lines,w,h}
}
function sizeEdge(t){
 const lines=wordWrap(t.p.name,142,13);
 return {lines,w:Math.max(...lines.map(l=>width(l,13)))+12,h:lines.length*16+7}
}
// Dagre works only on the selected subgraph. No layout coordinates belong to a pattern.
function layoutGraph(nodes,edges,dir){
 const g=new dagre.graphlib.Graph({multigraph:true});
 g.setGraph({rankdir:dir,nodesep:30,edgesep:22,ranksep:44,marginx:24,marginy:24,ranker:nodes.length>120?'longest-path':'network-simplex'});
 g.setDefaultEdgeLabel(()=>({}));
 nodes.forEach((n,i)=>g.setNode('n'+i,{width:n.w,height:n.h}));
 edges.forEach((e,i)=>g.setEdge('n'+e.from,'n'+e.to,{width:e.w,height:e.h,labelpos:'c',labeloffset:0},'e'+i));
 dagre.layout(g);
 return {dir,w:g.graph().width,h:g.graph().height,nodes:nodes.map((n,i)=>{const t=g.node('n'+i);return {x:t.x,y:t.y}}),edges:edges.map((e,i)=>{
  const t=g.edge('n'+e.from,'n'+e.to,'e'+i);return {points:t.points,x:t.x,y:t.y}
 })}
}
function plan(x,show){
 const ts=x.triples.filter(t=>show||!t.p.isType);
 const visible=new Set(ts.flatMap(t=>[t.a.key,t.o.key]));
 for(const n of x.entities.values())if(n.shape!=='class')visible.add(n.key);
 const nodes=[...x.entities.values()].filter(t=>visible.has(t.key)).map(t=>({...t,...sizeNode(t)}));
 const ids=new Map(nodes.map((t,i)=>[t.key,i]));
 return {nodes,edges:ts.map(t=>({...t,...sizeEdge(t),from:ids.get(t.a.key),to:ids.get(t.o.key)}))};
}
function clip(n,p,gap){
 const dx=p.x-n.x,dy=p.y-n.y,len=Math.hypot(dx,dy)||1;
 const dxn=Math.abs(dx)*2/n.w,dyn=Math.abs(dy)*2/n.h;
 const q=1/((n.shape==='instance'?dxn+dyn:Math.max(dxn,dyn))||1);
 return {x:n.x+dx*q+gap*dx/len,y:n.y+dy*q+gap*dy/len};
}
const num=x=>Math.round(x*100)/100;
function textLines(x,y,lines,color,size,spacing){
 return lines.map((l,i)=>'<text x="'+num(x)+'" y="'+num(y+(i-(lines.length-1)/2)*spacing+size*.34)+'" text-anchor="middle" fill="'+color+'" font-size="'+size+'" font-weight="600">'+esc(l)+'</text>').join('')
}
// With wide labels, a straight diagonal can clip a neighboring node in the same rank.
// When that happens, lead the segment out through the gap between the ranks.
function routeEdges(spec,pos,nodes){
 const lr=pos.dir==='LR',u=lr?'x':'y',v=lr?'y':'x',half=r=>r[lr?'w':'h']/2;
 const rects=nodes.concat(spec.edges.map((e,i)=>({x:pos.edges[i].x,y:pos.edges[i].y,w:e.w,h:e.h})));
 const ranks=new Map();
 for(const r of rects)ranks.set(r[u],Math.max(ranks.get(r[u])||0,half(r)));
 function intersects(a,b,r){
  let lo=0,hi=1;
  for(const d of ['x','y']){
   const change=b[d]-a[d],pad=(d==='x'?r.w:r.h)/2+5;
   if(Math.abs(change)<.0001){if(Math.abs(a[d]-r[d])>pad)return false;continue}
   const t=(r[d]-a[d])/change,m=pad/Math.abs(change);
   lo=Math.max(lo,t-m);hi=Math.min(hi,t+m);
  }
  return hi>lo;
 }
 return (i,t)=>{
  const a=nodes[t.from],b=nodes[t.to],raw=pos.edges[i].points.slice(1,-1);
  if(!raw.length)raw.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  if(rects.length>350||a===b)return raw;
  const label=rects[nodes.length+i],seq=[a,...raw,b],path=[];
  for(let j=1;j<seq.length;j++){
   const s=seq[j-1],e=seq[j],dir=Math.sign(e[u]-s[u]);
   if(dir && rects.some(r=>r!==a&&r!==b&&r!==label&&intersects(s,e,r))){
    const du=(ranks.get(s[u])||0)+6,dv=(ranks.get(e[u])||0)+6;
    if(du+dv<Math.abs(e[u]-s[u])){
     const slope=Math.sign(e[v]-s[v]);
     path.push({[u]:s[u]+dir*du,[v]:s[v]+(s===a?12*slope:0)},
               {[u]:e[u]-dir*dv,[v]:e[v]-(e===b?12*slope:0)});
    }
   }
   if(j<seq.length-1)path.push(e)
  }
  return path
 }
}

function svgFor(spec,pos){
 const w=Math.ceil(pos.w),h=Math.ceil(pos.h),nodes=spec.nodes.map((n,i)=>({...n,...pos.nodes[i]}));
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" font-family="Arial, Helvetica, sans-serif" role="group" aria-label="Composed design pattern"><title>CCO design pattern</title><desc>BFO black, CCO blue, examples purple, other vocabulary slate. Diamonds are instances, rounded boxes are classes and square boxes are literals. Draft examples.</desc><rect width="100%" height="100%" fill="#fff"/>'];
 const labels=[],route=routeEdges(spec,pos,nodes);
 for(const [i,t] of spec.edges.entries()){
  let {x,y}=pos.edges[i],ps=route(i,t);
  const a=nodes[t.from],b=nodes[t.to];
  const start=clip(a,ps[0],1),end=clip(b,ps[ps.length-1],2),last=ps[ps.length-1];
  const dx=end.x-last.x,dy=end.y-last.y,r=Math.hypot(dx,dy)||1,u=dx/r,v=dy/r;
  const line=[start,...ps,{x:end.x-8*u,y:end.y-8*v}].map(pt=>num(pt.x)+' '+num(pt.y)).join(' L');
  const col=t.p.color,p=t.p.isType;const title=esc(t.a.name+' → '+t.p.name+' → '+t.o.name+'\n'+t.p.key+'\n'+[...t.sources].join(' + '));
  out.push('<g data-arc="'+i+'"><path class="line" stroke="'+col+'" stroke-width="'+(p?'1.45':'1.95')+'" stroke-linejoin="round" '+(p?'stroke-dasharray="5 4"':'')+' d="M'+line+'" fill="none"/><path fill="'+col+'" d="M'+num(end.x)+' '+num(end.y)+' l'+num(-10*u-4.5*v)+' '+num(-10*v+4.5*u)+' l'+num(9*v)+' '+num(-9*u)+' Z"/></g>');
  labels.push('<g data-pred="'+esc(t.p.key)+'" data-edge="'+i+'" data-origin="'+esc(t.p.origin)+'" tabindex="0" role="button" aria-label="'+title+'"><title>'+title+'</title><rect x="'+num(x-t.w/2)+'" y="'+num(y-t.h/2)+'" width="'+t.w+'" height="'+t.h+'" rx="4" fill="#fff"/>'+textLines(x,y,t.lines,col,13,16)+'</g>')
 }
 out.push(...labels);
 for(const [i,n] of nodes.entries()){
  const label=esc(n.name+' · '+n.shape+' · '+n.origin+'\n'+n.key+'\n'+[...n.sources].join(' + ')),w=n.w,h=n.h;
  const shape=n.shape==='instance'?'<polygon points="0,'+(-h/2)+' '+w/2+',0 0,'+h/2+' '+(-w/2)+',0"':'<rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" rx="'+(n.shape==='class'?13:0)+'"';
  const fill=n.origin==='CCO'?'#eef4ff':n.origin==='BFO'?'#fafafa':n.origin==='Example'?'#f8f2ff':'#f1f5f7';
  out.push('<g data-id="'+esc(n.key)+'" data-node="'+i+'" data-kind="'+n.shape+'" data-origin="'+esc(n.origin)+'" role="button" tabindex="0" aria-label="'+label+'" transform="translate('+num(n.x)+','+num(n.y)+')"><title>'+label+'</title>'+shape+' class="node" fill="'+fill+'" stroke="'+n.color+'" stroke-width="1.9"/>'+textLines(0,0,n.lines,n.color,15,18)+'</g>');
 }
 return out.join('')+'</svg>'
}
const cache=new Map();
function getLayout(spec,direction){
 const key=JSON.stringify([direction,spec.nodes.map(n=>[n.key,n.shape]),spec.edges.map(t=>[t.from,t.p.key,t.to])]);
 if(cache.has(key))return cache.get(key);
 const layout=layoutGraph(spec.nodes,spec.edges,direction);
 if(cache.size>=16)cache.delete(cache.keys().next().value);
 if(spec.nodes.length<=150)cache.set(key,layout);
 return layout;
}
function positionGraph(spec,dir,aw,ah){
 if(dir!=='auto')return getLayout(spec,dir);
 if(spec.nodes.length>95)return getLayout(spec,aw>ah?'LR':'TB');
 let lr=getLayout(spec,'LR'),tb=getLayout(spec,'TB');
 const scale=p=>Math.min(aw/p.w,ah/p.h);
 return scale(lr)>scale(tb)?lr:tb
}
