(function(){
'use strict';
/* Version three. Content is in trip.js (window.TRIP), written by build3.py. */
var T = window.TRIP, KEY = 'trip_uk_2026b', $ = function(s, r){ return (r || document).querySelector(s); }, $$ = function(s, r){ return [].slice.call((r || document).querySelectorAll(s)); }, view = $('main');
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
var S = { check:{}, choice:{}, auto:{}, me:{}, here:{}, maps:'' };
function take(raw){ try { var o = JSON.parse(raw || '{}'); for (var k in o) S[k] = o[k]; } catch (e) {} }
try { take(localStorage.getItem(KEY)); } catch (e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
var hi = /[?&]for=([^&#]+)/.exec(location.search); if (hi){ S.me.name = decodeURIComponent(hi[1]).replace(/[^A-Za-z '\-]/g, '').slice(0, 20); save(); }
var calm = matchMedia('(prefers-reduced-motion:reduce)').matches, standalone = navigator.standalone || matchMedia('(display-mode:standalone)').matches;

/* ---------- time ---------- */
var fake = /[?&]at=([^&#]+)/.exec(location.search), skew = fake ? new Date(decodeURIComponent(fake[1])).getTime() - Date.now() : 0;
function now(){ return Date.now() + skew; }
function ms(s){ return new Date(s).getTime(); }
var UK = 'Europe/London', US = 'America/New_York', MIN = 60000;
function zone(s){ return /-05:00$/.test(s) ? US : UK; }
function clock(t, z){ return new Intl.DateTimeFormat('en-US', { hour:'numeric', minute:'2-digit', timeZone:z || UK }).format(t).replace(/\s/g, ' ').toLowerCase(); }
function dayKey(t, z){ return new Intl.DateTimeFormat('en-CA', { timeZone:z || UK, year:'numeric', month:'2-digit', day:'2-digit' }).format(t); }
function until(d){ var m = Math.max(1, Math.round(d / MIN)); if (m < 60) return m + ' min'; var h = Math.floor(m / 60); if (h < 24) return h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); var n = Math.floor(h / 24); return n + (n === 1 ? ' day' : ' days') + (h % 24 ? ' ' + h % 24 + ' h' : ''); }
function inWords(d){ var h = Math.round(d / 3600000); return h < 1 ? 'in under an hour' : h === 1 ? 'in an hour' : h < 48 ? 'in ' + h + ' hours' : 'in ' + Math.round(h / 24) + ' days'; }

/* ---------- live feeds, each with a saved copy behind it ---------- */
var W = {}, TUBE = null; try { W = JSON.parse(localStorage.getItem(KEY + '_wx2') || '{}'); } catch (e) {}
function daily(c, date){ var w = W[c], i; if (w && w.daily && (i = w.daily.time.indexOf(date)) >= 0) return { hi:w.daily.temperature_2m_max[i], lo:w.daily.temperature_2m_min[i], mm:w.daily.precipitation_sum[i], code:w.daily.weather_code[i] }; return (T.weather[c] || {})[date]; }
function F(c){ return Math.round(c * 9 / 5 + 32); }
function sky(c, mm){ return c <= 1 ? 'clear' : c <= 3 ? 'cloudy' : c <= 48 ? 'fog' : c >= 71 && c <= 77 ? 'snow' : mm >= 5 ? 'rain' : 'showers'; }
function mood(d){ var w = daily(d.city, d.date); return w ? F(w.hi) + '°F, ' + sky(w.code, w.mm) : ''; }
function hour(s){ var w = W[s.city || s.day.city]; if (!w || !w.hourly) return ''; var i = w.hourly.time.indexOf(new Date(Math.round(s.a / 3600000) * 3600000).toISOString().slice(0, 16)); if (i < 0) return ''; var r = w.hourly.precipitation_probability[i]; return r >= 50 ? 'Rain likely, ' + r + '%' : ''; }
function get(u, ok){ if (navigator.onLine === false) return; fetch(u).then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(ok).catch(function(){}); }
function refresh(){
  ['Liverpool', 'London', 'Manchester'].forEach(function(c){ var g = T.cities[c];
    get('https://api.open-meteo.com/v1/forecast?latitude=' + g.lat + '&longitude=' + g.lng + '&hourly=temperature_2m,precipitation_probability&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=Europe%2FLondon&start_date=2026-12-17&end_date=2026-12-22', function(d){ if (d.daily){ W[c] = { daily:d.daily, hourly:d.hourly }; try { localStorage.setItem(KEY + '_wx2', JSON.stringify(W)); } catch (e) {} } }); });
  var d = dayOf(now()); if (d && d.city === 'London') get('https://api.tfl.gov.uk/Line/Mode/tube,elizabeth-line,dlr/Status', function(L){ TUBE = L.map(function(l){ var s = l.lineStatuses.slice().sort(function(a, b){ return a.statusSeverity - b.statusSeverity; })[0]; return { n:l.name, ok:s.statusSeverity === 10 || s.statusSeverity === 18, s:s.statusSeverityDescription.toLowerCase() }; }); var el = $('#tube'); if (el) el.outerHTML = tubePill(); });
}
function tubePill(){ if (!TUBE) return '<a class="chip" id="tube" href="https://tfl.gov.uk/tube-dlr-overground/status/" target="_blank" rel="noopener">Tube status</a>'; var bad = TUBE.filter(function(l){ return !l.ok; }); return '<a class="chip" id="tube" href="https://tfl.gov.uk/tube-dlr-overground/status/" target="_blank" rel="noopener"><i class="' + (bad.length ? 'amber' : 'green') + '"></i>' + (bad.length ? bad.slice(0, 2).map(function(l){ return esc(l.n); }).join(', ') + (bad.length > 2 ? ' and ' + (bad.length - 2) + ' more' : '') + ': delays' : 'Every Tube line is fine') + '</a>'; }

/* ---------- the plan ---------- */
function chosen(k){
  var c = T.swaps[k]; if (S.choice[k] && c.opts.indexOf(S.choice[k]) >= 0) return S.choice[k]; if (!c.auto) return c.opts[0]; if (S.auto[k]) return S.auto[k];
  var d = daily(c.auto.city, c.auto.date), v = d && d.mm >= c.auto.mm ? c.auto.wet : c.auto.dry;
  if (!fake && now() >= ms(c.until) - 3 * 3600000){ S.auto[k] = v; save(); } return v;
}
function fits(w){ for (var k in w || {}) if ([].concat(w[k]).indexOf(chosen(k)) < 0) return false; return true; }
function stops(d){ return d.stops.filter(function(s){ return fits(s.when); }).map(function(s){ return Object.assign({ a:ms(s.t), b:ms(s.e), day:d }, s); }).sort(function(x, y){ return x.a - y.a; }); }
function all(){ return [].concat.apply([], T.days.map(stops)); }
function dayOf(t){ return T.days.filter(function(d){ return d.date === dayKey(t - 4 * 3600000); })[0]; }
function P(id){ return T.places[id]; }
function bed(c){ var m = S.me[c]; return m ? { name:m, q:m + ', ' + c, city:c } : null; }
function target(s){ if (s.go && P(s.go)) return P(s.go); if (s.bed) return bed(s.city || s.day.city); return P(s.place) || null; }
function at(){ var t = now(), L = all(), here = null, nx = null; L.forEach(function(s){ if (s.a <= t && t < s.b) here = s; else if (s.a > t && !nx) nx = s; }); return { t:t, L:L, here:here, nx:nx, end:L[L.length - 1] }; }

/* ---------- directions ---------- */
var ios = /iPhone|iPad|Mac/.test(navigator.userAgent);
function app(){ return S.maps || (ios ? 'apple' : 'google'); }
function link(a, p, mode){
  var ll = p.lat != null ? p.lat + ',' + p.lng : '', d = p.q || p.name.split(':')[0] + ', ' + (p.address || p.city), m = { walk:['w', 'walking'], car:['d', 'driving'] }[mode] || ['r', 'transit'];
  if (a === 'apple') return 'https://maps.apple.com/?daddr=' + encodeURIComponent(ll || d) + '&q=' + encodeURIComponent(p.name.split(':')[0]) + '&dirflg=' + m[0];
  if (a === 'city' && ll) return 'https://citymapper.com/directions?endcoord=' + encodeURIComponent(ll) + '&endname=' + encodeURIComponent(p.name);   /* a typed hotel has no point on the map, so it goes to Google below */
  if (a === 'uber') return 'https://m.uber.com/ul/?action=setPickup&pickup=my_location' + (ll ? '&dropoff%5Blatitude%5D=' + p.lat + '&dropoff%5Blongitude%5D=' + p.lng : '') + '&dropoff%5Bnickname%5D=' + encodeURIComponent(p.name) + '&dropoff%5Bformatted_address%5D=' + encodeURIComponent(p.address || p.name);
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(ll || d) + '&travelmode=' + m[1];
}
var IC = { go:'M3 11 21 3l-8 18-2-8z', plane:'M3 13l18-8-5 8 5 4-9-1-4 5-1-6z', pray:'M18 14a7 7 0 1 1-7-9 5.500 5.500 0 0 0 7 9z', bag:'M6 8h12v12H6zM9 8V5h6v3', bed:'M3 18v-9m0 6h18v3m0-3v-2a3 3 0 0 0-3-3h-7v5M7 12a1.500 1.500 0 1 0 0-.01', food:'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7h3zm0 7v11', train:'M7 3h10v13H7zM7 10h10M9 16l-2 5M15 16l2 5M9.500 13h.01M14.500 13h.01', bus:'M5 5h14v12H5zM5 11h14M8 17v2M16 17v2', see:'M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4', ball:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5 4 3-1.500 4.500h-5L8 11z', shop:'M5 8h14l-1 13H6zM9 8a3 3 0 0 1 6 0', here:'M5 12l5 5L20 7', home:'M4 11l8-7 8 7v9h-5v-6H9v6H4z', sound:'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6', me:'M12 3v3m0 12v3M3 12h3m12 0h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8', car:'M4 15v-3l2-5h12l2 5v3zM6 15v2M18 15v2M4 12h16' };
function icon(n){ return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (IC[n] || IC.see) + '"/></svg>'; }
function go(s, cls){ var p = target(s); if (p) return '<a class="' + (cls || 'go') + '" href="' + esc(link(app(), p, s.mode === 'car' ? 'transit' : s.mode)) + '" target="_blank" rel="noopener">' + icon('go') + 'Take me there</a>' + (s.mode === 'car' ? '<a class="tl" href="' + esc(link('uber', p)) + '" target="_blank" rel="noopener">' + icon('car') + 'Get a ride</a>' : ''); return s.bed ? '<a class="' + (cls === 'btn' ? 'btn' : 'tl') + '" href="#essentials/stay">' + icon('bed') + 'Add your hotel, and this takes you there</a>' : ''; }
function ext(l){ return '<a class="tl" href="' + esc(l[1]) + '"' + (/^tel:/.test(l[1]) ? '' : ' target="_blank" rel="noopener"') + '>' + esc(l[0]) + '</a>'; }

/* ---------- pictures ---------- */
function night(t){ var P5 = T.prayer[dayKey(t)]; if (!P5) return false; var k = dayKey(t); return t > ms(k + 'T' + P5.t[3] + ':00Z') || t < ms(k + 'T' + P5.sunrise + ':00Z'); }
function shots(slug, t){ var L = (T.photos[slug] || []).slice(); if (t) { var n = night(t); L = L.map(function(p, i){ return { p:p, i:i, w:(n ? p.n !== 'day' : p.n !== 'night') ? 0 : 1 }; }).sort(function(a, b){ return a.w - b.w || a.i - b.i; }).map(function(x){ return x.p; }); } return L; }
function chapter(d){ return shots(d.ch)[0] || T.cover; }
function img(p, o){ o = o || {}; return '<img src="img/' + (o.t ? 't/' : '') + p.f + '" alt="' + esc(p.c) + '"' + (o.cls ? ' class="' + o.cls + '"' : '') + (o.eager ? ' fetchpriority="high" decoding="sync"' : ' loading="lazy" decoding="async"') + '>'; }
function picOf(s){ return shots(s.pics || s.place, s.a)[0] || shots(s.go, s.a)[0]; }
function thumb(s){ var p = picOf(s); return p ? img(p, { t:1 }) : '<i class="ti">' + icon(s.icon || 'see') + '</i>'; }
function gallery(L, over, o){
  o = o || {}; var dish = L.some(function(p){ return p.d; });
  return '<div class="gal" role="group" aria-roledescription="carousel" aria-label="Photos"><div class="reel" tabindex="0">' + L.map(function(p, i){ return '<figure' + (p.d ? ' data-d' : '') + ' aria-label="Photo ' + (i + 1) + ' of ' + L.length + '">' + img(p, { eager:o.eager && !i }) + '</figure>'; }).join('') + '</div>' + (L.length > 1 ? '<div class="dots" aria-hidden="true">' + L.map(function(x, i){ return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</div>' : '') + '<div class="caps"><p class="cap" aria-live="polite">' + esc(L[0].c) + '</p>' + (dish ? '<span class="dish"' + (L[0].d ? '' : ' hidden') + '>The dish, not this kitchen</span>' : '') + '</div>' + '<div class="over">' + over + '</div></div>';
}
function card(s, eager, over){ var L = s.kind === 'moment' ? shots(s.pics || s.place, s.a) : shots(s.pics || s.go, s.a); return L.length ? gallery(L, over, { eager:eager }) : '<div class="gal tone">' + icon(s.icon || 'see') + '<div class="over">' + over + '</div></div>'; }

/* ---------- what people say ---------- */
var KIND = { critic:'Critic', fan:'Fan', local:'Local', muslim:'Muslim voice', writer:'Writer', past:'', young:'Student', traveler:'Traveler' };
function voices(key, alone){
  var v = T.voices[key]; if (!v || !v.say.length) return '';
  var one = function(x, i){ return '<blockquote class="voice' + (x.quote ? ' past' : '') + '"' + (alone || !i ? '' : ' hidden') + '><p>' + (x.quote ? '“' + esc(x.text).replace(/ \/ /g, '<br>') + '”' : esc(x.text)) + '</p><footer>' + (KIND[x.kind] ? '<b>' + KIND[x.kind] + '</b>' : '') + '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.who) + (x.when ? ', ' + esc(x.when) : '') + '</a>' + (x.quote ? '' : ' <span class="rt">retold</span>') + '</footer></blockquote>'; };
  return '<div class="voices" data-n="0"><div class="vh"><h3>What people say</h3>' + (v.score ? '<a class="score" href="' + esc(v.score.url) + '" target="_blank" rel="noopener"><b>' + esc(v.score.rating) + '</b> ' + esc(v.score.count ? v.score.count + ' reviews' : v.score.site) + '</a>' : '') + '</div><div class="vbox" aria-live="polite">' + v.say.map(one).join('') + '</div>' + (!alone && v.say.length > 1 ? '<button class="nextv" data-a="voice"><span>1 of ' + v.say.length + '</span>Hear another</button>' : '') + '</div>';
}

/* ---------- prayer ---------- */
function QB(){ return now() < ms('2026-12-18T02:40:00Z') && now() > ms('2026-12-17T20:00:00Z') ? 55 : 118; }   /* qibla: Orlando on Thursday evening, England after that */
var PN = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
function times(k){ var p = T.prayer[k]; if (!p) return []; var off = k === '2026-12-17' ? '-05:00' : 'Z'; return PN.map(function(n, i){ var ju = p.jumuah && i === 1, hm = ju ? (chosen('fri') === 'liverpool' ? '13:00' : '12:45') : p.t[i]; return hm ? { n:ju ? 'Jumuʿah' : n, t:ms(k + 'T' + hm + ':00' + off), z:off === 'Z' ? UK : US } : null; }).filter(Boolean); }
function nextPrayer(t){ var L = []; Object.keys(T.prayer).forEach(function(k){ L = L.concat(times(k)); }); for (var i = 0; i < L.length; i++) if (L[i].t > t) return L[i].t - t < 20 * 3600000 ? L[i] : null; return null; }
function prayChip(t){ var n = nextPrayer(t), L = []; if (n && n.n === 'Fajr' && n.t - t > 3 * 3600000) { Object.keys(T.prayer).forEach(function(k){ L = L.concat(times(k)); }); L = L.filter(function(x){ return x.n === 'Isha' && x.t <= t; }); L = L[L.length - 1]; if (L) return '<a class="chip" href="#essentials/prayer">' + icon('pray') + 'Isha is in<em>since ' + clock(L.t, L.z) + '</em></a>'; } return n ? '<a class="chip" href="#essentials/prayer">' + icon('pray') + n.n + ' ' + clock(n.t, n.z) + '<em>in ' + until(n.t - t) + '</em></a>' : ''; }

/* ---------- a day at a glance ---------- */
function ribbon(d, L, t){
  var p = T.prayer[d.date]; if (!p || !p.sunrise) return ''; var k = d.date, off = k === '2026-12-17' ? '-05:00' : 'Z', x0 = ms(k + 'T06:00:00' + off), w = 18 * 3600000, x = function(q){ return Math.max(0, Math.min(100, (q - x0) / w * 100)); }, r = ms(k + 'T' + p.sunrise + ':00' + off), s = ms(k + 'T' + p.sunset + ':00' + off), z = off === 'Z' ? UK : US;
  return '<div class="ribbon" role="img" aria-label="Daylight from ' + clock(r, z) + ' to ' + clock(s, z) + '"><span class="sun" style="left:' + x(r) + '%;width:' + (x(s) - x(r)) + '%"></span>' + times(k).map(function(q){ return '<b style="left:' + x(q.t) + '%"><i>' + q.n.charAt(0) + '</i></b>'; }).join('') + L.filter(function(m){ return m.kind === 'moment'; }).map(function(m){ return '<u style="left:' + x(m.a) + '%"></u>'; }).join('') + (t > x0 && t < x0 + w ? '<em style="left:' + x(t) + '%"></em>' : '') + '</div><p class="rcap"><span>Sun up ' + clock(r, z) + '</span><span>Sun down ' + clock(s, z) + '</span></p>';
}
function glance(d, L, t){
  return '<section class="glance glass">' + ribbon(d, L, t) + '<ol>' + L.map(function(s){ var st = s.b <= t ? 'past' : s.a <= t ? 'now' : ''; return '<li class="' + st + ' g' + s.kind + '"><a href="#' + d.id + '/' + s.id + '"><time>' + clock(s.a, zone(s.t)) + '</time>' + thumb(s) + '<span><b>' + esc(s.title) + '</b>' + (st === 'now' ? '<small>Now</small>' : S.here[s.id] ? '<small>You were here</small>' : '') + '</span></a></li>'; }).join('') + '</ol></section>';
}

/* ---------- choices, as pictures ---------- */
function swap(k){
  var c = T.swaps[k]; if (!c || now() > ms(c.until) || !fits(c.when)) return ''; var v = chosen(k), w = c.auto && daily(c.auto.city, c.auto.date);
  return '<div class="swap" role="group" aria-label="' + esc(c.q) + '"><h3>' + esc(c.q) + '</h3><div class="opts n' + c.opts.length + '">' + c.opts.map(function(o){ var q = c.cards[o], p = shots(q.pic)[0]; return '<button data-a="pick" data-k="' + k + '" data-v="' + o + '" aria-pressed="' + (o === v) + '">' + (p ? img(p) : '') + '<span><b>' + esc(q.t) + '</b>' + (q.s ? '<small>' + esc(q.s) + '</small>' : '') + '</span></button>'; }).join('') + '</div>' + (w && !S.choice[k] ? '<p class="soft">Picked from the forecast: ' + F(w.hi) + '°F, ' + (w.mm < c.auto.mm ? (w.mm < .3 ? 'mostly dry.' : 'only light rain.') : 'real rain, so stay dry.') + '</p>' : '') + '</div>';
}
function seconds(slot, mine){ var L = (T.second[slot] || []).filter(function(x){ return x[0] !== mine && P(x[0]); }).slice(0, 3); return L.length ? '<div class="alts"><h3>Or, close by</h3><div class="altrow">' + L.map(function(x){ var p = shots(x[0])[0]; return '<a href="#place/' + x[0] + '">' + (p ? img(p, { t:1 }) : '<i class="ti">' + icon('food') + '</i>') + '<span><b>' + esc(P(x[0]).name.split(':')[0]) + '</b><small>' + esc(x[1]) + '</small></span></a>'; }).join('') + '</div></div>' : ''; }
function match(k){ var m = T.matches[k]; return m ? '<details class="getin"><summary>How to get a seat</summary>' + m.map(function(r){ return '<p><i class="' + r[0] + '"></i>' + esc(r[1]) + (r[3] ? ' ' + ext([r[2], r[3]]) : '') + '</p>'; }).join('') + '</details>' : ''; }

/* ---------- the panel of a moment ---------- */
function chips(s){ var p = P(s.place), L = []; if (s.leg) L.push(s.leg); var h = s.kind === 'moment' && !(p && /eat|pray|train/.test(p.k)) && hour(s); if (h) L.push(h); (s.facts || []).forEach(function(x){ L.push(x); }); var o = p && p.hours && p.hours[s.day.date.slice(8)]; if (o && s.kind === 'moment' && o.length < 34 && !s.fixed) L.push(/^(\d|all)/i.test(o) ? 'Open ' + o : o); if (p && p.cost && p.cost.length < 34 && s.kind === 'moment' && !(/^free/i.test(p.cost) && L.some(function(x){ return /free/i.test(x); }))) L.push(p.cost); return L.length ? '<ul class="facts">' + L.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''; }
function stamp(s){ var h = S.here[s.id]; return '<button class="stamp" data-a="here" data-id="' + s.id + '" aria-pressed="' + !!h + '">' + icon('here') + '<span>' + (h ? 'Here, ' + clock(h.t, zone(s.t)) : 'I was here') + '</span></button>'; }
function sendHome(s){ return s.home ? '<a class="tl" href="sms:' + (/Android/i.test(navigator.userAgent) ? '?' : '&') + 'body=' + encodeURIComponent(s.home + ' ' + T.url + '#' + s.day.id + '/' + s.id) + '">' + icon('home') + 'Tell home</a>' : ''; }
function sound(s){ var x = T.sounds[s.sound || s.place]; return x ? '<button class="tl snd" data-a="sound" data-f="' + x.file + '" aria-pressed="false">' + icon('sound') + esc(x.title) + '</button>' : ''; }
function panel(s, live){
  var key = s.voices || s.place, t = now();
  return '<div class="panel glass">' + (s.line ? '<p class="tell">' + esc(s.line) + '</p>' : '') + (T.halal[s.place] && s.kind === 'moment' ? '<p class="halal"><i class="' + T.halal[s.place][0] + '"></i>' + esc(T.halal[s.place][1]) + '</p>' : '') + chips(s) +
    '<div class="links main">' + go(s, live ? 'btn' : 'go') + (s.links || []).map(ext).join('') + '</div>' + (s.late ? '<p class="late">' + esc(s.late) + '</p>' : '') + (s.kind === 'moment' ? voices(key) : '') + (s.alt ? seconds(s.alt, s.place) : '') + (s.match ? match(s.match) : '') + (s.swap ? swap(s.swap) : '') +
    '<div class="links foot">' + (t >= s.a - 30 * MIN && s.kind === 'moment' ? stamp(s) : '') + sendHome(s) + sound(s) + (P(s.place) && s.kind === 'moment' && !live ? '<a class="tl" href="#place/' + s.place + '">Hours, address, more</a>' : '') + '</div></div>';
}

/* ---------- trip ---------- */
function urgent(){ return T.checks.filter(function(c){ return c.urgent && !S.check[c.id] && (!c.until || now() < ms(c.until)); }); }
function strip(L, label){ return L.length ? '<div class="strip">' + L.map(function(s){ var p = picOf(s); return '<a href="#' + s.day.id + '/' + s.id + '">' + (p ? img(p, { t:1 }) : '<i class="ti">' + icon(s.icon) + '</i>') + '<b>' + esc(s.title) + '</b><small>' + (label ? label(s) : clock(s.a, zone(s.t)) + (zone(s.t) === US ? ' Eastern' : '')) + '</small></a>'; }).join('') + '</div>' : ''; }
function rail(){ return '<div class="dayrail glass home">' + T.days.map(function(x){ return '<a href="#' + x.id + '">' + x.name.slice(0, 3) + '</a>'; }).join('') + '</div>'; }
function covered(t){ return (S.me.name ? 'For ' + S.me.name + '. ' : '') + 'You fly ' + inWords(ms(T.start) - t); }
function brow(N, t){
  var s = N.here || N.nx; if (!s) return ''; var lead = /(\d+) minutes/.exec(s.leg || ''), gap = s.a - t, go3 = lead ? s.a - lead[1] * MIN : 0; if (N.here) return 'Now, until ' + clock(s.b, zone(s.e)) + (zone(s.e) !== zone(s.t) ? (zone(s.e) === UK ? ' UK time' : ' Eastern') : '');
  return (dayKey(s.a, zone(s.t)) !== dayKey(t, zone(s.t)) ? 'Tomorrow at ' : 'Next, at ') + clock(s.a, zone(s.t)) + (lead && gap < 90 * MIN && gap > 0 ? (go3 > t ? '. Leave by ' + clock(go3, zone(s.t)) : '. Leave now') : '');
}
function home(){
  var N = at(), t = N.t, h = '', first = ms(T.start), fly = T.days[0].stops.filter(function(s){ return s.id === 't4'; })[0], air = t >= ms(fly.t) && t < ms(fly.e);
  if (t < first){
    var u = urgent(); h = '<section class="cover">' + img(T.cover, { eager:1, cls:'drift' }) + '<div class="over"><p class="eyebrow">' + (S.me.name ? 'For ' + esc(S.me.name) + '. ' : '') + 'You fly ' + inWords(first - t) + '</p><h1>' + esc(T.title) + '</h1><p>' + esc(T.intro) + '</p></div></section>';
    var late = first - t < 3 * 3600000; h += u.length ? '<a class="first glass" href="#essentials"><b>' + esc(u[0].ask || u[0].title) + '</b><span>' + (late ? (u.length > 1 ? 'and ' + (u.length - 1) + ' more before you board' : 'the last thing before you board') : u.length > 1 ? 'and ' + (u.length - 1) + ' more before you go' : 'the last thing before you go') + '</span></a>' : '<a class="first glass set" href="#essentials"><b>You are ready</b><span>Everything before the flight is done.</span></a>';
    h += '<div class="readyline" id="ready">' + readyText() + '</div><h2 class="sec">' + (dayKey(t, US) === T.days[0].date ? 'Today' : 'First') + '</h2>' + strip(stops(T.days[0])) + flight(false);
  } else if (air) h = flight(true) + '<div class="airnote">' + panel(Object.assign({ a:ms(fly.t), b:ms(fly.e), day:T.days[0] }, fly), true) + '</div>';
  else if (t < N.end.b && (N.here || N.nx)){
    var s = N.here || N.nx, d = s.day, lead = s.leg && /(\d+) minutes/.exec(s.leg), gap = s.a - t, tomorrow = !N.here && dayKey(s.a) !== dayKey(t);
    h = '<article class="moment live" style="--tone:' + d.tone + '">' + card(s, true, '<div class="chiprow">' + prayChip(t) + ((dayOf(t) || d).city === 'London' && s.id !== 'w5' ? tubePill() : '') + '</div><p class="eyebrow">' + brow(N, t) + '</p><h1>' + esc(s.title) + '</h1>') + panel(s, true) + '</article>';
    var rest = N.L.filter(function(x){ return x.a > s.a && x.day === d; }); if (rest.length) h += '<h2 class="sec">' + (tomorrow ? 'Then' : 'Still to come today') + '</h2>' + strip(rest);
    var last = N.here && !rest.length && T.days[T.days.indexOf(d) + 1]; if (last) h += '<h2 class="sec">Tomorrow</h2>' + strip(stops(last).slice(0, 5));
    h += '<h2 class="sec">The whole trip</h2>';
  } else h = recap();
  h += rail() + T.days.map(function(d){ var M = stops(d).filter(function(s){ return s.kind === 'moment'; }); return '<section class="chapter" style="--tone:' + d.tone + '"><a class="chead" href="#' + d.id + '">' + img(chapter(d)) + '<div class="over"><p class="eyebrow">' + esc(d.name) + ' ' + +d.date.slice(8) + ' December</p><h2>' + esc(d.title) + '</h2><p>' + esc(d.line) + '</p></div></a>' + (M.length > 1 ? strip(M) : '') + '</section>'; }).join('');
  view.innerHTML = h;
}

/* ---------- the flight: a dotted Earth. It turns as he scrolls, and in the air it follows the real clock ---------- */
var R0 = Math.PI / 180, GEO = { mco:[28.43, -81.31], man:[53.36, -2.27], liv:[53.41, -2.98], lon:[51.51, -0.12] };
function vec(p){ var a = p[0] * R0, o = p[1] * R0; return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)]; }
function mix(a, b, t){ var A = vec(a), B = vec(b), w = Math.acos(Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])); if (w < 1e-6) return a; var s = Math.sin(w), x = Math.sin((1 - t) * w) / s, y = Math.sin(t * w) / s, v = [x * A[0] + y * B[0], x * A[1] + y * B[1], x * A[2] + y * B[2]]; return [Math.asin(v[2]) / R0, Math.atan2(v[1], v[0]) / R0]; }
function ease(x){ x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
function flight(live){ return '<section class="fly' + (live ? ' live' : '') + '"><div class="sky"><canvas aria-hidden="true"></canvas><div class="flytext"><p class="eyebrow"></p>' + (live ? '<h1></h1>' : '<h2></h2>') + '<p class="miles"></p></div></div></section>'; }
function globe(){
  var sec = $('.fly'); if (!sec) return; var live = sec.classList.contains('live'), cv = $('canvas', sec), c = cv.getContext('2d'), d = Math.min(2.5, devicePixelRatio || 1), W1, H1, tick = false, stage = -1, A = vec(GEO.mco), B = vec(GEO.man), miles = Math.round(Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]) * 3959), f4 = T.days[0].stops.filter(function(s){ return s.id === 't4'; })[0];
  var words = [['Thursday night', 'Out of Orlando'], ['In the dark', 'Over the Atlantic'], ['Friday morning', 'England']];
  function size(){ W1 = cv.clientWidth; H1 = cv.clientHeight; cv.width = W1 * d; cv.height = H1 * d; }
  function draw(){
    tick = false; if (!sec.isConnected) return; var f, z, cam, p = 0, y = 0;
    if (live){ f = Math.max(0, Math.min(1, (now() - ms(f4.t)) / (ms(f4.e) - ms(f4.t)))); z = 0; var m = mix(GEO.mco, GEO.man, f); cam = [m[0] - 6, m[1]]; }
    else { var r = sec.getBoundingClientRect(); p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight))); f = ease((p - .08) / .62); z = ease((p - .62) / .34); cam = mix([24, -66], [53.3, -2.9], ease(p / .74)); y = ease((p - .84) / .14); }
    var rad = Math.min(W1, H1) * .46 * (1 + z * 7.4), cx = W1 / 2, cy = H1 * (.43 - z * .04), sa = Math.sin(cam[0] * R0), ca = Math.cos(cam[0] * R0);
    function proj(la, lo, up){ var a = la * R0, o = (lo - cam[1]) * R0, k = Math.cos(a) * Math.cos(o), q = sa * Math.sin(a) + ca * k; return [cx + rad * (up || 1) * Math.cos(a) * Math.sin(o), cy - rad * (up || 1) * (ca * Math.sin(a) - sa * k), q]; }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W1, H1);
    var g = c.createRadialGradient(cx, cy, rad * .86, cx, cy, rad * 1.16); g.addColorStop(0, 'rgba(94,160,255,0)'); g.addColorStop(.5, 'rgba(94,160,255,' + (.2 * (1 - z)) + ')'); g.addColorStop(1, 'rgba(94,160,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W1, H1);
    c.fillStyle = 'rgba(8,18,34,' + (.9 - z * .5) + ')'; c.beginPath(); c.arc(cx, cy, rad, 0, 7); c.fill();
    var L = T.globe.w, i, q, s; for (i = 0; i < L.length; i += 2){ q = proj(L[i] / 10, L[i + 1] / 10); if (q[2] < .02) continue; s = 1 + q[2] * 1.15; c.fillStyle = 'rgba(214,230,255,' + ((.28 + q[2] * .66) * (1 - z * .8)) + ')'; c.fillRect(q[0] - s / 2, q[1] - s / 2, s, s); }
    if (z > .02){ L = T.globe.b; c.fillStyle = 'rgba(226,236,255,' + z * .72 + ')'; for (i = 0; i < L.length; i += 2){ q = proj(L[i] / 100, L[i + 1] / 100); c.beginPath(); c.arc(q[0], q[1], .6 + z * 1.05, 0, 7); c.fill(); } }
    c.lineCap = 'round'; c.lineJoin = 'round';
    function path(a, b, t0, t1, lift, w, dim){ var n = 64, k, u; c.beginPath(); for (k = 0; k <= n; k++){ u = t0 + (t1 - t0) * k / n; q = mix(a, b, u); q = proj(q[0], q[1], 1 + Math.sin(u * Math.PI) * lift); k ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } if (dim){ c.setLineDash([2, 7]); c.strokeStyle = 'rgba(245,241,232,.45)'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); return q; } c.strokeStyle = 'rgba(255,122,51,.22)'; c.lineWidth = w * 4.5; c.stroke(); c.strokeStyle = '#FF8A47'; c.lineWidth = w; c.stroke(); return q; }
    if (live) path(GEO.mco, GEO.man, f, 1, .1, 1.5, true);
    if (f > .002){ q = path(GEO.mco, GEO.man, 0, f, .1 * (1 - z), 2.2); if (f < .999){ c.fillStyle = '#fff'; c.shadowColor = '#FF7A33'; c.shadowBlur = 18; c.beginPath(); c.arc(q[0], q[1], live ? 5.5 : 4, 0, 7); c.fill(); c.shadowBlur = 0; } }
    if (y > 0) path(GEO.liv, GEO.lon, 0, y, 0, 2.2);
    function dot(g, n, dx, dy, al, right){ var q = proj(g[0], g[1]); if (q[2] < 0 || al <= 0) return; c.globalAlpha = al; c.fillStyle = '#FF8A47'; c.beginPath(); c.arc(q[0], q[1], 4.2, 0, 7); c.fill(); c.fillStyle = '#F5F1E8'; c.font = '650 16px Archivo, sans-serif'; c.textAlign = right ? 'right' : 'left'; c.fillText(n, q[0] + dx, q[1] + dy); c.globalAlpha = 1; }
    if (live){ dot(GEO.mco, 'Orlando', -8, 20, 1, true); dot(GEO.man, 'Manchester', -8, -14, 1, true); $('.eyebrow', sec).textContent = 'In England it is ' + clock(now()); $('h1', sec).textContent = 'Landing in ' + until(ms(f4.e) - now()); var fj = ms('2026-12-18T08:10:00Z'); $('.miles', sec).textContent = Math.round(miles * (1 - f)).toLocaleString('en-US') + ' miles to go. ' + (now() < fj ? 'Fajr in about ' + until(fj - now()) + '.' : now() < fj + 60 * MIN ? 'Fajr is in. The sun is up soon.' : 'Good morning.'); return; }
    dot(GEO.mco, 'Orlando', 10, 18, 1 - ease((p - .12) / .16)); dot(GEO.man, 'Manchester', -8, -14, z, true); dot(GEO.lon, 'London', 10, 16, ease((p - .84) / .1));
    var st = p < .2 ? 0 : p < .68 ? 1 : 2; if (st !== stage){ stage = st; $('.eyebrow', sec).textContent = words[st][0]; $('h2', sec).textContent = words[st][1]; } $('.miles', sec).textContent = Math.round(miles * f).toLocaleString('en-US') + ' miles';
  }
  function ask(){ if (!tick){ tick = true; requestAnimationFrame(draw); } }
  size(); draw(); if (document.fonts) document.fonts.ready.then(ask); var rs = function(){ size(); ask(); }, iv = live && setInterval(ask, 20000); if (!live) addEventListener('scroll', ask, { passive:true }); addEventListener('resize', rs); globe.off = function(){ removeEventListener('scroll', ask); removeEventListener('resize', rs); if (iv) clearInterval(iv); };
}

/* ---------- a day ---------- */
function day(d, id){
  var L = stops(d), t = now();
  if (id && !L.some(function(s){ return s.id === id; })){ var wh = (d.stops.filter(function(s){ return s.id === id; })[0] || {}).when || {}; for (var wk in wh) S.choice[wk] = [].concat(wh[wk])[0]; L = stops(d); }   /* a shared link opens the plan that holds it */
  var h = '<div class="dayrail glass">' + T.days.map(function(x){ return '<a href="#' + x.id + '"' + (x === d ? ' aria-current="page"' : '') + '>' + x.name.slice(0, 3) + '<span> ' + +x.date.slice(8) + '</span></a>'; }).join('') + '</div><header class="dayhead">' + img(chapter(d), { eager:1, cls:'deep' }) + '<div class="over"><p class="eyebrow">' + esc(d.city) + (mood(d) ? '. ' + mood(d) : '') + '</p><h1>' + esc(d.title) + '</h1><p>' + esc(d.line) + '</p></div></header>' + glance(d, L, t);
  L.forEach(function(s){
    var z = zone(s.t), live = s.a <= t && t < s.b, when = live ? 'Now, until ' + clock(s.b, zone(s.e)) : clock(s.a, z);
    if (s.kind === 'line'){ var p = picOf(s); h += '<section class="line' + (live ? ' live' : '') + '" id="s-' + s.id + '"><div class="lt">' + (p ? img(p, { t:1 }) : '<i class="ti">' + icon(s.icon) + '</i>') + '</div><div><time>' + when + '</time><h3>' + esc(s.title) + '</h3>' + (s.line ? '<p>' + esc(s.line) + '</p>' : '') + '<div class="links">' + go(s, 'tl') + (s.links || []).map(ext).join('') + '</div>' + (s.alt ? seconds(s.alt, s.go) : '') + (s.swap ? swap(s.swap) : '') + '</div></section>'; }
    else h += '<article class="moment" id="s-' + s.id + '">' + card(s, false, '<p class="eyebrow">' + when + '</p><h2>' + esc(s.title) + '</h2>') + panel(s) + '</article>';
  });
  var n = T.days[T.days.indexOf(d) + 1]; if (n) h += '<a class="chead next" href="#' + n.id + '" style="--tone:' + n.tone + '">' + img(chapter(n)) + '<div class="over"><p class="eyebrow">' + esc(n.name) + '</p><h2>' + esc(n.title) + '</h2></div></a>';
  view.innerHTML = h; view.style.setProperty('--tone', d.tone);
  var el = id && $('#s-' + id); if (el){ $$('.reel figure:first-child img', el).forEach(function(i){ i.loading = 'eager'; }); jump(el); }
}
function jump(el){ el.scrollIntoView(); requestAnimationFrame(function(){ el.scrollIntoView(); }); }

/* ---------- a place ---------- */
function place(id){
  var p = P(id); if (!p){ location.hash = 'map'; return; } var G = shots(id, now()), hrs = p.hours || {}, n = { 18:'Fri', 19:'Sat', 20:'Sun', 21:'Mon', 22:'Tue' }, st = [].concat.apply([], T.days.map(function(d){ return d.stops.map(function(s){ return Object.assign({ day:d }, s); }); })).filter(function(s){ return s.place === id && s.line; })[0];
  var over = '<p class="eyebrow">' + esc(p.area || p.city) + '</p><h1>' + esc(p.name) + '</h1>';
  view.innerHTML = '<a class="back glass" href="#map" data-a="back">‹ Back</a><article class="moment">' + (G.length ? gallery(G, over, { eager:1 }) : '<div class="gal tone">' + icon(p.k) + '<div class="over">' + over + '</div></div>') +
    '<div class="panel glass"><p class="tell">' + esc(T.tell[id] || (st && st.line) || p.why) + '</p>' + (T.halal[id] ? '<p class="halal"><i class="' + T.halal[id][0] + '"></i>' + esc(T.halal[id][1]) + '</p>' : '') + '<div class="links main"><a class="btn" href="' + esc(link(app(), p)) + '" target="_blank" rel="noopener">' + icon('go') + 'Take me there</a>' + (p.book ? '<a class="btn quiet" href="' + esc(p.book) + '" target="_blank" rel="noopener">Book</a>' : '') + (p.phone ? '<a class="tl" href="tel:' + esc(p.phone.replace(/[^+\d]/g, '')) + '">Call</a>' : '') + (p.url ? ext(['Website', p.url]) : '') + '<a class="tl" href="' + esc(link('uber', p)) + '" target="_blank" rel="noopener">Get a ride</a></div>' + voices(T.voices[id] ? id : id + '-night', true) +
    '<dl class="kv">' + [18, 19, 20, 21, 22].filter(function(d){ return (hrs[d] || '').trim(); }).map(function(d){ return '<dt>' + n[d] + '</dt><dd>' + esc(hrs[d]) + '</dd>'; }).join('') + (p.order ? '<dt>Order</dt><dd>' + esc(p.order) + '</dd>' : '') + (p.cost ? '<dt>Cost</dt><dd>' + esc(p.cost) + '</dd>' : '') + (p.address ? '<dt>Where</dt><dd>' + esc(p.address) + '</dd>' : '') + '</dl>' + (G.length ? '<p class="by">Photos: ' + G.map(function(x){ return '<a href="' + esc(x.p) + '" target="_blank" rel="noopener">' + esc(x.b) + '</a> (' + esc(x.l) + ')'; }).join(', ') + '. Cropped.</p>' : '') + '</div></article>';
}

/* ---------- the map: our own, and it works with no signal ---------- */
var M = { city:'', day:'', kind:'' }, map = null, pos = null;
var KINDS = { pray:'Mosques', eat:'Food', match:'Football', see:'See', shop:'Shops' };
function pageMap(){
  var d0 = dayOf(now()); if (!M.city) M.city = d0 && d0.city === 'London' ? 'London' : 'Liverpool';
  var days = T.days.filter(function(d){ return stops(d).some(function(s){ var p = P(s.place); return p && p.city === M.city && p.lat; }); }); if (M.day && !days.some(function(d){ return d.id === M.day; })) M.day = '';
  var order = {}, n = 0; days.forEach(function(d){ if (M.day && d.id !== M.day) return; n = 0; stops(d).forEach(function(s){ var i = s.place && P(s.place) && P(s.place).city === M.city ? s.place : s.go && P(s.go) && P(s.go).city === M.city ? s.go : null; if (i && !order[i]) order[i] = { n:++n, d:d, s:s }; }); });
  var ids = T.shown.filter(function(i){ var p = P(i); return p && p.city === M.city && (!M.day || order[i]) && (!M.kind || p.k === M.kind); });
  ids.sort(function(a, b){ if (pos) return dist(P(a)) - dist(P(b)); var x = order[a], y = order[b]; return (x ? x.s.a || ms(x.s.t) : 9e15) - (y ? y.s.a || ms(y.s.t) : 9e15); });
  var seg = function(a, L, v){ return L.map(function(x){ return '<button data-a="' + a + '" data-v="' + x[0] + '" aria-pressed="' + (x[0] === v) + '">' + x[1] + '</button>'; }).join(''); };
  view.innerHTML = '<h1 class="sr">Map</h1><div class="mapwrap"><div id="map"></div><button class="round glass" data-a="near" aria-label="Near me">' + icon('me') + '</button></div><div class="filters"><div class="cities" role="group">' + seg('city', [['Liverpool', 'Liverpool'], ['London', 'London']], M.city) + '</div><div class="scrollx">' + seg('mday', [['', 'All days']].concat(days.map(function(d){ return [d.id, d.name]; })), M.day) + '<s></s>' + seg('mkind', Object.keys(KINDS).map(function(k){ return [k, KINDS[k]]; }), M.kind) + '</div></div><div class="wall">' + ids.filter(function(i){ return shots(i)[0]; }).map(function(i){ var o = order[i], p = P(i), q = shots(i)[0]; return '<a href="#place/' + i + '">' + (q ? img(q) : '<i class="ti">' + icon(p.k) + '</i>') + '<span><b>' + esc(p.name.split(':')[0]) + '</b><small>' + (pos ? walk(p) : o ? o.d.name + ', ' + clock(ms(o.s.t)) : esc(p.area || '')) + '</small></span></a>'; }).join('') + '</div>' + (ids.some(function(i){ return !shots(i)[0]; }) ? '<div class="altrow more">' + ids.filter(function(i){ return !shots(i)[0]; }).map(function(i){ var p = P(i); return '<a href="#place/' + i + '"><i class="ti">' + icon(p.k === 'eat' ? 'food' : p.k) + '</i><span><b>' + esc(p.name.split(':')[0]) + '</b><small>' + esc(p.area || '') + '</small></span></a>'; }).join('') + '</div>' : '') + '';
  need('lib/leaflet.js', function(){ draw2(ids, order, days); });
}
function dist(p){ if (!pos || p.lat == null) return 1e9; var x = (p.lng - pos.lng) * R0 * Math.cos(pos.lat * R0), y = (p.lat - pos.lat) * R0; return Math.sqrt(x * x + y * y) * 6371; }
function walk(p){ var k = dist(p); return k > 400 ? '' : k < 2.2 ? Math.max(1, Math.round(k * 16)) + ' min walk' : (k * .621).toFixed(1) + ' miles'; }
function need(src, ok){ if (window.L) return ok(); var s = document.createElement('script'); s.src = src; s.onload = ok; document.head.appendChild(s); }
function line2(a){ var o = [], la = a[0], lo = a[1]; o.push([la / 1e5, lo / 1e5]); for (var i = 2; i < a.length; i += 2){ la += a[i]; lo += a[i + 1]; o.push([la / 1e5, lo / 1e5]); } return o; }
function draw2(ids, order, days){
  if (!$('#map')) return; if (map){ map.remove(); map = null; } var L = window.L, G = window['MAP_' + M.city]; if (!G) return need2('map_' + M.city.toLowerCase() + '.js', function(){ draw2(ids, order, days); });
  map = L.map('map', { zoomControl:false, scrollWheelZoom:matchMedia('(pointer:fine)').matches, preferCanvas:true, attributionControl:true, minZoom:10, maxZoom:17, zoomSnap:.25 }); map.attributionControl.setPrefix('').addAttribution('© OpenStreetMap'); if (matchMedia('(pointer:fine)').matches) L.control.zoom({ position:'bottomright' }).addTo(map);
  var cv = L.canvas({ padding:.4 }), poly = function(a, o){ if (a && a.length) L.polygon(a.map(line2).map(function(r){ return [r]; }), Object.assign({ renderer:cv, stroke:false, interactive:false, fillOpacity:1 }, o)).addTo(map); }, ln = function(a, o){ return a && a.length ? L.polyline(a.map(line2), Object.assign({ renderer:cv, interactive:false, lineCap:'round' }, o)).addTo(map) : null; };
  poly(G.park, { fillColor:'#12261F' }); poly(G.water, { fillColor:'#143048' });
  var r3 = ln(G.r3, { color:'#F5F1E8', opacity:.13, weight:1 }), r2 = ln(G.r2, { color:'#F5F1E8', opacity:.24, weight:1.2 }), r1 = ln(G.r1, { color:'#F5F1E8', opacity:.42, weight:1.8 }); ln(G.rail, { color:'#9CC7FF', opacity:.35, weight:1.2, dashArray:'2 5' });
  var z = function(){ var q = map.getZoom(), k = Math.pow(1.5, q - 13); if (r1) r1.setStyle({ weight:1.6 * k }); if (r2) r2.setStyle({ weight:1.1 * k }); if (r3) r3.setStyle({ weight:.8 * k, opacity:q < 13 ? 0 : .15 }); };
  map.on('zoomend', z);
  days.forEach(function(d){ if (M.day && d.id !== M.day) return; var pts = stops(d).map(function(s){ var p = P(s.place) && P(s.place).lat && P(s.place).city === M.city ? P(s.place) : s.go && P(s.go) && P(s.go).lat && P(s.go).city === M.city ? P(s.go) : null; return p && [p.lat, p.lng]; }).filter(Boolean); if (pts.length > 1){ L.polyline(pts, { color:'#FF7A33', weight:M.day ? 9 : 6, opacity:.14, interactive:false }).addTo(map); L.polyline(pts, { color:'#FF8A47', weight:2.2, opacity:M.day ? .95 : .6, dashArray:'1 7', lineCap:'round', interactive:false }).addTo(map); } });
  var B = [], pins = []; ids.forEach(function(i){ var p = P(i); if (p.lat == null) return; var o = order[i], q = shots(i)[0]; B.push([p.lat, p.lng]); pins.push({ i:i, p:p, m:L.marker([p.lat, p.lng], { title:p.name, zIndexOffset:o ? 500 : 0, icon:L.divIcon({ className:'', iconSize:[40, 40], iconAnchor:[20, 20], html:'<span class="ppin' + (o ? '' : ' extra') + '"' + (q ? ' style="background-image:url(img/t/' + q.f + ')"' : '') + '>' + (o && M.day ? '<em>' + o.n + '</em>' : '') + '</span>' }) }).addTo(map).on('click', function(){ peek(i); }) }); });
  if (pos) L.marker([pos.lat, pos.lng], { icon:L.divIcon({ className:'', iconSize:[20, 20], html:'<span class="medot"></span>' }) }).addTo(map);
  var c = T.cities[M.city], mid = M.day || M.kind ? B : B.filter(function(q){ return Math.abs(q[0] - c.lat) < (M.city === 'London' ? .022 : .0125) && Math.abs(q[1] - c.lng) < (M.city === 'London' ? .07 : .02); });
  if (pos && dist(c) < 40) map.setView([pos.lat, pos.lng], 14.5); else if (mid.length) map.fitBounds(mid, { padding:[40, 40], maxZoom:15 }); else map.setView([c.lat, c.lng], 13);
  var apart = function(){ var done = []; pins.forEach(function(x){ var a = map.latLngToLayerPoint([x.p.lat, x.p.lng]), tr = 0, q = a; while (tr < 16 && done.some(function(y){ return Math.abs(y.x - q.x) < 34 && Math.abs(y.y - q.y) < 34; })){ tr++; var an = tr * 2.4, r = 16 + tr * 4.6; q = L.point(a.x + Math.cos(an) * r, a.y + Math.sin(an) * r); } done.push(q); x.m.setLatLng(map.layerPointToLatLng(q)); }); };
  map.on('zoomend', apart); apart(); z();
}
function need2(src, ok){ var s = document.createElement('script'); s.src = src; s.onload = ok; document.head.appendChild(s); }
function peek(i){ var old = $('.peek'); if (old) old.remove(); var p = P(i), q = shots(i)[0], e = document.createElement('div'); e.className = 'peek glass'; e.innerHTML = (q ? img(q, { t:1 }) : '') + '<div><b>' + esc(p.name.split(':')[0]) + '</b><small>' + esc([p.area, walk(p)].filter(Boolean).join(', ')) + '</small><div class="links"><a class="go" href="' + esc(link(app(), p)) + '" target="_blank" rel="noopener">' + icon('go') + 'Go</a><a class="tl" href="#place/' + i + '">Open</a></div></div><button data-a="unpeek" aria-label="Close">✕</button>'; $('.mapwrap').appendChild(e); }

/* ---------- essentials ---------- */
function readyText(){ var r = ''; try { r = localStorage.getItem(KEY + '_ready') || ''; } catch (e) {} if (r === '1') return '<i class="green"></i>Every picture is saved on this phone. Ready for the plane.'; var m = r.split('/'); return '<i class="amber"></i>' + (m[1] ? 'Saving for the plane: ' + m[0] + ' of ' + m[1] + '. Keep this open on wifi.' : 'Keep this open on wifi for a minute and it all works on the plane.'); }
function rows(L){ return L.map(function(r){ return '<' + (r[2] ? 'a href="' + esc(r[2]) + '"' + (/^http/.test(r[2]) ? ' target="_blank" rel="noopener"' : '') : 'div') + ' class="hrow"><span><b>' + esc(r[0]) + '</b><small>' + esc(r[1]) + '</small></span>' + (r[2] ? '<em>' + (/^tel:/.test(r[2]) ? 'Call' : 'Open') + '</em>' : '') + '</' + (r[2] ? 'a' : 'div') + '>'; }).join(''); }
function essentials(part){
  var t = now(), pre = t < ms(T.start), K = Object.keys(T.prayer), n = nextPrayer(t), open = T.checks.filter(function(c){ return !c.until || t < ms(c.until); });
  var chk = function(c){ return '<div class="check' + (S.check[c.id] ? ' on' : '') + '"><button role="checkbox" aria-checked="' + !!S.check[c.id] + '" aria-label="' + esc(c.title) + '" data-a="check" data-id="' + c.id + '"><i>✓</i></button><div><b>' + esc(c.title) + '</b><p>' + esc(c.why) + '</p>' + (c.url ? ext([c.act, c.url]) : '') + '</div></div>'; };
  var sec = { fly:'<section id="e-fly"><h2>Before you leave</h2>' + open.filter(function(c){ return c.urgent; }).map(chk).join('') + '</section><section><h2>In the bag</h2><div class="tiles">' + T.pack.map(function(p){ return '<button data-a="pack" data-id="' + p[0] + '" aria-pressed="' + !!S.check[p[0]] + '"><b>' + esc(p[1]) + '</b><small>' + esc(p[2]) + '</small></button>'; }).join('') + '</div></section>',
    book:'<section id="e-book"><h2>Book these</h2>' + open.filter(function(c){ return !pre || !c.urgent; }).map(chk).join('') + '</section>',
    prayer:'<section id="e-prayer"><h2>Prayer</h2>' + (n ? '<p class="bignext"><b>' + n.n + '</b>' + clock(n.t, n.z) + '<span>in ' + until(n.t - t) + '</span></p>' : '') + '<table><tr><th></th>' + ['Fajr', 'Rise', 'Dhuhr', 'Asr', 'Magh.', 'Isha'].map(function(x){ return '<th>' + x + '</th>'; }).join('') + '</tr>' + K.map(function(k){ var p = T.prayer[k], c = function(x){ return x ? clock(ms(k + 'T' + x + ':00Z')).replace(/ [ap]m/, '') : ''; }; return '<tr' + (dayKey(t) === k ? ' class="today"' : '') + '><td>' + p.day + '<small>' + p.city + '</small></td>' + [p.t[0], p.sunrise, p.t[1], p.t[2], p.t[3], p.t[4]].map(function(x){ return '<td>' + c(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table><p class="soft">' + esc(T.prayerNote) + '</p><div class="qibla"><div class="dial"><i id="qib" style="transform:rotate(' + QB() + 'deg)"></i></div><div><b id="qtxt">' + QB() + '° from north</b><p class="soft">' + (QB() === 55 ? 'In Orlando. In England it is 118°.' : 'In Liverpool and London.') + '</p><button class="tl" data-a="qibla">Use my compass</button></div></div></section>',
    stay:'<section id="e-stay"><h2>Where you are staying</h2><p class="soft">Kept on this phone only.</p>' + ['Liverpool', 'London'].map(function(c){ return '<label><span>' + c + ' hotel or address</span><input data-me="' + c + '" value="' + esc(S.me[c] || '') + '" autocomplete="off" enterkeyhint="done"></label><div class="bedgo" data-c="' + c + '">' + bedGo(c) + '</div>'; }).join('') + '<p class="lab">Open directions in</p><div class="cities in" role="group">' + [['apple', 'Apple'], ['google', 'Google'], ['city', 'Citymapper']].map(function(m){ return '<button data-a="maps" data-v="' + m[0] + '" aria-pressed="' + (app() === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div></section>',
    move:'<section id="e-move"><h2>Getting around</h2>' + (TUBE ? tubePill() : '') + rows(T.around) + '</section>',
    money:'<section id="e-money"><h2>Money</h2><div class="cash"><label><span>Pounds</span><input id="gbp" inputmode="decimal" value="20"></label><em>is</em><label><span>Dollars</span><input id="usd" inputmode="decimal" value="' + (20 * T.usd).toFixed(2) + '"></label></div><p class="soft">If a card machine offers dollars, choose pounds. The price on the tag already has the tax in it.</p></section>',
    help:'<section id="e-help"><h2>If something goes wrong</h2>' + rows(T.help) + '</section>',
    keep:'<section id="e-keep"><h2>Take it with you</h2><p class="readyline" id="ready">' + readyText() + '</p>' + (standalone ? '' : '<p class="soft">For the full screen version: tap Share, then Add to Home Screen. Open it from there once on wifi and add your hotels there, because Safari keeps its own copy.</p>') + '<div class="two">' + (Object.keys(S.choice).length ? '<button class="btn quiet" data-a="ics">Calendar</button>' : '<a class="btn quiet" href="' + esc(T.url.replace(/^https/, 'webcal')) + 'trip.ics">Calendar</a>') + '<a class="btn quiet" href="trip.pdf" target="_blank" rel="noopener">PDF</a><button class="btn quiet" data-a="share">Share</button><a class="btn quiet" href="places.kml" download>Map pins</a></div></section>',
    cred:'<section><details><summary>Photographers and sources</summary><p class="soft">' + esc(T.about) + '</p><ul class="cred">' + T.credits.map(function(c){ return '<li><a href="' + esc(c[2]) + '" target="_blank" rel="noopener">' + esc(c[0]) + '</a> ' + esc(c[1]) + '</li>'; }).join('') + '</ul></details></section>' };
  var order = pre ? ['fly', 'book', 'keep', 'stay', 'prayer', 'move', 'money', 'help', 'cred'] : ['prayer', 'stay', 'move', 'help', 'money', 'book', 'keep', 'cred'], nm = { fly:'Fly', book:'Book', keep:'Offline', stay:'Hotel', prayer:'Prayer', move:'Getting around', money:'Money', help:'Help' };
  view.innerHTML = '<div class="ess"><h1>Essentials</h1><div class="scrollx jump">' + order.filter(function(k){ return nm[k]; }).map(function(k){ return '<a href="#essentials/' + k + '">' + nm[k] + '</a>'; }).join('') + '</div>' + order.map(function(k){ return sec[k]; }).join('') + '</div>';
  var el = part && $('#e-' + part); if (el) jump(el);
}
function bedGo(c){ var b = bed(c); if (b) return '<a class="go" href="' + esc(link(app(), b)) + '" target="_blank" rel="noopener">' + icon('go') + 'Take me there</a>'; return '<p class="soft">Nothing booked yet?</p><div class="altrow">' + T.beds[c].map(function(x){ return '<a href="' + esc(x[2]) + '" target="_blank" rel="noopener"><i class="ti">' + icon('bed') + '</i><span><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></span></a>'; }).join('') + '</div>'; }

/* ---------- after the trip: what he lived ---------- */
function lived(){ var L = all().filter(function(s){ return s.kind === 'moment'; }), H = L.filter(function(s){ return S.here[s.id]; }); return H.length >= 4 ? H : L; }
function recap(){
  var L = lived(), mosques = {}, food = 0, grounds = 0; all().forEach(function(s){ var i = P(s.place) && P(s.place).k === 'pray' ? s.place : P(s.go) && P(s.go).k === 'pray' ? s.go : null; if (i) mosques[i] = 1; if (s.kind === 'moment' && P(s.place) && P(s.place).k === 'eat') food++; }); ['sat', 'sun', 'mon'].forEach(function(k){ if (chosen(k) === 'yes') grounds++; });
  return '<section class="cover">' + img(chapter(T.days[5]), { eager:1, cls:'drift' }) + '<div class="over"><p class="eyebrow">' + (S.me.name ? esc(S.me.name) + ', ' : '') + '17 to 22 December</p><h1>' + esc(T.after.title) + '</h1><p>' + esc(T.after.line) + '</p></div></section><ul class="sums"><li><b>2</b>cities</li><li><b>' + Object.keys(mosques).length + '</b>mosques</li><li><b>' + L.length + '</b>moments</li>' + (grounds ? '<li><b>' + grounds + '</b>match' + (grounds > 1 ? 'es' : '') + '</li>' : '<li><b>' + food + '</b>meals</li>') + '</ul><div class="mosaic">' + L.map(function(s){ var p = picOf(s); return p ? '<a href="#' + s.day.id + '/' + s.id + '">' + img(p, { t:1 }) + '</a>' : ''; }).join('') + '</div><div class="pad"><button class="btn" data-a="postcard">Make a postcard</button></div><h2 class="sec">Day by day</h2>';
}
function postcard(){
  var L = lived(), pick = L.length > 6 ? [0, 1, 2, 3, 4, 5].map(function(i){ return L[Math.round(i * (L.length - 1) / 5)]; }) : L, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1080; c.height = 1350; x.fillStyle = '#070C12'; x.fillRect(0, 0, 1080, 1350);
  Promise.all(pick.map(function(s, i){ return new Promise(function(ok){ var p = picOf(s), m = new Image(); if (!p) return ok(); m.onload = function(){ var w = 510, h = 356, dx = 24 + (i % 2) * 522, dy = 24 + Math.floor(i / 2) * 368, r = Math.max(w / m.width, h / m.height), sw = w / r, sh = h / r; x.save(); x.beginPath(); if (x.roundRect) x.roundRect(dx, dy, w, h, 26); else x.rect(dx, dy, w, h); x.clip(); x.drawImage(m, (m.width - sw) / 2, (m.height - sh) * .42, sw, sh, dx, dy, w, h); var g = x.createLinearGradient(0, dy + h * .5, 0, dy + h); g.addColorStop(0, 'rgba(5,9,13,0)'); g.addColorStop(1, 'rgba(5,9,13,.85)'); x.fillStyle = g; x.fillRect(dx, dy, w, h); x.fillStyle = '#F5F1E8'; x.font = '650 25px Archivo, sans-serif'; x.fillText(s.title, dx + 20, dy + h - 20, w - 40); x.restore(); ok(); }; m.onerror = ok; m.src = 'img/' + p.f; }); })).then(function(){
    x.fillStyle = '#F5F1E8'; x.font = '780 92px Archivo, sans-serif'; x.fillText('Liverpool, then London', 24, 1232, 1032); x.font = '560 32px Archivo, sans-serif'; x.fillStyle = '#FF8A47'; x.fillText((S.me.name ? S.me.name + '. ' : '') + 'December 2026', 28, 1290);
    c.toBlob(function(b){ var f = new File([b], 'england.jpg', { type:'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files:[f] })) return navigator.share({ files:[f] }).catch(function(){}); var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'england.jpg'; a.click(); }, 'image/jpeg', .9); });
}

/* ---------- calendar and paper, both written at build time ---------- */
function ics(){
  var t = function(s){ return String(s || '').replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\n/g, '\\n'); }, z = function(x){ return new Date(x).toISOString().replace(/[-:]|\.\d+/g, ''); };
  var fold = function(s){ var out = '', n = 0; Array.from(s).forEach(function(ch){ var l = new Blob([ch]).size; if (n + l > 73){ out += '\r\n '; n = 1; } out += ch; n += l; }); return out; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//trip//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + T.title, 'REFRESH-INTERVAL;VALUE=DURATION:PT2H', 'X-PUBLISHED-TTL:PT2H'].concat([].concat.apply([], all().filter(function(s){ return s.day.id !== 'tue'; }).map(function(s){ var p = target(s) || {}, u = T.url + '#' + s.day.id + '/' + s.id; return ['BEGIN:VEVENT', 'UID:' + s.id + '@uk2026', 'DTSTAMP:20261217T080000Z', 'DTSTART:' + z(s.a), 'DTEND:' + z(s.b), 'SUMMARY:' + t(s.title), 'LOCATION:' + t(p.address || p.name || ''), 'URL:' + u, 'DESCRIPTION:' + t([s.line, s.leg, (s.facts || []).join('. '), p.name ? link('apple', p, s.mode) : '', u].filter(Boolean).join('\n'))].concat(s.fixed ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t(s.title), 'TRIGGER:-PT60M', 'END:VALARM'] : [], ['END:VEVENT']); })), ['END:VCALENDAR']).map(fold).join('\r\n') + '\r\n';
}
function buildPrint(){
  $('#print').innerHTML = '<h1>' + esc(T.title) + '</h1><p>' + esc(T.dates) + '. The pictures are at ' + esc(T.url) + '</p>' + T.days.map(function(d){ var pr = T.prayer[d.date]; return '<section><div class="ph">' + img(chapter(d), { eager:1 }) + '<h2>' + esc(d.name) + ' ' + +d.date.slice(8) + ' December</h2><h3>' + esc(d.title) + '</h3></div>' + (pr ? '<p class="pp">' + times(d.date).map(function(q){ return q.n + ' ' + clock(q.t, q.z); }).join(', ') + '</p>' : '') + '<ul>' + stops(d).map(function(s){ var p = target(s) || {}; return '<li><span>' + clock(s.a, zone(s.t)) + '</span><div><b>' + esc(s.title) + '</b><p>' + esc([s.line, s.leg, (s.facts || []).join('. '), s.late].filter(Boolean).map(function(x){ return x.replace(/[.\s]+$/, '') + '.'; }).join(' ')) + (p.address ? ' <i>' + esc(p.name.split(':')[0] + ', ' + p.address) + '</i>' : '') + '</p></div></li>'; }).join('') + '</ul></section>'; }).join('') + '<section><h2>If something goes wrong</h2><ul>' + T.help.map(function(r){ return '<li class="h"><div><b>' + esc(r[0]) + (/^tel:\+/.test(r[2] || '') ? '. ' + esc(r[2].slice(4)) : '') + '</b><p>' + esc(r[1]) + '</p></div></li>'; }).join('') + '</ul></section>';
}
addEventListener('beforeprint', buildPrint);
function toast(m){ var e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = m; document.body.appendChild(e); setTimeout(function(){ e.remove(); }, 2600); }

/* ---------- moving between screens ---------- */
var DAY = {}; T.days.forEach(function(d){ DAY[d.id] = d; });
var seen = {}, last = null, cur = '', arg = [], settled = false, clicked = false, shot = null, moved = false, snd = null;
function draw(){
  var h = location.hash.slice(1).split('/'), a = h[0]; arg = h; cur = DAY[a] ? 'day' : a === 'map' || a === 'place' || a === 'essentials' ? a : 'trip';
  if (map && cur !== 'map'){ map.remove(); map = null; } if (snd){ snd.pause(); snd = null; }
  view.className = 'v-' + cur; view.style.removeProperty('--tone'); document.documentElement.style.setProperty('--p', 0);
  if (cur === 'day') day(DAY[a], h[1]); else if (cur === 'map') pageMap(); else if (cur === 'place') place(h[1]); else if (cur === 'essentials') essentials(h[1]); else home();
  var tab = cur === 'day' ? 'trip' : cur === 'place' ? 'map' : cur; $$('nav a').forEach(function(x){ if (x.getAttribute('href') === '#' + tab) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  reels(); if (globe.off){ globe.off(); globe.off = null; } globe(); slide(); fade(); stopId = key();
}
function route(){
  moved = true; if (last != null) seen[last] = scrollY; var k = location.hash || '#trip', back = !clicked; clicked = false;
  var run = function(){ draw(); if (back && seen[k] != null) scrollTo(0, seen[k]); else if (!/\//.test(k) || cur === 'place') scrollTo(0, 0); last = k; if (shot && !back){ var big = cur === 'day' ? arg[1] ? $('#s-' + arg[1] + ' .gal img') : $('.dayhead img') : $('.gal img'); if (big){ big.style.viewTransitionName = 'shot'; setTimeout(function(){ big.style.viewTransitionName = ''; }, 900); } } shot = null; };
  if (document.startViewTransition && !back && !calm) document.startViewTransition(run); else run();
}
function reels(){ $$('.gal', view).forEach(function(g){ var r = $('.reel', g), D = $$('.dots i', g), cp = $('.cap', g); if (!r) return; var im = $$('img', r); r.addEventListener('scroll', function(){ var i = Math.round(r.scrollLeft / r.clientWidth); D.forEach(function(x, n){ x.className = n === i ? 'on' : ''; }); if (cp && im[i]) cp.textContent = im[i].alt; var ds = $('.dish', g); if (ds && im[i]) ds.hidden = !im[i].parentNode.hasAttribute('data-d'); }, { passive:true }); r.addEventListener('keydown', function(e){ if (e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); r.scrollBy({ left:(e.key === 'ArrowRight' ? 1 : -1) * r.clientWidth, behavior:'smooth' }); } }); }); }
/* the title leaves as the glass arrives. Done by hand so every iPhone gets it */
var mo = [], ticking = false;
function fade(){ mo = $$('.moment', view).map(function(m){ return { m:m, o:$('.gal .over', m), p:$('.panel', m) }; }).filter(function(x){ return x.o && x.p; }); move(); }
function move(){ ticking = false; var H = innerHeight; mo.forEach(function(x){ var r = x.p.getBoundingClientRect(); if (r.top > H + 200 || r.bottom < -H) return; var o = Math.max(0, Math.min(1, (r.top - H * .5) / (H * .28))); x.o.style.opacity = o; }); if (cur === 'day'){ var max = document.documentElement.scrollHeight - H; document.documentElement.style.setProperty('--p', max > 0 ? scrollY / max : 0); } }
function slide(still){ var a = $('nav a[aria-current]'), b = $('nav .drop'); if (a && b){ b.style.transition = settled && still !== true ? '' : 'none'; b.style.transform = 'translateX(' + a.offsetLeft + 'px)'; b.style.width = a.offsetWidth + 'px'; settled = settled || document.readyState === 'complete'; } }
function place0(){ slide(true); }
var lastY = 0; addEventListener('scroll', function(){ if (!ticking){ ticking = true; requestAnimationFrame(move); } var y = scrollY; if (Math.abs(y - lastY) < 12) return; $('nav').classList.toggle('small', y > lastY && y > 160); lastY = y; }, { passive:true });
addEventListener('resize', place0); addEventListener('load', place0); if (document.fonts) document.fonts.ready.then(place0);

document.addEventListener('click', function(e){
  var ln = e.target.closest('a[href^="#"]'); if (ln){ if (ln.getAttribute('href') === (location.hash || '#trip')){ e.preventDefault(); scrollTo({ top:0, behavior:calm ? 'auto' : 'smooth' }); return; } clicked = true; shot = $('img', ln); if (shot) shot.style.viewTransitionName = 'shot'; }
  var rl = e.target.closest('.reel'); if (rl && !e.target.closest('a')){ var n1 = Math.round(rl.scrollLeft / rl.clientWidth) + 1; rl.scrollTo({ left:(n1 >= rl.children.length ? 0 : n1) * rl.clientWidth, behavior:'smooth' }); }
  var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a, v = b.dataset.v, id = b.dataset.id;
  if (a === 'back'){ if (moved){ e.preventDefault(); clicked = false; shot = null; history.back(); } return; }
  if (a === 'pick'){ S.choice[b.dataset.k] = v; save(); var host = b.closest('[id^=s-]'), y = scrollY; draw(); scrollTo(0, y); return toast('Done. The day has changed.'); }
  if (a === 'voice'){ var box = b.closest('.voices'), Q = $$('.voice', box), i = (+box.dataset.n + 1) % Q.length; box.dataset.n = i; Q.forEach(function(q, n){ q.hidden = n !== i; }); $('span', b).textContent = (i + 1) + ' of ' + Q.length; return; }
  if (a === 'here'){ if (S.here[id]) delete S.here[id]; else S.here[id] = { t:now() }; save(); var h = S.here[id], s = all().filter(function(x){ return x.id === id; })[0]; b.setAttribute('aria-pressed', !!h); $('span', b).textContent = h ? 'Here, ' + clock(h.t, zone(s.t)) : 'I was here'; return; }
  if (a === 'sound'){ if (snd){ snd.pause(); $$('.snd').forEach(function(x){ x.setAttribute('aria-pressed', 'false'); }); var was = snd.f; snd = null; if (was === b.dataset.f) return; } var au = snd = new Audio(); au.f = b.dataset.f; b.setAttribute('aria-pressed', 'true'); au.onended = function(){ b.setAttribute('aria-pressed', 'false'); if (snd === au) snd = null; }; fetch('snd/' + au.f).then(function(r){ return r.blob(); }).then(function(x){ if (snd !== au) return; au.src = URL.createObjectURL(x); return au.play(); }).catch(function(){ b.setAttribute('aria-pressed', 'false'); snd = null; }); return; }
  if (a === 'check'){ S.check[id] = !S.check[id]; save(); b.setAttribute('aria-checked', !!S.check[id]); b.parentNode.classList.toggle('on', !!S.check[id]); return; }
  if (a === 'pack'){ S.check[id] = !S.check[id]; save(); b.setAttribute('aria-pressed', !!S.check[id]); return; }
  if (a === 'city'){ M.city = v; M.day = ''; return pageMap(); } if (a === 'mday'){ M.day = v; return pageMap(); } if (a === 'mkind'){ M.kind = M.kind === v ? '' : v; return pageMap(); } if (a === 'unpeek') return b.parentNode.remove();
  if (a === 'near'){ if (pos){ pos = null; return pageMap(); } if (!navigator.geolocation) return toast('This phone will not share its location'); toast('Finding you'); return navigator.geolocation.getCurrentPosition(function(g){ pos = { lat:g.coords.latitude, lng:g.coords.longitude }; M.city = dist(T.cities.London) < dist(T.cities.Liverpool) ? 'London' : 'Liverpool'; M.day = ''; pageMap(); }, function(){ toast('Location is off. Allow it in Settings and tap again.'); }, { timeout:10000, maximumAge:60000 }); }
  if (a === 'maps'){ S.maps = v; save(); $$('button', b.parentNode).forEach(function(x){ x.setAttribute('aria-pressed', x === b); }); $$('.bedgo').forEach(function(x){ x.innerHTML = bedGo(x.dataset.c); }); return; }
  if (a === 'postcard') return postcard();
  if (a === 'ics'){ var lk = document.createElement('a'); lk.href = URL.createObjectURL(new Blob([ics()], { type:'text/calendar' })); lk.download = 'trip.ics'; lk.hidden = true; document.body.appendChild(lk); lk.click(); return; }
  if (a === 'share'){ if (navigator.share) return navigator.share({ title:T.title, url:T.url }).catch(function(){}); return navigator.clipboard.writeText(T.url).then(function(){ toast('Link copied'); }, function(){ toast(T.url); }); }
  if (a === 'qibla'){ var on = function(ev){ var h = ev.webkitCompassHeading != null ? ev.webkitCompassHeading : ev.absolute && ev.alpha != null ? 360 - ev.alpha : null; if (h == null) return; var i = $('#qib'), q = $('#qtxt'); if (!i) return removeEventListener('deviceorientation', on); i.style.transform = 'rotate(' + (QB() - h) + 'deg)'; var off = Math.abs(((QB() - h + 540) % 360) - 180); q.textContent = off < 6 ? 'You are facing it' : 'Turn until the arrow points up'; };
    var go2 = function(){ addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', on); toast('Hold the phone flat'); }; if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) return DeviceOrientationEvent.requestPermission().then(function(r){ if (r === 'granted') go2(); else toast('The compass is off. The number still works.'); }).catch(function(){}); return go2(); }
});
document.addEventListener('input', function(e){ var t = e.target, n; if (t.dataset.me){ S.me[t.dataset.me] = t.value.trim(); save(); } n = parseFloat(t.value.replace(',', '.')); if (t.id === 'gbp') $('#usd').value = isNaN(n) ? '' : (n * T.usd).toFixed(2); if (t.id === 'usd') $('#gbp').value = isNaN(n) ? '' : (n / T.usd).toFixed(2); });
document.addEventListener('change', function(e){ var c = e.target.dataset.me, b = c && $('.bedgo[data-c="' + c + '"]'); if (b) b.innerHTML = bedGo(c); });
addEventListener('storage', function(e){ if (e.key === KEY && e.newValue){ take(e.newValue); } });
addEventListener('hashchange', route);
if (/[?&]paper/.test(location.search)){ window.__trip = { ics:ics }; return buildPrint(); }   /* build3.py makes the PDF and the calendar from this */
history.scrollRestoration = 'manual';
/* keep the clock honest: redraw when the hour moves him to the next thing */
var stopId = ''; function key(){ var N = at(); return (N.here ? N.here.id : '') + '|' + (N.nx ? N.nx.id : ''); }
function beat(){
  if (document.hidden) return; var y = scrollY, k = key(), t = now();
  if (k === stopId){   // same stop: refresh the words on the clock, never the page
    if (cur !== 'trip') return; var e = $('.cover .eyebrow') || $('.live .chiprow + .eyebrow'), c = $('.live .chiprow .chip[href="#essentials/prayer"]');
    if (e) e.textContent = $('.cover') && t < ms(T.start) ? covered(t) : $('.live .chiprow') ? brow(at(), t) : e.textContent; if (c) c.outerHTML = prayChip(t); return; }
  if (cur === 'trip' || cur === 'day'){ var f = document.activeElement; if (f && f !== document.body && view.contains(f) && /INPUT|BUTTON/.test(f.tagName)) return; draw(); scrollTo(0, y); }
}
draw(); last = location.hash || '#trip'; refresh();
setInterval(beat, 60000); setInterval(refresh, 15 * 60000); document.addEventListener('visibilitychange', function(){ if (!document.hidden){ refresh(); beat(); } }); addEventListener('pageshow', function(e){ if (e.persisted) beat(); });
if ('serviceWorker' in navigator && location.protocol === 'https:'){
  var had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(function(r){ document.addEventListener('visibilitychange', function(){ if (!document.hidden) r.update().catch(function(){}); }); }).catch(function(){});
  navigator.serviceWorker.addEventListener('controllerchange', function(){ if (!had){ had = true; return; } if (scrollY < 200) location.reload(); else document.addEventListener('visibilitychange', function(){ if (document.hidden) location.reload(); }, { once:true }); });
  navigator.serviceWorker.addEventListener('message', function(e){ var d = e.data; if (!d || !d.of) return; try { localStorage.setItem(KEY + '_ready', d.saved >= d.of ? '1' : d.saved + '/' + d.of); } catch (x) {} $$('#ready').forEach(function(r){ r.innerHTML = readyText(); }); });
  navigator.serviceWorker.ready.then(function(r){ r.active.postMessage('rest'); });
}
window.__trip = { ics:ics, all:all, S:S };
})();
