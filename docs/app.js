'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const icons={
ua:'M12 2 22 12 12 22 2 12Z',
surface:'M8 3 3 21h18L16 3ZM12 6v3m0 4v4',
gps:'M20 12a8 8 0 11-16 0 8 8 0 0116 0M12 1v4m0 14v4M1 12h4m14 0h4M15 12a3 3 0 11-6 0 3 3 0 016 0',
shade:'M2 12a10 9 0 0120 0H2ZM12 3v-2M12 12v9m-5 0h10M12 3Q8 6 8 12M12 3q4 3 4 9',
labels:'M3 5h18v5M12 5v15M8 20h8',
bench:'M4 6h16v6H4zM2 16h20M5 16v4m14-4v4M6 12v4m12-4v4',
plus:'M4 12h16M12 4v16',minus:'M4 12h16',close:'M5 5l14 14M19 5 5 19',
pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1116 0ZM15 10a3 3 0 11-6 0 3 3 0 016 0',
map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15m6-12v15',
book:'M5 3h15v18H5zM3 7h4m-4 5h4m-4 5h4M11 8h5m-5 4h4',
info:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 11v6M12 7v.5',
download:'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
search:'M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6',
focus:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M15 12a3 3 0 11-6 0 3 3 0 016 0',
tree:'M12 16v6M7 17a5 5 0 01-1-10 6 6 0 0112 0 5 5 0 01-1 10Z',
canopy:'M20 3C17 6 5 2 5 12a7 7 0 0012 5c4-4 3-10 3-14M3 21l11-11',
layers:'M2 8l10-5 10 5-10 5Zm0 5 10 5 10-5M2 18l10 5 10-5',
building:'M5 21V3h14v18zM9 7h1m4 0h1m-6 4h1m4 0h1m-5 10v-6h4v6',
path:'M4 19h12a4 4 0 000-8H8a3 3 0 010-6h11M6 19a2 2 0 11-4 0 2 2 0 014 0M22 5a2 2 0 11-4 0 2 2 0 014 0'};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.i)));
const [L,T,sx,sy,W,H]=atlas.bounds,canvas=$('map'),g=canvas.getContext('2d'),panel=$('panel'),dlg=$('modal');
const layers={ua:false,surface:true,bench:true,canopy:true,building:true,labels:true,path:true,tree:false,idea:true,shade:true};
let local={records:[],notes:[]},key='ua-bench-atlas-1';
try{local=JSON.parse(localStorage.getItem(key))||local}catch{}
let gpsFix=null,benches=[],selected=null,page='overview',placement='',cx=840,cy=1310,z=1,w,h,targets=[],preset='core',draft=null;
// Keep the original OSM attributes intact and resolve campus names before indexing.
const searchKey=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
for(const b of atlas.building){
 if(!b[4])continue;
 const original=b[0], entry=universityNames[b[2].join(',')]||universityNames[original];
 const [full,short,url,aliases]=entry||[original,original,'',''];
 b.full=full;b.source=url;
 b[0]=short;
 // The imported name incorrectly described both CAPLA buildings as West.
 b.search=searchKey([short,full,aliases,short.startsWith('CAPLA ')?'':original].join(' '));
}
let focusBuilding=null,labelBoxes=[];
const titles=['CAPLA East','CAPLA West','Modern Languages','Old Main','Main Library','Centennial Hall','Harvill','Student Union','McKale Center','Administration','Education','Banner University Medical Center Tucson'];
const buildings=atlas.building.filter(b=>b[4]&&b[0]).sort((a,b)=>b[3]-a[3]);
const named=buildings.filter((a,i)=>buildings.findIndex(b=>b[0]===a[0])===i);
const nearest=b=>named.reduce((a,c)=>dist(b,c)<dist(b,a)?c:a),dist=(a,b)=>Math.hypot(a.x-b[2][0],a.y-b[2][1]);
const coords=b=>[+(L+b.x/sx).toFixed(7),+(T-b.y/sy).toFixed(7)];
const isIdea=b=>b.kind==='idea'||b.kind==='shade';
const label=b=>b.kind==='ua'||b.kind==='pair'?b.code:b.kind==='shade'?'Shade suggestion '+b.code:b.kind==='idea'?'Bench suggestion '+b.code:'Bench '+b.code;
const notesFor=b=>local.notes.filter(n=>n.id===b.id).sort((a,b)=>b.time.localeCompare(a.time));
function refresh(){
 benches=[...atlas.bench.map((b,i)=>({...b,code:'B'+String(i+1).padStart(3,'0'),kind:'osm'})),...local.records];
 for(let b of benches)b.place=nearest(b)[0];
}
refresh();
const poly=(rings)=>{const p=new Path2D();for(let ring of rings){p.moveTo(...ring[0]);for(let pt of ring.slice(1))p.lineTo(...pt);p.closePath()}return p};
const surfaces=prepareSurfaces();
for(const p of surveyPoints)p.place=nearest(p)[0];
const boundary=atlas.region.map(poly);
const campus=(x,y)=>{g.save();g.resetTransform();let ok=boundary.some(p=>g.isPointInPath(p,x,y,'evenodd'));g.restore();return ok};
const lawn=atlas.green.map(r=>poly([r]));
const footprints=atlas.building.map(b=>[poly(b[1]),b[2],b[4],b]);
const byBuilding=new Map(footprints.map(f=>[f[3],f[0]]));
function buildingAt(x,y){
 const label=labelBoxes.find(([l,t,r,d])=>l<=x&&x<=r&&t<=y&&y<=d);
 if(label)return label[4];
 if(!layers.building)return null;
 const [u,v]=world(x,y);
 g.save();g.resetTransform();
 const match=footprints.find(([p,[a,b],inside])=>inside&&Math.abs(a-u)<230&&Math.abs(b-v)<230&&g.isPointInPath(p,u,v,'evenodd'));
 g.restore();return match?.[3]
}
function describeBuilding(b){
 const source=b.source?'<a href="'+esc(b.source)+'" target="_blank" rel="noopener">University of Arizona · View source</a>':b[0]?'OpenStreetMap · Name not checked against a university source.':'This footprint has no confirmed name in this atlas.';
 const intro=b[0]&&b[0]!==b.full?'<p>'+esc(b.full)+'</p>':'';
 const college=b[0].startsWith('CAPLA ')?'<p>College of Architecture, Planning, and Landscape Architecture</p>':'';
 modal(esc(b[0]||'Unnamed building'),intro+college+'<p class="muted">'+source+'</p>');
}
function locateBuilding(b){
 [cx,cy]=b[2];preset='';z=clamp(w/245,2.5,4);layers.building=true;layers.labels=true;selected=null;focusBuilding=b;sheet(false);ui();draw();toast(b.full)
}
const lineGroup=(arr,types)=>{let p=new Path2D();for(let [t,r] of arr)if(types.includes(t)){p.moveTo(...r[0]);for(let v of r.slice(1))p.lineTo(...v)}return p};
const roads=[['service'],['residential','unclassified','living_street','busway'],['primary','secondary','tertiary','primary_link','secondary_link']].map(a=>lineGroup(atlas.road,a));
const walks=lineGroup(atlas.path,['footway','pedestrian','path','cycleway','steps']);
const crown=document.createElement('canvas');crown.width=W;crown.height=H;
const ctx=crown.getContext('2d');ctx.fillStyle='#6db587';
for(let i=0;i<cover.length;i+=3)ctx.fillRect(cover[i],cover[i+1],cover[i+2],1);
const screen=(x,y)=>[(x-cx)*z+w/2,(y-cy)*z+h/2],world=(x,y)=>[cx+(x-w/2)/z,cy+(y-h/2)/z];
const clamp=(x,m,M)=>Math.max(m,Math.min(M,x));
function go(name){
 focusBuilding=null;preset=name; const small=w<540;
 if(name==='core'){cx=small?864:853;cy=1306;z=Math.min(w/(small?485:950),h/535)}
 if(name==='capla'){cx=577;cy=967;z=Math.min(w/(small?195:265),h/205)}
 if(name==='ml'){cx=955;cy=1278;z=Math.min(w/230,h/231)}
 if(name==='all'){cx=W/2;cy=H/2;z=Math.min((w-25)/W,(h-90)/H)}
 draw();
}
function resize(){
 const d=Math.min(devicePixelRatio,2);
 w=canvas.clientWidth;h=canvas.clientHeight;
 canvas.width=w*d;canvas.height=h*d;
 g.setTransform(d,0,0,d,0,0);if(preset)go(preset);else draw();
}
function zoom(f,x=w/2,y=h/2){
 let [u,v]=world(x,y);preset='';z=clamp(z*f,Math.min(w/W,h/H)*.75,13);cx=u-(x-w/2)/z;cy=v-(y-h/2)/z;draw()
}
const shadeIcon=new Path2D(icons.shade),benchIcon=new Path2D(icons.bench), pinIcon=new Path2D(icons.pin);
function draw(){
 if(!w||!h)return;
 cx=w/z<W?clamp(cx,w/z/2,W-w/z/2):W/2;cy=h/z<H?clamp(cy,h/z/2,H-h/z/2):H/2;
 for(let k of ['core','ml','capla','all'])$(k).classList.toggle('active',k===preset);
 g.clearRect(0,0,w,h);g.save();g.translate(w/2-cx*z,h/2-cy*z);g.scale(z,z);
 g.beginPath();g.rect(0,0,W,H);g.clip();g.fillStyle='#ebece9';g.fillRect(0,0,W,H);
 g.fillStyle='#f8f7f2';for(let p of boundary)g.fill(p,'evenodd');
 g.fillStyle='#dcecd3';for(let p of lawn)g.fill(p);
 g.lineJoin='round';g.lineCap='round';
 const stroke=(p,c,k)=>{g.strokeStyle=c;g.lineWidth=k;g.stroke(p)};
 for(let i=0;i<3;i++)stroke(roads[i],'#d3d7da',[5,9,16][i]+1.4/z);
 for(let i=0;i<3;i++)stroke(roads[i],'#fff',[5,9,16][i]);
 if(layers.surface)drawSurfaces();
 if(layers.path&&!compareMode()){ stroke(walks,'#dacfc0',Math.max(1.6/z,2.7));stroke(walks,'#fffcf6',Math.max(.7/z,1.7))}
 const visible=(x,y,m)=>Math.abs(x-cx)<w/2/z+m&&Math.abs(y-cy)<h/2/z+m;
 if(layers.building){
 for(let [p,[x,y],inside] of footprints)if(visible(x,y,165)){
 g.save();g.translate(1.4,2.1);g.fillStyle=inside?'#b4bfcc':'#cdd1d3';g.fill(p,'evenodd');g.restore();
 g.fillStyle=inside?'#d7dfe9':'#e1e4e7';g.fill(p,'evenodd');stroke(p,inside?'#9eaec1':'#c4cbd2',.85/z);
 }}
 if(focusBuilding&&layers.building){const p=byBuilding.get(focusBuilding);g.fillStyle='#b0d1fc';g.fill(p,'evenodd');stroke(p,'#285bbc',2/z)}
 if(layers.canopy&&!compareMode()){ g.save();g.globalAlpha=.8;g.imageSmoothingEnabled=z<2;g.drawImage(crown,0,0);g.restore()}
 if(layers.tree){g.fillStyle='#176850';for(let [x,y] of atlas.tree)if(visible(x,y,4)){g.beginPath();g.arc(x,y,Math.max(1.7/z,.55),0,7);g.fill()}}
 g.setLineDash([5/z,5/z]);for(let p of boundary)stroke(p,'#8097a9',1.25/z);g.restore();
 targets=[];labelBoxes=[];let taken=[];
 if(compareMode())drawComparePoints(taken);
 const pts=compareMode()?[]:benches.filter(b=>visible(b.x,b.y,30/z)&& ((isIdea(b)?layers[b.kind]:layers.bench)||b.id===selected?.id));
 if(!compareMode()&&layers.ua)pts.push(...surveyPoints.filter(b=>visible(b.x,b.y,30/z)));
 if(draft)pts.unshift(draft);
 for(const b of pts.sort((a,b)=>Number(b===draft||b.id===selected?.id)-Number(a===draft||a.id===selected?.id))){
 const [x,y]=screen(b.x,b.y);
 let hit=b.kind!=='ua'&&targets.find(t=>Math.hypot(t.x-x,t.y-y)<(z<1?21:29)&&!t.active&&t.list[0].kind===b.kind);
 if(hit&&z<9){hit.list.push(b);continue}
 targets.push({x,y,list:[b],active:b===draft||b.id===selected?.id});
 taken.push([x-16,y-16,x+16,y+16])
 }
 function text(name,x,y,size,color='#46546a',building=null){
 g.font='600 '+size+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';
 const lines=[''];for(const word of name.split(' ')){let s=(lines.at(-1)+' '+word).trim();if(g.measureText(s).width>(z>2?165:108)&&lines.at(-1))lines.push(word);else lines[lines.length-1]=s}
 if(name==='Modern Languages'){lines.length=0;lines.push('Modern','Languages')}if(lines.length>3){lines.splice(2,lines.length-2,lines[2]+'…')}
 let a=Math.max(...lines.map(l=>g.measureText(l).width))/2+4,b=lines.length*(size+2)/2+4;
 if(building&&building!==focusBuilding&&!building[0].startsWith('CAPLA ')&&((y-b<67&&x-a<485)||(x+a>w-68&&y-b<292)||(x-a<320&&y+b>h-115)))return;
 const offsets=building?[[0,0],[0,-b-5],[0,b+5],[-a*.45,0],[a*.45,0]]:[[0,0]];
 const coords=offsets.find(([dx,dy])=>{
   let X=x+dx,Y=y+dy;
   if(X<a||Y<b||X>w-a||Y>h-b||taken.some(([l,t,r,u])=>l<X+a&&t<Y+b&&r>X-a&&u>Y-b))return false;
   if(dx||dy){let [mx,my]=world(X,Y);g.save();g.resetTransform();let inside=g.isPointInPath(byBuilding.get(building),mx,my,'evenodd');g.restore();return inside}
   return true
 });
 if(!coords)return;
 x+=coords[0];y+=coords[1];
 if(building)labelBoxes.push([x-a,y-b,x+a,y+b,building]);
 taken.push([x-a,y-b,x+a,y+b]);g.strokeStyle='#ffffffee';g.fillStyle=color;g.lineWidth=3;g.lineJoin='round';
 lines.forEach((l,i)=>{let yy=y+(i-(lines.length-1)/2)*(size+2);g.strokeText(l,x,yy);g.fillText(l,x,yy)})
 }
 if(z>.49)text('U A   M A L L',...screen(1040,1368),13,'#437456');
 if(layers.labels){
 const rank=b=>b===focusBuilding?-1:titles.includes(b[0])?titles.indexOf(b[0]):100;
 for(let b of [...named].sort((a,b)=>rank(a)-rank(b))){
 const important=rank(b)<100,cap=b[0].startsWith('CAPLA ');
 if(!visible(...b[2],5)||(!important&&b[3]*z*z<1750)||(important&&z<.54&&b!==focusBuilding))continue;
 let [x,y]=screen(...b[2]);
 if(b[0]==='Modern Languages'&&z>.8)y-=13;
 text(b[0],x,y,cap&&z>=2?17:important||z>2?15:13,important?'#142f52':'#425570',b)
 }
 }
 if(!compareMode())for(let {x,y,list,active} of targets.slice().reverse()){
 if(list[0].kind==='ua'){plotMark(x,y,'ua',z<.8?4:z<2?6:8,active);continue}
 let b=list[0],idea=isIdea(b),multi=list.length>1,r=active?17:multi?15:z<.8?6:z<1.4?11:13;
 g.save();g.translate(x,y);
 if(active){g.beginPath();g.arc(0,0,25,0,7);g.fillStyle=b.kind==='shade'?'#a279ed69':'#ff855d69';g.fill()}
 g.beginPath();g.arc(0,0,r,0,7);g.shadowColor='#0b264e55';g.shadowBlur=5;g.shadowOffsetY=2;
 g.fillStyle=b.kind==='shade'?'#763cb4':idea?'#b84b17':b.kind==='field'?'#087569':'#184fc8';g.fill();g.shadowColor='transparent';g.strokeStyle='white';g.lineWidth=2;g.stroke();
 if(multi){g.fillStyle='white';g.font='bold 14px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(list.length,0,.8)}
 else if(r>8){g.scale(r/17,r/17);g.translate(-12,-12);g.lineWidth=2.3;g.lineCap='round';g.lineJoin='round';g.stroke(b.kind==='shade'?shadeIcon:idea?pinIcon:benchIcon)}
 if(notesFor(b).length){g.beginPath();g.arc(r>8?23:5,r>8?1:-4,r>8?5:3,0,7);g.fillStyle='#168356';g.fill();g.stroke()}
 g.restore()
 }
 drawGPS();
 const meters=[1,2,5,10,20,50,100,200,500].filter(v=>v*z<110).pop()||1;
 $('scale').textContent=meters+' m';$('scale').style.width=meters*z+'px';
}

function ui(){
 $('compare').classList.toggle('active',page==='compare');
 $('overview').classList.toggle('active',page==='overview');
 $('explore').className=page==='explore'?'active':'';$('notes').className=page==='notes'?'active':'';
 $('sheet').innerHTML=icon('layers')+(document.body.classList.contains('open')?'Show map':placement?'Details':page==='overview'?'Overview':page==='compare'?'Compare':'Explore');
 panel.scrollTop=0;
 if(selected)return selected.kind==='ua'?uaDetail(selected):detail(selected);
 if(compareMode())return showComparison();
 if(page==='overview')return overview();
 if(page==='notes'){
 panel.innerHTML='<h2>Field notes</h2><p class="muted">Saved in this browser only. Export your work before changing devices.</p><button class="wide primary" id="newbench">Record an existing bench</button><hr><h3>Suggested locations · '+local.records.filter(isIdea).length+'</h3><div id="ideas"></div><hr><h3>My bench records</h3><div id="visits"></div>';
 $('newbench').onclick=()=>start('field');
 const ideas=benches.filter(isIdea),others=benches.filter(b=>b.kind==='field'||notesFor(b).length);
 rows($('ideas'),ideas);rows($('visits'),others);
 if(!ideas.length)$('ideas').innerHTML='<p class="muted">Choose a bench or shade suggestion on the map to get started.</p>';
 if(!others.length)$('visits').innerHTML='<p class="muted">Select a mapped bench to log a visit.</p>';
 return
 }
 panel.innerHTML='<div class="search row">'+icon('search')+'<input id="q" type="search" placeholder="Find a building or bench ID" aria-label="Search buildings and benches"></div><div id="matches"></div><div id="normal"><div class="stat"><b>'+atlas.bench.length+'</b><span>mapped benches</span></div><p class="muted">OpenStreetMap inventory · not a full census</p><hr><div class="row"><h3>Map layers</h3><button id="reset" class="text">Reset</button></div>'+
 Object.entries({bench:'Mapped & field benches',ua:'UA Benches',surface:'EGIS pedestrian surfaces',idea:'Proposed benches',shade:'Shade improvements',canopy:'Estimated canopy',building:'Buildings',labels:'Building Labels',path:'OSM walking paths',tree:'Tree locations'}).map(([k,v])=>'<label class="layer"><span class="swatch '+k+'">'+icon(k==='idea'?'pin':k)+'</span><span>'+v+(k==='ua'?'<small>'+surveyPoints.length+' · 2022</small>':k==='surface'?'<small>'+surfaces.length+'</small>':(k==='shade'||k==='idea')?'<small>'+local.records.filter(r=>r.kind===k).length+' local</small>':k==='canopy'?'<small>2021 LiDAR</small>':k==='building'?'<small>'+buildingsCount+' on campus</small>':'')+'</span><input type="checkbox" role="switch" data-k="'+k+'" '+(layers[k]?'checked':'')+'></label>').join('')+
 '<p class="muted">Canopy shows estimated crown cover, not shade at a particular time.</p><hr><div class="row"><h3>Bench directory</h3><button id="browse" class="text">View all</button></div><div id="list"></div><button class="wide" id="newbench">Record an existing bench</button></div>';
 $('newbench').onclick=()=>start('field');
 panel.querySelectorAll('[data-k]').forEach(e=>e.onchange=()=>{layers[e.dataset.k]=e.checked;draw()});
 $('reset').onclick=()=>{Object.keys(layers).forEach(k=>layers[k]=!['tree','ua'].includes(k));ui();draw()};
 let sorted=benches.filter(b=>!isIdea(b)).sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));
 rows($('list'),sorted.slice(0,3));$('browse').onclick=()=>{rows($('list'),sorted);$('browse').hidden=true;$('list').scrollIntoView({block:'start'})};
 $('q').oninput=()=>{
 let q=$('q').value.trim().toLowerCase();$('normal').hidden=!!q;
 let arr=q?[...named.filter(b=>searchKey(q)&&b.search.includes(searchKey(q))),...[...benches,...(layers.ua?surveyPoints:[])].filter(b=>(label(b)+' '+b.id+' '+b.place).toLowerCase().includes(q))]:[];
 rows($('matches'),arr);if(q&&!arr.length)$('matches').innerHTML='<p>No matches. Try “Old Main”.</p>';
 };
 $('q').onkeydown=e=>{if(e.key==='Enter')$('matches').querySelector('button')?.click()};
}
const buildingsCount=atlas.building.filter(b=>b[4]).length;
function rows(el,items){
 el.replaceChildren();
 items.forEach(b=>{
 let building=Array.isArray(b),btn=document.createElement('button');btn.className='result';
 btn.innerHTML='<span class="iconbox">'+icon(building?'building':b.kind==='ua'?'ua':b.kind==='shade'?'shade':b.kind==='idea'?'pin':'bench')+'</span><span>'+esc(building?b[0]:label(b))+'<small>'+esc(building?(b.full!==b[0]?b.full:'Building'):'Near '+b.place)+'</small></span><span>'+icon('focus')+'</span>';
 btn.onclick=()=>{if(building)locateBuilding(b);else pick(b)};
 el.append(btn)
 })
}
function sheet(open){document.body.classList.toggle('open',open);$('sheet').innerHTML=icon('layers')+(open?'Show map':placement?'Details':page==='overview'?'Overview':page==='compare'?'Compare':'Explore')}
function pick(b){focusBuilding=null;
 selected=b;cx=b.x;cy=b.y;z=Math.max(3.3,z);preset='';sheet(true);ui();draw()
}
function detail(b){
 const idea=isIdea(b),old=b.kind==='osm',visits=notesFor(b);
 const link=old?'<a target="_blank" rel="noopener" href="https://www.openstreetmap.org/node/'+b.id+'">OSM node '+b.id+'</a>':'Saved locally';
 const grid=idea?'<div class="box break"><b>'+esc(b.reasons?.join(' · '))+'</b>'+(b.period?'<p>When: '+esc(b.period)+'</p>':'')+'<p>'+esc(b.reason)+'</p></div>':'<div class="box">'+['material','seats','backrest','armrest'].map(k=>'<p class="row"><span>'+k[0].toUpperCase()+k.slice(1)+'</span><b>'+esc(b[k]||'Unknown')+'</b></p>').join('')+'</div>';
 panel.innerHTML='<button class="text" id="back">Back to '+(page==='notes'?'field notes':page)+'</button><hr><div class="meta">'+(old?'Mapped bench':idea?'Proposed location':'Field record')+'</div><h2>'+esc(label(b))+'</h2><p>Near '+esc(b.place)+'</p><p class="muted">'+coords(b).reverse().join(', ')+'</p>'+grid+'<p class="muted">'+link+'</p>'+
 (idea?'<p>Your suggestion is saved in this browser only. It has not been sent to the university.</p>':'<button id="shadeHere" class="wide">Suggest shade at this bench</button><hr><h3>Visits · '+visits.length+'</h3><button id="log" class="wide primary">Log a visit</button>'+
 (visits.length?visits.map((n,i)=>'<div class="box break"><b>'+esc(n.status)+'</b><small>'+esc(n.time.replace('T',' · '))+' MST</small><p>'+esc(n.shade)+'</p><p>'+esc(n.note)+'</p><button class="text danger" data-remove="'+i+'">Remove visit</button></div>').join(''):'<p class="muted">No local observations yet. Check the seat at the time of your visit.</p>'))+(!old?'<button class="wide danger" id="remove">Remove local record</button>':'');
 $('back').onclick=()=>switchPage(page);
 if(!idea){$('log').onclick=()=>visit(b);$('shadeHere').onclick=()=>{start('shade');place(b.x,b.y)}}
 if(!old)$('remove').onclick=()=>{if(confirm('Remove this local record and its visits?')){local.records=local.records.filter(r=>r.id!==b.id);local.notes=local.notes.filter(n=>n.id!==b.id);save();switchPage(page)}};
 panel.querySelectorAll('[data-remove]').forEach(e=>e.onclick=()=>{if(confirm('Remove this visit?')){local.notes=local.notes.filter(n=>n!==visits[e.dataset.remove]);save();ui();draw()}});
}
function switchPage(k){compareFocus=null;page=k;selected=null;stop();ui();draw()}
$('compare').onclick=()=>{compareFilter='all';switchPage('compare')};
 $('explore').onclick=()=>switchPage('explore');$('notes').onclick=()=>switchPage('notes');
