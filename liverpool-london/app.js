(function(){
'use strict';
/* A photo journey. Content is in trip.js (window.TRIP), written by build.py. */
var T = window.TRIP, KEY = 'trip_uk_2026b', $ = function(s, r){ return (r || document).querySelector(s); }, view = $('main');
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
var S = { check:{}, choice:{}, auto:{}, me:{}, maps:'' };
try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (var k in o) S[k] = o[k]; } catch (e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
var hi = /[?&]for=([^&#]+)/.exec(location.search); if (hi){ S.me.name = decodeURIComponent(hi[1]).replace(/[^A-Za-z '\-]/g, '').slice(0, 20); save(); }

/* ---------- time ---------- */
var fake = /[?&]at=([^&#]+)/.exec(location.search), skew = fake ? new Date(decodeURIComponent(fake[1])).getTime() - Date.now() : 0;
function now(){ return Date.now() + skew; }
function ms(s){ return new Date(s).getTime(); }
var UK = 'Europe/London', US = 'America/New_York';
function zone(s){ return /-05:00$/.test(s) ? US : UK; }
function clock(t, z){ return new Intl.DateTimeFormat('en-US', { hour:'numeric', minute:'2-digit', timeZone:z || UK }).format(t).replace(/\s/g, ' ').toLowerCase(); }
function dayKey(t){ return new Intl.DateTimeFormat('en-CA', { timeZone:UK, year:'numeric', month:'2-digit', day:'2-digit' }).format(t); }
function until(d){ var m = Math.max(1, Math.round(d / 60000)); if (m < 60) return m + ' min'; var h = Math.floor(m / 60); if (h < 24) return h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); var n = Math.floor(h / 24); return n + (n === 1 ? ' day' : ' days') + (h % 24 ? ' ' + h % 24 + ' h' : ''); }

/* ---------- weather: sets the mood line, and decides beach or museum ---------- */
var W = {}; try { W = JSON.parse(localStorage.getItem(KEY + '_wx') || '{}'); } catch (e) {}
function daily(c, date){ var w = W[c], i; if (w && (i = w.time.indexOf(date)) >= 0) return { hi:w.temperature_2m_max[i], mm:w.precipitation_sum[i], code:w.weather_code[i] }; return (T.weather[c] || {})[date]; }
function mood(d){ var w = daily(d.city, d.date); if (!w) return ''; var c = w.code; return Math.round(w.hi * 9 / 5 + 32) + '°F, ' + (c <= 1 ? 'clear' : c <= 3 ? 'cloudy' : c <= 48 ? 'fog' : c >= 71 && c <= 77 ? 'snow' : w.mm >= 5 ? 'rain' : 'showers'); }
function refresh(){
  if (navigator.onLine === false) return;
  ['Liverpool', 'London'].forEach(function(c){ var g = T.cities[c];
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + g.lat + '&longitude=' + g.lng + '&daily=temperature_2m_max,precipitation_sum,weather_code&timezone=Europe%2FLondon&start_date=2026-12-17&end_date=2026-12-22').then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(function(d){ if (d.daily){ W[c] = d.daily; try { localStorage.setItem(KEY + '_wx', JSON.stringify(W)); } catch (e) {} } }).catch(function(){}); });
}

/* ---------- the plan ---------- */
function chosen(k){
  var c = T.swaps[k]; if (S.choice[k]) return S.choice[k]; if (!c.auto) return c.opts[0]; if (S.auto[k]) return S.auto[k];
  var d = daily(c.auto.city, c.auto.date), v = d && d.mm >= c.auto.mm ? c.auto.wet : c.auto.dry;
  if (!fake && now() >= ms(c.until) - 3 * 3600000){ S.auto[k] = v; save(); } return v;
}
function stops(d){ return d.stops.filter(function(s){ for (var k in s.when || {}) if (chosen(k) !== s.when[k]) return false; return true; }).map(function(s){ return Object.assign({ a:ms(s.t), b:ms(s.e), day:d }, s); }).sort(function(x, y){ return x.a - y.a; }); }
function all(){ return [].concat.apply([], T.days.map(stops)); }
function target(s){ if (s.bed){ var c = s.city || s.day.city, m = S.me[c]; return m ? { name:m, q:m + ', ' + c, city:c } : null; } var p = T.places[s.go || s.place]; return p && p.city ? p : null; }

/* ---------- directions ---------- */
var ios = /iPhone|iPad|Mac/.test(navigator.userAgent);
function app(){ return S.maps || (ios ? 'apple' : 'google'); }
function link(a, p, mode){
  var ll = p.lat != null ? p.lat + ',' + p.lng : '', d = p.q || p.name.split(':')[0] + ', ' + (p.address || p.city), m = { walk:['w', 'walking'], car:['d', 'driving'] }[mode] || ['r', 'transit'];
  if (a === 'apple') return 'https://maps.apple.com/?daddr=' + encodeURIComponent(ll || d) + '&q=' + encodeURIComponent(p.name) + '&dirflg=' + m[0];
  if (a === 'city') return 'https://citymapper.com/directions?' + (ll ? 'endcoord=' + encodeURIComponent(ll) + '&' : '') + 'endname=' + encodeURIComponent(p.name) + (p.address ? '&endaddress=' + encodeURIComponent(p.address) : '');
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(d) + '&travelmode=' + m[1];
}
var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 21 3l-8 18-2-8z"/></svg>';
function go(s, cls){ var p = target(s); return p ? '<a class="' + (cls || 'go') + '" href="' + esc(link(app(), p, s.mode)) + '" target="_blank" rel="noopener">' + ARROW + 'Take me there</a>' : ''; }

/* ---------- pictures ---------- */
function shots(slug, extra){ var L = (T.photos[slug] || []).slice(); if (extra) (T.photos[extra] || []).slice(0, 1).forEach(function(x){ L.splice(1, 0, x); }); return L; }
function lead(d){ return (T.photos[d.lead[0]] || [])[d.lead[1]] || T.cover; }
function img(p, eager, cls){ return '<img src="img/' + p.f + '" alt="' + esc(p.c) + '"' + (cls ? ' class="' + cls + '"' : '') + (eager ? ' fetchpriority="high" decoding="sync">' : ' loading="lazy" decoding="async">'); }
function gallery(L, eager, over, cls){
  return '<div class="gal ' + (cls || '') + '"><div class="reel" tabindex="0" aria-label="Photos, swipe for more">' + L.map(function(p, i){ return '<figure>' + img(p, eager && !i) + (p.d ? '<figcaption>' + esc(p.c) + '. A picture of the dish, not this kitchen.</figcaption>' : '') + '</figure>'; }).join('') + '</div>' + (L.length > 1 ? '<div class="dots" aria-hidden="true">' + L.map(function(x, i){ return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</div>' : '') + '<div class="over">' + over + '</div></div>';
}

/* ---------- what people say ---------- */
function score(v){ return v && v.score ? '<a class="score" href="' + esc(v.score.url) + '" target="_blank" rel="noopener"><b>' + esc(v.score.rating) + '</b>' + (v.score.count ? ' from ' + esc(v.score.count) + ' reviews' : '') + ' on ' + esc(v.score.site) + '</a>' : ''; }
function voices(slug, full){
  var v = T.voices[slug]; if (!v || !v.say.length) return '';
  return '<div class="voices' + (full ? ' full' : '') + '"><h4>What people say</h4><div class="vreel"' + (full ? '' : ' tabindex="0" aria-label="What people say, swipe for more"') + '>' + v.say.map(function(x){ return '<a class="voice" href="' + esc(x.url) + '" target="_blank" rel="noopener"><p>' + esc(x.text) + '</p><small>' + esc(x.who) + (x.when ? ', ' + esc(x.when) : '') + '</small></a>'; }).join('') + '</div>' + score(v) + '</div>';
}

/* ---------- trip ---------- */
function urgent(){ return T.checks.filter(function(c){ return c.urgent && !S.check[c.id] && (!c.until || now() < ms(c.until)); }); }
function home(){
  var t = now(), L = all(), h = '', end = L[L.length - 1], here = null, nx = null, first = ms(T.start);
  L.forEach(function(s){ if (s.a <= t && t < s.b) here = s; else if (s.a > t && !nx) nx = s; });
  if (t < first){
    var u = urgent();
    h = '<section class="cover">' + img(T.cover, true, 'drift') + '<div class="over"><p class="eyebrow">' + (S.me.name ? 'For ' + esc(S.me.name) + '. ' : '') + 'Leaving in ' + until(first - t) + '</p><h1>' + esc(T.title) + '</h1><p>' + esc(T.intro) + '</p></div></section>';
    if (u.length) h += '<a class="first glass" href="#essentials"><b>Before anything else: ' + esc(u[0].title.charAt(0).toLowerCase() + u[0].title.slice(1)) + '</b><span>' + (u.length > 1 ? 'and ' + (u.length - 1) + ' more to do before you fly' : 'the last thing to do before you fly') + '</span></a>';
    h += fly();
  } else if (t < end.b && (here || nx)){
    var s = here || nx, G = s.kind === 'moment' ? shots(s.place, s.extra) : shots(s.go);
    h = '<article class="moment" style="--tone:' + s.day.tone + '">' + gallery(G.length ? G : [lead(s.day)], true, '<p class="eyebrow">' + (here ? 'Now, until ' + clock(s.b, zone(s.e)) + (zone(s.e) !== zone(s.t) ? ' UK time' : '') : 'Next, at ' + clock(s.a, zone(s.t))) + '</p><h1>' + esc(s.title) + '</h1>', 'nowgal') +
      '<div class="panel glass"><p class="tell">' + esc(s.line) + '</p>' + (s.leg ? '<p class="leg">' + esc(s.leg) + '</p>' : '') + go(s, 'btn') + (s.kind === 'moment' ? voices(s.place) : '') + '</div></article>';
    var rest = L.filter(function(x){ return x.a > s.a && x.day === s.day && x.kind === 'moment'; });
    if (rest.length) h += '<h2 class="sec">Still to come today</h2><div class="strip">' + rest.map(function(x){ var p = shots(x.place)[0]; return '<a href="#' + x.day.id + '/' + x.id + '">' + (p ? img(p) : '') + '<b>' + esc(x.title) + '</b><small>' + clock(x.a) + '</small></a>'; }).join('') + '</div>';
    h += '<h2 class="sec">The whole trip</h2>';
  } else h = '<section class="cover">' + img(lead(T.days[T.days.length - 1]), true, 'drift') + '<div class="over"><h1>' + esc(T.after.title) + '</h1><p>' + esc(T.after.line) + '</p></div></section>';
  h += T.days.map(function(d){
    var M = stops(d).filter(function(s){ return s.kind === 'moment'; });
    return '<section class="chapter" style="--tone:' + d.tone + '"><a class="chead" href="#' + d.id + '">' + img(lead(d)) + '<div class="over"><p class="eyebrow">' + esc(d.name) + ' ' + +d.date.slice(8) + ' December</p><h2>' + esc(d.title) + '</h2><p>' + esc(d.line) + '</p></div></a>' +
      (M.length > 1 ? '<div class="strip">' + M.map(function(s){ var p = shots(s.place)[0]; return '<a href="#' + d.id + '/' + s.id + '">' + (p ? img(p) : '') + '<b>' + esc(s.title) + '</b></a>'; }).join('') + '</div>' : '') + '</section>';
  }).join('');
  view.innerHTML = h;
}

/* ---------- the flight: a dotted Earth that turns as he scrolls ---------- */
var R0 = Math.PI / 180, GEO = { mco:[28.43, -81.31], man:[53.36, -2.27], liv:[53.41, -2.98], lon:[51.51, -0.12] };
function vec(p){ var a = p[0] * R0, o = p[1] * R0; return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)]; }
function mix(a, b, t){ var A = vec(a), B = vec(b), w = Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]); if (w < 1e-6) return a; var s = Math.sin(w), x = Math.sin((1 - t) * w) / s, y = Math.sin(t * w) / s, v = [x * A[0] + y * B[0], x * A[1] + y * B[1], x * A[2] + y * B[2]]; return [Math.asin(v[2]) / R0, Math.atan2(v[1], v[0]) / R0]; }
function ease(x){ x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
function fly(){ return '<section class="fly"><div class="sky"><canvas aria-hidden="true"></canvas><div class="flytext"><p class="eyebrow"></p><h2></h2><p class="miles"></p></div></div></section>'; }
function globe(){
  var sec = $('.fly'); if (!sec) return; var cv = $('canvas', sec), c = cv.getContext('2d'), d = Math.min(2.5, devicePixelRatio || 1), W, H, tick = false, stage = -1, miles = 4281;
  var A = vec(GEO.mco), B = vec(GEO.man); miles = Math.round(Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]) * 3959);
  var words = [['Thursday night', 'Out of Orlando'], ['In the dark', 'Over the Atlantic'], ['Friday morning', 'England']];
  function size(){ W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; }
  function draw(){
    tick = false; if (!sec.isConnected) return; var r = sec.getBoundingClientRect(), p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
    var f = ease((p - .08) / .62), z = ease((p - .62) / .34), cam = mix([24, -66], [53.3, -2.9], ease(p / .74)), rad = Math.min(W, H) * .46 * (1 + z * 7.4), cx = W / 2, cy = H * (.43 - z * .04);
    var sa = Math.sin(cam[0] * R0), ca = Math.cos(cam[0] * R0);
    function proj(la, lo, up){ var a = la * R0, o = (lo - cam[1]) * R0, k = Math.cos(a) * Math.cos(o), q = sa * Math.sin(a) + ca * k; return [cx + rad * (up || 1) * Math.cos(a) * Math.sin(o), cy - rad * (up || 1) * (ca * Math.sin(a) - sa * k), q]; }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    var g = c.createRadialGradient(cx, cy, rad * .86, cx, cy, rad * 1.16); g.addColorStop(0, 'rgba(94,160,255,0)'); g.addColorStop(.5, 'rgba(94,160,255,' + (.2 * (1 - z)) + ')'); g.addColorStop(1, 'rgba(94,160,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(8,18,34,' + (.9 - z * .5) + ')'; c.beginPath(); c.arc(cx, cy, rad, 0, 7); c.fill();
    var L = T.globe.w, i, q, s; for (i = 0; i < L.length; i += 2){ q = proj(L[i] / 10, L[i + 1] / 10); if (q[2] < .02) continue; s = 1 + q[2] * 1.15; c.fillStyle = 'rgba(214,230,255,' + ((.28 + q[2] * .66) * (1 - z * .8)) + ')'; c.fillRect(q[0] - s / 2, q[1] - s / 2, s, s); }
    if (z > .02){ L = T.globe.b; c.fillStyle = 'rgba(226,236,255,' + z * .72 + ')'; for (i = 0; i < L.length; i += 2){ q = proj(L[i] / 100, L[i + 1] / 100); c.beginPath(); c.arc(q[0], q[1], .6 + z * 1.05, 0, 7); c.fill(); } }
    c.lineCap = 'round'; c.lineJoin = 'round';
    function path(a, b, t, lift, w){ var n = 64, k, u; c.beginPath(); for (k = 0; k <= n; k++){ u = t * k / n; q = mix(a, b, u); q = proj(q[0], q[1], 1 + Math.sin(u * Math.PI) * lift); k ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.strokeStyle = 'rgba(255,122,51,.22)'; c.lineWidth = w * 4.5; c.stroke(); c.strokeStyle = '#FF8A47'; c.lineWidth = w; c.stroke(); return q; }
    if (f > .002){ q = path(GEO.mco, GEO.man, f, .1 * (1 - z), 2.2); if (f < .999){ c.fillStyle = '#fff'; c.shadowColor = '#FF7A33'; c.shadowBlur = 18; c.beginPath(); c.arc(q[0], q[1], 4, 0, 7); c.fill(); c.shadowBlur = 0; } }
    var y = ease((p - .84) / .14); if (y > 0) path(GEO.liv, GEO.lon, y, 0, 2.2);
    function dot(g, n, dx, dy, al, right){ var q = proj(g[0], g[1]); if (q[2] < 0 || al <= 0) return; c.globalAlpha = al; c.fillStyle = '#FF8A47'; c.beginPath(); c.arc(q[0], q[1], 4.2, 0, 7); c.fill(); c.fillStyle = '#F5F1E8'; c.font = '650 16px Archivo, sans-serif'; c.textAlign = right ? 'right' : 'left'; c.fillText(n, q[0] + dx, q[1] + dy); c.globalAlpha = 1; }
    dot(GEO.mco, 'Orlando', 10, 18, 1 - ease((p - .12) / .16)); dot(GEO.liv, 'Liverpool', -8, -14, z, true); dot(GEO.lon, 'London', 10, 16, ease((p - .84) / .1));
    var st = p < .2 ? 0 : p < .68 ? 1 : 2; if (st !== stage){ stage = st; $('.eyebrow', sec).textContent = words[st][0]; $('h2', sec).textContent = words[st][1]; }
    $('.miles', sec).textContent = Math.round(miles * f).toLocaleString('en-US') + ' miles';
  }
  function ask(){ if (!tick){ tick = true; requestAnimationFrame(draw); } }
  size(); draw(); if (document.fonts) document.fonts.ready.then(ask);
  var rs = function(){ size(); ask(); }; addEventListener('scroll', ask, { passive:true }); addEventListener('resize', rs); globe.off = function(){ removeEventListener('scroll', ask); removeEventListener('resize', rs); };
}

/* ---------- a day ---------- */
function day(d, at){
  var L = stops(d), t = now(), seen = {};
  var h = '<div class="dayrail glass">' + T.days.map(function(x){ return '<a href="#' + x.id + '"' + (x === d ? ' aria-current="page"' : '') + '>' + x.name.slice(0, 3) + ' ' + +x.date.slice(8) + '</a>'; }).join('') + '</div>' +
    '<header class="dayhead">' + img(lead(d), true, 'deep') + '<div class="over"><p class="eyebrow">' + esc(d.city) + (mood(d) ? '. ' + mood(d) : '') + '</p><h1>' + esc(d.title) + '</h1><p>' + esc(d.line) + '</p></div></header>';
  L.forEach(function(s){
    var z = zone(s.t), live = s.a <= t && t < s.b, sw = '';
    Object.keys(s.when || {}).forEach(function(k){ if (seen[k] || t > ms(T.swaps[k].until)) return; seen[k] = 1; var v = chosen(k); sw += T.swaps[k].opts.filter(function(o){ return o !== v; }).map(function(o){ return '<button class="swap" data-a="pick" data-k="' + k + '" data-v="' + o + '">' + esc(T.swaps[k].to[o]) + '</button>'; }).join(''); });
    if (s.kind === 'line') h += '<div class="line" id="s-' + s.id + '"><time>' + clock(s.a, z) + '</time><div><b>' + esc(s.title) + '</b>' + (s.line ? '<p>' + esc(s.line) + '</p>' : '') + '<div class="links">' + go(s, 'tl') + (s.links || []).map(ext).join('') + '</div>' + sw + '</div></div>';
    else h += (s.leg ? '<p class="between"><span>' + esc(s.leg) + '</span></p>' : '') + '<article class="moment" id="s-' + s.id + '">' + gallery(shots(s.place, s.extra), false, '<p class="eyebrow">' + (live ? 'Now, until ' + clock(s.b, zone(s.e)) : clock(s.a, z)) + '</p><h2>' + esc(s.title) + '</h2>') +
      '<div class="panel glass"><p class="tell">' + esc(s.line) + '</p>' + (T.halal[s.place] ? '<p class="halal">' + esc(T.halal[s.place]) + '</p>' : '') + voices(s.place) + '<div class="links">' + go(s) + (T.places[s.place] ? '<a class="tl" href="#place/' + s.place + '">' + esc(T.places[s.place].name.split(':')[0]) + '</a>' : '') + (s.links || []).map(ext).join('') + '</div>' + sw + '</div></article>';
  });
  var i = T.days.indexOf(d), n = T.days[i + 1];
  if (n) h += '<a class="chead next" href="#' + n.id + '" style="--tone:' + n.tone + '">' + img(lead(n)) + '<div class="over"><p class="eyebrow">' + esc(n.name) + '</p><h2>' + esc(n.title) + '</h2></div></a>';
  view.innerHTML = h; view.style.setProperty('--tone', d.tone);
  var c = $('.dayrail [aria-current]'); if (c) c.parentNode.scrollLeft = c.offsetLeft - 100;
  if (at){ var el = $('#s-' + at); if (el){ el.querySelectorAll('.reel figure:first-child img').forEach(function(i){ i.loading = 'eager'; }); jump(el); } }
}
function ext(l){ return '<a class="tl" href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>'; }
function jump(el){ el.scrollIntoView(); requestAnimationFrame(function(){ el.scrollIntoView(); }); }

/* ---------- a place ---------- */
function place(id){
  var p = T.places[id]; if (!p) return home(); var G = shots(id), hrs = p.hours || {}, n = { 18:'Fri', 19:'Sat', 20:'Sun', 21:'Mon' }, st = all().filter(function(s){ return s.place === id; })[0] || [].concat.apply([], T.days.map(function(d){ return d.stops; })).filter(function(s){ return s.place === id; })[0];
  view.innerHTML = '<a class="back glass" href="#map" data-a="back" aria-label="Back">‹</a><article class="moment">' + (G.length ? gallery(G, true, '<p class="eyebrow">' + esc(p.area || p.city) + '</p><h1>' + esc(p.name) + '</h1>', 'nowgal') : '<h1 class="plain">' + esc(p.name) + '</h1>') +
    '<div class="panel glass"><p class="tell">' + esc(st ? st.line : T.tell[id] || p.why) + '</p>' + (T.halal[id] ? '<p class="halal">' + esc(T.halal[id]) + '</p>' : '') + '<a class="btn" href="' + esc(link(app(), p)) + '" target="_blank" rel="noopener">' + ARROW + 'Take me there</a>' + (p.book || p.url ? '<a class="btn quiet" href="' + esc(p.book || p.url) + '" target="_blank" rel="noopener">' + (p.book ? 'Book' : 'Website') + '</a>' : '') + voices(id, true) +
    '<dl class="facts">' + [18, 19, 20, 21].filter(function(d){ return (hrs[d] || '').trim(); }).map(function(d){ return '<dt>' + n[d] + '</dt><dd>' + esc(hrs[d]) + '</dd>'; }).join('') + (p.cost ? '<dt>Cost</dt><dd>' + esc(p.cost) + '</dd>' : '') + (p.address ? '<dt>Where</dt><dd>' + esc(p.address) + '</dd>' : '') + '</dl>' +
    '<p class="by">Photos: ' + G.map(function(x){ return '<a href="' + esc(x.p) + '" target="_blank" rel="noopener">' + esc(x.b) + '</a> (' + esc(x.l) + ')'; }).join(', ') + '. Cropped.</p></div></article>';
}

/* ---------- map ---------- */
var P = { city:'' }, map = null;
function pageMap(){
  if (!P.city) P.city = now() < ms('2026-12-20T09:00:00Z') ? 'Liverpool' : 'London';
  var ids = T.shown.filter(function(i){ return T.places[i].city === P.city && shots(i).length; }); ids.sort(function(x, y){ var m = T.wall.indexOf(x), n = T.wall.indexOf(y); return (m < 0 ? 99 : m) - (n < 0 ? 99 : n); });
  view.innerHTML = '<h1 class="sr">Map</h1><div id="map"></div><div class="cities" role="group">' + ['Liverpool', 'London'].map(function(c){ return '<button data-a="city" data-v="' + c + '" aria-pressed="' + (c === P.city) + '">' + c + '</button>'; }).join('') + '</div><div class="wall">' + ids.map(function(i){ return '<a href="#place/' + i + '">' + img(shots(i)[0]) + '<b>' + esc(T.places[i].name.split(':')[0]) + '</b></a>'; }).join('') + '</div>';
  if (!window.L) return; if (map){ map.remove(); map = null; }
  map = L.map('map', { zoomControl:false, scrollWheelZoom:false }); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom:19, attribution:'© OpenStreetMap' }).addTo(map);
  var b = []; ids.forEach(function(i){ var p = T.places[i]; if (p.lat == null) return; b.push([p.lat, p.lng]); L.marker([p.lat, p.lng], { title:p.name, icon:L.divIcon({ className:'', iconSize:[46, 46], iconAnchor:[23, 23], html:'<span class="ppin" style="background-image:url(img/t/' + shots(i)[0].f + ')"></span>' }) }).addTo(map).on('click', function(){ clicked = true; location.hash = 'place/' + i; }); });
  var c = T.cities[P.city], mid = b.filter(function(q){ return Math.abs(q[0] - c.lat) < (P.city === 'London' ? .02 : .0125) && Math.abs(q[1] - c.lng) < (P.city === 'London' ? .065 : .02); }); if (mid.length) map.fitBounds(mid, { padding:[34, 34] }); else map.setView([c.lat, c.lng], 13);
}

/* ---------- essentials ---------- */
function essentials(part){
  var D = Object.keys(T.prayer), PN = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'], open = T.checks.filter(function(c){ return !c.until || now() < ms(c.until); });
  view.innerHTML = '<div class="ess"><h1>Essentials</h1>' +
    '<section><h2>Before you fly</h2>' + open.map(function(c){ return '<div class="check' + (S.check[c.id] ? ' on' : '') + '"><button role="checkbox" aria-checked="' + !!S.check[c.id] + '" aria-label="' + esc(c.title) + '" data-a="check" data-id="' + c.id + '"><i>✓</i></button><div><b>' + esc(c.title) + '</b><p>' + esc(c.why) + '</p>' + (c.url ? ext([c.act, c.url]) : '') + '</div></div>'; }).join('') + '</section>' +
    '<section id="e-prayer"><h2>Prayer</h2><table><tr><th></th>' + PN.map(function(n){ return '<th>' + n + '</th>'; }).join('') + '</tr>' + D.map(function(d){ return '<tr><td>' + T.prayer[d].day + '</td>' + T.prayer[d].t.map(function(x){ return '<td>' + clock(ms(d + 'T' + x + ':00Z')).replace(/ [ap]m/, '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table><p class="soft">Start times, from the mosques in each city. The qibla is 118° from north.</p></section>' +
    '<section id="e-stay"><h2>Where you are staying</h2><p class="soft">Kept on this phone only.</p>' + [['Liverpool', 'Liverpool hotel or address'], ['London', 'London hotel or address']].map(function(x){ return '<label><span>' + x[1] + '</span><input data-me="' + x[0] + '" value="' + esc(S.me[x[0]] || '') + '" autocomplete="off"></label>'; }).join('') + '<p class="lab">Open directions in</p><div class="cities in" role="group">' + [['apple', 'Apple'], ['google', 'Google'], ['city', 'Citymapper']].map(function(m){ return '<button data-a="maps" data-v="' + m[0] + '" aria-pressed="' + (app() === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div></section>' +
    '<section><h2>Take it with you</h2><p class="soft">Once opened, it also works with no signal.</p><div class="two"><button class="btn quiet" data-a="ics">Calendar</button><a class="btn quiet" href="trip.pdf" target="_blank" rel="noopener">PDF</a><a class="btn quiet" href="places.kml" download>Map pins</a><button class="btn quiet" data-a="share">Share</button></div></section>' +
    '<section><h2>If something goes wrong</h2>' + T.help.map(function(r){ return '<' + (r[2] ? 'a href="' + esc(r[2]) + '"' : 'div') + ' class="hrow"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></' + (r[2] ? 'a' : 'div') + '>'; }).join('') + '</section>' +
    '<section><details><summary>Photographers and sources</summary><p class="soft">' + esc(T.about) + '</p><ul class="cred">' + T.credits.map(function(c){ return '<li><a href="' + esc(c[2]) + '" target="_blank" rel="noopener">' + esc(c[0]) + '</a> ' + esc(c[1]) + '</li>'; }).join('') + '</ul></details></section></div>';
  if (part){ var el = $('#e-' + part); if (el) jump(el); }
}

/* ---------- take it with you ---------- */
function ics(){
  var t = function(s){ return String(s || '').replace(/([\;,])/g, '\\$1').replace(/\n/g, '\\n'); }, z = function(x){ return new Date(x).toISOString().replace(/[-:]|\.\d+/g, ''); };
  var fold = function(s){ var out = '', n = 0; Array.from(s).forEach(function(ch){ var l = new Blob([ch]).size; if (n + l > 73){ out += '\r\n '; n = 1; } out += ch; n += l; }); return out; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//trip//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + T.title].concat([].concat.apply([], all().map(function(s){ var p = target(s) || {}; return ['BEGIN:VEVENT', 'UID:' + s.id + '@uk2026', 'DTSTAMP:20261216T200000Z', 'DTSTART:' + z(s.a), 'DTEND:' + z(s.b), 'SUMMARY:' + t(s.title), 'LOCATION:' + t(p.address || p.name || ''), 'DESCRIPTION:' + t([s.line, s.leg].filter(Boolean).join('\n'))].concat(s.fixed ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t(s.title), 'TRIGGER:-PT60M', 'END:VALARM'] : [], ['END:VEVENT']); })), ['END:VCALENDAR']).map(fold).join('\r\n');
}
function buildPrint(){
  $('#print').innerHTML = '<h1>' + esc(T.title) + '</h1><p>' + esc(T.dates) + '. The pictures are at ' + esc(T.url) + '</p>' + T.days.map(function(d){ return '<section><div class="ph">' + img(lead(d), true) + '<h2>' + esc(d.name) + ' ' + +d.date.slice(8) + ' December<br>' + esc(d.title) + '</h2></div><ul>' + stops(d).map(function(s){ var p = target(s) || {}; return '<li><span>' + clock(s.a, zone(s.t)) + '</span><div><b>' + esc(s.title) + '</b><p>' + esc([s.line, s.leg].filter(Boolean).map(function(x){ return x.replace(/[.\s]+$/, '') + '.'; }).join(' ')) + (p.address ? ' <i>' + esc(p.name.split(':')[0] + ', ' + p.address) + '</i>' : '') + '</p></div></li>'; }).join('') + '</ul></section>'; }).join('') +
    '<section><h2>If something goes wrong</h2><ul>' + T.help.map(function(r){ return '<li class="h"><div><b>' + esc(r[0]) + (/^tel:\+/.test(r[2] || '') ? '. ' + esc(r[2].slice(4).replace(/^\+44(\d{2,3})(\d{3,4})(\d{4})$/, '+44 $1 $2 $3')) : '') + '</b><p>' + esc(r[1]) + '</p></div></li>'; }).join('') + '</ul></section>';
}
window.addEventListener('beforeprint', buildPrint);
function toast(m){ var e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = m; document.body.appendChild(e); setTimeout(function(){ e.remove(); }, 2600); }

/* ---------- getting around ---------- */
var DAY = {}; T.days.forEach(function(d){ DAY[d.id] = d; });
var pos = {}, last = null, cur = '';
function draw(){
  var h = location.hash.slice(1).split('/'), a = h[0]; cur = DAY[a] ? 'day' : a === 'map' || a === 'place' || a === 'essentials' ? a : 'trip';
  if (map && cur !== 'map'){ map.remove(); map = null; }
  view.className = 'v-' + cur; view.style.removeProperty('--tone');
  if (cur === 'day') day(DAY[a], h[1]); else if (cur === 'map') pageMap(); else if (cur === 'place') place(h[1]); else if (cur === 'essentials') essentials(h[1]); else home();
  var tab = cur === 'day' ? 'trip' : cur === 'place' ? 'map' : cur;
  document.querySelectorAll('nav a').forEach(function(x){ if (x.getAttribute('href') === '#' + tab) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  reels(); if (globe.off){ globe.off(); globe.off = null; } globe(); slide();
}
var settled = false;
function slide(still){ var a = $('nav a[aria-current]'), b = $('nav .drop'); if (a && b){ b.style.transition = settled && still !== true ? '' : 'none'; b.style.transform = 'translateX(' + a.offsetLeft + 'px)'; b.style.width = a.offsetWidth + 'px'; settled = settled || document.readyState === 'complete'; } }
function place0(){ slide(true); }
var lastY = 0; addEventListener('scroll', function(){ var y = scrollY, n = $('nav'); if (Math.abs(y - lastY) < 12) return; n.classList.toggle('small', y > lastY && y > 160); lastY = y; }, { passive:true });
addEventListener('resize', place0); addEventListener('load', place0); if (document.fonts) document.fonts.ready.then(place0);
var clicked = false, shot = null;
var moved = false;
function route(){
  moved = true;
  if (last != null) pos[last] = scrollY; var key = location.hash || '#trip', back = !clicked; clicked = false;
  var run = function(){ draw(); if (back && pos[key] != null) window.scrollTo(0, pos[key]); else if (!/\//.test(key) || cur === 'place') window.scrollTo(0, 0); last = key; if (shot && !back){ var big = arg1(key); if (big) big.style.viewTransitionName = 'shot'; setTimeout(function(){ if (big) big.style.viewTransitionName = ''; }, 900); } shot = null; };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) document.startViewTransition(run); else run();
}
function arg1(key){ var h = key.slice(1).split('/'); return DAY[h[0]] ? h[1] ? $('#s-' + h[1] + ' .gal img') : $('.dayhead img') : $('.gal img'); }
function reels(){ view.querySelectorAll('.gal').forEach(function(g){ var r = $('.reel', g), D = g.querySelectorAll('.dots i'); if (!D.length) return; r.addEventListener('scroll', function(){ var i = Math.round(r.scrollLeft / r.clientWidth); D.forEach(function(x, n){ x.className = n === i ? 'on' : ''; }); }, { passive:true }); }); }
document.addEventListener('click', function(e){
  var ln = e.target.closest('a[href^="#"]'); if (ln){ clicked = true; shot = $('img', ln); if (shot) shot.style.viewTransitionName = 'shot'; }
  var rl = e.target.closest('.reel'); if (rl && !e.target.closest('a')){ var n1 = Math.round(rl.scrollLeft / rl.clientWidth) + 1; rl.scrollTo({ left:(n1 >= rl.children.length ? 0 : n1) * rl.clientWidth, behavior:'smooth' }); }
  var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a, v = b.dataset.v;
  if (a === 'back'){ if (moved){ e.preventDefault(); clicked = false; history.back(); } return; }
  if (a === 'pick'){ S.choice[b.dataset.k] = v; save(); var y = scrollY; draw(); window.scrollTo(0, y); return toast('Done. The day has changed.'); }
  if (a === 'check'){ var id = b.dataset.id; S.check[id] = !S.check[id]; save(); b.setAttribute('aria-checked', !!S.check[id]); b.parentNode.classList.toggle('on', !!S.check[id]); return; }
  if (a === 'city'){ P.city = v; return pageMap(); }
  if (a === 'maps'){ S.maps = v; save(); b.parentNode.querySelectorAll('button').forEach(function(x){ x.setAttribute('aria-pressed', x === b); }); return; }
  if (a === 'ics'){ var u = URL.createObjectURL(new Blob([ics()], { type:'text/calendar' })), l = document.createElement('a'); l.href = u; l.download = 'liverpool-london.ics'; document.body.appendChild(l); l.click(); l.remove(); return toast('Open the file to add all the days'); }
  if (a === 'share'){ if (navigator.share) return navigator.share({ title:T.title, url:T.url }).catch(function(){}); return navigator.clipboard.writeText(T.url).then(function(){ toast('Link copied'); }, function(){ toast(T.url); }); }
});
document.addEventListener('input', function(e){ var t = e.target; if (t.dataset.me){ S.me[t.dataset.me] = t.value.trim(); save(); } });
window.addEventListener('hashchange', route);
if (/[?&]paper/.test(location.search)){ window.__trip = {}; return buildPrint(); }   /* build.py makes the PDF from this */
history.scrollRestoration = 'manual';
draw(); last = location.hash || '#trip'; refresh();
var shown = ''; function beat(){ if (document.hidden || cur !== 'trip' || scrollY > 300) return; var t = now(), s = all().filter(function(x){ return x.a <= t && t < x.b; })[0], k = s ? s.id : ''; if (k !== shown){ if (shown !== '' || k) draw(); shown = k; } }
setInterval(beat, 60000); document.addEventListener('visibilitychange', function(){ if (!document.hidden){ refresh(); beat(); } });
if ('serviceWorker' in navigator && location.protocol === 'https:'){
  var had = !!navigator.serviceWorker.controller, once = false;
  navigator.serviceWorker.register('sw.js').then(function(r){ document.addEventListener('visibilitychange', function(){ if (!document.hidden) r.update().catch(function(){}); }); }).catch(function(){});
  navigator.serviceWorker.addEventListener('controllerchange', function(){ if (once) return; once = true; if (had) location.reload(); });
  navigator.serviceWorker.ready.then(function(r){ r.active.postMessage('rest'); });
}
window.__trip = { ics:ics, all:all, print:buildPrint, S:S };
})();
