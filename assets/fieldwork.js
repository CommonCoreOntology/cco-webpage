(()=>{
 const tabs=[...document.querySelectorAll('[data-choice]')];
 const track=document.querySelector('.photo-strip');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const chapter=document.querySelector('.voyage#modules');
 const picker=document.querySelector('[data-story-choice]');
 let pending=false,active;
 if(track && tabs.length){
  const photos=[...track.querySelectorAll('[data-photo]')];
  const summaries=[...document.querySelectorAll('[data-case]')];
  let current=-1, settling, requested=null;
  function select(i,save=true){
   if(current===i||!tabs[i])return;
   current=i;
   const key=tabs[i].dataset.choice;
   tabs.forEach((tab,j)=>{
    if(i===j)tab.setAttribute('aria-current','true');
    else tab.removeAttribute('aria-current');
   });
   photos.forEach(photo=>{photo.inert=photo.dataset.photo!==key});
   summaries.forEach(el=>{el.hidden=el.dataset.case!==key});
   if(picker)picker.value=key;
   update();
   if(!save)return;
   const url=new URL(location.href);
   url.searchParams.set('case',key);
   try{history.replaceState(null,'',url.href)}catch{/* Some browsers limit history changes on local files. */}
  }
  let panelWidth=track.clientWidth;
  const nearest=()=>Math.min(tabs.length-1,Math.max(0,Math.round(track.scrollLeft/Math.max(1,panelWidth))));
  const position=(i,smooth)=>track.scrollTo({left:i*track.clientWidth,behavior:smooth&&!motion.matches?'smooth':'instant'});
  // A resize may deliver a scroll event before ResizeObserver runs. Align the
  // same photo to the new panel width before interpreting any swipe distance.
  function realign(){
   if(panelWidth===track.clientWidth)return false;
   panelWidth=track.clientWidth;
   clearTimeout(settling);requested=current;
   position(current,false);
   settling=setTimeout(settle,150);
   return true;
  }
  function settle(){if(realign())return;requested=null;select(nearest())}
  function choose(i,smooth=true){
   select(i);requested=i;position(i,smooth);
   clearTimeout(settling);settling=setTimeout(settle,500);
  }
  const key=new URLSearchParams(location.search).get('case');
  select(Math.max(0,tabs.findIndex(t=>t.dataset.choice===key)),false);
  position(current,false);
  if(picker){
   picker.parentElement.hidden=false;
   picker.addEventListener('change',()=>{
    // A different summary above the story may change the height of the page.
    const top=chapter.getBoundingClientRect().top;
    choose(tabs.findIndex(tab=>tab.dataset.choice===picker.value),false);
    const shift=chapter.getBoundingClientRect().top-top;
    if(shift)window.scrollBy({top:shift,behavior:'instant'});
   });
  }
  tabs.forEach((tab,i)=>{
   tab.addEventListener('click',e=>{
    if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();choose(i);
   });
   tab.addEventListener('keydown',e=>{
    const keys={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1};
    if(!(e.key in keys)||e.metaKey||e.ctrlKey||e.altKey)return;
    e.preventDefault();tabs[keys[e.key]].focus({preventScroll:true});choose(keys[e.key]);
   });
  });
  track.addEventListener('scroll',()=>{
   if(realign())return;
   if(requested===null)select(nearest());
   clearTimeout(settling);settling=setTimeout(settle,150);
  },{passive:true});
  if('ResizeObserver' in window)new ResizeObserver(realign).observe(track);
  else addEventListener('resize',realign);
 }
 // Keep normal vertical scrolling. Progress is derived from the chapter's location.
 function draw(){
  pending=false;
  const list=chapter.querySelector('.voyage-rows:not([hidden])');
  const visual=chapter.querySelector('[data-story]:not([hidden]) .port-drawing');
  if(!list||!visual)return;
  const rect=list.getBoundingClientRect();
  const art=visual.getBoundingClientRect();
  const middle=innerHeight*.48;
  let next=null;
  if(motion.matches){
   chapter.style.removeProperty('--progress');
   chapter.style.removeProperty('--approach');
  }else{
   if(rect.top<innerHeight&&rect.bottom>0){
    next=[...list.children].find(row=>row.getBoundingClientRect().bottom>=middle)||list.lastElementChild;
   }
   // On phones the art passes through the viewport before the list does.
   const sticky=matchMedia('(min-width:801px) and (min-height:675px)').matches;
   const fraction=sticky ? (middle-rect.top)/Math.max(1,rect.height-innerHeight*.25)
                         : (innerHeight-art.top)/innerHeight;
   const p=Math.min(1,Math.max(0,fraction));
   chapter.style.setProperty('--progress',p.toFixed(4));
   chapter.style.setProperty('--approach',(-3+p*15).toFixed(3)+'%');
  }
  if(active!==next){
   active?.classList.remove('in-view');
   next?.classList.add('in-view');
   active=next;
  }
 }
 function update(){
  if(chapter&&!pending){pending=true;requestAnimationFrame(draw)}
 }
 if(chapter&&picker){
  addEventListener('scroll',update,{passive:true});addEventListener('resize',update);
  addEventListener('pageshow',update);addEventListener('load',update);
  motion.addEventListener?.('change',update);update();
 }
 const include=document.querySelector('[data-include]');
 if(include){
  const change=()=>{
    document.querySelector('[data-key-row]').classList.toggle('excluded',!include.checked);
    document.querySelector('[data-positive]').hidden=!include.checked;
    document.querySelector('[data-negative]').hidden=include.checked;
  };
  include.addEventListener('change',change);change();
 }
})();