$('sheet').onclick=()=>sheet(!document.body.classList.contains('open'));
function save(){
 refresh();
 try{localStorage.setItem(key,JSON.stringify(local));toast('Saved in this browser')}catch{toast('Storage unavailable. Export before closing.')}
}
function modal(title,body){
 dlg.innerHTML='<div class="row"><h2>'+title+'</h2><button id="close" aria-label="Close" class="close">'+icon('close')+'</button></div>'+body;$('close').onclick=()=>dlg.close();dlg.showModal()
}
let timer;
function toast(msg){clearTimeout(timer);$('notice').hidden=false;$('notice').textContent=msg;timer=setTimeout(()=>$('notice').hidden=true,3800)}
function stop(){placement='';draft=null;canvas.style.cursor='grab';document.body.classList.remove('placing','shading');$('cool').hidden=false;$('add').innerHTML=icon('bench')+'Suggest a Bench Location';$('notice').hidden=true}
function start(kind){
 if(placement){switchPage(page);sheet(false);return}
 document.body.classList.add('placing');document.body.classList.toggle('shading',kind==='shade');$('cool').hidden=true;
 placement=kind;sheet(false);selected=null;panel.scrollTop=0;draw();canvas.style.cursor='crosshair';
 $('add').innerHTML=icon('close')+'Cancel';if(kind!=='field'){suggest();return}panel.innerHTML='<h2>Record an existing bench</h2><p>Mark a bench you saw on campus that is missing from the map. Zoom in and select its location.</p><p class="muted">This adds a field record in this browser, not a request for new seating.</p>';
 clearTimeout(timer);$('notice').hidden=false;$('notice').textContent='Tap the location of the existing bench.'
}
$('add').onclick=()=>start('idea');
$('cool').onclick=()=>start('shade');

