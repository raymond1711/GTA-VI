'use strict';
(() => {
 const core=window.ExplorerCore,areas=window.EXPLORER_AREAS,types=window.EXPLORER_CATEGORIES,STORE='leonida-explorer-settings-v2';
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function evidenceIcon(level){
  const label=level===2?'Bevestigd in het spel':'Vermeld in bronnen';
  const check='<path d="M2 7l3 3 6-6"/>';
  return `<span class="evidence-icon evidence-icon--${level}" role="img" aria-label="${label}" title="${label}"><svg width="${level===2?23:13}" height="14" viewBox="0 0 ${level===2?23:13} 14" aria-hidden="true">${check}${level===2?'<g transform="translate(9)">'+check+'</g>':''}</svg></span>`;
 }
 function sourceEvidence(item){
  if(item.provisionalTip)return '';
  if(item.locationType==='stick-up')return evidenceIcon(2);
  return item.source||item.extraSource?evidenceIcon(1):'';
 }
 const evidenceLegend=`<div class="evidence-legend" aria-label="Bronstatus"><span>${evidenceIcon(1)} Vermeld in bronnen</span><span>${evidenceIcon(2)} Bevestigd in het spel</span></div>`;
 const lastChapter=5, afterStory=lastChapter+1;
 const chapterLabel=chapter=>chapter===afterStory?'Verhaal afgerond':'Hoofdstuk '+chapter;
 const {added,overrides,info,coverage}=window.EXPLORER_RELEASE_ADDITIONS;
 const release=window.EXPLORER_COLLECTIBLE_UPDATE;
 const countyRegion=item=>{
  if(item.mapLayers?.length)return item;
  const location=item.sourceLocation?.trim()||'';
  if(item.area==='keys'&&/^(?:Capri|Belpoint|Tortoise Lake)$/i.test(location)){
   return {...item,area:'port',extraArea:item.extraArea==='keys'?null:item.extraArea,
    additionalAreas:item.additionalAreas?.filter(area=>area!=='keys'&&area!=='port')};
  }
  if(/\b(?:Capri|Belpoint|Tortoise Lake)\b/i.test(item.sourceLocation||'')){
   const remap=a=>a==='grass'?'port':a;
   const area=remap(item.area)||'port';
   const additionalAreas=[...new Set([...(item.additionalAreas||[]).map(remap),...(area==='port'?[]:['port'])])];
   return {...item,area,extraArea:remap(item.extraArea),additionalAreas};
  }
  if(!/\b(?:Leonard County|Belville|Waning Sands|Lake Leonida|Richard Barebone State Park|Little Hardin Island|Leith River)\b/i.test(item.sourceLocation||''))return item;
  const remap=a=>a==='city'?'ambrosia':a;
  return {...item,area:remap(item.area)||'ambrosia',extraArea:remap(item.extraArea),additionalAreas:item.additionalAreas?.map(remap)};
 };
 const atlasPins=window.EXPLORER_ATLAS_PINS;
 const catalog=[...window.EXPLORER_DISCOVERIES.map(item=>overrides[item.id]||item),...added,...release.added]
  .map(item=>{
   const record=release.patches[item.id]||item;
   const location=window.EXPLORER_LOCATION_UPDATES[record.id];
   if(location?.mapLayers)return {...record,...location};
   const pin=atlasPins[item.id];
   const situated=pin?.area?{...record,area:pin.area,sourceLocation:pin.layers.at(-1),mapLayers:pin.layers}:countyRegion(record);
   return location?{...situated,...location}:situated;
  }).map(item=>{
   const picture=window.EXPLORER_ITEM_PICTURES?.[item.id];
   const withPicture=picture&&!item.screenshot?{...item,...picture}:item;
   const fix=window.EXPLORER_IMAGE_LINK_FIXES?.[withPicture.screenshot];
   return fix?{...withPicture,...fix}:withPicture;
  });
 const trusted=catalog.filter(item=>!item.duplicateOf);
 const progressCatalog=[...catalog,...trusted.filter(item=>item.kentonSet).map(item=>({id:item.id+'-kenton'}))];
 const initial=()=>({chapter:1,area:null,custom:[],checked:[],notes:{}});
 let model=initial(),page='start';
 function validModel(input){
  const clean=core.validateModel(input?.items?core.migrateLegacy(input):input,areas,types,progressCatalog);
  clean.checked=[...new Set(clean.checked.map(id=>release.aliases[id]||id))];
  for(const [alias,id] of Object.entries(release.aliases)){
   if(clean.notes[alias]&&!Object.hasOwn(clean.notes,id))clean.notes[id]=clean.notes[alias];
  }
  return clean;
 }

 try{const raw=localStorage.getItem(STORE)||localStorage.getItem('leonida-explorer-discoveries-v1');if(raw)model=validModel(JSON.parse(raw))}catch{notify('Verkenningsgegevens konden niet worden gelezen. Je introductie blijft bewaard.');}
 function persist(){try{localStorage.setItem(STORE,JSON.stringify(model));return true}catch{notify('Verkenning opslaan lukt niet. Download een back-up.');return false}}
 // Bestaande opdrachten delen exact dezelfde IDs/vinkjes; geen officiële vindplaatsen.
 const legacy=cats.flatMap(c=>c.tasks.map(t=>({...t,area:['city','keys','grass'].includes(c.id)?c.id:null,category:/screenshot|herinnering|uitzicht|favoriete|omgeving/.test((t.title+' '+t.detail).toLowerCase())?'sights':'activities',chapter:1,source:'',type:'personal'})));
 const activeDiscoveries=trusted.filter(item=>!item.pendingActivity&&item.category!=='trophies');
 const activeReferences=info.map(countyRegion).filter(item=>!item.pendingActivity&&!item.collection?.includes('gidsverwijzingen')&&!item.collection?.includes('alternatieve vindplekken'));
 const alternateReadings=info.map(countyRegion).filter(item=>item.collection?.includes('alternatieve vindplekken'));
 const readingTitleKey=title=>title.normalize('NFD').toLowerCase().replace(/\(?issue\s+\d+\)?/g,'').replace(/[^a-z0-9]/g,'');
 function readingLocations(item){
  if(!item.readingId)return [];
  return [...trusted.filter(other=>other.readingId===item.readingId&&other.id!==item.id),
   ...alternateReadings.filter(other=>readingTitleKey(other.title)===readingTitleKey(item.title))];
 }
 function readingChecked(item,found){
  return found.has(item.id)||readingLocations(item).some(other=>found.has(other.id));
 }
 function collectibleInArea(item,area){
  return [item,...readingLocations(item)].some(place=>area==='unknown'?hasNoRegion(place):inArea(place,area));
 }
 const activityRecords=core.unique(trusted.filter(item=>item.pendingActivity&&!item.referenceOnly)).map(item=>({...item,category:'activities'}));
 const meditationCharacters=new Map();
 for(const item of trusted.filter(item=>item.meditationParent)){
  const group=meditationCharacters.get(item.meditationParent)||[];
  group.push(item);
  meditationCharacters.set(item.meditationParent,group);
 }
 const activityReferences=info.filter(item=>item.pendingActivity&&item.referenceOnly);
 const records=()=>core.unique([...legacy,...activeDiscoveries,...model.custom]);
 const exploreTypes=types.filter(type=>!['collectibles','activities'].includes(type.id));
 const exploreRecords=()=>records().filter(item=>!['collectibles','activities'].includes(item.category)&&(!item.collection||item.collection==='Garages')&&!item.series);
 const storySort=(a,b)=>a.chapter-b.chapter||(a.storyOrder??1000)-(b.storyOrder??1000);
 const automaticGarages=trusted.filter(item=>item.garageAutomatic);
 const automaticGarageIds=new Set(automaticGarages.map(item=>item.id));
 function garageProgress(item,found){
  const done=item.garageRequires.filter(id=>found.has(id)).length;
  return `${item.garageRequirementLabel} · ${done}/${item.garageRequires.length} afgevinkt`;
 }
 function garageSummary(item,found){
  const slots=item.garageSlots===1?'1 parkeerplek':`${item.garageSlots} parkeerplekken`;
  const price=item.garagePrice===undefined?'':` · $${item.garagePrice.toLocaleString('nl-NL')} ($${item.garageDiscount.toLocaleString('nl-NL')} met 20% korting)`;
  return `<p class="scope-note">${slots}${price}</p>${item.garageRequires?`<p class="scope-note" data-garage-progress>${esc(garageProgress(item,found))}${item.garageAutomatic?' · Automatisch afgevinkt':''}</p>`:''}`;
 }
 const checked=()=>{
  const ids=new Set([...state.checked,...model.checked,...Object.keys(model.medals||{})]);
  for(const [spot,characters] of meditationCharacters){
   if(characters.every(item=>ids.has(item.id)))ids.add(spot);
  }
  for(const item of automaticGarages){
   if(item.garageRequires.length&&item.garageRequires.every(id=>ids.has(id)))ids.add(item.id);
  }
  return [...ids];
 };
 const label=p=>p.percent===null?'—':p.percent+'%';
 const progressCount=(done,total)=>`${done} / ${total}`;
 const progressValue=p=>p.total?progressCount(p.done,p.total):'—';
 function meter(rows,title,small=false){const p=core.progress(rows,checked());return `<div class="${small?'mini-progress':'progress-row'}"><div class="meter-label"><span>${esc(title)}</span><strong>${progressValue(p)}</strong></div><div class="neutral-track"><div style="width:${p.percent??0}%"></div></div>${small?'':`<small>${p.done} van ${p.total} bijgehouden onderdelen</small>`}</div>`}
 const svgIcons={skyline:'<path d="M5 38V16h9v22m4 0V6h10v32m4 0V20h11v18M3 40h43M21 11h4m-4 6h4m-4 6h4m-15-1h4m-4 6h4m28-2h4"/>',island:'<path d="M3 37q20-10 42 0M7 42q7-3 14 0t14 0t10 0M24 33q5-14 1-22m0 0q-10-9-16 0 9-3 16 0 5-11 14-5-9 0-14 5 9-2 15 8-10-7-15-8-8 0-12 10"/>',reeds:'<path d="M4 40q10-4 20 0t20 0M18 38V12m10 26V8m-2 12h4V7h-4zm-10 3h4V11h-4zM9 35 7 22m4 13 3-7m23 10 2-17m-4 17-3-10"/>',crane:'<path d="M8 41h35M14 39V7h6v32M6 10h36l-25-8zm31 0v16m-3 0v6h6M22 39V23h9v16"/>',factory:'<path d="M5 41V22l11-7v10l12-8v8h15v16zM33 23V5h6v18M10 31h5m6 0h5m7 0h5M10 36h5m6 0h5m7 0h5"/>',mountain:'<path d="m3 40 16-28 8 13 6-19 13 34zm11-20 5 5 4-6m7-5 3 5 4-6M8 40l12-12 9 12"/>'};
 const icon=a=>`<svg aria-hidden="true" viewBox="0 0 48 48">${svgIcons[a.icon]}</svg>`;
 const main=document.querySelector('main'),footer=document.querySelector('footer'),journal=document.querySelector('.journal');
 const intro=document.createElement('section');intro.id='introduction-view';
 const nav=document.createElement('nav');nav.id='app-menu';nav.className='app-nav bottom-nav';nav.setAttribute('aria-label','Hoofdnavigatie');
 const tabIcons={explore:'<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4z"/>',collectibles:'<path d="m3 9 4-5h10l4 5-9 11zM3 9h18M7 4l5 16 5-16"/>',activities:'<path d="M5 21V4m0 1h14l-3 5 3 5H5"/>','area-guide':'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',more:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
 const tabIcon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${tabIcons[id]}</svg>`;
 const morePages=[['start','Start'],['intro','Introductie'],['challenges','Uitdagingen'],['trophies','Trofeeën'],['progress','Voortgang'],['journal','Fotodagboek']];
 nav.innerHTML=[['explore','Verkennen'],['collectibles','Collecties'],['activities','Activiteiten'],['area-guide','Gebiedsgids']].map(([id,name])=>`<button type="button" data-page="${id}">${tabIcon(id)}<span>${name}</span></button>`).join('')+`<button type="button" id="nav-more" aria-haspopup="dialog" aria-expanded="false">${tabIcon('more')}<span>Meer</span></button>`;
 const moreIcons={start:'<path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8"/>',intro:'<path d="M4 4h7v16H4zM13 4h7v16h-7z"/>',challenges:'<path d="m13 2-9 12h7l-1 8 10-12h-8z"/>',trophies:'<path d="M7 3h10v8a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 16v5m-5 0h10"/>',progress:'<path d="M4 20V12m5 8V8m5 12V4m5 16V2"/>',journal:'<rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="12" cy="12" r="4"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',update:'<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>',backup:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'};
 const moreIcon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${moreIcons[id]}</svg>`;
 const more=document.createElement('dialog');more.id='more-menu';more.setAttribute('aria-label','Meer onderdelen');more.innerHTML=`<div class="more-handle" aria-hidden="true"></div><header class="more-heading"><div><small>LEONIDA EXPLORER</small><h2>Meer</h2></div><button type="button" class="modal-close" data-more-close aria-label="Sluiten">×</button></header><p class="more-section-title">Onderdelen</p><div class="more-grid">${morePages.map(([id,name])=>`<button type="button" data-page="${id}">${moreIcon(id)}<span>${name}</span></button>`).join('')}</div><p class="more-section-title">Beheer</p><div class="more-actions">${[['help','Info & instellingen'],['backup','Back-upbeheer'],['map-sources','Kaartbronnen']].map(([id,name])=>`<button type="button" data-more-action="${id}">${moreIcon(id==='map-sources'?'help':id)}<span>${name}</span><b aria-hidden="true">›</b></button>`).join('')}</div>`;document.body.append(more);
 more.addEventListener('click',e=>{if(e.target===more){const r=more.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)more.close();}});
 const moreButton=nav.querySelector('#nav-more');moreButton.onclick=()=>{more.showModal();moreButton.setAttribute('aria-expanded','true')};more.addEventListener('close',()=>moreButton.setAttribute('aria-expanded','false'));
 more.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-more-close'))more.close();if(b.dataset.moreAction){more.close();if(b.dataset.moreAction==='help')document.querySelector('#help').click();else if(b.dataset.moreAction==='backup')document.querySelector('#backup-dialog').showModal();else if(b.dataset.moreAction==='map-sources')document.querySelector('#map-sources').showModal();}});
 const activeTitle=document.createElement('span');activeTitle.className='active-page-title';document.querySelector('.top').append(activeTitle);

 const home=document.createElement('section');home.id='start-view';home.innerHTML="<div class=\"welcome\"><h1 class=\"welcome-title\">Leonida Explorer</h1><p>Kies waar je vandaag zin in hebt.</p></div><div class=\"mode-grid\"><button type=\"button\" class=\"mode-card\" data-page=\"intro\"><strong>Introductie</strong><span>Volg de route voor je eerste middag.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"explore\"><strong>Verkennen</strong><span>Kies je hoofdstuk en gebied.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"collectibles\"><strong>Collecties</strong><span>Bekijk de verzamelobjecten en hun vindplekken.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"activities\"><strong>Activiteiten</strong><span>Vink stunts, meditaties en andere activiteiten af.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"progress\"><strong>Voortgang</strong><span>Bekijk je vinkjes per hoofdstuk, gebied en categorie.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"journal\"><strong>Fotodagboek</strong><span>Bewaar foto’s en notities van je ontdekkingen.</span><em aria-hidden=\"true\">↗</em></button></div>";
 home.querySelector("[data-page=progress]").insertAdjacentHTML("beforebegin",'<button type="button" class="mode-card" data-page="trophies"><strong>Trofeeën</strong><span>Bekijk je voortgang op PlayStation en Xbox.</span></button>');
 const leonidaMap=`<svg class="leonida-map" role="group" aria-label="Aanklikbare gebiedskaart van Leonida" viewBox="0 0 440 680">
  <defs>
    <linearGradient id="map-ocean" x2="0.85" y2="1">
      <stop stop-color="#235970"/>
      <stop offset="1" stop-color="#173951"/>
    </linearGradient>
    <pattern id="map-grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M36 0H0V36" fill="none" stroke="#a8d9dc" stroke-opacity=".14"/>
    </pattern>
    <pattern id="map-city-blocks" width="8" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(12)">
      <rect width="5.5" height="6" rx=".3" fill="#f4e5de" fill-opacity=".58"/>
    </pattern>
  </defs>
  <rect width="440" height="660" fill="url(#map-ocean)"/>
  <rect width="440" height="660" fill="url(#map-grid)"/>
  <g class="map-art" fill="none" stroke="#73c2c1" stroke-opacity=".23">
    <path d="M43 185q-31 35-2 74t65 52m-70-112q-32 47 7 83t58 38M429 310q14 80-44 132m43-24q-19 30-53 49M129 475q-27 16-13 39t48 32m180-80q-5 56-116 78"/>
  </g>

  <!-- Adjacent regions reuse their shared edges. Detailed contours and road lines are illustrative. -->
  <g class="map-region" data-area="kalaga" style="--area-color:${areas.find(area=>area.id==='kalaga').color}" aria-hidden="true" aria-pressed="false">
    <path class="region-land" fill="#779b75" d="M91 137Q73 123 81 105L92 98 101 92 96 82 94 74 105 62 117 56 129 59 142 54 148 43 151 34 163 37 181 45 190 40 203 34 215 39 221 49 237 44 253 40 265 45 274 57 291 58 301 53 313 61 325 70 340 68 352 76 355 90 359 99 370 104 374 111 370 124 364 137 369 149 372 161L323 175 268 156 223 162 170 149 132 158Z"/>
    <g class="map-art" fill="none" stroke="#435f51" stroke-width="1.5">
      <path d="M110 96q28 8 48-12t52-9q21 9 47-5t65 12M104 109q39 10 62-14t47-6q26 13 55-6t75 17M108 121q24 10 49-4t42-17q22 2 41 11t45-14q22-13 45 2t22 14M150 130q32-4 46-18t42 5q25 14 55-10t54 17M260 132q24 0 45-13t43 13"/>
      <path d="m127 101 21-34 15 22 8-10 18 22m59-2 19-33 17 23 9-17 23 28" stroke="#f2efcc" stroke-width="3"/>
    </g>
  </g>

  <g class="map-region" data-area="port" style="--area-color:${areas.find(area=>area.id==='port').color}" aria-hidden="true" aria-pressed="false">
    <path class="region-land" fill="#bda47f" d="M91 137L132 158 170 149 223 162 198 212 175 267 127 300 108 288 101 269 80 254 88 236 69 226 76 213 62 200 73 181 89 170 83 153Z M45 163l6-11 8-3 2-7 13-4 5 8-5 8 3 6-10 10-17 5Z"/>
    <g class="map-art" fill="url(#map-city-blocks)"><path d="M80 190l34-14 61 3 13 24-22 38-41 27-21-21 6-21-29-13Z"/></g>
    <g class="map-art" fill="none" stroke="#f9deb7" stroke-width="2.4" stroke-linecap="round">
      <path d="M71 166l16 12m19 67-23 6m19 5-13 4m22 2-12 8M100 187q22 23 59 25l22 22"/>
    </g>
  </g>

  <g class="map-region" data-area="ambrosia" style="--area-color:${areas.find(area=>area.id==='ambrosia').color}" aria-hidden="true" aria-pressed="false">
    <path class="region-land" fill="#a0aa78" d="M223 162L268 156 323 175 372 161 367 183 382 204 373 229 384 260 351 286 311 293 280 308 266 338 216 346 171 327 138 329 129 314 127 300 175 267 198 212Z"/>
    <g class="map-art" fill="#d4cb8e" stroke="#859560" stroke-width="2">
      <path d="m186 247 32 9-6 15-32-9zM179 265l31 9-8 15-29-9zM221 257l24 8-8 16-23-8zM215 275l21 9-8 17-22-10zM321 184l39-5 2 16-35 5zM328 204l35-5 1 12-32 9z"/>
    </g>
    <path class="region-land map-lake-detail" fill="#3c8998" stroke="#a1d5c1" d="M242 203q11-14 26-14l15-4 14 8 13 2 9 14-3 16 9 8-6 11-13 3-14-5-13 8-18-4-13-14-11-7Z"/>
    <g class="map-art" fill="none" stroke="#f9deb7" stroke-width="2.5" stroke-linecap="round">
      <path d="M204 212q20 14 20 37t36 33q30 4 75-18M322 192q13 22 12 45t12 32"/>
    </g>
    <text class="landmark-name" x="280" y="223">Lake Leonida</text>
  </g>

  <g class="map-region" data-area="grass" style="--area-color:${areas.find(area=>area.id==='grass').color}" aria-hidden="true" aria-pressed="false">
    <path class="region-land" fill="#79a684" d="M138 329L171 327 216 346 266 338 280 379 269 419 271 450 252 467 230 460 216 469 199 456 181 459 170 446 152 444 153 427 137 422 144 405 129 394 134 375 119 366 125 351Z M118 404l8 3 5 10-9 6-8-9Z M156 459l11 1 5 8-11 5-7-7Z"/>
    <g class="map-art" fill="none" stroke-linecap="round">
      <path d="M132 357q31-2 34 17t24 17q28-5 35 20t31 28M142 400q21-15 35 3t9 37M249 350q-21 12-15 23t27 9M222 446q-1-18-17-24" stroke="#387c80" stroke-width="5"/>
      <path d="M142 345l14 3m26 5 14 3m5 13 19 5m-63 43 12 4m59 20 15 4m-44 4 10 3m38-51 12 5m-107-35 10 3" stroke="#d4dfaa" stroke-width="2.6"/>
    </g>
  </g>

  <g class="map-region" data-area="city" style="--area-color:${areas.find(area=>area.id==='city').color}" aria-hidden="true" aria-pressed="false">
    <path class="region-land" fill="#b9a5ab" d="M384 260L387 278 379 298 391 318 388 340 397 359 388 375 387 391 374 409 358 418 349 437 328 448 309 445 291 457 271 450 269 419 280 379 266 338 280 308 311 293 351 286Z M402 319l8 14 4 24-7 27-14 18 1-15 9-23-6-22Z M384 411l10-8 4 7-7 12-13 3Z"/>
    <g class="map-art" fill="url(#map-city-blocks)">
      <path d="M349 296l24-15-7 25 15 18-3 23 8 18-13 24-1 14-24 15-27 17-20-9 12-29-9-23 17-22 9-37Z"/>
    </g>
    <g class="map-art" fill="none" stroke="#ffe4bf" stroke-linecap="round">
      <path d="M326 313q14 18 10 43t19 37m5-53 42 5m-41 43 43-18m-69 28-18 24-24 13" stroke-width="2.6"/>
      <path d="M288 343l19-21m-13 23 22-24m-13 14-14-6" stroke="#605663" stroke-width="2.6"/>
    </g>
  </g>

  <g class="map-art map-detail" aria-hidden="true">
    <path class="map-link" d="M106 136Q126 154 117 187T147 247L178 281Q173 309 213 331L263 355Q289 373 310 413L323 449M184 145Q216 143 233 170T321 185Q351 187 348 214L365 276"/>
    <path class="map-waterway" d="M248 244q-10 22-1 39t-7 39M302 246q29 12 31 38"/>
    <path class="map-shallows" d="M161 474q36 21 97 2m-68 5q34 18 76 3M395 317q23 23 24 47"/>
    <g class="map-labels">
      <circle cx="124" cy="116" r="2"/><text x="123" y="107">Grayson</text>
      <circle cx="331" cy="118" r="2"/><text x="333" y="108">Millport</text>
      <path class="map-landmark" d="M81 247l21-7m-18 14 21-7m-17 14 21-7"/><circle cx="59" cy="154" r="2"/><text x="49" y="131">Draper Island</text>
      <circle cx="222" cy="435" r="2"/><text x="212" y="448">Watson Bay</text>
      <circle cx="266" cy="413" r="2"/><text x="270" y="402">Hamlet</text>
      <path class="map-landmark" d="m291 345 22-25m-18 25 22-25m-25 18 9 7"/><circle cx="306" cy="334" r="2"/><text x="309" y="319">VCIA</text>
      <circle cx="404" cy="340" r="2"/><text x="395" y="325">Vice Beach</text>
    </g>
  </g>
  <g class="map-region" data-area="keys" style="--area-color:${areas.find(area=>area.id==='keys').color}" aria-hidden="true" aria-pressed="false">
    <path class="map-art" d="M339 460Q381 508 314 566T115 642Q53 636 52 603" fill="none" stroke="#58a9ab" stroke-width="35" stroke-linecap="round" opacity=".27"/>
    <path class="region-land" fill="#c4b781" d="M304 477l13-13 18 1 15 10 10 20-8 12-16 6-9-9-16-3-10-12Z M317 519l13-5 12 8-7 12-5 11-17 6-12-6 1-10Z M277 550l15-7 11 7-5 10-12 13-19 4-11-8 8-12Z M227 576l15-9 14 5-1 13-13 10-19 3-8-7Z M178 597l17-9 13 4 3 11-14 12-24 3-7-8Z M127 609l19-8 15 4 1 12-12 11-26 4-10-9Z M79 612l17-10 14 4 3 14-17 9-21-2-7-9Z"/>
    <path class="map-art" d="M321 449Q334 469 335 490L321 533 278 561 235 583 189 603 139 616 91 617" fill="none" stroke="#fff0c9" stroke-width="3.4" stroke-linecap="round"/>
    <g class="map-art map-detail">
      <path d="m84 620 21-9m-20 13 15-7" fill="none" stroke="#61586a" stroke-width="2"/>
      <g class="map-labels">
        <text x="358" y="469">Key Lento</text>
        <text x="357" y="558">Maroon Key</text>
        <text x="187" y="637">Southwind</text>
        <text x="78" y="648">Mile Zero</text>
      </g>
    </g>
  </g>

  <g class="map-art" aria-hidden="true">
    <text class="sea-name" x="49" y="338" transform="rotate(-90 49 338)">WESTKUST</text>
    <text class="sea-name" x="418" y="244" transform="rotate(-90 418 244)">ATLANTISCHE OCEAAN</text>
    <path d="m395 61 8-20 8 20-8-4Z" fill="#e8f5ed"/>
    <text class="sea-name" x="403" y="35">N</text>
  </g>
  <g class="map-region-labels">
    <g class="map-region" data-area="kalaga" style="--area-color:${areas.find(area=>area.id==='kalaga').color}" role="button" tabindex="0" aria-label="Mount Kalaga" aria-pressed="false">
      <g class="region-name" transform="translate(143 112)"><rect width="153" height="36" rx="11"/><svg x="7" y="7" width="22" height="22" viewBox="0 0 48 48">${svgIcons.mountain}</svg><text x="34" y="23">Mount Kalaga</text></g>
    </g>
    <g class="map-region" data-area="port" style="--area-color:${areas.find(area=>area.id==='port').color}" role="button" tabindex="0" aria-label="Port Gellhorn" aria-pressed="false">
      <g class="region-name" transform="translate(36 207)"><rect width="149" height="36" rx="11"/><svg x="7" y="7" width="22" height="22" viewBox="0 0 48 48">${svgIcons.crane}</svg><text x="34" y="23">Port Gellhorn</text></g>
    </g>
    <g class="map-region" data-area="ambrosia" style="--area-color:${areas.find(area=>area.id==='ambrosia').color}" role="button" tabindex="0" aria-label="Ambrosia" aria-pressed="false">
      <g class="region-name" transform="translate(156 289)"><rect width="123" height="36" rx="11"/><svg x="7" y="7" width="22" height="22" viewBox="0 0 48 48">${svgIcons.factory}</svg><text x="34" y="23">Ambrosia</text></g>
    </g>
    <g class="map-region" data-area="grass" style="--area-color:${areas.find(area=>area.id==='grass').color}" role="button" tabindex="0" aria-label="Grassrivers" aria-pressed="false">
      <g class="region-name" transform="translate(123 379)"><rect width="137" height="36" rx="11"/><svg x="7" y="7" width="22" height="22" viewBox="0 0 48 48">${svgIcons.reeds}</svg><text x="34" y="23">Grassrivers</text></g>
    </g>
    <g class="map-region" data-area="city" style="--area-color:${areas.find(area=>area.id==='city').color}" role="button" tabindex="0" aria-label="Vice City" aria-pressed="false">
      <g class="region-name" transform="translate(292 351)"><rect width="112" height="36" rx="11"/><svg x="7" y="7" width="22" height="22" viewBox="0 0 48 48">${svgIcons.skyline}</svg><text x="34" y="23">Vice City</text></g>
    </g>
    <g class="map-region" data-area="keys" style="--area-color:${areas.find(area=>area.id==='keys').color}" role="button" tabindex="0" aria-label="Leonida Keys" aria-pressed="false">
      <g class="region-name" transform="translate(44 505)"><rect width="153" height="36" rx="11"/><svg x="7" y="7" width="22" height="22" viewBox="0 0 48 48">${svgIcons.island}</svg><text x="34" y="23">Leonida Keys</text><path d="M121 36l30 36" fill="none" stroke-width="1.5"/></g>
    </g>
  </g>
</svg>`;
 const explore=document.createElement('section');explore.id='explorer-view';explore.innerHTML=`<header class="page-heading page-heading--explore"><p class="eyebrow">VOLG JE NIEUWSGIERIGHEID</p><h1>Verkennen</h1></header>${evidenceLegend}<div class="chapter-panel"><div id="chapter-stats" class="chapter-stats"></div></div><div class="map-wrap"><div class="map-caption"><span>KIES EEN GEBIED</span><span>LEONIDA · ATLAS</span></div>${leonidaMap}</div><div class="map-legend"><span><i style="background:#3c8998"></i>Water</span><span><i style="background:#b9a5ab"></i>Stad</span><span><i style="background:#79a684"></i>Natuur</span></div><p class="map-note">Kies een gebied op de kaart. Gebiedsgrenzen en wegen zijn indicatief.</p><div id="chosen-area"></div>`;
 const missionHub=document.createElement('section');missionHub.id='mission-hub';missionHub.className='mission-hub';missionHub.setAttribute('aria-label','Missies en overvallocaties in alle gebieden');explore.querySelector('.map-wrap').before(missionHub);
 const overview=document.createElement('section');overview.id='progress-view';
 const collectibles=document.createElement('section');
 collectibles.id='collectibles-view';
 const flamingoCollection='Cocaïneflamingo’s';
 const collectionOf=item=>item.collection||item.series||(item.category==='collectibles'?'Eigen verzamelobjecten':null);
 const cardSeries=[...new Set(activeDiscoveries.map(item=>item.series).filter(Boolean))];
 const cardNames=new Set(cardSeries);
 const otherCollections=[...new Set([...activeDiscoveries,...activeReferences].map(collectionOf).filter(name=>name&&!cardNames.has(name)).concat("Eigen verzamelobjecten"))];
 const themedCollections={
  "WAiNK en streetart": [
    "WAiNK-bezienswaardigheden",
    "WAiNK-curiositeiten",
    "WAiNK-sculpturen",
    "NoFlusher-tags",
    "PeeWee-billboards",
    "1010 Murals",
    "Ahol Street Art"
  ],
  "Schatten en zeldzame vondsten": [
    "Duikplekken en schatten",
    "Cocaïneflamingo’s",
    "Meteorieten"
  ],
  "Boeken, post en muziek": [
    "Tijdschriften, boeken en strips",
    "Boekenruil",
    "Flessenpost",
    "Unieke afspeellijsten"
  ],
  "Ontdekte stijlen": [
    "Tijdschriftstijlen Jason en Lucia",
    "Tijdschrifttatoeages",
    "Luxe horloges"
  ],
  "Voertuigen": ["Garages", "Standout-voertuigen", "Wyman’s Cars"],
  "Wapens en uitrusting": ["Unieke wapenvarianten", "Uitrusting"],
  "Persoonlijk": ["Eigen verzamelobjecten"],
};
 const collectionOptions=names=>names.map(name=>`<option>${esc(name)}</option>`).join('');
 const groupedNames=new Set(Object.values(themedCollections).flat());
 const groups=Object.entries(themedCollections).map(([label,names])=>[label,names.filter(name=>otherCollections.includes(name))]);
 groups.push(["Overige verzamelobjecten",otherCollections.filter(name=>!groupedNames.has(name))]);
 const collectibleLabels={
  'Tijdschriftstijlen Jason en Lucia':'Kapsels, gezichtshaar en make-up',
  'Tijdschrifttatoeages':'Tatoeageontwerpen'
 };
 const themedOptions=groups.filter(([,names])=>names.length).map(([label,names])=>`<optgroup label="${esc(label)}">${names.map(name=>`<option value="${esc(name)}">${esc(collectibleLabels[name]||name)}</option>`).join("")}</optgroup>`).join("");
 collectibles.innerHTML=`<header class="page-heading page-heading--collect"><p class="eyebrow">VIND EN VERZAMEL</p><h1>Collecties</h1></header>${evidenceLegend}<div class="collect-controls">
 <label>Collectie <select id="collect-series"><optgroup label="Verzamelkaartjes">${collectionOptions(cardSeries)}</optgroup>${themedOptions}</select></label>
 <label class="result-filter"><input type="checkbox" class="sr-only" id="collect-missing"><span class="result-filter-track" aria-hidden="true"></span><span>Alleen openstaand</span></label>
 </div>
 <p id="collect-later" class="scope-note" aria-live="polite" hidden></p><div id="collect-map"></div><p id="collect-empty" class="no-items" hidden></p><p id="collect-status" aria-live="polite"></p><div id="collect-game-goal" hidden></div><p id="collect-coverage" class="scope-note" hidden></p><div id="collect-list" role="region" aria-label="Vindplekken"></div>`;
 function makeDownwardPicker(select){
  const label=select.closest('label');
  const picker=document.createElement('details');
  picker.className='downward-picker';
  const summary=document.createElement('summary');
  const choices=document.createElement('div');
  choices.className='downward-choices';
  const heading=label.firstChild.textContent.trim();
  const refresh=()=>{
   summary.textContent=heading+' · '+(select.selectedOptions[0]?.textContent||'Maak een keuze');
   for(const option of choices.querySelectorAll('button'))option.setAttribute('aria-pressed',String(option.dataset.value===select.value));
  };
  const addOptions=(parent,options)=>{
   for(const option of options){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.value=option.value;
    button.textContent=option.textContent;
    button.disabled=option.disabled;
    button.onclick=()=>{
     select.value=option.value;
     select.dispatchEvent(new Event('change',{bubbles:true}));
     picker.open=false;
     if(summary.isConnected)summary.focus({preventScroll:true});
    };
    parent.append(button);
   }
  };
  for(const node of select.children){
   if(node.tagName==='OPTGROUP'){
    const group=document.createElement('div');
    const title=document.createElement('strong');title.textContent=node.label;
    group.append(title);addOptions(group,node.children);choices.append(group);
   }else addOptions(choices,[node]);
  }
  select.addEventListener('change',refresh);
  picker.addEventListener('keydown',event=>{if(event.key==='Escape'){picker.open=false;summary.focus();}});
  picker.append(summary,choices);
  label.hidden=true;
  label.after(picker);
  refresh();
 }
 makeDownwardPicker(collectibles.querySelector('#collect-series'));
 function markEmptyRegions(map,available){
  for(const region of map.querySelectorAll('.map-region[data-area]')){
   const disabled=!available(region.dataset.area);
   region.setAttribute('aria-disabled',String(disabled));
   region.setAttribute('tabindex',disabled?'-1':'0');
  }
 }
 function showRemainingByArea(map,items,belongs,done){
  const svgNS='http://www.w3.org/2000/svg';
  for(const region of map.querySelectorAll('.map-region[role="button"][data-area]')){
   const id=region.dataset.area;
   const name=areas.find(area=>area.id===id).name;
   const label=region.querySelector('.region-name');
   label.querySelector('.map-remaining')?.remove();
   region.setAttribute('aria-label',name);
   if(region.getAttribute('aria-disabled')==='true')continue;
   const remaining=items.filter(item=>!item.referenceOnly&&belongs(item,id)&&!done(item)).length;
   const width=Number(label.querySelector('rect').getAttribute('width'));
   const badge=document.createElementNS(svgNS,'g');
   badge.setAttribute('class','map-remaining');
   badge.setAttribute('transform','translate('+(width-21)+' -8)');
   badge.setAttribute('aria-hidden','true');
   badge.innerHTML='<rect x="-15" y="-9" width="30" height="18" rx="9"/><text y="4" text-anchor="middle">'+remaining+'</text>';
   label.append(badge);
   region.setAttribute('aria-label',name+' · '+remaining+' resterend');
  }
 }
 function cloneAreaMap(prefix){
  const map=explore.querySelector('.map-wrap').cloneNode(true);
  for(const node of map.querySelectorAll('[id]')){
   const oldId=node.id;
   for(const user of map.querySelectorAll('[fill],[clip-path]')){
    for(const attr of ['fill','clip-path'])if(user.getAttribute(attr)==='url(#'+oldId+')')user.setAttribute(attr,'url(#'+prefix+'-'+oldId+')');
   }
   node.id=prefix+'-'+oldId;
  }
  const button=document.createElement('button');
  button.type='button';button.className='map-unassigned quiet';button.dataset.area='unknown';
  button.textContent='Zonder regio';button.hidden=true;
  map.append(button);
  return map;
 }
 collectibles.querySelector('#collect-map').append(cloneAreaMap('collect'));
 const screenshotViewer=document.createElement('dialog');
 screenshotViewer.className='screenshot-viewer';
 screenshotViewer.setAttribute('aria-label','Vergrote afbeelding');
 screenshotViewer.innerHTML='<form method="dialog"><button type="submit" class="modal-close" aria-label="Sluiten">×</button></form><img alt="" referrerpolicy="no-referrer"><p class="screenshot-credit" hidden></p>';
 document.body.append(screenshotViewer);
 screenshotViewer.addEventListener('click',event=>{if(event.target===screenshotViewer)screenshotViewer.close();});
 screenshotViewer.addEventListener('close',()=>screenshotViewer.querySelector('img').removeAttribute('src'));
 function hasStandaloneHint(item){
  const detail=item.detail||'';
  return Boolean(item.screenshot&&item.sourceLocation&&!item.provisionalTip
   &&!item.referenceOnly&&!item.treasures?.length&&detail.length>=45
   &&/\b(?:ga|loop|volg|zoek|kijk|controleer|rijd|zwem|duik|neem|sla|steek|beklim)\b/i.test(detail)
   &&!/\b(?:bron|gids|kaartpin|screenshot|onbekend|onzeker|voorlopig|vermoedelijk)\b/i.test(detail));
 }
 function locationSourceLinks(item,primaryLabel,{keepPrimary=false,includeExtra=true}={}){
  const primaryAddsInformation=keepPrimary||item.source===item.imageSource
   ||/interactive|[?&](?:id|marker|feature)=|#(?:hidden-package|cocaine-flamingo)-/i.test(item.source||'');
  const extraAddsInformation=item.extraSource===item.imageSource
   ||!/^(?:Oorspronkelijke bron|Controlebron)$/i.test(item.extraSourceLabel||'')
   ||/interactive|[?&](?:id|marker|feature)=|#(?:hidden-package|cocaine-flamingo)-/i.test(item.extraSource||'');
  const link=(url,label,keep)=>url
   ? `<p ${keep?'':'data-location-sources'}><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></p>`
   : '';
  return link(item.source,primaryLabel,primaryAddsInformation)
   +(includeExtra?link(item.extraSource,item.extraSourceLabel||'Tweede bron',extraAddsInformation):'');
 }
 function picturePreview(item){
  if(!item.screenshot)return '';
  const alt=item.imageKind?`${item.imageKind} · ${item.title}`:item.title;
  return `<div class="screenshot-preview" ${hasStandaloneHint(item)?'data-standalone-hint':''}>
   <button type="button" class="screenshot-zoom" aria-label="Vergroot afbeelding van ${esc(item.title)}" data-image-source="${esc(item.imageSource||'')}" data-image-credit="${esc(item.screenshotCredit||'')}">
    <img src="${esc(item.screenshot)}" alt="${esc(alt)}" width="320" height="180" loading="lazy" decoding="async" referrerpolicy="no-referrer">
   </button>
   <p class="screenshot-fallback" hidden>Afbeelding kon niet laden. <a href="${esc(item.imageSource||item.screenshot)}" target="_blank" rel="noopener noreferrer">Bekijk bij de bron</a></p>
  </div>`;
 }
 document.addEventListener('click',event=>{
  const button=event.target.closest('.screenshot-preview > .screenshot-zoom');
  if(!button)return;
  const image=button.querySelector('img');
  if(!image.naturalWidth)return;
  const enlarged=screenshotViewer.querySelector('img');
  enlarged.alt=image.alt;
  enlarged.src=image.currentSrc||image.src;
  const stamp=screenshotViewer.querySelector('.screenshot-credit');
  const {imageCredit,imageSource}=button.dataset;
  stamp.textContent=imageCredit;
  if(imageSource)stamp.append(imageCredit?' · ':'',evidenceLink(imageSource,'Bron afbeelding'));
  stamp.hidden=!(imageCredit||imageSource);
  screenshotViewer.showModal();
 });
 document.addEventListener('load',event=>{
  const image=event.target;
  if(!image.matches?.('.screenshot-preview > .screenshot-zoom > img'))return;
  const preview=image.closest('[data-standalone-hint]');
  for(const links of preview?.parentElement.querySelectorAll('[data-location-sources]')||[])links.hidden=true;
 },true);
 document.addEventListener('error',event=>{
  const image=event.target;
  if(!image.matches?.('.screenshot-preview > .screenshot-zoom > img'))return;
  const preview=image.closest('.screenshot-preview');
  image.parentElement.remove();
  preview.querySelector('.screenshot-fallback').hidden=false;
 },true);
 const chooseAreaMessage='Tik op een gebied op de kaart.';
 const chooseAreaPrompt=`<p class="no-items">${chooseAreaMessage}</p>`;
 const inArea=(item,area)=>item.area===area||item.extraArea===area||Boolean(item.additionalAreas?.includes(area));
 const hasNoRegion=item=>!item.area&&!item.extraArea&&!item.additionalAreas?.length;
 let collectibleArea=null;
 const collectionItems=selection=>[...records(),...activeReferences].filter(item=>collectionOf(item)===selection);
 const selectedCollectibles=selection=>core.visible(collectionItems(selection),model.chapter);
 function futureContentNote(items,chapter){
  const firstChapter=new Map();
  for(const item of items){
   if(item.referenceOnly||item.meditationParent)continue;
   const key=item.readingId||item.id;
   firstChapter.set(key,Math.min(firstChapter.get(key)??Infinity,item.chapter));
  }
  const future=[...firstChapter.values()].filter(start=>start>chapter);
  const later=future.filter(start=>start<afterStory).length;
  const postStory=future.filter(start=>start===afterStory).length;
  const text=(count,when)=>count?`${count} ${count===1?'onderdeel komt':'onderdelen komen'} beschikbaar ${when}.`:'';
  return [text(later,'in een later hoofdstuk'),text(postStory,'na het verhaal')].filter(Boolean).join(' ');
 }
 function showFutureContent(element,items){
  element.textContent=futureContentNote(items,model.chapter);
  element.hidden=!element.textContent;
 }
 function renderCollectibles(){
  const selection=collectibles.querySelector('#collect-series').value;
  const isFlamingo=selection===flamingoCollection;
  const isGarage=selection==='Garages';
  const coverageLine=collectibles.querySelector('#collect-coverage');
  coverageLine.textContent=isFlamingo?release.coverage:coverage[selection]||'';
  coverageLine.hidden=!coverageLine.textContent;
  const list=selectedCollectibles(selection);
  showFutureContent(collectibles.querySelector('#collect-later'),collectionItems(selection));
  const collectMap=collectibles.querySelector('#collect-map');
  if(collectibleArea&&!list.some(item=>collectibleInArea(item,collectibleArea)))collectibleArea=null;
  markEmptyRegions(collectMap,area=>list.some(item=>collectibleInArea(item,area)));
  collectMap.querySelector('.map-unassigned').hidden=!list.some(item=>collectibleInArea(item,'unknown'));
  const scope=filteredMap(collectibles,collectMap,collectibleArea,list,collectibleInArea,item=>readingChecked(item,new Set(checked()))&&(!item.kentonSet||checked().includes(kentonId(item))));
  const matches=list.filter(item=>scope(item)&&(!item.readingId||item.readingId===item.id)&&(collectibleArea?collectibleInArea(item,collectibleArea):isGarage));
  const found=new Set(checked());
  const collectibleDone=item=>readingChecked(item,found)&&(!item.kentonSet||found.has(kentonId(item)));
  showRemainingByArea(collectMap,core.unique(list).filter(item=>!item.readingId||item.readingId===item.id),collectibleInArea,collectibleDone);
  const missing=collectibles.querySelector('#collect-missing').checked;
  const visible=matches.filter(item=>!missing||(!item.referenceOnly&&(!readingChecked(item,found)||item.kentonSet&&!found.has(kentonId(item)))));
  const areaName=areas.find(area=>area.id===collectibleArea)?.name||(collectibleArea==='unknown'?'Overige vindplekken':'Alle vindplekken');
  const actionable=list.filter(item=>!item.referenceOnly);
  const done=core.progress(actionable,found).done;
  const areaStatus=(isGarage&&!collectibleArea?'Alle garages':areaName)+' · '+core.progress(matches,found).done+'/'+matches.length+(isFlamingo||isGarage?' afgevinkt':' gevonden');
  const provisionalCount=isFlamingo?list.filter(item=>item.provisionalTip).length:0;
  collectibles.querySelector('#collect-status').textContent=isFlamingo
   ? `${areaStatus} · ${done}/${actionable.length} in de app · ${provisionalCount} voorlopige zoektips`
   : actionable.length ? `${areaStatus} · Collectie ${done}/${actionable.length}` : areaName+" · "+matches.length+" aanwijzingen";
  for(const button of collectibles.querySelectorAll('[data-area],[data-collect-area]'))button.setAttribute('aria-pressed',String((button.dataset.area||button.dataset.collectArea)===collectibleArea));
  const target=collectibles.querySelector('#collect-list');
  const opened=new Set([...target.querySelectorAll('details[open]')].map(node=>node.dataset.card));
  target.replaceChildren();
  target.tabIndex=visible.length?0:-1;
  collectibles.querySelector('#collect-status').hidden=!collectibleArea&&!isGarage;
  coverageLine.hidden=!collectibleArea||!coverageLine.textContent;
  const goalPanel=collectibles.querySelector('#collect-game-goal');
  goalPanel.innerHTML=collectibleArea?collectibleGoal(selection,found):'';
  goalPanel.hidden=!goalPanel.innerHTML;
  const empty=collectibles.querySelector('#collect-empty');
  empty.hidden=visible.length>0;
  if(!visible.length)empty.textContent=!collectibleArea&&!isGarage?chooseAreaMessage
   :missing&&matches.length?'Alle opgenomen vindplekken afgevinkt.':'Geen vindplekken voor deze collectie in dit gebied.';
  for(const item of visible){
   const row=document.createElement('article');
   row.className='corker-card';
   row.innerHTML=`<label class="task"><input ${item.referenceOnly?'hidden disabled':item.garageAutomatic?'disabled':''} type="checkbox" data-collect-record="${esc(item.id)}" ${readingChecked(item,found)?'checked':''}><span><b>${esc(item.title)}</b>${sourceEvidence(item)}<small>${esc(item.sourceLocation)}${item.workbookStatus?' · '+esc(item.workbookStatus):''}${item.provisionalTip?' · Voorlopige zoektip':item.approximateLocation?' · Voorlopige vindplek':''}</small></span></label>
   ${isGarage?garageSummary(item,found):''}${item.kentonSet?`<label class="task"><input type="checkbox" data-collect-record="${esc(kentonId(item))}" ${found.has(kentonId(item))?'checked':''}><span>Alle schatten opgedoken · Kenton-set ${item.kentonSet}</span></label>`:''}${picturePreview(item)}<details data-card="${esc(item.id)}"><summary class="item-disclosure">${isGarage?'Vrijspelen en vindplek':'Vindplek'}</summary><p ${item.detail?'':'hidden'}>${esc(item.detail)}</p>
   ${locationSourceLinks(item,isFlamingo&&/#(?:hidden-package|cocaine-flamingo)-/.test(item.source||'')?'Open kaartpin':'Bron')}</details>`;
   const details=row.querySelector('details');
   appendLocationEvidence(details,item);
   const alternatives=readingLocations(item);
   if(alternatives.length){
    const section=document.createElement('section');
    section.className='disclosure-list';
    section.innerHTML='<h3>Andere vindplekken</h3><ul>'+alternatives.map(place=>`<li><strong>${esc(place.sourceLocation||place.title)}</strong> · ${esc(place.detail||'')} ${place.source?`<a href="${esc(place.source)}" target="_blank" rel="noopener noreferrer">Bron</a>`:''}</li>`).join('')+'</ul>';
    details.append(section);
   }
   details.open=opened.has(item.id);
   target.append(row);
  }
 }
 function chooseCollectibleArea(button){
  if(button.getAttribute('aria-disabled')==='true')return;
  collectibleArea=button.dataset.collectArea||button.dataset.area;filteredTrails.delete(collectibles);
  renderCollectibles();
  animateFilteredEntry(collectibles);
 }
 collectibles.addEventListener('click',event=>{
  const button=event.target.closest('[data-collect-area],[data-area]');
  if(button)chooseCollectibleArea(button);
 });
 collectibles.addEventListener('keydown',event=>{
  const button=event.target.closest('.map-region[data-area]');
  if(button&&(event.key==='Enter'||event.key===' ')){event.preventDefault();chooseCollectibleArea(button);}
 });
 collectibles.addEventListener('change',event=>{
  const input=event.target;
  if(input.matches('[data-collect-record]')){
   const id=input.dataset.collectRecord;
   if(automaticGarageIds.has(id))return;
   const reading=trusted.find(item=>item.id===id&&item.readingId);
   const aliases=reading?[id,...readingLocations(reading).map(item=>item.id)]:[id];
   model.checked=input.checked?[...new Set([...model.checked,id])]:model.checked.filter(value=>!aliases.includes(value));
   persist();
   const list=collectibles.querySelector('#collect-list');
   const listTop=list.scrollTop,top=window.scrollY,wasFocused=document.activeElement===input;
   renderCollectibles();
   if(wasFocused){
    const replacement=[...collectibles.querySelectorAll('[data-collect-record]')].find(node=>node.dataset.collectRecord===id);
    replacement?.focus({preventScroll:true});
   }
   list.scrollTop=listTop;
   if(window.scrollY!==top)window.scrollTo({top,behavior:'instant'});
   return;
  }
  collectibles.querySelector('#collect-list').scrollTop=0;
  renderCollectibles();
 });
 const activities=document.createElement('section');
 activities.id='activities-view';
 const activityNames=[
  'Stuntsprongen','Onder bruggen door','Mesvluchten','BASE-sprongen','Basketbalringen',
  'Meditaties','Dieren bestuderen','Snapmatic-dieren','Voertuigmodellen scannen','Gewone races','Race-uitdagingen','Top Fun-droneproeven','Jachtopdrachten van Bret','Schietuitdagingen',
  'Stick Ups','Optionele taken','Overige activiteiten','Arcadegames','Pooltegenstanders','Minigolf','Dino Golf-medailles'
 ];
 const medalOptions=[['bronze','Brons'],['silver','Zilver'],['gold','Goud']];
 const activityNotes={
  'Optionele taken':'Kies een gebied. Zijmissies delen hun vinkje met Verkennen. Meditaties hebben hun eigen categorie.',
  'Stick Ups':'Kies een gebied op de kaart. De bronstatus staat bij elk filiaal. Vergelijk je vinkjes met Overvallen → Stick Ups in de game.',
  'Top Fun-droneproeven':'Per station moet je de eerste twee richttijden verslaan. De derde proef telt voor 100% zodra je finisht.',
  'Jachtopdrachten van Bret':'Speel als Jason. De doelwitten en exacte zoekgebieden van opdracht 5 t/m 15 staan op de kaart zodra Bret je sms’t.',
  'Gewone races':'Vink iedere unieke race af zodra je die hebt gewonnen. Voor 100% in het spel heb je 30 overwinningen nodig.',
  'Race-uitdagingen':'Voor 100% in het spel heb je 10 van de 13 gouden medailles nodig.',
  'Schietuitdagingen':'Voor 100% in het spel heb je alle 42 gouden medailles nodig.',
  'Meditaties':'Vink Jason en Lucia afzonderlijk aan. Na Coffee Break kun je je partner bellen en samen gaan. Een oud locatievinkje vermeldt nog geen personage.',
  'Arcadegames':'Start elk van de vier spellen één keer voor de spelchecklist. Speel alle levels van één spel uit voor Stick Fiddler.',
  'Pooltegenstanders':'Vink per locatie de eerste winst af.',
  'Minigolf':'Vink een locatie aan zodra je er een ronde hebt gespeeld.',
  'Dino Golf-medailles':'Vink per hole je beste medaille aan.',

  'Dieren bestuderen':'De lijst bevat bronvermeldingen van dieren. Namen en varianten kunnen afwijken van de spelteller.',
  'Voertuigmodellen scannen':'Deze lijst bevat de voertuigmodellen die al in de gids zijn opgenomen.',
  'Basketbalringen':'Open bij het nummer de kaart of route uit de gids. Sommige locaties hebben meerdere ringen.'
 };
 activities.innerHTML=`<header class="page-heading page-heading--activities"><p class="eyebrow">KIES JE VOLGENDE ACTIVITEIT</p><h1>Activiteiten</h1></header>${evidenceLegend}<div class="collect-controls">
 <label>Activiteit <select id="activity-kind">${collectionOptions(activityNames)}</select></label>
  <label class="result-filter"><input type="checkbox" class="sr-only" id="activity-missing"><span class="result-filter-track" aria-hidden="true"></span><span>Alleen openstaand</span></label>
 </div><p id="activity-later" class="scope-note" aria-live="polite" hidden></p><div id="activity-map"></div><h2 id="activity-area-heading" class="map-result-heading" hidden></h2><p id="activity-empty" class="no-items" hidden></p><div id="activity-progress" class="activity-progress" aria-live="polite"></div>
 <p id="activity-note" class="scope-note" hidden></p>
 <div id="activity-list" role="region" aria-label="Activiteiten in dit gebied"></div>
 <details id="activity-references" class="corker-card" hidden><summary>Extra basketbalverwijzingen</summary><ul class="disclosure-list"></ul></details>`;
 const activityMap=cloneAreaMap('activity');
 activities.querySelector('#activity-map').append(activityMap);
 const journalFilter=document.querySelector('#journal-filter');
 if(journalFilter)makeDownwardPicker(journalFilter);
 const activityKind=activities.querySelector('#activity-kind');
 makeDownwardPicker(activityKind);
 let activityArea=null,activityScope=()=>true;
 let refreshActivityMapCounts=()=>{},activityChecked=new Set();
 const activityMissing=activities.querySelector('#activity-missing');
 const activityList=activities.querySelector('#activity-list');
 const activityEmpty=activities.querySelector('#activity-empty');
 function matchesActivityArea(item){
  return (activityArea==='unknown'?hasNoRegion(item):activityArea&&inArea(item,activityArea))&&activityScope(item);
 }
 const currentActivityItems=()=>activityKind.value==='Optionele taken'
  ? optionalTasks.filter(item=>!item.referenceOnly&&item.collection!=='Meditaties'&&!item.meditationParent)
  : activityKind.value==='Overige activiteiten'
   ? [...activeDiscoveries,...model.custom].filter(item=>item.category==='activities')
   : activityRecords.filter(item=>item.collection===activityKind.value);
 const selectedActivities=()=>core.visible(currentActivityItems(),model.chapter);
 const stuntCollections=new Set(['Stuntsprongen','Onder bruggen door','Mesvluchten','BASE-sprongen']);
 const gameTargets=new Map([
  ['Meditaties',15],['Basketbalringen',90],['Gewone races',30],['Race-uitdagingen',10],
  ['Schietuitdagingen',42],['Top Fun-droneproeven',42],['Jachtopdrachten van Bret',15],
  ['Arcadegames',4],['Pooltegenstanders',5],['Minigolf',2]
 ]);
 function goalTrack(title,value,total,goal){
  const marker=goal===undefined?'':`<span class="game-goal-marker" style="left:${goal/total*100}%" title="Spelminimum: ${goal}"></span>`;
  const fill=Math.min(value??0,total);
  const state=value===undefined?'Stand onbekend':undefined;
  return `<div class="game-goal-track">
   <div class="neutral-track" role="progressbar" aria-label="${esc(title)}" aria-valuemin="0" aria-valuemax="${total}" ${state?'aria-valuetext="'+state+'"':'aria-valuenow="'+fill+'"'}><div style="width:${fill/total*100}%"></div></div>
   ${marker}
  </div>`;
 }
 function gameGoalMeter(rows,title,goal,completed){
  const progress=core.progress(rows,completed);
  return `<div class="progress-row">
   <div class="meter-label"><span>${esc(title)}</span><strong>${progressValue(progress)}</strong></div>
   ${goalTrack(title,progress.done,progress.total,goal)}
   <small>Spelminimum ${goal} van ${progress.total}${progress.done>=goal?' · Behaald':''}</small>
  </div>`;
 }
 const isCountedStickUp=item=>item.locationType==='stick-up'||item.locationType==='stick-up-community';
 function stickUpProgress(items){
  const found=new Set(checked());
  const {done,total}=core.progress(items.filter(isCountedStickUp),found);
  const community=items.filter(item=>item.locationType==='stick-up-community'&&found.has(item.id)).length;
  const goal=50;
  return `<div class="progress-row">
   <div class="meter-label"><span>Stick Ups in dit hoofdstuk · alle gebieden</span><strong>${progressCount(done,total)}</strong></div>
   ${goalTrack("Voortgang naar 50 Stick Ups",done,goal)}
   <small>Speldoel voor 100%: ${goal} · ${community} vinkjes op communitylocaties. De kaartlijst groeit tijdens het verhaal. Het eindtotaal is onbevestigd.</small>
   <small><a href="https://allthings.how/gta-6-stick-up-locations/" target="_blank" rel="noopener noreferrer">Kaartlijst en winkeltellers in GTA VI</a></small>
  </div>`;
 }
 function updateActivityProgress(items){
  const progress=activities.querySelector('#activity-progress');
  const kind=activityKind.value;
  const filtered=items.filter(matchesActivityArea);
  const gold=Object.keys(model.medals||{}).filter(id=>model.medals[id]==='gold');
  const goal=gameTargets.get(kind);
  const medalActivity=items.some(item=>item.medal);
  const surveyed=kind==='Dieren bestuderen'?['Dieren','animalGameId',255,100]:
   kind==='Voertuigmodellen scannen'?['Voertuigbasismodellen','vehicleGameId',277,200]:null;
  const totalMeter=surveyed?collectibleGoalRow(surveyed[0],registrationsDone(items,new Set(checked()),surveyed[1]),surveyed[2],surveyed[3]):kind==='Stick Ups' ? stickUpProgress(items) : kind==='Meditaties'
   ? gameGoalMeter(items.flatMap(item=>meditationCharacters.get(item.id)||[item]),'Meditaties per personage',goal,model.checked)
   : goal
    ? gameGoalMeter(items,medalActivity?'Gouden medailles':kind,goal,medalActivity?gold:checked())
    : meter(items,kind);
  const stunts=stuntCollections.has(kind)
   ? gameGoalMeter(activityRecords.filter(item=>stuntCollections.has(item.collection)),'Alle stunts samen',300,checked())
   : '';
  const totals=medalActivity&&Boolean(goal);
  const marked=totals?meter(items,'Onderdeel met een medaille'):'';
  const areaMeter=activityArea==='all'?'':meter(filtered,'In deze selectie');
  const goldTotal=medalActivity&&!goal?`<p>Goud ${items.filter(item=>gold.includes(item.id)).length} van ${items.length}</p>`:'';
  progress.innerHTML=totalMeter+marked+areaMeter+stunts+goldTotal;
 }
 const registrationKey=item=>item?.animalGameId?'animal:'+item.animalGameId:item?.vehicleGameId?'vehicle:'+item.vehicleGameId:null;
 const registrations=new Map();
 for(const item of activityRecords){
  const key=registrationKey(item);
  if(!key)continue;
  if(!registrations.has(key))registrations.set(key,[]);
  registrations.get(key).push(item.id);
 }
 function registrationsDone(items,found,property){
  return new Set(items.filter(item=>item[property]&&found.has(item.id)).map(item=>item[property])).size;
 }
 function activityDone(item,found){
  const equivalent=registrations.get(registrationKey(item));
  if(equivalent)return equivalent.some(id=>found.has(id));
  if(item.medal)return model.medals?.[item.id]==='gold';
  const characters=meditationCharacters.get(item.id);
  return characters?characters.every(character=>found.has(character.id)):found.has(item.id);
 }
 function setActivityEmpty(matches){
  const hasItems=Boolean(activityList.querySelector('article:not([hidden])'));
  activityList.tabIndex=hasItems?0:-1;
  activityEmpty.hidden=hasItems;
  if(!hasItems)activityEmpty.textContent=!activityArea?chooseAreaMessage
   :matches.length?(matches[0].medal?'Alle onderdelen in deze selectie hebben goud.':'Alle onderdelen in deze selectie zijn afgevinkt.'):'Geen onderdelen opgenomen voor dit gebied.';
 }
 function renderActivities(){
  const items=selectedActivities();
  showFutureContent(activities.querySelector('#activity-later'),currentActivityItems());
  const visibleReferences=activityKind.value==='Basketbalringen'?core.visible(activityReferences,model.chapter):[];
  const mapItems=[...items,...visibleReferences];
  if(activityArea&&!mapItems.some(item=>activityArea==='unknown'?hasNoRegion(item):inArea(item,activityArea)))activityArea=null;
  markEmptyRegions(activityMap,area=>mapItems.some(item=>inArea(item,area)));
  for(const control of activities.querySelectorAll('[data-area],[data-activity-area]'))control.setAttribute('aria-pressed',String((control.dataset.area||control.dataset.activityArea)===activityArea));
  activityMap.querySelector('.map-unassigned').hidden=!mapItems.some(hasNoRegion);
  refreshActivityMapCounts=()=>{};
  activityChecked=new Set(checked());
  activityScope=filteredMap(activities,activityMap,activityArea,mapItems,inArea,item=>activityDone(item,activityChecked));
  const heading=activities.querySelector('#activity-area-heading');
  heading.hidden=!activityArea||areas.some(area=>area.id===activityArea);
  heading.textContent='Overige vindplekken';
  activities.querySelector('#activity-progress').hidden=!activityArea;
  const matches=items.filter(matchesActivityArea);
  const found=new Set(checked());
  showRemainingByArea(activityMap,items,inArea,item=>activityDone(item,found));
  const note=activities.querySelector('#activity-note');
  note.textContent=activityNotes[activityKind.value]||'';
  note.hidden=!note.textContent;
  updateActivityProgress(items);
  activityList.replaceChildren();
  for(const item of matches){
   if(activityMissing.checked&&activityDone(item,found))continue;
   const card=document.createElement('article');
   card.className='corker-card';
   card.dataset.activityCard=item.id;
   const location=item.sourceLocation||areas.find(area=>area.id===item.area)?.name||'';
   const title=`<b>${esc(item.title)}</b>${sourceEvidence(item)}${location?`<small>${esc(location)}${item.approximateLocation?" · Voorlopige vindplek":""}</small>`:''}`;
   const stickUp=item.collection==='Stick Ups';
   const characters=meditationCharacters.get(item.id);
   const oldCheck=characters&&model.checked.includes(item.id)
    ? `<label class="task"><input type="checkbox" data-activity-record="${esc(item.id)}" checked> Eerder afgevinkt · personage onbekend</label>`:'';
   const characterChecks=characters?`<fieldset class="medal-choice"><legend>${title}</legend><div class="medal-options">
    ${characters.map(character=>`<label class="medal-option"><input type="checkbox" data-activity-record="${esc(character.id)}" ${found.has(character.id)?'checked':''}> ${esc(character.character)}</label>`).join('')}
    </div>${oldCheck}</fieldset>`:'';
   const result=characters?characterChecks:item.medal
    ? `<fieldset class="medal-choice"><legend>${title}</legend><div class="medal-options">
     ${medalOptions.map(([value,name])=>`<label class="medal-option" data-rank="${value}"><input type="checkbox" data-activity-medal="${esc(item.id)}" value="${value}" ${model.medals?.[item.id]===value?'checked':''}><span aria-hidden="true" class="medal-icon"></span>${name}</label>`).join('')}
     </div></fieldset>`
    : `<label class="task"><input type="checkbox" data-activity-record="${esc(item.id)}" ${activityDone(item,found)?'checked':''}><span>${title}</span></label>`;
   card.innerHTML=`${result}${picturePreview(item)}
    <details><summary class="item-disclosure">Uitleg en bron</summary>
    ${item.detail&&item.detail!==location?`<p>${esc(item.detail)}</p>`:''}
    ${stickUp?`<label>Opmerking<textarea class="item-note" maxlength="3000" data-stick-note>${esc(model.notes[item.id]||"")}</textarea></label>`:""}${item.workbookStatus?`<p class="scope-note">${esc(item.workbookStatus)}</p>`:''}
    ${locationSourceLinks(item,item.locationType==='stick-up-community'?'Open kaartpin':'Open gids',{keepPrimary:stickUp})}${item.vehiclePhotoLink?`<p><a href="${esc(item.vehiclePhotoLink)}" target="_blank" rel="noopener noreferrer">${item.vehiclePhotoLink.includes("meowdb.com")?"Open voertuigpagina op MeowDB":"Open voertuigpagina"} ↗</a></p>`:''}</details>`;
   const stickNote=card.querySelector('[data-stick-note]');
   if(stickNote)stickNote.oninput=()=>{model.notes[item.id]=stickNote.value;persist()};
   activityList.append(card);
  }
  setActivityEmpty(matches);
  const references=activities.querySelector('#activity-references');
  const links=visibleReferences.filter(matchesActivityArea);
  references.hidden=!links.length;
  references.querySelector('ul').innerHTML=links.map(item=>`<li><a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a></li>`).join('');
 }
 function chooseActivityArea(event){
  const control=event.target.closest('[data-area],[data-activity-area]');
  if(!control||control.getAttribute('aria-disabled')==='true')return;
  if(event.type==='keydown'){
   if(!control.matches('.map-region')||!['Enter',' '].includes(event.key))return;
   event.preventDefault();
  }
  activityArea=control.dataset.area||control.dataset.activityArea;filteredTrails.delete(activities);
  renderActivities();
  animateFilteredEntry(activities);
 }
 activities.addEventListener('click',chooseActivityArea);
 activityMap.addEventListener('keydown',chooseActivityArea);
 activities.addEventListener('change',event=>{
  const input=event.target;
  const {activityRecord,activityMedal}=input.dataset;
  if(!activityRecord&&!activityMedal){activityList.scrollTop=0;renderActivities();return;}
  if(activityMedal){
   model.medals??={};
   if(input.checked)model.medals[activityMedal]=input.value;
   else delete model.medals[activityMedal];
   for(const option of input.closest('fieldset').querySelectorAll('input'))option.checked=option===input&&input.checked;
  }else{
   const ids=registrations.get(registrationKey(activityRecords.find(item=>item.id===activityRecord)))||[activityRecord];
   model.checked=input.checked?[...new Set([...model.checked,activityRecord])]:model.checked.filter(id=>!ids.includes(id));
   for(const checkbox of activityList.querySelectorAll('[data-activity-record]')){
    if(ids.includes(checkbox.dataset.activityRecord))checkbox.checked=input.checked;
   }
  }
  persist();
  const items=selectedActivities();
  updateActivityProgress(items);
  const found=new Set(checked());
  showRemainingByArea(activityMap,items,inArea,item=>activityDone(item,found));
  activityChecked=found;
  refreshActivityMapCounts();
  const card=input.closest('article');
  const item=items.find(record=>record.id===card.dataset.activityCard);
  if(activityMissing.checked&&activityDone(item,new Set(checked()))){
   const scrollTop=window.scrollY;
   const next=card.nextElementSibling||card.previousElementSibling;
   card.remove();
   (next?.querySelector('input,select')||activityMissing).focus({preventScroll:true});
   setActivityEmpty(items.filter(matchesActivityArea));
   if(window.scrollY!==scrollTop)window.scrollTo({top:scrollTop,behavior:'instant'});
  }
 });
 for(const child of [...main.children])if(child!==footer&&child!==journal)intro.append(child);
 const trophies=document.createElement('section');
 trophies.id='trophies-view';
 const challenges=document.createElement('section');
 challenges.id='challenges-view';
 const challengeRows=trusted.filter(item=>item.collection==='Uitdagingen');
 const challengeGroups=[...new Set(challengeRows.map(item=>item.group))];
 function automaticChallenges(found){
  const complete=new Set();
  const count=rows=>core.progress(rows,found).done;
  if(count(wainkScans.filter(item=>['WAiNK-bezienswaardigheden','WAiNK-curiositeiten','WAiNK-sculpturen'].includes(item.collection)))>=4)complete.add('guide-challenge-3-1');
  if(count(underwaterDiscoveries)>=25)complete.add('guide-challenge-3-5');
  if(count(activityRecords.filter(item=>item.collection==='Basketbalringen'))>=100)complete.add('guide-challenge-6-8');
  return complete;
 }
 function renderChallenges(){
  const found=checked(),automatic=automaticChallenges(found);
  const complete=new Set([...found,...automatic]);
  const opened=new Set([...challenges.querySelectorAll('details[open]')].map(details=>details.dataset.group));
  challenges.innerHTML=`<header class="page-heading page-heading--activities"><p class="eyebrow">PROBEER IETS NIEUWS</p><h1>Uitdagingen</h1></header>${evidenceLegend}
   <p class="scope-note">Vink een uitdaging af zodra GTA VI die onder Progress → Challenges als voltooid toont.</p>
   ${collectibleGoalRow('Uitdagingen',core.progress(challengeRows,complete).done,80,70)}
   ${challengeGroups.map(group=>{
    const rows=challengeRows.filter(item=>item.group===group);
    const {done,total}=core.progress(rows,complete);
    return `<details class="explore-category" data-group="${esc(group)}" ${opened.has(group)?'open':''}>
     <summary><strong>${esc(group)}</strong><span class="category-count">${progressCount(done,total)}</span></summary>
     <div class="explore-items challenge-items">${rows.map(item=>`<article class="corker-card"><label class="task">
      <input type="checkbox" data-challenge="${esc(item.id)}" ${complete.has(item.id)?'checked':''} ${automatic.has(item.id)?'disabled':''}>
      <span><b>${esc(item.title)}</b>${sourceEvidence(item)}<small>${esc(item.detail)}</small>${automatic.has(item.id)?'<small>Automatisch behaald via bestaande vinkjes</small>':''}</span></label></article>`).join('')}</div></details>`;
   }).join('')}
   <p><a href="https://www.powerpyx.com/gta-6-all-challenges-guide/" target="_blank" rel="noopener noreferrer">Bron: PowerPyx</a></p>`;
 }
 challenges.addEventListener('change',event=>{
  const {target}=event,id=target.dataset.challenge;
  if(!id)return;
  model.checked=target.checked?[...new Set([...model.checked,id])]:model.checked.filter(value=>value!==id);
  persist();
  const top=window.scrollY,focused=document.activeElement===target;
  const scrollPositions=new Map([...challenges.querySelectorAll('details[open]')]
   .map(group=>[group.dataset.group,group.querySelector('.explore-items').scrollTop]));
  renderChallenges();
  for(const group of challenges.querySelectorAll('details[open]')){
   group.querySelector('.explore-items').scrollTop=scrollPositions.get(group.dataset.group)||0;
  }
  if(focused)challenges.querySelector('[data-challenge="'+id+'"]').focus({preventScroll:true});
  if(window.scrollY!==top)window.scrollTo({top,behavior:'instant'});
 });
 const challengeButton=document.createElement('button');
 challengeButton.type='button';
 challengeButton.className='mode-card';
 challengeButton.dataset.page='challenges';
 challengeButton.innerHTML='<strong>Uitdagingen</strong><span>Houd de 80 speluitdagingen bij.</span>';
 home.querySelector('[data-page=progress]').before(challengeButton);
 const areaGuide=document.createElement('section');
 areaGuide.id='area-guide-view';
 areaGuide.innerHTML=`<header class="page-heading page-heading--explore"><h1>Gebiedsgids</h1></header>${evidenceLegend}<div class="collect-controls"><label class="result-filter"><input type="checkbox" class="sr-only" data-guide-filter checked><span class="result-filter-track" aria-hidden="true"></span><span>Alleen openstaand</span></label></div><div class="guide-region-map"></div><div class="guide-results"></div>`;
 const guideMap=cloneAreaMap('guide');
 areaGuide.querySelector('.guide-region-map').append(guideMap);
 // Load the optional atlas independently; never block the application.
 let atlasReady=false;
 const atlasURL=new URL('atlas.jpg?v=3.83',document.baseURI).href;
 const atlasStatus=document.createElement('p');atlasStatus.className='scope-note';
 atlasStatus.textContent='Kaart laden…';areaGuide.querySelector('.guide-region-map').before(atlasStatus);
 const atlasToggle=document.createElement('button');atlasToggle.className='quiet';atlasToggle.textContent='Schematische kaart gebruiken';atlasToggle.hidden=true;atlasStatus.after(atlasToggle);
 const atlasFrames={kalaga:[75,0,300,285],port:[0,120,235,235],ambrosia:[165,140,270,250],city:[185,245,255,245],grass:[75,345,285,250],keys:[40,485,345,195]};
 const atlasPositions={"city": [296.36, 368.66], "port": [114.79, 230.68], "ambrosia": [233.3, 220.07], "kalaga": [210, 145], "grass": [229.23, 521.91], "keys": [198, 601]};
 const atlasLabelCenters={"kalaga": [212.5, 94.0], "port": [105.5, 274.0], "ambrosia": [281.5, 214.0], "grass": [195.5, 460.0], "city": [327.0, 381.0], "keys": [154.5, 595.0]};
 const atlasRoots=[explore.querySelector('.map-wrap'),collectibles.querySelector('#collect-map .map-wrap'),activityMap,guideMap].map(map=>map.querySelector('svg.leonida-map'));
 const atlasOriginal=new Map(atlasRoots.map(svg=>[svg,[...svg.querySelectorAll('.map-region-labels [data-area]')].map(label=>[label,label.querySelector('.region-name').getAttribute('transform')]) ]));
 function setAtlasRoot(){
  for(const svg of atlasRoots){
   const labels=svg.querySelector('.map-region-labels');
   svg.querySelector('.atlas-root-image')?.remove();svg.querySelector('.atlas-coverage')?.remove();
   for(const child of [...svg.children])if(child!==labels)child.style.display=atlasReady?'none':'';
   svg.classList.toggle('atlas-active',atlasReady);
   if(atlasReady)labels.insertAdjacentHTML('beforebegin',`<image class="atlas-root-image" href="${atlasURL}" width="440" height="680" preserveAspectRatio="none" pointer-events="none"/>`);
   if(atlasReady)labels.insertAdjacentHTML('beforebegin',`<g class="atlas-coverage" aria-hidden="true">${areas.map(a=>regionOutline(a.id,a.color,true)).join('')}</g>`);
   labels.querySelector('.atlas-root-leaders')?.remove();
   const entries=atlasOriginal.get(svg);
   const anchors=entries.map(([label])=>atlasLabelCenters[label.dataset.area]);
   const positions=core.layoutMapLabels(anchors,153,36,440,680);
   const leaders=[];
   entries.forEach(([label,original],i)=>{
    const name=label.querySelector('.region-name');
    const width=Number(name.querySelector('rect').getAttribute('width'));
    const [ax,ay]=anchors[i], [x,y]=positions?.[i]||anchors[i];
    name.setAttribute('transform',atlasReady?`translate(${x-width/2} ${y-18})`:original);
    if(atlasReady&&Math.hypot(x-ax,y-ay)>8)leaders.push(`<path d="M${ax} ${ay}L${x} ${y}"/><circle cx="${ax}" cy="${ay}" r="3"/>`);
   });
   if(atlasReady)labels.insertAdjacentHTML('afterbegin',`<g class="atlas-root-leaders guide-label-leader" pointer-events="none" aria-hidden="true">${leaders.join('')}</g>`);
  }
 }
 atlasToggle.onclick=()=>{atlasReady=!atlasReady;setAtlasRoot();atlasToggle.textContent=atlasReady?'Schematische kaart gebruiken':'Geografische kaart gebruiken';renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();};
 const atlasProbe=new Image();atlasProbe.onload=()=>{atlasReady=true;setAtlasRoot();atlasToggle.hidden=false;atlasStatus.hidden=true;renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();};
 atlasProbe.onerror=()=>{atlasStatus.textContent='Atlas niet beschikbaar; schematische kaart actief.';};
 atlasProbe.src=atlasURL;
 const guideResults=areaGuide.querySelector('.guide-results');
 const districtShapes=[
  ['La Perle',110,72,'#ba91ab','M0 0H204L207 56 188 111 157 133 103 125 71 139 0 124Z'],
  ['Downtown',269,76,'#b9a5ab','M204 0H352L355 39 335 66 337 92 308 121 303 153 253 148 205 161 157 133 188 111 207 56Z'],
  ['Vice Beach',439,117,'#d4ac9d','M405 33l39-19 29 14 8 42-5 44 10 42-4 49-26-10-55 8 7-39-10-49 8-42Z'],
  ['Little Cuba',122,196,'#c9a39b','M0 124l71 15 32-14 54 8 48 28 48-13 50 5-13 27-30 19-17 31-39 5-47 29-47-18-38 12L0 242Z'],
  ['Rialto Islands',331,248,'#ac98b7','M296 192l31-13 22 10-5 18-21 11-26-7z M348 212l24-14 16 4 2 19-15 15-25-6z M289 250l27-18 27 4 9 19-22 21-35-6z M346 272l26-18 16 8-2 18-21 14-17-5Z'],
  ['Ocean Beach',436,284,'#ceb49a','M401 203l55-8 26 10 1 50-13 44-4 44-22 32-24-6-13-26 8-50-17-43Z'],
  ['Hamlet',94,318,'#9fa888','M0 242l72 16 38-12 47 18-8 47 19 31-24 48-29 31L0 418Z'],
  ['Southside',218,324,'#b395a5','M157 264l47-29 39-5-9 35 18 25 22 4 7 28-30 34-20 34-42 24-74 7 29-31 24-48-19-31Z'],
  ['Port Vice City',338,358,'#a8a3b3','M251 356l30-34 35-10 25 12 47-9 10 14-24 16-27 2 6 11 38-6 7 12-39 15-26-4-29 19-73-4Z']
 ];
 const keyShapes=[
  ['Key Lento',383,60,'#c9b784','M345 18l36-11 36 13 25 31-13 24-28 9-19 21-28-8-17-21 11-20-15-21Z'],
  ['Gambit Bay',382,139,'#b5bd8b','M337 113l25-10 23 9 17-13 24 8 7 23-18 22-28 9-25-12-25 3-16-13Z'],
  ['Shoeless Keys',215,112,'#b5ac83','M239 85l20-9 19 12 3 15-20 9-22-9Z M259 126l16-10 20 3 5 15-12 11-24-5Z M211 143l13-8 15 5-3 14-17 4Z',['The Shoeless Keys']],
  ['Riquezas Keys',128,192,'#a8bb8e','M219 172l22-11 21 8 6 17-19 8-25-3Z M181 204l23-11 21 8-4 15-25 10-21-8Z M149 233l17-9 16 6-2 13-19 9-16-6Z'],
  ['Catalan Key',348,216,'#cec091','M307 163l22-5 22 20-5 25-21 16-31-7-9-19Z'],
  ['Abismo Key',297,281,'#bdaf8a','M264 227l22-8 25 12 3 20-22 20-25 6-16-19Z'],
  ['Permit Keys',134,289,'#acba90','M207 249l24-11 18 8-2 15-23 12-21-6Z M171 272l16-13 15 8-3 15-21 8-12-7Z'],
  ['Mile Zero',105,374,'#c6b68c','M121 316l31-19 31 8 15 21-12 20-36 10-25 20-36-8-16-19 11-17Z',['Mile Zero Air Station']]
 ];
 const grassShapes=[
  ['Big Pine',115,67,'#a2b47c','M42 15L146 0l45 24 19 58-33 43-68 9-55-23-24-43Z'],
  ['Buckskin Swamp',337,75,'#789e7c','M195 22l65-17 87 19 74-12 49 34-9 68-44 36-59-7-44 35-65-27-70-23 40-46Z'],
  ['Pelican Valley',332,222,'#9ebc89','M251 162l67 26 43-33 58 6 45-34 19 68-28 63-65 26-58-17-69 18-36-52Z'],
  ['Wetman Bay',105,215,'#83ad90','M62 133l51 13 63-8 65 25-22 69 36 56-59 19-31-27-56 12-36-23-25-48 13-29-20-27Z'],
  ['Gullet Marsh',380,336,'#92ad77','M268 295l67-17 53 19 65-26 16 49-15 48-38 23-49-15-52 26-47-17-16-40Z'],
  ['Watson Bay',133,352,'#b5b88b','M43 284l37-6 30 26 52-12 30 27 57-14-11 46 13 33-46 17-45-19-34 13-48-17-17-26-32-17Z']
 ];
 // The labels are a navigation hierarchy, with schematic positions.
 const guideTree={
  city:[
   ['Vice City vasteland',[
    ['Noordelijke wijken','La Perle|Balsero|Rockridge|Stockyard|Crosstown|Bayside|Decor District|Leaf Links|Drip Drops|La Perle Trap House|Griffin Shooting Range'],
    ['Centrum en west','Downtown|Little Cuba|Salton'],
    ['Zuidelijke wijken','Southside|Peacock Bay|Peacock Estates|Tequesta|Tequesta Retreat'],
    ['Haven en Catalan Bay','Port Vice City|Catalan Key|Gloriana Key|Dalton Island'],
    ['Zuidwestelijke rand','Hamlet|Boone Speedway|Bluegrass|Police Impound – Hamlet']
   ]],
   ['Vice Beach',[
    ['Strandwijken','Ocean Beach|Washington Beach|Police Impound – Ocean Beach'],
    ['Noordelijke eilanden','Washington Island|Oldby Island|Penmarch Isle'],
    ['Rialto Islands','Catalan Island|Vespucci Island|Casanova Island'],
    ['Overige eilanden in de baai','Starfish Island|Waxman Island']
   ]],
   ['VCIA',[['Luchthaven en omgeving','Luchthaventerminal|Vliegveldterrein']]]

  ],
  keys:[
   ['Oostelijke Keys',[['Key Lento','Key Lento|Gambit Bay|Police Impound – Key Lento'],['Eilanden en zeestraten','Shoeless Keys|Corsair Key|Peregrine Bay|Leonida Straits']]],
   ['Westelijke Keys',[['Southwind en de baaien','Southwind|Permit Keys|Maroon Key|Abismo Key|Leonida Bay'],['Uiteinde van de eilandketen','Riquezas Keys|Goose Key|Mile Zero Air Station']]]
  ],
  grass:[
   ['Binnenlandse moerassen',[['Pelican Valley','Cottonmouth Lake|Wetman Bay|Gullet Marsh|Pelican River|Manatee Motel'],['Grassrivers-kern','Grassrivers Visitor Center|Paradise RV Park|Tola Bay|Marshland Animal Park']]],
   ['Zuidwestkust',[['Watson Bay','Watson Bay|Bobcat Key|Bobcat Bight']]],
   ['Noordelijke rand',[['Big Pine en North Mariana County','Big Pine|Nehrling River|North Mariana County']]]
  ],
  port:[
   ['Capri en Belpoint',[['Capri en Belpoint','Capri|Belpoint|Capri Sound|Tortoise Lake']]],
   ['Port Gellhorn',[['Port Gellhorn','Port Gellhorn|Gellhorn|Police Impound – Port Gellhorn'],['Kustplaatsen','Wild Hog Point|Borrachero Sound']]],
   ['Kust en eilanden',[['Crude Islands en The Sandbars','Crude Islands|The Sandbars'],['Draper Island','Draper Island|Draper Bay']]],
   ['Kelly County',[['North Kelly County','Frogswater|Manifest Canyon'],['South Kelly County','Buckskin Swamp|Emerald River|Emerald Springs|Tucker’s Citrus Farms']]]
  ],
  ambrosia:[
   ['Stad en omgeving',[['Ambrosia-stad','Ambrosia|Hog Stars Garage|The Thirsty Wolf Biker Clubhouse|Police Impound'],['Rodeo en racecircuit','Ambrosia Rodeo Association|Ambrosia Raceway Park']]],
   ['Industrie en landbouw',[['Raffinaderij','Allied Crystal'],['Boerderijen en landgoederen','Chateau Cellerica']]],
   ['Leonard County',[
    ['Steden','Belville|Waning Sands'],
    ['Noord en aan het meer','North Leonard County|Lake Leonida|Richard Barebone State Park|Little Hardin Island'],
    ['Zuid en aan de rivier','South Leonard County|Leith River']
   ]]
  ],
  kalaga:[
   ['Mount Kalaga National Park',[['Park en zuidwestelijke rand','Mount Kalaga Visitor Center|Zephyr Islands|South West Lummox County']]],
   ['Westelijk Lummox',[['Grayson en kust','Grayson|San Malo Bay|Featherstone Islands']]],
   ['Noordelijk Lummox',[['Bonanza en Moreau','Bonanza|Moreau|Moreau River|Okchioha Bay|MacAlister Gold Mine'],['Noordelijke eilanden','Hyde Island|Saint Attaway Islands']]],
   ['Oostelijk Lummox',[['Meren en stuwdam','Lake Tallaloko|Tallaloko Lakeside Resort|Kalaga Reservoir|Dawson Dam'],['Oostkust','East Lummox County|Partridge Bay|Frampton Islands']]],
   ['Millport',[['Stad en bassin','Millport|Millport Basin']]]
  ]
 };
 const guidePlaceAliases={
  'Cottonmouth Lake':['Cottomouth Lake'],'Mile Zero Air Station':['Mile Zero'],
  'The Sandbars':['Sandbars'],'Emerald Springs':['Emerland Springs'],
  'Mount Kalaga National Park':['Mount Kalaga'],'Luchthaventerminal':['VCIA Terminal','centrale terminal','luchthaventerminal'],
  'Vliegveldterrein':['VCIA runway','VCIA landingsbaan'],'Police Impound':['Ambrosia Police Impound']
 };
 function normalizeGuidePlace(value){
  return String(value||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 }
 function makeGuideBranches(areas,region){
  return areas.map(([name,sections],areaIndex)=>({name,region,key:String(areaIndex),children:sections.map(([name,places],sectionIndex)=>{
   const key=areaIndex+'.'+sectionIndex;
   return {name,region,key,children:places.split('|').map((name,index)=>({name,region,key:key+'.'+index,children:[]}))};
  })}));
 }
 const guideBranches=Object.fromEntries(Object.entries(guideTree).map(([region,areas])=>[region,makeGuideBranches(areas,region)]));
 function guideNodes(nodes){
  return nodes.flatMap(node=>[node,...guideNodes(node.children)]);
 }
 const guideTargets=Object.entries(guideBranches).flatMap(([region,nodes])=>guideNodes(nodes).flatMap(node=>
  [node.name,...guidePlaceAliases[node.name]||[]].map(label=>({region,node,label:normalizeGuidePlace(label)}))
 )).sort((a,b)=>b.label.length-a.label.length||b.node.key.length-a.node.key.length);
 const guideRegionNames={city:'Vice City',keys:'Leonida Keys',grass:'Grassrivers',port:'Port Gellhorn',ambrosia:'Ambrosia',kalaga:'Mount Kalaga'};
 function recordGuideTargets(item,regions){
  const paths=item.mapLayers?.length>1?[item.mapLayers]:item.extraMapRoutes||[];
  const explicit=paths.flatMap(([regionName,...layers])=>{
   const region=Object.keys(guideBranches).find(id=>guideRegionNames[id]===regionName);
   let nodes=guideBranches[region]||[],node;
   for(const name of layers){
    node=nodes.find(candidate=>candidate.name===name);
    if(!node)return [];
    nodes=node.children;
   }
   return node?[{region,node}]:[];
  });
  if(item.mapLayers?.length>1||item.guideRoutesOnly)return explicit;
  const inferred=guideFindTargets(item.sourceLocation,regions);
  return [...explicit,...inferred.filter(match=>!explicit.some(target=>target.region===match.region))];
 }
 const isAnimalStudy=item=>item.collection==='Dieren bestuderen';
 function animalGuideTargets(item,regions){
  const specific=recordGuideTargets(item,regions);
  for(const region of regions){
   if(specific.some(target=>target.region===region))continue;
   const named=guideFindTargets(item.detail,new Set([region])).filter(target=>target.region===region);
   if(named.length===1){specific.push(...named);continue;}
   specific.push(...guideBranches[region].map(node=>({region,node,regionalSearch:true})));
  }
  return specific;
 }
 function guideFindTargets(source,preferredRegions){
  const text=' '+normalizeGuidePlace(source)+' ';
  const matches=[];
  for(const target of guideTargets){
   const term=' '+target.label+' ';
   if(!text.includes(term))continue;
   if(matches.some(other=>(' '+other.label+' ').includes(term)&&
    (other.label!==target.label||other.region===target.region||preferredRegions.has(other.region))))continue;
   const better=guideTargets.some(other=>other.label===target.label&&preferredRegions.has(other.region));
   if(better&&!preferredRegions.has(target.region))continue;
   matches.push(target);
  }
  return matches;
 }
 const guideShapes={city:districtShapes,keys:keyShapes,grass:grassShapes};
 const guideRegionFrames={port:[31,121,205,191],ambrosia:[103,143,301,221],kalaga:[61,16,323,177]};
 const guideAreaAnchors={
  city:[[186,140],[416,160],[98,302],[285,54]],
  keys:[[367,118],[151,302]],
  grass:[[299,135],[152,327],[96,220],[145,69]],
  port:[[216,209],[137,320],[303,108]],
  ambrosia:[[310,118],[170,292],[365,260]],
  kalaga:[[210,214],[88,125],[207,60],[340,132],[401,248]]
 };
 // Schematic camera: keep the background zoomed while labels stay readable.
 function guideMarkerPosition(region,nodes,index,depth){
  if(!depth)return guideAreaAnchors[region.id][Number(nodes[index].key.split('.')[0])];
  const cols=nodes.length>8?3:2, row=Math.floor(index/cols),col=index%cols;
  return [(col+1)*500/(Math.min(cols,nodes.length-row*cols)+1),(row+1)*430/(Math.ceil(nodes.length/cols)+1)];
 }
 const atlasGeoPoints={"La Perle": [302.38, 317.27], "Balsero": [272.35, 349.15], "Rockridge": [290.9, 341.71], "Stockyard": [321.02, 305.56], "Crosstown": [311.1, 328.57], "Bayside": [320.14, 334.02], "Decor District": [323.36, 292.74], "Leaf Links": [348.08, 279.1], "Downtown": [310.64, 377.8], "Little Cuba": [293.06, 368.48], "Salton": [285.07, 393.88], "Southside": [273.16, 449.23], "Peacock Bay": [292.4, 442.78], "Tequesta": [302.5, 410.82], "Tequesta Retreat": [325.27, 412.86], "Port Vice City": [352.96, 391.1], "Catalan Key": [323.26, 446.25], "Gloriana Key": [352.1, 428.27], "Dalton Island": [390.45, 423.64], "Hamlet": [242.64, 493.63], "Boone Speedway": [228.59, 498.04], "Bluegrass": [248.12, 462.92], "Vice Beach": [395, 330], "Ocean Beach": [391.45, 343.47], "Washington Beach": [395.42, 296.42], "Washington Island": [382.0, 300.67], "Rialto Islands": [350.02, 325.48], "Starfish Island": [357.92, 354.85], "VCIA": [260.58, 399.39], "Key Lento": [254, 587], "Gambit Bay": [239.29, 568.17], "Shoeless Keys": [251.6, 554.04], "Corsair Key": [290.65, 541.82], "Peregrine Bay": [292.47, 525.41], "Leonida Straits": [245.03, 671.5], "Southwind": [119.57, 611.6], "Permit Keys": [138.48, 610.16], "Maroon Key": [187.28, 628.08], "Abismo Key": [160.25, 646.36], "Riquezas Keys": [60.74, 574.96], "Goose Key": [107, 607], "Mile Zero Air Station": [98.65, 611.77], "Cottonmouth Lake": [215.69, 551.37], "Wetman Bay": [185.36, 550.71], "Gullet Marsh": [209.0, 506.97], "Pelican River": [200.86, 492.59], "Grassrivers Visitor Center": [242.95, 550.18], "Tola Bay": [136.2, 447.96], "Marshland Animal Park": [212.19, 476.64], "Watson Bay": [164.86, 495.27], "Bobcat Key": [114.56, 429.43], "Bobcat Bight": [89.12, 421.73], "Capri": [102.21, 365.14], "Belpoint": [65.94, 390.97], "Capri Sound": [61.88, 339.0], "Tortoise Lake": [113.74, 359.55], "Big Pine": [153.33, 435.87], "Nehrling River": [124.33, 388.84], "Port Gellhorn": [114.79, 230.68], "Gellhorn": [136.54, 296.0], "Wild Hog Point": [78.23, 249.76], "Borrachero Sound": [61.43, 270.03], "Crude Islands": [50.39, 286.56], "The Sandbars": [21.23, 252.14], "Draper Island": [90.59, 188.82], "Kelly County": [162.24, 242.15], "Manifest Canyon": [164.85, 180.56], "Buckskin Swamp": [203.4, 318.74], "Emerald River": [183.63, 298.73], "Emerald Springs": [188.69, 288.23], "Ambrosia": [233.3, 220.07], "Ambrosia Raceway Park": [232.6, 198.59], "Allied Crystal": [235.54, 235.71], "Leonard County": [296.45, 207.88], "Belville": [286.48, 264.25], "Waning Sands": [333.67, 235.17], "Lake Leonida": [266.37, 195.33], "Richard Barebone State Park": [329.51, 150.1], "Little Hardin Island": [352.8, 133.92], "Leith River": [341.53, 217.45], "Mount Kalaga National Park": [227.6, 92.57], "Zephyr Islands": [71.1, 159.69], "Grayson": [141.92, 118.42], "San Malo Bay": [138.17, 106.69], "Moreau": [201.4, 76.26], "Moreau River": [244.68, 64.26], "Hyde Island": [240.08, 42.04], "Saint Attaway Islands": [226.58, 54.09], "Lake Tallaloko": [275.02, 105.92], "Kalaga Reservoir": [235.16, 120.94], "Dawson Dam": [235.98, 117.07], "Partridge Bay": [260.1, 38.34], "Frampton Islands": [277.18, 63.81], "Millport": [295.88, 129.79], "Millport Basin": [326.16, 116.47], "Vice City": [296.36, 368.66], "Grassrivers": [229.23, 521.91], "Gellhorn International Raceway": [106.16, 285.33], "Mount Kalaga Visitor Center": [224.0, 116.31], "Vliegveldterrein": [236.71, 396.88], "The Thirsty Wolf Biker Clubhouse": [264.7, 226.28], "Drip Drops": [299.09, 316.37], "Griffin Shooting Range": [254.98, 325.55], "Hog Stars Garage": [239.9, 220.36], "Frogswater": [181.08, 229.08], "Okchioha Bay": [180.65, 44.94], "Bonanza": [208.0, 62.7]};

 const atlasRegionPolygons={"kalaga":[[[129.6666658140983,166.00000245770505],[129.9596917,165.120925],[130.0045637,165.0061636],[130.1274243,164.9967327],[168.8734329,164.0032453],[168.9962875,164.006317],[169.0587473,164.112154],[174.2226889,173.9705879],[180.30828,171.72853],[181.48497,171.33625],[182.66916,171.02367],[183.86086,170.7908],[185.06006,170.63763],[186.26678,170.56417],[187.481,170.57041],[188.70273,170.65635],[189.93197,170.82199],[198.06803,172.17801],[199.29396,172.34004],[200.50577,172.41513],[201.70345,172.40328],[202.88701,172.3045],[204.05644,172.11878],[205.21175,171.84613],[206.35294,171.48653],[207.48,171.04],[214.52,167.96],[215.64803,167.49672],[216.79211,167.08689],[217.95225,166.73051],[219.12844,166.42758],[220.32069,166.17809],[221.52899,165.98205],[222.75335,165.83946],[223.99376,165.75031],[234.00624,165.24969],[235.22749,165.13185],[236.39438,164.90318],[237.5069,164.56368],[238.56505,164.11335],[239.56883,163.63219],[240.51824,162.8802],[241.41328,162.09737],[242.25396,161.20372],[247.74604,154.79628],[248.58428,153.88681],[249.47203,153.05653],[250.40928,152.30544],[251.39603,151.63354],[252.43229,151.04084],[253.51805,150.52733],[254.65332,150.09301],[255.83809,149.73789],[269.16191,146.26211],[270.37096,145.94484],[271.57905,145.62409],[272.78619,145.29985],[273.99238,144.97213],[275.19762,144.64092],[276.40191,144.30623],[277.60524,143.96805],[278.80762,143.63639],[290.19238,140.37361],[291.39638,140.06355],[292.60458,139.82017],[293.81697,139.64348],[295.03356,139.53347],[296.25434,139.49015],[297.47932,139.51351],[298.70849,139.60356],[299.94186,139.76029],[316.05814,142.23971],[317.21022,142.39323],[318.19553,142.47362],[319.01406,142.4809],[319.66582,142.41506],[320.1508,142.2761],[320.46902,142.06402],[320.62046,141.77882],[320.60513,141.42051],[319.98461,138.93846],[319.8864,138.49035],[319.78919,137.93576],[319.69299,137.27468],[319.59779,136.50713],[319.5036,135.63311],[319.41041,134.6526],[319.31824,133.63561],[319.22706,132.37214],[317.68776,111.20663],[316.36268,92.98683],[316.26735,91.7406],[316.16271,90.49533],[316.04874,89.25102],[315.92547,88.00767],[315.79287,86.76528],[315.65096,85.52385],[315.49973,84.28337],[315.33918,83.04386],[310.66082,47.95614],[310.44344,46.74767],[310.12171,45.60033],[309.69563,44.51412],[309.1652,43.50903],[308.53043,42.52508],[307.7913,41.62226],[306.94783,40.78056],[306.0,40.0],[282.0,22.0],[280.9844,21.29893],[279.93761,20.69572],[278.85962,20.19037],[277.75043,19.78288],[276.61005,19.47326],[275.43847,19.26149],[274.2357,19.14758],[273.00173,19.13153],[244.99827,19.86847],[243.77425,19.9571],[242.60132,20.15724],[241.47948,20.46889],[240.40873,20.89204],[239.38907,21.4267],[238.4205,22.07286],[237.50302,22.83053],[236.63664,23.6997],[223.36336,38.3003],[222.53818,39.09855],[221.74432,39.64346],[220.98178,39.93501],[220.25056,39.97322],[219.55067,39.75809],[218.88209,39.28961],[218.24483,38.56778],[217.63889,37.5926],[207.36111,18.4074],[206.7301,17.38329],[206.01764,16.51465],[205.22373,15.80148],[204.34836,15.24378],[203.40154,14.84156],[202.35326,14.59481],[201.23353,14.50354],[200.03234,14.56773],[174.96766,17.43227],[173.74515,17.61742],[172.56142,17.88902],[171.4165,18.24707],[170.31036,18.69156],[169.24303,19.2225],[168.21449,19.83988],[167.22474,20.5437],[166.27379,21.33397],[154.72621,31.66603],[153.79624,32.50123],[152.86943,33.33987],[151.94578,34.18194],[151.0253,35.02744],[150.10798,35.87637],[149.19383,36.72873],[148.28283,37.58453],[147.375,38.44375],[134.625,50.55625],[133.7385,51.43225],[132.89149,52.33835],[132.08398,53.27458],[131.31597,54.24091],[130.58746,55.23736],[129.89844,56.26393],[129.24892,57.32061],[128.63889,58.4074],[118.36111,77.5926],[117.78302,78.6997],[117.2293,79.8173],[116.69996,80.9454],[116.19499,82.084],[115.7144,83.23311],[115.25818,84.39271],[114.82633,85.56281],[114.41886,86.74342],[106.58114,110.25658],[106.22588,111.44493],[105.95068,112.63826],[105.75553,113.83657],[105.64043,115.03987],[105.60539,116.24815],[105.6504,117.46142],[105.77546,118.67967],[105.98058,119.9029],[111.01942,145.0971],[111.28937,146.27966],[111.60894,147.37588],[111.97812,148.38577],[112.39692,149.30933],[112.86534,150.14656],[113.40337,150.89745],[113.95101,151.56201],[114.56827,152.14023],[121.17241,157.64368],[124.64827,155.74023],[124.97855,155.60712],[125.2935,155.57792],[125.59314,155.65261],[125.87745,155.83121],[126.14645,156.11371],[126.40013,156.50011],[126.63849,156.99041],[126.86154,157.58462],[128.21538,161.64615],[128.42134,162.26404],[128.60846,162.82539],[128.77673,163.33019],[128.92615,163.77846],[129.05673,164.17019],[129.16846,164.50539],[129.26134,164.78404],[129.33538,165.00615]]],"port":[[[129.6666658140983,166.00000245770505],[129.33538,165.00615],[129.26134,164.78404],[129.16846,164.50539],[129.05673,164.17019],[128.92615,163.77846],[128.77673,163.33019],[128.60846,162.82539],[128.42134,162.26404],[128.21538,161.64615],[126.86154,157.58462],[126.63849,156.99041],[126.40013,156.50011],[126.14645,156.11371],[125.87745,155.83121],[125.59314,155.65261],[125.2935,155.57792],[124.97855,155.60712],[124.64827,155.74023],[121.17241,157.64368],[119.88014,158.35135],[119.69945,158.37811],[119.40867,158.32079],[119.00778,158.17939],[118.4968,157.9539],[117.87571,157.64433],[117.14453,157.25068],[116.30325,156.77294],[115.35186,156.21112],[109.02573,152.41544],[108.0041,151.85127],[106.95207,151.36649],[105.86964,150.9611],[104.75682,150.6351],[103.6336,150.38848],[102.43999,150.22126],[101.23597,150.13341],[100.00156,150.12496],[69.99844,150.87504],[68.76865,150.95636],[67.57852,151.13784],[66.42803,151.41948],[65.31719,151.80128],[64.246,152.28324],[63.21445,152.86536],[62.22256,153.63764],[61.27031,154.33008],[40.72969,172.66992],[39.81716,173.51845],[38.94441,174.39901],[38.11145,175.31159],[37.31827,176.2562],[36.56488,177.23284],[35.85126,178.2415],[35.17744,179.28218],[34.54339,180.35489],[17.45661,210.64511],[16.87519,211.74371],[16.35926,212.86206],[15.90879,214.00016],[15.52381,215.15801],[15.2043,216.33561],[14.95027,217.53296],[14.76171,218.75007],[14.63863,219.98692],[10.36137,279.01308],[10.29457,280.25793],[10.27485,281.49905],[10.3022,282.73642],[10.37664,283.97004],[10.49816,285.19992],[10.66676,286.42605],[10.88244,287.64844],[11.1452,288.86709],[20.8548,330.13291],[21.13975,331.34999],[21.422,332.56768],[21.70155,333.78597],[21.97839,335.00488],[22.25254,336.2244],[22.52398,337.44453],[22.79272,338.66527],[23.05877,339.88662],[33.94123,390.11338],[34.2656,391.27583],[34.70932,392.31988],[35.27239,393.24551],[35.95482,394.05274],[36.7566,394.74155],[37.67773,395.31196],[38.71821,395.76397],[39.87805,396.09756],[70.12195,402.90244],[71.3347,403.1239],[72.5339,403.23951],[73.71957,403.24926],[74.89171,403.15316],[76.0503,402.95121],[77.19536,402.6434],[78.32689,402.22973],[79.44487,401.71022],[92.5102,394.97959],[89.9999998,399.9999998],[100.0,410.0],[119.0,400.0],[132.0,378.0],[141.0,356.0],[154.0,342.0],[170.0,342.0],[169.900274,341.9321863],[170.0020649,341.9944474],[170.1198035,342.0138235],[195.8712471,344.9851439],[195.9986464,344.9931865],[196.113297,344.9370572],[213.8868955,335.0628359],[213.9946315,334.9954645],[214.0430626,334.8779894],[219.9615539,318.1089307],[219.9946778,317.9991711],[219.9965011,317.8845367],[219.0033154,285.1094087],[218.9952698,285.0009855],[218.959348,284.8983699],[207.375,255.9375],[210.0,252.0],[197.76,248.4],[205.24,250.6],[205.0455408,250.113852],[204.9947815,250.003041],[204.9233985,249.9042481],[185.881935,226.1024187],[185.6122323,225.7316393],[185.3776279,225.3377133],[185.1800944,224.9239533],[185.0212928,224.4938382],[184.9025584,224.0509849],[184.8248896,223.6391172],[180.0138848,185.1110787],[179.9951754,185.0015106],[179.9480576,184.9008372],[169.0587473,164.112154],[168.9962875,164.006317],[168.8734329,164.0032453],[130.1274243,164.9967327],[130.0045637,165.0061636],[129.9596917,165.120925]]],"ambrosia":[[[275.19762,144.64092],[273.99238,144.97213],[272.78619,145.29985],[271.57905,145.62409],[270.37096,145.94484],[269.16191,146.26211],[255.83809,149.73789],[254.65332,150.09301],[253.51805,150.52733],[252.43229,151.04084],[251.39603,151.63354],[250.40928,152.30544],[249.47203,153.05653],[248.58428,153.88681],[247.74604,154.79628],[242.25396,161.20372],[241.41328,162.09737],[240.51824,162.8802],[239.56883,163.63219],[238.56505,164.11335],[237.5069,164.56368],[236.39438,164.90318],[235.22749,165.13185],[234.00624,165.24969],[223.99376,165.75031],[222.75335,165.83946],[221.52899,165.98205],[220.32069,166.17809],[219.12844,166.42758],[217.95225,166.73051],[216.79211,167.08689],[215.64803,167.49672],[214.52,167.96],[207.48,171.04],[206.35294,171.48653],[205.21175,171.84613],[204.05644,172.11878],[202.88701,172.3045],[201.70345,172.40328],[200.50577,172.41513],[199.29396,172.34004],[198.06803,172.17801],[189.93197,170.82199],[188.70273,170.65635],[187.481,170.57041],[186.26678,170.56417],[185.06006,170.63763],[183.86086,170.7908],[182.66916,171.02367],[181.48497,171.33625],[180.30828,171.72853],[174.2226889,173.9705879],[179.9480576,184.9008372],[179.9951754,185.0015106],[180.0138848,185.1110787],[184.8248896,223.6391172],[184.9025584,224.0509849],[185.0212928,224.4938382],[185.1800944,224.9239533],[185.3776279,225.3377133],[185.6122323,225.7316393],[185.881935,226.1024187],[204.9233985,249.9042481],[204.9947815,250.003041],[205.0455408,250.113852],[205.24,250.6],[197.76,248.4],[210.0,252.0],[207.375,255.9375],[218.959348,284.8983699],[218.9952698,285.0009855],[219.0033154,285.1094087],[219.3034047,295.0123538],[219.44134,295.21427],[220.10593,296.25815],[220.73863,297.32638],[221.33944,298.41894],[225.66056,306.58106],[226.24512,307.68595],[226.82907,308.79117],[227.41241,309.8967],[227.99515,311.00255],[228.57728,312.10873],[229.1588,313.21522],[229.73972,314.32203],[230.32003,315.42916],[239.0,332.0],[254.71254,322.57248],[255.78502,321.93041],[256.85875,321.29045],[257.93371,320.65258],[259.00992,320.01682],[260.08736,319.38317],[261.16604,318.75162],[262.24597,318.12217],[263.32713,317.49482],[273.67287,311.50518],[274.74376,310.8643],[275.79285,310.19424],[276.82015,309.49502],[277.82566,308.76661],[278.80937,308.00904],[279.7713,307.22229],[280.71143,306.40637],[281.62976,305.56128],[293.40024,294.43872],[294.28346,293.6359],[295.20826,292.74678],[296.14462,291.92138],[297.09256,291.10968],[298.05206,290.3117],[299.02314,289.52742],[300.00578,288.75686],[301.0,288.0],[309.0,282.0],[310.00663,281.26049],[311.02654,280.54195],[312.05971,279.8444],[313.10615,279.16782],[314.16586,278.51221],[315.23883,277.87759],[316.32508,277.26394],[317.42459,276.67127],[327.57541,271.32873],[328.67174,270.73209],[329.74844,270.10654],[330.8055,269.45207],[331.84292,268.76869],[332.86071,268.0564],[333.85887,267.3152],[334.83739,266.54508],[335.79628,265.74604],[349.20372,254.25396],[350.11785,253.50756],[350.96209,252.89535],[351.73645,252.41733],[352.44093,252.07349],[353.07552,251.86384],[353.64023,251.78837],[354.13506,251.84709],[354.56,252.04],[357.01143,253.67429],[357.3833,253.91929],[357.71893,254.13429],[358.0183,254.31929],[358.28143,254.47429],[358.5083,254.59929],[358.69893,254.69429],[358.8533,254.75929],[358.97143,254.79429],[359.6,254.92],[359.69692,254.91972],[359.78769,254.87888],[359.8723,254.79747],[359.95075,254.6755],[360.02305,254.51297],[360.08919,254.30988],[360.14917,254.06622],[360.203,253.782],[360.725,250.65],[364.17801,229.93197],[364.38863,228.70001],[364.60951,227.47011],[364.84064,226.24228],[365.08203,225.01651],[365.33368,223.79281],[365.59557,222.57117],[365.86772,221.35159],[366.15013,220.13408],[376.84987,174.86592],[377.10576,173.64855],[377.29836,172.42941],[377.42766,171.20848],[377.49368,169.98578],[377.4964,168.7613],[377.43584,167.53504],[377.31198,166.307],[377.12483,165.07719],[370.87517,129.92281],[370.59751,128.74001],[370.20213,127.65302],[369.68903,126.66184],[369.0582,125.76646],[368.30964,124.9669],[367.44336,124.26314],[366.45935,123.65519],[365.35762,123.14305],[349.64238,116.85695],[348.47694,116.41098],[347.30181,116.00155],[346.11699,115.62864],[344.92248,115.29228],[343.71828,114.99245],[342.50439,114.72915],[341.28081,114.50239],[340.04754,114.31216],[317.68776,111.20663],[319.22706,132.37214],[319.31824,133.63561],[319.41041,134.6526],[319.5036,135.63311],[319.59779,136.50713],[319.69299,137.27468],[319.78919,137.93576],[319.8864,138.49035],[319.98461,138.93846],[320.60513,141.42051],[320.62046,141.77882],[320.46902,142.06402],[320.1508,142.2761],[319.66582,142.41506],[319.01406,142.4809],[318.19553,142.47362],[317.21022,142.39323],[316.05814,142.23971],[299.94186,139.76029],[298.70849,139.60356],[297.47932,139.51351],[296.25434,139.49015],[295.03356,139.53347],[293.81697,139.64348],[292.60458,139.82017],[291.39638,140.06355],[290.19238,140.37361],[278.80762,143.63639],[277.60524,143.96805],[276.40191,144.30623]]],"grass":[[[87.10286,405.79429],[86.6588,406.841],[86.37807,407.87831],[86.26067,408.90619],[86.30658,409.92466],[86.51582,410.93371],[86.88838,411.93334],[87.42427,412.92355],[88.12348,413.90434],[101.87652,431.09566],[102.64735,432.07857],[103.40809,433.07513],[104.12874,434.08535],[104.8393,435.10922],[105.52978,436.14674],[106.20017,437.19791],[106.85048,438.26274],[107.48069,439.34122],[122.51931,465.65878],[123.13566,466.74613],[123.74436,467.83757],[124.34543,468.93311],[124.93884,470.03273],[125.52462,471.13644],[126.10274,472.24425],[126.67323,473.36615],[127.23607,474.47214],[142.76393,505.52786],[143.33342,506.63959],[143.92385,507.73872],[144.53522,508.82523],[145.16753,509.89913],[145.82078,510.96043],[146.49498,512.00912],[147.19011,513.0452],[147.90619,514.06867],[167.09381,540.93133],[167.79745,541.89993],[168.45527,542.77137],[169.06727,543.63568],[169.63345,544.22283],[170.15382,544.80284],[170.62836,545.28571],[171.05709,545.67143],[171.44,545.96],[175.14286,548.42857],[194.88208,547.19487],[196.05223,547.12228],[197.06755,547.06047],[197.92805,547.00942],[198.63371,546.96914],[199.18455,546.93964],[199.58056,546.9209],[199.82173,546.91294],[199.90808,546.91575],[199.96426,546.96723],[200.02076,546.99679],[200.17239,547.06907],[200.41916,547.18408],[200.76106,547.34181],[201.1981,547.54227],[201.73027,547.78545],[202.35757,548.07136],[203.08,548.4],[207.92,550.6],[208.69491,550.94707],[209.47963,551.28826],[210.27418,551.62359],[211.07854,551.95305],[211.89271,552.27664],[212.71671,552.59436],[213.63052,552.90621],[214.39415,553.2122],[219.7278,555.11707],[220.53152,555.40412],[221.24561,555.65915],[221.87006,555.88217],[222.40488,556.07317],[222.85006,556.23217],[223.20561,556.35915],[223.47152,556.45412],[223.6478,556.51707],[224.47415,556.8122],[224.66963,556.82647],[224.99317,556.77538],[225.44475,556.65892],[226.02438,556.47711],[226.73206,556.22994],[227.56779,555.9174],[228.53157,555.53951],[229.62339,555.09625],[237.37661,551.90375],[238.49559,551.40932],[239.54084,550.87791],[240.51235,550.30952],[241.41014,549.70414],[242.23418,549.06179],[242.9845,548.38245],[243.66108,547.66612],[244.26393,546.91282],[250.08547,538.97436],[253.0,535.0],[258.09625,522.62339],[258.57518,521.46885],[259.0601,520.31692],[259.551,519.1676],[260.04789,518.0209],[260.55076,516.87681],[261.05962,515.73533],[261.57446,514.59646],[262.09529,513.4602],[269.90471,496.5398],[270.40256,495.39795],[270.84847,494.24231],[271.24244,493.07288],[271.58446,491.88965],[271.87455,490.69263],[272.11269,489.48181],[272.29889,488.2572],[272.43315,487.0188],[273.63685,473.9812],[273.64056,472.74073],[273.64511,471.5099],[273.63049,470.28872],[273.46672,469.07719],[273.24379,467.87531],[272.97169,466.68308],[272.63044,465.5005],[272.22002,464.32756],[267.77998,452.67244],[267.32167,451.51091],[266.83675,450.36254],[266.32521,449.22733],[265.78705,448.10528],[265.22227,446.99639],[264.63088,445.90066],[264.01286,444.81809],[263.36823,443.74867],[255.63177,431.25133],[254.9512,430.20976],[254.22536,429.21074],[253.46427,428.25426],[252.63791,427.34031],[251.7763,426.4689],[250.86942,425.64003],[249.91728,424.8537],[248.91988,424.10991],[233.08012,412.89009],[232.08272,412.1463],[231.13058,411.35997],[230.2237,410.5311],[229.36209,409.65969],[228.54573,408.74574],[227.77464,407.78926],[227.0488,406.79024],[226.36823,405.74867],[218.63177,393.25133],[218.00939,392.17699],[217.45811,391.07966],[216.97794,389.95934],[216.56888,388.81601],[216.23094,387.64968],[215.9641,386.46036],[215.76838,385.24803],[215.64376,384.01271],[214.35624,365.98729],[214.29899,364.7484],[214.30538,363.63535],[214.3754,362.31816],[214.50906,361.12682],[214.70635,359.95134],[214.96726,358.79171],[215.29182,357.64793],[215.68,356.52],[218.32,349.48],[218.77823,348.38588],[219.31291,347.34354],[219.92404,346.35296],[220.61163,345.41415],[221.37568,344.5271],[222.21618,343.69183],[223.13313,342.90832],[224.12654,342.17658],[239.0,332.0],[230.32003,315.42916],[229.73972,314.32203],[229.1588,313.21522],[228.57728,312.10873],[227.99515,311.00255],[227.41241,309.8967],[226.82907,308.79117],[226.24512,307.68595],[225.66056,306.58106],[221.33944,298.41894],[220.73863,297.32638],[220.10593,296.25815],[219.44134,295.21427],[219.3034047,295.0123538],[219.9965011,317.8845367],[219.9946778,317.9991711],[219.9615539,318.1089307],[214.0430626,334.8779894],[213.9946315,334.9954645],[213.8868955,335.0628359],[196.113297,344.9370572],[195.9986464,344.9931865],[195.8712471,344.9851439],[170.1198035,342.0138235],[170.0020649,341.9944474],[169.900274,341.9321863],[170.0,342.0],[154.0,342.0],[141.0,356.0],[132.0,378.0],[119.0,400.0],[100.0,410.0],[89.9999998,399.9999998],[92.5102,394.97959]]],"city":[[[313.10615,279.16782],[312.05971,279.8444],[311.02654,280.54195],[310.00663,281.26049],[309.0,282.0],[301.0,288.0],[300.00578,288.75686],[299.02314,289.52742],[298.05206,290.3117],[297.09256,291.10968],[296.14462,291.92138],[295.20826,292.74678],[294.28346,293.6359],[293.40024,294.43872],[281.62976,305.56128],[280.71143,306.40637],[279.7713,307.22229],[278.80937,308.00904],[277.82566,308.76661],[276.82015,309.49502],[275.79285,310.19424],[274.74376,310.8643],[273.67287,311.50518],[263.32713,317.49482],[262.24597,318.12217],[261.16604,318.75162],[260.08736,319.38317],[259.00992,320.01682],[257.93371,320.65258],[256.85875,321.29045],[255.78502,321.93041],[254.71254,322.57248],[239.0,332.0],[224.12654,342.17658],[223.13313,342.90832],[222.21618,343.69183],[221.37568,344.5271],[220.61163,345.41415],[219.92404,346.35296],[219.31291,347.34354],[218.77823,348.38588],[218.32,349.48],[215.68,356.52],[215.29182,357.64793],[214.96726,358.79171],[214.70635,359.95134],[214.50906,361.12682],[214.3754,362.31816],[214.30538,363.63535],[214.29899,364.7484],[214.35624,365.98729],[215.64376,384.01271],[215.76838,385.24803],[215.9641,386.46036],[216.23094,387.64968],[216.56888,388.81601],[216.97794,389.95934],[217.45811,391.07966],[218.00939,392.17699],[218.63177,393.25133],[226.36823,405.74867],[227.0488,406.79024],[227.77464,407.78926],[228.54573,408.74574],[229.36209,409.65969],[230.2237,410.5311],[231.13058,411.35997],[232.08272,412.1463],[233.08012,412.89009],[248.91988,424.10991],[249.91728,424.8537],[250.86942,425.64003],[251.7763,426.4689],[252.63791,427.34031],[253.46427,428.25426],[254.22536,429.21074],[254.9512,430.20976],[255.63177,431.25133],[263.36823,443.74867],[264.01286,444.81809],[264.63088,445.90066],[265.22227,446.99639],[265.78705,448.10528],[266.32521,449.22733],[266.83675,450.36254],[267.32167,451.51091],[267.77998,452.67244],[272.22002,464.32756],[272.63044,465.5005],[272.97169,466.68308],[273.24379,467.87531],[273.46672,469.07719],[273.63049,470.28872],[273.64511,471.5099],[273.64056,472.74073],[273.63685,473.9812],[272.43315,487.0188],[272.29889,488.2572],[272.11269,489.48181],[271.87455,490.69263],[271.58446,491.88965],[271.24244,493.07288],[270.84847,494.24231],[270.40256,495.39795],[269.90471,496.5398],[262.09529,513.4602],[261.57446,514.59646],[261.05962,515.73533],[260.55076,516.87681],[260.04789,518.0209],[259.551,519.1676],[259.0601,520.31692],[258.57518,521.46885],[258.09625,522.62339],[253.0,535.0],[269.30621,524.47986],[270.26677,523.89634],[271.0477,523.50108],[271.64901,523.29409],[272.0707,523.27537],[272.31276,523.46491],[272.37519,523.80272],[272.25801,524.3488],[271.9612,525.08315],[267.9845,533.63465],[265.83566,538.2093],[265.70679,538.66919],[265.73803,539.15351],[265.92935,539.66226],[266.28078,540.19545],[266.79231,540.75306],[267.46393,541.3351],[268.29565,541.94157],[269.28746,542.57248],[280.71254,549.42752],[281.74028,549.99386],[282.67978,550.40662],[283.63103,550.66581],[284.29404,550.77143],[284.96881,550.72347],[285.55533,550.52195],[286.0536,550.16685],[286.46364,549.65818],[290.22727,543.63636],[302.35,524.23999],[303.02194,523.18693],[303.71275,522.14773],[304.42243,521.12239],[305.15099,520.11093],[305.89842,519.11333],[306.66473,518.12959],[307.4499,517.15972],[308.25396,516.20372],[331.74604,488.79628],[332.56773,487.85536],[333.4058,486.93074],[334.26027,486.02243],[335.13112,485.13041],[336.01837,484.25469],[336.922,483.40528],[337.84203,482.55216],[338.77845,481.72535],[361.22155,462.27465],[362.17955,461.47784],[363.1643,460.72474],[364.1758,460.01535],[365.21407,459.34967],[366.2791,458.7277],[367.37089,458.14944],[368.48943,457.61488],[369.63473,457.12404],[402.36527,443.87596],[403.47743,443.36258],[404.49655,442.7604],[405.42263,442.06943],[406.25567,441.28967],[406.99567,440.42111],[407.64263,439.46377],[408.19655,438.41763],[408.65743,437.2827],[418.34257,409.7173],[418.73966,408.53404],[419.10221,407.34289],[419.43021,406.14387],[419.72368,404.93697],[419.98261,403.72219],[420.207,402.49953],[420.39685,401.269],[420.55216,400.03058],[424.44784,364.96942],[424.57238,363.72674],[424.66992,362.48341],[424.74045,361.23942],[424.78399,359.99479],[424.80052,358.7495],[424.79005,357.50357],[424.75258,356.25698],[424.68811,355.00974],[420.31189,284.99026],[420.17649,283.77353],[419.92625,282.61845],[419.56116,281.52503],[419.08121,280.49326],[418.48643,279.52316],[417.77679,278.61471],[416.9523,277.76792],[416.01297,276.98279],[386.98703,255.01721],[385.97459,254.30533],[384.93078,253.67828],[383.8556,253.13606],[382.74905,252.67868],[381.61113,252.30614],[380.44184,252.01843],[379.24118,251.81556],[378.00916,251.69752],[360.725,250.65],[360.203,253.782],[360.14917,254.06622],[360.08919,254.30988],[360.02305,254.51297],[359.95075,254.6755],[359.8723,254.79747],[359.78769,254.87888],[359.69692,254.91972],[359.6,254.92],[358.97143,254.79429],[358.8533,254.75929],[358.69893,254.69429],[358.5083,254.59929],[358.28143,254.47429],[358.0183,254.31929],[357.71893,254.13429],[357.3833,253.91929],[357.01143,253.67429],[354.56,252.04],[354.13506,251.84709],[353.64023,251.78837],[353.07552,251.86384],[352.44093,252.07349],[351.73645,252.41733],[350.96209,252.89535],[350.11785,253.50756],[349.20372,254.25396],[335.79628,265.74604],[334.83739,266.54508],[333.85887,267.3152],[332.86071,268.0564],[331.84292,268.76869],[330.8055,269.45207],[329.74844,270.10654],[328.67174,270.73209],[327.57541,271.32873],[317.42459,276.67127],[316.32508,277.26394],[315.23883,277.87759],[314.16586,278.51221]]],"keys":[[[41.78479,630.09011],[42.57009,630.82976],[43.50818,631.47662],[44.56906,632.03069],[80.43094,647.96931],[81.57967,648.45174],[82.74133,648.88369],[83.91591,649.26515],[85.10342,649.59613],[86.30385,649.87663],[87.51722,650.10665],[88.74351,650.28618],[89.98273,650.41523],[140.01727,654.58477],[141.26299,654.6761],[142.50879,654.74247],[143.75468,654.78387],[145.00064,654.80032],[146.24668,654.79181],[147.4928,654.75834],[148.73899,654.69991],[149.98527,654.61652],[205.01473,650.38348],[206.24247,650.24276],[207.43305,650.01234],[208.58648,649.69221],[209.70275,649.28238],[210.78187,648.78285],[211.82383,648.19362],[212.82863,647.51468],[213.79628,646.74604],[241.20372,623.25396],[242.14407,622.43178],[243.06698,621.59224],[243.97245,620.73534],[244.86049,619.86107],[245.73109,618.96942],[246.58424,618.06042],[247.41996,617.13404],[248.23824,616.1903],[275.76176,583.8097],[276.55749,582.84787],[277.32555,581.86722],[278.06594,580.86776],[278.77867,579.84948],[279.46374,578.81239],[280.12114,577.75649],[280.75087,576.68177],[281.35294,575.58824],[292.64706,554.41176],[293.17765,553.36992],[293.63295,552.37025],[293.89296,551.47278],[294.07767,550.65749],[294.1471,549.92438],[294.10124,549.27346],[293.94008,548.70473],[293.66364,548.21818],[290.22727,543.63636],[286.46364,549.65818],[286.0536,550.16685],[285.55533,550.52195],[284.96881,550.72347],[284.29404,550.77143],[283.63103,550.66581],[282.67978,550.40662],[281.74028,549.99386],[280.71254,549.42752],[269.28746,542.57248],[268.29565,541.94157],[267.46393,541.3351],[266.79231,540.75306],[266.28078,540.19545],[265.92935,539.66226],[265.73803,539.15351],[265.70679,538.66919],[265.83566,538.2093],[267.9845,533.63465],[250.08547,538.97436],[244.26393,546.91282],[243.66108,547.66612],[242.9845,548.38245],[242.23418,549.06179],[241.41014,549.70414],[240.51235,550.30952],[239.54084,550.87791],[238.49559,551.40932],[237.37661,551.90375],[229.62339,555.09625],[228.53157,555.53951],[227.56779,555.9174],[226.73206,556.22994],[226.02438,556.47711],[225.44475,556.65892],[224.99317,556.77538],[224.66963,556.82647],[224.47415,556.8122],[223.6478,556.51707],[223.47152,556.45412],[223.20561,556.35915],[222.85006,556.23217],[222.40488,556.07317],[221.87006,555.88217],[221.24561,555.65915],[220.53152,555.40412],[219.7278,555.11707],[214.39415,553.2122],[213.63052,552.90621],[212.71671,552.59436],[211.89271,552.27664],[211.07854,551.95305],[210.27418,551.62359],[209.47963,551.28826],[208.69491,550.94707],[207.92,550.6],[203.08,548.4],[202.35757,548.07136],[201.73027,547.78545],[201.1981,547.54227],[200.76106,547.34181],[200.41916,547.18408],[200.17239,547.06907],[200.02076,546.99679],[199.96426,546.96723],[199.90808,546.91575],[199.82173,546.91294],[199.58056,546.9209],[199.18455,546.93964],[198.63371,546.96914],[197.92805,547.00942],[197.06755,547.06047],[196.05223,547.12228],[194.88208,547.19487],[175.14286,548.42857],[154.99026,549.68811],[153.74272,549.75601],[152.49522,549.80377],[151.24775,549.8314],[150.00033,549.83888],[148.75296,549.82622],[147.50562,549.79342],[146.25833,549.74048],[145.01107,549.6674],[79.98893,545.3326],[78.74402,545.27425],[77.50377,545.26551],[76.26818,545.30638],[75.03724,545.39685],[73.81095,545.53693],[72.58932,545.72662],[71.37234,545.96591],[70.16002,546.25481],[52.83998,550.74519],[51.68952,551.11573],[50.65811,551.59997],[49.74577,552.19788],[48.95248,552.90948],[48.27826,553.73477],[47.72309,554.67375],[47.28699,555.7264],[46.96995,556.89275],[41.03005,585.10725],[40.78863,586.33211],[40.5794,587.56033],[40.40236,588.79189],[40.25751,590.02681],[40.14485,591.26508],[40.06438,592.5067],[40.01609,593.75168],[40.0,595.0],[40.0,625.0],[40.07139,626.2036],[40.28557,627.31442],[40.64252,628.33244],[41.14226,629.25767]]]};
 const atlasRegionEdges={"kalaga":[[[129.6666658140983,166.00000245770505],[129.9596917,165.120925],[130.0045637,165.0061636],[130.1274243,164.9967327],[168.8734329,164.0032453],[168.9962875,164.006317],[169.0587473,164.112154],[174.2226889,173.9705879],[180.30828,171.72853],[181.48497,171.33625],[182.66916,171.02367],[183.86086,170.7908],[185.06006,170.63763],[186.26678,170.56417],[187.481,170.57041],[188.70273,170.65635],[189.93197,170.82199],[198.06803,172.17801],[199.29396,172.34004],[200.50577,172.41513],[201.70345,172.40328],[202.88701,172.3045],[204.05644,172.11878],[205.21175,171.84613],[206.35294,171.48653],[207.48,171.04],[214.52,167.96],[215.64803,167.49672],[216.79211,167.08689],[217.95225,166.73051],[219.12844,166.42758],[220.32069,166.17809],[221.52899,165.98205],[222.75335,165.83946],[223.99376,165.75031],[234.00624,165.24969],[235.22749,165.13185],[236.39438,164.90318],[237.5069,164.56368],[238.56505,164.11335],[239.56883,163.63219],[240.51824,162.8802],[241.41328,162.09737],[242.25396,161.20372],[247.74604,154.79628],[248.58428,153.88681],[249.47203,153.05653],[250.40928,152.30544],[251.39603,151.63354],[252.43229,151.04084],[253.51805,150.52733],[254.65332,150.09301],[255.83809,149.73789],[269.16191,146.26211],[270.37096,145.94484],[271.57905,145.62409],[272.78619,145.29985],[273.99238,144.97213],[275.19762,144.64092],[276.40191,144.30623],[277.60524,143.96805],[278.80762,143.63639],[290.19238,140.37361],[291.39638,140.06355],[292.60458,139.82017],[293.81697,139.64348],[295.03356,139.53347],[296.25434,139.49015],[297.47932,139.51351],[298.70849,139.60356],[299.94186,139.76029],[316.05814,142.23971],[317.21022,142.39323],[318.19553,142.47362],[319.01406,142.4809],[319.66582,142.41506],[320.1508,142.2761],[320.46902,142.06402],[320.62046,141.77882],[320.60513,141.42051],[319.98461,138.93846],[319.8864,138.49035],[319.78919,137.93576],[319.69299,137.27468],[319.59779,136.50713],[319.5036,135.63311],[319.41041,134.6526],[319.31824,133.63561],[319.22706,132.37214],[317.68776,111.20663],[316.36268,92.98683],[316.26735,91.7406],[316.16271,90.49533],[316.04874,89.25102],[315.92547,88.00767],[315.79287,86.76528],[315.65096,85.52385],[315.49973,84.28337],[315.33918,83.04386],[310.66082,47.95614],[310.44344,46.74767],[310.12171,45.60033],[309.69563,44.51412],[309.1652,43.50903],[308.53043,42.52508],[307.7913,41.62226],[306.94783,40.78056],[306.0,40.0],[282.0,22.0],[280.9844,21.29893],[279.93761,20.69572],[278.85962,20.19037],[277.75043,19.78288],[276.61005,19.47326],[275.43847,19.26149],[274.2357,19.14758],[273.00173,19.13153],[244.99827,19.86847],[243.77425,19.9571],[242.60132,20.15724],[241.47948,20.46889],[240.40873,20.89204],[239.38907,21.4267],[238.4205,22.07286],[237.50302,22.83053],[236.63664,23.6997],[223.36336,38.3003],[222.53818,39.09855],[221.74432,39.64346],[220.98178,39.93501],[220.25056,39.97322],[219.55067,39.75809],[218.88209,39.28961],[218.24483,38.56778],[217.63889,37.5926],[207.36111,18.4074],[206.7301,17.38329],[206.01764,16.51465],[205.22373,15.80148],[204.34836,15.24378],[203.40154,14.84156],[202.35326,14.59481],[201.23353,14.50354],[200.03234,14.56773],[174.96766,17.43227],[173.74515,17.61742],[172.56142,17.88902],[171.4165,18.24707],[170.31036,18.69156],[169.24303,19.2225],[168.21449,19.83988],[167.22474,20.5437],[166.27379,21.33397],[154.72621,31.66603],[153.79624,32.50123],[152.86943,33.33987],[151.94578,34.18194],[151.0253,35.02744],[150.10798,35.87637],[149.19383,36.72873],[148.28283,37.58453],[147.375,38.44375],[134.625,50.55625],[133.7385,51.43225],[132.89149,52.33835],[132.08398,53.27458],[131.31597,54.24091],[130.58746,55.23736],[129.89844,56.26393],[129.24892,57.32061],[128.63889,58.4074],[118.36111,77.5926],[117.78302,78.6997],[117.2293,79.8173],[116.69996,80.9454],[116.19499,82.084],[115.7144,83.23311],[115.25818,84.39271],[114.82633,85.56281],[114.41886,86.74342],[106.58114,110.25658],[106.22588,111.44493],[105.95068,112.63826],[105.75553,113.83657],[105.64043,115.03987],[105.60539,116.24815],[105.6504,117.46142],[105.77546,118.67967],[105.98058,119.9029],[111.01942,145.0971],[111.28937,146.27966],[111.60894,147.37588],[111.97812,148.38577],[112.39692,149.30933],[112.86534,150.14656],[113.40337,150.89745],[113.95101,151.56201],[114.56827,152.14023],[121.17241,157.64368],[124.64827,155.74023],[124.97855,155.60712],[125.2935,155.57792],[125.59314,155.65261],[125.87745,155.83121],[126.14645,156.11371],[126.40013,156.50011],[126.63849,156.99041],[126.86154,157.58462],[128.21538,161.64615],[128.42134,162.26404],[128.60846,162.82539],[128.77673,163.33019],[128.92615,163.77846],[129.05673,164.17019],[129.16846,164.50539],[129.26134,164.78404],[129.33538,165.00615],[129.6666658140983,166.00000245770505]]],"port":[[[121.17239114765559,157.64369032387856],[119.88014,158.35135],[119.69945,158.37811],[119.40867,158.32079],[119.00778,158.17939],[118.4968,157.9539],[117.87571,157.64433],[117.14453,157.25068],[116.30325,156.77294],[115.35186,156.21112],[109.02573,152.41544],[108.0041,151.85127],[106.95207,151.36649],[105.86964,150.9611],[104.75682,150.6351],[103.6336,150.38848],[102.43999,150.22126],[101.23597,150.13341],[100.00156,150.12496],[69.99844,150.87504],[68.76865,150.95636],[67.57852,151.13784],[66.42803,151.41948],[65.31719,151.80128],[64.246,152.28324],[63.21445,152.86536],[62.22256,153.63764],[61.27031,154.33008],[40.72969,172.66992],[39.81716,173.51845],[38.94441,174.39901],[38.11145,175.31159],[37.31827,176.2562],[36.56488,177.23284],[35.85126,178.2415],[35.17744,179.28218],[34.54339,180.35489],[17.45661,210.64511],[16.87519,211.74371],[16.35926,212.86206],[15.90879,214.00016],[15.52381,215.15801],[15.2043,216.33561],[14.95027,217.53296],[14.76171,218.75007],[14.63863,219.98692],[10.36137,279.01308],[10.29457,280.25793],[10.27485,281.49905],[10.3022,282.73642],[10.37664,283.97004],[10.49816,285.19992],[10.66676,286.42605],[10.88244,287.64844],[11.1452,288.86709],[20.8548,330.13291],[21.13975,331.34999],[21.422,332.56768],[21.70155,333.78597],[21.97839,335.00488],[22.25254,336.2244],[22.52398,337.44453],[22.79272,338.66527],[23.05877,339.88662],[33.94123,390.11338],[34.2656,391.27583],[34.70932,392.31988],[35.27239,393.24551],[35.95482,394.05274],[36.7566,394.74155],[37.67773,395.31196],[38.71821,395.76397],[39.87805,396.09756],[70.12195,402.90244],[71.3347,403.1239],[72.5339,403.23951],[73.71957,403.24926],[74.89171,403.15316],[76.0503,402.95121],[77.19536,402.6434],[78.32689,402.22973],[79.44487,401.71022],[92.5102,394.97959],[89.9999998,399.9999998],[100.0,410.0],[119.0,400.0],[132.0,378.0],[141.0,356.0],[154.0,342.0],[170.0,342.0],[169.900274,341.9321863],[170.0020649,341.9944474],[170.1198035,342.0138235],[195.8712471,344.9851439],[195.9986464,344.9931865],[196.113297,344.9370572],[213.8868955,335.0628359],[213.9946315,334.9954645],[214.0430626,334.8779894],[219.9615539,318.1089307],[219.9946778,317.9991711],[219.9965011,317.8845367],[219.0033154,285.1094087],[218.9952698,285.0009855],[218.959348,284.8983699],[207.375,255.9375],[210.0,252.0],[197.76,248.4],[205.24,250.6],[205.0455408,250.113852],[204.9947815,250.003041],[204.9233985,249.9042481],[185.881935,226.1024187],[185.6122323,225.7316393],[185.3776279,225.3377133],[185.1800944,224.9239533],[185.0212928,224.4938382],[184.9025584,224.0509849],[184.8248896,223.6391172],[180.0138848,185.1110787],[179.9951754,185.0015106],[179.9480576,184.9008372],[174.22269825141152,173.9706057689089]]],"ambrosia":[[[219.3034255818488,295.0123843678355],[219.44134,295.21427],[220.10593,296.25815],[220.73863,297.32638],[221.33944,298.41894],[225.66056,306.58106],[226.24512,307.68595],[226.82907,308.79117],[227.41241,309.8967],[227.99515,311.00255],[228.57728,312.10873],[229.1588,313.21522],[229.73972,314.32203],[230.32003,315.42916],[239.0,332.0],[254.71254,322.57248],[255.78502,321.93041],[256.85875,321.29045],[257.93371,320.65258],[259.00992,320.01682],[260.08736,319.38317],[261.16604,318.75162],[262.24597,318.12217],[263.32713,317.49482],[273.67287,311.50518],[274.74376,310.8643],[275.79285,310.19424],[276.82015,309.49502],[277.82566,308.76661],[278.80937,308.00904],[279.7713,307.22229],[280.71143,306.40637],[281.62976,305.56128],[293.40024,294.43872],[294.28346,293.6359],[295.20826,292.74678],[296.14462,291.92138],[297.09256,291.10968],[298.05206,290.3117],[299.02314,289.52742],[300.00578,288.75686],[301.0,288.0],[309.0,282.0],[310.00663,281.26049],[311.02654,280.54195],[312.05971,279.8444],[313.10615,279.16782],[314.16586,278.51221],[315.23883,277.87759],[316.32508,277.26394],[317.42459,276.67127],[327.57541,271.32873],[328.67174,270.73209],[329.74844,270.10654],[330.8055,269.45207],[331.84292,268.76869],[332.86071,268.0564],[333.85887,267.3152],[334.83739,266.54508],[335.79628,265.74604],[349.20372,254.25396],[350.11785,253.50756],[350.96209,252.89535],[351.73645,252.41733],[352.44093,252.07349],[353.07552,251.86384],[353.64023,251.78837],[354.13506,251.84709],[354.56,252.04],[357.01143,253.67429],[357.3833,253.91929],[357.71893,254.13429],[358.0183,254.31929],[358.28143,254.47429],[358.5083,254.59929],[358.69893,254.69429],[358.8533,254.75929],[358.97143,254.79429],[359.6,254.92],[359.69692,254.91972],[359.78769,254.87888],[359.8723,254.79747],[359.95075,254.6755],[360.02305,254.51297],[360.08919,254.30988],[360.14917,254.06622],[360.203,253.782],[360.725,250.65],[364.17801,229.93197],[364.38863,228.70001],[364.60951,227.47011],[364.84064,226.24228],[365.08203,225.01651],[365.33368,223.79281],[365.59557,222.57117],[365.86772,221.35159],[366.15013,220.13408],[376.84987,174.86592],[377.10576,173.64855],[377.29836,172.42941],[377.42766,171.20848],[377.49368,169.98578],[377.4964,168.7613],[377.43584,167.53504],[377.31198,166.307],[377.12483,165.07719],[370.87517,129.92281],[370.59751,128.74001],[370.20213,127.65302],[369.68903,126.66184],[369.0582,125.76646],[368.30964,124.9669],[367.44336,124.26314],[366.45935,123.65519],[365.35762,123.14305],[349.64238,116.85695],[348.47694,116.41098],[347.30181,116.00155],[346.11699,115.62864],[344.92248,115.29228],[343.71828,114.99245],[342.50439,114.72915],[341.28081,114.50239],[340.04754,114.31216],[317.68778025744183,111.20663281353812]]],"grass":[[[87.10286,405.79429],[86.6588,406.841],[86.37807,407.87831],[86.26067,408.90619],[86.30658,409.92466],[86.51582,410.93371],[86.88838,411.93334],[87.42427,412.92355],[88.12348,413.90434],[101.87652,431.09566],[102.64735,432.07857],[103.40809,433.07513],[104.12874,434.08535],[104.8393,435.10922],[105.52978,436.14674],[106.20017,437.19791],[106.85048,438.26274],[107.48069,439.34122],[122.51931,465.65878],[123.13566,466.74613],[123.74436,467.83757],[124.34543,468.93311],[124.93884,470.03273],[125.52462,471.13644],[126.10274,472.24425],[126.67323,473.36615],[127.23607,474.47214],[142.76393,505.52786],[143.33342,506.63959],[143.92385,507.73872],[144.53522,508.82523],[145.16753,509.89913],[145.82078,510.96043],[146.49498,512.00912],[147.19011,513.0452],[147.90619,514.06867],[167.09381,540.93133],[167.79745,541.89993],[168.45527,542.77137],[169.06727,543.63568],[169.63345,544.22283],[170.15382,544.80284],[170.62836,545.28571],[171.05709,545.67143],[171.44,545.96],[175.14286,548.42857],[194.88208,547.19487],[196.05223,547.12228],[197.06755,547.06047],[197.92805,547.00942],[198.63371,546.96914],[199.18455,546.93964],[199.58056,546.9209],[199.82173,546.91294],[199.90808,546.91575],[199.96426,546.96723],[200.02076,546.99679],[200.17239,547.06907],[200.41916,547.18408],[200.76106,547.34181],[201.1981,547.54227],[201.73027,547.78545],[202.35757,548.07136],[203.08,548.4],[207.92,550.6],[208.69491,550.94707],[209.47963,551.28826],[210.27418,551.62359],[211.07854,551.95305],[211.89271,552.27664],[212.71671,552.59436],[213.63052,552.90621],[214.39415,553.2122],[219.7278,555.11707],[220.53152,555.40412],[221.24561,555.65915],[221.87006,555.88217],[222.40488,556.07317],[222.85006,556.23217],[223.20561,556.35915],[223.47152,556.45412],[223.6478,556.51707],[224.47415,556.8122],[224.66963,556.82647],[224.99317,556.77538],[225.44475,556.65892],[226.02438,556.47711],[226.73206,556.22994],[227.56779,555.9174],[228.53157,555.53951],[229.62339,555.09625],[237.37661,551.90375],[238.49559,551.40932],[239.54084,550.87791],[240.51235,550.30952],[241.41014,549.70414],[242.23418,549.06179],[242.9845,548.38245],[243.66108,547.66612],[244.26393,546.91282],[250.08547,538.97436],[253.0,535.0],[258.09625,522.62339],[258.57518,521.46885],[259.0601,520.31692],[259.551,519.1676],[260.04789,518.0209],[260.55076,516.87681],[261.05962,515.73533],[261.57446,514.59646],[262.09529,513.4602],[269.90471,496.5398],[270.40256,495.39795],[270.84847,494.24231],[271.24244,493.07288],[271.58446,491.88965],[271.87455,490.69263],[272.11269,489.48181],[272.29889,488.2572],[272.43315,487.0188],[273.63685,473.9812],[273.64056,472.74073],[273.64511,471.5099],[273.63049,470.28872],[273.46672,469.07719],[273.24379,467.87531],[272.97169,466.68308],[272.63044,465.5005],[272.22002,464.32756],[267.77998,452.67244],[267.32167,451.51091],[266.83675,450.36254],[266.32521,449.22733],[265.78705,448.10528],[265.22227,446.99639],[264.63088,445.90066],[264.01286,444.81809],[263.36823,443.74867],[255.63177,431.25133],[254.9512,430.20976],[254.22536,429.21074],[253.46427,428.25426],[252.63791,427.34031],[251.7763,426.4689],[250.86942,425.64003],[249.91728,424.8537],[248.91988,424.10991],[233.08012,412.89009],[232.08272,412.1463],[231.13058,411.35997],[230.2237,410.5311],[229.36209,409.65969],[228.54573,408.74574],[227.77464,407.78926],[227.0488,406.79024],[226.36823,405.74867],[218.63177,393.25133],[218.00939,392.17699],[217.45811,391.07966],[216.97794,389.95934],[216.56888,388.81601],[216.23094,387.64968],[215.9641,386.46036],[215.76838,385.24803],[215.64376,384.01271],[214.35624,365.98729],[214.29899,364.7484],[214.30538,363.63535],[214.3754,362.31816],[214.50906,361.12682],[214.70635,359.95134],[214.96726,358.79171],[215.29182,357.64793],[215.68,356.52],[218.32,349.48],[218.77823,348.38588],[219.31291,347.34354],[219.92404,346.35296],[220.61163,345.41415],[221.37568,344.5271],[222.21618,343.69183],[223.13313,342.90832],[224.12654,342.17658],[238.9999835071323,332.00001128459604]],[[89.99999033348428,400.0000186174843],[87.10286,405.79429]]],"city":[[[253.00002945424657,534.9999809972521],[269.30621,524.47986],[270.26677,523.89634],[271.0477,523.50108],[271.64901,523.29409],[272.0707,523.27537],[272.31276,523.46491],[272.37519,523.80272],[272.25801,524.3488],[271.9612,525.08315],[267.9845,533.63465],[265.83566,538.2093],[265.70679,538.66919],[265.73803,539.15351],[265.92935,539.66226],[266.28078,540.19545],[266.79231,540.75306],[267.46393,541.3351],[268.29565,541.94157],[269.28746,542.57248],[280.71254,549.42752],[281.74028,549.99386],[282.67978,550.40662],[283.63103,550.66581],[284.29404,550.77143],[284.96881,550.72347],[285.55533,550.52195],[286.0536,550.16685],[286.46364,549.65818],[290.22727,543.63636],[302.35,524.23999],[303.02194,523.18693],[303.71275,522.14773],[304.42243,521.12239],[305.15099,520.11093],[305.89842,519.11333],[306.66473,518.12959],[307.4499,517.15972],[308.25396,516.20372],[331.74604,488.79628],[332.56773,487.85536],[333.4058,486.93074],[334.26027,486.02243],[335.13112,485.13041],[336.01837,484.25469],[336.922,483.40528],[337.84203,482.55216],[338.77845,481.72535],[361.22155,462.27465],[362.17955,461.47784],[363.1643,460.72474],[364.1758,460.01535],[365.21407,459.34967],[366.2791,458.7277],[367.37089,458.14944],[368.48943,457.61488],[369.63473,457.12404],[402.36527,443.87596],[403.47743,443.36258],[404.49655,442.7604],[405.42263,442.06943],[406.25567,441.28967],[406.99567,440.42111],[407.64263,439.46377],[408.19655,438.41763],[408.65743,437.2827],[418.34257,409.7173],[418.73966,408.53404],[419.10221,407.34289],[419.43021,406.14387],[419.72368,404.93697],[419.98261,403.72219],[420.207,402.49953],[420.39685,401.269],[420.55216,400.03058],[424.44784,364.96942],[424.57238,363.72674],[424.66992,362.48341],[424.74045,361.23942],[424.78399,359.99479],[424.80052,358.7495],[424.79005,357.50357],[424.75258,356.25698],[424.68811,355.00974],[420.31189,284.99026],[420.17649,283.77353],[419.92625,282.61845],[419.56116,281.52503],[419.08121,280.49326],[418.48643,279.52316],[417.77679,278.61471],[416.9523,277.76792],[416.01297,276.98279],[386.98703,255.01721],[385.97459,254.30533],[384.93078,253.67828],[383.8556,253.13606],[382.74905,252.67868],[381.61113,252.30614],[380.44184,252.01843],[379.24118,251.81556],[378.00916,251.69752],[360.7250200732414,250.65000121655447]]],"keys":[[[41.78479,630.09011],[42.57009,630.82976],[43.50818,631.47662],[44.56906,632.03069],[80.43094,647.96931],[81.57967,648.45174],[82.74133,648.88369],[83.91591,649.26515],[85.10342,649.59613],[86.30385,649.87663],[87.51722,650.10665],[88.74351,650.28618],[89.98273,650.41523],[140.01727,654.58477],[141.26299,654.6761],[142.50879,654.74247],[143.75468,654.78387],[145.00064,654.80032],[146.24668,654.79181],[147.4928,654.75834],[148.73899,654.69991],[149.98527,654.61652],[205.01473,650.38348],[206.24247,650.24276],[207.43305,650.01234],[208.58648,649.69221],[209.70275,649.28238],[210.78187,648.78285],[211.82383,648.19362],[212.82863,647.51468],[213.79628,646.74604],[241.20372,623.25396],[242.14407,622.43178],[243.06698,621.59224],[243.97245,620.73534],[244.86049,619.86107],[245.73109,618.96942],[246.58424,618.06042],[247.41996,617.13404],[248.23824,616.1903],[275.76176,583.8097],[276.55749,582.84787],[277.32555,581.86722],[278.06594,580.86776],[278.77867,579.84948],[279.46374,578.81239],[280.12114,577.75649],[280.75087,576.68177],[281.35294,575.58824],[292.64706,554.41176],[293.17765,553.36992],[293.63295,552.37025],[293.89296,551.47278],[294.07767,550.65749],[294.1471,549.92438],[294.10124,549.27346],[293.94008,548.70473],[293.66364,548.21818],[290.2272828645584,543.6363771527195]],[[267.98447433595464,533.6346576992151],[250.08550179632186,538.9743504611017]],[[175.14282703495005,548.4285720603198],[154.99026,549.68811],[153.74272,549.75601],[152.49522,549.80377],[151.24775,549.8314],[150.00033,549.83888],[148.75296,549.82622],[147.50562,549.79342],[146.25833,549.74048],[145.01107,549.6674],[79.98893,545.3326],[78.74402,545.27425],[77.50377,545.26551],[76.26818,545.30638],[75.03724,545.39685],[73.81095,545.53693],[72.58932,545.72662],[71.37234,545.96591],[70.16002,546.25481],[52.83998,550.74519],[51.68952,551.11573],[50.65811,551.59997],[49.74577,552.19788],[48.95248,552.90948],[48.27826,553.73477],[47.72309,554.67375],[47.28699,555.7264],[46.96995,556.89275],[41.03005,585.10725],[40.78863,586.33211],[40.5794,587.56033],[40.40236,588.79189],[40.25751,590.02681],[40.14485,591.26508],[40.06438,592.5067],[40.01609,593.75168],[40.0,595.0],[40.0,625.0],[40.07139,626.2036],[40.28557,627.31442],[40.64252,628.33244],[41.14226,629.25767],[41.78479,630.09011]]]};
 function regionOutline(id,color,shared=false){const rings=atlasRegionPolygons[id]||[], lines=shared?(atlasRegionEdges[id]||[]):rings.map(p=>[...p,p[0]]);return rings.map(p=>`<polygon points="${p.map(v=>v.join(',')).join(' ')}" fill="${color}" fill-opacity=".23" stroke="none" pointer-events="none"/>`).join('')+lines.map(p=>`<polyline points="${p.map(v=>v.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="1.25" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" pointer-events="none"/>`).join('');}
 const atlasShorelines={"Goose Key":[[82.5,623.5],[87.0,615.5],[91.0,602.5],[95.5,591.5],[103.5,584.0],[106.5,577.0],[112.5,574.0],[118.5,576.5],[123.5,584.0],[125.5,591.0],[132.0,597.5],[132.5,604.0],[126.5,610.0],[127.0,616.5],[123.0,627.0],[116.5,631.5],[107.0,635.0],[97.5,633.0],[89.0,630.5]],"Key Lento":[[225.5,614.5],[231.5,607.0],[239.5,599.5],[245.5,591.5],[249.5,581.5],[255.5,575.5],[261.5,569.5],[263.5,562.5],[266.0,555.0],[271.5,554.5],[276.5,560.0],[277.0,566.5],[271.5,575.0],[266.0,580.5],[262.0,590.0],[254.0,599.0],[244.5,607.5],[235.5,614.0],[228.5,617.0]],"Vice Beach":[[375.0,263.0],[381.0,266.5],[386.5,274.0],[394.0,279.5],[400.0,286.5],[405.0,290.5],[407.0,300.5],[410.5,310.0],[410.5,324.0],[408.5,336.0],[407.5,349.5],[408.0,365.0],[409.5,379.0],[408.5,395.5],[402.0,387.5],[395.0,381.0],[389.0,373.5],[383.5,365.5],[380.0,355.5],[378.0,345.0],[374.5,335.5],[376.0,327.5],[381.0,317.5],[382.0,308.0],[379.5,301.0],[383.5,296.0],[382.0,287.0],[378.0,280.5],[373.0,272.5]]};
 function shorelineShape(name,color){const p=atlasShorelines[name];return p?`<polygon points="${p.map(v=>v.join(',')).join(' ')}" fill="${color}" fill-opacity=".035" stroke="${color}" stroke-width="1.25" stroke-linejoin="round" vector-effect="non-scaling-stroke" pointer-events="none"/>`:"";}
 function shorelineNode(node,color){return shorelineShape(node.name,color)||node.children.map(n=>shorelineNode(n,color)).join('');}
 const importedGeoPoints={"city":[296.36,368.66],"city/0":[302.38,391.1],"city/0/0":[306.49,317.27],"city/0/0/0":[302.38,317.27],"city/0/0/1":[272.35,349.15],"city/0/0/2":[290.9,341.71],"city/0/0/3":[321.02,305.56],"city/0/0/4":[311.1,328.57],"city/0/0/5":[320.14,334.02],"city/0/0/6":[323.36,292.74],"city/0/0/7":[348.08,279.1],"city/0/0/8":[299.09,316.37],"city/0/0/9":[306.49,308.44],"city/0/0/10":[254.98,325.55],"city/0/1":[293.06,377.8],"city/0/1/0":[310.64,377.8],"city/0/1/1":[293.06,368.48],"city/0/1/2":[285.07,393.88],"city/0/2":[292.4,442.78],"city/0/2/0":[273.16,449.23],"city/0/2/1":[292.4,442.78],"city/0/2/2":[291.51,462.88],"city/0/2/3":[302.5,410.82],"city/0/2/4":[325.27,412.86],"city/0/3":[352.53,425.96],"city/0/3/0":[352.96,391.1],"city/0/3/1":[323.26,446.25],"city/0/3/2":[352.1,428.27],"city/0/3/3":[390.45,423.64],"city/0/4":[243.21,495.83],"city/0/4/0":[242.64,493.63],"city/0/4/1":[228.59,498.04],"city/0/4/2":[248.12,462.92],"city/1":[395.0,330.0],"city/1/0":[391.45,343.47],"city/1/0/0":[391.45,343.47],"city/1/0/1":[395.42,296.42],"city/1/1":[380.49,300.67],"city/1/1/0":[382.0,300.67],"city/1/1/1":[380.49,303.46],"city/1/1/2":[361.62,291.92],"city/1/2":[350.02,325.48],"city/1/2/0":[335.33,323.37],"city/1/2/1":[348.96,326.68],"city/1/2/2":[359.48,316.36],"city/1/3":[352.62,358.94],"city/1/3/0":[357.92,354.85],"city/1/3/1":[347.32,363.02],"city/2":[260.58,399.39],"city/2/0":[245.46,399.08],"city/2/0/0":[254.21,401.28],"city/2/0/1":[236.71,396.88],"keys":[198.0,601.0],"keys/0":[251.6,568.17],"keys/0/0":[254.0,587.0],"keys/0/0/0":[254.0,587.0],"keys/0/0/1":[239.29,568.17],"keys/0/1":[271.12,547.93],"keys/0/1/0":[251.6,554.04],"keys/0/1/1":[290.65,541.82],"keys/0/1/2":[292.47,525.41],"keys/0/1/3":[245.03,671.5],"keys/1":[129.02,610.88],"keys/1/0":[148.28,611.6],"keys/1/0/0":[119.57,611.6],"keys/1/0/1":[138.48,610.16],"keys/1/0/2":[187.28,628.08],"keys/1/0/3":[160.25,646.36],"keys/1/0/4":[148.28,545.21],"keys/1/1":[98.65,607.0],"keys/1/1/0":[60.74,574.96],"keys/1/1/1":[107.0,607.0],"keys/1/1/2":[98.65,611.77],"grass":[229.23,521.91],"grass/0":[209.0,506.97],"grass/0/0":[209.0,523.0],"grass/0/0/0":[215.69,551.37],"grass/0/0/1":[185.36,550.71],"grass/0/0/2":[209.0,506.97],"grass/0/0/3":[200.86,492.59],"grass/0/0/4":[233.0,523.0],"grass/0/1":[204.1,478.72],"grass/0/1/0":[242.95,550.18],"grass/0/1/1":[196.0,480.79],"grass/0/1/2":[136.2,447.96],"grass/0/1/3":[212.19,476.64],"grass/1":[114.56,429.43],"grass/1/0":[164.86,495.27],"grass/1/0/0":[164.86,495.27],"grass/1/0/1":[114.56,429.43],"grass/1/0/2":[89.12,421.73],"grass/2":[153.07,416.01],"grass/2/0":[153.07,416.01],"grass/2/0/0":[153.33,435.87],"grass/2/0/1":[124.33,388.84],"grass/2/0/2":[153.07,416.01],"port":[114.79,230.68],"port/0":[84.07,362.34],"port/0/0":[84.07,362.34],"port/0/0/0":[102.21,365.14],"port/0/0/1":[65.94,390.97],"port/0/0/2":[61.88,339.0],"port/0/0/3":[113.74,359.55],"port/1":[114.79,230.68],"port/1/0":[114.79,230.68],"port/1/0/0":[114.79,230.68],"port/1/0/1":[136.54,296.0],"port/1/1":[69.83,259.9],"port/1/1/0":[78.23,249.76],"port/1/1/1":[61.43,270.03],"port/2":[68.36,236.3],"port/2/0":[35.81,269.35],"port/2/0/0":[50.39,286.56],"port/2/0/1":[21.23,252.14],"port/2/1":[90.59,188.82],"port/2/1/0":[90.59,188.82],"port/2/1/1":[86.33,220.45],"port/3":[162.24,242.15],"port/3/0":[172.96,204.82],"port/3/0/0":[181.08,229.08],"port/3/0/1":[164.85,180.56],"port/3/1":[188.69,298.73],"port/3/1/0":[203.4,318.74],"port/3/1/1":[183.63,298.73],"port/3/1/2":[188.69,288.23],"ambrosia":[233.3,220.07],"ambrosia/0":[235.3,216.41],"ambrosia/0/0":[238.6,220.22],"ambrosia/0/0/0":[233.3,220.07],"ambrosia/0/0/1":[239.9,220.36],"ambrosia/0/0/2":[264.7,226.28],"ambrosia/0/0/3":[237.29,212.75],"ambrosia/0/1":[229.0,202.53],"ambrosia/0/1/0":[225.39,206.47],"ambrosia/0/1/1":[232.6,198.59],"ambrosia/1":[235.54,245.33],"ambrosia/1/0":[235.54,235.71],"ambrosia/1/0/0":[235.54,235.71],"ambrosia/1/1":[242.14,253.68],"ambrosia/2":[296.45,207.88],"ambrosia/2/0":[310.08,249.71],"ambrosia/2/0/0":[286.48,264.25],"ambrosia/2/0/1":[333.67,235.17],"ambrosia/2/1":[297.94,147.58],"ambrosia/2/1/0":[261.18,145.07],"ambrosia/2/1/1":[266.37,195.33],"ambrosia/2/1/2":[329.51,150.1],"ambrosia/2/1/3":[352.8,133.92],"ambrosia/2/2":[303.05,252.05],"ambrosia/2/2/0":[264.58,286.65],"ambrosia/2/2/1":[341.53,217.45],"kalaga":[210.0,145.0],"kalaga/0":[227.6,92.57],"kalaga/0/0":[152.07,137.06],"kalaga/0/0/0":[224.0,116.31],"kalaga/0/0/1":[71.1,159.69],"kalaga/0/0/2":[152.07,137.06],"kalaga/1":[141.92,106.69],"kalaga/1/0":[141.92,106.69],"kalaga/1/0/0":[141.92,118.42],"kalaga/1/0/1":[138.17,106.69],"kalaga/1/0/2":[150.63,71.62],"kalaga/2":[208.0,62.7],"kalaga/2/0":[201.4,64.26],"kalaga/2/0/0":[208.0,62.7],"kalaga/2/0/1":[201.4,76.26],"kalaga/2/0/2":[244.68,64.26],"kalaga/2/0/3":[180.65,44.94],"kalaga/2/0/4":[196.25,80.86],"kalaga/2/1":[233.33,48.06],"kalaga/2/1/0":[240.08,42.04],"kalaga/2/1/1":[226.58,54.09],"kalaga/3":[263.38,90.87],"kalaga/3/0":[249.68,111.5],"kalaga/3/0/0":[275.02,105.92],"kalaga/3/0/1":[263.38,90.87],"kalaga/3/0/2":[235.16,120.94],"kalaga/3/0/3":[235.98,117.07],"kalaga/3/1":[277.18,63.81],"kalaga/3/1/0":[280.71,85.78],"kalaga/3/1/1":[260.1,38.34],"kalaga/3/1/2":[277.18,63.81],"kalaga/4":[295.88,129.79],"kalaga/4/0":[311.02,123.13],"kalaga/4/0/0":[295.88,129.79],"kalaga/4/0/1":[326.16,116.47],"Gellhorn International Raceway":[106.16,285.33],"nieuw/impound/hamlet":[243.78,504.37],"nieuw/impound/port-gellhorn":[123.8,258.04],"nieuw/impound/ocean-beach":[383.2,357.33],"nieuw/impound/key-lento":[239.33,607.19],"port/3/1/3":[206.51,262.04],"ambrosia/1/1/0":[277.77,245.33],"city/0/4/3":[243.78,504.37],"city/1/0/2":[383.2,357.33],"keys/0/0/2":[239.33,607.19],"port/1/0/2":[123.8,258.04]};
 function directGeoPoint(node){return importedGeoPoints[node.region+"/"+node.key.replaceAll(".","/")]||atlasGeoPoints[node.name];}
 function geoPoint(node){if(directGeoPoint(node))return directGeoPoint(node);const points=node.children.map(geoPoint).filter(Boolean);return points.length?[points.reduce((a,p)=>a+p[0],0)/points.length,points.reduce((a,p)=>a+p[1],0)/points.length]:null;}
 // Geographic camera always contains every known descendant; unknown branches retain parent frame.
 function geoDescendantPoints(node){return [directGeoPoint(node),...node.children.flatMap(geoDescendantPoints)].filter(Boolean);}
 function geoFrame(region,trail){
  let frame=[0,0,440,440*430/500];
  const fit=(points,padding,minWidth,parent)=>{
   if(!points.length)return parent;
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
   const w=Math.max(minWidth,Math.max(...xs)-Math.min(...xs)+padding*2,(Math.max(...ys)-Math.min(...ys)+padding*2)*500/430),h=w*430/500;
   const x0=(Math.min(...xs)+Math.max(...xs)-w)/2,y0=(Math.min(...ys)+Math.max(...ys)-h)/2;
   const x=w<=440?Math.max(0,Math.min(440-w,x0)):x0,y=h<=680?Math.max(0,Math.min(680-h,y0)):y0;
   return [x,y,w,h];
  };
  const rootPoints=guideBranches[region.id].flatMap(geoDescendantPoints).concat([atlasPositions[region.id]]);
  frame=fit(rootPoints,35,125,atlasFrames[region.id]);
  for(const node of trail)frame=fit(geoDescendantPoints(node),Math.max(18,30-node.key.split('.').length*4),65,frame);
  return frame;
 }
 function guideCamera(region,trail,roots=guideVisibleBranches){
  let x=250,y=215,scale=1,nodes=roots;
  trail.forEach((node,depth)=>{
   const [px,py]=guideMarkerPosition(region,nodes,nodes.findIndex(n=>n.key===node.key),depth);
   const next=scale*1.65;
   x=Math.max(250/next,Math.min(500-250/next,x+(px-250)/scale));
   y=Math.max(215/next,Math.min(430-215/next,y+(py-215)/scale));
   scale=next;nodes=node.children;
  });
  return `translate(250 215) scale(${scale}) translate(${-x} ${-y})`;
 }
 function guideLayerMap(region,nodes,remaining,selectedLeaf,trail=guideTrail,roots=guideVisibleBranches){
  const cameraTrail=selectedLeaf?trail.slice(0,-1):trail;
  const geo=atlasReady?geoFrame(region,cameraTrail):null;
  const art=guideShapes[region.id]||[];
  const cols=nodes.length>8?3:2;
  const rows=Math.max(1,Math.ceil(nodes.length/cols));
  const spacing=430/(rows+1);
  const frame=guideRegionFrames[region.id];
  const regionArt=frame?guideMap.querySelector(`.map-region[aria-hidden="true"][data-area="${region.id}"]`)?.innerHTML.replaceAll('url(#guide-map-city-blocks)','url(#guide-layer-grid)'):'';
  const water=region.id==='keys'||region.id==='port'?'#397988':'#346d79';
  const width=cols===3?116:152;
  const anchors=nodes.map((node,index)=>{const p=geo&&geoPoint(node);return p?[(p[0]-geo[0])*500/geo[2],(p[1]-geo[1])*430/geo[3]]:(guideMarkerPosition(region,nodes,index,cameraTrail.length)||[250,215]);});
  const known=nodes.map((node,i)=>!geo||geoPoint(node)?i:-1).filter(i=>i>=0);
  const unknown=nodes.map((node,i)=>geo&&!geoPoint(node)?i:-1).filter(i=>i>=0);
  const positions=core.layoutMapLabels(known.map(i=>anchors[i]),width)||known.map(i=>[Math.max(width/2,Math.min(500-width/2,anchors[i][0])),Math.max(39,Math.min(407,anchors[i][1]))]);
  const overflow=!positions;
  const placed=[];
  known.forEach((i,j)=>placed[i]=positions?positions[j]:[(j%3+.5)*500/3,469+Math.floor(j/3)*62]);
  const base=overflow?430+Math.ceil(known.length/3)*62:430;
  unknown.forEach((i,j)=>placed[i]=[(j%2+.5)*250,base+67+Math.floor(j/2)*62]);
  const mapHeight=base+(unknown.length?40+Math.ceil(unknown.length/2)*62:0);
  return `<svg class="guide-district-map guide-layer-map" style="--area-color:${region.color}" viewBox="0 0 500 ${mapHeight}" role="group" aria-label="${esc(region.name)}">
   <defs><pattern id="guide-layer-grid" width="10" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-10)">
    <path d="M0 0H10M0 0V12" fill="none" stroke="#ffebce" stroke-opacity=".36"/>
   </pattern></defs>
   <rect width="500" height="430" fill="${water}"/>
   <g class="guide-layer-art" aria-hidden="true" transform="${geo?'':guideCamera(region,cameraTrail,roots)}">
    ${atlasReady?`<svg width="500" height="430" viewBox="${geo.join(' ')}" preserveAspectRatio="xMidYMid slice"><image href="${atlasURL}" width="440" height="680" preserveAspectRatio="none"/>${regionOutline(region.id,region.color)}</svg>`:art.length?art.map(([,,,fill,shape])=>`<path class="guide-terrain guide-terrain--${region.id}" fill="${fill}" d="${shape}"/><path fill="url(#guide-layer-grid)" d="${shape}"/>`).join(''):
    regionArt?`<svg width="500" height="430" viewBox="${frame.join(' ')}" preserveAspectRatio="xMidYMid meet">${regionArt}</svg>`:''}
    ${!atlasReady&&art.length?`<path d="M32 350Q132 217 230 233T462 67M57 83Q144 167 230 233T425 355" fill="none" stroke="#ffe4bf" stroke-width="2.4" opacity=".8"/>`:''}
   </g>
   ${unknown.length?`<text x="250" y="${base+15}" text-anchor="middle" fill="#fff" font-size="13">Positie nog niet bevestigd</text>`:""}
   ${anchors.map(([ax,ay],i)=>{const [x,y]=placed[i];return geo&&geoPoint(nodes[i])&&Math.hypot(x-ax,y-ay)>5?`<g class="guide-label-leader" aria-hidden="true"><path d="M${ax} ${ay}L${x} ${y}"/><circle cx="${ax}" cy="${ay}" r="3"/></g>`:'';}).join('')}
   ${nodes.map((node,index)=>{
    const point=geo&&geoPoint(node);
    const [x,y]=placed[index];
    const words=node.name.split(' ');
    const split=Math.ceil(words.length/2);
    const lines=node.name.length>(cols===3?15:20)&&words.length>1?[words.slice(0,split).join(' '),words.slice(split).join(' ')]:[node.name];
    const total=remaining(node);
    const badgeWidth=Math.max(20,String(total).length*8+10);
    return `<g class="guide-layer-marker${selectedLeaf?.key===node.key?' is-selected':''}" aria-pressed="${selectedLeaf?.key===node.key}" role="button" tabindex="0" data-guide-node="${node.key}" aria-label="${esc(node.name)}, ${total} openstaand${geo&&!point?', positie onbekend':''}" transform="translate(${x} ${y})">
     <rect class="guide-layer-label" x="${-width/2}" y="-19" width="${width}" height="38" rx="8"/>
     ${lines.map((line,i)=>`<text y="${lines.length===1?5:-3+i*15}"${line.length*7.5>width-12?` textLength="${width-12}" lengthAdjust="spacingAndGlyphs"`:""}>${esc(line)}</text>`).join('')}
     <g class="guide-map-badge" aria-hidden="true" transform="translate(${width/2-badgeWidth/2-2} -27)">
      <rect x="${-badgeWidth/2}" y="-8" width="${badgeWidth}" height="16" rx="8"/><text y="4">${total}</text>
     </g>
    </g>`;
   }).join('')}
  </svg>`;
 }
 function animateFilteredEntry(view){const map=view.querySelector('.filtered-map-panel:not([hidden]) svg');if(map&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)map.animate([{transform:'scale(.8)',opacity:.3},{transform:'scale(1)',opacity:1}],{duration:580,easing:'cubic-bezier(.4,0,.2,1)'});}
 const filteredTrails=new Map();
 function filteredMap(view,root,area,items,belongs,done){
  const region=areas.find(a=>a.id===area);
  let panel=root.parentElement.querySelector('.filtered-map-panel');
  if(!panel){panel=document.createElement('div');panel.className='filtered-map-panel';root.after(panel);}
  root.hidden=!!region;panel.hidden=!region;
  if(!region){filteredTrails.delete(view);panel.replaceChildren();return ()=>true;}
  const byKey=new Map();
  for(const item of items){if(!belongs(item,area))continue;
   const targets=[item,...readingLocations(item)].flatMap(place=>recordGuideTargets(place,new Set([area]))).filter(t=>t.region===area);
   for(const key of new Set(targets.map(t=>t.node.key))){if(!byKey.has(key))byKey.set(key,[]);byKey.get(key).push(item);}
  }
  const roots=core.compactGuide(guideBranches[area],byKey,view===collectibles,true),trail=[];let candidates=roots;
  for(const key of filteredTrails.get(view)||[]){const node=candidates.find(n=>n.key===key);if(!node)break;trail.push(node);candidates=node.children;}
  const selected=trail.at(-1),leaf=selected&&!selected.children.length?selected:null;
  const nodes=leaf?(trail.at(-2)?.children||roots):candidates;
  const backTrail=trail.slice(0,leaf?-2:-1);
  filteredTrails.set(view,trail.map(node=>node.key));
  const remaining=node=>node.items.filter(item=>!item.referenceOnly&&!done(item)).length;
  panel.innerHTML=`<nav class="guide-map-navigation"><button type="button" class="guide-back-button" data-filter-back><span class="guide-back-arrow" aria-hidden="true">←</span><span><small>Een niveau terug</small><strong>${esc(backTrail.at(-1)?.name||(trail.length&&!(leaf&&trail.length===1)?region.name:'Leonida'))}</strong></span></button></nav><h2 class="map-result-heading">${[region.name,...trail.map(n=>n.name)].map(esc).join(' › ')}</h2><div class="guide-map-stage">${guideLayerMap(region,nodes,remaining,leaf,trail,roots)}</div>`;
  const pattern=panel.querySelector('pattern[id="guide-layer-grid"]');if(pattern){const id=view===collectibles?'collect-layer-grid':'activity-layer-grid';pattern.id=id;panel.querySelectorAll('[fill="url(#guide-layer-grid)"]').forEach(el=>el.setAttribute('fill',`url(#${id})`));}
  panel.onclick=e=>{const back=e.target.closest('[data-filter-back]'),marker=e.target.closest('[data-guide-node]');if(!back&&!marker)return;
   const old=panel.querySelector('svg.guide-layer-map');const copy=old?.cloneNode(true);let keys=trail.map(n=>n.key);let zoom=true;
   if(back){
    const leavesRegion=keys.length===(leaf?1:0);
    keys=backTrail.map(node=>node.key);
    if(leavesRegion){if(view===collectibles)collectibleArea=null;else activityArea=null;}
   }
   else{const node=nodes.find(n=>n.key===marker.dataset.guideNode);if(!node)return;if(leaf)keys.pop();keys.push(node.key);zoom=!!node.children.length;}
   filteredTrails.set(view,keys);if(view===collectibles)renderCollectibles();else renderActivities();
   const map=panel.hidden?root.querySelector('svg.leonida-map'):panel.querySelector('svg.guide-layer-map');
   if(zoom&&map&&copy&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){map.animate([{transform:back?'scale(1.3)':'scale(.8)',opacity:.35},{transform:'scale(1)',opacity:1}],{duration:580,easing:'cubic-bezier(.4,0,.2,1)'});}
  };
  panel.onkeydown=e=>{if(e.target.matches('[data-guide-node]')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}};
  if(view===activities)refreshActivityMapCounts=()=>{
   for(const marker of panel.querySelectorAll('[data-guide-node]')){
    const node=nodes.find(entry=>entry.key===marker.dataset.guideNode);
    if(!node)continue;
    const total=remaining(node);
    const badge=marker.querySelector('.guide-map-badge');
    const box=badge.querySelector('rect');
    const width=Math.max(20,String(total).length*8+10);
    const labelWidth=Number(marker.querySelector('.guide-layer-label').getAttribute('width'));
    badge.setAttribute('transform',`translate(${labelWidth/2-width/2-2} -27)`);
    box.setAttribute('width',width);
    box.setAttribute('x',-width/2);
    badge.querySelector('text').textContent=total;
    marker.setAttribute('aria-label',marker.getAttribute('aria-label').replace(/, [0-9]+ openstaand/, `, ${total} openstaand`));
   }
  };
  const ids=selected?new Set(selected.items.map(i=>i.id)):null;
  return item=>!ids||ids.has(item.id);
 }
 let guideArea=null,guideTrail=[],guideOpenOnly=true;
 let guideHasChildren=()=>false,guideVisibleBranches=[];
 function isLocationIndependent(item){
  return /^(?:anywhere|overal)$/i.test(item.sourceLocation?.trim()||'');
 }
 function guidePlacement(item){
  const knownRegions=new Set(areas.filter(area=>collectibleInArea(item,area.id)).map(area=>area.id));
  const matches=[item,...readingLocations(item)].flatMap(place=>{
   if(isAnimalStudy(place))return animalGuideTargets(place,knownRegions);
   const isTucker=['guide-loot-stick-up-candidate-tuckers-citrus-farms','excel-86db7b1db80f35a2fda3'].includes(place.id);
   const fromLocation=recordGuideTargets(isTucker?{...place,sourceLocation:'Tucker’s Citrus Farms'}:place,knownRegions);
   if(fromLocation.length||place.guideRoutesOnly)return fromLocation;
   const fromDetail=guideFindTargets([place.title,place.detail].filter(Boolean).join(' '),knownRegions)
    .filter(target=>knownRegions.has(target.region));
   return fromDetail.length===1?fromDetail:[];
  });
  if(item.id==='guide-card-jack-of-hearts-01')matches.push(...guideFindTargets('Gullet Marsh',new Set(['grass'])));
  if(item.id==='guide-card-wrestling-07')matches.push(...guideFindTargets('Manatee Motel',new Set(['grass'])));
  return {knownRegions,matches};
 }
 function searchMapTargets(item){
  if(item.searchArea||isLocationIndependent(item))return [];
  const {knownRegions,matches}=guidePlacement(item);
  const specific=matches.filter(target=>!target.regionalSearch);
  const targets=new Map();
  for(const {region,node} of specific){
   if(specific.some(other=>other.region===region&&other.node.key.startsWith(node.key+'.')))continue;
   targets.set(region+'/'+node.key,{region,key:node.key,label:node.name});
  }
  for(const region of knownRegions){
   if(!specific.some(target=>target.region===region))targets.set(region,{region,key:'',label:guideRegionNames[region]});
  }
  return [...targets.values()];
 }
 function guideTrailTo(region,key){
  const trail=[];
  let nodes=guideBranches[region]||[];
  const steps=key?key.split('.'):[];
  for(let i=0;i<steps.length;i++){
   const node=nodes.find(candidate=>candidate.key===steps.slice(0,i+1).join('.'));
   if(!node)break;
   trail.push(node);
   nodes=node.children;
  }
  return trail;
 }
 function renderAreaGuide(preserveOpen=true){
  const region=areas.find(item=>item.id===guideArea);
  guideMap.parentElement.hidden=Boolean(region);
  const branches=guideBranches[guideArea];
  let selected=guideTrail.at(-1);
  const rootMembership=new Map();

  const byKey=new Map();
  const broadSearch=[];
  const unknownSearch=[];
  const wideSearch=[];
  const locationIndependent=[];
  const regionalAnimalKeys=new Map();
  const visible=core.visible([...trusted,...model.custom],model.chapter).filter(item=>
   !item.referenceOnly&&!item.meditationParent&&item.category!=='trophies'&&item.collection!=='Uitdagingen'&&(!item.readingId||item.readingId===item.id));
  for(const item of visible){
   if(isLocationIndependent(item)){locationIndependent.push(item);continue;}
   if(item.searchArea){wideSearch.push(item);continue;}
   const {knownRegions,matches}=guidePlacement(item);
   rootMembership.set(item.id,new Set([...knownRegions,...matches.map(target=>target.region)]));
   if(!rootMembership.get(item.id).size)unknownSearch.push(item);
   if(isAnimalStudy(item))regionalAnimalKeys.set(item.id,new Set(matches.filter(target=>target.region===guideArea&&target.regionalSearch).map(target=>target.node.key)));
   const keys=new Set(matches.filter(target=>target.region===guideArea).map(target=>target.node.key));
   for(const key of keys){
    if(!byKey.has(key))byKey.set(key,[]);
    byKey.get(key).push(item);
   }
   if(!keys.size&&knownRegions.has(guideArea))broadSearch.push(item);
  }
  const found=new Set(checked());
  const done=item=>item.category==='collectibles'
   ? readingChecked(item,found)&&(!item.kentonSet||found.has(kentonId(item)))
   : activityDone(item,found);
  const remaining=items=>items.filter(item=>!done(item)).length;
  const openGroups=new Set([...(preserveOpen?guideResults.querySelectorAll('details[data-guide-group][open]'):[])]
   .map(node=>JSON.stringify([node.closest('[data-guide-scope]')?.dataset.guideScope||'',node.dataset.guideGroup])));
  const emptyResults='<p class="no-items">Geen items in deze selectie.</p>';
  function renderRows(items,selected,scope=''){
   const groups=items.reduce((groups,item)=>{
    const broad=regionalAnimalKeys.get(item.id)?.has(selected?.key);
    (groups[broad?'Dieren · breed zoekgebied':guideGroup(item)]??=[]).push(item);
    return groups;
   },{});
   return Object.entries(groups).map(([group,items])=>{
    const filtered=guideOpenOnly?items.filter(item=>!done(item)):items;
    const open=openGroups.has(JSON.stringify([scope,group]));
    return filtered.length?`<details class="explore-category" data-guide-group="${esc(group)}" ${open?'open':''}>
     <summary><strong>${esc(group)}</strong><span class="category-count">${remaining(items)} open</span></summary>
     <div>${filtered.map(item=>guideCard(item,found,regionalAnimalKeys.get(item.id)?.has(selected?.key))).join('')}</div></details>`:'';
   }).join('');
  }
  function renderSearchList(key,label,items){
   if(!items.length)return '';
   const wasOpen=preserveOpen&&guideResults.querySelector(`[data-guide-scope="${key}"]`)?.open;
   return `<details class="explore-category" data-guide-scope="${key}" ${wasOpen?'open':''}>
    <summary><strong>${label}</strong><span class="category-count">${remaining(items)} open</span></summary>${renderRows(items,null,key)||emptyResults}</details>`;
  }
  const categoryList=content=>content?`<div class="guide-category-list" tabindex="0" role="region" aria-label="Categorieën in de gebiedsgids">${content}</div>`:'';
  if(!region){
   showRemainingByArea(guideMap,core.unique(visible),(item,id)=>rootMembership.get(item.id)?.has(id),done);
   for(const el of guideMap.querySelectorAll('.map-region[data-area]'))el.style.display=visible.some(item=>rootMembership.get(item.id)?.has(el.dataset.area))?'':'none';
   const searchLists=renderSearchList('unknown','Zoekgebied onbekend',unknownSearch)
    +renderSearchList('wide','Breed zoekgebied · zonder vaste regio',wideSearch)
    +renderSearchList('anywhere','Overal uitvoerbaar',locationIndependent);
   guideResults.innerHTML=chooseAreaPrompt+categoryList(searchLists);
   return;
  }
  guideVisibleBranches=core.compactGuide(branches,byKey,true,true);
  // Rebind navigation after chapter/data changes; never keep obsolete projected nodes.
  const nextTrail=[];let candidates=guideVisibleBranches;
  for(const old of guideTrail){const current=candidates.find(n=>n.key===old.key);if(!current)break;nextTrail.push(current);candidates=current.children;}
  guideTrail=nextTrail;selected=guideTrail.at(-1);
  const assigned=node=>node.items;
  guideHasChildren=node=>node.children.length>0;
  const children=selected?selected.children:guideVisibleBranches;
  const selectedLeaf=selected&&!children.length?selected:null;
  const mapNodes=selectedLeaf?(guideTrail.at(-2)?.children||guideVisibleBranches):children;
  const rows=selected?(selectedLeaf?selected.items:selected.direct):[];
  const categoryItems=selected?rows:broadSearch;
  const itemCount=guideOpenOnly?remaining(categoryItems):categoryItems.length;
  const showSelectedResults=selected&&(rows.length||!children.length);
  const categoryContent=selected
   ? (showSelectedResults?renderRows(rows,selected):'')
   : renderSearchList('broad','Breed zoekgebied',broadSearch);
  const levels=['Gebied','Subgebied','Wijk of locatie'];
  guideResults.innerHTML=`<nav class="guide-map-navigation" aria-label="Kaartnavigatie">
   <button type="button" class="guide-back-button" data-guide-back><span aria-hidden="true" class="guide-back-arrow">←</span><span><small>Een niveau terug</small><strong>${esc(guideTrail.length-(selectedLeaf?1:0)>1?guideTrail.at(selectedLeaf?-3:-2).name:guideTrail.length-(selectedLeaf?1:0)?region.name:'Leonida')}</strong></span></button>
  </nav>
  <h2 class="map-result-heading">${[region.name,...guideTrail.map(node=>node.name)].map(esc).join(' › ')}</h2>
  ${mapNodes.length?`<p class="scope-note">${children.length?(levels[Math.min(2,guideTrail.length)]||'Locatie')+' kiezen':'Geselecteerde locatie'} · ${atlasReady?'geografische kaart · gedeeltelijk ingetekende kustlijnen':'schematische kaart'}</p>
   <div class="guide-map-stage">${guideLayerMap(region,mapNodes,node=>remaining(assigned(node)),selectedLeaf)}</div>`:''}
  ${categoryItems.length?`<button type="button" class="quiet" data-guide-expand-all ${itemCount?'':'disabled'} aria-label="Alles uitklappen · ${itemCount} ${itemCount===1?'item':'items'}">Alles uitklappen <span class="guide-expand-count" aria-hidden="true">${itemCount}</span></button>`:''}
  ${categoryList(categoryContent)||(showSelectedResults?emptyResults:'')}`;

  syncGuideDisclosureButton();
 }
 function syncGuideDisclosureButton(){
  const button=guideResults.querySelector('[data-guide-expand-all]');
  if(!button)return;
  const groups=[...guideResults.querySelectorAll('details[data-guide-group]')];
  const collapse=groups.length>0&&groups.every(group=>group.open&&group.closest('[data-guide-scope]')?.open!==false);
  const title=collapse?'Alles inklappen':'Alles uitklappen';
  button.firstChild.textContent=title+' ';
  button.setAttribute('aria-label',title+' · '+button.querySelector('.guide-expand-count').textContent+' items');
 }
 guideResults.addEventListener('toggle',event=>{
  if(event.target.matches('details[data-guide-group], details[data-guide-scope]'))syncGuideDisclosureButton();
 },true);
 function guideGroup(item){
  if(item.collection==='Garages')return 'Garages';
  if(isAnimalStudy(item))return 'Dieren bestuderen';
  if(item.optionalTask||optionalMissionIds.has(item.id))return 'Optionele taken';
  if(item.pendingActivity)return 'Activiteiten';
  return {collectibles:'Collectibles',missions:'Hoofdmissies',sidequests:'Zijmissies',loot:'Overvallen en loot'}[item.category]||'Overige vondsten';
 }
 function evidenceLink(url,label){
  const link=document.createElement('a');
  link.href=url;
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.textContent=label;
  return link;
 }
 function appendLocationEvidence(details,item){
  if(item.condition){
   const requirements=document.createElement('p');
   requirements.textContent=item.condition;
   details.append(requirements);
  }
  if(item.mapSource){
   const line=document.createElement('p');
   line.append(evidenceLink(item.mapSource,'Open kaartpositie'));
   details.append(line);
  }
  if(item.areaEvidence){
   const line=document.createElement('p');
   line.append(evidenceLink(item.areaEvidence,'Bekijk het zoekgebied bij de bron'));
   details.append(line);
  }
  if(item.treasures?.length){
   const list=document.createElement('ol');
   list.className='disclosure-list';
   for(const treasure of item.treasures){
    const entry=document.createElement('li');
    entry.textContent=treasure.name;
    if(treasure.hint)entry.append(' · '+treasure.hint);
    if(treasure.mapSource)entry.append(' · ',evidenceLink(treasure.mapSource,'Kaart'));
    if(treasure.screenshot)entry.insertAdjacentHTML('beforeend',picturePreview({...treasure,title:treasure.name}));
    list.append(entry);
   }
   details.append(list);
  }
 }
 function guideCard(item,found,regionalSearch=false,searchResult=false,mapControls=''){
  const id=esc(item.id);
  const checkbox=(key,label)=>`<label class="task"><input type="checkbox" data-guide-check="${esc(key)}" ${item.garageAutomatic?'disabled':''} ${searchResult?`aria-label="Afgevinkt: ${esc(item.title)} · ${label}"`:''} ${guideCheckDone(item,key,found)?'checked':''}><span>${label}</span></label>`;
  const characters=meditationCharacters.get(item.id);
  const controls=item.medal?`<fieldset class="medal-choice"><legend>Beste medaille</legend><div class="medal-options">${medalOptions.map(([value,label])=>`<label class="medal-option" data-rank="${value}"><input type="checkbox" data-guide-medal="${id}" value="${value}" ${model.medals?.[item.id]===value?'checked':''}><span class="medal-icon" aria-hidden="true"></span>${label}</label>`).join('')}</div></fieldset>`
   :characters?characters.map(character=>checkbox(character.id,esc(character.character))).join('')
   :checkbox(item.id,item.collection==='Garages'?'Vrijgespeeld':'Afgevinkt');
  return `<article class="corker-card" ${searchResult?`data-search-item="${id}"`: ''}><strong>${esc(item.title)}</strong>${searchResult&&item.searchContext?`<small class="search-context">${esc(item.searchContext)}</small>`:''}<small>${esc(item.sourceLocation||'')}${regionalSearch?' · Zoekgebied geldt voor de regio':!searchResult&&item.collection?' · '+esc(item.collection):''}</small>
   ${controls}${item.collection==='Garages'?garageSummary(item,found):''}${item.kentonSet?checkbox(kentonId(item),'Alle schatten opgedoken'):''}${mapControls}
   ${picturePreview(item)}<details><summary class="item-disclosure">Uitleg en bron</summary><p>${esc(item.detail||'')}</p>${item.condition?`<p>${esc(item.condition)}</p>`:''}
   ${item.areaEvidence?`<p><a href="${esc(item.areaEvidence)}" target="_blank" rel="noopener noreferrer">Bekijk het zoekgebied bij de bron</a></p>`:''}
   ${locationSourceLinks(item,'Open gids',{keepPrimary:searchResult||item.collection==='Stick Ups',includeExtra:searchResult})}
   ${item.mapSource?`<p><a href="${esc(item.mapSource)}" target="_blank" rel="noopener noreferrer">Open kaartpositie</a></p>`:''}
   </details></article>`;
 }
 areaGuide.addEventListener('click',event=>{
  if(event.target.closest('[data-guide-expand-all]')){
   const groups=[...guideResults.querySelectorAll('details[data-guide-group]')];
   const expand=groups.some(group=>!group.open||group.closest('[data-guide-scope]')?.open===false);
   for(const group of groups){
    group.open=expand;
    const scope=group.closest('[data-guide-scope]');
    if(scope)scope.open=expand;
   }
   syncGuideDisclosureButton();
   return;
  }
  const region=event.target.closest('[data-area]');
  const marker=event.target.closest('[data-guide-node]');
  const back=event.target.closest('[data-guide-back]');
  if(!region&&!back&&!marker)return;
  const previousMap=guideResults.querySelector('.guide-map-stage svg')||guideMap;
  const previousRect=previousMap.getBoundingClientRect();
  const previousImage=previousMap.cloneNode(true);
  const targetRect=(marker||region)?.getBoundingClientRect();
  const origin=targetRect&&previousRect.width?`${(targetRect.left+targetRect.width/2-previousRect.left)/previousRect.width*100}% ${(targetRect.top+targetRect.height/2-previousRect.top)/previousRect.height*100}%`:'50% 50%';
  const parent=guideTrail.at(-1);
  const wasLeaf=parent&&!guideHasChildren(parent);
  let selectionOnly=false;
  if(region){
   guideArea=region.dataset.area;
   guideTrail=[];
  }else if(back){
   if(wasLeaf)guideTrail.pop();
   if(guideTrail.length)guideTrail.pop();
   else guideArea=null;
  }else{
   const node=(wasLeaf?(guideTrail.at(-2)?.children||guideVisibleBranches):parent?parent.children:guideVisibleBranches).find(entry=>entry.key===marker.dataset.guideNode);
   if(!node)return;
   if(wasLeaf)guideTrail.pop();
   selectionOnly=!guideHasChildren(node);
   guideTrail.push(node);
  }
  renderAreaGuide(false);
  const map=guideResults.querySelector('.guide-map-stage svg')||(!guideArea?guideMap:null);
  if(map&&!selectionOnly){
   const stage=map.parentElement;
   stage.classList.add('guide-transition-stage');
   previousImage.removeAttribute('id');
   previousImage.setAttribute('aria-hidden','true');
   previousImage.querySelectorAll('[id]').forEach(el=>{
    const old=el.id, next='transition-'+old;
    previousImage.querySelectorAll('*').forEach(child=>Array.from(child.attributes).forEach(attr=>{
     if(attr.value.includes(`url(#${old})`))child.setAttribute(attr.name,attr.value.replaceAll(`url(#${old})`,`url(#${next})`));
    }));el.id=next;
   });
   previousImage.querySelectorAll('[tabindex]').forEach(el=>el.removeAttribute('tabindex'));
   previousImage.classList.add('guide-transition-old');
   previousImage.style.transformOrigin=origin;
   stage.append(previousImage);
   const options={duration:window.matchMedia('(prefers-reduced-motion: reduce)').matches?180:580,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'};
   const animation=previousImage.animate([{transform:'scale(1)',opacity:1},{transform:back?'scale(.61)':'scale(1.65)',opacity:0}],options);
   animation.onfinish=()=>previousImage.remove();
   animation.oncancel=()=>previousImage.remove();
   map.animate([{transform:back?'scale(1.65)':'scale(.78)',opacity:.15},{transform:'scale(1)',opacity:1}],options);
  }
  if(event.detail===0){
   const target=guideResults.querySelector('[data-guide-back]')||guideMap.querySelector('[data-area][tabindex="0"]');
   target?.focus({preventScroll:true});
  }
 });
 guideResults.addEventListener('keydown',event=>{
  if(!event.target.matches('[role="button"][data-guide-node]')||!['Enter',' '].includes(event.key))return;
  event.preventDefault();
  event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
 });
 guideMap.addEventListener('keydown',event=>{
  if(!event.target.matches('[role="button"][data-area]')||!['Enter',' '].includes(event.key))return;
  event.preventDefault();
  event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
 });
 function saveGuideProgress(input){
  const {guideCheck,guideMedal}=input.dataset;
  if(guideMedal){
   model.medals??={};
   if(input.checked)model.medals[guideMedal]=input.value;
   else delete model.medals[guideMedal];
  }else if(guideCheck){
   if(ids.has(guideCheck)){
    state.checked=input.checked?[...new Set([...state.checked,guideCheck])]:state.checked.filter(id=>id!==guideCheck);
    save();
    render();
    return true;
   }
   const item=trusted.find(item=>item.id===guideCheck);
   if(item?.garageAutomatic)return false;
   const aliases=item?[guideCheck,...readingLocations(item).map(row=>row.id),...(registrations.get(registrationKey(item))||[])]:[guideCheck];
   model.checked=input.checked?[...new Set([...model.checked,guideCheck])]:model.checked.filter(id=>!aliases.includes(id));
  }else return false;
  persist();
  return true;
 }
 function guideCheckDone(item,key,found){
  return key===item.id?readingChecked(item,found)||activityDone(item,found):found.has(key);
 }
 areaGuide.addEventListener('change',event=>{
  const input=event.target;
  if(input.matches('[data-guide-filter]'))guideOpenOnly=input.checked;
  else if(!saveGuideProgress(input))return;
  const top=window.scrollY;
  const listTop=guideResults.querySelector('.guide-category-list')?.scrollTop||0;
  renderAreaGuide();
  const list=guideResults.querySelector('.guide-category-list');
  if(list)list.scrollTop=listTop;
  window.scrollTo({top,behavior:'instant'});
 });
 home.querySelector('[data-page=progress]').insertAdjacentHTML('beforebegin','<button type="button" class="mode-card" data-page="area-guide"><strong>Gebiedsgids</strong><span>Bekijk wat je per gebied kunt vinden.</span></button>');
 home.querySelector('.mode-grid').insertAdjacentHTML('beforeend','<button type="button" class="mode-card" data-page="backup"><strong>Back-upbeheer</strong><span>Opslaan, terughalen en wissen.</span></button>');
 for(const tile of home.querySelectorAll('.mode-card')){const id=tile.dataset.page;tile.insertAdjacentHTML('afterbegin',tabIcons[id]?tabIcon(id):moreIcon(id));tile.querySelector('em')?.remove();const copy=document.createElement('div');copy.className='mode-copy';copy.append(tile.querySelector('strong'),tile.querySelector('span'));tile.append(copy);}
 document.body.append(nav);main.prepend(home,intro,explore,areaGuide,collectibles,activities,challenges,trophies,overview);journal.id='journal-view';
 const editor=document.createElement('dialog');editor.id='discovery-editor';editor.innerHTML=`<button type="button" class="modal-close" id="close-editor" aria-label="Sluiten">×</button><p class="eyebrow">VOEG JOUW VONDST TOE</p><h2>Eigen ontdekking</h2><p>Leg zelf vast wat je tegenkomt. Jouw hoofdstuk is de eerste beschikbaarheid voor deze persoonlijke checklist.</p><form class="entry-form" id="discovery-form"><label>Naam<input name="title" maxlength="150" required></label><label>Omschrijving<textarea name="detail" maxlength="2000"></textarea></label><div class="entry-columns"><label>Gebied<select name="area">${areas.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label><label>Categorie<select name="category">${exploreTypes.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label></div><label>Vanaf hoofdstuk<input name="chapter" type="number" min="1" max="99" step="1" required></label><label>Bronlink (optioneel)<input name="source" type="url" maxlength="1000" placeholder="https://…"></label><p id="entry-error" role="status"></p><button type="submit" class="primary">Ontdekking opslaan</button></form>`;document.body.append(editor);
 const viewScroll=new Map();
 const scrollableLists='#collect-list, #activity-list, #trophy-list, .guide-category-list, .tasks, .explore-items, #progress-view .disclosure-list';
 const viewLists=view=>[...view.querySelectorAll(scrollableLists)].map((list,index)=>{
  const details=list.closest('details');
  const key=list.id||details?.dataset.missionKind||details?.dataset.category||details?.dataset.group||list.closest('[data-id]')?.dataset.id||index;
  return [key,list];
 });
 function go(next){if(next==='backup'){if(more.open)more.close();document.querySelector('#backup-dialog').showModal();return;}if(!['start','intro','explore','area-guide','collectibles','activities','challenges','trophies','progress','journal'].includes(next))next='start';const views={start:home,intro,explore,'area-guide':areaGuide,collectibles,activities,challenges,trophies,progress:overview,journal};
 if(page!==next&&views[page]&&!views[page].hidden){
  viewScroll.set(page,{top:window.scrollY,lists:new Map(viewLists(views[page]).map(([key,list])=>[key,list.scrollTop]))});
 }
 const previous=page;
 page=next;nav.hidden=false;if(more.open)more.close();activeTitle.textContent=({start:"Start",intro:"Introductie",explore:"Verkennen",collectibles:"Collecties",activities:"Activiteiten","area-guide":"Gebiedsgids",challenges:"Uitdagingen",trophies:"Trofeeën",progress:"Voortgang",journal:"Fotodagboek"})[page];for(const [id,node] of Object.entries(views))node.hidden=id!==page;nav.querySelectorAll('button').forEach(b=>{if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});if(!nav.querySelector('[aria-current=page]'))moreButton.setAttribute('aria-current','page');
 more.querySelectorAll('[data-page]').forEach(button=>{
  if(button.dataset.page===page)button.setAttribute('aria-current','page');
  else button.removeAttribute('aria-current');
 });
 if(page==='explore')renderExplore();if(page==='area-guide')renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();if(page==='challenges')renderChallenges();if(page==='trophies')renderTrophies();if(page==='progress')renderOverview();
 const saved=viewScroll.get(page);
 if(previous!==page&&saved)for(const [key,list] of viewLists(views[page]))list.scrollTop=saved.lists.get(key)??0;
 if(previous!==page)window.scrollTo({top:saved?.top??0,behavior:'instant'});
 }
 document.addEventListener('click',e=>{const target=e.target.closest('[data-page]');if(target){e.preventDefault();go(target.dataset.page)}});
 document.querySelector('.brand').onclick=e=>{e.preventDefault();go('start')};
 const chapterButton=document.createElement('button');chapterButton.type='button';chapterButton.className='quiet global-chapter';document.querySelector('.top').append(chapterButton);
 const modalClose='<button type="button" class="modal-close" data-modal-close aria-label="Sluiten">×</button>';
 document.addEventListener('click',event=>event.target.closest('[data-modal-close]')?.closest('dialog')?.close());
 const searchDialog=document.querySelector('#app-search');
 const searchInput=searchDialog.querySelector('input[type="search"]');
 const searchOpenOnly=searchDialog.querySelector('#search-open-only');
 const searchResults=searchDialog.querySelector('#app-search-results');
 const searchStatus=searchDialog.querySelector('#app-search-status');
 function searchItemDone(item,found){
  if(item.medal||meditationCharacters.has(item.id))return activityDone(item,found);
  return guideCheckDone(item,item.id,found)&&(!item.kentonSet||found.has(kentonId(item)));
 }
 function renderSearch(keepView=false){
  const query=searchInput.value.trim();
  if(!query){activeSearchMap=null;searchResults.replaceChildren();searchStatus.textContent='';return;}
  const found=new Set(checked());
  const complete=new Set([...found,...automaticChallenges(found)]);
  const ranked=core.searchRecords(searchRows,query);
  const matches=searchOpenOnly.checked?ranked.filter(item=>!searchItemDone(item,complete)):ranked;
  const items=matches.slice(0,40);
  searchStatus.textContent=matches.length>items.length?`${items.length} van ${matches.length} resultaten. Zoek specifieker voor de rest.`
   :matches.length?`${matches.length} ${matches.length===1?'resultaat':'resultaten'}`
    :ranked.length?'Geen openstaande resultaten.':'Geen resultaten voor dit hoofdstuk.';
  searchItems=new Map(items.map(item=>[item.id,item]));
  const renderCard=item=>{
   const targets=searchMapTargets(item);
   const mapControls=targets.length?`<div class="search-map-options">${targets.map(({region,key,label})=>{
    const location=label===guideRegionNames[region]?label:`${label} · ${guideRegionNames[region]}`;
    return `<button type="button" class="quiet search-map-button" data-search-map-region="${esc(region)}" data-search-map-key="${esc(key)}" aria-expanded="false">Toon op kaart · ${esc(location)}</button>`;
   }).join('')}</div><div class="search-map-preview" hidden></div>`:'';
   return guideCard(item,found,false,true,mapControls);
  };
  if(keepView){
   const scrollTop=searchResults.scrollTop;
   const focused=document.activeElement;
   for(const card of [...searchResults.children]){
    if(!searchItems.has(card.dataset.searchItem))card.remove();
   }
   let next=searchResults.firstElementChild;
   for(const item of items){
    if(next?.dataset.searchItem===item.id)next=next.nextElementSibling;
    else if(next)next.insertAdjacentHTML('beforebegin',renderCard(item));
    else searchResults.insertAdjacentHTML('beforeend',renderCard(item));
   }
   if(activeSearchMap&&!searchResults.contains(activeSearchMap.button))activeSearchMap=null;
   searchResults.scrollTop=scrollTop;
   if(focused&&!focused.isConnected)searchOpenOnly.focus({preventScroll:true});
  }else{
   activeSearchMap=null;
   searchResults.innerHTML=items.map(renderCard).join('');
   searchResults.scrollTop=0;
  }
  syncSearchChecks();
 }
 let searchRows=[],searchItems=new Map(),activeSearchMap=null;
 function syncSearchChecks(){
  const found=new Set(checked());
  const automatic=automaticChallenges(found);
  for(const card of searchResults.querySelectorAll('[data-search-item]')){
   const item=searchItems.get(card.dataset.searchItem);
   for(const input of card.querySelectorAll('[data-guide-check]')){
    const key=input.dataset.guideCheck;
    input.disabled=automatic.has(key)||Boolean(item.garageAutomatic);
    input.checked=automatic.has(key)||guideCheckDone(item,key,found);
   }
   if(item.garageRequires)card.querySelector('[data-garage-progress]').textContent=garageProgress(item,found)+(item.garageAutomatic?' · Automatisch afgevinkt':'');
   for(const input of card.querySelectorAll('[data-guide-medal]')){
    input.checked=model.medals?.[item.id]===input.value;
   }
  }
 }
 searchResults.addEventListener('change',event=>{
  if(!saveGuideProgress(event.target))return;
  if(searchOpenOnly.checked)renderSearch(true);
  else syncSearchChecks();
  window.ExplorerApp.refresh();
 });
 searchResults.addEventListener('click',event=>{
  const openGuide=event.target.closest('[data-search-map-open]');
  if(openGuide&&activeSearchMap){
   const {region,key}=activeSearchMap;
   searchDialog.close();
   guideArea=region;
   guideTrail=guideTrailTo(region,key);
   go('area-guide');
   const map=guideResults.querySelector('.guide-map-stage')||guideResults;
   map.scrollIntoView({block:'start',behavior:'instant'});
   guideResults.querySelector('[data-guide-back]')?.focus({preventScroll:true});
   return;
  }
  const button=event.target.closest('[data-search-map-region]');
  if(!button)return;
  const previous=activeSearchMap;
  if(previous){
   previous.button.setAttribute('aria-expanded','false');
   previous.preview.hidden=true;
   previous.preview.replaceChildren();
   activeSearchMap=null;
   if(previous.button===button)return;
  }
  const {searchMapRegion:region,searchMapKey:key}=button.dataset;
  const area=areas.find(candidate=>candidate.id===region);
  const trail=guideTrailTo(region,key);
  const node=trail.at(-1);
  const preview=button.closest('article').querySelector('.search-map-preview');
  const map=guideLayerMap(area,node?[node]:[],()=>0,node,trail,guideBranches[region])
   .replaceAll('guide-layer-grid','search-preview-grid');
  const label=[area.name,...trail.map(entry=>entry.name)].filter((name,i,names)=>name!==names[i-1]).join(' › ');
  preview.innerHTML=`<figure><div inert aria-hidden="true">${map}</div><figcaption>${esc(label)}</figcaption></figure>
   <button type="button" class="quiet" data-search-map-open>Open in Gebiedsgids</button>`;
  preview.hidden=false;
  button.setAttribute('aria-expanded','true');
  activeSearchMap={button,preview,region,key};
 });

 searchInput.addEventListener('input',()=>renderSearch());
 searchOpenOnly.addEventListener('change',()=>renderSearch());
 document.querySelector('#open-app-search').onclick=()=>{
  searchRows=core.visible([...records(),...activityRecords,...trusted.filter(item=>item.collection==='Uitdagingen')],model.chapter)
   .filter(item=>!item.referenceOnly&&!item.meditationParent&&(!item.readingId||item.readingId===item.id))
   .map(item=>{
    const location=item.mapLayers?.length?item.mapLayers.join(' › '):areas.find(area=>area.id===item.area)?.name;
    const searchContext=[item.collection||item.series||types.find(type=>type.id===item.category)?.name,location].filter(Boolean).join(' · ');
    const extraRegions=[item.extraArea,...(item.additionalAreas||[])];
    const searchLocations=[...(item.extraMapRoutes||[]).flat(),...areas.filter(area=>extraRegions.includes(area.id)).map(area=>area.name)].join(' ');
    return {...item,searchContext,searchLocations};
   });
  renderSearch();
  searchDialog.showModal();
  searchInput.focus();
 };
 const chapterDialog=document.createElement('dialog');chapterDialog.id='global-chapter-dialog';chapterDialog.setAttribute('aria-labelledby','global-chapter-title');document.body.append(chapterDialog);
 let pendingChapter=model.chapter;
 function syncChapterSlider(){chapterButton.textContent=chapterLabel(model.chapter)+' ▾';}
 function applyChapter(complete){if(complete)model.checked=[...new Set([...model.checked,...core.previousMissionIds(exploreRecords(),pendingChapter)])];model.chapter=pendingChapter;persist();syncChapterSlider();chapterDialog.close();window.ExplorerApp.refresh();}
 function openChapter(){if(chapterDialog.open)return;pendingChapter=model.chapter;chapterDialog.innerHTML=`${modalClose}<p class="eyebrow">VERHAALVOORTGANG</p><h2 id="global-chapter-title">Waar ben je in het verhaal?</h2><p>Kies waar je bent gebleven.</p><div class="global-chapter-options" role="group" aria-label="Hoofdstuk of verhaal afgerond">${Array.from({length:lastChapter},(_,i)=>`<button type="button" class="quiet" data-chapter="${i+1}" aria-pressed="${i+1===pendingChapter}">${i+1}</button>`).join('')}<button type="button" class="quiet" data-chapter="${afterStory}" aria-pressed="${pendingChapter===afterStory}">Verhaal afgerond</button></div><button type="button" class="primary" data-continue>Verder spelen</button>`;
 chapterDialog.querySelectorAll('[data-chapter]').forEach(btn=>btn.onclick=()=>{pendingChapter=Number(btn.dataset.chapter);chapterDialog.querySelectorAll('[data-chapter]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.chapter)===pendingChapter)))});
 chapterDialog.querySelector('[data-continue]').onclick=()=>{if(pendingChapter<=model.chapter||pendingChapter===afterStory){applyChapter(false);return;}const count=core.previousMissionIds(exploreRecords(),pendingChapter).filter(id=>!checked().includes(id)).length;chapterDialog.innerHTML=`${modalClose}<h2 id="global-chapter-title">Verhaalvoortgang bijwerken?</h2><p>Hoofdstuk ${pendingChapter}: wil je alle hoofdmissies uit hoofdstuk 1 t/m ${pendingChapter-1} afvinken? (${count} nog open.)</p><p>Zijmissies, collectibles en activiteiten blijven ongewijzigd.</p><div class="global-chapter-actions"><button class="primary" data-yes>Ja, hoofdmissies afvinken</button><button class="quiet" data-no>Nee, alleen hoofdstuk wijzigen</button></div>`;chapterDialog.querySelector('[data-yes]').onclick=()=>applyChapter(true);chapterDialog.querySelector('[data-no]').onclick=()=>applyChapter(false);};chapterDialog.showModal();}
 chapterButton.onclick=openChapter;
 model.chapter=Math.min(model.chapter,afterStory);syncChapterSlider();
 window.leonidaStartupReady.then(ready=>{if(ready)openChapter()});
 function selectArea(id){if(!areas.some(a=>a.id===id))return;model.area=id;persist();renderExplore();}
 explore.addEventListener('click',e=>{const area=e.target.closest('[data-area]');if(area)selectArea(area.dataset.area)});
 explore.querySelectorAll('.map-region').forEach(p=>p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectArea(p.dataset.area)}}));
 function itemRow(item,showLocation=false){const row=document.createElement('div');row.className='explore-item';row.innerHTML=`<label class="task"><input type="checkbox" data-record="${esc(item.id)}" ${item.garageAutomatic?'disabled':''} ${checked().includes(item.id)?'checked':''}><span>${item.locationType==='illegal-operation'?'<em class="robbery-tag">● Gele overvallocatie</em>':''}<b>${esc(item.title)}</b>${sourceEvidence(item)}${item.unlockUncertain?'<small class="unlock-uncertain"><span aria-hidden="true">!</span> Beschikbaarheid per hoofdstuk onzeker</small>':''}<small>${esc(item.detail)}${item.mapLabel?'<br><span class="unlock-condition">Op de kaart: '+esc(item.mapLabel)+'</span>':''}${item.condition?'<br><span class="unlock-condition">Voorwaarde: '+esc(item.condition)+'</span>':''}${item.availableUntilChapter?'<br><span class="expiry-condition">Alleen t/m hoofdstuk '+item.availableUntilChapter+'</span>':''}${!item.unlockUncertain&&item.availabilityBasis?.startsWith('afgeleid')?'<br><span class="unlock-condition">Indeling: '+esc(item.availabilityBasis)+'.</span>':''}</small></span></label><div class="item-meta">${item.locationType==='mission-loot'?'Missiegebonden buit · ':item.locationType==='safe'?'Losse kluis · ':item.locationType==='bank-job'||item.locationType==='bank-vault'?'Bankoverval · ':''}${item.type==='verified'?'Gidsbron: '+esc(item.sourceName||'bronlink'):'Persoonlijke opdracht'}${item.sourceNote?' · Bronnotitie: '+esc(item.sourceNote):''}${item.source?` · <a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">Bron ↗</a>`:''}</div><button type="button" class="quiet" data-note="${esc(item.id)}">Opmerking</button><button type="button" class="quiet" data-photo="${esc(item.id)}">Foto toevoegen</button><textarea class="item-note" aria-label="Opmerking bij ${esc(item.title)}" maxlength="3000" hidden></textarea>`;const textarea=row.querySelector('textarea');textarea.value=model.notes[item.id]||'';textarea.oninput=()=>{model.notes[item.id]=textarea.value;persist()};row.querySelector('[data-note]').onclick=()=>{textarea.hidden=!textarea.hidden;if(!textarea.hidden)textarea.focus()};row.querySelector('[data-photo]').onclick=()=>{go('journal');const title=document.querySelector('#photo-title'),category=document.querySelector('#photo-category');title.value=item.title.slice(0,100);category.value=item.area||item.extraArea||model.area||'';document.querySelector('#photo-note').value=(model.notes[item.id]||'').slice(0,2000);window.leonidaPhotoContext=item.id;title.focus()};if(showLocation||item.locationType==='illegal-operation'){const location=document.createElement('p');location.className='mission-location';location.textContent=(item.unlockUncertain?'Hoofdstuk onbekend':item.id==='guide-mission-prologue'?'Proloog':(item.availabilityBasis?.startsWith('afgeleid')?'In app bij hoofdstuk ':'Vanaf hoofdstuk ')+item.chapter)+' · '+(item.sourceLocation||areas.find(a=>a.id===item.area)?.name||'Algemene opdracht')+(item.area||isLocationIndependent(item)?'':' · kaartgebied nog niet bevestigd');row.prepend(location)}
  row.querySelector('.task').insertAdjacentHTML('afterend',picturePreview(item));
  return row;
 }
 const styleCollections=new Set(['Tijdschriftstijlen Jason en Lucia','Tijdschrifttatoeages','Luxe horloges']);
 const styleRecords=trusted.filter(item=>styleCollections.has(item.collection)&&!item.referenceOnly&&item.id!=='guide-watch-crowex-bobby'&&item.id!=='guide-style-midas');
 const standardWeapons=trusted.filter(item=>item.locationType==='standard-weapon');
 function renderStandardWeapons(opened){
  const details=document.createElement('details');
  details.className='explore-category mission-overview';
  details.dataset.missionKind='standard-weapons';
  details.open=opened.has('standard-weapons');
  details.innerHTML='<summary><strong>Standaardwapens · Wapens &amp; uitrusting</strong></summary><p class="scope-note"><strong>Expanded-wapenwinkels</strong> · Big Shots (oostelijk Hamlet), Woodhatch (Capri), Phil’s Ammu-Nation (Southside), Black Eagle (Balsero), Iron &amp; Oak (Stockyard) en Prestige Firearms (noordelijk Ocean Beach). De voorraad groeit door wapens te kopen en bij sommige wapens door verhaalvoortgang. <a href="https://www.gta-companion.com/ammu-nation-locations/woodhatch" target="_blank" rel="noopener noreferrer">Winkelassortiment</a></p><div class="explore-items"></div>';
  const list=details.querySelector('.explore-items');
  for(const group of ['Vuurwapens','Slagwapens','Explosieven']){
   const heading=document.createElement('h3');heading.className='list-chapter-heading';heading.textContent=group;list.append(heading);
   for(const item of standardWeapons.filter(item=>item.weaponGroup===group))list.append(itemRow(item,true));
  }
  missionHub.append(details);
 }
 function renderMissionHub(all){
  const opened=new Set([...missionHub.querySelectorAll('details[open]')].map(d=>d.dataset.missionKind));missionHub.replaceChildren();renderStandardWeapons(opened);
  for(const [kind,title] of [['missions','Hoofdmissies in alle gebieden'],['sidequests','Zijmissies in alle gebieden'],['loot','Overvallen & lootlocaties in alle gebieden']]){
   const visible=core.visible(core.category(all,kind),model.chapter).sort(storySort),details=document.createElement('details');details.className='explore-category mission-overview';details.dataset.missionKind=kind;details.open=opened.has(kind);details.innerHTML=`<summary><strong>${title}</strong><span class="mission-visible-count category-count">${visible.length} zichtbaar</span></summary><p class="mission-explanation">${model.chapter===afterStory?'Onderdelen die je na het verhaal nog kunt doen':'Alles tot en met hoofdstuk '+model.chapter}, los van je gebiedskeuze. Startvoorwaarden staan bij elk punt. ${kind==='missions'?'Inclusief kleinere verhaal- en wachttaken: het aantal kan afwijken van Story Recap. De proloog staat bij hoofdstuk 1.':kind==='loot'?'De gele locaties zijn Illegal Operations: vink een locatie af wanneer je de Key Valuables op de spelkaart hebt verzameld. De app bevat alle 39 standaardlocaties. Een rood uitroepteken betekent dat de beschikbaarheid per hoofdstuk onzeker is. Missiegebonden buit en losse kluizen zijn apart gemarkeerd. Stick Ups staan bij Activiteiten.':'Sommige uitnodigingen verschijnen pas na een bericht of wisseling van personage.'} Hoofdstuk-exclusieve verlopen punten blijven in je voortgang bewaard.</p><div class="explore-items"></div>`;
   const list=details.querySelector('.explore-items');if(!visible.length){const empty=document.createElement('p');empty.className='scope-note';empty.textContent='Nog geen onderdelen vastgelegd voor deze hoofdstukkeuze.';list.append(empty)}let lastChapter=null;for(const item of visible){if(lastChapter!==item.chapter){const heading=document.createElement('h3');heading.className='list-chapter-heading';heading.textContent=(item.availabilityBasis?.startsWith('afgeleid')?'In app bij hoofdstuk ':'Vanaf hoofdstuk ')+item.chapter;list.append(heading);lastChapter=item.chapter}list.append(itemRow(item,true));}missionHub.append(details);
  }
 }
 function renderExplore(){
  const all=exploreRecords();renderMissionHub(all);explore.querySelector('#chapter-stats').innerHTML=meter(core.chapter(all,model.chapter),chapterLabel(model.chapter))+`<small>Eenmalig aan dit hoofdstuk toegewezen, inclusief vastgelegde hoofdmissies.</small>`;
  explore.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.area===model.area)));
  const target=explore.querySelector('#chosen-area'),area=areas.find(a=>a.id===model.area);if(!area){target.innerHTML=chooseAreaPrompt;return}target.style.setProperty('--area-color',area.color);
  const areaItems=all.filter(item=>inArea(item,area.id)),visible=core.visible(areaItems,model.chapter),p=core.progress(areaItems,checked());
  const opened=new Set([...target.querySelectorAll('details[open]')].map(d=>d.dataset.category));
  target.innerHTML=`<header class="area-header"><div class="area-icon">${icon(area)}</div><div><p class="eyebrow">JOUW GEKOZEN GEBIED</p><h2>${esc(area.name)}</h2><p>${esc(area.description)}</p><div class="area-meter"><div class="meter-label"><span>Gebied · alle hoofdstukken</span><strong>${progressValue(p)}</strong></div><div class="neutral-track"><div style="width:${p.percent??0}%"></div></div></div></div></header><p class="source-notice">Hoofdstuk 1 t/m 5. Verzamelobjecten en activiteiten staan in hun eigen tabs. Binnen een hoofdstuk kunnen extra missievoorwaarden gelden; die staan bij het onderdeel.</p><div class="explore-list"></div><div class="explorer-tools"><button type="button" id="add-discovery" class="primary small">+ Eigen ontdekking</button><button type="button" class="quiet" data-page="progress">Alle voortgang bekijken ↗</button></div><p class="scope-note">Gebieds- en categorietotalen tellen alle vastgelegde hoofdstukken mee. Namen en details van latere onderdelen blijven verborgen.</p>`;
  const list=target.querySelector('.explore-list');let groups=0;
  for(const type of exploreTypes){const items=core.category(visible,type.id).sort(storySort);if(!items.length)continue;groups++;const details=document.createElement('details');details.className='explore-category';details.dataset.category=type.id;details.open=opened.has(type.id);details.innerHTML=`<summary><strong>${esc(type.name)}</strong>${meter(core.category(all,type.id),'Alle gebieden',true)}</summary><div class="explore-items"></div>`;
   for(const item of items)details.querySelector('.explore-items').append(itemRow(item));list.append(details)}
  if(!groups)list.innerHTML='<p class="no-items">Nog geen ontdekkingen vastgelegd voor dit gebied en hoofdstuk. Je kunt alvast een eigen vondst toevoegen.</p>';
  target.querySelector('#add-discovery').onclick=()=>openEditor(area.id);
 }
 function refreshExploreChecks(){
  const all=exploreRecords(), selected=checked();
  const done=new Set(selected);
  for(const checkbox of explore.querySelectorAll('[data-record]'))checkbox.checked=done.has(checkbox.dataset.record);
  explore.querySelector('#chapter-stats').innerHTML=meter(core.chapter(all,model.chapter),chapterLabel(model.chapter))+
   '<small>Eenmalig aan dit hoofdstuk toegewezen, inclusief vastgelegde hoofdmissies.</small>';
  const areaMeter=explore.querySelector('.area-meter');
  if(areaMeter){
   const areaItems=all.filter(item=>inArea(item,model.area));
   const p=core.progress(areaItems,selected);
   areaMeter.querySelector('strong').textContent=progressValue(p);
   areaMeter.querySelector('.neutral-track div').style.width=(p.percent??0)+'%';
  }
  for(const details of explore.querySelectorAll('details[data-category]')){
   const p=core.progress(core.category(all,details.dataset.category),selected);
   details.querySelector('.mini-progress strong').textContent=progressValue(p);
   details.querySelector('.mini-progress .neutral-track div').style.width=(p.percent??0)+'%';
  }
 }
 explore.addEventListener('change',e=>{
  if(!e.target.matches('[data-record]'))return;
  const id=e.target.dataset.record,on=e.target.checked;
  if(automaticGarageIds.has(id))return;
  if(ids.has(id)){
   state.checked=on?[...new Set([...state.checked,id])]:state.checked.filter(x=>x!==id);
   save();baseUpdate();
  }else{
   model.checked=on?[...new Set([...model.checked,id])]:model.checked.filter(x=>x!==id);
   persist();
  }
  refreshExploreChecks();
 });
 const salesLabels={drugs:'Drugs',jewelry:'Juwelen',bills:'Gemarkeerde biljetten',vehicles:'Voertuigen'};
 const dollars=new Intl.NumberFormat('nl-NL',{style:'currency',currency:'USD',currencyDisplay:'narrowSymbol',maximumFractionDigits:0});
 // Alleen expliciet onderbouwde individuele taken. Verzamelopdrachten en hun subtaken kunnen overlappen.
 const optionalMissionIds=new Set([
  'guide-side-get-shirleys-rum',
  'guide-side-steal-the-scooter',
  'guide-side-catch-a-bigger-fish',
  'guide-side-search-for-the-skunk-ape',
  'guide-side-search-for-tree-effigies-locations',
  'guide-side-help-kirk-find-mr-mangrove',
  'guide-side-kyle',
  'guide-side-collect-chemicals-for-kyle',
  'guide-side-buddy-check-on-kyle',
  'guide-side-gellhorn-missing-tourists',
  'guide-side-gellhorn-return-trophy-room',
  'guide-side-bret',
  'guide-side-thrillbillies',
  'guide-side-twist-wrist-smash-grab-join-billy-on-a-job',
  'guide-side-mall-rats',
  'guide-side-the-impaler',
  'guide-side-hometown-heroes',
  'guide-side-pay-the-cellerica-fee',
  'guide-side-peach-join-the-cellerica-initiation',
  'guide-side-read-the-label-retrieve-the-cellerica-van',
  'guide-side-puff-puff-pass-meet-at-the-warehouse',
  'guide-side-ch4-thats-where-the-money-is',
  'guide-side-ch4-attend-eddie-acostas-party',
  'guide-side-ch4-this-is-a-free-call-from',
  'guide-side-the-last-mile-passing-the-torch',
  'guide-side-the-last-mile-backseat-pilot',
  'guide-side-petes-deliveries-southpoint-airfield',
  'guide-side-petes-deliveries-avery-allen-co',
  'guide-side-deliver-packages',
  'guide-side-audit-check-in-with-kenton',
  'guide-side-audit-maritime-dispute',
  'guide-side-audit-delivery-day',
  'guide-side-audit-collect-the-tempesta',
  'guide-side-audit-retest-freddies',
  'guide-side-audit-bring-out-the-chimp',
  'guide-side-audit-sisters-of-the-sea',
  'guide-side-audit-twin-flames',
  'guide-side-audit-dodo-rise',
  'guide-side-audit-scarlet-sun',
  'guide-side-audit-get-lucias-clothes','guide-side-audit-dale-mamba','guide-side-audit-mansion-thrax',
  'guide-side-join-a-street-race','guide-side-bumper-to-bumper-mentor-yago',
  'guide-side-race-against-yago','guide-side-brother-to-brother-back-up-yago',
  'guide-side-the-unknown-stuntman','guide-side-audit-trial-by-tire','guide-side-audit-quit-your-job',
  'guide-side-audit-catching-a-whale','guide-side-audit-the-audacity-attend'
 ]);
 const optionalTasks=core.unique(trusted.filter(item=>item.optionalTask||optionalMissionIds.has(item.id)||item.meditationParent||
  (item.collection==='Meditaties'&&!meditationCharacters.has(item.id))));
 function saleStatus(key){
  const value=model.sales?.[key]??0,goal=core.saleGoals[key];
  return dollars.format(value)+' / '+dollars.format(goal)+(value>=goal?' · Behaald':' · Nog '+dollars.format(goal-value));
 }
 const gameGoalGroups=[["Verhaal en taken",[["Hoofdverhaal",1,"story"],["Optionele taken",100,"optional"],["Bendeoperaties",39,"gangs"],["Bankovervallen",22,"banks"],["Payday Loan Jobs",7,"payday"],["Smash ’N’ Grabs",34,"smash"],["Stick Ups",50,"stickups"],["Drugs verkocht",100000,"drugs"],["Juwelen verkocht",100000,"jewelry"],["Gemarkeerde biljetten verkocht",250000,"bills"],["Kluizen",8,"vaults"],["Voertuigen verkocht",200000,"vehicles"]]],["Verkenning en activiteiten",[["Kenton-sets",5,"kenton"],["Kaartseries",15,"cardsets"],["WAiNK-scans",100,"waink"],["Onderwatervondsten",33,"dives"],["Tijdschriften, boeken en strips",30,"reading"],["Meditaties",15,"meditations"],["Flamingo’s",100,"flamingos"],["Unieke afspeellijsten",2,"playlists"],["Ontdekte stijlen",70,"styles"],["Unieke races",30,"races"],["Race-uitdagingen met goud",10,"raceGold"],["Schietuitdagingen met goud",42,"rangeGold"],["Arcadegames",4,"arcade"],["Pooltegenstanders",5,"pool"],["Minigolflocaties",2,"golf"],["Basketbalringen",90,"hoops"],["Droneproeven",42,"drones"],["Stunts",300,"stunts"],["Uitdagingen",70,"challenges"],["Bret’s Target Decks",15,"bret"]]],["Ontdekkingen",[["Voertuigbasismodellen",200,"baseVehicles"],["Standaardwapens",50,"weapons"],["Dieren",100,"animals"]]]];
 const wainkCollections=new Set(['WAiNK-bezienswaardigheden','WAiNK-curiositeiten','WAiNK-sculpturen','NoFlusher-tags','PeeWee-billboards']);
 const wainkScans=trusted.filter(item=>!item.referenceOnly&&wainkCollections.has(item.collection));
 const underwaterDiscoveries=trusted.filter(item=>!item.referenceOnly&&item.collection==='Duikplekken en schatten'&&
  !['excel-dive-a15788fa43ad4077fac8','excel-dive-7069022c3e0f6d10b4ed'].includes(item.id));
 function collectibleGoal(selection,found){
  let title,rows,total,goal;
  if(wainkCollections.has(selection)){
   [title,rows,total,goal]=['WAiNK-scans',wainkScans,108,100];
  }else if(selection==='Duikplekken en schatten'){
   [title,rows,total,goal]=['Onderwatervondsten',underwaterDiscoveries,33,33];
   const kenton=collectibleGoalRow('Kenton-sets',kentonCount(found),7,5);
   return collectibleGoalRow(title,core.progress(rows,found).done,total,goal)+kenton;
  }else if(['Tijdschriften, boeken en strips','Boekenruil'].includes(selection)){
   return collectibleGoalRow('Unieke gelezen titels',readingCount(found),34,30);
  }else if(selection==='Unieke afspeellijsten'){
   return collectibleGoalRow('Unieke afspeellijsten',playlistCount(found),2,2);
  }else if(styleCollections.has(selection)){
   return collectibleGoalRow('Ontdekte stijlen',core.progress(styleRecords,found).done,79,70);
  }else if(selection===flamingoCollection){
   [title,rows,total,goal]=['Flamingo’s',trusted.filter(item=>collectionOf(item)===selection&&!item.referenceOnly),125,100];
  }else if(trusted.some(item=>item.series&&collectionOf(item)===selection)){
   const cards=trusted.filter(item=>item.series&&!item.referenceOnly);
   const sets=new Map();
   for(const item of cards){
    if(!sets.has(item.series))sets.set(item.series,[]);
    sets.get(item.series).push(item);
   }
   const done=[...sets.values()].filter(set=>set.every(item=>found.has(item.id))).length;
   return collectibleGoalRow('Complete kaartseries',done,18,15);
  }else return '';
  return collectibleGoalRow(title,core.progress(rows,found).done,total,goal);
 }
 function collectibleGoalRow(title,done,total,goal){
  return `<div class="progress-row"><div class="meter-label"><span>${esc(title)} · alle gebieden</span><strong>${progressCount(done,total)}</strong></div>${goalTrack(title,done,total,goal)}<small>Voor 100% in het spel: ${goal} van ${total}</small></div>`;
 }
 const kentonId=item=>item.id+'-kenton';
 const kentonSites=trusted.filter(item=>item.kentonSet);
 const readingItems=trusted.filter(item=>item.readingId);
 const playlistItems=trusted.filter(item=>item.playlist);
 function kentonCount(found){
  const done=new Set(found);
  return new Set(kentonSites.filter(item=>!item.referenceOnly&&done.has(kentonId(item))).map(item=>item.kentonSet)).size;
 }
 function readingCount(found){
  const done=new Set(found);
  return new Set(readingItems.filter(item=>done.has(item.id)).map(item=>item.readingId)).size;
 }
 function playlistCount(found){
  const done=new Set(found);
  const groups=new Set(playlistItems.map(item=>item.playlist));
  return [...groups].filter(group=>playlistItems.filter(item=>item.playlist===group).every(item=>done.has(item.id))).length;
 }
 function gameCompletionCounts(){
  const found=checked();
  const completed=new Set(found);
  const rows=trusted.filter(item=>!item.referenceOnly);
  const amount=predicate=>core.progress(rows.filter(predicate),found).done;
  const collection=name=>amount(item=>item.collection===name);
  const gold=name=>amount(item=>item.collection===name&&model.medals?.[item.id]==='gold');
  const sets=new Map();
  for(const item of rows.filter(item=>item.series)){
   if(!sets.has(item.series))sets.set(item.series,[]);
   sets.get(item.series).push(item.id);
  }
  return {
   kenton:kentonCount(found),reading:readingCount(found),playlists:playlistCount(found),
   styles:core.progress(styleRecords,found).done,weapons:core.progress(standardWeapons,found).done,
   baseVehicles:registrationsDone(activityRecords,completed,"vehicleGameId"),animals:registrationsDone(activityRecords,completed,"animalGameId"),
   story:Number(completed.has('guide-mission-ch5-the-end-of-the-road')),
   optional:core.progress(optionalTasks,found).done,
   gangs:amount(item=>item.locationType==='illegal-operation'),
   banks:amount(item=>['bank-job','bank-vault'].includes(item.locationType)),
   payday:amount(item=>item.locationType==='payday-loan'),
   smash:amount(item=>item.locationType==='smash-grab'),
   stickups:amount(isCountedStickUp),
   vaults:amount(item=>item.locationType==='bank-vault'),
   cardsets:[...sets.values()].filter(ids=>ids.every(id=>completed.has(id))).length,
   waink:core.progress(wainkScans,found).done,
   dives:core.progress(underwaterDiscoveries,found).done,
   meditations:core.progress(rows.filter(item=>item.collection==='Meditaties'&&!meditationCharacters.has(item.id)||item.meditationParent),found).done,
   flamingos:collection(flamingoCollection),
   races:collection('Gewone races'),raceGold:gold('Race-uitdagingen'),rangeGold:gold('Schietuitdagingen'),
   arcade:collection('Arcadegames'),pool:collection('Pooltegenstanders'),golf:collection('Minigolf'),
   hoops:collection('Basketbalringen'),drones:collection('Top Fun-droneproeven'),
   stunts:amount(item=>stuntCollections.has(item.collection)),bret:collection('Jachtopdrachten van Bret'),
   challenges:core.progress(challengeRows,[...found,...automaticChallenges(found)]).done,
   ...Object.fromEntries(Object.keys(core.saleGoals).map(key=>[key,model.sales?.[key]??0]))
  };
 }
 const trophyRows=trusted.filter(item=>item.category==='trophies');
 const trophyLinks={'trophy-07':['story',1],'trophy-14':['all',35],'trophy-15':['stunts',250],
  'trophy-17':['rangeGold',42],'trophy-19':['races',20],'trophy-30':['cardsets',3],
  'trophy-31':['waink',100],'trophy-32':['challenges',50],'trophy-52':['bills',250000]};
 const trophyGrades={Bronze:'Brons',Silver:'Zilver',Gold:'Goud',Platinum:'Platina'};
 const trophySymbols={
  cup:'M7 4h10v5a5 5 0 0 1-10 0V4Zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 2v6m-4 0h8',
  diamond:'m3 9 4-5h10l4 5-9 11-9-11Zm0 0h18M9 9l3 11 3-11M7 4l2 5 3-5 3 5 2-5',
  star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z'
 };
 const trophyImageSources={
  playstation:'https://www.exophase.com/game/grand-theft-auto-vi-psn/trophies/',
  xbox:'https://www.exophase.com/game/grand-theft-auto-vi-xbox/achievements/'
 };
 let trophyPlatform='playstation';
 trophies.addEventListener('error',event=>{
  if(event.target.matches('img.trophy-art'))event.target.hidden=true;
 },true);
 function renderTrophies(){
  const found=new Set(checked()),counts=gameCompletionCounts();
  counts.all=gameGoalGroups.flatMap(([,rows])=>rows).filter(([,minimum,key])=>counts[key]>=minimum).length;
  const auto=new Set(trophyRows.filter(item=>{
   const goal=trophyLinks[item.id];
   return goal&&counts[goal[0]]>=goal[1];
  }).map(item=>item.id));
  if(found.has('guide-side-catch-a-bigger-fish'))auto.add('trophy-20');
  if(trophyRows.slice(1).every(item=>found.has(item.id)||auto.has(item.id)))auto.add(trophyRows[0].id);
  const done=trophyRows.filter(item=>found.has(item.id)||auto.has(item.id)).length;
  trophies.innerHTML=`
   <header class="page-heading page-heading--activities"><p class="eyebrow">PLAYSTATION &amp; XBOX</p><h1>Trofeeën</h1></header>
   <div class="collect-controls">
    <label>Platform <select data-trophy-platform><option value="playstation">PlayStation 5</option><option value="xbox">Xbox Series X|S</option></select></label>
   </div>
   <div class="activity-progress">
    <div class="progress-row">
     <div class="meter-label" aria-live="polite"><span>Behaald</span><strong>${progressCount(done,trophyRows.length)}</strong></div>
    <div class="neutral-track" role="progressbar" aria-label="Trofeeën en achievements" aria-valuemin="0" aria-valuenow="${done}" aria-valuemax="${trophyRows.length}"><div style="width:${100*done/trophyRows.length}%"></div></div>
    </div>
   </div>
   <div id="trophy-list" tabindex="0" role="region" aria-label="Trofeeën en achievements">${trophyRows.map(item=>{
    const tracked=auto.has(item.id),goal=trophyLinks[item.id];
    const artwork=window.EXPLORER_TROPHY_ART?.[item.id]?.[trophyPlatform];
    const grade=trophyPlatform==='xbox'?(item.grade==='Platinum'?'Mythic':'Achievement'):trophyGrades[item.grade];
    const badge=trophyPlatform==='xbox'?(item.grade==='Platinum'?'mythic':'achievement'):item.grade.toLowerCase();
    const symbol=badge==='achievement'?'star':['platinum','mythic'].includes(badge)?'diamond':'cup';
    return `<article class="corker-card"><label class="task"><input type="checkbox" data-trophy-id="${item.id}" ${tracked||found.has(item.id)?'checked':''} ${tracked?'disabled':''}>
     ${artwork?`<img class="trophy-art" src="${esc(artwork)}" width="48" height="48" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}
     <span><b>${esc(item.title)}</b><small class="trophy-grade trophy-grade--${badge}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${trophySymbols[symbol]}"/></svg>${esc(grade)}</small><small>${esc(item.detail)}</small>
     ${goal?`<small>Voortgang in app: ${Math.min(counts[goal[0]],goal[1])} / ${goal[1]}</small>`:''}
     ${tracked?'<small>Automatisch behaald via je voortgang</small>':''}</span></label>
     <details><summary class="item-disclosure">Bron</summary><a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">Open de trofeeëngids</a><p><a href="${trophyImageSources[trophyPlatform]}" target="_blank" rel="noopener noreferrer">Afbeeldingen via Exophase</a></p></details></article>`;
   }).join('')}</div>`;
  const platform=trophies.querySelector('[data-trophy-platform]');
  platform.value=trophyPlatform;
  makeDownwardPicker(platform);
 }
 trophies.addEventListener('change',event=>{
  const input=event.target;
  if(input.matches('[data-trophy-platform]'))trophyPlatform=input.value;
  else if(input.dataset.trophyId){
   const id=input.dataset.trophyId;
   model.checked=input.checked?[...new Set([...model.checked,id])]:model.checked.filter(value=>value!==id);
   persist();
  }else return;
  const top=window.scrollY,listTop=trophies.querySelector('#trophy-list').scrollTop;
  const openSources=new Set([...trophies.querySelectorAll('#trophy-list details[open]')].map(details=>details.closest('article').querySelector('[data-trophy-id]').dataset.trophyId));
  renderTrophies();
  trophies.querySelector('#trophy-list').scrollTop=listTop;
  for(const checkbox of trophies.querySelectorAll('[data-trophy-id]')){
   if(openSources.has(checkbox.dataset.trophyId))checkbox.closest('article').querySelector('details').open=true;
  }
  const selector=input.dataset.trophyId?'[data-trophy-id="'+input.dataset.trophyId+'"]':'.downward-picker > summary';
  trophies.querySelector(selector)?.focus({preventScroll:true});
  window.scrollTo({top,behavior:'instant'});
 });


 function updateGameSummary(){
  const counts=gameCompletionCounts();
  const goals=gameGoalGroups.flatMap(([,rows])=>rows);
  const achieved=goals.filter(([,minimum,key])=>counts[key]>=minimum).length;
  const unknown=goals.filter(([, ,key])=>counts[key]===undefined).length;
  overview.querySelector('#game-goal-summary').textContent=`${achieved} van ${goals.length} speldoelen behaald${unknown ? ' · '+unknown+' onbekend' : ''}`;
 }
 function renderGameCompletion(){
  const target=overview.querySelector('#game-completion');
  const counts=gameCompletionCounts();
  const number=new Intl.NumberFormat('nl-NL');
  const checkedIds=new Set(checked());
  const provisional={
   stickups:trusted.filter(item=>item.locationType==='stick-up-community'&&checkedIds.has(item.id)).length,
   flamingos:trusted.filter(item=>item.collection===flamingoCollection&&item.provisionalTip&&checkedIds.has(item.id)).length
  };
  target.innerHTML=`
   <p id="game-goal-summary" aria-live="polite"></p>
   <p class="scope-note">Verkoopbedragen vind je na het hoofdverhaal onder Progress → Stats → 100% Completion → Story &amp; Tasks.</p>
   ${gameGoalGroups.map(([group,goals])=>`<section><h3>${esc(group)}</h3><ul class="game-goals">
    ${goals.map(([title,minimum,key])=>{
     const value=counts[key];
     if(Object.hasOwn(core.saleGoals,key))return `<li class="sale-goal"><label>${esc(title)}<input type="number" min="0" max="${Number.MAX_SAFE_INTEGER}" step="1" inputmode="numeric" data-sale="${key}" value="${value??''}"></label><small data-sale-status="${key}" aria-live="polite">${esc(saleStatus(key))}</small><div data-sale-track="${key}">${goalTrack(title,value,minimum)}</div></li>`;
     const status=key==='story'?(value?'Behaald':'Laatste hoofdmissie nog niet afgevinkt'):value===undefined?'Onbekend · doel '+number.format(minimum)+(title==='Dieren'?' · Unieke dierregistraties controleren':title==='Voertuigbasismodellen'?' · Basismodellen en varianten controleren':''):number.format(value)+' van '+number.format(minimum)+(value>=minimum?' · Behaald':'');
     return `<li><strong>${esc(title)}</strong><span>${esc(status)}${key==='optional'?' · '+optionalTasks.length+' taken gekoppeld':key==='reading'?' · 34 van 34 unieke titels opgenomen':key==='styles'?' · '+styleRecords.length+' van 79 vermeldingen gekoppeld':''}${provisional[key]?' · '+provisional[key]+' voorlopig':''}</span>
      ${goalTrack(title,value,minimum)}</li>`;
    }).join('')}</ul></section>`).join('')}`;
  const optional=target.querySelector('[aria-label="Optionele taken"]').closest('li');
  optional.insertAdjacentHTML('beforeend','<small>Dit is je stand op basis van gekoppelde vinkjes. De game telt ook andere optionele taken mee.</small>');
  updateGameSummary();
 }
 overview.addEventListener('change',event=>{
  const field=event.target,key=field.dataset.sale;
  if(!Object.hasOwn(core.saleGoals,key))return;
  const amount=field.valueAsNumber;
  field.setCustomValidity('');
  if(!field.validity.valid||(field.value!==''&&!Number.isSafeInteger(amount))){
   field.setCustomValidity('Vul een geldig geheel bedrag in dollars in.');
   field.reportValidity();
   return;
  }
  const sales={...model.sales};
  if(field.value==='')delete sales[key];else sales[key]=amount;
  model.sales=sales;
  if(field.value==='')field.value='0';
  persist();
  overview.querySelector('[data-sale-status="'+key+'"]').textContent=saleStatus(key);
  overview.querySelector('[data-sale-track="'+key+'"]').innerHTML=goalTrack(salesLabels[key],sales[key]??0,core.saleGoals[key]);
  updateGameSummary();
 });
 overview.addEventListener('input',event=>{if(event.target.dataset.sale)event.target.setCustomValidity('')});
 function renderOverview(){const open=[...overview.querySelectorAll('.overview-disclosure')].map(section=>section.open);const chapterRecords=exploreRecords(),all=[...records(),...activityRecords],p=core.progress(all,[...checked(),...automaticChallenges(checked())]);const chapters=[...new Set([model.chapter,...chapterRecords.filter(x=>x.chapter<=model.chapter).map(x=>x.chapter)])].sort((a,b)=>a-b);overview.innerHTML=`<header class="page-heading page-heading--progress"><p class="eyebrow">JOUW REIS IN CIJFERS</p><h1>Voortgang</h1></header><details class="progress-group overview-disclosure" ${open[0]?'open':''}><summary>100% spelvoltooiing</summary><div class="game-completion disclosure-list" id="game-completion"></div>${model.chapter===afterStory?'<p class="scope-note">Na de finale vind je de 100%-checklist en cheats in het voortgangsmenu van GTA VI. Had je vóór de finale $2.000.000 in Family Savings, controleer dan je BuckMe-berichten voor de gemelde rentebetaling van $200.000. <a href="https://thegameswiki.com/gta6/wiki/post-game-content" target="_blank" rel="noopener noreferrer">Bron</a></p>':''}</details><details class="progress-group overview-disclosure" ${open[1]?'open':''}><summary>App-voltooiing</summary><div class="disclosure-list"><div class="progress-hero"><strong class="big-percent">${label(p)}</strong><p>${p.done} van ${p.total} unieke onderdelen afgevinkt</p><div class="neutral-track"><div style="width:${p.percent??0}%"></div></div></div><p class="app-scope">Hier zie je hoeveel checklistonderdelen je in Leonida Explorer hebt afgevinkt, uitgesplitst per hoofdstuk, gebied en categorie.</p><div class="progress-columns"><section class="progress-group"><h2>Hoofdstukken</h2>${chapters.map(n=>meter(core.chapter(chapterRecords,n),chapterLabel(n))).join('')}<p class="scope-note">Alleen hoofdstukken tot en met jouw keuze worden getoond.</p></section><section class="progress-group"><h2>Gebieden</h2>${areas.map(a=>meter(core.area(all,a.id),a.name)).join('')}${meter(all.filter(x=>!x.area),'Algemeen / regio nog onbevestigd')}</section><section class="progress-group"><h2>Categorieën</h2>${types.map(t=>meter(core.category(all,t.id),t.name)).join('')}</section></div></div></details>`;renderGameCompletion();}
 function openEditor(area){const form=editor.querySelector('form');form.reset();form.elements.area.value=area||areas[0].id;form.elements.chapter.value=model.chapter;editor.querySelector('#entry-error').textContent='';editor.showModal();}
 editor.querySelector('#close-editor').onclick=()=>editor.close();editor.querySelector('form').onsubmit=e=>{e.preventDefault();const form=e.target,values=new FormData(form);const item={id:'custom-'+crypto.randomUUID(),title:String(values.get('title')).trim(),detail:String(values.get('detail')).trim(),area:String(values.get('area')),category:String(values.get('category')),chapter:Number(values.get('chapter')),source:String(values.get('source')).trim(),type:'personal'};try{const next=validModel({...model,custom:[...model.custom,item]});const previous=model;model=next;if(!persist()){model=previous;throw Error('Opslag is niet beschikbaar.')}editor.close();renderExplore();notify('Eigen ontdekking toegevoegd.')}catch(err){editor.querySelector('#entry-error').textContent=err.message}};
 const baseUpdate=update;update=function(){baseUpdate();if(!nav.querySelector('[aria-current=page]'))moreButton.setAttribute('aria-current','page');if(page==='explore')renderExplore();if(page==='area-guide')renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();if(page==='challenges')renderChallenges();if(page==='trophies')renderTrophies();if(page==='progress')renderOverview()};
 function merge(incoming){const clean=validModel(incoming),items=new Map(model.custom.map(x=>[x.id,x]));for(const x of clean.custom)if(!items.has(x.id))items.set(x.id,x);model=validModel({...model,chapter:Math.min(afterStory,Math.max(model.chapter,clean.chapter)),custom:[...items.values()],checked:[...new Set([...model.checked,...clean.checked])],notes:{...clean.notes,...model.notes},medals:core.mergeMedals(model.medals||{},clean.medals||{}),sales:{...model.sales,...clean.sales}});persist();syncChapterSlider();if(!nav.querySelector('[aria-current=page]'))moreButton.setAttribute('aria-current','page');if(page==='explore')renderExplore();if(page==='area-guide')renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();if(page==='challenges')renderChallenges();if(page==='trophies')renderTrophies();if(page==='progress')renderOverview()}
 window.ExplorerApp={exportData:()=>structuredClone(model),validate:validModel,merge,refresh:()=>{if(!nav.querySelector('[aria-current=page]'))moreButton.setAttribute('aria-current','page');if(page==='explore')renderExplore();if(page==='area-guide')renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();if(page==='challenges')renderChallenges();if(page==='trophies')renderTrophies();if(page==='progress')renderOverview()},reset:()=>{model=initial();persist();syncChapterSlider();window.leonidaPhotoContext=null;go('start')}};
 document.querySelectorAll('footer p').forEach(p=>{if(p.textContent.includes('VERSIE 1.1'))p.innerHTML='LEONIDA EXPLORER <span>· VERSIE 2.4 · BOUWVERSIE</span>'});
 // Stil omschakelen bij een volgende opening; niet tijdens het laatste afvinken.
 window.addEventListener('hashchange',()=>{const hash=location.hash.slice(1),next={map:'explore',stats:'progress',explore:'intro'}[hash]||hash;if(['start','intro','explore','area-guide','collectibles','activities','challenges','trophies','progress','journal'].includes(next))go(next)});
 go('start');
})();
