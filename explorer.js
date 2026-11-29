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
 const lastChapter=5;
 const {added,overrides,info,coverage}=window.EXPLORER_RELEASE_ADDITIONS;
 const countyRegion=item=>{
  if(!/\b(?:Leonard County|Belville|Waning Sands|Lake Leonida|Richard Barebone State Park|Little Hardin Island|Leith River)\b/i.test(item.sourceLocation||''))return item;
  const remap=a=>a==='city'?'ambrosia':a;
  return {...item,area:remap(item.area)||'ambrosia',extraArea:remap(item.extraArea),additionalAreas:item.additionalAreas?.map(remap)};
 };
 const trusted=[...window.EXPLORER_DISCOVERIES.map(item=>overrides[item.id]||item),...added].map(countyRegion);
 const initial=()=>({chapter:1,area:null,custom:[],checked:[],notes:{}});
 let model=initial(),page='start';
 function validModel(input){return core.validateModel(input?.items?core.migrateLegacy(input):input,areas,types,trusted)}

 try{const raw=localStorage.getItem(STORE)||localStorage.getItem('leonida-explorer-discoveries-v1');if(raw)model=validModel(JSON.parse(raw))}catch{notify('Verkenningsgegevens konden niet worden gelezen. Je introductie blijft bewaard.');}
 function persist(){try{localStorage.setItem(STORE,JSON.stringify(model));return true}catch{notify('Verkenning opslaan lukt niet. Download een back-up.');return false}}
 // Bestaande opdrachten delen exact dezelfde IDs/vinkjes; geen officiële vindplaatsen.
 const legacy=cats.flatMap(c=>c.tasks.map(t=>({...t,area:['city','keys','grass'].includes(c.id)?c.id:null,category:/screenshot|herinnering|uitzicht|favoriete|omgeving/.test((t.title+' '+t.detail).toLowerCase())?'sights':'activities',chapter:1,source:'',type:'personal'})));
 const activeDiscoveries=trusted.filter(item=>!item.pendingActivity&&item.category!=='trophies');
 const activeReferences=info.filter(item=>!item.pendingActivity&&!item.collection?.includes('gidsverwijzingen')&&!item.collection?.includes('alternatieve vindplekken'));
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
 const exploreRecords=()=>records().filter(item=>!['collectibles','activities'].includes(item.category)&&!item.collection&&!item.series);
 const storySort=(a,b)=>a.chapter-b.chapter||(a.storyOrder??1000)-(b.storyOrder??1000);
 const checked=()=>{
  const ids=new Set([...state.checked,...model.checked,...Object.keys(model.medals||{})]);
  for(const [spot,characters] of meditationCharacters){
   if(characters.every(item=>ids.has(item.id)))ids.add(spot);
  }
  return [...ids];
 };
 const label=p=>p.percent===null?'—':p.percent+'%';
 function meter(rows,title,small=false){const p=core.progress(rows,checked());return `<div class="${small?'mini-progress':'progress-row'}"><div class="meter-label"><span>${esc(title)}</span><strong>${label(p)}</strong></div><div class="neutral-track"><div style="width:${p.percent??0}%"></div></div>${small?'':`<small>${p.done} van ${p.total} bijgehouden onderdelen</small>`}</div>`}
 const svgIcons={skyline:'<path d="M5 38V16h9v22m4 0V6h10v32m4 0V20h11v18M3 40h43M21 11h4m-4 6h4m-4 6h4m-15-1h4m-4 6h4m28-2h4"/>',island:'<path d="M3 37q20-10 42 0M7 42q7-3 14 0t14 0t10 0M24 33q5-14 1-22m0 0q-10-9-16 0 9-3 16 0 5-11 14-5-9 0-14 5 9-2 15 8-10-7-15-8-8 0-12 10"/>',reeds:'<path d="M4 40q10-4 20 0t20 0M18 38V12m10 26V8m-2 12h4V7h-4zm-10 3h4V11h-4zM9 35 7 22m4 13 3-7m23 10 2-17m-4 17-3-10"/>',crane:'<path d="M8 41h35M14 39V7h6v32M6 10h36l-25-8zm31 0v16m-3 0v6h6M22 39V23h9v16"/>',factory:'<path d="M5 41V22l11-7v10l12-8v8h15v16zM33 23V5h6v18M10 31h5m6 0h5m7 0h5M10 36h5m6 0h5m7 0h5"/>',mountain:'<path d="m3 40 16-28 8 13 6-19 13 34zm11-20 5 5 4-6m7-5 3 5 4-6M8 40l12-12 9 12"/>'};
 const icon=a=>`<svg aria-hidden="true" viewBox="0 0 48 48">${svgIcons[a.icon]}</svg>`;
 const main=document.querySelector('main'),footer=document.querySelector('footer'),journal=document.querySelector('.journal');
 const intro=document.createElement('section');intro.id='introduction-view';
 const nav=document.createElement('nav');nav.id='app-menu';nav.className='app-nav bottom-nav';nav.setAttribute('aria-label','Hoofdnavigatie');
 const tabIcons={explore:'<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4z"/>',collectibles:'<path d="m3 9 4-5h10l4 5-9 11zM3 9h18M7 4l5 16 5-16"/>',activities:'<path d="M5 21V4m0 1h14l-3 5 3 5H5"/>','area-guide':'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',more:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
 const tabIcon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${tabIcons[id]}</svg>`;
 const morePages=[['start','Start'],['intro','Introductie'],['challenges','Uitdagingen'],['trophies','Trofeeën'],['progress','Voortgang'],['journal','Fotodagboek']];
 nav.innerHTML=[['explore','Verkennen'],['collectibles','Collecties'],['activities','Activiteiten'],['area-guide','Gebieden']].map(([id,name])=>`<button type="button" data-page="${id}">${tabIcon(id)}<span>${name}</span></button>`).join('')+`<button type="button" id="nav-more" aria-haspopup="dialog" aria-expanded="false">${tabIcon('more')}<span>Meer</span></button>`;
 const moreIcons={start:'<path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8"/>',intro:'<path d="M4 4h7v16H4zM13 4h7v16h-7z"/>',challenges:'<path d="m13 2-9 12h7l-1 8 10-12h-8z"/>',trophies:'<path d="M7 3h10v8a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 16v5m-5 0h10"/>',progress:'<path d="M4 20V12m5 8V8m5 12V4m5 16V2"/>',journal:'<rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="12" cy="12" r="4"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',update:'<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>',backup:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'};
 const moreIcon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${moreIcons[id]}</svg>`;
 const more=document.createElement('dialog');more.id='more-menu';more.setAttribute('aria-label','Meer onderdelen');more.innerHTML=`<div class="more-handle" aria-hidden="true"></div><header class="more-heading"><div><small>LEONIDA EXPLORER</small><h2>Meer</h2></div><button type="button" data-more-close aria-label="Sluiten">×</button></header><p class="more-section-title">Onderdelen</p><div class="more-grid">${morePages.map(([id,name])=>`<button type="button" data-page="${id}">${moreIcon(id)}<span>${name}</span></button>`).join('')}</div><p class="more-section-title">Beheer</p><div class="more-actions">${[['help','Info & instellingen'],['update','Controleer op updates'],['backup','Back-upbeheer']].map(([id,name])=>`<button type="button" data-more-action="${id}">${moreIcon(id)}<span>${name}</span><b aria-hidden="true">›</b></button>`).join('')}</div>`;document.body.append(more);
 more.addEventListener('click',e=>{if(e.target===more){const r=more.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)more.close();}});
 const moreButton=nav.querySelector('#nav-more');moreButton.onclick=()=>{more.showModal();moreButton.setAttribute('aria-expanded','true')};more.addEventListener('close',()=>moreButton.setAttribute('aria-expanded','false'));
 more.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-more-close'))more.close();if(b.dataset.moreAction){more.close();if(b.dataset.moreAction==='help')document.querySelector('#help').click();else{footer.scrollIntoView({block:'start'});if(b.dataset.moreAction==='update')document.querySelector('#check-update').click();}}});
 const activeTitle=document.createElement('span');activeTitle.className='active-page-title';document.querySelector('.top').append(activeTitle);

 const home=document.createElement('section');home.id='start-view';home.innerHTML="<div class=\"welcome\"><h1 class=\"welcome-title\">Leonida Explorer</h1><p>Kies waar je vandaag zin in hebt.</p></div><div class=\"mode-grid\"><button type=\"button\" class=\"mode-card\" data-page=\"intro\"><strong>Introductie</strong><span>Volg de route voor je eerste middag.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"explore\"><strong>Verkennen</strong><span>Kies je hoofdstuk en gebied.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"collectibles\"><strong>Collectibles</strong><span>Bekijk de verzamelobjecten en hun vindplekken.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"activities\"><strong>Activiteiten</strong><span>Vink stunts, meditaties en andere activiteiten af.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"progress\"><strong>Voortgang</strong><span>Bekijk je vinkjes per hoofdstuk, gebied en categorie.</span><em aria-hidden=\"true\">↗</em></button><button type=\"button\" class=\"mode-card\" data-page=\"journal\"><strong>Fotodagboek</strong><span>Bewaar foto’s en notities van je ontdekkingen.</span><em aria-hidden=\"true\">↗</em></button></div>";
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
 const explore=document.createElement('section');explore.id='explorer-view';explore.innerHTML=`<header class="page-heading page-heading--explore"><p class="eyebrow">VOLG JE NIEUWSGIERIGHEID</p><h1>Verkennen</h1></header>${evidenceLegend}<div class="chapter-panel"><div><div class="chapter-field"><label for="current-chapter">Ik speel hoofdstuk <output id="chapter-value" for="current-chapter">1</output></label><input id="current-chapter" type="range" min="1" max="${lastChapter}" step="1"><div class="chapter-ticks" aria-hidden="true"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div></div><small class="chapter-note">Je keuze blijft bewaard. Latere onderdelen blijven verborgen.</small></div><div id="chapter-stats" class="chapter-stats"></div></div><div class="map-wrap"><div class="map-caption"><span>KIES EEN GEBIED</span><span>LEONIDA · ATLAS</span></div>${leonidaMap}</div><div class="map-legend"><span><i style="background:#3c8998"></i>Water</span><span><i style="background:#b9a5ab"></i>Stad</span><span><i style="background:#79a684"></i>Natuur</span></div><p class="map-note">Kies een gebied op de kaart. Gebiedsgrenzen en wegen zijn indicatief.</p><div id="chosen-area"></div>`;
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
  "Voertuigen": ["Standout-voertuigen", "Wyman’s Cars"],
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
 collectibles.innerHTML=`<header class="page-heading page-heading--collect"><p class="eyebrow">VIND EN VERZAMEL</p><h1>Collectibles</h1></header>${evidenceLegend}<div class="collect-controls">
 <label>Collectie <select id="collect-series"><optgroup label="Verzamelkaartjes">${collectionOptions(cardSeries)}</optgroup>${themedOptions}</select></label>
 <label><input type="checkbox" id="collect-missing"> Alleen ontbrekende</label>
 </div>
 <div id="collect-map"></div><p id="collect-status" aria-live="polite"></p><div id="collect-game-goal" hidden></div><p id="collect-coverage" class="scope-note" hidden></p><div id="collect-list"></div>`;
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
     summary.focus();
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
 screenshotViewer.setAttribute('aria-label','Vergrote screenshot');
 screenshotViewer.innerHTML='<form method="dialog"><button type="submit">Sluiten ×</button></form><img alt="">';
 document.body.append(screenshotViewer);
 screenshotViewer.addEventListener('click',event=>{if(event.target===screenshotViewer)screenshotViewer.close();});
 screenshotViewer.addEventListener('close',()=>screenshotViewer.querySelector('img').removeAttribute('src'));
 function attachScreenshot(details,item){
  if(!item.screenshot)return;
  const showImage=()=>{
   if(!details.open||details.querySelector('img'))return;
   const image=document.createElement('img');
   image.alt=(item.imageSource?'Voertuig: ':'Vindplek van ')+item.title;
   image.loading='lazy';
   image.src=item.screenshot;
   const zoomButton=document.createElement('button');
   zoomButton.type='button';
   zoomButton.className='screenshot-zoom';
   zoomButton.setAttribute('aria-label',(item.imageSource?'Vergroot de voertuigafbeelding van ':'Vergroot de vindplek van ')+item.title);
   zoomButton.append(image);
   zoomButton.addEventListener('click',()=>{
    const enlarged=screenshotViewer.querySelector('img');
    enlarged.alt=image.alt;
    enlarged.src=image.src;
    screenshotViewer.showModal();
   });
   image.onerror=()=>zoomButton.remove();
   details.append(zoomButton);
  };
  details.addEventListener('toggle',showImage);
 }
 const chooseAreaPrompt='<p class="no-items">Tik op een gebied op de kaart.</p>';
 const inArea=(item,area)=>item.area===area||item.extraArea===area||Boolean(item.additionalAreas?.includes(area));
 const hasNoRegion=item=>!item.area&&!item.extraArea&&!item.additionalAreas?.length;
 let collectibleArea=null;
 function renderCollectibles(){
  const selection=collectibles.querySelector('#collect-series').value;
  const isFlamingo=selection===flamingoCollection;
  const coverageLine=collectibles.querySelector('#collect-coverage');
  coverageLine.textContent=coverage[selection]||'';
  coverageLine.hidden=!coverageLine.textContent;
  const list=[...records(),...activeReferences].filter(item=>collectionOf(item)===selection&&(item.chapter!==lastChapter||model.chapter===lastChapter));
  const collectMap=collectibles.querySelector('#collect-map');
  markEmptyRegions(collectMap,area=>list.some(item=>collectibleInArea(item,area)));
  collectMap.querySelector('.map-unassigned').hidden=!list.some(item=>collectibleInArea(item,'unknown'));
  const matches=list.filter(item=>(!item.readingId||item.readingId===item.id)&&collectibleArea&&collectibleInArea(item,collectibleArea));
  const found=new Set(checked());
  const collectibleDone=item=>readingChecked(item,found)&&(!item.kentonSet||found.has(kentonId(item)));
  showRemainingByArea(collectMap,core.unique(list).filter(item=>!item.readingId||item.readingId===item.id),collectibleInArea,collectibleDone);
  const missing=collectibles.querySelector('#collect-missing').checked;
  const visible=matches.filter(item=>!missing||(!item.referenceOnly&&(!readingChecked(item,found)||item.kentonSet&&!found.has(kentonId(item)))));
  const areaName=areas.find(area=>area.id===collectibleArea)?.name||(collectibleArea==='unknown'?'Overige vindplekken':'Alle vindplekken');
  const actionable=list.filter(item=>!item.referenceOnly);
  const done=core.progress(actionable,found).done;
  const areaStatus=areaName+' · '+core.progress(matches,found).done+'/'+matches.length+(isFlamingo?' afgevinkt':' gevonden');
  const provisionalCount=isFlamingo?list.filter(item=>item.provisionalTip).length:0;
  collectibles.querySelector('#collect-status').textContent=isFlamingo
   ? `${areaStatus} · ${done}/${list.length} in deze gids · ${list.length-provisionalCount}/125 figuren beschreven · ${provisionalCount} voorlopige zoektips`
   : actionable.length ? `${areaStatus} · Collectie ${done}/${actionable.length}` : areaName+" · "+matches.length+" aanwijzingen";
  for(const button of collectibles.querySelectorAll('[data-area],[data-collect-area]'))button.setAttribute('aria-pressed',String((button.dataset.area||button.dataset.collectArea)===collectibleArea));
  const target=collectibles.querySelector('#collect-list');
  const opened=new Set([...target.querySelectorAll('details[open]')].map(node=>node.dataset.card));
  target.replaceChildren();
  collectibles.querySelector('#collect-status').hidden=!collectibleArea;
  coverageLine.hidden=!collectibleArea||!coverageLine.textContent;
  const goalPanel=collectibles.querySelector('#collect-game-goal');
  goalPanel.innerHTML=collectibleArea?collectibleGoal(selection,found):'';
  goalPanel.hidden=!goalPanel.innerHTML;
  if(!collectibleArea){target.innerHTML=chooseAreaPrompt;return;}
  if(!visible.length)target.textContent=missing&&matches.length?'Alle opgenomen vindplekken afgevinkt.':'Geen vindplekken voor deze collectie in dit gebied.';
  for(const item of visible){
   const row=document.createElement('article');
   row.className='corker-card';
   row.innerHTML=`<label class="task"><input ${item.referenceOnly?'hidden disabled':''} type="checkbox" data-collect-record="${esc(item.id)}" ${readingChecked(item,found)?'checked':''}><span><b>${esc(item.title)}</b>${sourceEvidence(item)}<small>${esc(item.sourceLocation)}${item.workbookStatus?' · '+esc(item.workbookStatus):''}${item.provisionalTip?' · Voorlopige zoektip':item.approximateLocation?' · Voorlopige vindplek':''}</small></span></label>
   ${item.kentonSet?`<label class="task"><input type="checkbox" data-collect-record="${esc(kentonId(item))}" ${found.has(kentonId(item))?'checked':''}><span>Alle schatten opgedoken · Kenton-set ${item.kentonSet}</span></label>`:''}<details data-card="${esc(item.id)}"><summary>${item.screenshot?'Vindplek en screenshot':'Vindplek'}</summary><p>${esc(item.detail)}</p>
   ${item.screenshot?`<a href="${esc(item.screenshot)}" target="_blank" rel="noopener noreferrer">Open screenshot</a>${item.screenshotCredit?` (${esc(item.screenshotCredit)})`: ''} · `:isFlamingo?'':'<p>Geen screenshot beschikbaar.</p>'}
   ${item.source?`<a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">${isFlamingo&&/#(?:hidden-package|cocaine-flamingo)-/.test(item.source)?'Open kaartpin':'Bron'}</a>`:''}
   ${item.extraSource?` · <a href="${esc(item.extraSource)}" target="_blank" rel="noopener noreferrer">${esc(item.extraSourceLabel||'Tweede bron')}</a>`:''}</details>`;
   const details=row.querySelector('details');
   const alternatives=readingLocations(item);
   if(alternatives.length){
    const section=document.createElement('section');
    section.innerHTML='<h3>Andere vindplekken</h3><ul>'+alternatives.map(place=>`<li><strong>${esc(place.sourceLocation||place.title)}</strong> · ${esc(place.detail||'')} ${place.source?`<a href="${esc(place.source)}" target="_blank" rel="noopener noreferrer">Bron</a>`:''}</li>`).join('')+'</ul>';
    details.append(section);
   }
   attachScreenshot(details,item);
   details.open=opened.has(item.id);
   target.append(row);
  }
 }
 function chooseCollectibleArea(button){
  if(button.getAttribute('aria-disabled')==='true')return;
  collectibleArea=button.dataset.collectArea||button.dataset.area;
  renderCollectibles();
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
  if(input.id==='collect-series')collectibleArea=null;
  if(input.matches('[data-collect-record]')){
   const id=input.dataset.collectRecord;
   const reading=trusted.find(item=>item.id===id&&item.readingId);
   const aliases=reading?[id,...readingLocations(reading).map(item=>item.id)]:[id];
   model.checked=input.checked?[...new Set([...model.checked,id])]:model.checked.filter(value=>!aliases.includes(value));
   persist();
   const top=window.scrollY,wasFocused=document.activeElement===input;
   renderCollectibles();
   if(wasFocused){
    const replacement=[...collectibles.querySelectorAll('[data-collect-record]')].find(node=>node.dataset.collectRecord===id);
    replacement?.focus({preventScroll:true});
   }
   if(window.scrollY!==top)window.scrollTo({top,behavior:'instant'});
   return;
  }
  renderCollectibles();
 });
 const activities=document.createElement('section');
 activities.id='activities-view';
 const activityNames=[
  'Stuntsprongen','Onder bruggen door','Mesvluchten','BASE-sprongen','Basketbalringen',
  'Meditaties','Dieren bestuderen','Voertuigmodellen scannen','Gewone races','Race-uitdagingen','Top Fun-droneproeven','Jachtopdrachten van Bret','Schietuitdagingen',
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
  <label><input type="checkbox" id="activity-missing"> <span id="activity-missing-label">Alleen ontbrekende</span></label>
 </div><div id="activity-map"></div><h2 id="activity-area-heading" class="map-result-heading" hidden></h2><div id="activity-progress" class="activity-progress" aria-live="polite"></div>
 <p id="activity-note" class="scope-note" hidden></p>
 <div id="activity-area-prompt" hidden>${chooseAreaPrompt}</div><p id="activity-empty" class="scope-note" hidden></p>
 <div id="activity-list"></div>
 <details id="activity-references" class="corker-card" hidden><summary>Extra basketbalverwijzingen</summary><ul></ul></details>`;
 const activityMap=cloneAreaMap('activity');
 activities.querySelector('#activity-map').append(activityMap);
 const activityKind=activities.querySelector('#activity-kind');
 makeDownwardPicker(activityKind);
 let activityArea=null;
 const activityMissing=activities.querySelector('#activity-missing');
 const activityList=activities.querySelector('#activity-list');
 const activityEmpty=activities.querySelector('#activity-empty');
 function matchesActivityArea(item){
  return activityArea==='unknown'?hasNoRegion(item):activityArea&&inArea(item,activityArea);
 }
 const selectedActivities=()=>activityKind.value==='Optionele taken'
  ? core.visible(optionalTasks.filter(item=>!item.referenceOnly&&item.collection!=='Meditaties'&&!item.meditationParent),model.chapter)
  : activityKind.value==='Overige activiteiten'
  ? [...activeDiscoveries,...model.custom].filter(item=>item.category==='activities')
  : activityRecords.filter(item=>item.collection===activityKind.value);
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
   <div class="meter-label"><span>${esc(title)}</span><strong>${label(progress)}</strong></div>
   ${goalTrack(title,progress.done,progress.total,goal)}
   <small>${progress.done} van ${progress.total} · Spelminimum ${goal} van ${progress.total}${progress.done>=goal?' · Behaald':''}</small>
  </div>`;
 }
 const isCountedStickUp=item=>item.locationType==='stick-up'||item.locationType==='stick-up-community';
 function stickUpProgress(items){
  const found=new Set(checked());
  const done=core.progress(items.filter(isCountedStickUp),found).done;
  const community=items.filter(item=>item.locationType==='stick-up-community'&&found.has(item.id)).length;
  const total=91, goal=50;
  return `<div class="progress-row">
   <div class="meter-label"><span>Stick Ups · alle gebieden</span><strong>${done} / ${total}</strong></div>
   ${goalTrack("Stick Ups",done,total,goal)}
   <small>Voor 100% in het spel: ${goal} van ${total} · ${items.length} locaties afvinkbaar in de app · ${community} vinkjes op communitylocaties.</small>
  </div>`;
 }
 function updateActivityProgress(items){
  const progress=activities.querySelector('#activity-progress');
  const kind=activityKind.value;
  const areaName=areas.find(area=>area.id===activityArea)?.name||'Zonder regio';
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
  const areaMeter=activityArea==='all'?'':meter(filtered,areaName);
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
  activities.querySelector('#activity-area-prompt').hidden=Boolean(activityArea);
  activityEmpty.hidden=!activityArea||Boolean(activityList.querySelector('article:not([hidden])'));
  activityEmpty.textContent=matches.length?(matches[0].medal?'Alle onderdelen in deze selectie hebben goud.':'Alle onderdelen in deze selectie zijn afgevinkt.'):'Geen onderdelen opgenomen voor dit gebied.';
 }
 function renderActivities(){
  for(const control of activities.querySelectorAll('[data-area],[data-activity-area]'))control.setAttribute('aria-pressed',String((control.dataset.area||control.dataset.activityArea)===activityArea));
  const items=selectedActivities();
  const mapItems=activityKind.value==='Basketbalringen'?[...items,...activityReferences]:items;
  markEmptyRegions(activityMap,area=>mapItems.some(item=>inArea(item,area)));
  activityMap.querySelector('.map-unassigned').hidden=!items.some(hasNoRegion)&&!(activityKind.value==='Basketbalringen'&&activityReferences.some(hasNoRegion));
  const heading=activities.querySelector('#activity-area-heading');
  heading.hidden=!activityArea;
  heading.textContent=areas.find(area=>area.id===activityArea)?.name||(activityArea?'Overige vindplekken':'');
  activities.querySelector('#activity-progress').hidden=!activityArea;
  const matches=items.filter(matchesActivityArea);
  const found=new Set(checked());
  showRemainingByArea(activityMap,items,inArea,item=>activityDone(item,found));
  const note=activities.querySelector('#activity-note');
  note.textContent=activityNotes[activityKind.value]||'';
  note.hidden=!note.textContent;
  updateActivityProgress(items);
  activities.querySelector('#activity-missing-label').textContent=items.some(item=>item.medal)?'Zonder goud':'Alleen ontbrekende';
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
   card.innerHTML=`${result}
    <details><summary>${item.screenshot&&item.collection!=='Voertuigmodellen scannen'?'Uitleg, bron en screenshot':'Uitleg en bron'}</summary>
    ${item.detail&&item.detail!==location?`<p>${esc(item.detail)}</p>`:''}
    ${stickUp?`<label>Opmerking<textarea class="item-note" maxlength="3000" data-stick-note>${esc(model.notes[item.id]||"")}</textarea></label>`:""}${item.workbookStatus?`<p class="scope-note">${esc(item.workbookStatus)}</p>`:''}
    ${item.source?`<a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">${item.locationType==='stick-up-community'?'Open kaartpin':'Open gids'}</a>`: ''}
    ${item.extraSource?` &middot; <a href="${esc(item.extraSource)}" target="_blank" rel="noopener noreferrer">${esc(item.extraSourceLabel||'Tweede bron')}</a>`:''}
    ${item.screenshot?` &middot; <a href="${esc(item.screenshot)}" target="_blank" rel="noopener noreferrer">Open screenshot</a>`:''}${item.vehiclePhotoLink?`<p><a href="${esc(item.vehiclePhotoLink)}" target="_blank" rel="noopener noreferrer">${item.vehiclePhotoLink.includes("meowdb.com")?"Open voertuigpagina op MeowDB":"Open voertuigpagina"} ↗</a></p>`:''}${item.imageSource?`<p>${esc(item.screenshotCredit)} · <a href="${esc(item.imageSource)}" target="_blank" rel="noopener noreferrer">Bron afbeelding</a></p>`: ''}</details>`;
   attachScreenshot(card.querySelector('details'),item);
   const stickNote=card.querySelector('[data-stick-note]');
   if(stickNote)stickNote.oninput=()=>{model.notes[item.id]=stickNote.value;persist()};
   activityList.append(card);
  }
  setActivityEmpty(matches);
  const references=activities.querySelector('#activity-references');
  const links=activityKind.value==='Basketbalringen'?activityReferences.filter(matchesActivityArea):[];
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
  activityArea=control.dataset.area||control.dataset.activityArea;
  renderActivities();
 }
 activities.addEventListener('click',chooseActivityArea);
 activityMap.addEventListener('keydown',chooseActivityArea);
 activities.addEventListener('change',event=>{
  const input=event.target;
  if(input===activityKind)activityArea=null;
  const {activityRecord,activityMedal}=input.dataset;
  if(!activityRecord&&!activityMedal){renderActivities();return;}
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
  challenges.innerHTML=`<header class="page-heading page-heading--activities"><p class="eyebrow">PROBEER IETS NIEUWS</p><h1>Uitdagingen</h1></header>
   <p class="scope-note">Vink een uitdaging af zodra GTA VI die onder Progress → Challenges als voltooid toont.</p>
   ${collectibleGoalRow('Uitdagingen',core.progress(challengeRows,complete).done,80,70)}
   ${challengeGroups.map(group=>{
    const rows=challengeRows.filter(item=>item.group===group);
    const {done,total}=core.progress(rows,complete);
    return `<details class="explore-category" data-group="${esc(group)}" ${opened.has(group)?'open':''}>
     <summary><strong>${esc(group)}</strong><span>${done} van ${total}</span></summary>
     <div class="explore-items">${rows.map(item=>`<article class="corker-card"><label class="task">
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
  renderChallenges();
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
 areaGuide.innerHTML=`<header class="page-heading page-heading--explore"><h1>Gebiedsgids</h1></header><div class="guide-region-map"></div><div class="guide-results"></div>`;
 const guideMap=cloneAreaMap('guide');
 areaGuide.querySelector('.guide-region-map').append(guideMap);
 // Load the optional atlas independently; never block the application.
 let atlasReady=false;
 const atlasURL=new URL('atlas.jpg?v=3.26',document.baseURI).href;
 const atlasStatus=document.createElement('p');atlasStatus.className='scope-note';
 atlasStatus.textContent='Kaart laden…';areaGuide.querySelector('.guide-region-map').before(atlasStatus);
 const atlasToggle=document.createElement('button');atlasToggle.className='quiet';atlasToggle.textContent='Schematische kaart gebruiken';atlasToggle.hidden=true;atlasStatus.after(atlasToggle);
 const atlasFrames={kalaga:[75,0,300,285],port:[0,120,235,235],ambrosia:[165,140,270,250],city:[185,245,255,245],grass:[75,345,285,250],keys:[40,485,345,195]};
 const atlasPositions={"city": [296.36, 368.66], "port": [114.79, 230.68], "ambrosia": [233.3, 220.07], "kalaga": [210, 145], "grass": [229.23, 521.91], "keys": [198, 601]};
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
   const anchors=entries.map(([label])=>atlasPositions[label.dataset.area]);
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
 atlasToggle.onclick=()=>{atlasReady=!atlasReady;setAtlasRoot();atlasToggle.textContent=atlasReady?'Schematische kaart gebruiken':'Geografische kaart gebruiken';renderAreaGuide();};
 const atlasProbe=new Image();atlasProbe.onload=()=>{atlasReady=true;setAtlasRoot();atlasToggle.hidden=false;atlasStatus.innerHTML='Yanis V18 · <a href="https://github.com/rolux/gtadb.org" target="_blank" rel="noopener">GTADB</a> · CC BY 4.0 · communitycoördinaten · regiocontouren: indicatief, op referentiekaart gebaseerd';renderAreaGuide();};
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
    ['Noordelijke wijken','La Perle|Balsero|Rockridge|Stockyard|Crosstown|Bayside|Decor District|Leaf Links|Drip Drops|La Perle Trap House'],
    ['Centrum en west','Downtown|Little Cuba|Salton|Griffin Shooting Range'],
    ['Zuidelijke wijken','Southside|Peacock Bay|Peacock Estates|Tequesta|Tequesta Retreat'],
    ['Haven en Catalan Bay','Port Vice City|Catalan Key|Gloriana Key|Dalton Island'],
    ['Zuidwestelijke rand','Hamlet|Boone Speedway|Bluegrass']
   ]],
   ['Vice Beach',[
    ['Strandwijken','Ocean Beach|Washington Beach'],
    ['Noordelijke eilanden','Washington Island|Oldby Island|Penmarch Isle'],
    ['Rialto Islands','Catalan Island|Vespucci Island|Casanova Island'],
    ['Overige eilanden in de baai','Starfish Island|Waxman Island']
   ]],
   ['VCIA',[['Luchthaven en omgeving','Luchthaventerminal|Vliegveldterrein']]]

  ],
  keys:[
   ['Oostelijke Keys',[['Key Lento','Key Lento|Gambit Bay'],['Eilanden en zeestraten','Shoeless Keys|Corsair Key|Peregrine Bay|Leonida Straits']]],
   ['Westelijke Keys',[['Southwind en de baaien','Southwind|Permit Keys|Maroon Key|Abismo Key|Leonida Bay'],['Uiteinde van de eilandketen','Riquezas Keys|Goose Key|Mile Zero Air Station']]]
  ],
  grass:[
   ['Binnenlandse moerassen',[['Pelican Valley','Cottonmouth Lake|Wetman Bay|Gullet Marsh|Pelican River|Manatee Motel'],['Grassrivers-kern','Grassrivers Visitor Center|Paradise RV Park|Tola Bay|Marshland Animal Park']]],
   ['Zuidwestkust',[['Watson Bay','Watson Bay|Bobcat Key|Bobcat Bight']]],
   ['Westelijk vasteland',[['Capri en Belpoint','Capri|Belpoint|Capri Sound|Tortoise Lake']]],
   ['Noordelijke rand',[['Big Pine en North Mariana County','Big Pine|Nehrling River|North Mariana County']]]
  ],
  port:[
   ['Port Gellhorn',[['Port Gellhorn','Port Gellhorn'],['Kustplaatsen','Wild Hog Point|Borrachero Sound']]],
   ['Kust en eilanden',[['Crude Islands en The Sandbars','Crude Islands|The Sandbars'],['Draper Island','Draper Island|Draper Bay']]],
   ['Kelly County',[['North Kelly County','Frogswater|Manifest Canyon'],['South Kelly County','Buckskin Swamp|Emerald River|Emerald Springs']]]
  ],
  ambrosia:[
   ['Stad en omgeving',[['Ambrosia-stad','Ambrosia|Hog Stars Garage|The Thirsty Wolf Biker Clubhouse|Police Impound'],['Rodeo en racecircuit','Ambrosia Rodeo Association|Ambrosia Raceway Park']]],
   ['Industrie en landbouw',[['Raffinaderij','Allied Crystal'],['Boerderijen en landgoederen','Tucker’s Citrus Farms|Chateau Cellerica']]],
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
  'Port Gellhorn':['Gellhorn'],'Cottonmouth Lake':['Cottomouth Lake'],'Mile Zero Air Station':['Mile Zero'],
  'The Sandbars':['Sandbars'],'Emerald Springs':['Emerland Springs'],
  'Mount Kalaga National Park':['Mount Kalaga'],'Luchthaventerminal':['VCIA Terminal','centrale terminal','luchthaventerminal'],
  'Vliegveldterrein':['VCIA runway','VCIA landingsbaan'],'Police Impound':['Ambrosia Police Impound']
 };
 // Keep additional existing Grassrivers locations accessible without guessing their parent.
 const extraGrassAliases=['Breakwater Quarry','King Gator Adventure Golf','LTF Airfield','Old Fort Road Bridge','SND Station','Grassrivers Visitor Center','Lost Mines Souvenirs'];
 function normalizeGuidePlace(value){
  return String(value||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 }
 function makeGuideBranches(areas){
  return areas.map(([name,sections],areaIndex)=>({name,key:String(areaIndex),children:sections.map(([name,places],sectionIndex)=>{
   const key=areaIndex+'.'+sectionIndex;
   return {name,key,children:places.split('|').map((name,index)=>({name,key:key+'.'+index,children:[]}))};
  })}));
 }
 const guideBranches=Object.fromEntries(Object.entries(guideTree).map(([region,areas])=>[region,makeGuideBranches(areas)]));
 function guideNodes(nodes){
  return nodes.flatMap(node=>[node,...guideNodes(node.children)]);
 }
 const guideTargets=Object.entries(guideBranches).flatMap(([region,nodes])=>guideNodes(nodes).flatMap(node=>
  [node.name,...guidePlaceAliases[node.name]||[]].map(label=>({region,node,label:normalizeGuidePlace(label)}))
 )).sort((a,b)=>b.label.length-a.label.length||b.node.key.length-a.node.key.length);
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
 const atlasGeoPoints={"La Perle": [302.38, 317.27], "Balsero": [272.35, 349.15], "Rockridge": [290.9, 341.71], "Stockyard": [321.02, 305.56], "Crosstown": [311.1, 328.57], "Bayside": [320.14, 334.02], "Decor District": [323.36, 292.74], "Leaf Links": [348.08, 279.1], "Downtown": [310.64, 377.8], "Little Cuba": [293.06, 368.48], "Salton": [285.07, 393.88], "Southside": [273.16, 449.23], "Peacock Bay": [292.4, 442.78], "Tequesta": [302.5, 410.82], "Tequesta Retreat": [325.27, 412.86], "Port Vice City": [352.96, 391.1], "Catalan Key": [323.26, 446.25], "Gloriana Key": [352.1, 428.27], "Dalton Island": [390.45, 423.64], "Hamlet": [242.64, 493.62], "Boone Speedway": [228.59, 498.04], "Bluegrass": [248.12, 462.92], "Vice Beach": [395, 330], "Ocean Beach": [391.45, 343.47], "Washington Beach": [395.42, 296.42], "Washington Island": [382.0, 300.67], "Rialto Islands": [350.02, 325.48], "Starfish Island": [357.92, 354.85], "VCIA": [260.58, 399.39], "Key Lento": [254, 587], "Gambit Bay": [239.29, 568.17], "Shoeless Keys": [251.6, 554.04], "Corsair Key": [290.65, 541.82], "Peregrine Bay": [279.36, 503.66], "Leonida Straits": [245.03, 671.5], "Southwind": [119.57, 611.6], "Permit Keys": [138.48, 610.16], "Maroon Key": [187.28, 628.08], "Abismo Key": [160.25, 646.36], "Riquezas Keys": [60.74, 574.96], "Goose Key": [107, 607], "Mile Zero Air Station": [98.65, 611.77], "Cottonmouth Lake": [215.69, 551.37], "Wetman Bay": [185.36, 550.71], "Gullet Marsh": [209.0, 506.97], "Pelican River": [200.86, 492.59], "Grassrivers Visitor Center": [242.95, 550.18], "Tola Bay": [136.2, 447.96], "Marshland Animal Park": [212.19, 476.64], "Watson Bay": [164.86, 495.27], "Bobcat Key": [115.83, 447.21], "Bobcat Bight": [89.12, 421.73], "Capri": [102.21, 365.14], "Belpoint": [65.94, 390.97], "Capri Sound": [61.88, 339.0], "Tortoise Lake": [113.74, 359.55], "Big Pine": [153.33, 435.87], "Nehrling River": [124.33, 388.84], "Port Gellhorn": [114.79, 230.68], "Gellhorn": [114.79, 230.68], "Wild Hog Point": [83.7, 247.22], "Borrachero Sound": [61.43, 270.03], "Crude Islands": [50.39, 286.56], "The Sandbars": [21.23, 252.14], "Draper Island": [90.59, 188.82], "Kelly County": [162.24, 242.15], "Manifest Canyon": [164.85, 180.56], "Buckskin Swamp": [203.4, 318.74], "Emerald River": [183.54, 298.73], "Emerald Springs": [188.69, 288.23], "Ambrosia": [233.3, 220.07], "Ambrosia Raceway Park": [232.6, 198.59], "Allied Crystal": [235.54, 235.71], "Leonard County": [296.45, 207.88], "Belville": [286.48, 264.25], "Waning Sands": [333.67, 235.17], "Lake Leonida": [266.37, 195.33], "Richard Barebone State Park": [329.51, 150.1], "Little Hardin Island": [352.8, 133.92], "Leith River": [341.53, 217.45], "Mount Kalaga National Park": [227.6, 92.57], "Zephyr Islands": [71.1, 159.69], "Grayson": [141.92, 118.42], "San Malo Bay": [138.17, 106.69], "Moreau": [201.4, 76.26], "Moreau River": [244.68, 64.26], "Hyde Island": [240.08, 42.04], "Saint Attaway Islands": [226.58, 54.09], "Lake Tallaloko": [275.02, 105.92], "Kalaga Reservoir": [235.16, 120.94], "Dawson Dam": [235.98, 117.07], "Partridge Bay": [260.1, 38.34], "Frampton Islands": [277.18, 63.81], "Millport": [295.88, 129.79], "Millport Basin": [326.16, 116.47], "Vice City": [296.36, 368.66], "Grassrivers": [229.23, 521.91], "Gellhorn International Raceway": [111.72, 296.38], "Mount Kalaga Visitor Center": [224.0, 116.31], "Vliegveldterrein": [236.71, 396.88], "The Thirsty Wolf Biker Clubhouse": [264.7, 226.28]};

 const atlasRegionPolygons={"kalaga":[[[149.0,174.0],[166.0,177.0],[185.0,170.0],[203.0,173.0],[219.0,166.0],[239.0,165.0],[251.0,151.0],[274.0,145.0],[295.0,139.0],[321.0,143.0],[315.0,119.0],[309.04322059725985,98.15127209040942],[304.0,79.0],[302.6741495486058,77.18645188273794],[301.97126631083574,75.95706559069609],[300.92790764743194,73.33737546384129],[300.59673172625975,71.95051017985953],[300.3301193277732,69.13399011198308],[300.3970591792097,67.7194391029035],[300.9284531112046,64.94068255494602],[301.9721538316486,62.311128168757726],[304.0,59.0],[295.63836887554834,59.0],[292.82905704958307,58.734577261139584],[291.45556686394485,58.405004940357564],[288.8317041995446,57.36672420559513],[287.6045977233236,56.66722231089678],[285.3743422634881,54.93845316792641],[283.5073276110005,52.82257546512572],[281.7753271659366,50.32919240324844],[280.57618180146795,47.79118935174917],[280.1598455169208,46.449233013654016],[279.7118786667721,43.67818000158189],[279.0,33.0],[268.0,28.0],[249.0,34.0],[241.8568400651658,51.85789983708548],[240.44374311505143,54.55737627334457],[237.53365995756494,58.116950277478665],[235.19910401294086,60.02004075313475],[232.5314075131671,61.41836124651499],[229.63813085258533,62.25553206686489],[228.14312650447064,62.45221056271754],[226.6359297221928,62.49779884086055],[223.6458516015306,62.13539347466178],[217.0,60.0],[206.0,57.0],[204.8029368863024,58.10713079272669],[203.618411738793,58.97475451829228],[201.02401507597858,60.342940243514185],[198.2129670458103,61.180099245622316],[196.75957351235414,61.38870890780097],[193.82654350031885,61.376013584888106],[190.95205588630034,60.792792203611825],[188.2460160810665,59.6613441070499],[185.81188892993376,58.02492996789011],[183.7427427568364,55.94611772598847],[182.8703924758375,54.76506914888098],[181.49185020196614,52.17616061015792],[180.9988669156347,50.793106658338125],[180.42904874547966,47.91593209365062],[180.430023280878,44.98287476843443],[180.6454043835036,43.53046926896871],[181.4956555029734,40.723353443683976],[182.12237871305214,39.39553991302725],[183.6815383870589,36.611687538666295],[184.50896394711768,35.47775836046608],[186.46279817881071,33.46604525919703],[188.7569442836088,31.85317469508069],[199.0,26.0],[193.0,24.0],[176.0,34.0],[168.29549816052943,48.552947918999955],[166.80128605166027,50.84275142430509],[164.91624853335128,52.82328253331763],[151.0,65.0],[150.7359721918985,67.31225207193557],[149.88297494252555,70.14438690488869],[148.49082242350593,72.75408102168697],[147.60871213592358,73.9433541467662],[145.51531790565937,76.03292171355142],[137.0,83.0],[137.0,100.0],[139.0,108.0],[140.08039178704544,109.15726016528996],[140.95172557167874,110.33146445340633],[142.33184784755665,112.90573333277594],[142.82752224350372,114.28133689764364],[143.40659250405534,117.14425069184179],[143.41984901948567,120.06511050095006],[142.86678912642876,122.93316254272985],[141.76838386730486,125.63965541107336],[140.16628280588267,128.08196373490458],[139.1946426715337,129.1746181742387],[137.0,131.0],[131.9336839318786,144.9686400897703],[126.0,155.0],[130.0,167.0]]],"port":[[[84.0,178.0],[74.0,187.0],[65.0,208.0],[47.0,336.0],[48.0,368.0],[55.0,385.0],[65.0,394.0],[119.0,386.0],[128.0,374.0],[130.8637951105937,369.73923166472645],[128.7594936708861,361.8481012658228],[129.0,358.0],[115.0,345.0],[111.20833333333333,343.8333333333333],[101.0,338.0],[102.0,331.0],[113.0,322.0],[131.0,306.0],[138.0,286.0],[152.0,267.0],[174.0,255.0],[192.0,258.0],[210.0,252.0],[193.0,247.0],[177.0,233.0],[157.0,229.0],[139.0,216.0],[132.0,193.0],[130.0,167.0],[126.0,155.0]]],"ambrosia":[[[295.0,139.0],[274.0,145.0],[251.0,151.0],[239.0,165.0],[219.0,166.0],[203.0,173.0],[185.0,170.0],[166.0,177.0],[149.0,174.0],[130.0,167.0],[132.0,193.0],[139.0,216.0],[157.0,229.0],[177.0,233.0],[193.0,247.0],[210.0,252.0],[202.0,264.0],[207.0,281.0],[219.0,294.0],[228.0,311.0],[239.0,332.0],[259.0,320.0],[278.0,309.0],[297.0,291.0],[313.0,279.0],[332.0,269.0],[353.0,251.0],[350.0,235.0],[344.0,217.0],[340.0,200.0],[332.0,182.0],[330.0,166.0],[326.0,151.0],[321.0,143.0]]],"grass":[[[102.0,331.0],[101.0,338.0],[111.20833333333333,343.8333333333333],[115.0,345.0],[129.0,358.0],[128.7594936708861,361.8481012658228],[132.0,374.0],[121.0,387.0],[103.0,391.0],[109.0,400.0],[119.0,411.0],[126.0,425.0],[122.0,443.0],[126.0,457.0],[142.0,473.0],[153.0,477.0],[164.0,490.0],[168.0,508.0],[180.0,521.0],[188.0,536.0],[200.0,547.0],[211.0,552.0],[225.0,557.0],[242.0,550.0],[253.0,535.0],[260.0,518.0],[272.0,492.0],[274.0,469.0],[266.0,448.0],[253.0,427.0],[229.0,410.0],[216.0,389.0],[214.0,361.0],[220.0,345.0],[239.0,332.0],[228.0,311.0],[219.0,294.0],[207.0,281.0],[202.0,264.0],[210.0,252.0],[192.0,258.0],[174.0,255.0],[152.0,267.0],[138.0,286.0],[131.0,306.0],[113.0,322.0]]],"city":[[[332.0,269.0],[313.0,279.0],[297.0,291.0],[278.0,309.0],[259.0,320.0],[239.0,332.0],[220.0,345.0],[214.0,361.0],[216.0,389.0],[229.0,410.0],[253.0,427.0],[266.0,448.0],[274.0,469.0],[272.0,492.0],[260.0,518.0],[253.0,535.0],[284.0,515.0],[294.0,503.0],[307.0,485.0],[314.0,464.0],[327.0,452.0],[342.0,448.0],[356.0,437.0],[367.0,420.0],[373.0,405.0],[385.0,398.0],[402.0,399.0],[409.0,389.0],[405.0,372.0],[410.0,351.0],[410.0,322.0],[410.0,307.0],[405.0,291.0],[395.0,282.0],[384.0,273.0],[375.0,263.0],[365.0,259.0],[353.0,251.0]]],"keys":[[[55.0,608.0],[61.0,618.0],[96.0,633.0],[109.0,635.0],[191.0,640.0],[205.0,635.0],[236.0,610.0],[248.0,600.0],[258.0,589.0],[268.0,577.0],[275.0,563.0],[279.0,550.0],[271.0,549.0],[238.60000000000008,551.4],[225.0,557.0],[214.3496932515337,553.1963190184049],[82.0,563.0],[65.0,575.0],[58.0,584.0]]]};
 const atlasRegionEdges={"kalaga":[[[149.0,174.0],[166.0,177.0],[185.0,170.0],[203.0,173.0],[219.0,166.0],[239.0,165.0],[251.0,151.0],[274.0,145.0],[295.0,139.0],[321.0,143.0],[315.0,119.0],[309.04322059725985,98.15127209040942],[304.0,79.0],[302.6741495486058,77.18645188273794],[301.97126631083574,75.95706559069609],[300.92790764743194,73.33737546384129],[300.59673172625975,71.95051017985953],[300.3301193277732,69.13399011198308],[300.3970591792097,67.7194391029035],[300.9284531112046,64.94068255494602],[301.9721538316486,62.311128168757726],[304.0,59.0],[295.63836887554834,59.0],[292.82905704958307,58.734577261139584],[291.45556686394485,58.405004940357564],[288.8317041995446,57.36672420559513],[287.6045977233236,56.66722231089678],[285.3743422634881,54.93845316792641],[283.5073276110005,52.82257546512572],[281.7753271659366,50.32919240324844],[280.57618180146795,47.79118935174917],[280.1598455169208,46.449233013654016],[279.7118786667721,43.67818000158189],[279.0,33.0],[268.0,28.0],[249.0,34.0],[241.8568400651658,51.85789983708548],[240.44374311505143,54.55737627334457],[237.53365995756494,58.116950277478665],[235.19910401294086,60.02004075313475],[232.5314075131671,61.41836124651499],[229.63813085258533,62.25553206686489],[228.14312650447064,62.45221056271754],[226.6359297221928,62.49779884086055],[223.6458516015306,62.13539347466178],[217.0,60.0],[206.0,57.0],[204.8029368863024,58.10713079272669],[203.618411738793,58.97475451829228],[201.02401507597858,60.342940243514185],[198.2129670458103,61.180099245622316],[196.75957351235414,61.38870890780097],[193.82654350031885,61.376013584888106],[190.95205588630034,60.792792203611825],[188.2460160810665,59.6613441070499],[185.81188892993376,58.02492996789011],[183.7427427568364,55.94611772598847],[182.8703924758375,54.76506914888098],[181.49185020196614,52.17616061015792],[180.9988669156347,50.793106658338125],[180.42904874547966,47.91593209365062],[180.430023280878,44.98287476843443],[180.6454043835036,43.53046926896871],[181.4956555029734,40.723353443683976],[182.12237871305214,39.39553991302725],[183.6815383870589,36.611687538666295],[184.50896394711768,35.47775836046608],[186.46279817881071,33.46604525919703],[188.7569442836088,31.85317469508069],[199.0,26.0],[193.0,24.0],[176.0,34.0],[168.29549816052943,48.552947918999955],[166.80128605166027,50.84275142430509],[164.91624853335128,52.82328253331763],[151.0,65.0],[150.7359721918985,67.31225207193557],[149.88297494252555,70.14438690488869],[148.49082242350593,72.75408102168697],[147.60871213592358,73.9433541467662],[145.51531790565937,76.03292171355142],[137.0,83.0],[137.0,100.0],[139.0,108.0],[140.08039178704544,109.15726016528996],[140.95172557167874,110.33146445340633],[142.33184784755665,112.90573333277594],[142.82752224350372,114.28133689764364],[143.40659250405534,117.14425069184179],[143.41984901948567,120.06511050095006],[142.86678912642876,122.93316254272985],[141.76838386730486,125.63965541107336],[140.16628280588267,128.08196373490458],[139.1946426715337,129.1746181742387],[137.0,131.0],[131.9336839318786,144.9686400897703],[126.0,155.0],[130.0,167.0],[149.0,174.0]]],"port":[[[84.0,178.0],[74.0,187.0],[65.0,208.0],[47.0,336.0],[48.0,368.0],[55.0,385.0],[65.0,394.0],[119.0,386.0],[128.0,374.0],[130.8637951105937,369.73923166472645],[128.7594936708861,361.8481012658228],[129.0,358.0],[115.0,345.0],[111.20833333333333,343.8333333333333],[101.0,338.0],[102.0,331.0],[113.0,322.0],[131.0,306.0],[138.0,286.0],[152.0,267.0],[174.0,255.0],[192.0,258.0],[210.0,252.0],[193.0,247.0],[177.0,233.0],[157.0,229.0],[139.0,216.0],[132.0,193.0],[130.0,167.0]],[[126.0,155.0],[84.0,178.0]]],"ambrosia":[[[210.0,252.0],[202.0,264.0],[207.0,281.0],[219.0,294.0],[228.0,311.0],[239.0,332.0],[259.0,320.0],[278.0,309.0],[297.0,291.0],[313.0,279.0],[332.0,269.0],[353.0,251.0],[350.0,235.0],[344.0,217.0],[340.0,200.0],[332.0,182.0],[330.0,166.0],[326.0,151.0],[321.0,143.0]]],"grass":[[[128.7594936708861,361.8481012658228],[132.0,374.0],[121.0,387.0],[103.0,391.0],[109.0,400.0],[119.0,411.0],[126.0,425.0],[122.0,443.0],[126.0,457.0],[142.0,473.0],[153.0,477.0],[164.0,490.0],[168.0,508.0],[180.0,521.0],[188.0,536.0],[200.0,547.0],[211.0,552.0],[225.0,557.0],[242.0,550.0],[253.0,535.0],[260.0,518.0],[272.0,492.0],[274.0,469.0],[266.0,448.0],[253.0,427.0],[229.0,410.0],[216.0,389.0],[214.0,361.0],[220.0,345.0],[239.0,332.0]]],"city":[[[253.0,535.0],[284.0,515.0],[294.0,503.0],[307.0,485.0],[314.0,464.0],[327.0,452.0],[342.0,448.0],[356.0,437.0],[367.0,420.0],[373.0,405.0],[385.0,398.0],[402.0,399.0],[409.0,389.0],[405.0,372.0],[410.0,351.0],[410.0,322.0],[410.0,307.0],[405.0,291.0],[395.0,282.0],[384.0,273.0],[375.0,263.0],[365.0,259.0],[353.0,251.0]]],"keys":[[[55.0,608.0],[61.0,618.0],[96.0,633.0],[109.0,635.0],[191.0,640.0],[205.0,635.0],[236.0,610.0],[248.0,600.0],[258.0,589.0],[268.0,577.0],[275.0,563.0],[279.0,550.0],[271.0,549.0],[238.60000000000008,551.4],[225.0,557.0]],[[225.0,557.0],[214.3496932515337,553.1963190184049],[82.0,563.0],[65.0,575.0],[58.0,584.0],[55.0,608.0]]]};
 function regionOutline(id,color,shared=false){const rings=atlasRegionPolygons[id]||[], lines=shared?(atlasRegionEdges[id]||[]):rings.map(p=>[...p,p[0]]);return rings.map(p=>`<polygon points="${p.map(v=>v.join(',')).join(' ')}" fill="${color}" fill-opacity=".23" stroke="none" pointer-events="none"/>`).join('')+lines.map(p=>`<polyline points="${p.map(v=>v.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="1.25" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" pointer-events="none"/>`).join('');}
 const atlasShorelines={"Goose Key":[[82.5,623.5],[87.0,615.5],[91.0,602.5],[95.5,591.5],[103.5,584.0],[106.5,577.0],[112.5,574.0],[118.5,576.5],[123.5,584.0],[125.5,591.0],[132.0,597.5],[132.5,604.0],[126.5,610.0],[127.0,616.5],[123.0,627.0],[116.5,631.5],[107.0,635.0],[97.5,633.0],[89.0,630.5]],"Key Lento":[[225.5,614.5],[231.5,607.0],[239.5,599.5],[245.5,591.5],[249.5,581.5],[255.5,575.5],[261.5,569.5],[263.5,562.5],[266.0,555.0],[271.5,554.5],[276.5,560.0],[277.0,566.5],[271.5,575.0],[266.0,580.5],[262.0,590.0],[254.0,599.0],[244.5,607.5],[235.5,614.0],[228.5,617.0]],"Vice Beach":[[375.0,263.0],[381.0,266.5],[386.5,274.0],[394.0,279.5],[400.0,286.5],[405.0,290.5],[407.0,300.5],[410.5,310.0],[410.5,324.0],[408.5,336.0],[407.5,349.5],[408.0,365.0],[409.5,379.0],[408.5,395.5],[402.0,387.5],[395.0,381.0],[389.0,373.5],[383.5,365.5],[380.0,355.5],[378.0,345.0],[374.5,335.5],[376.0,327.5],[381.0,317.5],[382.0,308.0],[379.5,301.0],[383.5,296.0],[382.0,287.0],[378.0,280.5],[373.0,272.5]]};
 function shorelineShape(name,color){const p=atlasShorelines[name];return p?`<polygon points="${p.map(v=>v.join(',')).join(' ')}" fill="${color}" fill-opacity=".035" stroke="${color}" stroke-width="1.25" stroke-linejoin="round" vector-effect="non-scaling-stroke" pointer-events="none"/>`:"";}
 function shorelineNode(node,color){return shorelineShape(node.name,color)||node.children.map(n=>shorelineNode(n,color)).join('');}
 function geoPoint(node){if(atlasGeoPoints[node.name])return atlasGeoPoints[node.name];const points=node.children.map(geoPoint).filter(Boolean);return points.length?[points.reduce((a,p)=>a+p[0],0)/points.length,points.reduce((a,p)=>a+p[1],0)/points.length]:null;}
 // Geographic camera always contains every known descendant; unknown branches retain parent frame.
 function geoDescendantPoints(node){return [atlasGeoPoints[node.name],...node.children.flatMap(geoDescendantPoints)].filter(Boolean);}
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
 function guideCamera(region,trail){
  let x=250,y=215,scale=1,nodes=guideVisibleBranches;
  trail.forEach((node,depth)=>{
   const [px,py]=guideMarkerPosition(region,nodes,nodes.findIndex(n=>n.key===node.key),depth);
   const next=scale*1.65;
   x=Math.max(250/next,Math.min(500-250/next,x+(px-250)/scale));
   y=Math.max(215/next,Math.min(430-215/next,y+(py-215)/scale));
   scale=next;nodes=node.children;
  });
  return `translate(250 215) scale(${scale}) translate(${-x} ${-y})`;
 }
 function guideLayerMap(region,nodes,remaining,selectedLeaf){
  const cameraTrail=selectedLeaf?guideTrail.slice(0,-1):guideTrail;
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
  const positions=core.layoutMapLabels(known.map(i=>anchors[i]),width);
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
   <g class="guide-layer-art" aria-hidden="true" transform="${geo?'':guideCamera(region,cameraTrail)}">
    ${atlasReady?`<svg width="500" height="430" viewBox="${geo.join(' ')}" preserveAspectRatio="xMidYMid slice"><image href="${atlasURL}" width="440" height="680" preserveAspectRatio="none"/>${regionOutline(region.id,region.color)}</svg>`:art.length?art.map(([,,,fill,shape])=>`<path class="guide-terrain guide-terrain--${region.id}" fill="${fill}" d="${shape}"/><path fill="url(#guide-layer-grid)" d="${shape}"/>`).join(''):
    regionArt?`<svg width="500" height="430" viewBox="${frame.join(' ')}" preserveAspectRatio="xMidYMid meet">${regionArt}</svg>`:''}
    ${!atlasReady&&art.length?`<path d="M32 350Q132 217 230 233T462 67M57 83Q144 167 230 233T425 355" fill="none" stroke="#ffe4bf" stroke-width="2.4" opacity=".8"/>`:''}
   </g>
   ${unknown.length?`<text x="250" y="${base+15}" text-anchor="middle" fill="#fff" font-size="13">Positie nog niet bevestigd</text>`:""}
   ${anchors.map(([ax,ay],i)=>{const [x,y]=placed[i];return geo&&geoPoint(nodes[i])&&Math.hypot(x-ax,y-ay)>12?`<g class="guide-label-leader" aria-hidden="true"><path d="M${ax} ${ay}L${x} ${y}"/><circle cx="${ax}" cy="${ay}" r="3"/></g>`:'';}).join('')}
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
 let guideArea=null,guideTrail=[],guideOpenOnly=true;
 let guideHasChildren=()=>false,guideVisibleBranches=[];
 function renderAreaGuide(){
  const region=areas.find(item=>item.id===guideArea);
  guideMap.parentElement.hidden=Boolean(region);
  const branches=guideBranches[guideArea];
  let selected=guideTrail.at(-1);
  const rootMembership=new Map();

  const byKey=new Map();
  const loose=[];
  const unassigned=[];
  const visible=core.visible([...trusted,...model.custom],model.chapter).filter(item=>
   !item.referenceOnly&&!item.meditationParent&&item.category!=='trophies'&&item.collection!=='Uitdagingen'&&(!item.readingId||item.readingId===item.id));
  for(const item of visible){
   const knownRegions=new Set(areas.filter(area=>collectibleInArea(item,area.id)).map(area=>area.id));
   const matches=[item,...readingLocations(item)].flatMap(place=>{
    const fromLocation=guideFindTargets(place.sourceLocation,knownRegions);
    if(fromLocation.length)return fromLocation;
    const fromDetail=guideFindTargets([place.title,place.detail].filter(Boolean).join(' '),knownRegions)
     .filter(target=>knownRegions.has(target.region));
    return fromDetail.length===1?fromDetail:[];
   });
   if(item.id==='guide-card-jack-of-hearts-01')matches.push(...guideFindTargets('Gullet Marsh',new Set(['grass'])));
   if(item.id==='guide-card-wrestling-07')matches.push(...guideFindTargets('Manatee Motel',new Set(['grass'])));
   rootMembership.set(item.id,new Set([...knownRegions,...matches.map(target=>target.region)]));
   const keys=new Set(matches.filter(target=>target.region===guideArea).map(target=>target.node.key));
   for(const key of keys){
    if(!byKey.has(key))byKey.set(key,[]);
    byKey.get(key).push(item);
   }
   if(!keys.size&&knownRegions.has(guideArea)){
    const location=normalizeGuidePlace(item.sourceLocation);
    if(guideArea==='grass'&&extraGrassAliases.some(label=>location.includes(normalizeGuidePlace(label))))loose.push(item);
    else unassigned.push(item);
   }
  }
  const found=new Set(checked());
  const done=item=>item.category==='collectibles'
   ? readingChecked(item,found)&&(!item.kentonSet||found.has(kentonId(item)))
   : activityDone(item,found);
  const remaining=items=>items.filter(item=>!done(item)).length;
  if(!region){
   showRemainingByArea(guideMap,core.unique(visible),(item,id)=>rootMembership.get(item.id)?.has(id),done);
   guideResults.innerHTML=chooseAreaPrompt;return;
  }
  guideVisibleBranches=core.compactGuide(branches,byKey);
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
  const collapsed=new Set([...guideResults.querySelectorAll('details[data-guide-group]')]
   .filter(node=>!node.open).map(node=>node.dataset.guideGroup));
  function renderRows(items){
   const groups=items.reduce((groups,item)=>{
    (groups[guideGroup(item)]??=[]).push(item);
    return groups;
   },{});
   return Object.entries(groups).map(([group,items])=>{
    const filtered=guideOpenOnly?items.filter(item=>!done(item)):items;
    return filtered.length?`<details class="explore-category" data-guide-group="${esc(group)}" ${collapsed.has(group)?'':'open'}>
     <summary><strong>${esc(group)}</strong><span>${remaining(items)} open</span></summary>
     <div>${filtered.map(item=>guideCard(item,found)).join('')}</div></details>`:'';
   }).join('')||'<p class="scope-note">Geen items in deze selectie.</p>';
  }
  const levels=['Gebied','Subgebied','Wijk of locatie'];
  guideResults.innerHTML=`<nav class="guide-map-navigation" aria-label="Kaartnavigatie">
   <button type="button" class="guide-back-button" data-guide-back><span aria-hidden="true" class="guide-back-arrow">←</span><span><small>Een niveau terug</small><strong>${esc(guideTrail.length-(selectedLeaf?1:0)>1?guideTrail.at(selectedLeaf?-3:-2).name:guideTrail.length-(selectedLeaf?1:0)?region.name:'Leonida')}</strong></span></button>
  </nav>
  <h2 class="map-result-heading">${[region.name,...guideTrail.map(node=>node.name)].map(esc).join(' › ')}</h2>
  ${`<p class="scope-note">${children.length?(levels[Math.min(2,guideTrail.length)]||'Locatie')+' kiezen':'Geselecteerde locatie'} · ${atlasReady?'geografische kaart · gedeeltelijk ingetekende kustlijnen':'schematische kaart'}</p>
   <div class="guide-map-stage">${guideLayerMap(region,mapNodes,node=>remaining(assigned(node)),selectedLeaf)}</div>`}
  <label class="task"><input type="checkbox" data-guide-filter ${guideOpenOnly?'checked':''}><span>Alleen openstaand</span></label>
  ${selected&&(rows.length||!children.length)?renderRows(rows):''}
  ${!selected&&loose.length?`<details class="explore-category"><summary>Overige locaties · ${remaining(loose)} open</summary>${renderRows(loose)}</details>`:''}
  ${!selected&&unassigned.length?`<details class="explore-category"><summary>Locatie nog niet ingedeeld · ${remaining(unassigned)} open</summary>${renderRows(unassigned)}</details>`:''}`;
 }
 function guideGroup(item){
  if(item.optionalTask||optionalMissionIds.has(item.id))return 'Optionele taken';
  if(item.pendingActivity)return 'Activiteiten';
  return {collectibles:'Collectibles',missions:'Hoofdmissies',sidequests:'Zijmissies',loot:'Overvallen en loot'}[item.category]||'Overige vondsten';
 }
 function guideCard(item,found){
  const id=esc(item.id);
  const checkbox=(key,label,on)=>`<label class="task"><input type="checkbox" data-guide-check="${esc(key)}" ${on?'checked':''}><span>${label}</span></label>`;
  const characters=meditationCharacters.get(item.id);
  const controls=item.medal?`<fieldset class="medal-choice"><legend>Beste medaille</legend><div class="medal-options">${medalOptions.map(([value,label])=>`<label class="medal-option" data-rank="${value}"><input type="checkbox" data-guide-medal="${id}" value="${value}" ${model.medals?.[item.id]===value?'checked':''}><span class="medal-icon" aria-hidden="true"></span>${label}</label>`).join('')}</div></fieldset>`
   :characters?characters.map(character=>checkbox(character.id,esc(character.character),found.has(character.id))).join('')
   :checkbox(item.id,'Afgevinkt',readingChecked(item,found)||activityDone(item,found));
  return `<article class="corker-card"><strong>${esc(item.title)}</strong><small>${esc(item.sourceLocation||'')}${item.collection?' · '+esc(item.collection):''}</small>
   ${controls}${item.kentonSet?checkbox(kentonId(item),'Alle schatten opgedoken',found.has(kentonId(item))):''}
   <details><summary>Uitleg en bron</summary><p>${esc(item.detail||'')}</p>${item.condition?`<p>${esc(item.condition)}</p>`:''}
   ${item.source?`<a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">Open gids</a>`:''}</details></article>`;
 }
 areaGuide.addEventListener('click',event=>{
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
  renderAreaGuide();
  const map=guideResults.querySelector('.guide-map-stage svg')||(!guideArea?guideMap:null);
  if(map&&!selectionOnly&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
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
   const options={duration:580,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'};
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
 areaGuide.addEventListener('change',event=>{
  const input=event.target;
  const {guideCheck,guideMedal}=input.dataset;
  if(input.matches('[data-guide-filter]'))guideOpenOnly=input.checked;
  else if(guideMedal){
   model.medals??={};
   if(input.checked)model.medals[guideMedal]=input.value;
   else delete model.medals[guideMedal];
   persist();
  }else if(guideCheck){
   const item=trusted.find(item=>item.id===guideCheck);
   const aliases=item?[guideCheck,...readingLocations(item).map(row=>row.id),...(registrations.get(registrationKey(item))||[])]:[guideCheck];
   model.checked=input.checked?[...new Set([...model.checked,guideCheck])]:model.checked.filter(id=>!aliases.includes(id));
   persist();
  }else return;
  const top=window.scrollY;
  renderAreaGuide();
  window.scrollTo({top,behavior:'instant'});
 });
 home.querySelector('[data-page=progress]').insertAdjacentHTML('beforebegin','<button type="button" class="mode-card" data-page="area-guide"><strong>Gebiedsgids</strong><span>Bekijk wat je per gebied kunt vinden.</span></button>');
 for(const tile of home.querySelectorAll('.mode-card')){const id=tile.dataset.page;tile.insertAdjacentHTML('afterbegin',tabIcons[id]?tabIcon(id):moreIcon(id));tile.querySelector('em')?.remove();const copy=document.createElement('div');copy.className='mode-copy';copy.append(tile.querySelector('strong'),tile.querySelector('span'));tile.append(copy);}
 document.body.append(nav);main.prepend(home,intro,explore,areaGuide,collectibles,activities,challenges,trophies,overview);journal.id='journal-view';
 const editor=document.createElement('dialog');editor.id='discovery-editor';editor.innerHTML=`<button type="button" class="close" id="close-editor" aria-label="Sluiten">×</button><p class="eyebrow">VOEG JOUW VONDST TOE</p><h2>Eigen ontdekking</h2><p>Leg zelf vast wat je tegenkomt. Jouw hoofdstuk is de eerste beschikbaarheid voor deze persoonlijke checklist.</p><form class="entry-form" id="discovery-form"><label>Naam<input name="title" maxlength="150" required></label><label>Omschrijving<textarea name="detail" maxlength="2000"></textarea></label><div class="entry-columns"><label>Gebied<select name="area">${areas.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label><label>Categorie<select name="category">${exploreTypes.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label></div><label>Vanaf hoofdstuk<input name="chapter" type="number" min="1" max="99" step="1" required></label><label>Bronlink (optioneel)<input name="source" type="url" maxlength="1000" placeholder="https://…"></label><p id="entry-error" role="status"></p><button type="submit" class="primary">Ontdekking opslaan</button></form>`;document.body.append(editor);
 function go(next){if(!['start','intro','explore','area-guide','collectibles','activities','challenges','trophies','progress','journal'].includes(next))next='start';page=next;nav.hidden=false;if(more.open)more.close();activeTitle.textContent=({start:"Start",intro:"Introductie",explore:"Verkennen",collectibles:"Collectibles",activities:"Activiteiten","area-guide":"Gebiedsgids",challenges:"Uitdagingen",trophies:"Trofeeën",progress:"Voortgang",journal:"Fotodagboek"})[page];for(const [id,node] of Object.entries({start:home,intro,explore,'area-guide':areaGuide,collectibles,activities,challenges,trophies,progress:overview,journal}))node.hidden=id!==page;nav.querySelectorAll('button').forEach(b=>{if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});if(!nav.querySelector('[aria-current=page]'))moreButton.setAttribute('aria-current','page');if(page==='explore')renderExplore();if(page==='area-guide')renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();if(page==='challenges')renderChallenges();if(page==='trophies')renderTrophies();if(page==='progress')renderOverview();window.scrollTo({top:0,behavior:'instant'});}
 document.addEventListener('click',e=>{const target=e.target.closest('[data-page]');if(target){e.preventDefault();go(target.dataset.page)}});
 document.querySelector('.brand').onclick=e=>{e.preventDefault();go('start')};
 const chapterInput=explore.querySelector('#current-chapter');
 const chapterValue=explore.querySelector('#chapter-value');
 function syncChapterSlider(){
  chapterInput.value=Math.min(model.chapter,lastChapter);
  chapterValue.value=chapterInput.value;
  chapterInput.setAttribute('aria-valuetext','Hoofdstuk '+chapterInput.value);
 }
 chapterInput.addEventListener('input',()=>{
  model.chapter=Number(chapterInput.value);
  syncChapterSlider();
  persist();
  renderExplore();
 });
 model.chapter=Math.min(model.chapter,lastChapter);
 syncChapterSlider();
 function selectArea(id){if(!areas.some(a=>a.id===id))return;model.area=id;persist();renderExplore();}
 explore.addEventListener('click',e=>{const area=e.target.closest('[data-area]');if(area)selectArea(area.dataset.area)});
 explore.querySelectorAll('.map-region').forEach(p=>p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectArea(p.dataset.area)}}));
 function itemRow(item,showLocation=false){const row=document.createElement('div');row.className='explore-item';row.innerHTML=`<label class="task"><input type="checkbox" data-record="${esc(item.id)}" ${checked().includes(item.id)?'checked':''}><span>${item.locationType==='illegal-operation'?'<em class="robbery-tag">● Gele overvallocatie</em>':''}<b>${esc(item.title)}</b>${sourceEvidence(item)}${item.unlockUncertain?'<small class="unlock-uncertain"><span aria-hidden="true">!</span> Beschikbaarheid per hoofdstuk onzeker</small>':''}<small>${esc(item.detail)}${item.mapLabel?'<br><span class="unlock-condition">Op de kaart: '+esc(item.mapLabel)+'</span>':''}${item.condition?'<br><span class="unlock-condition">Voorwaarde: '+esc(item.condition)+'</span>':''}${item.availableUntilChapter?'<br><span class="expiry-condition">Alleen t/m hoofdstuk '+item.availableUntilChapter+'</span>':''}${!item.unlockUncertain&&item.availabilityBasis?.startsWith('afgeleid')?'<br><span class="unlock-condition">Indeling: '+esc(item.availabilityBasis)+'.</span>':''}</small></span></label><div class="item-meta">${item.locationType==='mission-loot'?'Missiegebonden buit · ':item.locationType==='safe'?'Losse kluis · ':item.locationType==='bank-job'||item.locationType==='bank-vault'?'Bankoverval · ':''}${item.type==='verified'?'Gidsbron: '+esc(item.sourceName||'bronlink'):'Persoonlijke opdracht'}${item.sourceNote?' · Bronnotitie: '+esc(item.sourceNote):''}${item.source?` · <a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">Bron ↗</a>`:''}</div><button type="button" class="quiet" data-note="${esc(item.id)}">Opmerking</button><button type="button" class="quiet" data-photo="${esc(item.id)}">Foto toevoegen</button><textarea class="item-note" aria-label="Opmerking bij ${esc(item.title)}" maxlength="3000" hidden></textarea>`;const textarea=row.querySelector('textarea');textarea.value=model.notes[item.id]||'';textarea.oninput=()=>{model.notes[item.id]=textarea.value;persist()};row.querySelector('[data-note]').onclick=()=>{textarea.hidden=!textarea.hidden;if(!textarea.hidden)textarea.focus()};row.querySelector('[data-photo]').onclick=()=>{go('journal');const title=document.querySelector('#photo-title'),category=document.querySelector('#photo-category');title.value=item.title.slice(0,100);category.value=item.area||item.extraArea||model.area||'';document.querySelector('#photo-note').value=(model.notes[item.id]||'').slice(0,2000);window.leonidaPhotoContext=item.id;title.focus()};if(showLocation||item.locationType==='illegal-operation'){const location=document.createElement('p');location.className='mission-location';location.textContent=(item.unlockUncertain?'Hoofdstuk onbekend':item.id==='guide-mission-prologue'?'Proloog':(item.availabilityBasis?.startsWith('afgeleid')?'In app bij hoofdstuk ':'Vanaf hoofdstuk ')+item.chapter)+' · '+(item.sourceLocation||areas.find(a=>a.id===item.area)?.name||'Algemene opdracht')+(item.area?'':' · kaartgebied nog niet bevestigd');row.prepend(location)}return row;}
 const styleCollections=new Set(['Tijdschriftstijlen Jason en Lucia','Tijdschrifttatoeages','Luxe horloges']);
 const styleRecords=trusted.filter(item=>styleCollections.has(item.collection)&&!item.referenceOnly&&item.id!=='guide-watch-crowex-bobby'&&item.id!=='guide-style-midas');
 const standardWeapons=trusted.filter(item=>item.locationType==='standard-weapon');
 function renderStandardWeapons(opened){
  const details=document.createElement('details');
  details.className='explore-category mission-overview';
  details.dataset.missionKind='standard-weapons';
  details.open=opened.has('standard-weapons');
  details.innerHTML='<summary><strong>Standaardwapens · Wapens &amp; uitrusting</strong></summary><div class="explore-items"></div>';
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
   const visible=core.visible(core.category(all,kind),model.chapter).sort(storySort),details=document.createElement('details');details.className='explore-category mission-overview';details.dataset.missionKind=kind;details.open=opened.has(kind);details.innerHTML=`<summary><strong>${title} <span aria-hidden="true">⌄</span></strong><span class="mission-visible-count">${visible.length} zichtbaar</span></summary><p class="mission-explanation">Alles tot en met hoofdstuk ${model.chapter}, los van je gebiedskeuze. Startvoorwaarden staan bij elk punt. ${kind==='missions'?'Inclusief kleinere verhaal- en wachttaken: het aantal kan afwijken van Story Recap. De proloog staat bij hoofdstuk 1.':kind==='loot'?'De gele locaties zijn Illegal Operations: vink een locatie af wanneer je de Key Valuables op de spelkaart hebt verzameld. De app bevat alle 39 standaardlocaties. Een rood uitroepteken betekent dat de beschikbaarheid per hoofdstuk onzeker is. Missiegebonden buit en losse kluizen zijn apart gemarkeerd. Stick Ups staan bij Activiteiten.':'Sommige uitnodigingen verschijnen pas na een bericht of wisseling van personage.'} Hoofdstuk-exclusieve verlopen punten blijven in je voortgang bewaard.</p><div class="explore-items"></div>`;
   const list=details.querySelector('.explore-items');if(!visible.length){const empty=document.createElement('p');empty.className='scope-note';empty.textContent='Nog geen onderdelen vastgelegd voor deze hoofdstukkeuze.';list.append(empty)}let lastChapter=null;for(const item of visible){if(lastChapter!==item.chapter){const heading=document.createElement('h3');heading.className='list-chapter-heading';heading.textContent=(item.availabilityBasis?.startsWith('afgeleid')?'In app bij hoofdstuk ':'Vanaf hoofdstuk ')+item.chapter;list.append(heading);lastChapter=item.chapter}list.append(itemRow(item,true));}missionHub.append(details);
  }
 }
 function renderExplore(){
  const all=exploreRecords();renderMissionHub(all);explore.querySelector('#chapter-stats').innerHTML=meter(core.chapter(all,model.chapter),'Hoofdstuk '+model.chapter)+`<small>Eenmalig aan dit hoofdstuk toegewezen, inclusief vastgelegde hoofdmissies.</small>`;
  explore.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.area===model.area)));
  const target=explore.querySelector('#chosen-area'),area=areas.find(a=>a.id===model.area);if(!area){target.innerHTML=chooseAreaPrompt;return}target.style.setProperty('--area-color',area.color);
  const areaItems=all.filter(item=>inArea(item,area.id)),visible=core.visible(areaItems,model.chapter),p=core.progress(areaItems,checked());
  const opened=new Set([...target.querySelectorAll('details[open]')].map(d=>d.dataset.category));
  target.innerHTML=`<header class="area-header"><div class="area-icon">${icon(area)}</div><div><p class="eyebrow">JOUW GEKOZEN GEBIED</p><h2>${esc(area.name)}</h2><p>${esc(area.description)}</p><div class="area-meter"><div class="meter-label"><span>Gebied · alle hoofdstukken</span><strong>${label(p)}</strong></div><div class="neutral-track"><div style="width:${p.percent??0}%"></div></div></div></div></header><p class="source-notice">Hoofdstuk 1 t/m 5. Verzamelobjecten en activiteiten staan in hun eigen tabs. Binnen een hoofdstuk kunnen extra missievoorwaarden gelden; die staan bij het onderdeel.</p><div class="explore-list"></div><div class="explorer-tools"><button type="button" id="add-discovery" class="primary small">+ Eigen ontdekking</button><button type="button" class="quiet" data-page="progress">Alle voortgang bekijken ↗</button></div><p class="scope-note">Gebieds- en categorietotalen tellen alle vastgelegde hoofdstukken mee. Namen en details van latere onderdelen blijven verborgen.</p>`;
  const list=target.querySelector('.explore-list');let groups=0;
  for(const type of exploreTypes){const items=core.category(visible,type.id).sort(storySort);if(!items.length)continue;groups++;const details=document.createElement('details');details.className='explore-category';details.dataset.category=type.id;details.open=opened.has(type.id);details.innerHTML=`<summary><strong>${esc(type.name)} <span aria-hidden="true">⌄</span></strong>${meter(core.category(all,type.id),'Alle gebieden',true)}</summary><div class="explore-items"></div>`;
   for(const item of items)details.querySelector('.explore-items').append(itemRow(item));list.append(details)}
  if(!groups)list.innerHTML='<p class="no-items">Nog geen ontdekkingen vastgelegd voor dit gebied en hoofdstuk. Je kunt alvast een eigen vondst toevoegen.</p>';
  target.querySelector('#add-discovery').onclick=()=>openEditor(area.id);
 }
 function refreshExploreChecks(id,on){
  for(const checkbox of explore.querySelectorAll('[data-record]')){
   if(checkbox.dataset.record===id)checkbox.checked=on;
  }
  const all=exploreRecords(), selected=checked();
  explore.querySelector('#chapter-stats').innerHTML=meter(core.chapter(all,model.chapter),'Hoofdstuk '+model.chapter)+
   '<small>Eenmalig aan dit hoofdstuk toegewezen, inclusief vastgelegde hoofdmissies.</small>';
  const areaMeter=explore.querySelector('.area-meter');
  if(areaMeter){
   const areaItems=all.filter(item=>inArea(item,model.area));
   const p=core.progress(areaItems,selected);
   areaMeter.querySelector('strong').textContent=label(p);
   areaMeter.querySelector('.neutral-track div').style.width=(p.percent??0)+'%';
  }
  for(const details of explore.querySelectorAll('details[data-category]')){
   const p=core.progress(core.category(all,details.dataset.category),selected);
   details.querySelector('.mini-progress strong').textContent=label(p);
   details.querySelector('.mini-progress .neutral-track div').style.width=(p.percent??0)+'%';
  }
 }
 explore.addEventListener('change',e=>{
  if(!e.target.matches('[data-record]'))return;
  const id=e.target.dataset.record,on=e.target.checked;
  if(ids.has(id)){
   state.checked=on?[...new Set([...state.checked,id])]:state.checked.filter(x=>x!==id);
   save();baseUpdate();
  }else{
   model.checked=on?[...new Set([...model.checked,id])]:model.checked.filter(x=>x!==id);
   persist();
  }
  refreshExploreChecks(id,on);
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
  return `<div class="progress-row"><div class="meter-label"><span>${esc(title)} · alle gebieden</span><strong>${done} / ${total}</strong></div>${goalTrack(title,done,total,goal)}<small>Voor 100% in het spel: ${goal} van ${total}</small></div>`;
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
 let trophyPlatform='playstation';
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
   <header class="page-heading page-heading--activities"><p class="eyebrow">PLAYSTATION &amp; XBOX</p><h1>Trofeeën en achievements</h1></header>
   <div class="collect-controls">
    <label>Platform <select data-trophy-platform><option value="playstation">PlayStation 5</option><option value="xbox">Xbox Series X|S</option></select></label>
   </div>
   <div class="activity-progress">
    <div class="progress-row">
     <div class="meter-label" aria-live="polite">${done} van ${trophyRows.length} behaald</div>
    <div class="neutral-track" role="progressbar" aria-label="Trofeeën en achievements" aria-valuemin="0" aria-valuenow="${done}" aria-valuemax="${trophyRows.length}"><div style="width:${100*done/trophyRows.length}%"></div></div>
    </div>
   </div>
   <div id="trophy-list">${trophyRows.map(item=>{
    const tracked=auto.has(item.id),goal=trophyLinks[item.id];
    const grade=trophyPlatform==='xbox'?(item.grade==='Platinum'?'Mythic':'Achievement'):trophyGrades[item.grade];
    const badge=trophyPlatform==='xbox'?(item.grade==='Platinum'?'mythic':'achievement'):item.grade.toLowerCase();
    const symbol=badge==='achievement'?'star':['platinum','mythic'].includes(badge)?'diamond':'cup';
    return `<article class="corker-card"><label class="task"><input type="checkbox" data-trophy-id="${item.id}" ${tracked||found.has(item.id)?'checked':''} ${tracked?'disabled':''}>
     <span><b>${esc(item.title)}</b><small class="trophy-grade trophy-grade--${badge}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${trophySymbols[symbol]}"/></svg>${esc(grade)}</small><small>${esc(item.detail)}</small>
     ${goal?`<small>Voortgang in app: ${Math.min(counts[goal[0]],goal[1])} / ${goal[1]}</small>`:''}
     ${tracked?'<small>Automatisch behaald via je voortgang</small>':''}</span></label>
     <details><summary>Bron</summary><a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">Open de trofeeëngids</a></details></article>`;
   }).join('')}</div>`;
  trophies.querySelector('[data-trophy-platform]').value=trophyPlatform;
 }
 trophies.addEventListener('change',event=>{
  const input=event.target;
  if(input.matches('[data-trophy-platform]'))trophyPlatform=input.value;
  else if(input.dataset.trophyId){
   const id=input.dataset.trophyId;
   model.checked=input.checked?[...new Set([...model.checked,id])]:model.checked.filter(value=>value!==id);
   persist();
  }else return;
  const top=window.scrollY;
  renderTrophies();
  const selector=input.dataset.trophyId?'[data-trophy-id="'+input.dataset.trophyId+'"]':'[data-trophy-platform]';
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
 function renderOverview(){const chapterRecords=exploreRecords(),all=[...records(),...activityRecords],p=core.progress(all,[...checked(),...automaticChallenges(checked())]);const chapters=[...new Set([model.chapter,...chapterRecords.filter(x=>x.chapter<=model.chapter).map(x=>x.chapter)])].sort((a,b)=>a-b);overview.innerHTML=`<header class="page-heading page-heading--progress"><p class="eyebrow">JOUW REIS IN CIJFERS</p><h1>Voortgang</h1></header><details class="progress-group overview-disclosure"><summary>100% spelvoltooiing</summary><div class="game-completion" id="game-completion"></div></details><details class="progress-group overview-disclosure"><summary>App-voltooiing</summary><div class="progress-hero"><strong class="big-percent">${label(p)}</strong><p>${p.done} van ${p.total} unieke onderdelen afgevinkt</p><div class="neutral-track"><div style="width:${p.percent??0}%"></div></div></div><p class="app-scope">Hier zie je hoeveel checklistonderdelen je in Leonida Explorer hebt afgevinkt, uitgesplitst per hoofdstuk, gebied en categorie.</p><div class="progress-columns"><section class="progress-group"><h2>Hoofdstukken</h2>${chapters.map(n=>meter(core.chapter(chapterRecords,n),'Hoofdstuk '+n)).join('')}<p class="scope-note">Alleen hoofdstukken tot en met jouw keuze worden getoond.</p></section><section class="progress-group"><h2>Gebieden</h2>${areas.map(a=>meter(core.area(all,a.id),a.name)).join('')}${meter(all.filter(x=>!x.area),'Algemeen / regio nog onbevestigd')}</section><section class="progress-group"><h2>Categorieën</h2>${types.map(t=>meter(core.category(all,t.id),t.name)).join('')}</section></div></details>`;renderGameCompletion();}
 function openEditor(area){const form=editor.querySelector('form');form.reset();form.elements.area.value=area||areas[0].id;form.elements.chapter.value=model.chapter;editor.querySelector('#entry-error').textContent='';editor.showModal();}
 editor.querySelector('#close-editor').onclick=()=>editor.close();editor.querySelector('form').onsubmit=e=>{e.preventDefault();const form=e.target,values=new FormData(form);const item={id:'custom-'+crypto.randomUUID(),title:String(values.get('title')).trim(),detail:String(values.get('detail')).trim(),area:String(values.get('area')),category:String(values.get('category')),chapter:Number(values.get('chapter')),source:String(values.get('source')).trim(),type:'personal'};try{const next=validModel({...model,custom:[...model.custom,item]});const previous=model;model=next;if(!persist()){model=previous;throw Error('Opslag is niet beschikbaar.')}editor.close();renderExplore();notify('Eigen ontdekking toegevoegd.')}catch(err){editor.querySelector('#entry-error').textContent=err.message}};
 const baseUpdate=update;update=function(){baseUpdate();if(!nav.querySelector('[aria-current=page]'))moreButton.setAttribute('aria-current','page');if(page==='explore')renderExplore();if(page==='area-guide')renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();if(page==='challenges')renderChallenges();if(page==='trophies')renderTrophies();if(page==='progress')renderOverview()};
 function merge(incoming){const clean=validModel(incoming),items=new Map(model.custom.map(x=>[x.id,x]));for(const x of clean.custom)if(!items.has(x.id))items.set(x.id,x);model=validModel({...model,chapter:Math.min(lastChapter,Math.max(model.chapter,clean.chapter)),custom:[...items.values()],checked:[...new Set([...model.checked,...clean.checked])],notes:{...clean.notes,...model.notes},medals:core.mergeMedals(model.medals||{},clean.medals||{}),sales:{...model.sales,...clean.sales}});persist();syncChapterSlider();if(!nav.querySelector('[aria-current=page]'))moreButton.setAttribute('aria-current','page');if(page==='explore')renderExplore();if(page==='area-guide')renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();if(page==='challenges')renderChallenges();if(page==='trophies')renderTrophies();if(page==='progress')renderOverview()}
 window.ExplorerApp={exportData:()=>structuredClone(model),validate:validModel,merge,refresh:()=>{if(!nav.querySelector('[aria-current=page]'))moreButton.setAttribute('aria-current','page');if(page==='explore')renderExplore();if(page==='area-guide')renderAreaGuide();if(page==='collectibles')renderCollectibles();if(page==='activities')renderActivities();if(page==='challenges')renderChallenges();if(page==='trophies')renderTrophies();if(page==='progress')renderOverview()},reset:()=>{model=initial();persist();syncChapterSlider();window.leonidaPhotoContext=null;go('start')}};
 document.querySelectorAll('footer p').forEach(p=>{if(p.textContent.includes('VERSIE 1.1'))p.innerHTML='LEONIDA EXPLORER <span>· VERSIE 2.4 · BOUWVERSIE</span>'});
 // Stil omschakelen bij een volgende opening; niet tijdens het laatste afvinken.
 window.addEventListener('hashchange',()=>{const hash=location.hash.slice(1),next={map:'explore',stats:'progress',explore:'intro'}[hash]||hash;if(['start','intro','explore','area-guide','collectibles','activities','challenges','trophies','progress','journal'].includes(next))go(next)});
 go('start');
})();