function place(x,y){
 if(!campus(x,y)){toast('Outside the mapped campus. Choose another point or cancel.');return}
 draft={x,y,kind:placement,id:crypto.randomUUID()};if(isIdea(draft)){$('notice').hidden=true;updatePin();return}
 draw();
 const n=benches.filter(b=>Math.hypot(b.x-x,b.y-y)<10&&!isIdea(b)).length;
 modal('Record an existing bench','<p>Near '+esc(nearest(draft)[0])+'</p><p class="muted">'+coords(draft).reverse().join(', ')+'</p>'+
 (n?'<p class="box">'+n+' mapped bench(es) within 10 m. Check for duplicates.</p>':'')+
 '<form id="entry">'+'<label>Material<input name="material" maxlength="45" placeholder="Unknown"></label><label>Backrest<select name="backrest"><option>Unknown</option><option>Yes</option><option>No</option></select></label><label>Seats<input name="seats" type="number" min="1" max="100"></label>'+
 '<p class="muted">Private draft on this device. No personal information, please. Nothing is sent to the university.</p><button class="wide primary">Save bench</button></form>');
 $('entry').onsubmit=e=>{e.preventDefault();let b={...draft,...Object.fromEntries(new FormData(e.target)),code:'F'+draft.id.slice(0,5).toUpperCase(),created:new Date().toISOString()};local.records.push(b);layers.bench=true;dlg.close();stop();save();page='notes';pick(benches.find(a=>a.id===b.id))}
}
dlg.onclose=()=>{if(draft&&placement==='field')switchPage(page)};
function visit(b){
 const now=new Date(Date.now()-7*3600000).toISOString().slice(0,16);
 modal('Log a visit','<p>'+esc(label(b))+' · '+esc(b.place)+'</p><form id="visit"><label>Visit time in Tucson (MST)<input required type="datetime-local" name="time" max="'+now+'" value="'+now+'"></label><label>Bench status<select name="status" id="status"><option>Seen on site</option><option>Not found</option><option>Photo review</option></select></label><label>Shade on the seat<select name="shade" id="shade"><option>Not assessed</option><option>Full shade</option><option>Partial shade</option><option>Full sun</option></select></label><label>Notes (optional)<textarea name="note" maxlength="350" placeholder="Shade source, condition or access"></textarea></label><p class="muted">Stored in this browser only. Do not include personal details.</p><button class="wide primary">Save visit</button></form>');
 $('status').onchange=()=>{let disabled=$('status').value==='Not found';$('shade').disabled=disabled;if(disabled)$('shade').selectedIndex=0};
 $('visit').onsubmit=e=>{e.preventDefault();local.notes.push({id:b.id,shade:'Not assessed',...Object.fromEntries(new FormData(e.target))});dlg.close();save();ui();draw()}
}
$('sources').onclick=()=>modal('About this map','<p>University of Arizona, Tucson · SBE × AI Studio. An independent planning prototype, not a university reporting service.</p><h3>Comparison layers</h3><p><a href="'+surfaceURL+'" target="_blank" rel="noopener">University of Arizona Enterprise GIS · Pedestrian Paths</a> (May 2026) maps surfaces, not a routing network. <a href="'+surveyURL+'" target="_blank" rel="noopener">UA Benches</a> (2022 web map) is an academic point layer, not an official inventory. Both are read-only snapshots. Export includes OSM and local records only.</p><h3>Building names</h3><p>Click a building to see its full name and source. Labels use selected University of Arizona directories, the 2022 campus map and department pages, with OpenStreetMap names for the rest. Short labels help avoid overlaps. Buildings without known names stay unlabeled.</p><h3>What is mapped?</h3><p>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors (ODbL)</a>, December 2026 extract. The dashed outline follows parts of <a href="https://www.openstreetmap.org/relation/6044244" target="_blank" rel="noopener">the campus relation</a> in the study window, including Health Sciences. Detached sites beyond this window are excluded.</p><p>Counts include bench points and building footprints with a representative point inside. Gray buildings beyond campus give context. Paths include steps and cycleways; access has not been verified. Numbers on blue circles group nearby benches. Pin locations and labels may be incomplete.</p><h3>What does green mean?</h3><p>Light green is mapped green space. Darker green estimates canopy from <a href="https://portal.opentopography.org/usgsDataset?dsid=AZ_PimaCo_2_2021" target="_blank" rel="noopener">USGS Pima County 2021 LiDAR</a>. We filtered unclassified returns 2–40 m above ground within 7 m of mapped trees, excluding buildings and areas next to roof returns, then smoothed the 1 m grid. This can miss new trees or retain other objects. It does not predict shade.</p><p>Coordinates use a local, approximate metric scale. A nearby building name is a landmark, not proof of affiliation.</p>');
$('export').onclick=()=>{
 const fc={type:'FeatureCollection',attribution:'© OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright · Local field records and proposals marked separately',features:benches.map(b=>{let {x,y,...prop}=b;return {type:'Feature',geometry:{type:'Point',coordinates:coords(b)},properties:{...prop,visits:notesFor(b)}}})};
 let url=URL.createObjectURL(new Blob([JSON.stringify(fc,null,2)],{type:'application/geo+json'})),a=document.createElement('a');a.href=url;a.download='campus-rest-shade.geojson';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
};
for(let id of ['core','all','ml','capla'])$(id).onclick=()=>{if(!placement){selected=null;sheet(false)}if(id==='capla'){layers.labels=true;layers.building=true}go(id);if(!placement)ui()};
$('fit').onclick=()=>go('core');$('zin').onclick=()=>zoom(1.55);$('zout').onclick=()=>zoom(1/1.55);
const mouse=e=>{let r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
function hit(x,y){return targets.filter(t=>Math.hypot(t.x-x,t.y-y)<18).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]}
let pointers=new Map(),moved=false,origin;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);origin=mouse(e);pointers.set(e.pointerId,origin);moved=pointers.size>1;$('tip').hidden=true};
const gap=()=>{let [a,b]=[...pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
canvas.onpointermove=e=>{
 let [x,y]=mouse(e),old=pointers.get(e.pointerId);
 if(old){
 if(pointers.size===2){let d=gap();pointers.set(e.pointerId,[x,y]);if(d)zoom(gap()/d,x,y);return}
 if(!moved&&Math.hypot(x-origin[0],y-origin[1])<4)return;
 moved=true;preset='';cx-=(x-old[0])/z;cy-=(y-old[1])/z;pointers.set(e.pointerId,[x,y]);draw();return}
 let t=hit(x,y),building=!t&&!placement&&buildingAt(x,y);
 canvas.style.cursor=placement?'crosshair':t||building?'pointer':'grab';
 let tip=$('tip');tip.hidden=!(t||building)||!!placement;
 if(!tip.hidden){
 tip.textContent=building?(building.full||'Unnamed building'):t.list.length>1?t.list.length+' locations · Zoom in':label(t.list[0])+' · '+(t.list[0].place||nearest(t.list[0])[0]);
 tip.style.left=clamp(x+12,4,w-250)+'px';tip.style.top=Math.max(5,y-tip.offsetHeight-15)+'px'
 }
};
canvas.onpointerleave=()=>$('tip').hidden=true;
canvas.onpointercancel=e=>pointers.delete(e.pointerId);
canvas.onpointerup=e=>{
 pointers.delete(e.pointerId);if(moved||pointers.size)return;
 let [x,y]=mouse(e),t=hit(x,y);if(placement)return place(...world(x,y));
 if(compareMode()&&t)return inspectComparison(t.list[0]);
 if(!t){let b=buildingAt(x,y);if(b){$('tip').hidden=true;describeBuilding(b)}else if(selected)switchPage('explore');return}
 const same=targets.filter(u=>Math.hypot(t.x-u.x,t.y-u.y)<5);
 if(same.length>1){
  selected=null;sheet(true);
  panel.innerHTML='<button class="text" id="back">Back</button><h2>At this spot</h2><div id="choices"></div>';
  $('back').onclick=()=>switchPage(page);rows($('choices'),same.flatMap(u=>u.list));return
 }
 if(t.list.length===1)pick(t.list[0]);else{cx=t.list[0].x;cy=t.list[0].y;zoom(2.3)}
};
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.002,-.6,.6)),...mouse(e))};
canvas.onkeydown=e=>{if(e.key==='+'||e.key==='=')zoom(1.5);if(e.key==='-')zoom(1/1.5);
 if(e.key.startsWith('Arrow')){e.preventDefault();preset='';cx+=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*50/z;cy+=(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)*50/z;draw()}
 if(e.key==='Enter'&&placement)place(cx,cy)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dlg.open)switchPage(page)});
