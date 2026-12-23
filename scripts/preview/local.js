const $=id=>document.getElementById(id), panel=$('panel'),page=$('page'),phone=$('phone'),live=$('live');
const registry=JSON.parse($('release').textContent);
const toCode=s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'<\/script>';
// Save bundled license text from the main document in file previews.
window.saveLicense=(file,name)=>{
 const a=document.createElement('a'), href=URL.createObjectURL(file);
 a.href=href;
 a.download=name;
 a.hidden=true;
 document.body.appendChild(a);
 a.click();
 a.remove();
 setTimeout(()=>URL.revokeObjectURL(href),30000);
};
function embedded(restoreY){
 const tell=(kind,url)=>parent.postMessage({app:'cco-local-view',kind,url:String(url)},'*');
 window.localRoute=new URL(document.body.dataset.page+'/', 'https://cco.invalid/');
 if(!document.body.dataset.page)window.localRoute=new URL('https://cco.invalid/');
 const skip=document.querySelector('.skip');
 // Use same-origin Blob URLs for local downloads, including file:// previews.
 window.addEventListener('DOMContentLoaded',()=>{
   for(const a of document.querySelectorAll('a[download][href^="data:"]')){
     const [head,body]=a.getAttribute('href').split(',',2);
     if(!head.endsWith(';base64'))continue;
     const raw=atob(body), bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
     const file=new Blob([bytes],{type:head.slice(5,-7)});
     a.href=URL.createObjectURL(file);
     a.addEventListener('click',ev=>{
       if(ev.button||ev.altKey||ev.shiftKey||ev.ctrlKey||ev.metaKey||!parent.saveLicense)return;
       parent.saveLicense(file,a.download);
       ev.preventDefault();
     });
   }
 });
 window.setRoute=function(_a,_b,href){
   window.localRoute=new URL(String(href),localRoute);tell('state',localRoute.href)
 };
 function enter(url){
  if(url.origin!==localRoute.origin)return;
  if(url.pathname===localRoute.pathname&&url.search===localRoute.search&&url.hash){
   window.localRoute=url;window.dispatchEvent(new Event('hashchange'));tell('state',url.href);
   const anchor=document.getElementById(url.hash.slice(1));if(anchor)anchor.scrollIntoView()
  }else tell('nav',url.href)
 }
 document.addEventListener('click',ev=>{
  const a=ev.target.closest('a[href]');if(!a||a===skip||ev.defaultPrevented||a.hasAttribute('download'))return;
  const v=a.getAttribute('href');if(!v||/^(data:|blob:|mailto:|tel:)/i.test(v))return;
  if(/^https?:/i.test(v)){a.target='_blank';a.rel='noopener noreferrer';return}
  ev.preventDefault();enter(new URL(v,localRoute))
 });
 window.addEventListener('load',()=>{
  // Only Back to the homepage restores a reading position. Other pages
  // keep their own anchor and term-browser positioning.
  if(Number.isFinite(restoreY)&&localRoute.pathname==='/'){
   window.scrollTo({top:restoreY,behavior:'instant'});
   return;
  }
  const anchor=document.getElementById(localRoute.hash.slice(1));if(anchor)anchor.scrollIntoView();
 });
}
function render(f,model,path,params,restoreY){
 const full=model+'/'+path+params;if(f.dataset.screen===full)return;
 const source=registry.pages[model][path];if(!source)return;
 f.dataset.screen=full;
 let html=source.replace(/@@STYLE:([a-z.-]+)@@/g,(_,key)=>'<style>'+registry.styles[key]+'</style>');
 let prelude='('+embedded.toString()+')('+JSON.stringify(restoreY)+');window.localRoute=new URL('+JSON.stringify('https://cco.invalid/'+path+params)+');';
 html=html.replace('@@START@@',()=>toCode(prelude));
 const js=registry.scripts;
 const explorer=(path==='classes-and-relations/');
 const list=['pages.js','terms.js','site.js','fieldwork.js'];if(explorer)list.push('history.js','explorer.js');
 html=html.replace('@@END@@',()=>list.map(k=>toCode(js[k])).join(''));
 f.srcdoc=html;
}
const stack=[];
const primary=['','maritime/','manufacturing/','clinical/','airlift/','orbital/','classes-and-relations/','design-patterns/','downloads/','extensions/'];
const opt=[...primary,...Object.keys(registry.names).filter(p=>p!=='explore/'&&!primary.includes(p)).sort((a,b)=>registry.names[a].localeCompare(registry.names[b]))];
for(const p of opt)page.add(new Option(p?registry.names[p]:'Homepage',p));
let here=new URL('https://cco.invalid/');
function go(u,remember=true,restoreY=null){
 if(u.origin!==here.origin)return;
 if(u.pathname==='/explore/')u=new URL('/ontology-map/#modules',u);
 if(u.pathname==='/ontology-map/'&&u.hash==='#extensions')u=new URL('/downloads/#bundles',u);
 const p=u.pathname.slice(1);
 if(!Object.hasOwn(registry.pages.fieldwork,p))return;
 if(remember&&here.href!==u.href){
  stack.push({url:here,y:here.pathname==='/'?live.contentWindow.scrollY:null});
 }
 here=u;page.value=p;
 $('back').disabled=!stack.length;
 render(live,'fieldwork',p,u.search+u.hash,restoreY);
}
addEventListener('message',e=>{
 if(e.source!==live.contentWindow||e.data?.app!=='cco-local-view')return;
 const u=new URL(e.data.url);if(u.origin!==here.origin)return;
 if(e.data.kind==='nav'){live.removeAttribute('data-screen');go(u)}
 else if(e.data.kind==='state'&&here.pathname===u.pathname){
   here=u;live.dataset.screen='fieldwork/'+u.pathname.slice(1)+u.search+u.hash
 }
});
phone.onclick=()=>phone.setAttribute('aria-pressed',panel.classList.toggle('mobile'));
page.onchange=()=>go(new URL('/'+page.value,here));
$('back').onclick=()=>{
 const previous=stack.pop();
 if(previous)go(previous.url,false,previous.y);
};
go(here);
