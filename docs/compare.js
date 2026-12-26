'use strict';
const surveyURL='https://www.arcgis.com/home/item.html?id=0c08b1bf41de446f96f4628c7ba09074';
const surfaceURL='https://www.arcgis.com/home/item.html?id=41a113c6045346f682a60be845ffba53';
const surveyPoints=uaSurvey.points.map(([n,x,y])=>({id:'ua-'+n,code:'UA '+n,kind:'ua',x,y}));
const surveyById=new Map(surveyPoints.map(p=>[p.id,p]));
const uniqueUA=new Set(surveyPoints.map(p=>p.x+','+p.y)).size;
let radius=5,compareFilter='all',compareFocus=null;
const compareMode=()=>page==='compare'&&!placement;
const symbols={osm:'Unpaired OSM benches',ua:'Unpaired UA points',pair:'Possible pairs'};
const palette={osm:'#124cc9',ua:'#bd3f12',pair:'#00675d'};
const cmpIcon=k=>'<i class="keyMark '+k+'" aria-hidden="true"></i>';
function comparisons(){
 const list=uaSurvey.pairs[radius],paired=new Set(),result=[];
 const base=benches.filter(p=>p.kind==='osm');
 for(const [id,n,d] of list){
  const o=base.find(b=>b.id===id),u=surveyById.get('ua-'+n);
  paired.add(o.id);paired.add(u.id);
  result.push({id:'pair-'+id,kind:'pair',x:(o.x+u.x)/2,y:(o.y+u.y)/2,o,u,d,code:o.code+' + '+u.code})
 }
 return result.concat([...base,...surveyPoints].filter(b=>!paired.has(b.id)));
}
function prepareSurfaces(){
 return uaSurfaces.map(([,rings])=>{
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const ring of rings)for(const [x,y] of ring){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  return [poly(rings),l,t,r,b]
 })
}
function drawSurfaces(){
 g.save();g.fillStyle='#b1dcdb';g.strokeStyle='#7dacae';g.lineWidth=.55/z;
 for(const [shape,l,t,r,b] of surfaces){
  if(l>cx+w/(2*z)||r<cx-w/(2*z)||t>cy+h/(2*z)||b<cy-h/(2*z))continue;
  g.fill(shape,'evenodd');if(z>1.3)g.stroke(shape)
 }
 g.restore()
}
function plotMark(x,y,k,r,active){
 g.save();g.translate(x,y);g.fillStyle=palette[k];g.strokeStyle='#fff';g.lineWidth=1.8;
 if(active){g.beginPath();g.arc(0,0,r+6,0,7);g.lineWidth=3;g.stroke();g.strokeStyle='#102744';g.lineWidth=1.8;g.stroke();g.strokeStyle='white'}
 g.beginPath();
 if(k==='ua'){g.moveTo(0,-r*1.25);g.lineTo(r*1.25,0);g.lineTo(0,r*1.25);g.lineTo(-r*1.25,0);g.closePath()}
 else g.arc(0,0,r,0,7);
 g.fill();g.stroke();
 if(k==='pair'){g.beginPath();g.arc(0,0,r*.45,0,7);g.fillStyle='white';g.fill()}
 g.restore()
}
function drawComparePoints(taken){
 const points=comparisons().filter(b=>compareFilter==='all'||compareFilter===b.kind);
 const r=z<.7?4:z<2?5.8:7.4;
 for(const b of points.reverse().sort((a,b)=>Number(a.id===compareFocus)-Number(b.id===compareFocus))){
  const [x,y]=screen(b.x,b.y);if(x< -80||x>w+80||y< -80||y>h+80)continue;
  const active=compareFocus===b.id;
  targets.push({x,y,list:[b],active});taken.push([x-r,y-r,x+r,y+r]);
  if(b.kind==='pair'&&z>=5){
   const p=screen(b.o.x,b.o.y),q=screen(b.u.x,b.u.y);
   g.save();g.beginPath();g.moveTo(...p);g.lineTo(...q);g.strokeStyle='white';g.lineWidth=6;g.stroke();
   g.strokeStyle=palette.pair;g.lineWidth=3;g.stroke();g.restore();
   for(const [a,c] of [p,q]){targets.push({x:a,y:c,list:[b],active});plotMark(a,c,'pair',5,false)}
  }
  plotMark(x,y,b.kind,b.kind==='pair'?r+2:r,active)
 }
}
function showComparison(){
 const count=uaSurvey.pairs[radius].length,n=atlas.bench.length,m=surveyPoints.length;
 const total={pair:count,osm:n-count,ua:m-count};
 const bar=(label,num)=>`<div class="ratio"><div class="row"><span>${label}</span><b>${count} / ${num} · ${(count/num*100).toFixed(1)}%</b></div><div><span style="width:${100*count/num}%"></span></div></div>`;
 panel.innerHTML=`<section class="comparison">
 <div class="eyebrow">Campus-wide · Two sources</div>
 <h2>Where do the records overlap?</h2>
 <p>Compare ${n} OpenStreetMap benches with ${m} points from the UA Benches map.</p>
 <fieldset><legend>Maximum distance</legend><div class="radiusSet">${[3,5,10].map(k=>`<button data-radius="${k}" aria-pressed="${radius===k}">${k} m</button>`).join('')}</div></fieldset>
 <div class="summary" aria-live="polite"><strong>${count}</strong> possible pairs within ${radius} m
 ${bar('OpenStreetMap',n)}${bar('UA Benches',m)}</div>
 <div class="row"><h3>Show on map</h3><button class="text" data-filter="all" aria-pressed="${compareFilter==='all'}">Show all</button></div>
 ${['pair','osm','ua'].map(k=>`<button class="filterRow" data-filter="${k}" aria-pressed="${compareFilter===k}">${cmpIcon(k)}${symbols[k]}<b>${total[k]}</b></button>`).join('')}
 <label class="layer"><span class="swatch surface">${icon('surface')}</span>EGIS pedestrian surfaces<input aria-label="EGIS pedestrian surfaces" type="checkbox" role="switch" id="surf" ${layers.surface?'checked':''}></label>
 <div id="compareInfo" aria-live="polite"></div>
 <p class="muted">Select a marker to inspect it. A nearby point may represent a different seat.</p>
 <details><summary>How we match records</summary><p>Each point can appear in one pair. We maximize the number of pairs within the selected straight-line distance, then minimize their total distance. Rings show midpoints. At high zoom, a line joins the original points.</p>
 <p>Counts cover the whole study area, even when you zoom in. An unpaired point may still have a neighbor that is paired with another record. Your field records and suggestions are excluded.</p>
 <p>The 2022 UA map contains ${m} records at ${uniqueUA} distinct coordinates. We keep all records, including those at the same spot. Observation dates are missing.</p></details>
 <p class="muted"><a href="${surveyURL}" target="_blank" rel="noopener">UA Benches</a> · <a href="${surfaceURL}" target="_blank" rel="noopener">University of Arizona EGIS</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OSM</a></p>
 </section>`;

 $('surf').onchange=e=>{layers.surface=e.target.checked;draw()};
 panel.querySelectorAll('[data-radius],[data-filter]').forEach(btn=>btn.onclick=()=>{
  const {radius:distance,filter}=btn.dataset;
  if(distance)radius=Number(distance);else compareFilter=filter;
  const top=panel.scrollTop;
  compareFocus=null;showComparison();panel.scrollTop=top;draw();
  panel.querySelector(distance?'[data-radius="'+distance+'"]':'[data-filter="'+filter+'"]').focus({preventScroll:true})
 });
 const point=comparisons().find(p=>p.id===compareFocus);
 if(point)showRecord(point)
}
function showRecord(b){
 const pairs=b.kind==='pair';
 const ua=pairs?b.u:b.kind==='ua'?b:null;
 const dup=ua?surveyPoints.filter(u=>u.x===ua.x&&u.y===ua.y):[];
 const el=$('compareInfo');
 el.innerHTML=`<div class="box"><b>${esc(b.code)}</b> · ${pairs?b.d.toFixed(2)+' m apart':symbols[b.kind]}<small>Near ${esc(nearest(b)[0])}</small>${dup.length>1?'<small>Same coordinates: '+dup.map(u=>u.code).join(', ')+'</small>':''}
 <button class="text" id="pairZoom">Zoom to location</button></div>`;
 $('pairZoom').onclick=()=>{preset='';cx=b.x;cy=b.y;z=12;sheet(false);draw()}
}
function inspectComparison(b){
 compareFocus=b.id;sheet(true);showRecord(b);
 $('compareInfo').scrollIntoView({block:'nearest'});draw()
}
function uaDetail(b){
 const ids=surveyPoints.filter(p=>p.x===b.x&&p.y===b.y).map(p=>p.code);
 panel.innerHTML=`<button class="text" id="back">Back to ${page}</button><hr>
 <div class="meta">UA Benches · 2022 map</div><h2>${ids.join(' / ')}</h2>
 <p>Near ${esc(nearest(b)[0])}</p><p class="muted">${coords(b).reverse().join(', ')}</p>
 <p>This point comes from an academic map. Its observation date is unknown. Check the location before adding it to the bench inventory.</p>
 <button class="wide primary" id="checkPoint">Compare records here</button>
 <p><a href="${surveyURL}" target="_blank" rel="noopener">View UA Benches</a></p>`;
 $('back').onclick=()=>switchPage(page);
 $('checkPoint').onclick=()=>{compareFilter='all';switchPage('compare');inspectComparison(comparisons().find(f=>f.id===b.id||f.u?.id===b.id))}
}
