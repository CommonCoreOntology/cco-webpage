/* Adapted from CommonCoreOntology/cco-webpage patterns/app/composer.js.
   Dagre ranks, text measurements, visual encodings and direction selection
   follow the live CCO composer. Geometry uses the same user units as the
   exported SVG. Labels and identifiers are data, never interpolated markup. */
function renderGraph(nodes, edges, options = {}) {
  const color = {bfo:'#bc1726', cco:'#124ac8', example:'#7330aa', external:'#4b606f'};
  const fills = {bfo:'#fff4f4', cco:'#eef4ff', example:'#f8f2ff', external:'#f1f5f7'};
  const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const rnd = x => Math.round(x*100)/100;
  const point = (x,y) => ({x,y});
  const mix = (a,b,t) => point(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y));
  const dist = (a,b) => Math.hypot(b.x-a.x,b.y-a.y);
  const tone = t => Object.prototype.hasOwnProperty.call(color,t) ? t : 'example';
  const shape = n => n.kind==='instance';
  const font = 'Arial, Helvetica, sans-serif';
  const state = renderGraph.cache || (renderGraph.cache = {
    ctx: typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d'),
    sizes:new Map(), plans:new Map()
  });
  function size(text,px,bold) {
    const key = px + ':' + bold + ':' + text;
    if (!state.sizes.has(key)) {
      if (state.sizes.size>12000) state.sizes.clear();
      let w;
      if (state.ctx) {
        state.ctx.font = bold+' '+px+'px '+font;
        w = state.ctx.measureText(text).width;
      } else w = Array.from(text).reduce((s,c)=>s+(/[ iIilt.,]/.test(c)?.3:/[MW@]/.test(c)?.96:.61),0)*px;
      state.sizes.set(key,Math.ceil(w*1.06));
    }
    return state.sizes.get(key);
  }
  function wrap(text,width,px,bold) {
    const lines = [];
    let row = '';
    for (const word of text.trim().split(/\s+/)) {
      const next = row ? row+' '+word : word;
      if (size(next,px,bold)<=width) {row=next;continue;}
      if (row) lines.push(row);
      row = '';
      for (const c of word) {
        if (row && size(row+c,px,bold)>width) {lines.push(row);row='';}
        row += c;
      }
    }
    if (row || !lines.length) lines.push(row);
    // Keep an instance number with the last word of its name.
    if(lines.length>1 && /^\d+$/.test(lines.at(-1))) {
      const words=lines.at(-2).split(' '), pair=words.at(-1)+' '+lines.at(-1);
      if(words.length>1 && size(pair,px,bold)<=width) {
        lines[lines.length-2]=words.slice(0,-1).join(' ');
        lines[lines.length-1]=pair;
      }
    }
    return lines.map(s=>({s,px,bold,w:size(s,px,bold)}));
  }
  function measure(n) {
    const label=String(n.label??n.id);
    const lines=wrap(label,shape(n)?120:175,15,600);
    if(n.sub) lines.push(...wrap(String(n.sub),shape(n)?120:175,13,400));
    lines.forEach((l,i)=>{l.y=(i-(lines.length-1)/2)*18;});
    const text=Math.max(...lines.map(l=>l.w));
    let w=Math.max(n.kind==='literal'?78:114,text+34),h=Math.max(48,lines.length*18+23);
    if(shape(n)){
      h=lines.length*34+42;
      w=Math.max(139,Math.ceil((text+16)/(1-((lines.length-1)*18+19)/h)));
    }
    return {...n,label,lines,w,h,tone:tone(n.tone)};
  }
  const ns=nodes.map(measure), N=ns.length;
  const ids=new Map(ns.map((n,i)=>[n.id,i]));
  const es=edges.filter(e=>ids.has(e.from)&&ids.has(e.to)).map((e,i)=>{
    const a=ids.get(e.from),b=ids.get(e.to),isType=e.isType||e.property==='a';
    const label=isType?'type':String(e.label||'');
    const lines=wrap(label,142,13,600);
    return {...e,i,a,b,label,isType,tone:isType?'external':tone(e.tone),
      lines,w:Math.max(...lines.map(l=>l.w))+12,h:lines.length*16+7};
  });
  const groups=new Map();
  for (const e of es) {
    const k=Math.min(e.a,e.b)+'-'+Math.max(e.a,e.b);
    if (!groups.has(k)) groups.set(k,[]);
    groups.get(k).push(e);
  }
  // Put type declarations before relations within each introducing step,
  // as in the CCO website. Preserve the engine's edge indices in the SVG.
  const introduction=new Map();
  for(const e of es) for(const k of e.by||[])
    if(!introduction.has(k)) introduction.set(k,introduction.size);
  const stamp=e=>introduction.get(e.by?.values().next().value)??Infinity;
  const order=es.slice().sort((a,b)=>stamp(a)-stamp(b)||Number(!!b.isType)-Number(!!a.isType));
  const nodeOrder=[...new Set([...order.flatMap(e=>[e.a,e.b]),...ns.keys()])];
  function layout(dir) {
    if (!N) return {dir,nodes:[],edges:[],w:1,h:1};
    const key=JSON.stringify([dir,nodeOrder,ns.map(n=>[n.w,n.h,n.kind]),order.map(e=>[e.i,e.a,e.b,e.w,e.h])]);
    if(state.plans.has(key)) return state.plans.get(key);
    const g=new dagre.graphlib.Graph({multigraph:true});
    g.setGraph({rankdir:dir,nodesep:30,edgesep:22,ranksep:44,marginx:24,marginy:24,
      ranker:N>120?'longest-path':'network-simplex'});
    g.setDefaultEdgeLabel(()=>({}));
    for(const i of nodeOrder) g.setNode('n'+i,{width:ns[i].w,height:ns[i].h});
    for(const e of order) g.setEdge('n'+e.a,'n'+e.b,{width:e.w,height:e.h,labelpos:'c',labeloffset:0},'e'+e.i);
    dagre.layout(g);
    const plan={dir,w:g.graph().width,h:g.graph().height,
      nodes:ns.map((_,i)=>g.node('n'+i)),
      edges:es.map(e=>g.edge('n'+e.a,'n'+e.b,'e'+e.i))};
    if(state.plans.size>=640) state.plans.delete(state.plans.keys().next().value);
    if(N<=150) state.plans.set(key,plan);
    return plan;
  }
  function auto() {
    const w=options.width||900,h=options.height||520;
    if (N>95) return layout(w>h?'LR':'TB');
    const lr=layout('LR'),tb=layout('TB');
    const scale=p=>Math.min(w/p.w,h/p.h);
    return scale(lr)>scale(tb)?lr:tb;
  }
  const pos=['LR','TB'].includes(options.flow)?layout(options.flow):auto();
  const manual=new Set();
  ns.forEach((n,i)=>{n.x=pos.nodes[i].x;n.y=pos.nodes[i].y;});
  function orient(a,b,c) {return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
  function cross(a,b,c,d) {return orient(a,b,c)*orient(a,b,d)<0 && orient(c,d,a)*orient(c,d,b)<0;}

  // Liang–Barsky clipping in the node's coordinate system. For a diamond,
  // rotate the two clipping axes by 45 degrees after normalizing the size.
  function hit(a,b,n,pad=0) {
    if (Math.min(a.x,b.x)>n.x+n.w/2+pad || Math.max(a.x,b.x)<n.x-n.w/2-pad ||
        Math.min(a.y,b.y)>n.y+n.h/2+pad || Math.max(a.y,b.y)<n.y-n.h/2-pad) return false;
    const x=(a.x-n.x)/(n.w/2+pad),y=(a.y-n.y)/(n.h/2+pad);
    const dx=(b.x-a.x)/(n.w/2+pad),dy=(b.y-a.y)/(n.h/2+pad);
    let lo=0,hi=1;
    function cut(c,d) {
      if (Math.abs(d)<1e-9) return Math.abs(c)<=1;
      const t=-c/d,r=Math.abs(1/d);
      lo=Math.max(lo,t-r);hi=Math.min(hi,t+r);
      return lo<hi;
    }
    return shape(n)?cut(x+y,dx+dy)&&cut(x-y,dx-dy):cut(x,dx)&&cut(y,dy);
  }
  function clip(n,p,gap) {
    const dx=p.x-n.x,dy=p.y-n.y,rx=Math.abs(dx)*2/n.w,ry=Math.abs(dy)*2/n.h;
    let t=1/((shape(n)?rx+ry:Math.max(rx,ry))||1);
    if (n.kind==='class') {
      const r=13, x=n.w/2-r, y=n.h/2-r;
      if (Math.abs(dx)*t>x && Math.abs(dy)*t>y) {
        const a=dx*dx+dy*dy,b=x*Math.abs(dx)+y*Math.abs(dy);
        t=(b+Math.sqrt(Math.max(0,b*b-a*(x*x+y*y-r*r))))/a;
      }
    }
    return mix(n,p,t+gap/(Math.hypot(dx,dy)||1));
  }
  const segments=[];
  // A single bend need not suffice in a dense graph. When necessary, find
  // a short path through visible corners of the padded node outlines.
  function detour(a,b,avoid) {
    const pts=[a,b];
    for (const n of ns) {
      if (n===a || n===b) continue;
      const w=n.w/2+25,h=n.h/2+25;
      for (const k of [-1,1]) {
        if (shape(n)) pts.push(point(n.x+k*w,n.y),point(n.x,n.y+k*h));
        else pts.push(point(n.x+k*w,n.y+h),point(n.x+k*w,n.y-h));
      }
    }
    const closed=new Set();
    const cost=pts.map(()=>Infinity),estimate=pts.map(()=>Infinity),prev=[];
    cost[0]=estimate[0]=0;
    while (true) {
      let i=-1;
      for (let k=0;k<pts.length;k++)
        if (!closed.has(k) && estimate[k]<(i<0?Infinity:estimate[i])) i=k;
      if (i<0) return null;
      if (i===1) {
        const via=[];
        for (let k=prev[1];k>0;k=prev[k]) via.unshift(pts[k]);
        return [clip(a,via[0]||b,1), ...via, clip(b,via.at(-1)||a,4)];
      }
      closed.add(i);
      const p=pts[i];
      for (let j=1;j<pts.length;j++) {
        if (closed.has(j)) continue;
        const q=pts[j];
        let g=cost[i]+dist(p,q)+20;
        if (g>=cost[j] || g+dist(q,b)>=cost[1]) continue;
        if (ns.some(n=>n!==p && n!==q && hit(p,q,n,12))) continue;
        for (const [s,t,other] of segments)
          if(other!==avoid&&cross(p,q,s,t)) g+=avoid?2500:21;
        if (g<cost[j]) {prev[j]=i; cost[j]=g; estimate[j]=g+dist(q,b);}
      }
    }
  }
  function route(e) {
    const a=ns[e.a],b=ns[e.b],d=dist(a,b);
    if (a===b || d<1) {
      const r=a.w/2+37+e.parallel*22,t=a.h/2+47+e.parallel*26;
      const p=point(a.x+r,a.y),q=point(a.x,a.y-t);
      return [clip(a,p,1),p,point(p.x,q.y),q,clip(a,q,4)];
    }
    const u=(b.x-a.x)/d,v=(b.y-a.y)/d,m= mix(a,b,.5);
    let best=Infinity,path;
    const offset=e.bend*64*(e.a<e.b?1:-1);
    const shifts=offset ? [offset,offset*1.4,offset*2,offset*3] : [0,55,-55,100,-100,156,-156,225,-225,325,-325];
    for (const shift of shifts) {
      const via=shift ? [point(m.x-v*shift,m.y+u*shift)] : [];
      const pts=[clip(a,via[0]||b,1),...via,clip(b,via[0]||a,4)];
      let score=Math.abs(shift-offset)*.19;
      for (let i=1;i<pts.length;i++) {
        const s=pts[i-1],t=pts[i];
        for (const n of ns) {
          if ((n!==a || i!==1) && (n!==b || i!==pts.length-1) && hit(s,t,n,13)) score+=500;
        }
        for (const [x,y] of segments) {
          if (cross(x,y,s,t)) score+=7;
          if (Math.abs(orient(s,t,x))<1 && Math.abs(orient(s,t,y))<1 &&
            Math.max(Math.min(s.x,t.x),Math.min(x.x,y.x))<=Math.min(Math.max(s.x,t.x),Math.max(x.x,y.x)) &&
            Math.max(Math.min(s.y,t.y),Math.min(x.y,y.y))<=Math.min(Math.max(s.y,t.y),Math.max(x.y,y.y))) score+=40;
        }
      }
      if (score<best) {best=score;path=pts;}
      if (best===0) break;
    }
    return best>=500 && N<=100 ? detour(a,b)||path : path;
  }
  for (const group of groups.values()) group.forEach((e,i)=>{
    e.bend=i-(group.length-1)/2;e.parallel=i;
  });
  // Keep the website's rank channels, routing diagonals around labels and
  // neighboring nodes. Custom positions use direct routes with detours.
  const u=pos.dir==='LR'?'x':'y',v=u==='x'?'y':'x',half=r=>r[u==='x'?'w':'h']/2;
  const nativeLabels=es.map(e=>({x:pos.edges[e.i].x,y:pos.edges[e.i].y,w:e.w,h:e.h}));
  const rects=ns.concat(nativeLabels),ranks=new Map();
  for(const r of rects) ranks.set(r[u],Math.max(ranks.get(r[u])||0,half(r)));
  function directed(e) {
    if (manual.has(e.a)||manual.has(e.b)) return null;
    const a=ns[e.a],b=ns[e.b],raw=pos.edges[e.i].points.slice(1,-1);
    if(!raw.length) raw.push(mix(a,b,.5));
    const label=nativeLabels[e.i],seq=[a,...raw,b],path=[];
    for(let j=1;j<seq.length;j++){
      const p=seq[j-1],q=seq[j],dir=Math.sign(q[u]-p[u]);
      if(dir && a!==b && rects.some(r=>r!==a&&r!==b&&r!==label&&hit(p,q,r,5))){
        const du=(ranks.get(p[u])||0)+6,dv=(ranks.get(q[u])||0)+6;
        if(du+dv<Math.abs(q[u]-p[u])){
          const slope=Math.sign(q[v]-p[v]);
          path.push({[u]:p[u]+dir*du,[v]:p[v]+(p===a?12*slope:0)},
                    {[u]:q[u]-dir*dv,[v]:q[v]-(q===b?12*slope:0)});
        }
      }
      if(j<seq.length-1) path.push(q);
    }
    path.unshift(clip(a,path[0],1));
    path.push(clip(b,path.at(-1),2));
    for(let j=1;j<path.length;j++)
      if(ns.some(n=>n!==a&&n!==b&&hit(path[j-1],path[j],n,2))) return null;
    return path;
  }
  let ordered=es.slice().sort((a,b)=>dist(ns[a.a],ns[a.b])-dist(ns[b.a],ns[b.b]));
  // A clear rank drawing is kept as it stands. For crossings, consider
  // simpler routes, then compare an alternative placement retaining a
  // preference for forward flow. All arrows retain the original endpoints.
  function loadRoutes(native) {
    segments.length=0;
    ordered.sort((a,b)=>dist(ns[a.a],ns[a.b])-dist(ns[b.a],ns[b.b])||a.i-b.i);
    for (const e of ordered) {
      e.path=native?directed(e):null;
      e.native=!!e.path;
      if(!e.native) e.path=route(e);
      for (let i=1;i<e.path.length;i++) segments.push([e.path[i-1],e.path[i],e]);
    }
  }
  function rebuild() {
    segments.length=0;
    for (const e of es) for(let j=1;j<e.path.length;j++) segments.push([e.path[j-1],e.path[j],e]);
  }
  function crossings(p,e,limit=Infinity) {
    let count=0;
    for(let k=1;k<p.length;k++) {
      const a=p[k-1],b=p[k],left=Math.min(a.x,b.x),right=Math.max(a.x,b.x),
        top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y);
      for(let i=0;i<segments.length;i++){
        const seg=segments[i],c=seg[0],d=seg[1];
        if (seg[2]===e || c.x<left&&d.x<left || c.x>right&&d.x>right ||
            c.y<top&&d.y<top || c.y>bottom&&d.y>bottom) continue;
        // Penalize touches and shared runs as well as proper crossings.
        if(orient(a,b,c)*orient(a,b,d)<=0 && orient(c,d,a)*orient(c,d,b)<=0)
          if(++count>=limit) return count;
      }
    }
    return count;
  }
  function improve() {
    // Reroute the most obstructed links first. Each accepted local change
    // reduces the collision count, with clearances for nodes and arrows.
    for(let pass=0;pass<3;pass++) {
      const queue=es.map(e=>[e,crossings(e.path,e)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
      if(!queue.length) return 0;
      let changed=false;
      for(const [e] of queue) {
        const a=ns[e.a],b=ns[e.b],d=dist(a,b);
        let score=crossings(e.path,e);
        if(!score || d<1)continue;
        let path=null;
        const dx=(b.x-a.x)/d,dy=(b.y-a.y)/d;
        function tryVia(via) {
          const candidate=[clip(a,via[0]||b,1),...via,clip(b,via.at(-1)||a,4)];
          for(let i=1;i<candidate.length;i++){
            const p=candidate[i-1],q=candidate[i];
            if(dist(p,q)<17) return;
            for(const n of ns)
              if((n!==a||i!==1)&&(n!==b||i!==candidate.length-1)&&hit(p,q,n,14)) return;
          }
          const n=crossings(candidate,e,score);
          if(n<score){score=n;path=candidate;}
        }
        tryVia([]);
        for(const offset of [50,-50,90,-90,145,-145,212,-212,295,-295,395,-395,524,-524]){
          if(!score)break;
          const p=t=>point(a.x+t*(b.x-a.x)-dy*offset,a.y+t*(b.y-a.y)+dx*offset);
          tryVia([p(.5)]);
          if(score && Math.abs(offset)>85) tryVia([p(.13),p(.87)]);
          if(score && d>360) tryVia([p(.28)]);
          if(score && d>360) tryVia([p(.72)]);
        }
        if(score && N<=25 && pass===0 && d>70){
          const candidate=detour(a,b,e);
          if(candidate && candidate.length<=7 && candidate.reduce((s,p,i)=>i?s+dist(p,candidate[i-1]):0,0)<d*2+240)
            tryVia(candidate.slice(1,-1));
        }
        if(path){e.path=path;e.native=false;changed=true;rebuild();}
      }
      if(!changed) break;
    }
    return es.reduce((sum,e)=>sum+crossings(e.path,e),0)/2;
  }
  function saveGeometry() {
    return {xy:ns.map(n=>point(n.x,n.y)),paths:es.map(e=>({path:e.path,native:e.native}))};
  }
  function restore(g) {
    ns.forEach((n,i)=>Object.assign(n,g.xy[i]));
    es.forEach((e,i)=>Object.assign(e,g.paths[i]));
    rebuild();
  }

  // Use short, well-separated edges and few intersections as competing
  // criteria in a bounded search. No claim of global optimality is made.
  // Key an optional starting grid by the entire directed topology.
  // A hint has no effect on entity identity, relation semantics or text.
  function gridKey() {return pos.dir+N+':'+es.map(e=>e.a.toString(36)+'.'+e.b.toString(36)).join(',');}
  const layouts=/*tuned*/{"LR10:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5":[0,4,3,1,6,5,2,3,11,9,4,7,10],"LR12:0.1,0.2,0.3,3.1,3.2,1.2,4.1,4.5,4.6,6.1,6.5,1.5,2.5,0.4,3.6,1.7,1.8,0.9,2.a,3.b,4.9,5.a,6.b":[2,5,4,17,11,13,12,5,1,6,16,10,15,8,7],"LR14:0.1,2.0,3.2,3.4,3.5,3.6,7.0,7.2,8.7,8.4,8.5,8.6,8.3,1.9,0.a,2.b,3.c,3.d,7.b,8.c,8.d":[0,5,5,13,14,2,0,15,6,10,12,11,9,18,7,1,5],"LR15:0.1,2.0,2.3,3.1,3.4,5.6,7.5,7.8,8.6,8.4,0.5,1.6,3.8,2.7,0.9,1.a,2.b,3.c,4.d,4.e,5.9,6.a,7.b,8.c":[0,5,3,1,2,0,4,13,6,7,10,12,11,3,5,8,14,9],"LR16:0.1,1.2,0.3,0.4,0.5,4.6,5.7,4.3,3.8,9.8,5.9,a.b,b.c,a.d,8.d,d.5,1.b,0.a,2.e,c.f":[0,6,5,12,6,0,19,18,26,24,27,20,21,13,7,8,14,1,9],"LR17:0.1,0.2,2.3,1.4,1.5,1.6,4.7,7.8,7.9,6.a,a.b,a.c,1.d,4.e,5.f,6.g,e.d,f.d,g.d":[0,5,4,6,7,11,15,1,2,12,5,10,0,17,16,18,9,3,8,13],"LR17:0.1,0.2,2.3,3.1,3.4,5.1,5.6,6.7,7.1,7.3,7.4,7.8,9.8,0.a,a.9,4.b,5.b,1.c,0.d,2.e,3.c,4.f,5.d,6.e,7.c,8.c,9.c,a.e,b.g":[4,5,4,1,7,0,2,3,15,16,8,13,17,11,18,12,5,10,4,19],"LR17:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5,0.a,1.b,2.b,3.c,4.b,5.c,6.d,7.e,8.f,9.g":[3,5,4,1,12,8,11,16,6,7,14,17,3,2,13,5,9,19,18,4],"LR17:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f":[0,6,5,16,17,23,22,29,10,3,9,8,13,20,2,7,1,15,21,14],"LR18:0.1,2.1,3.1,3.4,3.2,5.6,7.6,7.1,7.4,8.5,9.8,9.7,9.a,a.2,1.b,0.c,2.d,3.e,4.b,6.b,5.c,7.f,8.g,9.h,a.f":[1,6,5,8,14,7,13,19,16,15,20,22,27,25,9,10,1,12,26,23,28],"LR18:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8":[0,5,4,14,9,13,18,19,4,1,2,11,7,17,5,6,10,8,3,12,16],"LR19:0.1,0.2,0.3,4.1,5.2,1.6,6.3,0.7,8.7,9.7,a.9,7.b,0.c,1.c,2.c,3.c,4.d,5.d,6.e,7.c,8.d,9.f,9.g,a.h,b.i":[1,5,4,17,9,7,18,3,8,14,12,6,11,10,0,13,2,19,15,16,5,1],"LR19:0.1,1.2,0.3,0.4,0.5,4.6,5.7,4.3,3.8,9.8,5.9,0.a,1.b,2.c,3.d,4.e,5.e,6.f,7.f,8.g,9.h,2.i":[0,6,4,7,12,6,21,14,2,15,9,16,4,19,13,0,22,8,10,17,5,1],"LR19:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h":[0,6,4,16,21,22,17,11,9,8,7,13,12,6,14,20,15,2,1,0,19,18],"LR21:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k":[0,6,6,4,9,3,2,1,10,15,16,21,33,27,14,19,8,22,17,28,20,26,0,7],"LR22:0.1,0.2,2.3,1.4,1.5,4.6,5.7,5.8,8.9,9.2,9.a,9.b,9.c,6.a,6.b,6.c,1.8,a.b,a.c,b.c,0.d,1.e,2.f,3.g,4.h,5.i,6.d,8.j,9.k,a.l,b.l,c.l":[2,6,4,8,7,15,22,1,13,3,19,14,10,4,17,5,2,6,16,23,0,20,21,9,11],"LR24:0.1,0.2,1.3,2.4,2.5,0.4,4.6,6.7,6.8,3.7,3.8,7.8,9.0,9.a,6.a,a.b,c.b,0.d,1.e,2.f,3.g,4.h,6.i,7.j,8.j,9.g,a.k,b.l,c.m,c.n":[1,7,5,14,21,2,29,8,10,24,23,31,16,17,11,12,15,28,3,22,9,25,30,18,19,5,13],"LR24:0.1,1.2,0.3,0.4,0.5,4.6,5.7,4.3,3.8,9.8,5.9,a.b,b.c,a.d,8.d,d.5,1.b,0.a,0.e,1.f,2.g,3.h,4.i,5.i,6.j,7.j,8.k,9.l,a.e,b.f,c.g,d.h,2.m,c.n":[2,7,5,7,21,22,9,15,10,17,18,11,12,0,28,30,3,1,29,23,2,16,25,4,13,14,31],"LR25:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,0.h,1.i,2.j,3.k,4.h,5.i,6.l,7.m,8.n,8.o,b.n,b.o,e.l,f.m,g.n,g.o":[1,6,5,16,22,4,10,17,26,21,0,14,19,13,8,3,9,25,18,12,23,27,5,11,20,6,7,2],"LR25:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o":[0,7,4,27,26,19,11,10,25,24,16,15,9,8,22,21,23,18,17,2,7,14,13,12,5,4,6,3],"LR26:0.1,0.2,0.3,1.4,1.5,5.6,5.7,8.9,a.8,9.b,8.b,b.a,b.c,9.d,e.9,1.e,1.d,4.d,3.b,2.c,0.f,1.f,2.f,3.g,4.h,5.i,9.j,8.k,a.l,b.m,c.n,d.o,e.p":[1,6,5,18,0,19,20,1,7,6,14,16,10,22,15,25,3,9,12,26,2,13,11,17,28,21,24,4,8],"LR26:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5,1.a,3.b,3.c,d.4,b.e,c.f,d.g,4.g,5.h,a.e,a.f,a.g,a.h,e.a,e.f,f.g,g.h,h.a,2.i,i.e,6.j,j.h,3.k,e.k,f.k,a.l,e.m,f.n,g.o,h.p":[10,7,6,14,8,7,22,29,15,2,0,36,1,18,16,30,31,17,24,25,19,9,3,23,11,10,26,32,12],"LR26:0.1,1.2,1.3,1.4,2.3,3.4,3.4,5.2,6.4,7.5,8.6,7.9,8.a,3.b,3.c,d.b,d.c,e.b,f.c,b.c,e.f,1.g,0.h,2.i,3.j,4.k,5.l,6.l,7.m,8.m,b.n,c.n,d.o,e.p,f.p":[1,7,4,21,15,16,17,10,14,2,7,3,0,5,11,19,18,12,13,9,22,23,24,4,8,1,27,25,6],"LR27:0.1,0.2,2.3,1.4,1.5,1.6,4.7,7.8,7.9,6.a,a.b,a.c,1.d,4.e,5.f,6.g,e.d,f.d,g.d,1.h,0.i,2.j,4.k,5.l,6.m,7.j,a.j,d.n,e.o,f.p,g.q":[0,7,6,16,24,10,11,8,23,25,2,9,1,19,13,20,30,29,22,31,18,17,3,7,15,26,38,37,21,32],"LR27:0.1,1.2,2.3,3.4,5.6,3.7,6.7,8.6,8.9,8.a,1.5,2.6,8.2,1.b,b.c,b.d,c.e,c.f,d.e,5.d,g.h,g.i,g.b,g.d,1.j,j.k,j.l,k.m,k.n,l.m,5.l,o.p,o.q,o.j,o.l":[3,6,5,9,14,8,3,4,7,1,2,6,12,0,20,27,19,26,28,18,25,24,15,17,21,23,11,16,22,10],"LR27:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,0.i,1.j,2.k,3.l,4.i,5.j,6.m,7.n,8.o,8.p,b.o,b.p,e.m,f.n,g.o,g.p,h.q":[4,7,4,11,26,19,12,13,10,2,8,16,23,24,14,21,7,4,1,25,15,5,18,27,20,3,0,17,22,9],"LR28:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,0.j,1.k,2.l,3.m,4.j,5.k,6.n,7.o,8.p,8.q,b.p,b.q,e.n,f.o,g.p,g.q,h.r,i.r":[2,7,6,3,9,2,4,11,17,25,26,22,28,36,31,38,24,33,27,29,15,14,10,16,1,5,32,20,23,30,8],"LR29:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0":[0,7,5,26,27,20,32,33,17,9,16,2,1,0,10,18,11,15,23,8,4,3,24,31,30,29,22,28,19,12,13,25],"LR30:0.1,1.2,0.3,0.4,0.5,4.6,5.7,4.3,3.8,9.8,5.9,a.b,b.c,a.d,8.d,d.5,1.b,0.a,a.e,f.g,f.e,e.9,e.h,h.8,i.h,9.h,0.j,1.k,2.l,3.m,4.n,5.n,6.o,7.o,8.p,9.q,a.j,b.k,c.l,d.m,e.m,f.n,g.o,h.q,i.r,2.s,c.t":[7,7,5,0,21,22,1,5,3,13,4,17,11,15,29,30,9,25,27,20,18,26,7,28,23,8,6,12,10,19,33,14,31],"LR30:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t":[1,8,4,22,21,13,14,7,30,27,26,18,10,19,25,24,16,29,28,11,17,9,6,5,3,1,0,2,4,12,20,23,15],"LR31:0.1,0.2,3.0,4.3,1.2,5.6,6.1,7.2,8.4,9.4,4.a,a.b,a.c,d.e,d.8,d.9,f.d,f.g,g.h,0.i,1.i,2.i,3.j,4.k,6.l,5.m,7.n,8.o,9.p,a.q,d.r,d.s,e.t,f.u,g.q":[0,7,5,18,32,26,19,17,30,31,27,16,9,11,12,4,8,21,7,1,0,25,20,23,24,29,34,22,10,3,15,2,28,14],"LR31:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,1.m,0.n,2.o,3.p,4.q,5.r,6.s,7.t,a.q,b.r,c.s,d.t,g.q,h.r,i.s,j.t,1.u":[8,8,4,8,17,10,19,25,26,28,29,27,30,2,4,13,22,23,31,1,3,5,6,14,7,18,0,11,20,9,12,21,15,16],"LR32:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,m.n,m.o,6.o,p.q,p.r,c.r,s.t,s.u,i.u,1.v":[2,8,6,40,16,25,19,17,18,11,14,22,15,24,32,33,26,44,27,0,1,3,12,13,4,28,29,20,42,43,34,9,10,2,8],"LR32:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,0.l,1.m,2.n,3.o,4.l,5.m,6.p,7.q,8.r,8.s,b.r,b.s,e.p,f.q,g.r,g.s,h.t,i.t,j.u,k.v":[3,8,6,29,36,37,30,22,20,27,11,33,24,26,9,1,2,18,10,25,41,32,23,38,21,28,45,31,19,3,17,16,40,15,46],"LR35:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t,a.u,v.3,v.k,w.v,w.x,w.y":[1,7,5,13,6,5,19,12,34,30,23,22,29,21,16,8,9,31,24,28,15,14,11,26,18,10,3,4,2,1,0,20,27,7,33,25,32,17],"LR37:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5,1.a,3.b,3.c,d.4,b.e,c.f,d.g,4.g,5.h,a.e,a.f,a.g,a.h,e.a,e.f,f.g,g.h,h.a,2.i,i.e,6.j,j.h,3.k,e.k,f.k,0.l,1.m,2.m,3.n,4.m,5.n,6.o,7.p,8.q,9.r,a.s,b.n,c.n,d.n,e.t,f.u,g.t,h.s,i.v,j.v,k.v,a.w,e.x,f.y,g.z,h.10":[34,8,5,16,17,32,1,9,18,25,36,10,33,19,4,5,11,13,6,27,20,37,34,7,0,8,3,26,30,2,24,21,29,14,38,12,22,15,35,28],"LR37:0.1,1.2,2.3,3.4,5.6,3.7,6.7,8.6,8.9,8.a,1.5,2.6,8.2,1.b,b.c,b.d,c.e,c.f,d.e,5.d,g.h,g.i,g.b,g.d,1.j,j.k,j.l,k.m,k.n,l.m,5.l,o.p,o.q,o.j,o.l,0.r,1.s,2.t,3.u,4.v,5.w,6.x,7.y,8.z,b.t,c.u,d.x,e.y,f.10,g.z,j.t,k.u,l.x,m.y,n.v,o.z":[21,8,5,1,17,27,30,22,18,19,21,35,37,34,10,13,11,20,6,3,12,4,33,39,36,38,23,32,24,25,2,16,26,31,15,9,28,29,8,7],"LR39:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,0.s,1.t,2.u,3.v,4.s,5.t,6.w,7.x,8.y,8.z,b.y,b.z,e.w,f.x,g.y,g.z,h.10,i.10,j.11,k.12,l.w,m.y,m.z,p.w,q.y":[10,7,6,26,33,19,12,13,40,38,39,28,21,30,35,37,36,24,31,22,7,0,10,11,9,15,8,2,17,16,18,27,34,20,5,23,32,14,29,1,3,4],"LR41:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,0.t,1.u,2.v,3.w,4.t,5.u,6.x,7.y,8.z,8.10,b.z,b.10,e.x,f.y,g.z,g.10,h.11,i.11,j.12,k.13,l.x,m.z,m.10,p.x,q.z,s.14":[16,8,6,22,31,30,14,7,35,27,43,17,34,25,9,3,10,26,42,32,19,18,13,5,12,8,1,0,36,40,33,38,15,39,29,6,28,44,24,16,11,20,4,46],"LR43:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t,0.u,1.v,2.w,3.x,4.u,5.v,6.y,7.z,8.10,8.11,b.10,b.11,e.y,f.z,g.10,g.11,h.12,i.12,j.13,k.14,l.y,m.10,m.11,p.y,q.10,s.15,t.16":[11,9,7,41,40,49,59,51,23,3,4,19,21,20,9,0,1,12,13,11,28,18,56,60,57,37,36,46,39,38,48,33,24,42,31,58,50,30,14,29,10,27,47,61,34,16],"LR44:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t,a.u,0.v,1.w,2.x,3.y,4.v,5.w,6.z,7.10,8.11,8.12,b.11,b.12,e.z,f.10,g.11,g.12,h.13,i.13,j.14,k.15,l.z,m.11,m.12,p.z,q.11,s.16,t.17":[15,9,5,25,34,33,15,23,42,40,30,37,38,29,10,9,18,41,22,39,28,36,6,5,4,1,0,2,13,12,3,26,35,20,24,43,32,16,31,21,11,19,27,8,14,17,44],"LR45:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,1.m,1.n,1.o,m.p,n.q,o.p,o.q,p.r,q.s,t.4,t.5,t.u,t.v,u.o,w.a,w.b,w.x,w.y,x.o,z.g,z.h,z.10,z.11,10.o,1.12,o.13,r.14,s.15,u.16,x.17,10.18":[13,9,7,28,37,12,13,30,22,23,33,42,24,19,11,14,34,44,35,27,3,5,6,7,15,47,45,46,48,55,50,58,40,49,41,9,36,18,0,10,1,38,56,51,60,59,54,2],"LR45:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,m.n,m.o,6.o,p.q,p.r,c.r,s.t,s.u,i.u,1.v,0.w,2.x,3.y,4.z,5.10,6.11,7.12,a.z,b.10,c.11,d.12,g.z,h.10,i.11,j.12,m.13,n.14,o.15,p.13,q.16,r.15,s.13,t.17,u.15,1.18":[14,9,5,27,9,29,38,18,37,41,31,40,39,10,20,22,12,4,3,11,21,23,33,42,43,17,26,44,5,6,14,15,25,24,0,36,28,30,2,19,32,13,7,35,34,8,16,1],"LR48:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5,1.a,3.b,3.c,d.4,b.e,c.f,d.g,4.g,5.h,a.e,a.f,a.g,a.h,e.a,e.f,f.g,g.h,h.a,2.i,i.e,6.j,j.h,3.k,e.k,f.k,l.b,m.c,n.3,o.d,p.5,q.5,0.r,1.s,2.s,3.t,4.s,5.t,6.u,7.v,8.w,9.x,a.y,b.t,c.t,d.t,e.z,f.10,g.z,h.y,i.11,j.11,k.11,l.12,m.13,n.14,o.12,p.13,q.14,a.15,e.16,f.17,g.18,h.19,m.1a,p.1b":[60,8,6,18,17,0,28,26,27,19,1,44,11,23,36,47,45,22,15,31,29,5,20,4,35,42,24,43,25,32,10,8,37,12,9,46,2,39,13,6,3,34,41,40,7,21,14,30,38,33,16],"LR48:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t,a.u,v.3,v.k,w.v,w.x,w.y,0.z,1.10,2.11,3.12,4.z,5.10,6.13,7.14,8.15,8.16,b.15,b.16,e.13,f.14,g.15,g.16,h.17,i.17,j.18,k.19,l.13,m.15,m.16,p.13,q.15,s.1a,t.1b,v.13,w.15,w.16":[20,9,7,25,33,15,16,26,50,38,47,46,37,36,28,20,29,30,48,27,55,54,24,14,23,21,31,39,12,11,3,34,52,45,13,10,1,9,35,41,6,17,22,57,19,18,56,32,5,43,53],"LR56:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,1.m,1.n,1.o,m.p,n.q,o.p,o.q,p.r,q.s,t.4,t.5,t.u,t.v,u.o,w.a,w.b,w.x,w.y,x.o,z.g,z.h,z.10,z.11,10.o,1.12,0.13,2.14,3.15,4.16,5.17,6.18,7.19,a.16,b.17,c.18,d.19,g.16,h.17,i.18,j.19,m.12,n.12,o.1a,p.1a,q.1a,r.1b,s.1b,t.19,u.1c,w.19,x.1c,z.19,10.1c,1.1d,o.1e,r.1f,s.1g,u.1h,x.1i,10.1j":[41,10,6,10,40,21,5,31,11,16,17,7,6,42,43,27,36,34,37,22,23,14,25,15,3,50,1,47,58,8,49,19,41,54,51,44,55,45,33,38,24,30,0,12,4,32,13,26,35,48,29,56,20,46,59,9,53,57,39],"TB10:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5":[0,4,5,2,5,6,1,0,8,7,10,4,11],"TB12:0.1,0.2,0.3,3.1,3.2,1.2,4.1,4.5,4.6,6.1,6.5,1.5,2.5,0.4,3.6,1.7,1.8,0.9,2.a,3.b,4.9,5.a,6.b":[2,3,4,0,4,6,3,8,7,11,1,5,2,10,9],"TB13:0.1,0.2,2.3,3.1,3.4,5.1,5.6,6.7,7.1,7.3,7.4,7.8,1.9,0.a,2.b,3.9,4.c,5.a,6.b,7.9,8.9":[1,3,5,0,6,2,8,11,3,4,7,13,10,1,5,14],"TB14:0.1,0.2,0.3,1.3,1.4,0.5,1.6,0.7,7.3,1.8,8.3,7.8,0.9,0.a,1.9,1.a,2.b,3.b,4.b,5.b,6.b,7.c,7.9,8.d,8.9":[1,4,6,10,2,16,8,14,15,18,5,1,6,7,13,9,0],"TB14:0.1,2.0,3.2,3.4,3.5,3.6,7.0,7.2,8.7,8.4,8.5,8.6,8.3,1.9,0.a,2.b,3.c,3.d,7.b,8.c,8.d":[0,4,4,6,2,10,5,13,8,0,14,12,1,7,15,4,9],"TB15:0.1,2.0,2.3,3.1,3.4,5.6,7.5,7.8,8.6,8.4,0.5,1.6,3.8,2.7,0.9,1.a,2.b,3.c,4.d,4.e,5.9,6.a,7.b,8.c":[0,3,5,3,7,0,6,9,5,8,2,14,4,11,1,10,13,12],"TB17:0.1,0.2,2.3,1.4,1.5,1.6,4.7,7.8,7.9,6.a,a.b,a.c,1.d,4.e,5.f,6.g,e.d,f.d,g.d":[0,4,7,4,9,5,1,13,6,11,17,21,16,19,22,23,14,18,10,15],"TB17:0.1,0.2,2.3,3.1,3.4,5.1,5.6,6.7,7.1,7.3,7.4,7.8,9.8,0.a,a.9,4.b,5.b,1.c,0.d,2.e,3.c,4.f,5.d,6.e,7.c,8.c,9.c,a.e,b.g":[3,3,6,4,6,3,9,13,0,2,14,11,8,7,12,10,1,5,16,15],"TB17:0.1,0.2,2.3,3.4,2.5,5.6,4.6,0.7,7.1,7.8,8.2,8.9,9.6,9.3,1.a,0.b,2.c,3.d,3.e,4.f,5.g,6.f,7.b,8.c,9.d,9.e":[0,4,7,8,4,12,14,18,17,19,5,10,7,1,9,13,11,15,22,21],"TB17:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5,0.a,1.b,2.b,3.c,4.b,5.c,6.d,7.e,8.f,9.g":[2,4,5,8,9,10,1,2,5,12,14,3,13,4,6,0,16,18,7,17],"TB17:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f":[0,4,7,9,14,13,12,16,8,5,4,7,15,6,2,3,1,10,0,11],"TB18:0.1,1.2,1.3,1.4,2.3,3.4,3.4,5.2,6.4,7.5,8.6,7.9,8.a,1.b,0.c,2.d,3.e,4.f,5.g,6.g,7.h,8.h":[0,5,6,21,22,11,17,23,7,13,3,9,4,14,27,25,16,18,24,12,8],"TB18:0.1,2.1,3.1,3.4,3.2,5.6,7.6,7.1,7.4,8.5,9.8,9.7,9.a,a.2,1.b,0.c,2.d,3.e,4.b,6.b,5.c,7.f,8.g,9.h,a.f":[1,5,6,11,12,6,7,8,22,17,13,23,19,9,16,21,5,2,14,28,24],"TB18:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8":[0,4,5,17,18,14,11,15,12,5,8,6,7,2,9,13,10,0,4,3,1],"TB19:0.1,0.2,0.3,4.1,5.2,1.6,6.3,0.7,8.7,9.7,a.9,7.b,0.c,1.c,2.c,3.c,4.d,5.d,6.e,7.c,8.d,9.f,9.g,a.h,b.i":[1,4,5,8,18,14,12,19,15,17,9,10,6,2,5,13,11,16,7,3,1,4],"TB19:0.1,1.2,0.3,0.4,0.5,4.6,5.7,4.3,3.8,9.8,5.9,0.a,1.b,2.c,3.d,4.e,5.e,6.f,7.f,8.g,9.h,2.i":[0,4,5,11,15,14,9,10,1,6,2,8,4,7,19,18,13,5,3,12,0,17],"TB21:0.1,1.2,0.3,0.4,0.5,4.6,5.7,4.3,3.8,9.8,5.9,a.b,b.c,a.d,8.d,d.5,1.b,0.a,a.e,f.g,f.e,e.9,e.h,h.8,i.h,9.h,2.j,c.k":[1,5,7,2,1,0,14,8,17,9,16,18,23,12,7,6,13,22,27,26,28,29,5,11],"TB22:0.1,0.2,2.3,1.4,1.5,4.6,5.7,5.8,8.9,9.2,9.a,9.b,9.c,6.a,6.b,6.c,1.8,a.b,a.c,b.c,0.d,1.e,2.f,3.g,4.h,5.i,6.d,8.j,9.k,a.l,b.l,c.l":[2,4,6,10,7,14,13,4,2,8,6,3,19,16,17,20,9,11,15,18,0,5,1,23,12],"TB24:0.1,1.2,0.3,0.4,0.5,4.6,5.7,4.3,3.8,9.8,5.9,a.b,b.c,a.d,8.d,d.5,1.b,0.a,0.e,1.f,2.g,3.h,4.i,5.i,6.j,7.j,8.k,9.l,a.e,b.f,c.g,d.h,2.m,c.n":[2,5,7,1,3,8,11,7,16,17,22,21,26,0,4,14,15,5,9,13,10,12,23,20,31,2,19],"TB25:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,0.h,1.i,2.j,3.k,4.h,5.i,6.l,7.m,8.n,8.o,b.n,b.o,e.l,f.m,g.n,g.o":[1,5,8,21,22,27,26,25,15,7,1,13,23,18,8,3,4,11,6,19,20,16,32,31,12,5,9,14],"TB26:0.1,0.2,0.3,1.4,1.5,5.6,5.7,8.9,a.8,9.b,8.b,b.a,b.c,9.d,e.9,1.e,1.d,4.d,3.b,2.c,0.f,1.f,2.f,3.g,4.h,5.i,9.j,8.k,a.l,b.m,c.n,d.o,e.p":[0,5,6,8,2,9,18,1,7,12,13,21,16,26,22,23,6,10,3,17,0,11,20,25,27,28,24,5,15],"TB26:0.1,0.2,0.3,4.1,5.2,1.6,6.3,0.7,8.7,9.7,a.9,7.b,b.c,d.c,d.e,d.f,g.f,g.h,h.i,h.j,b.k,l.k,l.e,l.m,n.m,n.o,o.i,o.p,c.k,b.c,b.k":[0,5,8,6,1,2,10,0,3,5,12,7,8,4,17,16,22,23,21,20,26,27,31,18,13,9,14,19,24],"TB26:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5,1.a,3.b,3.c,d.4,b.e,c.f,d.g,4.g,5.h,a.e,a.f,a.g,a.h,e.a,e.f,f.g,g.h,h.a,2.i,i.e,6.j,j.h,3.k,e.k,f.k,a.l,e.m,f.n,g.o,h.p":[12,5,6,0,1,2,6,21,11,4,3,20,9,19,7,16,26,13,17,27,23,8,24,12,18,14,22,25,28],"TB27:0.1,0.2,2.3,1.4,1.5,1.6,4.7,7.8,7.9,6.a,a.b,a.c,1.d,4.e,5.f,6.g,e.d,f.d,g.d,1.h,0.i,2.j,4.k,5.l,6.m,7.j,a.j,d.n,e.o,f.p,g.q":[2,4,7,13,9,16,20,21,4,10,25,26,24,14,15,18,3,19,1,6,8,12,17,22,0,11,7,23,2,5],"TB27:0.1,1.2,2.3,3.4,5.6,3.7,6.7,8.6,8.9,8.a,1.5,2.6,8.2,1.b,b.c,b.d,c.e,c.f,d.e,5.d,g.h,g.i,g.b,g.d,1.j,j.k,j.l,k.m,k.n,l.m,5.l,o.p,o.q,o.j,o.l":[2,5,8,3,2,10,15,20,7,11,16,6,1,5,14,19,13,18,24,8,9,4,12,22,17,23,21,27,28,32],"TB27:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,0.i,1.j,2.k,3.l,4.i,5.j,6.m,7.n,8.o,8.p,b.o,b.p,e.m,f.n,g.o,g.p,h.q":[3,4,7,16,17,21,25,24,8,10,5,11,7,2,14,18,13,0,4,3,19,20,12,22,26,1,9,6,15,23],"TB28:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r":[0,4,7,10,14,15,7,11,9,18,13,21,20,24,22,23,25,4,8,16,17,12,3,6,2,1,0,5,19,27,26],"TB30:0.1,1.2,0.3,0.4,0.5,4.6,5.7,4.3,3.8,9.8,5.9,a.b,b.c,a.d,8.d,d.5,1.b,0.a,a.e,f.g,f.e,e.9,e.h,h.8,i.h,9.h,0.j,1.k,2.l,3.m,4.n,5.n,6.o,7.o,8.p,9.q,a.j,b.k,c.l,d.m,e.m,f.n,g.o,h.q,i.r,2.s,c.t":[9,5,6,12,8,3,9,13,16,18,20,19,24,10,7,6,15,25,21,23,29,27,11,2,1,5,17,22,14,28,26,4,0],"TB31:0.1,0.2,3.0,4.3,1.2,5.6,6.1,7.2,8.4,9.4,4.a,a.b,a.c,d.e,d.8,d.9,f.d,f.g,g.h,0.i,1.i,2.i,3.j,4.k,6.l,5.m,7.n,8.o,9.p,a.q,d.r,d.s,e.t,f.u,g.q":[0,5,7,34,32,28,24,18,26,31,23,13,12,21,20,27,7,8,1,5,10,33,19,22,30,25,29,14,17,15,6,11,3,2],"TB31:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,1.m,0.n,2.o,3.p,4.q,5.r,6.s,7.t,a.q,b.r,c.s,d.t,g.q,h.r,i.s,j.t,1.u":[9,5,7,3,2,14,17,7,13,23,28,34,29,6,12,22,21,26,20,0,10,25,31,30,32,1,4,19,18,5,11,27,33,8],"TB31:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t,a.u":[0,5,7,28,29,23,18,27,26,16,20,11,17,6,10,15,0,22,21,12,5,1,14,13,8,3,4,2,24,19,9,33,32,7],"TB32:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,m.n,m.o,6.o,p.q,p.r,c.r,s.t,s.u,i.u,1.v":[2,5,7,5,0,2,16,3,7,12,8,9,13,10,11,21,22,17,24,1,6,26,32,34,33,14,19,18,23,28,27,25,30,31,15],"TB32:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,0.l,1.m,2.n,3.o,4.l,5.m,6.p,7.q,8.r,8.s,b.r,b.s,e.p,f.q,g.r,g.s,h.t,i.t,j.u,k.v":[4,5,7,33,31,27,23,29,30,15,5,11,14,12,7,1,2,25,10,13,16,17,18,24,34,26,32,28,20,6,8,3,21,22,19],"TB35:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t,a.u,v.3,v.k,w.v,w.x,w.y":[1,5,7,31,30,25,27,26,34,14,13,8,9,3,12,6,11,19,18,4,7,2,21,28,22,16,15,20,10,5,0,32,33,1,29,23,24,17],"TB36:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,0.p,1.q,2.r,3.s,4.p,5.q,6.t,7.u,8.v,8.w,b.v,b.w,e.t,f.u,g.v,g.w,h.x,i.x,j.y,k.z,l.t,m.v,m.w":[9,5,8,38,37,36,32,28,34,18,13,0,5,10,12,7,8,19,14,16,2,1,27,26,22,21,20,25,33,39,35,31,17,9,6,11,3,23,30],"TB37:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5,1.a,3.b,3.c,d.4,b.e,c.f,d.g,4.g,5.h,a.e,a.f,a.g,a.h,e.a,e.f,f.g,g.h,h.a,2.i,i.e,6.j,j.h,3.k,e.k,f.k,0.l,1.m,2.m,3.n,4.m,5.n,6.o,7.p,8.q,9.r,a.s,b.n,c.n,d.n,e.t,f.u,g.t,h.s,i.v,j.v,k.v,a.w,e.x,f.y,g.z,h.10":[29,6,7,8,15,19,5,10,9,13,24,3,7,27,17,29,16,32,34,22,21,31,18,41,14,20,11,12,30,2,6,26,37,35,36,33,38,40,28,23],"TB37:0.1,1.2,2.3,3.4,5.6,3.7,6.7,8.6,8.9,8.a,1.5,2.6,8.2,1.b,b.c,b.d,c.e,c.f,d.e,5.d,g.h,g.i,g.b,g.d,1.j,j.k,j.l,k.m,k.n,l.m,5.l,o.p,o.q,o.j,o.l,0.r,1.s,2.t,3.u,4.v,5.w,6.x,7.y,8.z,b.t,c.u,d.x,e.y,f.10,g.z,j.t,k.u,l.x,m.y,n.v,o.z":[20,5,8,11,12,13,28,36,16,18,33,24,29,34,8,23,17,22,38,9,14,19,10,25,20,30,31,0,5,1,15,7,3,27,35,21,26,32,4,37],"TB39:0.1,0.2,0.3,4.1,5.2,1.6,6.3,0.7,8.7,9.7,a.9,7.b,b.c,d.c,d.e,d.f,g.f,g.h,h.i,h.j,b.k,l.k,l.e,l.m,n.m,n.o,o.i,o.p,c.k,b.c,b.k,0.q,1.q,2.q,3.q,4.r,5.r,6.s,7.q,8.r,9.t,9.u,a.v,b.w,c.x,d.y,e.z,f.10,g.11,h.12,k.x,l.y,m.10,n.11,o.12":[2,6,7,7,1,9,13,2,3,6,15,5,16,10,29,28,26,38,32,25,27,20,22,34,39,36,24,19,18,8,4,12,17,23,11,35,40,33,37,31,30,21],"TB39:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,0.s,1.t,2.u,3.v,4.s,5.t,6.w,7.x,8.y,8.z,b.y,b.z,e.w,f.x,g.y,g.z,h.10,i.10,j.11,k.12,l.w,m.y,m.z,p.w,q.y":[12,5,8,32,31,26,30,36,33,28,23,13,8,14,3,2,0,34,18,9,24,19,20,15,16,1,6,5,21,11,12,38,37,27,35,22,17,7,4,29,25,10],"TB41:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,0.t,1.u,2.v,3.w,4.t,5.u,6.x,7.y,8.z,8.10,b.z,b.10,e.x,f.y,g.z,g.10,h.11,i.11,j.12,k.13,l.x,m.z,m.10,p.x,q.z,s.14":[12,6,7,34,35,33,31,37,28,22,23,10,7,8,4,11,5,21,16,9,20,15,24,25,18,0,1,6,26,12,13,40,39,29,27,38,19,17,2,3,14,30,32,41],"TB43:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t,0.u,1.v,2.w,3.x,4.u,5.v,6.y,7.z,8.10,8.11,b.10,b.11,e.y,f.z,g.10,g.11,h.12,i.12,j.13,k.14,l.y,m.10,m.11,p.y,q.10,s.15,t.16":[11,5,9,38,34,33,31,37,28,22,18,8,3,2,7,6,11,24,19,4,13,9,21,25,15,10,5,0,32,17,16,39,43,42,29,30,36,27,23,12,1,14,20,26,44,41],"TB45:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,1.m,1.n,1.o,m.p,n.q,o.p,o.q,p.r,q.s,t.4,t.5,t.u,t.v,u.o,w.a,w.b,w.x,w.y,x.o,z.g,z.h,z.10,z.11,10.o,1.12,o.13,r.14,s.15,u.16,x.17,10.18":[8,6,8,8,14,16,22,3,4,28,35,41,40,9,10,17,23,11,29,15,21,34,46,47,45,38,26,30,37,25,43,31,2,12,1,7,24,0,27,20,33,13,36,42,32,18,19,39],"TB45:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,m.n,m.o,6.o,p.q,p.r,c.r,s.t,s.u,i.u,1.v,0.w,2.x,3.y,4.z,5.10,6.11,7.12,a.z,b.10,c.11,d.12,g.z,h.10,i.11,j.12,m.13,n.14,o.15,p.13,q.16,r.15,s.13,t.17,u.15,1.18":[16,6,8,3,2,14,26,7,13,31,19,25,18,9,15,29,17,11,16,5,20,27,22,23,28,43,42,38,44,37,39,35,41,34,1,4,12,32,10,8,33,21,45,36,40,30,47,0],"TB48:0.1,1.2,1.3,1.4,1.5,1.6,0.2,2.7,0.3,0.4,4.8,0.5,0.6,6.9,3.4,4.5,1.a,3.b,3.c,d.4,b.e,c.f,d.g,4.g,5.h,a.e,a.f,a.g,a.h,e.a,e.f,f.g,g.h,h.a,2.i,i.e,6.j,j.h,3.k,e.k,f.k,l.b,m.c,n.3,o.d,p.5,q.5,0.r,1.s,2.s,3.t,4.s,5.t,6.u,7.v,8.w,9.x,a.y,b.t,c.t,d.t,e.z,f.10,g.z,h.y,i.11,j.11,k.11,l.12,m.13,n.14,o.12,p.13,q.14,a.15,e.16,f.17,g.18,h.19,m.1a,p.1b":[56,6,8,14,20,7,13,27,21,19,9,17,12,38,0,41,47,24,37,45,39,25,33,31,2,35,1,5,22,11,8,15,16,18,10,23,6,40,42,36,26,3,34,4,32,30,43,44,46,29,28],"TB48:1.0,2.0,2.1,3.0,3.4,3.2,5.0,6.5,7.6,8.6,8.9,8.a,b.6,b.c,b.d,b.8,e.5,f.e,e.6,g.e,g.9,g.a,g.8,7.f,h.8,i.8,i.h,j.3,3.k,l.j,l.k,m.l,m.n,m.o,p.2,q.p,q.r,s.0,s.t,a.u,v.3,v.k,w.v,w.x,w.y,0.z,1.10,2.11,3.12,4.z,5.10,6.13,7.14,8.15,8.16,b.15,b.16,e.13,f.14,g.15,g.16,h.17,i.17,j.18,k.19,l.13,m.15,m.16,p.13,q.15,s.1a,t.1b,v.13,w.15,w.16":[23,7,9,44,51,43,37,38,47,26,25,12,4,5,10,2,3,19,18,11,20,13,36,30,29,15,8,7,28,14,21,52,46,6,31,23,22,17,45,53,42,39,33,24,16,9,27,50,32,59,40],"TB56:0.1,1.2,2.3,1.4,4.5,2.5,3.6,5.6,7.6,7.8,7.9,1.a,a.b,2.b,3.c,b.c,d.c,d.e,d.f,1.g,g.h,2.h,3.i,h.i,j.i,j.k,j.l,1.m,1.n,1.o,m.p,n.q,o.p,o.q,p.r,q.s,t.4,t.5,t.u,t.v,u.o,w.a,w.b,w.x,w.y,x.o,z.g,z.h,z.10,z.11,10.o,1.12,0.13,2.14,3.15,4.16,5.17,6.18,7.19,a.16,b.17,c.18,d.19,g.16,h.17,i.18,j.19,m.12,n.12,o.1a,p.1a,q.1a,r.1b,s.1b,t.19,u.1c,w.19,x.1c,z.19,10.1c,1.1d,o.1e,r.1f,s.1g,u.1h,x.1i,10.1j":[44,7,8,1,4,28,35,15,21,42,45,52,38,2,0,49,44,51,50,10,23,29,30,31,37,12,20,33,40,41,46,54,22,26,8,6,34,5,18,25,17,13,9,14,36,16,7,43,24,47,53,27,3,32,39,55,19,48,11]}; // end tuned
  function alternate(seed,run) {
    const vertical=pos.dir==='TB',M=es.length;
    const extra=run>=5 && run%2===1 ? 1 : 0;
    const cols=Math.max(2,Math.round(Math.sqrt(N*(vertical?.7:1.42))))+extra,
      rows=Math.ceil(N/(cols-extra))+extra;
    const S=cols*rows;
    const slot=Array.from({length:S},(_,i)=>i),X=slot.map(i=>i%cols),Y=slot.map(i=>Math.floor(i/cols));
    const ff=vertical?Y:X;
    const nodesByRank=Array.from(ns.keys()).sort((i,j)=>ns[i][u]-ns[j][u]||ns[i][v]-ns[j][v]);
    const byFlow=slot.slice().sort((i,j)=>ff[i]-ff[j]||X[i]-X[j]||Y[i]-Y[j]);
    const loc=nodesByRank.concat(slot.slice(N)).reduce((list,k,i)=>{list[k]=byFlow[i];return list;},[]);
    const base=new Float64Array(S*S), sides=new Int8Array(S*S*S);
    for(let a=0;a<S;a++) for(let b=0;b<S;b++) {
      const dx=X[b]-X[a],dy=Y[b]-Y[a],d=dx*dx+dy*dy;
      const forward=ff[b]-ff[a];
      let cost=.48*d+(forward<0?1.25:forward===0?.46:0);
      for(let j=0;j<S;j++) {
        const x=X[j]-X[a],y=Y[j]-Y[a],q=x*dx+y*dy,s=dx*y-dy*x;
        sides[(a*S+b)*S+j]=Math.sign(s);
        if(q>0&&q<d&&s*s<.22*d) cost+=4.4;
      }
      base[a*S+b]=cost;
    }
    const A=es.map(e=>e.a),B=es.map(e=>e.b),adj=slot.map(()=>[]);
    es.forEach((e,i)=>{adj[e.a].push(i);if(e.b!==e.a)adj[e.b].push(i);});
    const marked=new Int32Array(M),touched=new Int32Array(M);
    let turn=1,length=0;
    const mark=i=>{if(marked[i]!==turn){marked[i]=turn;touched[length++]=i;}};
    function score() {
      let total=0;
      for(let n=0;n<length;n++) {
        const i=touched[n],a=loc[A[i]],b=loc[B[i]],ab=(a*S+b)*S;
        total+=base[a*S+b];
        for(let j=0;j<M;j++) {
          if(marked[j]===turn && j<=i) continue;
          const c=loc[A[j]],d=loc[B[j]];
          if(sides[ab+c]*sides[ab+d]>=0) continue;
          const cd=(c*S+d)*S;
          if(sides[cd+a]*sides[cd+b]<0) total+=14;
        }
      }
      return total;
    }
    for(let i=0;i<M;i++) mark(i);
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    let cost=score(),best=cost,plan=loc.slice();
    const tries=650+N*109;
    for(let step=0;step<tries;step++) {
      const i=Math.floor(rand()*N),j=Math.floor(rand()*S);
      if(i===j)continue;
      turn++;length=0;
      for(const k of adj[i])mark(k);
      for(const k of adj[j])mark(k);
      const old=score(),tmp=loc[i];
      loc[i]=loc[j];loc[j]=tmp;
      const delta=score()-old;
      if(delta<=0 || rand()<Math.exp(-delta/(13*(1-step/tries)**3+.0001))) {
        cost+=delta;
        if(cost<best){best=cost;plan=loc.slice();}
      }else {loc[j]=loc[i];loc[i]=tmp;}
    }
    place(cols,rows,plan);
  }
  function place(cols,rows,plan) {
    const X=plan.map(i=>i%cols),Y=plan.map(i=>Math.floor(i/cols));
    function center(axis,size,gap,slots) {
      const widths=Array(slots).fill(0);
      ns.forEach((n,i)=>{const s=axis[i];widths[s]=Math.max(widths[s],n[size]);});
      let offset=24;
      return widths.map(w=>{const c=offset+w/2;offset+=w+gap;return c;});
    }
    const xx=center(X,'w',136,cols),yy=center(Y,'h',105,rows);
    ns.forEach((n,i)=>{n.x=xx[X[i]];n.y=yy[Y[i]];});
  }
  if(options.optimize!==false && !pos.clean) {
    loadRoutes(true);
    let best=improve(),chosen=saveGeometry();
    // Offline search only supplies a candidate, then test its actual
    // routes at the current dimensions. For a new topology, or if font or
    // label changes degrade that candidate, do the normal interactive search.
    const row=best && layouts[gridKey()];
    const hint=row && row.length===N+3 ? row : null;
    if(hint) {
      const [,cols,rows,...plan]=hint;
      place(cols,rows,plan);
      loadRoutes(false);
      const next=improve();
      if(next<best){best=next;chosen=saveGeometry();}
    }
    if(best && (!hint || best>hint[0]) && N<=65 && es.length<=110) {
      ns.forEach((n,i)=>{n.x=pos.nodes[i].x;n.y=pos.nodes[i].y;});
      for(let run=0;run<(es.length<=18?15:N>35?3:5)&&best;run++) {
        alternate(73471+run*451591,run);
        loadRoutes(false);
        const next=improve();
        if(next<best) {best=next;chosen=saveGeometry();}
      }
    }
    // The SVG rounds point coordinates to hundredths. A segment that
    // narrowly misses another path's bend can therefore cross it twice in
    // the rendered image. Leave clearance for both rounded endpoints.
    if(!best&&N<=80&&es.length<=110){
      const bends=es.flatMap(e=>e.path.slice(1,-1).map(p=>[p,e]));
      for(const [a,b,e] of segments){
        const margin=.02*dist(a,b);
        if(bends.some(([p,o])=>e!==o&&Math.abs(orient(a,b,p))<margin&&
            (p.x-a.x)*(p.x-b.x)+(p.y-a.y)*(p.y-b.y)<0)){
          best=1;break;
        }
      }
    }
    // A planar embedding is a last resort when local optimization still
    // leaves crossings. Match the exact directed edges, irrespective of
    // the insertion order, and test the real shapes and links again.
    if(best&&N<=80){
      const graphKey=es.map(e=>ns[e.a].id+'>'+ns[e.b].id).sort().join('|');
      const planar=renderGraph.planarPositions?.[graphKey];
      if(planar&&ns.every(n=>Object.hasOwn(planar,n.id))){
        // Try tighter horizontal and vertical separation first. Reject
        // any candidate that loses room for nodes or their labels.
        for(const [sx,sy] of [[.68,.47],[.76,.55],[.8,.64],[.9,.71],[.95,.83],[1,1],[1.15,1.15],[1.35,1.35]]){
          ns.forEach(n=>{
            const [x,y]=planar[n.id];
            n.x=sx*(pos.dir==='TB'?y:x);
            n.y=sy*(pos.dir==='TB'?x:y);
          });
          if(ns.some((n,i)=>ns.slice(i+1).some(o=>Math.abs(n.x-o.x)<(n.w+o.w)/2+23&&
              Math.abs(n.y-o.y)<(n.h+o.h)/2+22)))continue;
          if(es.some(e=>{
            const a=ns[e.a],b=ns[e.b],p=clip(a,b,1),q=clip(b,a,4);
            return Math.abs(q.x-p.x)<e.w+18&&Math.abs(q.y-p.y)<e.h+26;
          }))continue;
          loadRoutes(false);
          const next=improve();
          if(next<best){best=next;chosen=saveGeometry();}
          if(!best)break;
        }
      }
    }
    pos.clean=chosen;
  }
  if(options.optimize===false) loadRoutes(true); else restore(pos.clean);
  for(let i=0;i<N;i++) {
    const n=ns[i],p=options.positions?.[n.id];
    if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(n.x!==p.x||n.y!==p.y)){
      n.x=p.x;n.y=p.y;manual.add(i);
    }
  }
  if(manual.size) {
    for(const e of es) {
      if(!manual.has(e.a)&&!manual.has(e.b)&&
         !e.path.some((p,j)=>j>0&&[...manual].some(i=>hit(e.path[j-1],p,ns[i],5)))) continue;
      e.path=route(e);e.native=false;
    }
    rebuild();
    improve();
  }
  ordered.sort((a,b)=>dist(ns[a.a],ns[a.b])-dist(ns[b.a],ns[b.b])||a.i-b.i);

  // Reserve text boxes independently of paths, preferring the midpoint,
  // then the longest visible segments. Don't cover another arrowhead.
  const labels=[];
  function overlaps(box,n) {
    const x=Math.abs(box.x-n.x)-box.w/2-6,y=Math.abs(box.y-n.y)-box.h/2-6;
    return shape(n)?Math.max(x,0)*2/n.w+Math.max(y,0)*2/n.h<1:x<n.w/2 && y<n.h/2;
  }
  for (const e of ordered) {
    let best=Infinity,chosen;
    const anchor=mix(e.path[0],e.path[e.path.length-1],.5);
    const box={w:e.w,h:e.h};
    function attempt(p,cost) {
      if (cost>=best) return;
      Object.assign(box,p);
      if (ns.some(n=>overlaps(box,n)) || labels.some(n=>overlaps(box,n))) return;
      const tip=e.path.at(-1);
      if (Math.abs(tip.x-box.x)<=box.w/2+11 && Math.abs(tip.y-box.y)<=box.h/2+11) return;
      for (const [a,b,other] of segments) {
        if (other!==e && hit(a,b,box,5)) return;
      }
      if (cost<best) {best=cost;chosen={...box};}
    }
    if(e.native) attempt(point(nativeLabels[e.i].x,nativeLabels[e.i].y),-1);
    for (let i=1;best>=0 && i<e.path.length;i++) {
      const a=e.path[i-1],b=e.path[i];
      const horizontal=Math.abs(b.y-a.y)<.5*Math.abs(b.x-a.x);
      for (const t of [.5,.38,.62,.25,.75,.13,.87]) {
        const p=mix(a,b,t),base=dist(p,anchor)*.06+Math.abs(t-.5)*11;
        const dy=box.h/2+4;
        for (const offset of [0,-dy,dy]) {
          const pref=horizontal?(offset<0?0:offset>0?2:6):(offset?9:0);
          attempt(point(p.x,p.y+offset),base+pref);
        }
        if (best===0) break;
      }
    }
    if (!chosen || best>45) {
      const center=e.path.length>2?e.path[Math.floor(e.path.length/2)]:anchor;
      for (let r=26;r<800 && (!chosen || r*.22<best);r+=19) {
        for (let i=0;i<16;i++) {
          const a=i*Math.PI/8;
          attempt(point(center.x+Math.sin(a)*r,center.y+Math.cos(a)*r),r*.22+6);
        }
      }
    }
    e.labelBox=chosen||{...box,...anchor};
    labels.push(e.labelBox);
  }
  const positions=Object.fromEntries(ns.map(n=>[n.id,point(n.x,n.y)]));
  const bounds=[...ns,...labels,...es.flatMap(e=>e.path.map(p=>({...p,w:0,h:0})))];
  if (!bounds.length) bounds.push({x:0,y:0,w:1,h:1});
  const x0=Math.floor(Math.min(...bounds.map(r=>r.x-r.w/2)))-24;
  const y0=Math.floor(Math.min(...bounds.map(r=>r.y-r.h/2)))-24;
  const width=Math.ceil(Math.max(...bounds.map(r=>r.x+r.w/2)))-x0+24;
  const height=Math.ceil(Math.max(...bounds.map(r=>r.y+r.h/2)))-y0+24;
  const out=['<svg xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Composed design pattern" width="'+width+'" height="'+height+'" viewBox="'+[x0,y0,width,height].join(' ')+'" font-family="'+font+'" text-anchor="middle">',
    '<title>CCO design pattern</title><desc>Rounded rectangles are classes, diamonds are instances and rectangles are literals. Red denotes BFO, blue denotes CCO, purple denotes examples and gray denotes external vocabulary.</desc>',
    '<rect x="'+x0+'" y="'+y0+'" width="'+width+'" height="'+height+'" fill="#fff"/>',
    '<style>[data-node]{cursor:pointer;outline:none}[data-node]:hover .node-shape,[data-node]:focus-visible .node-shape{stroke-width:3.4}[data-node]:focus-visible .node-ring{opacity:.65}</style>'];
  const selected=options.selected,near=new Set(),high=new Set(options.highlight||[]);
  const xy=p=>rnd(p.x)+','+rnd(p.y);
  const edgeTitle=e=>esc(ns[e.a].label+' → '+e.label+' → '+ns[e.b].label);
  function textLine(x,y,l,c) {
    return '<text x="'+rnd(x)+'" y="'+rnd(y+l.px*.34)+'" font-size="'+l.px+'" font-weight="'+l.bold+'" fill="'+c+'">'+esc(l.s)+'</text>';
  }
  for (const e of es) {
    const pts=e.path.slice(),tip=pts.pop(),prev=pts[pts.length-1],c=color[e.tone];
    const len=dist(prev,tip)||1,u=(tip.x-prev.x)/len,v=(tip.y-prev.y)/len;
    const base=point(tip.x-10*u,tip.y-10*v),left=point(base.x+4.5*v,base.y-4.5*u),right=point(base.x-4.5*v,base.y+4.5*u);
    const active=e.from===selected || e.to===selected;
    if (active) near.add(e.from===selected?e.to:e.from);
    const path=['M'+xy(pts[0])];
    pts.push(point(tip.x-8*u,tip.y-8*v));
    for (let i=1;i<pts.length-1;i++) {
      if(e.native){path.push('L'+xy(pts[i]));continue;}
      const a=pts[i-1],b=pts[i],d=pts[i+1];
      const p=mix(b,a,Math.min(.24,15/(dist(a,b)||1))),q=mix(b,d,Math.min(.24,15/(dist(b,d)||1)));
      path.push('L'+xy(p)+' Q'+xy(b)+' '+xy(q));
    }
    path.push('L'+xy(pts[pts.length-1]));
    out.push('<g data-arc="'+e.i+'"'+(active?' data-related="true"':'')+'><title>'+edgeTitle(e)+'</title><path stroke-linejoin="round" d="'+path.join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+(e.isType?1.45:1.95)+'"'+'/><path fill="'+c+'" d="M'+xy(left)+' L'+xy(tip)+' '+xy(right)+' Z"/></g>');
  }
  for (const e of es) {
    const {x,y,w,h}=e.labelBox;
    out.push('<g data-edge="'+e.i+'" data-tone="'+e.tone+'"'+(e.from===selected||e.to===selected?' data-related="true"':'')+'><title>'+edgeTitle(e)+'</title><rect x="'+rnd(x-w/2)+'" y="'+rnd(y-h/2)+'" width="'+w+'" height="'+h+'" rx="4" fill="#fff"/>');
    e.lines.forEach((l,i)=>out.push(textLine(x,y+(i-(e.lines.length-1)/2)*16,l,color[e.tone])));
    out.push('</g>');
  }
  for (const n of ns) {
    const {w,h}=n,c=color[n.tone],active=selected===n.id;
    const name=esc([n.label,n.sub,n.kind].filter(Boolean).join(' · '));
    const tag=shape(n)?'<polygon points="0,'+(-h/2)+' '+w/2+',0 0,'+h/2+' '+(-w/2)+',0"':'<rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" rx="'+(n.kind==='class'?13:0)+'"';
    out.push('<g data-node="'+esc(n.id)+'" data-kind="'+esc(n.kind)+'" data-tone="'+n.tone+'" role="button" tabindex="0" aria-label="'+name+'" aria-pressed="'+active+'"'+(n.anonymous?' data-anonymous="true"':'')+(near.has(n.id)?' data-related="true"':'')+(high.has(n.id)?' data-highlight="true"':'')+' transform="translate('+xy(n)+')"><title>'+name+'</title>',
      tag+' class="node-ring" fill="none" stroke="'+c+'" stroke-width="10"  opacity="'+(active?.16:high.has(n.id)?.1:0)+'"/>',
      tag+' class="node-shape" fill="'+fills[n.tone]+'" stroke="'+c+'" stroke-width="'+(active?2.6:1.9)+'" />');
    for (const l of n.lines) out.push(textLine(0,l.y,l,c));
    out.push('</g>');
  }
  out.push('</svg>');
  return {svg:out.join(''),width,height,positions,flow:pos.dir};
}
// Precomputed drawing coordinates for dense graphs
renderGraph.planarPositions={"ex:distanceReading>cco:ont00000669|ex:distanceReading>ex:gapLength|ex:endA>bfo:0000029|ex:endA>ex:endB|ex:endB>bfo:0000029|ex:gap>bfo:0000029|ex:gap>ex:endA|ex:gap>ex:endB|ex:gapCartridge>cco:ont00001003|ex:gapCartridge>ex:endB|ex:gapLength>cco:ont00000738|ex:gapLength>ex:gap|ex:gapModel>cco:ont00001045|ex:gapModel>ex:gapPistol|ex:gapPistol>cco:ont00000711|ex:gapPistol>ex:endA":{"ex:gap":[-521.9,305.3],"ex:endA":[998.6,773.3],"ex:endB":[403.1,-258.5],"ex:gapLength":[-958.8,61.0],"ex:distanceReading":[-1070.2,-394.3],"ex:gapModel":[251.6,399.0],"ex:gapPistol":[606.9,452.7],"ex:gapCartridge":[743.0,-370.7],"bfo:0000029":[877.3,-833.7],"cco:ont00000738":[-1261.3,356.3],"cco:ont00000669":[-1142.0,-816.3],"cco:ont00000711":[372.3,92.4],"cco:ont00001045":[-62.1,240.1],"cco:ont00001003":[763.4,-6.3]},"ex:distanceReading>cco:ont00000669|ex:distanceReading>ex:distanceRecord|ex:distanceReading>ex:gapLength|ex:distanceRecord>7.0|ex:distanceRecord>cco:ont00000253|ex:distanceRecord>cco:ont00001677|ex:endA>bfo:0000029|ex:endA>ex:endB|ex:endB>bfo:0000029|ex:gap>bfo:0000029|ex:gap>ex:endA|ex:gap>ex:endB|ex:gapCartridge>cco:ont00001003|ex:gapCartridge>ex:endB|ex:gapLength>cco:ont00000738|ex:gapLength>ex:gap|ex:gapModel>cco:ont00001045|ex:gapModel>ex:gapPistol|ex:gapNameField>\"McKenna\"|ex:gapNameField>cco:ont00000253|ex:gapOfficer>cco:ont00001017|ex:gapOfficer>cco:ont00001262|ex:gapOfficer>ex:gapRole|ex:gapOfficer>ex:measuringAct|ex:gapOfficer>ex:reportingAct|ex:gapOfficerName>cco:ont00000003|ex:gapOfficerName>ex:gapNameField|ex:gapOfficerName>ex:gapOfficer|ex:gapPistol>cco:ont00000711|ex:gapPistol>ex:endA|ex:gapRole>cco:ont00000984|ex:measuringAct>cco:ont00000345|ex:measuringAct>ex:distanceReading|ex:reportingAct>cco:ont00000151|ex:reportingAct>ex:distanceReading":{"ex:gap":[1304.0,-501.1],"ex:endA":[589.6,919.1],"ex:endB":[1496.7,216.1],"ex:gapLength":[734.4,-958.3],"ex:distanceReading":[5.7,-679.3],"ex:gapModel":[1389.2,853.0],"ex:gapPistol":[1046.3,787.0],"ex:gapCartridge":[1099.1,295.1],"ex:measuringAct":[-707.0,-11.7],"ex:reportingAct":[-928.9,-1329.6],"ex:distanceRecord":[-1.5,201.3],"cco:ont00001677":[-383.0,322.0],"7.0":[-198.7,-129.8],"ex:gapOfficer":[-1507.6,-475.3],"ex:gapRole":[-1002.5,-911.3],"ex:gapOfficerName":[-1619.0,355.5],"ex:gapNameField":[-1139.1,881.5],"\"McKenna\"":[-987.9,556.8],"bfo:0000029":[2083.4,1092.2],"cco:ont00000738":[868.5,-587.5],"cco:ont00000669":[382.8,-565.8],"cco:ont00000711":[1403.2,536.7],"cco:ont00001045":[1726.9,867.0],"cco:ont00001003":[1245.4,-18.9],"cco:ont00000345":[-528.3,-454.5],"cco:ont00000151":[-648.5,-898.4],"cco:ont00000253":[-470.1,769.9],"cco:ont00001262":[-868.5,-330.6],"cco:ont00001017":[-1938.5,-350.3],"cco:ont00000984":[-1096.8,-572.3],"cco:ont00000003":[-1349.3,121.8]},"ex:runFunction>cco:ont00001252|ex:runFunction>ex:runPropulsion|ex:runMotion>cco:ont00001133|ex:runMotion>ex:runFunction|ex:runMotion>ex:runSpeed|ex:runPropulsion>cco:ont00000096|ex:runPropulsion>ex:runMotion|ex:runPropulsion>ex:runSubmarine|ex:runRange>bfo:0000016|ex:runRange>ex:runSubmarine|ex:runSpeed>cco:ont00000830|ex:runSubmarine>cco:ont00000440|ex:runSubmarine>ex:runMotion|ex:runSubmarine>ex:runSubmerged|ex:runSubmerged>cco:ont00000819|ex:subConditionText>cco:ont00000853|ex:subConditionText>ex:runSubmerged|ex:subPerformance>cco:ont00000127|ex:subPerformance>ex:subPostureClause|ex:subPerformance>ex:subRangeClause|ex:subPerformance>ex:subSpeedClause|ex:subPostureClause>cco:ont00000965|ex:subPostureClause>ex:runMotion|ex:subRangeClause>cco:ont00000127|ex:subRangeClause>ex:runRange|ex:subRangeClause>ex:runSubmerged|ex:subRangeClause>ex:subConditionText|ex:subRangeClause>ex:subRangeField|ex:subRangeField>120.0|ex:subRangeField>cco:ont00000253|ex:subRangeField>cco:ont00001433|ex:subSpeedClause>cco:ont00000127|ex:subSpeedClause>ex:runSpeed":{"ex:subPerformance":[9.9,964.3],"ex:subRangeClause":[615.1,380.0],"ex:subSpeedClause":[-258.9,666.9],"ex:subPostureClause":[-783.2,691.8],"ex:subConditionText":[1118.3,342.1],"ex:subRangeField":[299.9,8.3],"cco:ont00001433":[192.2,-332.4],"120.0":[-100.8,-150.0],"ex:runPropulsion":[-609.8,-1035.8],"ex:runSubmarine":[316.8,-693.5],"ex:runFunction":[-1176.3,-713.0],"ex:runMotion":[-700.6,-164.3],"ex:runSpeed":[-555.1,339.4],"ex:runSubmerged":[1115.6,-147.6],"ex:runRange":[537.7,-309.7],"cco:ont00000127":[88.3,626.1],"cco:ont00000965":[-1045.0,1001.8],"cco:ont00000853":[1393.9,631.8],"cco:ont00000253":[93.8,280.9],"cco:ont00000440":[-121.5,-667.2],"cco:ont00000096":[-452.7,-731.0],"cco:ont00001252":[-845.2,-642.7],"cco:ont00001133":[-1136.3,-90.5],"cco:ont00000830":[-268.7,155.3],"cco:ont00000819":[1494.6,-339.0],"bfo:0000016":[777.6,-71.7]},"ex:linerCraft>cco:ont00000440|ex:linerModel>cco:ont00001045|ex:linerModel>ex:linerSystem|ex:linerModel>ex:partList|ex:linerName>cco:ont00000003|ex:linerName>ex:linerCraft|ex:linerSystem>cco:ont00000096|ex:linerSystem>ex:linerCraft|ex:motorAmount>cco:ont00000768|ex:motorAmount>ex:motors|ex:motorModel>cco:ont00001045|ex:motorModel>ex:motorOne|ex:motorModel>ex:motorTwo|ex:motorOne>cco:ont00000952|ex:motorOne>ex:motorTwo|ex:motorTwo>cco:ont00000952|ex:motors>bfo:0000027|ex:motors>ex:linerSystem|ex:motors>ex:motorOne|ex:motors>ex:motorTwo|ex:partList>cco:ont00000919|ex:partList>ex:motorAmount|ex:partList>ex:partName|ex:partList>ex:partSpec|ex:partName>cco:ont00001103|ex:partName>ex:motorModel|ex:partSpec>2|ex:partSpec>cco:ont00000575|ex:partSpec>ex:motorAmount":{"ex:partList":[-1064.0,-169.3],"ex:partName":[-538.6,-313.0],"ex:partSpec":[-1429.0,771.2],"ex:motorModel":[-166.7,-234.6],"ex:motorAmount":[-424.2,848.4],"2":[-1095.3,623.1],"ex:motors":[443.1,371.5],"ex:motorOne":[310.3,-218.7],"ex:motorTwo":[-127.3,195.4],"ex:linerModel":[-272.6,-841.2],"ex:linerSystem":[561.8,-562.5],"ex:linerCraft":[1178.7,-531.2],"ex:linerName":[1339.6,-144.4],"cco:ont00000919":[-751.6,-40.4],"cco:ont00001103":[-515.7,241.1],"cco:ont00000575":[-1048.1,281.4],"cco:ont00001045":[-58.4,-561.0],"cco:ont00000768":[-757.1,642.8],"bfo:0000027":[606.5,825.1],"cco:ont00000952":[208.5,113.6],"cco:ont00000096":[665.2,-912.5],"cco:ont00000440":[1541.5,-696.2],"cco:ont00000003":[1393.4,311.3]},"ex:rangeCar>cco:ont00001011|ex:rangeCarCapability>bfo:0000016|ex:rangeCarCapability>ex:rangeCar|ex:rangeCarFunction>cco:ont00000448|ex:rangeCarFunction>ex:rangeCar|ex:rangeCarFunctionSpec>cco:ont00000118|ex:rangeCarFunctionSpec>ex:rangeCarFunction|ex:rangeCarMass>cco:ont00000614|ex:rangeCarMass>ex:rangeCar|ex:rangeCarMassField>1250.0|ex:rangeCarMassField>cco:ont00000253|ex:rangeCarMassField>cco:ont00001477|ex:rangeCarMassSpec>cco:ont00000575|ex:rangeCarMassSpec>ex:rangeCarMass|ex:rangeCarMassSpec>ex:rangeCarMassField|ex:rangeCarModel>cco:ont00001045|ex:rangeCarModel>ex:rangeCar|ex:rangeCarModel>ex:rangeCarFunctionSpec|ex:rangeCarModel>ex:rangeCarMassSpec|ex:rangeCarModel>ex:rangeCarRangeSpec|ex:rangeCarName>cco:ont00001103|ex:rangeCarName>ex:rangeCarModel|ex:rangeCarName>ex:rangeCarNameField|ex:rangeCarNameField>\"2018 Tesla Model 3-EU var2\"|ex:rangeCarNameField>cco:ont00000253|ex:rangeCarRangeField>500.0|ex:rangeCarRangeField>cco:ont00000253|ex:rangeCarRangeField>cco:ont00001598|ex:rangeCarRangeSpec>cco:ont00000127|ex:rangeCarRangeSpec>ex:rangeCarCapability|ex:rangeCarRangeSpec>ex:rangeCarRangeField":{"ex:rangeCarName":[-371.9,-63.9],"ex:rangeCarModel":[19.3,298.9],"ex:rangeCarNameField":[-818.2,-157.9],"\"2018 Tesla Model 3-EU var2\"":[-930.5,171.1],"ex:rangeCarMassSpec":[30.8,1006.0],"ex:rangeCarFunctionSpec":[205.8,-300.1],"ex:rangeCarRangeSpec":[6.5,-719.2],"ex:rangeCarMassField":[-918.9,886.2],"cco:ont00001477":[-837.7,522.3],"1250.0":[-567.2,738.0],"ex:rangeCarRangeField":[-753.8,-680.1],"cco:ont00001598":[-1142.8,-854.1],"500.0":[-686.9,-1093.0],"ex:rangeCar":[1082.5,228.3],"ex:rangeCarMass":[746.0,826.7],"ex:rangeCarFunction":[794.9,-358.0],"ex:rangeCarCapability":[918.9,-798.1],"cco:ont00001045":[287.1,92.7],"cco:ont00001103":[-462.6,271.4],"cco:ont00000253":[-1218.7,-26.3],"cco:ont00000575":[-210.0,759.2],"cco:ont00000118":[516.9,-147.9],"cco:ont00000127":[422.9,-568.9],"cco:ont00001011":[1488.3,332.6],"cco:ont00000614":[434.7,675.5],"cco:ont00000448":[784.4,54.6],"bfo:0000016":[1180.1,-1095.7]},"ex:rangeCarCapability>ex:rangeCar|ex:rangeCarFunction>ex:rangeCar|ex:rangeCarFunctionSpec>ex:rangeCarFunction|ex:rangeCarMass>ex:rangeCar|ex:rangeCarMassField>1250.0|ex:rangeCarMassField>cco:ont00001477|ex:rangeCarMassSpec>ex:rangeCarMass|ex:rangeCarMassSpec>ex:rangeCarMassField|ex:rangeCarModel>ex:rangeCar|ex:rangeCarModel>ex:rangeCarFunctionSpec|ex:rangeCarModel>ex:rangeCarMassSpec|ex:rangeCarModel>ex:rangeCarRangeSpec|ex:rangeCarName>ex:rangeCarModel|ex:rangeCarName>ex:rangeCarNameField|ex:rangeCarNameField>\"2018 Tesla Model 3-EU var2\"|ex:rangeCarRangeField>500.0|ex:rangeCarRangeField>cco:ont00001598|ex:rangeCarRangeSpec>ex:rangeCarCapability|ex:rangeCarRangeSpec>ex:rangeCarRangeField":{"ex:rangeCarName":[209.4,-715.2],"ex:rangeCarModel":[-6.3,-280.3],"ex:rangeCarNameField":[609.6,-855.9],"\"2018 Tesla Model 3-EU var2\"":[967.1,-1002.4],"ex:rangeCarMassSpec":[-715.7,-243.4],"ex:rangeCarFunctionSpec":[-950.5,-504.1],"ex:rangeCarRangeSpec":[389.1,124.8],"ex:rangeCarMassField":[-595.3,74.7],"cco:ont00001477":[-286.9,-66.4],"1250.0":[-428.4,368.7],"ex:rangeCarRangeField":[837.7,307.5],"cco:ont00001598":[1211.0,175.2],"500.0":[1022.3,686.6],"ex:rangeCar":[-331.3,700.6],"ex:rangeCarMass":[-855.9,310.9],"ex:rangeCarFunction":[-1196.9,403.9],"ex:rangeCarCapability":[121.1,514.8]},"ex:jumpDeploy>ex:jumpChute|ex:jumpDeploy>ex:jumpDescent|ex:jumpDive>ex:jumpDeploy|ex:jumpDive>ex:jumpDescent|ex:jumpDive>ex:jumpExit|ex:jumpDive>ex:jumpFall|ex:jumpDive>ex:jumpLanding|ex:jumpExit>ex:jumpPlane|ex:jumpFall>ex:jumpDeploy|ex:jumpLanding>ex:jumpZone|ex:jumpPerson>ex:jumpDeploy|ex:jumpPerson>ex:jumpDescent|ex:jumpPerson>ex:jumpDive|ex:jumpPerson>ex:jumpExit|ex:jumpPerson>ex:jumpFall|ex:jumpPerson>ex:jumpLanding":{"ex:jumpPerson":[-797.2,339.0],"ex:jumpDive":[41.8,-864.3],"ex:jumpExit":[1024.1,725.6],"ex:jumpFall":[-394.6,7.8],"ex:jumpDeploy":[155.6,124.0],"ex:jumpDescent":[545.1,388.9],"ex:jumpLanding":[-779.5,-565.5],"ex:jumpPlane":[1488.8,1053.1],"ex:jumpChute":[-31.7,-296.4],"ex:jumpZone":[-1252.2,-912.2]},"ex:opFmc>cco:ont00000622|ex:opFmcRecord>\"FMC\"|ex:opFmcRecord>cco:ont00000253|ex:opFmcRecord>ex:opFmcStatus|ex:opFmcStatus>cco:ont00000853|ex:opFmcStatus>ex:opFmc|ex:opJet>cco:ont00001043|ex:opJet>ex:opFmc|ex:opJet>ex:opNmc|ex:opJet>ex:opService|ex:opModel>cco:ont00001045|ex:opModel>ex:opJet|ex:opNmc>cco:ont00000557|ex:opNmc>ex:opService|ex:opNmcRecord>\"NMC\"|ex:opNmcRecord>cco:ont00000253|ex:opNmcRecord>ex:opNmcStatus|ex:opNmcStatus>cco:ont00000853|ex:opNmcStatus>ex:opNmc|ex:opService>cco:ont00000950|ex:opService>ex:opFmc|ex:opService>ex:opFmc":{"ex:opModel":[-1051.1,9.9],"ex:opJet":[-680.1,-226.8],"ex:opNmc":[-279.7,431.7],"ex:opService":[-122.2,50.4],"ex:opFmc":[-88.6,-528.3],"ex:opNmcStatus":[553.2,627.1],"ex:opFmcStatus":[680.2,-633.2],"ex:opNmcRecord":[503.6,291.8],"ex:opFmcRecord":[429.6,-402.0],"\"NMC\"":[791.5,114.7],"\"FMC\"":[721.9,-230.0],"cco:ont00001043":[-937.2,-589.3],"cco:ont00001045":[-1335.6,229.9],"cco:ont00000557":[-481.6,779.0],"cco:ont00000950":[99.6,325.1],"cco:ont00000622":[-293.0,-237.6],"cco:ont00000853":[1130.5,39.9],"cco:ont00000253":[358.8,-52.4]},"ex:opBarrel1>cco:ont00000995|ex:opBarrel1>ex:opBarrel2|ex:opBarrel1>ex:opRemove|ex:opBarrel2>cco:ont00000995|ex:opBarrel2>ex:opReplace|ex:opFmc>cco:ont00000622|ex:opFmcRecord>\"FMC\"|ex:opFmcRecord>cco:ont00000253|ex:opFmcRecord>ex:opFmcStatus|ex:opFmcStatus>cco:ont00000853|ex:opFmcStatus>ex:opFmc|ex:opJet>cco:ont00001043|ex:opJet>ex:opFmc|ex:opJet>ex:opNmc|ex:opJet>ex:opService|ex:opModel>cco:ont00001045|ex:opModel>ex:opJet|ex:opNmc>cco:ont00000557|ex:opNmc>ex:opService|ex:opNmcRecord>\"NMC\"|ex:opNmcRecord>cco:ont00000253|ex:opNmcRecord>ex:opNmcStatus|ex:opNmcStatus>cco:ont00000853|ex:opNmcStatus>ex:opNmc|ex:opRemove>cco:ont00000005|ex:opRemove>ex:opReplace|ex:opReplace>cco:ont00000005|ex:opService>cco:ont00000950|ex:opService>ex:opFmc|ex:opService>ex:opFmc|ex:opService>ex:opRemove|ex:opService>ex:opReplace|ex:opUnit>cco:ont00001180|ex:opUnit>ex:opRemove|ex:opUnit>ex:opReplace":{"ex:opModel":[-605.7,-669.4],"ex:opJet":[-455.6,65.6],"ex:opNmc":[-1023.7,-1059.4],"ex:opService":[524.7,-483.0],"ex:opFmc":[85.7,256.8],"ex:opNmcStatus":[-1809.2,-415.5],"ex:opFmcStatus":[-777.5,944.4],"ex:opNmcRecord":[-1466.3,-180.9],"ex:opFmcRecord":[-744.3,517.0],"\"NMC\"":[-1541.7,237.4],"\"FMC\"":[-1162.4,563.1],"ex:opRemove":[710.6,34.7],"ex:opReplace":[1689.8,-702.6],"ex:opUnit":[2161.5,1086.2],"ex:opBarrel1":[1146.9,-55.6],"ex:opBarrel2":[1492.0,-319.1],"cco:ont00001043":[48.0,-440.4],"cco:ont00001045":[-331.1,-382.5],"cco:ont00000557":[-1177.3,-628.7],"cco:ont00000950":[501.1,-1002.5],"cco:ont00000622":[407.2,791.6],"cco:ont00000853":[-1786.1,633.1],"cco:ont00000253":[-1012.7,73.9],"cco:ont00000005":[1736.9,364.2],"cco:ont00001180":[1885.9,716.1],"cco:ont00000995":[1503.4,55.5]},"ex:opAssist>bfo:0000015|ex:opAssist>ex:opFuel|ex:opAssist>ex:opSched|ex:opAssist>ex:opSupport|ex:opDirective>cco:ont00000965|ex:opDirective>ex:opFuel|ex:opFuel>bfo:0000015|ex:opFuel>ex:opRefuelSite|ex:opHMM>cco:ont00001180|ex:opHMM>ex:opSupport|ex:opRefuelSite>cco:ont00000472|ex:opRefuelSite>ex:opSea|ex:opSched>bfo:0000015|ex:opSched>ex:opDirective|ex:opSea>cco:ont00000472|ex:opSquadron>cco:ont00001180|ex:opSquadron>ex:opSched|ex:opSupport>bfo:0000015|ex:opVessels>bfo:0000027|ex:opVessels>ex:opFuel|ex:opWater>bfo:0000040|ex:opWater>ex:opSea|ex:opWater>ex:opWaves|ex:opWaveCard>\"4.0\"|ex:opWaveCard>cco:ont00000253|ex:opWaveNote>cco:ont00000853|ex:opWaveNote>ex:opWaveCard|ex:opWaveNote>ex:opWaveState|ex:opWaveState>bfo:0000015|ex:opWaves>cco:ont00001028|ex:opWaves>ex:opWaveState":{"ex:opAssist":[-903.8,147.6],"ex:opSched":[-1266.4,-1024.7],"ex:opSupport":[-411.1,-344.7],"ex:opFuel":[-768.5,495.1],"ex:opSquadron":[-1006.9,-701.3],"ex:opHMM":[-812.9,-214.5],"ex:opDirective":[-1558.3,-62.0],"ex:opVessels":[-349.3,457.6],"ex:opRefuelSite":[-462.4,1067.4],"ex:opSea":[73.1,1292.8],"ex:opWater":[574.2,1021.3],"ex:opWaves":[763.1,461.0],"ex:opWaveState":[574.5,-134.5],"ex:opWaveNote":[960.5,-504.4],"ex:opWaveCard":[1042.5,-1000.6],"\"4.0\"":[1394.7,-1233.9],"bfo:0000015":[-14.6,-372.8],"cco:ont00001180":[-709.9,-536.4],"cco:ont00000965":[-1270.4,-293.7],"bfo:0000027":[25.0,367.4],"cco:ont00000472":[-102.3,963.7],"bfo:0000040":[874.5,1327.9],"cco:ont00001028":[1190.5,545.6],"cco:ont00000853":[1376.0,-381.0],"cco:ont00000253":[788.4,-1343.1]},"ex:rxBill>cco:ont00001262|ex:rxBill>ex:rxFirst|ex:rxBill>ex:rxPatientRole|ex:rxEncounter1>bfo:0000015|ex:rxEncounter1>ex:rxBill|ex:rxEncounter1>ex:rxPrescribe|ex:rxEncounter1>ex:rxSmith|ex:rxEncounter1>ex:rxVisitSpan1|ex:rxFirst>cco:ont00000253|ex:rxFirst>ex:rxOrder|ex:rxOct>\"16 October\"|ex:rxOct>cco:ont00000921|ex:rxOrder>cco:ont00000965|ex:rxPatientRole>bfo:0000023|ex:rxPhysicianRole>bfo:0000023|ex:rxPrescribe>cco:ont00000005|ex:rxPrescribe>ex:rxOrder|ex:rxSmith>cco:ont00001262|ex:rxSmith>ex:rxPhysicianRole|ex:rxSmith>ex:rxPrescribe|ex:rxVisitSpan1>bfo:0000202|ex:rxVisitSpan1>ex:rxOct":{"ex:rxEncounter1":[-418.9,-338.7],"ex:rxVisitSpan1":[-842.4,-56.9],"ex:rxOct":[-927.2,392.4],"ex:rxPrescribe":[158.6,-419.0],"ex:rxSmith":[440.2,-754.9],"ex:rxBill":[258.6,603.6],"ex:rxPhysicianRole":[1009.6,-427.6],"ex:rxPatientRole":[799.7,604.5],"ex:rxOrder":[232.3,-79.3],"ex:rxFirst":[252.9,263.4],"bfo:0000015":[-690.9,-632.1],"bfo:0000202":[-1186.6,-277.8],"cco:ont00000921":[-1290.1,544.5],"cco:ont00000005":[-89.2,-189.1],"cco:ont00001262":[880.0,14.2],"bfo:0000023":[1222.1,222.7],"cco:ont00000965":[482.7,-308.7],"cco:ont00000253":[536.2,75.8],"\"16 October\"":[-827.6,763.0]},"ex:rxBill>cco:ont00001262|ex:rxBill>ex:rxFirst|ex:rxBill>ex:rxPatientRole|ex:rxEncounter1>bfo:0000015|ex:rxEncounter1>ex:rxBill|ex:rxEncounter1>ex:rxEncounter2|ex:rxEncounter1>ex:rxPrescribe|ex:rxEncounter1>ex:rxSmith|ex:rxEncounter1>ex:rxVisitSpan1|ex:rxEncounter2>bfo:0000015|ex:rxEncounter2>ex:rxImage|ex:rxEncounter2>ex:rxVisitSpan2|ex:rxFirst>cco:ont00000253|ex:rxFirst>ex:rxOrder|ex:rxImage>cco:ont00000005|ex:rxImage>ex:rxBill|ex:rxNov>\"9 November\"|ex:rxNov>cco:ont00000921|ex:rxOct>\"16 October\"|ex:rxOct>cco:ont00000921|ex:rxOrder>cco:ont00000965|ex:rxOrder>ex:rxImage|ex:rxPatientRole>bfo:0000023|ex:rxPhysicianRole>bfo:0000023|ex:rxPrescribe>cco:ont00000005|ex:rxPrescribe>ex:rxOrder|ex:rxSmith>cco:ont00001262|ex:rxSmith>ex:rxPhysicianRole|ex:rxSmith>ex:rxPrescribe|ex:rxVisitSpan1>bfo:0000202|ex:rxVisitSpan1>ex:rxOct|ex:rxVisitSpan1>ex:rxVisitSpan2|ex:rxVisitSpan2>bfo:0000202|ex:rxVisitSpan2>ex:rxNov":{"ex:rxEncounter1":[-83.3,552.8],"ex:rxVisitSpan1":[575.2,745.5],"ex:rxOct":[1258.4,936.5],"ex:rxPrescribe":[-1286.7,325.7],"ex:rxSmith":[-951.4,201.7],"ex:rxBill":[-82.8,-339.8],"ex:rxPhysicianRole":[-615.3,132.9],"ex:rxPatientRole":[-272.5,245.8],"ex:rxOrder":[-1042.1,-706.9],"ex:rxFirst":[-716.2,-409.2],"ex:rxEncounter2":[303.0,-183.6],"ex:rxVisitSpan2":[708.5,111.8],"ex:rxNov":[1295.7,-132.9],"ex:rxImage":[-465.6,-1119.9],"bfo:0000015":[260.3,339.0],"bfo:0000202":[831.0,489.6],"cco:ont00000921":[1636.5,397.7],"cco:ont00000005":[-1396.4,-790.9],"cco:ont00001262":[-966.8,-156.3],"bfo:0000023":[-364.4,-93.5],"cco:ont00000965":[-676.5,-761.1],"cco:ont00000253":[-395.5,-567.7],"\"16 October\"":[1263.2,577.5],"\"9 November\"":[1183.5,205.3]},"ex:rxBill>ex:rxFirst|ex:rxBill>ex:rxPatientRole|ex:rxEncounter1>ex:rxBill|ex:rxEncounter1>ex:rxEncounter2|ex:rxEncounter1>ex:rxPrescribe|ex:rxEncounter1>ex:rxSmith|ex:rxEncounter1>ex:rxVisitSpan1|ex:rxEncounter2>ex:rxImage|ex:rxEncounter2>ex:rxVisitSpan2|ex:rxFirst>ex:rxOrder|ex:rxImage>ex:rxBill|ex:rxNov>\"9 November\"|ex:rxOct>\"16 October\"|ex:rxOrder>ex:rxImage|ex:rxPrescribe>ex:rxOrder|ex:rxSmith>ex:rxPhysicianRole|ex:rxSmith>ex:rxPrescribe|ex:rxVisitSpan1>ex:rxOct|ex:rxVisitSpan1>ex:rxVisitSpan2|ex:rxVisitSpan2>ex:rxNov":{"ex:rxEncounter1":[172.7,187.5],"ex:rxVisitSpan1":[-477.8,715.0],"ex:rxOct":[-536.7,381.3],"ex:rxPrescribe":[692.6,-1.5],"ex:rxSmith":[594.1,393.3],"ex:rxBill":[219.8,-234.6],"ex:rxPhysicianRole":[830.8,711.0],"ex:rxPatientRole":[-84.1,-388.3],"ex:rxOrder":[744.9,-641.0],"ex:rxFirst":[528.4,-380.7],"ex:rxEncounter2":[-458.7,-435.2],"ex:rxVisitSpan2":[-1041.5,141.5],"ex:rxNov":[-708.8,82.3],"ex:rxImage":[157.2,-704.1],"\"16 October\"":[-219.9,257.9],"\"9 November\"":[-413.1,-84.5]},"ex:roadChange2>ex:roadPoint2|ex:roadChange2>ex:roadSite2|ex:roadChange3>ex:roadPoint3|ex:roadChange3>ex:roadSite3|ex:roadPoint2>ex:roadExtent2|ex:roadPoint3>ex:roadExtent3|ex:roadPoint>ex:roadExtent|ex:roadSample1>-78.860639|ex:roadSample1>42.894583|ex:roadSample1>ex:roadPoint|ex:roadSample1>ex:stopOne|ex:roadSample2>-75.586361|ex:roadSample2>43.120611|ex:roadSample2>ex:roadChange2|ex:roadSample2>ex:roadPoint2|ex:roadSample3>-75.454972|ex:roadSample3>43.203250|ex:roadSample3>ex:roadChange3|ex:roadSample3>ex:roadPoint3|ex:roadSite2>ex:roadExtent2|ex:roadSite2>ex:roadFeature2|ex:roadSite3>ex:roadExtent3|ex:roadSite3>ex:roadFeature3|ex:roadTrack>ex:roadPoint|ex:roadTrack>ex:roadPoint2|ex:roadTrack>ex:roadPoint3|ex:roadTruck>ex:truckUse|ex:stopOne>ex:roadPoint|ex:stopOne>ex:stopSite|ex:stopSite>ex:buffalo|ex:stopSite>ex:roadExtent|ex:truckUse>ex:roadChange2|ex:truckUse>ex:roadChange3|ex:truckUse>ex:roadTrack|ex:truckUse>ex:stopOne":{"ex:roadTruck":[573.4,-519.4],"ex:truckUse":[303.8,-781.1],"ex:stopOne":[1668.0,-708.5],"ex:stopSite":[945.3,-537.2],"ex:buffalo":[1123.3,-205.2],"ex:roadTrack":[610.7,651.3],"ex:roadPoint":[1690.8,344.8],"ex:roadExtent":[901.4,347.6],"ex:roadSample1":[1499.8,-89.6],"42.894583":[1392.5,-445.2],"-78.860639":[1222.5,149.2],"ex:roadChange2":[49.6,-509.3],"ex:roadSite2":[-706.0,-336.9],"ex:roadPoint2":[288.7,470.9],"ex:roadExtent2":[-458.3,531.5],"ex:roadFeature2":[-374.8,-198.5],"ex:roadSample2":[-346.7,176.7],"43.120611":[29.5,198.8],"-75.586361":[-11.7,-120.9],"ex:roadChange3":[-1054.1,-477.9],"ex:roadSite3":[-1866.4,-157.5],"ex:roadPoint3":[-741.9,780.6],"ex:roadExtent3":[-1587.9,711.7],"ex:roadFeature3":[-1505.1,-74.1],"ex:roadSample3":[-1481.0,348.3],"43.203250":[-1041.8,397.1],"-75.454972":[-1123.6,52.7]},"ex:gdcCode>bfo:0000031|ex:gdcCode>cco:ont00000077|ex:gdcCodeRole>bfo:0000023|ex:gdcCodeRole>ex:gdcLabel|ex:gdcCodeRole>ex:gdcMark|ex:gdcCodeRole>ex:gdcNewRole|ex:gdcInk>bfo:0000040|ex:gdcInk>ex:gdcNewInk|ex:gdcLabel>cco:ont00000253|ex:gdcLabel>ex:gdcInk|ex:gdcLabel>ex:gdcNewLabel|ex:gdcMark>bfo:0000019|ex:gdcMark>ex:gdcCode|ex:gdcMark>ex:gdcInk|ex:gdcMark>ex:gdcNewMark|ex:gdcNewInk>bfo:0000040|ex:gdcNewLabel>cco:ont00000253|ex:gdcNewLabel>ex:gdcNewInk|ex:gdcNewMark>bfo:0000019|ex:gdcNewMark>ex:gdcCode|ex:gdcNewMark>ex:gdcNewInk|ex:gdcNewRole>bfo:0000023|ex:gdcNewRole>ex:gdcNewLabel|ex:gdcNewRole>ex:gdcNewMark":{"ex:gdcLabel":[-411.6,-76.1],"ex:gdcInk":[-69.8,-286.9],"ex:gdcCodeRole":[-810.4,4.8],"ex:gdcMark":[-22.7,-630.3],"ex:gdcCode":[703.2,-405.8],"ex:gdcNewLabel":[-139.6,394.4],"ex:gdcNewInk":[213.5,203.6],"ex:gdcNewRole":[-409.4,699.4],"ex:gdcNewMark":[534.3,335.0],"cco:ont00000253":[-449.6,259.7],"bfo:0000040":[-93.5,53.9],"bfo:0000023":[-857.8,495.1],"bfo:0000019":[1000.8,-577.6],"bfo:0000031":[484.8,-98.6],"cco:ont00000077":[327.8,-370.5]},"ex:gdcArticleV>cco:ont00000965|ex:gdcConstitution>cco:ont00000958|ex:gdcEditionField91>cco:ont00000686|ex:gdcEditionField91>ex:gdcVersion91|ex:gdcEditionField93>cco:ont00000686|ex:gdcEditionField93>ex:gdcVersion93|ex:gdcInventory91>cco:ont00000853|ex:gdcInventory91>ex:gdcConstitution|ex:gdcInventory91>ex:gdcEditionField91|ex:gdcInventory93>cco:ont00000853|ex:gdcInventory93>ex:gdcConstitution|ex:gdcInventory93>ex:gdcEditionField93|ex:gdcPayClause>cco:ont00000958|ex:gdcVersion91>cco:ont00000958|ex:gdcVersion91>ex:gdcArticleV|ex:gdcVersion91>ex:gdcConstitution|ex:gdcVersion93>cco:ont00000958|ex:gdcVersion93>ex:gdcArticleV|ex:gdcVersion93>ex:gdcConstitution|ex:gdcVersion93>ex:gdcPayClause|ex:gdcVersion93>ex:gdcVersion91":{"ex:gdcInventory91":[-295.7,461.2],"ex:gdcConstitution":[-204.4,86.4],"ex:gdcEditionField91":[-35.8,750.6],"ex:gdcVersion91":[716.4,238.9],"ex:gdcArticleV":[752.9,-378.2],"ex:gdcInventory93":[-464.3,-199.2],"ex:gdcEditionField93":[-822.5,-333.8],"ex:gdcVersion93":[170.0,-587.6],"ex:gdcPayClause":[104.7,-169.4],"cco:ont00000958":[387.3,16.2],"cco:ont00000853":[-608.3,180.3],"cco:ont00000686":[-828.9,547.9],"cco:ont00000965":[1128.5,-613.3]},"ex:gdcArticleV>ex:gdcRatification|ex:gdcEditionField91>ex:gdcVersion91|ex:gdcEditionField93>ex:gdcVersion93|ex:gdcHistoryEntry>ex:gdcProposal|ex:gdcInventory91>ex:gdcConstitution|ex:gdcInventory91>ex:gdcEditionField91|ex:gdcInventory91>ex:gdcHistoryEntry|ex:gdcInventory93>ex:gdcConstitution|ex:gdcInventory93>ex:gdcEditionField93|ex:gdcInventory93>ex:gdcRatification|ex:gdcProposal>ex:gdcPayClause|ex:gdcVersion91>ex:gdcArticleV|ex:gdcVersion91>ex:gdcConstitution|ex:gdcVersion93>ex:gdcArticleV|ex:gdcVersion93>ex:gdcConstitution|ex:gdcVersion93>ex:gdcPayClause|ex:gdcVersion93>ex:gdcVersion91":{"ex:gdcInventory91":[-304.0,-606.3],"ex:gdcConstitution":[74.2,-448.4],"ex:gdcEditionField91":[-744.5,-79.2],"ex:gdcVersion91":[-782.0,619.8],"ex:gdcArticleV":[-411.5,475.0],"ex:gdcInventory93":[19.7,-56.4],"ex:gdcEditionField93":[141.2,359.8],"ex:gdcVersion93":[438.4,620.4],"ex:gdcPayClause":[757.0,130.2],"ex:gdcProposal":[703.1,-412.2],"ex:gdcHistoryEntry":[306.1,-815.9],"ex:gdcRatification":[-197.7,213.2]},"ex:algorithm>cco:ont00000653|ex:algorithm>ex:gdcOtherMethod|ex:gdcBaseline>cco:ont00000686|ex:gdcBaseline>ex:BaselineEntry|ex:gdcBaseline>ex:algorithm|ex:gdcCommittee>cco:ont00001180|ex:gdcComparison>cco:ont00000853|ex:gdcComparison>ex:gdcOtherMethod|ex:gdcLaterBaseline>cco:ont00000686|ex:gdcLaterBaseline>ex:BaselineEntry|ex:gdcLaterBaseline>ex:gdcBaseline|ex:gdcLaterBaseline>ex:gdcOtherMethod|ex:gdcLaterProtocol>cco:ont00002039|ex:gdcLaterProtocol>ex:gdcLaterBaseline|ex:gdcLaterProtocol>ex:gdcProtocol|ex:gdcLaterProtocolAct>cco:ont00000438|ex:gdcLaterProtocolAct>ex:gdcCommittee|ex:gdcLaterProtocolAct>ex:gdcLaterProtocol|ex:gdcOtherMethod>cco:ont00000653|ex:gdcProtocol>cco:ont00002039|ex:gdcProtocol>ex:gdcBaseline|ex:gdcProtocol>ex:gdcComparison|ex:gdcProtocolAct>cco:ont00000438|ex:gdcProtocolAct>ex:gdcCommittee|ex:gdcProtocolAct>ex:gdcLaterProtocolAct|ex:gdcProtocolAct>ex:gdcProtocol":{"ex:gdcProtocolAct":[-1321.2,-289.3],"ex:gdcCommittee":[-1132.0,271.9],"ex:gdcProtocol":[-238.6,-350.1],"ex:gdcBaseline":[237.9,287.1],"ex:algorithm":[496.4,-115.5],"ex:gdcComparison":[555.7,-939.5],"ex:gdcOtherMethod":[1220.6,-234.6],"ex:gdcLaterProtocolAct":[-1234.6,671.2],"ex:gdcLaterProtocol":[-423.7,465.9],"ex:gdcLaterBaseline":[773.2,727.2],"cco:ont00001180":[-930.9,-6.9],"cco:ont00000438":[-551.5,-107.3],"cco:ont00002039":[-135.5,162.3],"cco:ont00000686":[858.8,50.1],"ex:BaselineEntry":[622.6,361.7],"cco:ont00000653":[782.6,-387.7],"cco:ont00000853":[420.1,-566.5]},"ex:crystal>bfo:0000040|ex:repeatReport>\"Interplanar distance (200)\"|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:repeatReport>m:DecimalValueReport|ex:repeatReport>m:MeasurementValueReport|ex:report>\"Interplanar distance (200)\"|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:report>m:DecimalValueReport|ex:report>m:MeasurementValueReport|ex:result>cco:ont00001163|ex:result>ex:structure|ex:saltRepeat>cco:ont00001163|ex:saltRepeat>ex:result|ex:saltRepeat>ex:structure|ex:structure>bfo:0000019|ex:structure>ex:crystal":{"ex:structure":[703.3,-79.6],"ex:crystal":[946.0,-429.3],"ex:result":[115.0,-256.8],"ex:report":[-550.6,-194.9],"\"Interplanar distance (200)\"":[-26.0,74.9],"2.80":[-648.9,153.6],"cco:ont00001478":[-334.4,114.0],"ex:saltRepeat":[225.2,317.7],"ex:repeatReport":[-453.4,459.1],"bfo:0000040":[958.8,-777.9],"bfo:0000019":[975.3,175.3],"cco:ont00001163":[341.5,-5.9],"m:MeasurementValueReport":[-936.1,196.5],"m:DecimalValueReport":[-1315.9,253.3]},"ex:gdcAffirmSpain>cco:ont00000005|ex:gdcAffirmSpain>ex:PremiseAffirmation|ex:gdcAffirmSpain>ex:gdcSpain|ex:gdcConcludeSpain>cco:ont00000005|ex:gdcConcludeSpain>ex:ConclusionAffirmation|ex:gdcConcludeSpain>ex:gdcAffirmSpain|ex:gdcConcludeSpain>ex:gdcSpain|ex:gdcEurope>cco:ont00000853|ex:gdcFirstInference>cco:ont00000005|ex:gdcFirstInference>ex:ActOfInferring|ex:gdcFirstInference>ex:gdcConcludeSpain|ex:gdcFirstInference>ex:gdcMadrid|ex:gdcFirstInference>ex:gdcMadridRule|ex:gdcFirstInference>ex:gdcSecondInference|ex:gdcFirstInference>ex:gdcSpain|ex:gdcMadrid>cco:ont00000853|ex:gdcMadridRule>cco:ont00000853|ex:gdcSecondInference>cco:ont00000005|ex:gdcSecondInference>ex:ActOfInferring|ex:gdcSecondInference>ex:gdcAffirmSpain|ex:gdcSecondInference>ex:gdcEurope|ex:gdcSecondInference>ex:gdcSpain|ex:gdcSecondInference>ex:gdcSpainRule|ex:gdcSpain>cco:ont00000853|ex:gdcSpainRule>cco:ont00000853":{"ex:gdcFirstInference":[-830.5,876.9],"ex:gdcSecondInference":[-659.9,-908.8],"ex:gdcMadrid":[194.9,711.6],"ex:gdcSpain":[773.9,6.8],"ex:gdcEurope":[748.3,-1007.6],"ex:gdcMadridRule":[582.3,1055.5],"ex:gdcSpainRule":[344.8,-685.0],"ex:gdcConcludeSpain":[293.8,83.9],"ex:gdcAffirmSpain":[-385.7,-478.5],"cco:ont00000005":[-647.5,411.7],"ex:ActOfInferring":[-1199.8,-78.3],"cco:ont00000853":[1270.1,32.6],"ex:ConclusionAffirmation":[-101.6,-54.5],"ex:PremiseAffirmation":[-383.0,33.6]},"ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:water|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[728.6,155.2],"ex:structure":[1095.3,229.9],"ex:disposition":[1498.6,-33.9],"ex:dissolving":[1462.0,788.1],"ex:water":[1325.5,447.8],"ex:planeDistance":[273.9,31.9],"ex:result":[-181.9,283.2],"ex:planeMeasurement":[-267.3,-44.4],"ex:report":[-1143.2,-327.9],"2.80":[-802.2,-450.3],"cco:ont00001478":[-567.6,-214.7],"ex:converted":[-996.0,477.3],"0.280":[-633.2,218.5],"cco:ont00001637":[-905.4,45.1],"ex:saltRepeat":[68.9,-420.1],"ex:repeatMeasurement":[-269.3,-382.4],"ex:repeatReport":[-686.6,-803.2]},"ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:water|ex:labSheet>ex:report|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[-433.2,239.0],"ex:structure":[-507.4,-194.6],"ex:disposition":[-857.9,-215.0],"ex:dissolving":[-1014.3,360.1],"ex:water":[-769.0,127.6],"ex:planeDistance":[-197.7,-21.7],"ex:result":[3.8,347.8],"ex:planeMeasurement":[-1237.9,621.2],"ex:report":[991.3,-208.3],"2.80":[847.8,-543.4],"cco:ont00001478":[1081.5,-853.8],"ex:converted":[864.2,805.2],"0.280":[400.5,354.0],"cco:ont00001637":[739.1,447.8],"ex:saltRepeat":[-17.5,-368.6],"ex:repeatMeasurement":[-1137.7,-428.8],"ex:repeatReport":[477.5,-581.8],"ex:labSheet":[766.9,113.1]},"ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:water|ex:labCopy>ex:labSheet|ex:labCopy>ex:report|ex:labSheet>ex:report|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[-243.3,299.6],"ex:structure":[-1152.7,-213.7],"ex:disposition":[-995.4,616.8],"ex:dissolving":[-652.7,313.4],"ex:water":[-940.0,135.4],"ex:planeDistance":[-347.6,-97.9],"ex:result":[172.1,346.0],"ex:planeMeasurement":[-1137.6,995.9],"ex:report":[668.5,33.2],"2.80":[1436.5,-880.4],"cco:ont00001478":[1016.2,-690.5],"ex:converted":[727.1,556.1],"0.280":[897.7,1040.0],"cco:ont00001637":[1231.2,492.0],"ex:saltRepeat":[-340.4,-532.6],"ex:repeatMeasurement":[-1512.6,-402.5],"ex:repeatReport":[60.8,-927.8],"ex:labSheet":[708.7,-437.9],"ex:labCopy":[403.6,-645.0]},"ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:interval|ex:dissolving>ex:water|ex:labCopy>ex:labSheet|ex:labCopy>ex:report|ex:labSheet>ex:report|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:profile>ex:dissolving|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[541.7,-639.0],"ex:structure":[1692.6,-1085.3],"ex:disposition":[1653.1,133.2],"ex:dissolving":[1479.3,-785.2],"ex:water":[1448.0,-208.2],"ex:planeDistance":[-17.9,-546.9],"ex:result":[5.0,-88.4],"ex:planeMeasurement":[-364.6,-54.2],"ex:report":[-796.8,770.8],"2.80":[-1617.3,1036.9],"cco:ont00001478":[-827.2,281.4],"ex:converted":[114.6,780.1],"0.280":[-359.5,597.9],"cco:ont00001637":[-120.4,346.2],"ex:saltRepeat":[-581.6,-503.4],"ex:repeatMeasurement":[-718.3,-150.0],"ex:repeatReport":[-1237.8,-25.3],"ex:labSheet":[-1193.5,434.1],"ex:labCopy":[-1306.7,752.6],"ex:profile":[941.5,-561.4],"ex:interval":[1265.9,-486.2]},"ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:interval|ex:dissolving>ex:water|ex:labCopy>ex:labSheet|ex:labCopy>ex:report|ex:labSheet>ex:report|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:profile>ex:dissolving|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltRateReport>0.05844|ex:saltRateReport>cco:ont00001651|ex:saltRateReport>ex:saltRateResult|ex:saltRateResult>ex:interval|ex:saltRateResult>ex:profile|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[1038.7,-775.0],"ex:structure":[258.4,1299.7],"ex:disposition":[2550.1,908.1],"ex:dissolving":[1857.0,342.8],"ex:water":[1966.7,776.2],"ex:planeDistance":[340.9,-794.1],"ex:result":[-264.2,-988.1],"ex:planeMeasurement":[-436.1,-531.6],"ex:report":[-1685.7,32.5],"2.80":[-1802.4,868.5],"cco:ont00001478":[-1491.9,497.6],"ex:converted":[-1978.8,-1464.5],"0.280":[-1215.1,-1045.1],"cco:ont00001637":[-1661.4,-990.0],"ex:saltRepeat":[-77.1,-128.2],"ex:repeatMeasurement":[-569.7,-84.5],"ex:repeatReport":[-975.3,584.6],"ex:labSheet":[-1125.1,-612.7],"ex:labCopy":[-1563.8,-519.5],"ex:profile":[1075.9,-283.9],"ex:interval":[1412.9,878.5],"ex:saltRateResult":[672.7,866.1],"ex:saltRateReport":[1042.3,589.9],"0.05844":[1178.1,139.8],"cco:ont00001651":[1452.7,432.8]},"ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:interval|ex:dissolving>ex:water|ex:labCopy>ex:labSheet|ex:labCopy>ex:report|ex:labSheet>ex:report|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:profile>ex:dissolving|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltGrade>ex:disposition|ex:saltGradeReport>\"II\"|ex:saltGradeReport>ex:saltGrade|ex:saltRateReport>0.05844|ex:saltRateReport>cco:ont00001651|ex:saltRateReport>ex:saltRateResult|ex:saltRateResult>ex:interval|ex:saltRateResult>ex:profile|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[627.1,-588.7],"ex:structure":[1150.5,-850.4],"ex:disposition":[1597.9,-536.9],"ex:dissolving":[1097.6,376.2],"ex:water":[1563.6,386.7],"ex:planeDistance":[49.5,-549.3],"ex:result":[-502.8,-756.6],"ex:planeMeasurement":[-576.4,-403.7],"ex:report":[-1433.6,160.2],"2.80":[-1305.4,595.2],"cco:ont00001478":[-1032.4,120.2],"ex:converted":[-1821.4,-965.2],"0.280":[-1534.6,-643.1],"cco:ont00001637":[-1200.5,-717.3],"ex:saltRepeat":[-231.4,-89.9],"ex:repeatMeasurement":[-594.0,-48.1],"ex:repeatReport":[-858.0,435.6],"ex:labSheet":[-1090.6,-401.0],"ex:labCopy":[-1402.4,-270.7],"ex:profile":[1153.0,1253.1],"ex:interval":[369.3,535.1],"ex:saltRateResult":[358.1,1198.3],"ex:saltRateReport":[563.1,906.3],"0.05844":[810.1,647.7],"cco:ont00001651":[907.4,996.2],"ex:saltGrade":[1288.5,-358.9],"ex:saltGradeReport":[1106.4,-57.0],"\"II\"":[941.6,-374.1]},"ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:interval|ex:dissolving>ex:water|ex:labCopy>ex:labSheet|ex:labCopy>ex:report|ex:labSheet>ex:report|ex:location>ex:crystal|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:profile>ex:dissolving|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltGrade>ex:disposition|ex:saltGradeReport>\"II\"|ex:saltGradeReport>ex:saltGrade|ex:saltRateReport>0.05844|ex:saltRateReport>cco:ont00001651|ex:saltRateReport>ex:saltRateResult|ex:saltRateResult>ex:interval|ex:saltRateResult>ex:profile|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[396.5,336.1],"ex:structure":[1249.4,932.9],"ex:disposition":[1314.6,-72.2],"ex:dissolving":[883.2,-375.8],"ex:water":[459.8,-429.9],"ex:planeDistance":[-146.6,551.6],"ex:result":[-403.7,153.0],"ex:planeMeasurement":[-682.5,387.7],"ex:report":[-1692.2,295.2],"2.80":[-1357.4,513.3],"cco:ont00001478":[-1833.1,733.3],"ex:converted":[-1287.6,-824.8],"0.280":[-1264.6,-397.1],"cco:ont00001637":[-956.2,-250.2],"ex:saltRepeat":[-602.8,839.7],"ex:repeatMeasurement":[-926.3,653.3],"ex:repeatReport":[-1408.6,877.1],"ex:labSheet":[-1064.2,64.4],"ex:labCopy":[-1388.8,-29.9],"ex:profile":[750.2,-1286.6],"ex:interval":[1647.4,-664.5],"ex:saltRateResult":[1490.9,-1280.0],"ex:saltRateReport":[1368.0,-942.3],"0.05844":[1033.2,-1068.0],"cco:ont00001651":[1099.4,-704.0],"ex:saltGrade":[1109.3,227.6],"ex:saltGradeReport":[1078.0,578.4],"\"II\"":[787.1,377.1],"ex:location":[347.6,804.3]},"ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:interval|ex:dissolving>ex:water|ex:labCopy>ex:labSheet|ex:labCopy>ex:report|ex:labSheet>ex:report|ex:location>ex:crystal|ex:location>ex:system|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:profile>ex:dissolving|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltGrade>ex:disposition|ex:saltGradeReport>\"II\"|ex:saltGradeReport>ex:saltGrade|ex:saltRateReport>0.05844|ex:saltRateReport>cco:ont00001651|ex:saltRateReport>ex:saltRateResult|ex:saltRateResult>ex:interval|ex:saltRateResult>ex:profile|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[707.8,-1003.8],"ex:structure":[2472.2,-1005.0],"ex:disposition":[2496.2,450.4],"ex:dissolving":[661.7,1092.1],"ex:water":[1888.8,488.1],"ex:planeDistance":[-605.6,-983.0],"ex:result":[-766.0,-115.2],"ex:planeMeasurement":[-1412.1,-468.4],"ex:report":[-2038.3,1076.5],"2.80":[-1718.5,199.3],"cco:ont00001478":[-1281.3,-1.2],"ex:converted":[-902.9,1180.3],"0.280":[-1088.9,558.3],"cco:ont00001637":[-1431.9,881.7],"ex:saltRepeat":[-1512.4,-995.6],"ex:repeatMeasurement":[-1894.3,-416.6],"ex:repeatReport":[-2749.3,-158.6],"ex:labSheet":[-2367.0,228.8],"ex:labCopy":[-2037.5,533.0],"ex:profile":[965.6,666.2],"ex:interval":[836.8,-229.9],"ex:saltRateResult":[1043.0,192.4],"ex:saltRateReport":[1640.4,79.9],"0.05844":[1290.3,-221.2],"cco:ont00001651":[1402.5,471.1],"ex:saltGrade":[2215.9,-127.8],"ex:saltGradeReport":[1708.1,-671.5],"\"II\"":[2187.9,-614.9],"ex:location":[306.2,-724.3],"ex:system":[-17.3,-361.1]},"cco:ont00001478>unit:ANGSTROM|ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:interval|ex:dissolving>ex:water|ex:labCopy>ex:labSheet|ex:labCopy>ex:report|ex:labSheet>ex:report|ex:location>ex:crystal|ex:location>ex:system|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:profile>ex:dissolving|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltGrade>ex:disposition|ex:saltGradeReport>\"II\"|ex:saltGradeReport>ex:saltGrade|ex:saltRateReport>0.05844|ex:saltRateReport>cco:ont00001651|ex:saltRateReport>ex:saltRateResult|ex:saltRateResult>ex:interval|ex:saltRateResult>ex:profile|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[998.3,-469.3],"ex:structure":[1167.5,-119.9],"ex:disposition":[1860.8,228.9],"ex:dissolving":[905.7,967.3],"ex:water":[1053.2,1439.4],"ex:planeDistance":[204.4,-811.0],"ex:result":[-471.9,-1063.4],"ex:planeMeasurement":[-535.9,-702.7],"ex:report":[-1410.1,-76.9],"2.80":[-1329.6,826.9],"cco:ont00001478":[-952.0,201.3],"ex:converted":[-1815.6,-1184.1],"0.280":[-1183.8,-974.6],"cco:ont00001637":[-1518.5,-879.2],"ex:saltRepeat":[-168.1,-496.7],"ex:repeatMeasurement":[-514.9,-339.2],"ex:repeatReport":[-555.8,101.9],"ex:labSheet":[-1072.9,-655.9],"ex:labCopy":[-1385.3,-516.0],"ex:profile":[439.0,270.8],"ex:interval":[131.3,1336.9],"ex:saltRateResult":[-171.9,750.7],"ex:saltRateReport":[150.8,932.9],"0.05844":[518.2,927.0],"cco:ont00001651":[326.3,616.0],"ex:saltGrade":[1494.2,270.6],"ex:saltGradeReport":[1132.3,563.1],"\"II\"":[1144.9,225.3],"ex:location":[1377.9,-713.2],"ex:system":[1372.8,-1097.2],"unit:ANGSTROM":[-1191.5,440.0]},"cco:ont00001478>unit:ANGSTROM|ex:converted>0.280|ex:converted>cco:ont00001637|ex:converted>ex:report|ex:converted>ex:result|ex:disposition>ex:crystal|ex:disposition>ex:structure|ex:dissolving>ex:crystal|ex:dissolving>ex:disposition|ex:dissolving>ex:interval|ex:dissolving>ex:water|ex:labCopy>ex:labSheet|ex:labCopy>ex:report|ex:labSheet>ex:report|ex:location>ex:crystal|ex:location>ex:system|ex:planeDistance>ex:crystal|ex:planeMeasurement>ex:repeatMeasurement|ex:planeMeasurement>ex:result|ex:profile>ex:dissolving|ex:repeatMeasurement>ex:saltRepeat|ex:repeatReport>2.80|ex:repeatReport>cco:ont00001478|ex:repeatReport>ex:report|ex:repeatReport>ex:saltRepeat|ex:report>2.80|ex:report>cco:ont00001478|ex:report>ex:result|ex:result>ex:planeDistance|ex:saltDurationReport>30.0|ex:saltDurationReport>cco:ont00001536|ex:saltDurationReport>ex:saltDurationResult|ex:saltDurationResult>ex:dissolving|ex:saltDurationResult>ex:interval|ex:saltGrade>ex:disposition|ex:saltGradeReport>\"II\"|ex:saltGradeReport>ex:saltGrade|ex:saltRateReport>0.05844|ex:saltRateReport>cco:ont00001651|ex:saltRateReport>ex:saltRateResult|ex:saltRateResult>ex:interval|ex:saltRateResult>ex:profile|ex:saltRepeat>ex:planeDistance|ex:saltRepeat>ex:result|ex:structure>ex:crystal":{"ex:crystal":[1205.2,-674.8],"ex:structure":[920.6,381.0],"ex:disposition":[113.4,-212.1],"ex:dissolving":[1068.0,827.8],"ex:water":[1566.1,660.5],"ex:planeDistance":[463.2,-1031.3],"ex:result":[-652.7,-1487.7],"ex:planeMeasurement":[-380.3,-1153.2],"ex:report":[-1643.1,-340.6],"2.80":[-1112.3,-337.0],"cco:ont00001478":[-1592.6,385.9],"ex:converted":[-2008.4,-1592.2],"0.280":[-1690.7,-1257.8],"cco:ont00001637":[-1308.2,-1367.9],"ex:saltRepeat":[-453.7,-573.6],"ex:repeatMeasurement":[-39.9,-1003.5],"ex:repeatReport":[-938.7,25.7],"ex:labSheet":[-1619.6,-846.0],"ex:labCopy":[-1294.4,-1000.4],"ex:profile":[103.6,666.1],"ex:interval":[317.6,1846.2],"ex:saltRateResult":[-274.3,1265.7],"ex:saltRateReport":[101.1,1083.7],"0.05844":[498.9,1055.2],"cco:ont00001651":[238.4,1455.8],"ex:saltGrade":[889.3,-353.1],"ex:saltGradeReport":[815.2,20.1],"\"II\"":[514.4,-134.0],"ex:location":[1567.4,-1208.8],"ex:system":[1731.6,-1664.9],"unit:ANGSTROM":[-1403.0,34.6],"ex:saltDurationResult":[1441.4,1909.1],"ex:saltDurationReport":[1125.5,1673.5],"30.0":[994.5,1298.8],"cco:ont00001536":[736.4,1649.3]},"ex:opArea>ex:opHighGround|ex:opArea>ex:opHighGround|ex:opArea>ex:opLowGround|ex:opArea>ex:opLowGround|ex:opAssist>ex:opEvac|ex:opAssist>ex:opFuel|ex:opAssist>ex:opSched|ex:opAssist>ex:opSupport|ex:opDirective>ex:opFuel|ex:opEvac>ex:opArea|ex:opEvacGroup>ex:opEvac|ex:opEvacUnit>ex:opEvac|ex:opHMM>ex:opSupport|ex:opHighAltitude>ex:opEarth|ex:opHighAltitude>ex:opHighGround|ex:opHighCard>10000.0|ex:opHighCard>cco:ont00001714|ex:opHighGround>ex:opHighPoint|ex:opHighReading>ex:opHighAltitude|ex:opHighReading>ex:opHighCard|ex:opHighReading>ex:opHighPoint|ex:opHighReading>ex:opSeaLevel|ex:opLowAltitude>ex:opEarth|ex:opLowAltitude>ex:opLowGround|ex:opLowCard>6000.0|ex:opLowCard>cco:ont00001714|ex:opLowGround>ex:opHighGround|ex:opLowGround>ex:opLowPoint|ex:opLowReading>ex:opLowAltitude|ex:opLowReading>ex:opLowCard|ex:opLowReading>ex:opLowPoint|ex:opLowReading>ex:opSeaLevel|ex:opNeutral>ex:opEvacGroup|ex:opSched>ex:opDirective|ex:opSquadron>ex:opSched":{"ex:opAssist":[-1264.0,198.8],"ex:opSched":[-1809.0,383.1],"ex:opSupport":[-1532.8,-170.0],"ex:opFuel":[-1251.6,756.8],"ex:opSquadron":[-1499.6,519.2],"ex:opHMM":[-1794.4,-442.1],"ex:opDirective":[-1706.2,831.1],"ex:opEvac":[-674.9,21.7],"ex:opEvacUnit":[-598.6,404.5],"ex:opEvacGroup":[-759.8,-413.1],"ex:opNeutral":[-839.6,-781.9],"ex:opArea":[-50.7,-25.7],"ex:opLowGround":[214.6,-313.8],"ex:opLowPoint":[589.2,-842.1],"ex:opLowAltitude":[631.5,-459.2],"ex:opEarth":[605.4,-67.0],"ex:opLowReading":[1155.8,-770.7],"ex:opSeaLevel":[1784.9,-131.6],"ex:opLowCard":[1069.2,-441.1],"cco:ont00001714":[1018.2,-91.9],"6000.0":[1370.6,-285.7],"ex:opHighGround":[247.4,226.3],"ex:opHighPoint":[674.4,704.1],"ex:opHighAltitude":[679.5,320.3],"ex:opHighReading":[1228.6,567.7],"ex:opHighCard":[1115.7,246.2],"10000.0":[1396.4,55.9]},"ex:opArea>cco:ont00000567|ex:opArea>ex:opHighGround|ex:opArea>ex:opHighGround|ex:opArea>ex:opLowGround|ex:opArea>ex:opLowGround|ex:opAssist>bfo:0000015|ex:opAssist>ex:opEvac|ex:opAssist>ex:opFuel|ex:opAssist>ex:opSched|ex:opAssist>ex:opSupport|ex:opDirective>cco:ont00000965|ex:opDirective>ex:opFuel|ex:opEarth>bfo:0000040|ex:opEvac>bfo:0000015|ex:opEvac>ex:opArea|ex:opEvacGroup>cco:ont00000914|ex:opEvacGroup>cco:ont00001017|ex:opEvacGroup>ex:opEvac|ex:opEvacUnit>cco:ont00001180|ex:opEvacUnit>ex:opEvac|ex:opFuel>bfo:0000015|ex:opHMM>cco:ont00001180|ex:opHMM>ex:opSupport|ex:opHighAltitude>cco:ont00002101|ex:opHighAltitude>ex:opEarth|ex:opHighAltitude>ex:opHighGround|ex:opHighCard>10000.0|ex:opHighCard>cco:ont00000253|ex:opHighCard>cco:ont00001714|ex:opHighGround>cco:ont00000472|ex:opHighGround>ex:opHighPoint|ex:opHighPoint>bfo:0000147|ex:opHighReading>cco:ont00001163|ex:opHighReading>ex:opHighAltitude|ex:opHighReading>ex:opHighCard|ex:opHighReading>ex:opHighPoint|ex:opHighReading>ex:opSeaLevel|ex:opLowAltitude>cco:ont00002101|ex:opLowAltitude>ex:opEarth|ex:opLowAltitude>ex:opLowGround|ex:opLowCard>6000.0|ex:opLowCard>cco:ont00000253|ex:opLowCard>cco:ont00001714|ex:opLowGround>cco:ont00000472|ex:opLowGround>ex:opHighGround|ex:opLowGround>ex:opLowPoint|ex:opLowPoint>bfo:0000147|ex:opLowReading>cco:ont00001163|ex:opLowReading>ex:opLowAltitude|ex:opLowReading>ex:opLowCard|ex:opLowReading>ex:opLowPoint|ex:opLowReading>ex:opSeaLevel|ex:opNeutral>cco:ont00000486|ex:opNeutral>ex:opEvacGroup|ex:opSched>bfo:0000015|ex:opSched>ex:opDirective|ex:opSeaLevel>cco:ont00000722|ex:opSquadron>cco:ont00001180|ex:opSquadron>ex:opSched|ex:opSupport>bfo:0000015":{"ex:opAssist":[-3029.6,138.2],"ex:opSched":[-3622.8,2028.0],"ex:opSupport":[-4177.8,1450.5],"ex:opFuel":[-2360.8,1246.6],"ex:opSquadron":[-3011.4,2462.4],"ex:opHMM":[-3856.1,2874.9],"ex:opDirective":[-3062.8,1513.9],"ex:opEvac":[-1025.6,958.6],"ex:opEvacUnit":[-1551.6,2341.7],"ex:opEvacGroup":[1192.9,2157.4],"ex:opNeutral":[2665.2,2355.4],"ex:opArea":[-1013.1,-504.4],"ex:opLowGround":[381.5,1226.3],"ex:opLowPoint":[278.8,67.4],"ex:opLowAltitude":[1655.3,-196.7],"ex:opEarth":[3350.7,-2047.2],"ex:opLowReading":[937.0,35.2],"ex:opSeaLevel":[-23.3,-1282.0],"ex:opLowCard":[1685.0,-882.7],"cco:ont00001714":[823.1,-1568.0],"6000.0":[1071.6,-675.2],"ex:opHighGround":[-1219.8,-2821.0],"ex:opHighPoint":[-676.4,-2361.0],"ex:opHighAltitude":[2267.8,-2444.0],"ex:opHighReading":[460.8,-2306.4],"ex:opHighCard":[1211.1,-2111.7],"10000.0":[1460.4,-1514.3],"bfo:0000015":[-1648.7,1434.8],"cco:ont00001180":[-2481.5,2968.8],"cco:ont00000965":[-2959.9,874.6],"cco:ont00000914":[1579.9,2998.0],"cco:ont00001017":[1937.2,1656.0],"cco:ont00000486":[3397.1,2028.6],"cco:ont00000567":[-2011.8,-1049.5],"cco:ont00000472":[4205.6,-2449.6],"bfo:0000147":[-70.4,-569.7],"cco:ont00002101":[2262.5,-1313.4],"bfo:0000040":[2677.3,-1869.8],"cco:ont00001163":[534.7,-974.8],"cco:ont00000722":[-136.4,-1944.4],"cco:ont00000253":[1904.1,-1931.5]}};
