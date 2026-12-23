/* All decisions about identity and membership use source identifiers, never labels.
   The two draft vocabulary mappings are a projection, leaving the evidence intact. */
function createComposer(data) {
  const {catalog:c, salt, supplements:x, terms, profiles} = data;
  const examples={...c.examples,...x.examples}, steps={...c.steps,...x.steps,...salt.steps},
    actions={...examples,...salt.actions}, templates=c.templates,
    kinds={...terms.kinds,...x.kinds}, labels={...terms.labels,...x.labels},
    vocab={...terms.vocabulary,...x.vocabulary};
  for(const id of Object.keys(salt.labels)) if(!labels[id]) {
    labels[id]=salt.labels[id]; kinds[id]='instance'; vocab[id]='Example';
  }
  const own=(o,k)=>Object.hasOwn(o,k), uniq=a=>[...new Set(a)];
  const assert=(v,msg)=>{if(!v) throw Error(msg)};
  const prefix=c.namespaces;
  const iri=k=>k.replace(/^(\w+):/,(_,p)=>prefix[p]||p+':');
  const kind=k=>kinds[k]||'literal';
  const literal=k=>k.replace(/^"([\s\S]*)"(\^\^xsd:\w+|@\S+)?$/,'$1').replaceAll('\\"','"');
  const source=k=>steps[k]?.origin||k;
  const units=id=>actions[id]?.local||[id];
  function closure(id,seen=new Set()){
    for(const p of actions[id].requires) if(!seen.has(p)) closure(p,seen);
    seen.add(id);return [...seen]
  }
  function plan(id){return closure(id).flatMap(units)}
  // The example identifiers carry identity. Numbered diagram names and
  // lexical annotations never change the assertions emitted by emit().
  const dispositionNames={
    'ex:disposition':'solubility','ex:gdcFault':'susceptibility to failure under load',
    'ex:blueHue':'blue coloration','ex:brownHue':'brown coloration','ex:grFit':'socket compatibility','ex:rangeCarCapability':'driving range capability',
    'ex:runRange':'submerged range capability','ur:Flight':'Flight ability',
    'ur:LaserAbility':'Beam emission ability','ur:Travel':'Transportation capability'
  };
  const captions={
    'ex:springInstant':'time of day','ex:springMonth':'calendar month','ex:springSeason':'multi-month temporal interval',
    'ex:rxOct':'prescribing day','ex:rxNov':'radiography day',
    'ur:date23':'targeting day','ur:date24':'response day','ur:fri1':'Friday 1','ur:fri2':'Friday 2',
    'ur:expression':'Friday expression','ex:airInstant1':'time of day 1','ex:airInstant2':'time of day 2',
    'ex:airInstant3':'time of day 3','ex:arrive':'arrival instant','ex:depart':'departure instant',
    'ex:lifeBirthDay':'birth date','ex:lifeDeathDay':'death date','ex:studyAwardDay':'graduation day',
    'ex:janDay':'calendar day','ex:janMonth':'calendar month','ex:janYear':'calendar year',
    'ex:presDay':'inauguration day','ex:presSpan':'presidential term','ex:execSpan':'executive tenure interval',
    'ex:dbaDay':'appointment day','ex:gainDay':'role acquisition day',
    'ex:dbaPeriod':'work interval','ex:dbaPaymentDay':'payment day','ex:wholeSpan':'flight interval',
    'ex:jumpFirst':'jump interval 1','ex:jumpSecond':'jump interval 2','ex:jumpThird':'jump interval 3',
    'ex:jumpFourth':'jump interval 4','ex:jumpTotalSpan':'total jump interval',
    'ex:jumpCanopySpeed':'canopy descent speed','ex:jumpTerminal':'free fall speed'
  };
  const alias={...dispositionNames,...captions,'ex:crystal':'salt crystal',
    'ex:springEvent':'observation event','ex:springDistrict':'al-Kadhimya','ur:earth':'Earth',
    'ex:gdcFirstInference':'inference 1','ex:gdcSecondInference':'inference 2',
    'ex:gdcBaseline':'baseline entry 1','ex:gdcLaterBaseline':'baseline entry 2',
    'ex:gdcExampleOne':'reference 1','ex:gdcExampleTwo':'reference 2',
    'ex:gdcOtherRun':'execution 2','ex:labCopy':'laboratory sheet 2',
    'ex:gapPistol':'pistol','ex:gapCartridge':'cartridge',
    'ur:car':'completed Civic','ur:note':'paper note','ur:utterance':'utterance',
    'ur:use1':'Friday expression 1','ur:use2':'Friday expression 2',
    'ex:airObservation1':'flight observation 1','ex:airObservation2':'flight observation 2','ex:airObservation3':'flight observation 3'
  };
  // These local individuals have a given name, designation, code, or exact
  // content. A proper noun in a description ("Alex’s role") is not enough.
  const namedExamples=new Set([
    'grAlex','grSam','grKim','grPat','grLee','rxBill','rxSmith','addrAlice','taskTom',
    'brett','adam','brownName','jumpPerson','presHolder','execPerson','dbaPerson',
    'doctor','birthPerson','lifePerson',
    'grNorth','grSouth','opEarth','opHMM','opSquadron','opEvacUnit','sortieFleet','alliedUK',
    'alliedUS','execCompany','dbaCompany','practice','studyUniversity',
    'addrCity','addrState','wien','airLandmark1','airLandmark2','airLandmark3',
    'roadFeature2','roadFeature3','esb','nyc','nys','portland','jfk','lax','buffalo',
    'springCity','springDistrict',
    'algorithm','gdcOtherMethod','ratePhoneModel','rateUnit','dieselEngineA','dieselEngineB',
    'dieselEngineC','linerName','partName','motorOne','motorTwo','gdcSpecimen','endA',
    'endB','gapModel','opModel','sortieCarrier','flight','a321',
    'gdcArticleV','gdcConstitution','gdcPayClause','gdcProposal','gdcRatification',
    'gdcEditionField91','gdcInventory91','gdcVersion91','gdcEditionField93',
    'gdcInventory93','gdcVersion93','gdcEurope','gdcMadrid','gdcSpain',
    'gdcMadridRule','gdcSpainRule','opSeaLevel'
  ].map(s=>'ex:'+s).concat(['ur:earth','ur:factory','ur:army','ur:blueprint']));
  const contextNames={
    'ex:brownName':'personal name','ex:doctor':'doctor','ex:birthPerson':'birth record','ex:lifePerson':'life history'
  };
  const proper=/^(?:[A-Z][A-Z0-9]|[A-Z]\.|[“"0-9]|Alex|Sam’s|Kim|US |UK |English|German|Superman|Krypton|Friday|Red Team|Buffalo|C-130)/;
  const nominal=value=>proper.test(value)?value:value.charAt(0).toLowerCase()+value.slice(1);
  const numbered=value=>/\s[1-9]\d*$/.test(value)?value:value+' 1';
  // Archival keys identify reusable fragments of an expression, never
  // additional named OWL classes. Recompute their conjuncts after every edit.
  const heads={
    'ur:Hero':'Person','ur:RockyWorld':'World','ur:EmitterEye':'Eye',
    'ur:Civic':'Vehicle','ur:Scenario':'Attack','ur:Targeting':'Targeting',
    'ur:Response':'Response','ur:Start':'Start','ur:FutureFriday':'Friday'
  };
  const blank=k=>'_:class'+k.slice(3);
  const sourceClass=new Map(Object.keys(heads).map(k=>[blank(k),k]));
  for(const id of sourceClass.keys()){kinds[id]='class';vocab[id]='External'}
  function expressions(keys){
    const nested=keys.some(k=>source(k)==='U7');
    const resolve=k=>own(heads,k)&&(nested||!['ur:Targeting','ur:Response'].includes(k))?blank(k):k;
    const sets=new Map();
    for(const key of keys){
      const s=steps[key], [from,to]=s.values.map(resolve);
      if(!sourceClass.has(from))continue;
      if(!sets.has(from))sets.set(from,new Map());
      const q={LG02:'class',LG04:'some',LG06:'value'}[s.code],p=s.properties[0];
      assert(q,'Unknown anonymous class condition');
      sets.get(from).set(JSON.stringify([q,p,to]),{q,p,to});
    }
    return {resolve,sets}
  }
  const classCaption=k=>heads[sourceClass.get(k)||k];
  function vocabulary(state) {
    const overlay=Object.assign({},...Object.entries(profiles).map(([k,v],i)=>state.profile[i]==='1'?v.terms:{}));
    const project=k=>overlay[k]?.[0]||k;
    const local=Object.assign({},...state.items.filter(custom).map(id=>steps[id].names));
    const raw=k=>local[k]||alias[k]||overlay[k]?.[1]||(state.home==='salt'&&salt.labels[k])||labels[k]||literal(k);
    const declared=k=>kind(k)==='instance'&&(own(local,k)||namedExamples.has(k)||
      ['CCO','QUDT'].includes(vocab[k])||(state.home==='salt'&&['ex:report','ex:converted'].includes(k)));
    const base=k=>declared(k)?raw(k):nominal(raw(k));
    const displayName=k=>declared(k)?base(k):numbered(base(k));
    const occupied=new Set(),assigned=new Map();
    const termsInUse=uniq([...(state.home==='salt'?[salt.seed[0]]:[]),...flat(state.items).flatMap(k=>[...steps[k].values,...steps[k].types.map(a=>a[0])])]);
    // Reserve given names before assigning generic numerals. A homonym in a
    // second example remains a distinct individual with a contextual suffix.
    const rank=k=>own(local,k)?0:declared(k)?1:2;
    for(const k of termsInUse.filter(v=>kind(v)==='instance').sort((a,b)=>rank(a)-rank(b))){
      let display=displayName(k);
      if(occupied.has(display.toLowerCase())&&declared(k))display+=' ('+(contextNames[k]||'named individual')+')';
      if(occupied.has(display.toLowerCase()))display=numbered(display);
      while(occupied.has(display.toLowerCase()))display=display.replace(/\d+$/,d=>String(BigInt(d)+1n));
      occupied.add(display.toLowerCase());assigned.set(k,display)
    }
    const name=k=>{
      if(k==='a')return 'type';
      if(k==='rdfs:label')return 'label';
      if(sourceClass.has(k))return 'Anonymous class';
      if(kind(k)==='instance')return assigned.get(k)||displayName(k);
      if(k.startsWith('"'))return k.replace(/\^\^xsd:\w+$/,'');
      return raw(k)
    };
    const tone=k=>project(k).startsWith('cco:')?'cco':k.startsWith('bfo:')||vocab[k]==='BFO'?'bfo':
      ['QUDT','External'].includes(vocab[k])||k==='a'||k.startsWith('rdfs:')?'external':'example';
    return {project,name,tone,base,declared}
  }
  // Each step emits its exact RDF assertion(s) once. OWL expressions stay grouped.
  function emit(s,project=k=>k) {
    const {code,types,form}=s, t=templates[code], mode=t.kind;
    assert(own(t.forms,form)&&JSON.stringify(t.forms[form].properties)===JSON.stringify(s.properties),'Unregistered form');
    const v=s.values.map(project), p=s.properties.map(project), [a,b]=v;
    const out=types.map(([y,cl])=>project(y)+' a '+project(cl)+' .');
    if(code==='LG01'&&!p.length) out.push('[] a owl:AllDifferent ; owl:distinctMembers ( '+v.join(' ')+' ) .');
    else if(code==='LG08') out.push(a+' owl:equivalentClass [ a owl:Class ; owl:unionOf ( '+v.slice(1).join(' ')+' ) ] .');
    else if(/^LG0[3-7]$/.test(code)){
      const q={LG03:'owl:allValuesFrom',LG04:'owl:someValuesFrom',LG05:'owl:allValuesFrom',LG06:'owl:hasValue',LG07:'owl:qualifiedCardinality "2"^^xsd:nonNegativeInteger ; owl:onClass'}[code];
      out.push([a,code==='LG03'?'a':'rdfs:subClassOf','[ a owl:Restriction ; owl:onProperty',p[0],';',q,b,'] .'].join(' '));
    }else{
      assert(v.length===p.length+1,'Wrong number of slots');
      out.push([a,p[0],b,'.'].join(' '));
      if(p.length===2)out.push([mode==='chain'?b:a,p[1],v[2],'.'].join(' '));
    }
    return out
  }
  const flat=items=>items.flatMap(units);
  const archiveStatements=(ids,project)=>uniq(flat(ids).flatMap(k=>emit(steps[k],project))).sort();
  // Serialize class expressions as intersections. The short diagram arrows
  // do not assert property values on OWL classes or introduce individuals.
  function statements(ids,project=k=>k){
    const keys=flat(ids);
    if(!keys.some(k=>steps[k].origin.startsWith('U')))return archiveStatements(ids,project);
    const {sets,resolve}=expressions(keys),lines=[],written=new Set();
    function operand(raw){
      const id=resolve(raw);
      if(!sourceClass.has(id))return project(id);
      if(written.has(id))return id;
      const terms=[...(sets.get(id)?.values()||[])].map(({q,p,to})=>q==='class'?operand(to):
        '[ a owl:Restriction ; owl:onProperty '+project(p)+' ; owl:'+(q==='value'?'hasValue':'someValuesFrom')+' '+operand(to)+' ]');
      if(terms.length<2)return terms[0]||'owl:Thing';
      written.add(id);
      lines.push(id+' a owl:Class ; owl:intersectionOf (\n    '+terms.join('\n    ')+'\n) .');
      return id
    }
    for(const key of keys){
      const s=steps[key];
      if(sourceClass.has(resolve(s.values[0]))){
        for(const [v,t] of s.types)lines.push(operand(v)+' a '+operand(t)+' .')
      }else lines.push(...emit(s,operand))
    }
    // A guided build can contain a condition before the description
    // using it is added. Preserve this unfinished expression as a blank
    // class without asserting that any individual instantiates it.
    const referenced=new Set(keys.flatMap(k=>steps[k].values.slice(1).map(resolve)));
    for(const id of sets.keys())if(!referenced.has(id)){
      const condition=operand(id);
      if(condition!==id)lines.push(id+' a owl:Class ; rdfs:subClassOf '+condition+' .')
    }
    return uniq(lines).sort()
  }
  // Use the recipe assertions, never the display arrows. This also preserves
  // asserted types, hidden prerequisites and conjuncts behind an overview.
  function turtle(state){
    const g=graph({...state,types:true});
    const triples=new Set(statements(state.items,g.project));
    if(state.home==='salt'){
      const [crystal,material]=salt.seed.map(g.project);
      triples.add(crystal+' a '+material+' .')
    }
    // Labels are annotations on local example identifiers. A supplied name
    // is always quoted as a literal and can never become a Turtle identifier.
    const labels=new Set();
    for(const n of g.nodes){
      const key=g.project(n.id);
      if(n.kind==='literal'||n.anonymous||!iri(key).startsWith('https://example.org/'))continue;
      labels.add(key+' rdfs:label '+JSON.stringify(n.label)+' .')
    }
    for(const e of g.edges)if(e.annotation){
      labels.add(g.project(e.from)+' rdfs:label '+e.to+' .')
    }
    const body=[...triples].sort().join('\n')+(labels.size?'\n\n'+[...labels].sort().join('\n'):'');
    const prefixes=Object.entries(prefix).filter(([name])=>body.includes(name+':'))
      .map(([name,base])=>'@prefix '+name+': <'+base+'> .').join('\n');
    return '# CCO design pattern · 3.0 draft\n'+prefixes+'\n\n'+body+'\n'
  }
  function create(home='salt',walk=false,previous={}) {
    return {home,items:home==='salt'?walk?[]:['K1','K2','K3','K4']:home==='blank'||walk?[]:closure(home),
      profile:previous.profile||'11',types:previous.types||false,positions:{},walk};
  }
  function graph(state) {
    const {project,name,tone,base,declared}=vocabulary(state);
    const {resolve,sets}=expressions(flat(state.items));
    const types=new Map(), nodes=new Map(), edges=new Map(), facts=new Map();
    const node=(id,k)=>{
      if(!nodes.has(id))nodes.set(id,{id,kind:kind(id),label:name(id),tone:tone(id),by:new Set()});
      const n=nodes.get(id);n.by.add(k);
      if(sourceClass.has(id)){
        const size=sets.get(id)?.size||0;
        Object.assign(n,{anonymous:true,sourceClass:sourceClass.get(id),conditions:[...(sets.get(id)?.values()||[])],
          sub:classCaption(id)+' · '+size+(size===1?' condition':' conditions')})
      }
    };
    function link(from,p,to,key,qual='',isType=false){
      node(from,key);node(to,key);
      const edgeKey=JSON.stringify([from,p,to,qual]);
      if(!edges.has(edgeKey))edges.set(edgeKey,{from,to,property:p,label:name(p)+(qual==='only'?' only':''),tone:tone(p),dashed:false,by:new Set(),qual,isType,annotation:p==='rdfs:label'});
      edges.get(edgeKey).by.add(key);
    }
    function type(a,t,k){
      if(!types.has(a))types.set(a,new Map());
      if(!types.get(a).has(t))types.get(a).set(t,new Set());
      types.get(a).get(t).add(k)
    }
    if(state.home==='salt'){node(salt.seed[0],'seed');type(...salt.seed,'seed')}
    for(const key of flat(state.items)){
      const s=steps[key], t=templates[s.code], v=s.values.map(resolve),p=s.properties;
      for(const [a,b] of s.types) type(resolve(a),resolve(b),key);
      const expr=emit(s,project).at(-1);
      if(!facts.has(expr))facts.set(expr,{keys:[],step:s});
      facts.get(expr).keys.push(key);
      if(s.code==='LG01'&&!p.length){
        // A list denotes pairwise distinctness, not just adjacent differences.
        for(let i=0;i<v.length;i++) for(let j=i+1;j<v.length;j++) link(v[i],'owl:differentFrom',v[j],key);
      } else if(s.code==='LG08'){
        for(const to of v.slice(1)) link(v[0],p[0],to,key,'≡');
      } else {
        const q={LG03:'only',LG04:'some',LG05:'only',LG06:'value',LG07:'exactly 2'}[s.code];
        // "Describes only" goes straight to the whole anonymous filler.
        // Each outgoing edge of the filler is a conjunct of that expression.
        link(v[0],p[0],v[1],key,q||'');
        if(p.length===2)link(v[t.kind==='chain'?1:0],p[1],v[2],key);
      }
    }
    for(const [a,cs] of types) for(const [cl,keys] of cs) {
      for(const key of keys)node(a,key);
      if(state.types||nodes.has(cl)) for(const key of keys)link(a,'a',cl,key,'',true);
    }
    // Lexical labels are display annotations. No data property or date
    // precision is inferred from their printed form.
    for(const n of [...nodes.values()]){
      if(!own(captions,n.id))continue;
      const text=({'ur:expression':'Next Friday','ex:springInstant':'May 17th at 1:38pm EDT',
        'ex:springSeason':'Spring 2004'})[n.id]||labels[n.id];
      for(const k of n.by)link(n.id,'rdfs:label',JSON.stringify(text),k)
    }
    return {nodes:[...nodes.values()],edges:[...edges.values()],types,facts,byId:nodes,project,name,tone,base,declared}
  }
  const instance=v=>kind(v)==='instance'&&vocab[v]==='Example';
  const anchor=v=>instance(v)||(kind(v)==='class'&&vocab[v]==='Example');
  const sourceTerm=id=>sourceClass.get(id)||id;
  const anchors=ids=>new Set(flat(ids).flatMap(k=>steps[k].values.filter(anchor)));
  /* Adapt an audited relation form to explicitly typed entities. Class axioms
     and untyped examples stay in their original recipes. Each new individual
     gets its own identifier. Names are presentation data, never identity keys. */
  const authored=Object.keys(steps);
  const patterns=[];
  const signatures=new Set();
  for(const key of authored){
    const s=steps[key];
    if(s.code.startsWith('LG')||!examples[s.origin])continue;
    const types=plan(s.origin).flatMap(k=>steps[k].types);
    const slots=s.values.map(v=>instance(v)?uniq(types.filter(([a])=>a===v).map(([,t])=>t)).sort():null);
    if(slots.some(a=>a&&!a.length)||!slots.some(Boolean))continue;
    const signature=JSON.stringify([s.code,s.form,...slots.map((a,i)=>a||s.values[i])]);
    if(!signatures.has(signature)){patterns.push({key,code:s.code,slots});signatures.add(signature)}
  }
  const custom=k=>typeof k==='string'&&k.startsWith('Z_');
  function candidates(state,selected=null){
    const g=graph(state), result=[];
    for(const {key,slots,code} of patterns){
      const s=steps[key];
      const matches=slots.map(cs=>!cs?[]:[...g.types].filter(([v,set])=>
        kind(v)==='instance'&&cs.every(c=>set.has(c))).map(([v])=>v));
      if(g.nodes.length&&!matches.flat().length)continue;
      if(selected&&!matches.flat().includes(selected))continue;
      result.push({key,slots,code,matches})
    }
    return result
  }
  const encoded=spec=>'Z_'+btoa(Array.from(new TextEncoder().encode(JSON.stringify(spec)),c=>String.fromCharCode(c)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  function decode(k){
    const str=atob(k.slice(2).replaceAll('-','+').replaceAll('_','/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(str,c=>c.charCodeAt(0))))
  }
  function bind(state,key,inputs,number){
    const opt=candidates(state).find(c=>c.key===key),s=steps[key];
    assert(opt&&Array.isArray(inputs)&&inputs.length===opt.slots.length,'Choose a compatible example.');
    const g=graph(state),used=state.items.filter(custom).map(k=>steps[k].serial);
    const serial=number??(1+Math.max(0,...used));
    assert(used.length<200,'This composition has reached 200 custom steps.');
    assert(Number.isSafeInteger(serial)&&serial>0&&serial<100000&&!used.includes(serial),'Invalid instance number.');
    const names={},types=[],reused=[];
    const values=opt.slots.map((cs,i)=>{
      const input=inputs[i];
      if(!cs){assert(input===null,'Fixed term changed.');return s.values[i]}
      assert(typeof input==='string','Choose an entity.');
      if(input.startsWith('+')){
        const text=input.slice(1).trim();
        assert(text.length&&text.length<=64&&!/[\x00-\x1F]/.test(text),'Enter a short name for each new entity.');
        assert(![...g.nodes.filter(n=>n.kind==='instance').flatMap(n=>[n.label,g.base(n.id)]),...Object.values(names)].some(n=>n.toLowerCase()===text.toLowerCase()),'That name is in use. Reuse the entity or choose a distinct name.');
        const id='ex:local_'+serial+'_'+i;
        names[id]=text;for(const c of cs)types.push([id,c]);return id
      }
      assert(opt.matches[i].includes(input),'This entity lacks a required type.');
      reused.push([input,cs]);return input
    });
    assert(!g.nodes.length||reused.length,'Choose an existing entity to connect this step.');
    assert(uniq(values).length===values.length,'Use distinct entities for these positions.');
    const keyId=encoded([key,inputs,serial]);
    assert(!state.items.includes(keyId),'This step is already present.');
    const step={...s,origin:keyId,values,types,names,reused,serial};
    const prior=flat(state.items).map(k=>steps[k]);
    const claims=new Set(prior.flatMap(r=>emit(r)));
    assert(emit(step).slice(types.length).every(line=>!claims.has(line)),'That relationship is already present.');
    if(['ME05','ME04','ME06','ME07','ME02','ME03','SP06','TM06'].includes(step.code))
      assert(!prior.some(r=>r.code===step.code&&r.values[0]===values[0]),'Use a separate report or field for another value.');
    if(['ME05','ME07'].includes(step.code))
      assert(prior.some(r=>r.code==='ME04'&&r.values[0]===values[0]),'Choose a report that already expresses a result.');
    for(const id of Object.keys(names)){kinds[id]='instance';vocab[id]='Example'}
    steps[keyId]=step;
    actions[keyId]={id:keyId,title:templates[s.code].name,local:[keyId],requires:[],note:templates[s.code].form};
    const out={...state,items:[...state.items,keyId],positions:{}};
    assert(save(out).length<110000,'Composition is too large for this link format.');
    return out
  }
  function stillSupported(home,items){
    const supported=new Map();
    function put(v,t){if(!supported.has(v))supported.set(v,new Set());supported.get(v).add(t)}
    if(home==='salt')put(...salt.seed);
    return items.filter(id=>{
      if(custom(id)&&!steps[id].reused.every(([v,cs])=>cs.every(c=>supported.get(v)?.has(c))))return false;
      for(const k of units(id))for(const [v,c] of steps[k].types)put(v,c);
      return true
    })
  }
  function present(items,id){
    const keys=new Set(flat(items));
    return units(id).every(k=>keys.has(k))
  }
  function available(state,id){
    const action=actions[source(id)];
    if(custom(id)||!action||present(state.items,id))return false;
    if(!action.requires.every(r=>present(state.items,r)))return false;
    if(state.home==='salt')return own(salt.actions,id);
    if(own(salt.actions,source(id)))return false;
    if(action.requires.length)return true;
    const a=anchors(state.items), b=anchors([id]);
    if(!state.items.length) return state.home==='blank'||(state.walk&&plan(state.home).includes(id));
    // A prescribed recipe may introduce disconnected components before joining them.
    if(state.walk&&own(examples,state.home)&&plan(state.home).includes(id))return true;
    if(state.items.some(q=>source(q)===source(id)))return true;
    return [...b].some(k=>a.has(k))
  }
  function add(state,id) {
    assert(available(state,id),'This step needs a compatible context.');
    const items=state.items.slice();
    // A partially built recipe is completed without replaying existing steps.
    if(own(actions,id)){
      const partial=items.filter(k=>units(id).includes(k));
      if(partial.length)return {...state,items:items.concat(units(id).filter(k=>!partial.includes(k))),positions:{}}
    }
    return {...state,items:items.concat(id),positions:{}}
  }
  function remove(state,id){
    let items=state.items.filter(k=>k!==id);
    // Recompute the dependency closure to a fixed point, never by truncating the timeline.
    while(true){
      const kept=items.filter(k=>actions[source(k)].requires.every(q=>present(items,q)));
      const next=kept.some(custom)?stillSupported(state.home,kept):kept;
      if(next.length===items.length)break;
      items=next;
    }
    return {...state,items,positions:{},walk:state.walk||(!items.length&&own(examples,state.home))}
  }
  function next(state,selected=null){
    const keys=new Set(flat(state.items)), active=anchors(state.items), last=state.items.at(-1);
    const hits=id=>selected&&units(id).some(k=>steps[k].values.includes(sourceTerm(selected)));
    let ids=[];
    if(state.home==='salt'){
      const priority=['K1','K2','K3','K4','K5','K6','K7','K8','K9','K10','K11','K12','K13','K14','K18','K15','K16','K17'];
      const seq={K5:'K6',K6:'K7',K7:'K8',K8:'K9',K10:'K11',K12:'K13',K15:'K16'};
      ids=priority.filter(id=>available(state,id)).sort((a,b)=>Number(b===seq[last])-Number(a===seq[last]));
    }else{
      if(state.walk&&own(examples,state.home)){
        const todo=plan(state.home).filter(k=>!keys.has(k)&&available(state,k));
        const connected=k=>steps[k].values.some(v=>active.has(v));
        ids.push(...todo.sort((a,b)=>Number(connected(b))-Number(connected(a))));
      }
      if(state.items.length){
        const missing=uniq(state.items.map(source)).filter(k=>!present(state.items,k));
        for(const q of missing)ids.push(...units(q).filter(k=>!keys.has(k)&&available(state,k)));
        const others=Object.keys(examples).filter(id=>!missing.includes(id)&&available(state,id)&&!(state.walk&&own(examples,state.home)&&closure(state.home).includes(id)));
        const rank=k=>actions[k].requires.includes(source(last))?2:actions[k].requires.length?1:0;
        ids.push(...others.sort((a,b)=>rank(b)-rank(a)))
      }
    }
    return uniq(ids).sort((a,b)=>Number(hits(b)||false)-Number(hits(a)||false))
  }
  function save(s){
    const positions=Object.entries(s.positions||{}).map(([k,p])=>[k,Math.round(p.x),Math.round(p.y)]);
    const spec=[s.home,s.items,s.profile,+s.types,+s.walk,positions];
    return '#cco1='+encodeURIComponent(JSON.stringify(spec)).replaceAll('%2C',',').replaceAll('%5B','[').replaceAll('%5D',']')
  }
  function read(hash){
    if(!hash)return create();
    if(!hash.startsWith('#cco1=')){
      const ids=hash.slice(1).split('+');
      if(ids[0]==='salt'&&ids.length===1)return create();
      assert(ids.length&&ids.every(k=>own(examples,k)),'Unknown pattern');
      // The first website allowed any subset of its eight patterns. Keep
      // those URLs readable, without weakening the checks on new additions.
      if(ids.every(k=>['M1','M2','M3','M4','R1','P1','S1','S2'].includes(k)))
        return {...create(ids[0]),items:uniq(ids.flatMap(k=>closure(k)))};
      let s=create(ids[0]);
      for(const id of ids.slice(1))for(const k of closure(id))if(!present(s.items,k))s=add(s,k);
      return s
    }
    assert(hash.length<=120000,'Link too long');
    const [home,items,profile,t,w,pos]=JSON.parse(decodeURIComponent(hash.slice(6)));
    assert(typeof home==='string'&&(['salt','blank'].includes(home)||own(examples,home)),'Unknown workspace');
    assert(typeof profile==='string'&&/^[01]{2}$/.test(profile)&&[0,1].includes(t)&&[0,1].includes(w),'Invalid display settings');
    assert(Array.isArray(items)&&items.length<=authored.length+200&&items.every(k=>typeof k==='string'&&(custom(k)||((own(actions,k)||own(steps,k))&&(home==='salt'?own(salt.actions,k):!own(salt.actions,source(k)))))),'Unknown step');
    if(items.some(custom)){
      const replay={home,items:[],profile,types:!!t,positions:{},walk:!!w};
      for(const k of items){
        if(custom(k)){
          const spec=decode(k);
          assert(Array.isArray(spec)&&spec.length===3&&typeof spec[0]==='string','Invalid custom step');
          const next=bind(replay,...spec);assert(next.items.at(-1)===k,'Noncanonical step');
        }
        replay.items.push(k)
      }
    }
    const all=flat(items), set=new Set(all);
    assert(set.size===all.length&&items.every(k=>actions[source(k)].requires.every(p=>units(p).every(l=>set.has(l)))),'Duplicate or missing step');
    const s={home,items,profile,types:!!t,walk:!!w,positions:{}};
    const {byId}=graph(s);
    const legacy=Array.isArray(pos)&&items.some(k=>/^U[1-8]$/.test(source(k)))&&pos.some(v=>Array.isArray(v)&&/^_:r[0-9a-z_]+$/.test(v[0]));
    // Full A306 bookmarks can retain other coordinates after the change
    // from intervening sites to relational altitude. Never infer a new class
    // assignment or substitute a new point from an obsolete layout key.
    const retired=items.includes('A306')?new Set(['ex:opHighGap','ex:opLowGap','bfo:0000029','cco:ont00000787']):new Set();
    assert(Array.isArray(pos)&&pos.length<=byId.size+retired.size+(legacy?50:0),'Invalid positions');
    for(const [k,x,y] of pos){
      if(legacy&&/^_:r[0-9a-z_]+$/.test(k))continue;
      if(retired.has(k)&&!byId.has(k))continue;
      const nodeKey=own(heads,k)&&byId.has(blank(k))?blank(k):k;
      assert(typeof k==='string'&&byId.has(nodeKey)&&[x,y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e6),'Invalid node position');
      s.positions[nodeKey]={x,y}
    }
    return s
  }
  return {authored,custom,candidates,bind,examples,steps,actions,templates,salt,terms,x,c,profiles,labels,kinds,vocab,iri,kind,own,uniq,source,units,closure,plan,vocabulary,emit,flat,turtle,statements,archiveStatements,expressions,sourceTerm,classCaption,create,graph,present,available,add,remove,next,read,save,anchors}
}
if(typeof module!=='undefined')module.exports=createComposer;
