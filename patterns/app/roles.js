// The three routes are independently testable. Keep the examples separate
// from the evidential question of how a sentence was used in an inference.
const routes=[
  {id:'G1',tag:'D',title:'Specific dependence',short:'The mark matters',
   claim:'The label bears an identification role. That role specifically depends on the shape of this ink mark, which concretizes the code.',
   check:'The role would end if this mark were destroyed. Reprinting can preserve the code while replacing the mark and the role.',
   limit:'Sharing a label is insufficient. The dependence must be on this particular concretization.',
   test:'G11',next:'Replace the label'},
  {id:'P1',tag:'P',title:'Process realization',short:'The execution matters',
   claim:'A single execution realizes the operator’s role and concretizes the algorithm. The operator bears the role.',
   check:'Trace both arrows from the same run. A second run can realize the same role while executing a different algorithm.',
   limit:'A run alone cannot establish that an organization has designated the algorithm as its standard.',
   test:'G8',next:'Compare two runs'},
  {id:'G2',tag:'RC',title:'Role concretization',short:'The assignment matters',
   claim:'The reviewer bears an assigned role. The role itself concretizes the directive that specifies the reviewer’s duties.',
   check:'The assignment can already be in force before the first review. Carrying out the review is a further event.',
   limit:'A directive on file is insufficient. Its content must be embodied in this assigned role.',
   test:'G3',next:'Add the review'}
];
function compareRoles(){
  const rows=routes.map(r=>`<section class="routeRow"><h3><span>${r.tag}</span> ${r.title}</h3><p>${r.claim}</p><p><b>Test</b> &nbsp;${r.check}</p><p class="small">${r.limit}</p><div class="row">${button('open','Open '+r.id,'primary',r.id)}${button('open',r.next,'quiet',r.test)}</div></section>`).join('');
  show('Three ways to connect a role to a GDC',`<p>A generically dependent continuant (GDC) can be a code, an algorithm or a directive. In each case, a material entity bears the role. What connects the role to the content?</p>${rows}
  <section class="routeRow"><h3>What the three patterns leave open</h3><p>One case may satisfy several patterns. Each needs its own evidence at the relevant time. A claim of official standing needs an authorized decision, the identified content and a period of applicability.</p>
  <div class="row">${button('open','Baseline algorithm','quiet','G6')}${button('open','Assigned code','quiet','G9')}${button('open','Approved design','quiet','G10')}</div></section>
  <section class="routeRow"><h3>The argument test</h3><p>Does an output become a premise simply by appearing as an input later? A supposition can be an input too. Follow the shared sentence through the acts of affirmation.</p>${button('open','Open the argument','primary','G20')}</section>`)
}
function drawRoleGuide(){
  const root=$('roleGuide'),detail=$('roleExplanation');
  const selected=explicit(state).map(source),id=selected.at(-1)||state.home;
  const showGuide=examples[id]?.family==='gdc'&&state.home!=='salt';
  root.hidden=!showGuide;
  detail.hidden=true;detail.innerHTML='';root.innerHTML='';
  if(!showGuide)return;
  const current=routes.find(r=>r.id===id||r.test===id);
  const arg=['G5','G19','G20'].includes(id);
  root.innerHTML=routes.map(r=>button('open',r.tag+' · '+r.title,current===r?'current':'',r.id)).join('')+
    button('open','Argument',arg?'current':'','G20')+button('roleCompare','Compare','quiet');
  if(state.walk||!state.items.length)return;
  if(current){
    const r=current;
    detail.innerHTML=`<p><b>${r.short}.</b> ${id===r.id?r.claim:esc(actions[id].note)}</p>
      <p>${id===r.id?r.check:r.limit}</p><div class="row">${id===r.id?button('open',r.next,'quiet',r.test):button('open','Return to '+r.id,'quiet',r.id)}${button('roleCompare','Compare the three approaches','quiet')}</div>`;
  }else if(arg){
    const structure=E.present(state.items,'G20'),evidence=E.present(state.items,'G19');
    const chain=`<div class="argPair"><div><b>Argument 1</b><p>If Andrew is in Madrid, he is in Spain.<br>Andrew is in Madrid.</p><strong>∴ Andrew is in Spain.</strong></div>
      <div><b>Argument 2</b><p>If Andrew is in Spain, he is in Europe.<br><strong>Andrew is in Spain.</strong></p>∴ Andrew is in Europe.</div></div>`;
    const note=evidence?'Inference 1 concludes that Andrew is in Spain. Inference 2 takes the same content as an affirmed premise. Each affirmation belongs to its own inference.':
      structure?'The two arguments are distinct parts of a complex argument. The highlighted sentence is its subconclusion. The part links establish shared content. The inference view supplies evidence of affirmation.':
      'The first inference produces a statement that the second takes as input. That input could still be a supposition. Look for an act of affirmation within the second inference.';
    detail.innerHTML=`<h3>One sentence, two uses</h3>${structure?chain:''}<p>${note}</p>
    <div class="row">${structure?'':button('open','Argument structure','quiet','G20')}${id==='G5'?'':button('open','Inputs and outputs','quiet','G5')}${evidence?'':button('open','Show affirmations','quiet','G19')}
    ${(structure&&evidence)?'':button('joinArguments','Combine structure and evidence','quiet')}</div>`;
  }
  detail.hidden=!detail.innerHTML
}
function joinArguments(){
  // Add the missing view in one undo step and preserve any earlier selection.
  const missing=E.present(state.items,'G20')?'G19':'G20';
  let s={...state,auto:state.auto.slice()};
  for(const key of [missing,'G19'])for(const k of closure(key)){
    if(E.present(s.items,k))continue;
    if(!E.available(s,k))return toast('Open the complete argument to compare the views.');
    s=E.add(s,k);if(k==='G5')s.auto.push(k)
  }
  change(s)
}
