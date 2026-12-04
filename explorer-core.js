(function(root){
 'use strict';
 const medalRanks=Object.freeze({bronze:1,silver:2,gold:3});
 function mergeMedals(current,incoming){
  const merged={...current};
  for(const [id,medal] of Object.entries(incoming)){
   if(medalRanks[medal]>(medalRanks[merged[id]]??0))merged[id]=medal;
  }
  return merged;
 }
 const unique=items=>[...new Map(items.map(i=>[i.id,i])).values()];
 function progress(items,checked){const rows=unique(items),set=new Set(checked),done=rows.filter(i=>set.has(i.id)).length;return {done,total:rows.length,percent:rows.length ? Math.min(done===rows.length ? 100 : 99,Math.round(done/rows.length*100)) : null};}
 function visible(items,chapter){return unique(items).filter(i=>i.chapter<=chapter&&(i.availableUntilChapter===undefined||chapter<=i.availableUntilChapter));}
 function searchRecords(items,query){
  const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
   .replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const phrase=normalize(query);
  if(!phrase)return [];
  const terms=phrase.split(' ');
  return unique(items).flatMap(item=>{
   const title=normalize(item.title);
   const fields=normalize([item.title,item.searchContext,item.searchLocations,item.sourceLocation,item.detail,item.condition].filter(Boolean).join(' '));
   if(!terms.every(term=>fields.includes(term)))return [];
   const rank=title===phrase?0:title.includes(phrase)?1:terms.every(term=>title.includes(term))?2:3;
   return [{item,rank}];
  }).sort((a,b)=>a.rank-b.rank).map(({item})=>item);
 }
 const saleGoals=Object.freeze({drugs:100000,jewelry:100000,bills:250000,vehicles:200000});
 function validateSales(value={}){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Ongeldige verkoopbedragen');
  for(const [key,amount] of Object.entries(value)){
   if(!Object.hasOwn(saleGoals,key)||!Number.isSafeInteger(amount)||amount<0)throw Error('Ongeldig verkoopbedrag');
  }
  return {...value};
 }
 function validateModel(input,areas,types,trusted=[]){
  if(!input||!Number.isInteger(input.chapter)||input.chapter<1||input.chapter>99||!Array.isArray(input.custom)||input.custom.length>5000||!Array.isArray(input.checked)||!input.notes||typeof input.notes!=='object'||Array.isArray(input.notes))throw Error('Ongeldige verkenningsback-up');
  const seen=new Set();for(const x of input.custom){if(!x||typeof x.id!=='string'||!/^custom-[a-zA-Z0-9-]+$/.test(x.id)||seen.has(x.id)||typeof x.title!=='string'||!x.title.trim()||x.title.length>150||typeof x.detail!=='string'||x.detail.length>2000||!areas.some(a=>a.id===x.area)||!types.some(c=>c.id===x.category)||!Number.isInteger(x.chapter)||x.chapter<1||x.chapter>99||typeof x.source!=='string'||x.source.length>1000||(x.source&&!/^https?:\/\//i.test(x.source)))throw Error('Ongeldig onderdeel');seen.add(x.id)}
  for(const x of input.custom)if(x.sourceNote!==undefined&&(typeof x.sourceNote!=='string'||x.sourceNote.length>500))throw Error('Ongeldige bronnotitie');
  const notes={};for(const [k,v] of Object.entries(input.notes)){if(typeof v!=='string'||v.length>3000||k==='__proto__'||k==='constructor'||k==='prototype')throw Error('Ongeldige notitie');notes[k]=v}
  const allowed=new Set([...seen,...trusted.map(x=>x.id)]);
  if(input.checked.some(id=>!allowed.has(id)))throw Error('Onbekende ontdekking');
  const medals=input.medals===undefined?{}:input.medals;
  if(!medals||typeof medals!=='object'||Array.isArray(medals))throw Error('Ongeldige medailles');
  const medalIds=new Set(trusted.filter(item=>item.medal).map(item=>item.id));
  for(const [id,medal] of Object.entries(medals)){
   if(!medalIds.has(id)||!Object.hasOwn(medalRanks,medal))throw Error('Ongeldige medaille');
  }
  const sales=validateSales(input.sales);
  return {...(Object.keys(sales).length?{sales}:{}),chapter:input.chapter,area:areas.some(a=>a.id===input.area)?input.area:null,custom:input.custom.map(x=>({id:x.id,title:x.title,detail:x.detail,area:x.area,category:x.category,chapter:x.chapter,source:x.source,...(x.sourceNote?{sourceNote:x.sourceNote}:{}),type:'personal'})),checked:[...new Set(input.checked)],notes,...(Object.keys(medals).length?{medals:{...medals}}:{})};
 }
 function migrateLegacy(input){
  if(!input||!Array.isArray(input.items)||!Array.isArray(input.checked))throw Error('Ongeldige oudere back-up');
  const id=s=>typeof s==='string'&&/^user-[a-zA-Z0-9-]+$/.test(s)?s.replace(/^user-/,'custom-'):s;
  return {chapter:input.chapter??1,area:input.region==='gellhorn'?'port':input.region,custom:input.items.map(x=>({...x,id:id(x.id),area:x.region==='gellhorn'?'port':x.region,category:x.category==='secrets'?'sights':x.category,source:/^https?:\/\//i.test(x.source)?x.source:'',...(!/^https?:\/\//i.test(x.source)&&x.source?{sourceNote:x.source}:{}),type:'personal'})),checked:input.checked.map(id),notes:{}};
 }
 const shouldAutoExplore=(introIds,checked)=>introIds.length>0&&introIds.every(id=>new Set(checked).has(id));
 // Place labels near their anchors, reserving the badge and a safety margin.
 function layoutMapLabels(anchors,width,height,W=500,H=430){
  const hw=width/2+4, top=39, bottom=23, step=8;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const placed=[];
  const fits=(x,y)=>placed.every(p=>Math.abs(x-p[0])>=2*hw||y+bottom<=p[1]-top||y-top>=p[1]+bottom);
  for(const [ax,ay] of anchors){
   const x=clamp(ax,hw,W-hw),y=clamp(ay,top,H-bottom);
   const candidates=[[x,y]];
   for(let yy=top;yy<=H-bottom;yy+=step)for(let xx=hw;xx<=W-hw;xx+=step)candidates.push([xx,yy]);
   candidates.sort((a,b)=>(a[0]-x)**2+(a[1]-y)**2-((b[0]-x)**2+(b[1]-y)**2));
   const hit=candidates.find(p=>fits(...p));if(!hit){
    const cols=Math.max(1,Math.floor(W/(2*hw))),rows=Math.ceil(anchors.length/cols);
    if(rows*(top+bottom)>H)return null;
    return anchors.map((_,i)=>[(i%cols+.5)*W/cols,top+Math.floor(i/cols)*(top+bottom)]);
   }placed.push(hit);
  }return placed;
 }
 // Remove only redundant single-child paths with identical item ID sets.
 function compactGuide(nodes,byKey,keepGeography=false,hideEmpty=false){
  function visit(node){
   const direct=unique(byKey.get(node.key)||[]);
   const children=node.children.map(visit).filter(n=>(keepGeography&&!hideEmpty)||n.items.length);
   const items=unique([...direct,...children.flatMap(n=>n.items)]);
   if(!keepGeography&&children.length===1&&children[0].items.length===items.length)return children[0];
   return {...node,children,direct,items};
  }
  return nodes.map(visit).filter(n=>(keepGeography&&!hideEmpty)||n.items.length);
 }
 const previousMissionIds=(items,n)=>unique(items).filter(i=>i.category==='missions'&&i.chapter<n).map(i=>i.id);
 const api={searchRecords,previousMissionIds,compactGuide,layoutMapLabels,saleGoals,validateSales,unique,progress,mergeMedals,visible,validateModel,migrateLegacy,shouldAutoExplore,chapter:(items,n)=>unique(items).filter(i=>i.chapter===n),area:(items,id)=>unique(items).filter(i=>i.area===id),category:(items,id)=>unique(items).filter(i=>i.category===id)};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ExplorerCore=api;
})(typeof window!=='undefined'?window:this);