if(location.hash==='#compare'){page='compare';sheet(true)}
 if(location.hash==='#capla')preset='capla';
 window.addEventListener('hashchange',()=>{if(location.hash==='#compare'){$('compare').click();sheet(true)}});
window.addEventListener('hashchange',()=>{if(location.hash==='#capla')$('capla').click()});
new ResizeObserver(resize).observe(canvas);resize();ui();

$('about').onclick=()=>{switchPage('explore');sheet(true);$('q').focus()};
$('overview').onclick=()=>switchPage('overview');
function overview(){
 const legend=[
 ['bench','Mapped benches','Blue numbers group nearby benches. Zoom in to see each one.'],
 ['idea','Proposed benches','Locations you suggested for new seating.'],
 ['shade','Shade improvements','Places where you would like more shade.'],
 ['canopy','Estimated tree canopy','Based on 2021 LiDAR. Shade changes with the time of day.'],
 ['building','Buildings','Select a footprint to see its name and source.'],
 ['surface','EGIS pedestrian surfaces','Teal areas show walkways, stairs and ramps.'],
 ['path','OSM walking paths','Mapped routes may include steps.']
 ];
 if(layers.ua)legend.splice(1,0,['ua','UA Benches','Diamonds show points from the 2022 academic map.']);
 if(local.records.some(r=>r.kind==='field'))legend.splice(1,0,['field','Field records','Existing benches you added in this browser.']);
 panel.innerHTML=`<section class="intro"><div class="eyebrow">University of Arizona · Tucson</div>
 <h2>Where do you need a break?</h2>
 <p>Suggest a new bench or more shade along your walk. Found a bench that isn’t on the map?</p>
 <button id="record" class="text">${icon('plus')} Record an existing bench</button></section>
 <div class="row legendTitle"><h3>Map Legend</h3><button class="text" id="editLayers">${icon('layers')} Layers</button></div>
 <div class="keyList">${legend.map(([k,title,desc])=>`<div><span class="swatch ${k}">${icon(k==='idea'?'pin':k==='field'?'bench':k)}</span><div><b>${title}</b><small>${desc}</small></div></div>`).join('')}</div>
 <section class="siteNotes"><h3>Site Notes</h3><ul>
 <li>Look for gaps between rest stops. Keep paths, curb ramps and entrances clear.</li>
 <li>For shade, tell us when you use the spot. A bench in morning shade may be in full sun by afternoon.</li>
 <li>Can’t find a mapped bench? Select its marker, then choose Log a visit → Not found.</li></ul></section>
 <p class="muted privacy">Independent prototype. Your suggestions stay in this browser and are not sent to the university.</p>
 <small>Inspired by <a href="https://bluebikes.com/suggest-a-station" target="_blank" rel="noopener">Bluebikes</a> and <a href="https://github.com/openplans/shareabouts" target="_blank" rel="noopener">Shareabouts</a>.</small>`;
 $('record').onclick=()=>start('field');
 $('editLayers').onclick=()=>switchPage('explore')
}
function suggest(){
 const shade=placement==='shade';
 const reasons=shade?['An exposed bench','A sunny walking route','A place where people wait','A building entrance','Another reason']:['Long walk without a place to rest','Shade at this spot','Near a building entrance','Near a transit stop','More accessible seating needed','Another reason'];
 sheet(true);
 document.querySelectorAll('nav button').forEach(e=>e.classList.remove('active'));
 panel.innerHTML=`<div class="meta">Campus planning</div><h2>${shade?'Suggest a Shade Improvement':'Suggest a Bench Location'}</h2>
 <div class="box" id="here" aria-live="polite">Select a spot on the map. Tap again to move the pin.</div>
 <form id="suggest"><fieldset><legend>${shade?'What needs shade?':'Why here?'}</legend><p class="muted">Choose all that apply.</p>
 ${reasons.map(s=>'<label class="check"><input type="checkbox" name="reasons" value="'+s+'">'+s+'</label>').join('')}</fieldset>
 ${shade?'<label>When is shade needed most?<select name="period"><option>Not sure</option><option>Morning</option><option>Midday</option><option>Afternoon</option><option>Throughout the day</option></select></label>':''}
 <label>Tell us more (optional)<textarea name="reason" rows="2" maxlength="350" placeholder="${shade?'What have you noticed here?':'When would you use this bench?'}"></textarea></label>
 <p class="muted">Saved in this browser only. Please omit personal details. No request is sent to the university.</p><button class="wide primary" id="submit" disabled>Save suggestion</button></form>`;
 $('suggest').onchange=enable;
 $('suggest').onsubmit=e=>{
 e.preventDefault();let form=new FormData(e.target);if(!draft||!form.has('reasons'))return;
 const b={...draft,reasons:form.getAll('reasons'),reason:form.get('reason'),created:new Date().toISOString(),code:(shade?'H':'S')+draft.id.slice(0,5).toUpperCase()};
 if(shade)b.period=form.get('period');
 local.records.push(b);layers[b.kind]=true;stop();save();page='notes';pick(benches.find(a=>a.id===b.id))
 };
}
function enable(){$('submit').disabled=!draft||!$('suggest').querySelector(':checked')}
function updatePin(){
 const distances=benches.filter(b=>!isIdea(b)).map(b=>Math.hypot(b.x-draft.x,b.y-draft.y));
 const nearby=local.records.filter(b=>b.kind===draft.kind&&Math.hypot(b.x-draft.x,b.y-draft.y)<=25).length;
 $('here').innerHTML='<b>Near '+esc(nearest(draft)[0])+'</b><small>'+(Math.min(...distances)<1?'This spot matches a bench on the map.':'Nearest recorded bench: ~'+Math.round(Math.min(...distances))+' m in a straight line. Walking distance may be longer.')+'</small>'+
 (nearby?'<small>Similar suggestions on this device within 25 m: '+nearby+'.</small>':'')+'<small>Tap again to move the pin.</small>';
 enable();sheet(true);draw()
}

