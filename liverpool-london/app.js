(function(){
'use strict';
/* The itinerary engine. All content lives in trip.js (window.TRIP), written by build.py. */
var T = window.TRIP, KEY = 'trip_uk_2026', $ = function(s, r){ return (r || document).querySelector(s); };
var view = $('main'), sheet = $('#sheet');
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

/* ---------- what he has told us (stays on his phone) ---------- */
var S = { done:{}, check:{}, choice:{}, late:{}, me:{}, maps:'', auto:{} };
try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (var k in o) S[k] = o[k]; } catch (e) {}
var hi = /[?&]for=([^&#]+)/.exec(location.search); if (hi) S.me.name = decodeURIComponent(hi[1]).replace(/[^A-Za-z '\-]/g, '').slice(0, 20);
function lateOf(id){ var l = S.late[id]; return l && l.m ? l : { m:0, at:0 }; }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- time ---------- */
var fake = /[?&]at=([^&#]+)/.exec(location.search), skew = fake ? new Date(decodeURIComponent(fake[1])).getTime() - Date.now() : 0;
function now(){ return Date.now() + skew; }
var UK = 'Europe/London', US = 'America/New_York';
function ms(s){ return new Date(s).getTime(); }
function zone(s){ return /-05:00$/.test(s) ? US : UK; }
function clock(t, z){ return new Intl.DateTimeFormat('en-US', { hour:'numeric', minute:'2-digit', timeZone:z || UK }).format(t).replace(/\s/g, ' ').toLowerCase(); }
function dayKey(t){ return new Intl.DateTimeFormat('en-CA', { timeZone:UK, year:'numeric', month:'2-digit', day:'2-digit' }).format(t); }
function until(d){
  var m = Math.max(0, Math.round(d / 60000)); if (m < 1) return 'now';
  if (m < 60) return m + ' min'; var h = Math.floor(m / 60); if (h < 24) return h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '');
  var dd = Math.floor(h / 24); return dd + (dd === 1 ? ' day ' : ' days ') + (h % 24) + ' h';
}

/* ---------- the plan, with his choices applied ---------- */
function chosen(key){   /* the forecast may choose until three hours before, then the plan holds still */
  var c = T.choices[key]; if (S.choice[key]) return S.choice[key]; if (!c.auto) return c.def; if (S.auto[key]) return S.auto[key];
  var v = wet(c.auto) || c.def; if (!fake && c.until && now() >= ms(c.until) - 3 * 3600000){ S.auto[key] = v; save(); } return v;
}
function wet(a){ var d = daily(a.city, a.date); return d && d.mm >= a.mm ? a.wet : a.dry; }
function dayStops(day){
  var L = day.stops.filter(function(s){ if (!s.when) return true; for (var k in s.when) if (chosen(k) !== s.when[k]) return false; return true; })
    .map(function(s){ var o = Object.assign({}, s); o.a = ms(s.t); o.b = ms(s.e); o.day = day; o.p = s.place && T.places[s.place]; var m = s.bed && S.me[s.city || day.city]; if (m) o.go = { name:m, q:m + ', ' + (s.city || day.city), city:s.city || day.city }; return o; })
    .sort(function(x, y){ return x.a - y.a; });
  var lt = lateOf(day.id), sh = lt.m * 60000;
  if (sh){   /* a delay runs up to the next train, kick off or booked time, and stops there */
    var w = -1; L.forEach(function(x, i){ if (w < 0 && x.fixed && x.a > lt.at) w = i; });
    var wa = w < 0 ? Infinity : L[w].a;
    if (w > 0 && !L[w - 1].fixed && L[w - 1].place && L[w - 1].place === L[w].place) wa = L[w - 1].a;
    L.forEach(function(s){ if (s.fixed || s.a >= wa || s.b <= lt.at) return; s.a += sh; s.b += sh; if (s.b > wa){ if (s.a > wa - 20 * 60000) s.cut = true; else s.b = wa; } });
    L.sort(function(x, y){ return x.a - y.a; });
  }
  return L;
}
function allStops(){ return [].concat.apply([], T.days.map(dayStops)); }
function dayOf(t){ var d = T.days[0]; T.days.forEach(function(x){ if (t >= ms(x.stops[0].t) - 4 * 3600000) d = x; }); return d; }

/* ---------- live feeds, each with a saved copy behind it ---------- */
var W = {}, LIVE = {};
try { W = JSON.parse(localStorage.getItem(KEY + '_wx') || '{}'); } catch (e) {}
function daily(city, date){ var w = W[city], i; if (w && w.daily && (i = w.daily.time.indexOf(date)) >= 0) return { hi:Math.round(w.daily.temperature_2m_max[i]), lo:Math.round(w.daily.temperature_2m_min[i]), rain:w.daily.precipitation_probability_max[i], mm:w.daily.precipitation_sum[i], code:w.daily.weather_code[i], live:true }; return (T.weather[city] || {})[date]; }
function hourly(city, t){ var w = W[city]; if (!w || !w.hourly) return null; var i = w.hourly.time.indexOf(Math.round(t / 3600000) * 3600); return i < 0 ? null : { c:Math.round(w.hourly.temperature_2m[i]), r:w.hourly.precipitation_probability[i], code:w.hourly.weather_code[i] }; }
function f(c){ return Math.round(c * 9 / 5 + 32); }
function sky(c, r){ return c == null ? '' : c <= 1 ? 'Clear' : c <= 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c >= 95 ? 'Thunder' : c >= 71 && c <= 77 ? 'Snow' : r != null && r < 40 ? 'Cloudy' : c >= 63 ? 'Rain' : 'Light rain'; }
function wxAt(s){ var c = s.city || s.day.city, h = hourly(c, s.a); return h ? f(h.c) + '°F, ' + (h.r >= 40 ? h.r + '% chance of rain' : sky(h.code, h.r).toLowerCase()) : ''; }
function get(u, ok){ if (navigator.onLine === false) return; fetch(u).then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(ok).catch(function(){}); }
function refresh(){
  Object.keys(T.cities).forEach(function(c){
    var g = T.cities[c];
    get('https://api.open-meteo.com/v1/forecast?latitude=' + g.lat + '&longitude=' + g.lng + '&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,weather_code&timezone=Europe%2FLondon&timeformat=iso8601&start_date=2026-12-17&end_date=2026-12-22', function(d){
      if (!d.hourly) return;
      d.hourly.time = d.hourly.time.map(function(x){ return ms(x + ':00Z') / 1000; });
      W[c] = { hourly:d.hourly, daily:d.daily, at:Date.now() }; try { localStorage.setItem(KEY + '_wx', JSON.stringify(W)); } catch (e) {} redraw();
    });
  });
  get('https://api.frankfurter.dev/v1/latest?base=GBP&symbols=USD', function(d){ LIVE.usd = d.rates.USD; LIVE.usdAt = d.date; });
  get('https://api.tfl.gov.uk/Line/Mode/tube,elizabeth-line,dlr/Status', function(d){
    LIVE.tube = d.map(function(l){ var s = l.lineStatuses.slice().sort(function(a, b){ return a.statusSeverity - b.statusSeverity; })[0]; return { n:l.name, ok:s.statusSeverity === 10 || s.statusSeverity === 18, s:s.statusSeverityDescription }; }); LIVE.tubeAt = now(); if (cur === 'now' || cur === 'kit') redraw();
  });
}
function usd(){ return LIVE.usd || T.usd; }

/* ---------- directions ---------- */
var ios = /iPhone|iPad|Mac/.test(navigator.userAgent);
function dest(p){ return p.q || p.name.split(':')[0] + ', ' + (p.address || p.postcode || p.city); }
function link(app, p, mode){
  var ll = p.lat != null ? p.lat + ',' + p.lng : '', m = { walk:['w','walking'], transit:['r','transit'], car:['d','driving'] }[mode || 'transit'];
  if (app === 'apple') return 'https://maps.apple.com/?daddr=' + encodeURIComponent(ll || dest(p)) + '&q=' + encodeURIComponent(p.name) + '&dirflg=' + m[0];
  if (app === 'city') return 'https://citymapper.com/directions?' + (ll ? 'endcoord=' + encodeURIComponent(ll) + '&' : '') + 'endname=' + encodeURIComponent(p.name) + (p.address ? '&endaddress=' + encodeURIComponent(p.address) : '');
  if (app === 'uber') return 'https://m.uber.com/ul/?action=setPickup&pickup=my_location' + (ll ? '&dropoff%5Blatitude%5D=' + p.lat + '&dropoff%5Blongitude%5D=' + p.lng : '') + '&dropoff%5Bnickname%5D=' + encodeURIComponent(p.name) + '&dropoff%5Bformatted_address%5D=' + encodeURIComponent(p.address || dest(p));
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest(p)) + '&travelmode=' + m[1];
}
function app(){ return S.maps || (ios ? 'apple' : 'google'); }
function pic(n, x){ return '<img src="img/' + esc(n) + '.jpg" alt=""' + (T.focus[n] ? ' style="object-position:' + T.focus[n] + '"' : '') + (x ? ' ' + x : '') + '>'; }
function price(s){ return s.cost != null ? s.cost : s.p && s.p.cost; }
function goBtn(s, cls){
  var p = s.p || s.go; if (!p) return s.link ? '<a class="btn ' + (cls || '') + '" href="' + esc(s.link[1]) + '" target="_blank" rel="noopener">' + esc(s.link[0]) + '</a>' : '';
  return '<a class="btn ' + (cls || '') + '" href="' + esc(link(app(), p, s.mode)) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 21 3l-8 18-2-8z"/></svg>Take me there</a>';
}
function km(a, b){ var r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371; }

/* ---------- prayer ---------- */
var PN = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
function prayers(date){ var d = T.prayer[date]; return d && PN.map(function(n, i){ return { n:n === 'Dhuhr' && d.jumuah ? 'Jumuʿah' : n, t:ms(date + 'T' + d.t[i] + ':00+00:00') }; }); }
function prayStrip(date){
  var L = prayers(date); if (!L) return '';
  var nx = L.filter(function(x){ return x.t > now(); })[0], d = T.prayer[date], today = dayKey(now()) === date;
  var sr = ms(date + 'T' + d.sunrise + ':00Z'), ss = ms(date + 'T' + d.sunset + ':00Z'), m0 = ms(date + 'T05:00:00Z'), w = 18 * 3600000, pc = function(t){ return (t - m0) / w * 100; };
  return '<div class="card"><div class="pray">' + L.map(function(x){ return '<div' + (today && x === nx ? ' class="on"' : '') + '><span>' + x.n + '</span><b>' + clock(x.t).replace(/ [ap]m/, '') + '</b></div>'; }).join('') + '</div>' +
    '<div class="light" role="img" aria-label="Daylight from ' + clock(sr) + ' to ' + clock(ss) + '"><i style="left:' + pc(sr) + '%;width:' + (pc(ss) - pc(sr)) + '%"></i><span style="left:10px">dark</span><span style="left:' + (pc(sr) + 1.5) + '%;color:#13212D">' + clock(sr) + '</span><span style="right:' + (100 - pc(ss) + 1.5) + '%;color:#13212D">' + clock(ss) + '</span><span style="right:10px">dark</span>' + (today && now() > m0 ? '<em style="left:' + Math.min(99, pc(now())) + '%"></em>' : '') + '</div>' +
    '<p class="small soft" style="margin-top:11px">' + (today && nx ? nx.n + ' in ' + until(nx.t - now()) + '. ' : '') + esc(d.note) + '</p></div>';
}

/* ---------- Now ---------- */
T.checks = T.checks.filter(function(c){ return !c.until || now() < ms(c.until); });
function nextCheck(){ return T.checks.filter(function(c){ return c.urgent && !S.check[c.id]; })[0]; }
function hero(img, city, title, line, when, right){
  return '<div class="hero">' + (img ? pic(img, 'fetchpriority="high"') : '') + '<div class="herotop"><div><b>' + esc(city) + '</b>' + esc(right[0]) + '</div><div class="r"><b>' + esc(right[1]) + '</b>' + esc(right[2]) + '</div></div>' +
    '<div class="herobot"><div class="when">' + when + '</div><h1>' + esc(title) + '</h1><p>' + esc(line) + '</p></div></div>';
}
function cityNow(d, t){ var h = hourly(d.city, t), dd = daily(d.city, d.date); return h ? f(h.c) + '°F, ' + sky(h.code, h.r).toLowerCase() : dd ? f(dd.hi) + '°F high' : ''; }
function pageNow(){
  var t = now(), L = allStops().filter(function(s){ return !s.cut; }), here = null, nx = null, i;
  for (i = 0; i < L.length; i++) if (!S.done[L[i].id]){ if (L[i].a <= t && t < L[i].b) here = L[i]; else if (L[i].a > t && !nx) nx = L[i]; }
  var h = '', first = ms(T.start), c = nextCheck(), end = L[L.length - 1];
  if (t < first - 2 * 3600000 || (t < first && c)){
    var d1 = T.days[1];
    h = hero(T.cover, T.dates, T.title, (S.me.name ? S.me.name + ', this is your trip. ' : '') + T.intro, '<span>Leaves in</span><span class="mono">' + until(first - t) + '</span>', [daily('Liverpool', '2026-12-18') ? 'Liverpool ' + f(daily('Liverpool', '2026-12-18').hi) + '°F on Friday' : '', clock(t, UK), 'in the UK now']);
    var left = T.checks.filter(function(x){ return x.urgent && !S.check[x.id]; });
    var more = left.slice(1).concat(T.checks.filter(function(x){ return x.urgent && S.check[x.id]; }));
    h += '<div class="pad over">' + (c ? '<div class="ticket"><div class="band"></div><div class="in"><dl><div class="wide"><dt>Do this first</dt><dd>' + esc(c.title) + '</dd></div></dl><p class="tk">' + esc(c.why) + '</p><div class="stack" style="margin-top:14px">' + (c.url ? '<a class="btn" href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.act || c.title) + '</a>' : '') + '<button class="btn onticket" data-a="check" data-id="' + c.id + '">I have done this</button></div></div><div class="band"></div></div>' : ticket(d1)) + '</div>';
    h += !c ? '<section class="pad"><div class="note ok"><b>You are set.</b> Everything that had to happen before the flight is ticked. The rest of the packing list is in the Kit.</div></section>' : '';
    if (more.length) h += '<section class="pad"><h2>' + (left.length > 1 ? 'Then these' : 'Done') + '</h2><div class="card">' + more.map(checkRow).join('') + '</div><a class="txt" href="#kit/checks" style="margin-top:8px">What to pack</a></section>';
    h += '<section class="pad"><h2>Day by day</h2><div class="card">' + T.days.map(function(d){ return '<a class="row" href="#days/' + d.id + '">' + (d.photo ? pic(d.photo, 'loading="lazy"') : '') + '<span class="g"><b>' + esc(d.name) + ', ' + esc(d.city) + '</b><small>' + esc(d.strap) + '</small></span><span class="chev">›</span></a>'; }).join('') + '</div></section>';
  } else if (t >= end.b || !(here || nx)){
    h = hero(T.days[T.days.length - 1].photo, 'London', T.after.title, T.after.line, '', ['', clock(t), 'local time']) + '<section class="pad stack">' + T.after.links.map(function(l){ return '<a class="btn quiet" href="' + esc(l[1]) + '">' + esc(l[0]) + '</a>'; }).join('') + '</section>';
  } else {
    var s = here || nx, d = s.day, z = zone(s.t), im = s.photo || (s.p && s.p.photo) || d.photo;
    h = hero(im, s.city || d.city, s.title, s.line || (s.p && s.p.why) || '', here ? '<span>Now, until</span><span class="mono">' + clock(s.b, zone(s.e)) + (zone(s.e) !== z ? ' UK time' : '') + '</span>' : '<span>Next, in</span><span class="mono">' + until(s.a - t) + '</span><span>at</span><span class="mono">' + clock(s.a, z) + '</span>', [d.name, clock(t, z), cityNow({ city:s.city || d.city, date:d.date }, t)]);
    h += '<div class="pad over"><div class="ticket"><div class="band"></div><div class="in"><dl>' + (s.leg ? '<div class="wide"><dt>Getting there</dt><dd>' + esc(s.leg) + '</dd></div>' : '') +
      '<div><dt>' + (here ? 'Started' : 'Be there') + '</dt><dd>' + clock(s.a, z) + '</dd></div><div><dt>Takes</dt><dd>' + until(s.b - s.a) + '</dd></div><div><dt>Cost</dt><dd>' + esc(price(s) || 'Nothing') + '</dd></div></dl>' +
      '<div style="margin-top:14px">' + goBtn(s) + '</div></div><div class="band"></div></div>' +
      '<div class="pills" style="margin-top:12px">' + (s.p ? '<button class="pill" data-a="place" data-id="' + s.place + '">Details</button>' : '') + (s.p || s.go || s.links ? '<button class="pill" data-a="ways" data-id="' + s.id + '">' + (s.p || s.go ? 'Other ways' : 'Links') + '</button>' : '') + '<button class="pill" data-a="done" data-id="' + s.id + '">Done, what’s next</button></div></div>';
    if (s.tip) h += '<section class="pad" style="margin-top:20px"><div class="note"><b>Worth knowing.</b> ' + esc(s.tip) + '</div></section>';
    var ch = d.ask && d.ask.filter(function(k){ return !S.choice[k] && (!T.choices[k].until || t < ms(T.choices[k].until)); })[0];
    if (ch) h += '<section class="pad">' + choice(ch) + '</section>';
    var rest = L.filter(function(x){ return x.a > s.a && x.day === d && !S.done[x.id]; }).slice(0, 4);
    if (rest.length) h += '<section class="pad"><h2>After that</h2><div class="card">' + rest.map(stopRow).join('') + '</div><button class="pill" style="margin-top:12px" data-a="late" data-id="' + d.id + '">Running late</button></section>';
    if (T.prayer[d.date]) h += '<section class="pad"><h2>Prayer and daylight</h2>' + prayStrip(d.date) + '</section>';
    if (d.city === 'London' && LIVE.tube) h += '<section class="pad"><h2>The Tube right now</h2>' + tubeBox() + '</section>';
    var bed = S.me[d.city]; if (T.prayer[d.date]) h += '<section class="pad">' + (bed ? '<a class="btn quiet" href="' + esc(link(app(), { name:bed, q:bed + ', ' + d.city, city:d.city }, 'transit')) + '" target="_blank" rel="noopener">Take me to my bed</a>' : '<a class="txt" href="#kit/me">Add where you are staying, and a button home appears here</a>') + '</section>';
  }
  view.innerHTML = h;
}
function tubeBox(){
  if (!LIVE.tube) return '<a class="note" style="display:block;text-decoration:none" href="https://tfl.gov.uk/tube-dlr-overground/status/" target="_blank" rel="noopener"><b>Line status needs a signal.</b> Tap to see it on the TfL site.</a>';
  var bad = LIVE.tube.filter(function(l){ return !l.ok; });
  return '<div class="note' + (bad.length ? '' : ' ok') + '">' + (bad.length ? bad.map(function(l){ return '<b>' + esc(l.n) + '</b> ' + esc(l.s.toLowerCase()); }).join('<br>') + (bad.length < LIVE.tube.length ? '<br>Every other line is running well.' : '') : '<b>All good.</b> Every line is running well.') + '</div>';
}
function stopRow(s){ return '<a class="row" href="#days/' + s.day.id + '/' + s.id + '"><span class="t">' + clock(s.a, zone(s.t)) + '</span><span class="g"><b>' + esc(s.title) + '</b>' + (s.leg ? '<small>' + esc(s.leg) + '</small>' : '') + '</span></a>'; }
function ticket(d, label){
  var w = daily(d.city, d.date);
  return '<div class="ticket"><div class="band"></div><div class="in"><dl><div class="wide"><dt>' + esc(d.from ? 'From' : 'In') + '</dt><dd>' + esc(d.from || d.city) + '</dd></div>' + (d.to ? '<div class="wide"><dt>To</dt><dd>' + esc(d.to) + '</dd></div>' : '') +
    '<div><dt>Date</dt><dd>' + esc(d.stamp) + '</dd></div><div><dt>Weather</dt><dd>' + (w ? f(w.lo) + ' to ' + f(w.hi) + '°F' : esc(d.wx || '')) + '</dd></div><div><dt>' + (w ? 'Rain' : 'Day') + '</dt><dd>' + (w ? w.rain + '%' : esc(d.no)) + '</dd></div></dl></div><div class="band"></div></div>';
}

/* ---------- Days ---------- */
function choice(k){ var c = T.choices[k], v = chosen(k); return '<div class="choice"><p>' + esc(c.q) + '</p><div class="seg" role="group">' + c.opts.map(function(o){ return '<button data-a="pick" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (v === o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>' + (c.note ? '<p class="small soft" style="font-weight:400;margin:10px 0 0">' + esc(c.note) + '</p>' : '') + '</div>'; }
function pageDays(id, at){
  var d = T.days.filter(function(x){ return x.id === id; })[0] || dayOf(now()), L = dayStops(d), t = now(), asked = {};
  var h = '<div class="daytabs">' + T.days.map(function(x){ return '<a href="#days/' + x.id + '"' + (x === d ? ' aria-current="page"' : '') + '>' + x.name.slice(0, 3) + '<b>' + x.date.slice(8).replace(/^0/, '') + '</b></a>'; }).join('') + '</div>';
  h += '<div class="dayhead">' + pic(d.photo) + '<div><h1>' + esc(d.title) + '</h1><p>' + esc(d.strap) + '</p></div></div><div class="pad over" style="margin-top:-52px">' + ticket(d) + '</div>';
  if (d.heads) h += '<section class="pad" style="margin-top:18px"><div class="note"><b>' + esc(d.heads[0]) + '</b> ' + esc(d.heads[1]) + '</div></section>';
  h += '<section class="pad tl">';
  L.forEach(function(s){
    if (s.ask && !asked[s.ask]){ asked[s.ask] = 1; h += choice(s.ask); }
    var z = zone(s.t), p = s.p, c = clock(s.a, z).split(' '), im = s.photo || (s.big && p && p.photo), w = wxAt(s), alts = s.alts || [];
    h += '<article class="stop' + (s.fixed ? ' fixed' : '') + (S.done[s.id] ? ' done' : '') + (s.cut ? ' cut' : '') + (s.a <= t && t < s.b ? ' now' : '') + '" id="s-' + s.id + '"><time>' + c[0] + '<small>' + c[1] + '</small></time><div class="body"><h3>' + esc(s.title) + '</h3>' +
      (s.cut ? '<p class="meta">No time for this now. Skip it.</p>' : '') + (s.line ? '<p class="why">' + esc(s.line) + '</p>' : p ? '<p class="why">' + esc(p.why) + '</p>' : '') +
      (im ? '<button class="pic"' + (p ? ' data-a="place" data-id="' + s.place + '"' : ' disabled') + ' aria-label="About ' + esc(s.title) + '">' + pic(im, 'loading="lazy"') + '</button>' : '') +
      '<p class="meta">' + [s.leg, price(s), w].filter(Boolean).map(esc).join('<br>') + '</p>' + (s.tip ? '<div class="note" style="margin-top:10px">' + esc(s.tip) + '</div>' : '') +
      '<div class="acts">' + ((p || s.go) ? '<a class="pill" style="background:var(--orange);color:var(--orange-ink)" href="' + esc(link(app(), p || s.go, s.mode)) + '" target="_blank" rel="noopener">Take me there</a>' : '') + (p ? '<button class="pill" data-a="place" data-id="' + s.place + '">Details</button>' : '') + (s.links || []).map(function(l){ return '<a class="pill" href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>'; }).join('') +
      '<button class="pill" data-a="done" data-id="' + s.id + '" aria-pressed="' + !!S.done[s.id] + '">' + (S.done[s.id] ? 'Done' : 'Tick off') + '</button></div>' +
      (alts.length ? '<details><summary>Or swap it for</summary><ul>' + alts.map(function(a){ var q = T.places[a[0]]; return q ? '<li><button class="txt" data-a="place" data-id="' + a[0] + '">' + esc(q.name) + '</button><br>' + esc(a[1] || q.why) + '</li>' : ''; }).join('') + '</ul></details>' : '') + '</div></article>';
  });
  h += '</section><section class="pad"><h2>If the day slips</h2>' + lateBox(d) + '</section>';
  if (T.prayer[d.date]) h += '<section class="pad"><h2>Prayer and daylight</h2>' + prayStrip(d.date) + '</section>';
  var i = T.days.indexOf(d); if (T.days[i + 1]) h += '<section class="pad"><a class="btn quiet" href="#days/' + T.days[i + 1].id + '">' + esc(T.days[i + 1].name) + ': ' + esc(T.days[i + 1].title) + '</a></section>';
  view.innerHTML = h;
  if (at){ var el = $('#s-' + at); if (el) setTimeout(function(){ el.scrollIntoView({ block:'center' }); }, 60); }
}
function lateBox(d){ var l = lateOf(d.id).m; return '<div class="choice" style="margin:0"><p>How far behind are you?</p><div class="seg">' + [0, 30, 60, 90].map(function(m){ return '<button data-a="setlate" data-d="' + d.id + '" data-v="' + m + '" aria-pressed="' + (l === m) + '">' + (m ? m < 60 ? m + ' min' : m / 60 + ' h' : 'On time') + '</button>'; }).join('') + '</div><p class="small soft" style="font-weight:400;margin:10px 0 0">Everything up to your next train, kick off or booked time moves. Those stay put, and anything that no longer fits is crossed out.</p></div>'; }

/* ---------- Places ---------- */
var P = { city:'', cat:'', near:false, pos:null }, map = null, layer = null;
var ICON = { eat:'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7h3zm0 7v11', pray:'M12 3c3 3 6 5 6 9H6c0-4 3-6 6-9zM5 12h14v9H5zM10 21v-4a2 2 0 0 1 4 0v4', see:'M3 12s3.5-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4', shop:'M5 8h14l-1 13H6zM9 8a3 3 0 0 1 6 0', match:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5 4 3-1.500 4.500h-5L8 11z', move:'M6 4h12v12H6zM6 11h12M9 16l-2 4M15 16l2 4', bags:'M6 8h12v12H6zM9 8V5h6v3', help:'M12 5v14M5 12h14' };
function list(){
  var L = Object.keys(T.places).map(function(k){ return Object.assign({ id:k }, T.places[k]); }).filter(function(p){ return (!P.city || p.city === P.city) && (!P.cat || p.cat === P.cat); });
  if (P.pos) L.forEach(function(p){ p.d = p.lat != null ? km(P.pos, p) : 1e6; });
  return L.sort(function(a, b){ return P.pos ? a.d - b.d : a.pri - b.pri; });
}
function placeRow(p){ var o = openText(p); return '<button class="row" data-a="place" data-id="' + p.id + '">' + (p.photo ? pic(p.photo, 'loading="lazy"') : '') + '<span class="g"><b>' + esc(p.name) + '</b><small>' + esc([p.d != null && p.d < 400 ? (p.d < 1.6 ? Math.max(1, Math.round(p.d * 16)) + ' min walk' : (p.d * .621).toFixed(1) + ' miles') : p.area, o].filter(Boolean).join('. ')) + '</small></span><span class="chev">›</span></button>'; }
function openText(p){ if (!p.hours) return ''; var k = dayKey(now()), h = p.hours[k.slice(8)]; return k >= '2026-12-18' && k <= '2026-12-21' && h ? 'Today: ' + h : ''; }
function pagePlaces(cat){
  if (cat && T.cats[cat]) P.cat = cat;
  if (!P.city){ var t = now(); P.city = t < ms('2026-12-20T09:00:00Z') ? 'Liverpool' : 'London'; }
  var L = list();
  view.innerHTML = '<h1 class="sr">Places</h1><div id="map"></div><div class="filters"><div class="seg">' + ['Liverpool', 'London'].map(function(c){ return '<button data-a="city" data-v="' + c + '" aria-pressed="' + (P.city === c) + '">' + c + '</button>'; }).join('') + '</div><div class="scrollx"><button class="pill" data-a="near" aria-pressed="' + !!P.pos + '">Near me</button>' +
    [''].concat(Object.keys(T.cats)).map(function(c){ return '<button class="pill" data-a="cat" data-v="' + c + '" aria-pressed="' + (P.cat === c) + '">' + (c ? T.cats[c] : 'Everything') + '</button>'; }).join('') + '</div></div><section class="pad" style="margin-top:6px"><div class="card">' + (L.length ? L.map(placeRow).join('') : '<p>Nothing here for that. Try Everything.</p>') + '</div></section>';
  drawMap(L);
}
function drawMap(L){
  if (map){ map.remove(); map = null; }
  if (!window.L) return;
  map = window.L.map('map', { zoomControl:false, attributionControl:true, scrollWheelZoom:false });
  window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom:19, attribution:'© OpenStreetMap' }).addTo(map);
  var plan = {}; allStops().forEach(function(s){ if (s.place) plan[s.place] = 1; });
  var b = []; L.forEach(function(p){ if (p.lat == null) return; b.push([p.lat, p.lng]);
    window.L.marker([p.lat, p.lng], { title:p.name, icon:window.L.divIcon({ className:'', iconSize:[30, 30], iconAnchor:[15, 30], html:'<div class="pin' + (plan[p.id] ? ' plan' : '') + '"><svg viewBox="0 0 24 24"><path d="' + (ICON[p.cat] || ICON.see) + '"/></svg></div>' }) }).addTo(map).on('click', function(){ openPlace(p.id); }); });
  if (P.pos) window.L.marker([P.pos.lat, P.pos.lng], { icon:window.L.divIcon({ className:'', iconSize:[18, 18], html:'<div class="me"></div>' }) }).addTo(map);
  var c = T.cities[P.city]; if (P.pos && km(P.pos, c) < 40) map.setView([P.pos.lat, P.pos.lng], 14); else map.setView([c.lat, c.lng], P.city === 'London' ? 12 : 13);
}
function showSheet(){ var t = $('h2', sheet); sheet.setAttribute('aria-label', t ? t.textContent : 'Details'); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
function openPlace(id){
  var p = T.places[id]; if (!p) return; var hrs = p.hours || {}, n = { 18:'Fri 18', 19:'Sat 19', 20:'Sun 20', 21:'Mon 21' };
  sheet.innerHTML = '<div class="sheet"><button class="x" data-a="close" aria-label="Close">✕</button>' + (p.photo ? pic(p.photo, 'class="photo"') : '') + '<div class="in"><h2>' + esc(p.name) + '</h2><p>' + esc(p.why) + '</p>' + (p.tip ? '<div class="note" style="margin-top:13px">' + esc(p.tip) + '</div>' : '') +
    '<div class="stack" style="margin:16px 0">' + '<a class="btn" href="' + esc(link(app(), p)) + '" target="_blank" rel="noopener">Take me there</a>' + (p.book ? '<a class="btn quiet" href="' + esc(p.book) + '" target="_blank" rel="noopener">' + esc(p.bookText || 'Book or get tickets') + '</a>' : '') + '</div><dl class="kv">' +
    (p.halal ? '<dt>Halal</dt><dd>' + esc(p.halal) + '</dd>' : '') + [18, 19, 20, 21].filter(function(d){ return hrs[d]; }).map(function(d){ return '<dt>' + n[d] + '</dt><dd>' + esc(hrs[d]) + '</dd>'; }).join('') +
    (p.hours && !p.ok ? '<dt></dt><dd class="soft">Usual hours. Christmas week can differ, so check before you cross town.</dd>' : '') + (p.cost ? '<dt>Cost</dt><dd>' + esc(p.cost) + '</dd>' : '') + (p.order ? '<dt>Order</dt><dd>' + esc(p.order) + '</dd>' : '') + (p.fsa ? '<dt>Hygiene</dt><dd>' + esc(p.fsa) + '</dd>' : '') + (p.address ? '<dt>Address</dt><dd>' + esc(p.address) + '</dd>' : '') + '</dl>' +
    '<div class="pills" style="margin-top:14px">' + (p.url ? '<a class="pill" href="' + esc(p.url) + '" target="_blank" rel="noopener">Website</a>' : '') + (p.phone ? '<a class="pill" href="tel:' + esc(p.phone.replace(/[^+\d]/g, '')) + '">Call</a>' : '') + ['google', 'apple', 'city', 'uber'].map(function(a){ return '<a class="pill" href="' + esc(link(a, p)) + '" target="_blank" rel="noopener">' + { google:'Google Maps', apple:'Apple Maps', city:'Citymapper', uber:'Uber' }[a] + '</a>'; }).join('') + '</div></div></div>';
  showSheet();
}

/* ---------- Kit ---------- */
function checkRow(c){ return '<div class="check' + (S.check[c.id] ? ' on' : '') + '"><button class="box" role="checkbox" aria-checked="' + !!S.check[c.id] + '" aria-label="' + esc(c.title) + '" data-a="check" data-id="' + c.id + '"><i>✓</i></button><div class="g"><b>' + esc(c.title) + '</b><small>' + esc(c.why) + '</small>' + (c.url ? '<a class="txt small" href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.act || 'Open') + '</a>' : '') + '</div></div>'; }
var MENU = [['Right now', ['help', 'prayer', 'tube', 'money']], ['Getting there', ['checks', 'fly', 'trains', 'tickets']], ['Your trip', ['me', 'save', 'cost']], ['Good to know', ['phone', 'safe', 'talk', 'credits']]];
function pageKit(part){
  var by = {}, h; T.kit.forEach(function(k){ by[k.id] = k; });
  if (by[part]){
    var k = by[part];
    h = '<div class="pad kithead"><a class="txt" href="#kit">‹ Kit</a><h1>' + esc(k.title || k.name) + '</h1></div><section class="pad" style="margin-top:14px">' + (KIT[part] ? KIT[part](k) : rows(k)) + '</section>';
  } else {
    var left = T.checks.filter(function(c){ return !S.check[c.id]; }).length, M = now() < ms(T.start) ? [MENU[1], MENU[2], MENU[0], MENU[3]] : MENU;
    h = '<div class="pad kithead"><h1>Kit</h1></div>' + M.map(function(g){ return '<section class="pad" style="margin-top:22px"><h2>' + g[0] + '</h2><div class="card">' + g[1].map(function(i){ return '<a class="row" href="#kit/' + i + '"><span class="g"><b>' + esc(by[i].title || by[i].name) + '</b><small>' + esc(i === 'checks' ? (left ? left + ' left to tick' : 'All ticked') : T.straps[i]) + '</small></span><span class="chev">›</span></a>'; }).join('') + '</div></section>'; }).join('') + '<footer>' + T.foot + '</footer>';
  }
  view.innerHTML = h;
}
function rows(k){ return (k.intro ? '<p style="margin-bottom:12px">' + esc(k.intro) + '</p>' : '') + '<div class="card">' + k.rows.map(function(r){ var tel = /^tel:/.test(r[2] || ''); return r[2] ? '<a class="row" href="' + esc(r[2]) + '"' + (tel ? '' : ' target="_blank" rel="noopener"') + '><span class="g"><b>' + esc(r[0]) + '</b><small>' + esc(r[1]) + '</small></span><span class="chev">›</span></a>' : '<div class="row"><span class="g"><b>' + esc(r[0]) + '</b><small>' + esc(r[1]) + '</small></span></div>'; }).join('') + '</div>'; }
var KIT = {
  checks:function(k){ var g = {}; T.checks.forEach(function(c){ (g[c.group] = g[c.group] || []).push(c); }); return Object.keys(g).map(function(n){ return '<h3 style="margin:16px 0 8px">' + esc(n) + '</h3><div class="card">' + g[n].map(checkRow).join('') + '</div>'; }).join(''); },
  save:function(){ return '<p style="margin-bottom:14px">Take it with you. Once it has opened on your phone it also works with no signal.</p><div class="grid2"><button class="btn" data-a="ics">Add to calendar</button><button class="btn quiet" data-a="share">Share</button><a class="btn quiet" href="trip.pdf" target="_blank" rel="noopener">PDF</a><a class="btn quiet" href="places.kml" download>Google Maps pins</a></div><p class="small soft" style="margin-top:13px">For the home screen: in Safari tap Share, then Add to Home Screen. For the pins: open google.com/mymaps, create a map, tap Import and choose the file.</p>'; },
  me:function(){ var F = [['Liverpool', 'Liverpool: hotel or address'], ['London', 'London: hotel or address'], ['flight', 'Flight number and booking code'], ['home', 'Flight home: date, time, airport']]; return '<p>Only saved on this phone. Nobody else can see it, not even through the link.</p>' + F.map(function(x){ return '<label class="field"><span>' + x[1] + '</span><input data-me="' + x[0] + '" value="' + esc(S.me[x[0]] || '') + '" autocomplete="off"></label>'; }).join('') + '<p style="margin:18px 0 8px;font-weight:650">Open directions in</p><div class="seg">' + [['apple', 'Apple'], ['google', 'Google'], ['city', 'Citymapper']].map(function(m){ return '<button data-a="maps" data-v="' + m[0] + '" aria-pressed="' + (app() === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>'; },
  money:function(k){ return '<div class="card"><div class="money"><label class="field" style="margin:0"><span>Pounds</span><input id="gbp" inputmode="decimal" value="10"></label><span class="eq">=</span><label class="field" style="margin:0"><span>Dollars</span><input id="usd" inputmode="decimal" value="' + (10 * usd()).toFixed(2) + '"></label></div><p class="small soft" style="margin-top:10px">£1 is $' + usd().toFixed(2) + (LIVE.usdAt ? ', today’s rate' : ', rate of 16 December') + '. The price on the tag is the price you pay: tax is already in it.</p></div>' + (k.rows ? '<div style="height:12px"></div>' + rows(k) : ''); },
  prayer:function(k){ var D = Object.keys(T.prayer); return '<div class="card"><table><tr><th>Day</th>' + PN.map(function(n){ return '<th>' + n + '</th>'; }).join('') + '</tr>' + D.map(function(d){ return '<tr><td>' + T.prayer[d].day + '</td>' + T.prayer[d].t.map(function(x){ return '<td>' + clock(ms(d + 'T' + x + ':00Z')).replace(/ [ap]m/, '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table><p class="small soft" style="margin-top:11px">' + esc(k.note) + '</p></div><div class="card" style="margin-top:12px;text-align:center"><h3 style="margin-bottom:10px">Qibla</h3><div class="compass"><i id="qib" style="transform:rotate(' + T.qibla + 'deg)"></i></div><p id="qtxt" class="small soft">' + T.qibla + '° from north in Liverpool, 119° in London. Close enough to share one arrow.</p><button class="pill" data-a="qibla" style="margin-top:8px">Use my compass</button></div>' + (k.rows ? '<div style="height:12px"></div>' + rows(k) : ''); },
  tube:function(k){ return tubeBox() + '<div style="height:14px"></div>' + rows(k); },
  talk:function(k){ return '<div class="card">' + k.rows.map(function(r){ return '<div class="say"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>'; }).join('') + '</div>'; },
  credits:function(k){ return '<p style="margin-bottom:12px">' + esc(k.intro) + '</p><div class="card small">' + k.rows.map(function(r){ return '<div class="row"><span class="g"><a href="' + esc(r[2]) + '" target="_blank" rel="noopener">' + esc(r[0]) + '</a><small>' + esc(r[1]) + '</small></span></div>'; }).join('') + '</div>'; }
};

/* ---------- take it with you ---------- */
function icsDate(t){ return new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''); }
function fold(s){ return s.replace(/(.{70})/g, '$1\r\n '); }
function ics(){
  var t = function(s){ return String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'); };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//trip//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + T.title].concat([].concat.apply([], allStops().filter(function(s){ return !s.cut; }).map(function(s){
    var p = s.p || s.go || {}; return ['BEGIN:VEVENT', 'UID:' + s.id + '@uk2026', 'DTSTAMP:20261216T200000Z', 'DTSTART:' + icsDate(s.a), 'DTEND:' + icsDate(s.b), 'SUMMARY:' + t(s.title), 'LOCATION:' + t(p.address || p.name || ''), 'DESCRIPTION:' + t([s.line || p.why, s.leg, s.tip, p.name ? link('google', p, s.mode) : ''].filter(Boolean).join('\n'))].concat(p.lat != null ? ['GEO:' + p.lat + ';' + p.lng] : [], s.fixed ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t(s.title), 'TRIGGER:-PT60M', 'END:VALARM'] : [], ['END:VEVENT']);
  })), ['END:VCALENDAR']).map(fold).join('\r\n');
}
function toast(m){ var e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = m; document.body.appendChild(e); setTimeout(function(){ e.remove(); }, 2600); }
function buildPrint(){
  $('#print').innerHTML = '<h1>' + esc(T.title) + '</h1><p>' + esc(T.dates) + '. This is the plan without match tickets, on the forecast of 16 December. The live version follows the weather and your choices: ' + esc(T.url) + '</p>' + T.days.map(function(d){ return '<h2>' + esc(d.name) + ' ' + d.date.slice(8) + ' December. ' + esc(d.title) + '</h2><ul>' + dayStops(d).map(function(s){ var p = s.p || s.go || {}; return '<li><span class="mono">' + clock(s.a, zone(s.t)) + '</span><div><b>' + esc(s.title) + '</b><p>' + esc([s.line || p.why, s.leg, price(s)].filter(Boolean).map(function(x){ return x.replace(/[.\s]+$/, '') + '.'; }).join(' ')) + (p.address ? '<br>' + esc(p.address) : '') + (s.tip ? '<br><i>' + esc(s.tip) + '</i>' : '') + '</p></div></li>'; }).join('') + '</ul>'; }).join('') +
    '<h2>If something goes wrong</h2><ul>' + (T.kit.filter(function(k){ return k.id === 'help'; })[0] || { rows:[] }).rows.map(function(r){ return '<li><span>' + esc(r[0]) + '</span><p>' + esc(r[1]) + (/^tel:\+/.test(r[2] || '') ? ' <b>' + esc(r[2].slice(4)) + '</b>' : '') + '</p></li>'; }).join('') + '</ul>';
}
window.addEventListener('beforeprint', buildPrint);

/* ---------- routing and taps ---------- */
var cur = 'now', arg = [];
function route(){
  var h = location.hash.slice(1).split('/'); cur = { now:1, days:1, places:1, kit:1 }[h[0]] ? h[0] : 'now'; arg = h.slice(1);
  if (map && cur !== 'places'){ map.remove(); map = null; }
  draw(); if (!(cur === 'days' && arg[1])) window.scrollTo(0, 0);
  document.querySelectorAll('nav.tabs a').forEach(function(a){ if (a.getAttribute('href') === '#' + cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
function draw(){ if (cur === 'now') pageNow(); else if (cur === 'days') pageDays(arg[0], arg[1]); else if (cur === 'places') pagePlaces(arg[0]); else pageKit(arg[0]); }
function redraw(){ if (sheet.open || cur === 'places' || (document.activeElement && document.activeElement.tagName === 'INPUT')) return; var y = scrollY, a = arg; if (cur === 'days') arg = [a[0]]; draw(); arg = a; window.scrollTo(0, y); }
document.addEventListener('click', function(e){
  var b = e.target.closest('[data-a]'); if (e.target === sheet) return sheet.close(); if (!b) return;
  var a = b.dataset.a, id = b.dataset.id, v = b.dataset.v;
  if (a === 'place') return openPlace(id);
  if (a === 'close') return sheet.close();
  if (a === 'done'){ S.done[id] = !S.done[id]; save(); return redraw(); }
  if (a === 'check'){ S.check[id] = !S.check[id]; save(); return redraw(); }
  if (a === 'pick'){ S.choice[b.dataset.k] = v; save(); redraw(); return toast('Plan updated'); }
  if (a === 'setlate'){ S.late[b.dataset.d] = { m:+v, at:now() }; save(); if (sheet.open) sheet.close(); redraw(); return toast(+v ? 'The day has moved' : 'Back on time'); }
  if (a === 'late'){ sheet.innerHTML = '<div class="sheet"><button class="x" data-a="close" aria-label="Close">✕</button><div class="in"><h2>Running late</h2>' + lateBox(T.days.filter(function(d){ return d.id === id; })[0]) + '</div></div>'; return showSheet(); }
  if (a === 'ways'){ var s = allStops().filter(function(x){ return x.id === id; })[0], p = s.p || s.go; sheet.innerHTML = '<div class="sheet"><button class="x" data-a="close" aria-label="Close">✕</button><div class="in"><h2>' + (p ? 'Getting there' : 'Links') + '</h2>' + (s.leg ? '<p>' + esc(s.leg) + '</p>' : '') + '<div class="stack" style="margin-top:16px">' + (p ? ['apple', 'google', 'city', 'uber'].map(function(m){ return '<a class="btn quiet" href="' + esc(link(m, p, s.mode)) + '" target="_blank" rel="noopener">' + { google:'Google Maps', apple:'Apple Maps', city:'Citymapper', uber:'Uber' }[m] + '</a>'; }).join('') : '') + (s.links || []).map(function(l){ return '<a class="btn quiet" href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>'; }).join('') + '</div></div></div>'; return showSheet(); }
  if (a === 'city'){ P.city = v; P.pos = null; return pagePlaces(); }
  if (a === 'cat'){ P.cat = v; return pagePlaces(); }
  if (a === 'near'){ if (P.pos){ P.pos = null; return pagePlaces(); } if (!navigator.geolocation) return toast('This phone will not share its location'); toast('Finding you'); return navigator.geolocation.getCurrentPosition(function(g){ P.pos = { lat:g.coords.latitude, lng:g.coords.longitude }; P.city = km(P.pos, T.cities.London) < km(P.pos, T.cities.Liverpool) ? 'London' : 'Liverpool'; pagePlaces(); }, function(){ toast('Location is off. Allow it in your browser settings and tap again.'); }, { timeout:10000, maximumAge:60000 }); }
  if (a === 'maps'){ S.maps = v; save(); return redraw(); }
  if (a === 'ics'){ var u = URL.createObjectURL(new Blob([ics()], { type:'text/calendar' })), l = document.createElement('a'); l.href = u; l.download = 'liverpool-london.ics'; document.body.appendChild(l); l.click(); l.remove(); return toast('Open the file to add all the days'); }
  if (a === 'share'){ var d = { title:T.title, url:T.url }; if (navigator.share) return navigator.share(d).catch(function(){}); return navigator.clipboard.writeText(T.url).then(function(){ toast('Link copied'); }, function(){ toast(T.url); }); }
  if (a === 'qibla'){ var on = function(ev){ var h = ev.webkitCompassHeading != null ? ev.webkitCompassHeading : ev.absolute && ev.alpha != null ? 360 - ev.alpha : null; if (h == null) return; var i = $('#qib'); if (i) i.style.transform = 'rotate(' + (T.qibla - h) + 'deg)'; var q = $('#qtxt'), off = Math.abs(((T.qibla - h + 540) % 360) - 180); if (q) q.textContent = off < 6 ? 'You are facing it.' : 'Turn until the arrow points straight up.'; };
    var go = function(){ window.addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', on); toast('Hold the phone flat'); };
    if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) return DeviceOrientationEvent.requestPermission().then(function(r){ if (r === 'granted') go(); else toast('Compass is off. The number still works with any compass.'); }).catch(function(){}); return go(); }
});
document.addEventListener('input', function(e){
  var t = e.target; if (t.dataset.me){ S.me[t.dataset.me] = t.value.trim(); return save(); }
  var n = parseFloat(t.value.replace(',', '.')); if (t.id === 'gbp') $('#usd').value = isNaN(n) ? '' : (n * usd()).toFixed(2); if (t.id === 'usd') $('#gbp').value = isNaN(n) ? '' : (n / usd()).toFixed(2);
});
window.addEventListener('hashchange', route);
route(); refresh();
setInterval(function(){ var f = document.activeElement; if (!document.hidden && cur === 'now' && !(f && f !== document.body && view.contains(f))) redraw(); }, 60000);
setInterval(refresh, 15 * 60000);
document.addEventListener('visibilitychange', function(){ if (!document.hidden){ refresh(); if (cur === 'now') redraw(); } });
if ('serviceWorker' in navigator && location.protocol === 'https:'){
  var had = !!navigator.serviceWorker.controller, once = false;
  navigator.serviceWorker.register('sw.js').then(function(r){ document.addEventListener('visibilitychange', function(){ if (!document.hidden) r.update().catch(function(){}); }); }).catch(function(){});
  navigator.serviceWorker.addEventListener('controllerchange', function(){ if (once) return; once = true; if (had) location.reload(); });
  navigator.serviceWorker.addEventListener('message', function(e){ if (e.data === 'saved' && !S.saved){ S.saved = 1; save(); toast('Saved on this phone. It now works with no signal.'); } });
  navigator.serviceWorker.ready.then(function(r){ r.active.postMessage('rest'); });
}
window.__trip = { ics:ics, stops:allStops, print:buildPrint, S:S };
})();
