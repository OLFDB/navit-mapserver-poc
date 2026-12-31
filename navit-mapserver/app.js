const $ = selector => document.querySelector(selector);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const list = $('#list');
const search = $('.search input');
const filter = $('select');
const tip = $('#tip');
const repo = 'navit-gps/gh-actions-mapserver';
const continents = {
  europe: 'Europe', africa: 'Africa', asia: 'Asia',
  'north-america': 'North America', 'central-america': 'Central America',
  'south-america': 'South America', 'australia-oceania': 'Oceania', antarctica: 'Antarctica'
};
const translations = {
  sachsen:'Saxony', niedersachsen:'Lower Saxony', hessen:'Hesse',
  'basse-normandie':'Lower Normandy', 'haute-normandie':'Upper Normandy',
  bourgogne:'Burgundy', picardie:'Picardy', guyane:'French Guiana', reunion:'Réunion',
  'noord-brabant':'North Brabant', 'noord-holland':'North Holland', 'zuid-holland':'South Holland',
  dolnoslaskie:'Lower Silesia', 'kujawsko-pomorskie':'Kuyavia-Pomerania', lodzkie:'Łódź',
  lubelskie:'Lublin', lubuskie:'Lubusz', malopolskie:'Lesser Poland', mazowieckie:'Masovia',
  opolskie:'Opole', podkarpackie:'Subcarpathia', podlaskie:'Podlaskie', pomorskie:'Pomerania',
  slaskie:'Silesia', swietokrzyskie:'Świętokrzyskie', 'warminsko-mazurskie':'Warmia-Masuria',
  wielkopolskie:'Greater Poland', zachodniopomorskie:'West Pomerania',
  bayern:'Bavaria', 'baden-wuerttemberg':'Baden-Württemberg', thueringen:'Thuringia',
  'sachsen-anhalt':'Saxony-Anhalt', 'nordrhein-westfalen':'North Rhine-Westphalia',
  'rheinland-pfalz':'Rhineland-Palatinate', 'schleswig-holstein':'Schleswig-Holstein',
  'mecklenburg-vorpommern':'Mecklenburg-Vorpommern', england:'England', scotland:'Schottland',
  wales:'Wales', alsace:'Alsace', corse:'Corsica', bretagne:'Brittany',
  'ile-de-france':'Île-de-France', 'rhone-alpes':'Rhône-Alpes', 'provence-alpes-cote-d-azur':'Provence-Alpes-Côte d’Azur',
  centro:'Central Italy', sud:'Southern Italy', 'nord-est':'Northeastern Italy', 'nord-ovest':'Northwestern Italy',
  isole:'Islands', 'centro-oeste':'Central-West', nordeste:'Northeast', norte:'North', sudeste:'Southeast', sul:'South'
};
const downloadIcon = '<svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
const arrow = '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>';
const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ß','ss');
const regionName = slug => translations[slug] || slug.replace(/(^|-)(\w)/g, (_,sep,c) => (sep ? ' ' : '') + c.toUpperCase());
const size = bytes => bytes >= 1e9 ? (bytes/1e9).toLocaleString('en',{maximumFractionDigits:2})+' GB' : Math.round(bytes/1e6)+' MB';
const flag = code => [...code].map(c => String.fromCodePoint(127397+c.charCodeAt(0))).join('');
const mercator = lat => Math.asinh(Math.tan(Math.max(-85,Math.min(85,lat))*Math.PI/180))*180/Math.PI;
const paths = [];
const countries = new Map();
let selected, hovered, scale, x, y, width, height, left, bottom;
let drag;
const mobile = matchMedia('(max-width:760px)');
const data = await fetch('countries.json').then(r=>r.json());
for (const [code,[name,key,point,polygons]] of Object.entries(data)) {
  const path = new Path2D();
  let area = 0;
  for (const poly of polygons) {
    const outer = poly[0];
    for (let i=1;i<outer.length;i++) {
      const [x1,y1] = outer[i-1];
      const [x2,y2] = outer[i];
      area += x1*y2-x2*y1;
    }
    for (const ring of poly) {
      path.moveTo(ring[0][0],-mercator(ring[0][1]));
      for (const [lon,lat] of ring.slice(1)) path.lineTo(lon,-mercator(lat));
      path.closePath();
    }
  }
  const country = {code,name,key,path,area:Math.abs(area)*Math.cos(point[1]*Math.PI/180),lon:point[0],lat:-mercator(point[1]),files:[]};
  paths.push(country);
  if (key && (!countries.has(key) || ['AE','MY','IL','SN','HT','GG','IE','CN'].includes(code))) {
    countries.set(key,country);
  }
}
const labelOrder = [...paths].sort((a,b)=>b.area-a.area);
const date = $('#date');
const calendar = $('#calendar');
const available = new Set();
let month;
let page = 1;
let oldest;
let more = true;
let loadingHistory = false;
let historyError = false;
const latestButton = $('#latest');
const notice = $('#notice');
const releases = new Map();
let latest;
let current;
let request;
function message(text) {
  notice.textContent = text;
  notice.hidden = !text;
}
async function loadRelease(day) {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const main = $('main');
  main.classList.add('loading');
  list.inert = true;
  tip.hidden = true;
  message('Loading maps …');
  let release = releases.get(day);
  let warning = '';
  try {
    if (!release) {
      const endpoint = day ? 'tags/'+day : 'latest';
      const response = await fetch('https://api.github.com/repos/'+repo+'/releases/'+endpoint,{
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])
      });
      if (response.status===404 && day) {
        warning = 'No release is available for this date.';
        return;
      }
      if (!response.ok) throw Error();
      release = await response.json();
      if (!release.assets?.some(a=>a.name.endsWith('.bin'))) throw Error();
    }
    if (controller.signal.aborted) return;
    if (!day) latest = release.tag_name;
    releases.set(release.tag_name,release);
    applyRelease(release);
  } catch {
    if (controller.signal.aborted) return;
    warning = 'Could not load maps for this date.';
    if (!current) {
      const fallback = await fetch('release.json').then(r=>r.json());
      applyRelease(fallback);
      warning = 'GitHub is unavailable. Showing saved maps.';
    }
  } finally {
    if (request===controller) {
      main.classList.remove('loading');
      list.inert = false;
      date.disabled = false;
      $('#day').textContent = new Date(current).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
      latestButton.disabled = current===latest;
      message(warning);
    }
  }
}
function renderCalendar() {
  const year = month.getFullYear();
  const index = month.getMonth();
  const prefix = year+'-'+String(index+1).padStart(2,'0');
  $('#month').textContent = month.toLocaleDateString('en-GB',{month:'long',year:'numeric'});
  $('#next').disabled = prefix >= (latest || current).slice(0,7);
  $('#prev').disabled = !more && prefix <= oldest?.slice(0,7);
  const days = $('#days');
  days.replaceChildren();
  const count = new Date(year,index+1,0).getDate();
  for (let number=1;number<=count;number++) {
    const day = prefix+'-'+String(number).padStart(2,'0');
    const button = document.createElement('button');
    button.textContent = number;
    button.disabled = !available.has(day);
    if (number===1) button.style.gridColumnStart = (month.getDay()+6)%7+1;
    if (day===current) button.setAttribute('aria-current','date');
    button.onclick = ()=>{
      calendar.hidePopover();
      latestButton.disabled = false;
      loadRelease(day);
    };
    days.append(button);
  }
  const status = $('#calendarStatus');
  status.textContent = '';
  if (more && (!oldest || oldest > prefix+'-01')) {
    if (historyError) {
      const retry = document.createElement('button');
      retry.textContent = 'Retry loading dates';
      retry.onclick = ()=>{
        historyError = false;
        renderCalendar();
      };
      status.append(retry);
    } else {
      status.textContent = 'Loading available dates …';
      if (!loadingHistory) loadHistory();
    }
  } else if (!days.querySelector('button:enabled')) {
    status.textContent = 'No maps are available for this month.';
  }
}
async function loadHistory() {
  loadingHistory = true;
  try {
    const response = await fetch('https://api.github.com/repos/'+repo+'/releases?per_page=15&page='+page,{
      signal:AbortSignal.timeout(20000)
    });
    if (!response.ok) throw Error();
    const history = await response.json();
    for (const release of history) {
      const day = release.tag_name;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
      if (!oldest || day<oldest) oldest = day;
      if (release.assets.some(asset=>asset.name.endsWith('.bin'))) available.add(day);
    }
    more = history.length===15;
    page++;
  } catch {
    historyError = true;
  } finally {
    loadingHistory = false;
    if (calendar.matches(':popover-open')) renderCalendar();
  }
}
calendar.onbeforetoggle = event=>{
  if (event.newState !== 'open') return;
  const [year,index] = current.split('-').map(Number);
  month = new Date(year,index-1,1);
  historyError = false;
  const bounds = date.getBoundingClientRect();
  calendar.style.top = bounds.bottom+8+'px';
  calendar.style.left = Math.max(8,Math.min(bounds.left,innerWidth-336))+'px';
  renderCalendar();
};
$('#prev').onclick = ()=>{
  month.setMonth(month.getMonth()-1);
  renderCalendar();
};
$('#next').onclick = ()=>{
  month.setMonth(month.getMonth()+1);
  renderCalendar();
};
latestButton.onclick = ()=>loadRelease(latest);
function applyRelease(release) {
  current = release.tag_name;
  available.add(current);
  for (const country of countries.values()) country.files = [];
  const keys = [...countries.keys()].sort((a,b)=>b.length-a.length);
  for (const asset of release.assets) {
    if (!asset.name.endsWith('.bin')) continue;
    const slug = asset.name.replace(/-\d{4}-\d\d-\d\d\.bin$/, '').replace(/\.bin$/,'');
    const key = keys.find(k=>slug===k || slug.startsWith(k+'-'));
    const continent = Object.keys(continents).find(k=>slug.startsWith(k));
    const label = regionName(slug.slice((key||continent||'').length).replace(/^-/,''));
    if (!key) {
      countries.set(slug,{name:label,key:slug,files:[]});
    }
    countries.get(key||slug).files.push({...asset,label});
  }
  for(const country of countries.values()) {
    country.files.sort((a,b)=>a.label.localeCompare(b.label,'en'));
  }
  if (selected && !selected.files.length) selected = null;
  render();
  draw();
}
function row(country,file) {
  const element = document.createElement(file?'a':'button');
  element.className = 'row';
  if (file) {
    element.href = file.browser_download_url;
    element.title = file.name;
  }
  const label = document.createElement('span');
  label.className = 'name';
  label.textContent = selected ? file.label : country.name;
  if (!selected && file?.label && country.files.length>1) label.textContent += ' · '+file.label;
  if (!selected && country.code) {
    const icon = document.createElement('span');
    icon.className = 'flag';
    icon.textContent = flag(country.code);
    element.append(icon);
  }
  element.append(label);
  if (file) {
    const info = document.createElement('span');
    info.className = 'size';
    info.textContent = size(file.size);
    element.append(info);
  }
  element.insertAdjacentHTML('beforeend',file ? downloadIcon : arrow);
  element.onpointerenter = ()=>highlight(country);
  element.onpointerleave = ()=>highlight(null);
  element.onclick = ()=>file ? highlight(country) : openCountry(country);
  return element;
}
function render() {
  $('#browse').hidden = !!selected;
  $('#details').hidden = !selected;
  list.replaceChildren();
  list.scrollTop = 0;
  if (selected) {
    $('#country').textContent = selected.name;
    for (const file of selected.files) list.append(row(selected,file));
    return;
  }
  const term = normalize(search.value.trim());
  const matches = [...countries.values()].filter(c => {
    if (!c.files.length) return false;
    if (!term) return !filter.value || c.key.startsWith(filter.value);
    return normalize(c.name+' '+c.key).includes(term) ||
      c.files.some(f=>normalize(f.label).includes(term)) ||
      paths.some(p=>p.key===c.key && normalize(p.name).includes(term));
  }).sort((a,b)=>a.name.localeCompare(b.name,'en'));
  $('#count').textContent = matches.length===1 ? '1 result' : matches.length+' countries & territories';
  for (const c of matches) {
    const files = term && c.files.filter(f=>normalize(f.label).includes(term));
    if (files?.length && !normalize(c.name).includes(term)) {
      for (const file of files) list.append(row(c,file));
    } else list.append(row(c,c.files.length===1 ? c.files[0] : null));
  }
  if (!matches.length) list.textContent = 'No maps found.';
}
function openCountry(country) {
  selected = country;
  hovered = null;
  if (country) {
    setClosed(false);
    if (!search.value) filter.value = Object.keys(continents).find(k=>country.key.startsWith(k)) || '';
  }
  render();
  draw();
}
function setClosed(closed) {
  $('aside').classList.toggle('closed',closed);
  $('#toggle').setAttribute('aria-expanded',!closed);
}
$('#toggle').onclick = ()=>setClosed(!$('aside').classList.contains('closed'));
$('#back').onclick = ()=>openCountry(null);
search.oninput = ()=>{
  if(search.value) filter.value='';
  render();
};
filter.add(new Option('All continents',''));
for(const [key,name] of Object.entries(continents)) filter.add(new Option(name,key));
filter.value = 'europe';
filter.onchange = ()=>{
  search.value = '';
  render();
  const views = {
    africa:[18,1,80], asia:[92,34,140], 'north-america':[-100,45,145],
    'central-america':[-80,17,35], 'south-america':[-60,-20,80],
    'australia-oceania':[150,-20,90], antarctica:[0,-78,360]
  };
  const view = views[filter.value];
  if (view) center(view[0],view[1],Math.min(width-left,height-bottom)/view[2]);
  else if(filter.value==='europe') europe();
  else world();
};
function highlight(country) {
  hovered = country;
  draw();
}
function center(lon,lat,zoom) {
  scale = zoom;
  x = (width+left)/2 - lon*scale;
  y = (height-bottom)/2 + mercator(lat)*scale;
  draw();
}
function europe() {
  center(13,50,Math.min((width-left)/56,(height-bottom)/44));
}
function world() {
  center(0,0,Math.min((width-left)/364,(height-bottom)/364));
}
function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  left = mobile.matches ? 0 : 405;
  bottom = mobile.matches ? height*.46 : 0;
  canvas.width = width*devicePixelRatio;
  canvas.height = height*devicePixelRatio;
  europe();
}
function draw() {
  if (!scale) return;
  ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.strokeStyle = '#83b8d044';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const step = scale>12 ? 5 : scale>4 ? 10 : 30;
  for(let lon=-180;lon<=180;lon+=step) {
    ctx.moveTo(x+lon*scale,0);
    ctx.lineTo(x+lon*scale,height);
  }
  for(let lat=-80;lat<=80;lat+=step) {
    ctx.moveTo(0,y-mercator(lat)*scale);
    ctx.lineTo(width,y-mercator(lat)*scale);
  }
  ctx.stroke();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.25/scale;
  ctx.strokeStyle = '#ffffffed';
  for(const c of paths) {
    const active = c.key && (c.key===hovered?.key || c.key===selected?.key);
    ctx.fillStyle = active ? '#216de5' : countries.get(c.key)?.files.length ? '#b9d9c6' : '#dce4df';
    ctx.fill(c.path,'evenodd');
    ctx.stroke(c.path);
  }
  ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labels = [];
  ctx.font = '650 '+(scale<8?11:13)+'px DM, sans-serif';
  for(const c of labelOrder) {
    const px=x+c.lon*scale, py=y+c.lat*scale;
    if(px<left || px>width || py<0 || py>height-bottom) continue;
    if(!c.path || !data[c.code][3].length) {
      ctx.fillStyle='#629c83';
      ctx.beginPath();
      ctx.arc(px,py,4,0,Math.PI*2);
      ctx.fill();
    }
    const w=ctx.measureText(c.name).width/2+4;
    if(px-w<left || px+w>width || py<9 || py>height-bottom-9) continue;
    if(labels.some(l=>Math.abs(l.x-px)<l.w+w && Math.abs(l.y-py)<18)) continue;
    labels.push({x:px,y:py,w});
    ctx.fillStyle = c.key && (c.key===hovered?.key || c.key===selected?.key) ? 'white' : '#355c53';
    ctx.fillText(c.name,px,py);
  }
}
function zoom(factor,px=(width+left)/2,py=(height-bottom)/2) {
  const next = Math.max(Math.min((width-left)/364,(height-bottom)/364),Math.min(250,scale*factor));
  x = px+(x-px)*next/scale;
  y = py+(y-py)*next/scale;
  scale = next;
  draw();
}
$('#plus').onclick = ()=>zoom(1.5);
$('#minus').onclick = ()=>zoom(1/1.5);
$('#world').onclick = world;
canvas.onwheel = e=>{
  e.preventDefault();
  zoom(Math.exp(-e.deltaY*.002),e.offsetX,e.offsetY);
  tip.hidden = true;
};
function hit(e) {
  const lon=(e.offsetX-x)/scale, lat=(e.offsetY-y)/scale;
  ctx.resetTransform();
  const dot = paths.find(c=>!data[c.code][3].length && Math.hypot(c.lon-lon,c.lat-lat)*scale<8);
  return dot || paths.find(c=>ctx.isPointInPath(c.path,lon,lat,'evenodd'));
}
canvas.onpointerdown = e=>{
  canvas.setPointerCapture(e.pointerId);
  drag = {x:e.offsetX,y:e.offsetY,originalX:x,originalY:y};
};
canvas.onpointermove = e=>{
  if(drag) {
    const dx=e.offsetX-drag.x, dy=e.offsetY-drag.y;
    if(Math.hypot(dx,dy)>4) drag.moved=true;
    if(drag.moved) {
      x=drag.originalX+dx;
      y=drag.originalY+dy;
      tip.hidden=true;
      highlight(null);
    }
    return;
  }
  const target=hit(e);
  const c=countries.get(target?.key);
  const available=c?.files.length;
  canvas.style.cursor=available?'pointer':'grab';
  if(hovered!==(available?c:null)) highlight(available?c:null);
  tip.hidden=!target;
  if(target) {
    tip.textContent=target.name+' · '+(!available?'No map available':c.files.length===1?size(c.files[0].size):c.files.length+' maps');
    tip.style.left=Math.min(e.offsetX+14,width-tip.offsetWidth-5)+'px';
    tip.style.top=Math.max(0,e.offsetY-46)+'px';
  }
};
canvas.onpointerleave = ()=>{tip.hidden=true;highlight(null)};
canvas.onpointercancel = ()=>{drag=null};
canvas.onpointerup = e=>{
  const click=drag && !drag.moved;
  drag=null;
  if(!click || list.inert) return;
  const c=countries.get(hit(e)?.key);
  if(!c?.files.length) return;
  if(c.files.length===1) location.assign(c.files[0].browser_download_url);
  else openCountry(c);
};
new ResizeObserver(resize).observe(canvas);
document.fonts.ready.then(draw);
loadRelease().catch(()=>list.textContent='Could not load the map list.');