// Only a one-time, in-memory fix. Placement always requires a separate user action.
function drawGPS(){
 if(!gpsFix)return;
 const [x,y]=screen(gpsFix.x,gpsFix.y);
 g.save();g.beginPath();g.arc(x,y,gpsFix.radius*z,0,2*Math.PI);
 g.fillStyle='#007c9126';g.strokeStyle='#007c9188';g.lineWidth=1;g.fill();g.stroke();
 g.beginPath();g.arc(x,y,8,0,2*Math.PI);g.fillStyle='#007c91';g.strokeStyle='white';g.lineWidth=3;g.fill();g.stroke();g.restore()
}
const locator=$('locate');
function setFix(fix){
 gpsFix=fix;
 locator.title=fix?'Clear my location':'Find my location';
 locator.setAttribute('aria-label',locator.title);
 locator.setAttribute('aria-pressed',String(!!fix));
 $('accuracy').hidden=!fix;
 if(fix){
  $('accuracy').textContent='Location snapshot · ±'+Math.ceil(fix.radius)+' m';
  cx=fix.x;cy=fix.y;preset='';z=clamp(Math.min(w,h)/Math.max(110,fix.radius*3),.85,4)
 }
 draw()
}
locator.onclick=()=>{
 if(gpsFix)return setFix(null);
 if(!navigator.geolocation)return toast('Location is unavailable. You can still choose a spot on the map.');
 modal('Find my location','<p>Center the map on your approximate location once. The map does not track you, save your GPS reading or include it in the export.</p><p>You can choose a spot manually instead. Tap the location button again to clear the marker.</p><button id="allow" class="wide primary">Use my location once</button><button id="manual" class="wide">Continue without GPS</button>');
 $('manual').onclick=()=>dlg.close();
 $('allow').onclick=()=>{
  dlg.close();locator.disabled=true;toast('Finding your location…');
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
   locator.disabled=false;
   const x=(c.longitude-L)*sx,y=(T-c.latitude)*sy;
   if(x<0||x>W||y<0||y>H)return toast('Outside this map. Choose a campus location manually.');
   $('notice').hidden=true;setFix({x,y,radius:c.accuracy})
  },err=>{locator.disabled=false;toast((err.code===1?'Location access was declined.':'Could not find your location.')+' Choose a spot manually.')},{timeout:10000,maximumAge:0,enableHighAccuracy:true})
 }
};
