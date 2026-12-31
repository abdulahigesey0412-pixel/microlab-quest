(function () {
  "use strict";
  var V = document.getElementById("view");
  var CAT = null, DATA = {}, ALL = null;
  var KEY = "ders_v2", OLD = "ders_hub_v1", BADREAD = false, NOSAVE = false;
  // A private window or a blocked store throws here, or on the first save: then Ders says that progress is not being kept.
  try { localStorage.setItem("ders_probe", "1"); localStorage.removeItem("ders_probe"); } catch (e) { NOSAVE = true; }
  function fill(o) { o = o || {}; o.v = 2; o.r = o.r || {}; o.flag = o.flag || {}; o.sch = o.sch || {}; o.seen = o.seen || {}; o.last = o.last || null; o.year = o.year || 2; return o; }
  // A record that exists but cannot be read is never replaced by an empty one.
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); if (raw) return fill(JSON.parse(raw)); } catch (e) { if (raw) { BADREAD = true; return fill({}); } }
    try { var o = localStorage.getItem(OLD); if (o) { var p = JSON.parse(o), n = fill({r: p.r, flag: p.flag, last: p.last, year: p.year, arLearn: p.arLearn});
      Object.keys(n.r).forEach(function (id) { n.sch[id] = [n.r[id][2] ? 1 : 0, 1]; }); if (Object.keys(n.r).length) n.moved = 1; n.seenAll = 1; return n; } } catch (e) {}
    return fill({});
  }
  function save() { if (BADREAD) return; try { localStorage.setItem(KEY, JSON.stringify(S)); NOSAVE = false; } catch (e) { NOSAVE = true; } }
  var S = load();
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function style(id) { return (window.COURSE_STYLE || {})[id] || {c: "#5E676B", k: "··"}; }
  function getJSON(u) { if (window.__DATA && window.__DATA[u]) return Promise.resolve(window.__DATA[u]); return fetch(u, {cache: "no-cache"}).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  function catalog() { return CAT ? Promise.resolve(CAT) : getJSON("data/catalog.json").then(function (c) { CAT = c; return c; }); }
  function course(id) { return DATA[id] ? Promise.resolve(DATA[id]) : getJSON("data/" + id + ".json").then(function (c) { fixImgs(c); DATA[id] = c; return c; }); }
  // The preview edition carries its pictures inside the course file (c.imgs); swap the paths for them once.
  // The hosted edition keeps pictures in small packs (data/pk/<course>-<n>.json = {path: dataURI}); c.pk maps
  // each picture path to its pack number. A picture is filled in when it first appears on the page.
  var BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==", PACKS = {};
  function pack(cid, n) { var k = cid + "-" + n; return PACKS[k] || (PACKS[k] = getJSON("data/pk/" + k + ".json").catch(function () { delete PACKS[k]; return {}; })); }
  function fillPics(root) {
    if (!root || !root.querySelectorAll) return;
    var list = [].slice.call(root.querySelectorAll("img"));
    if (root.tagName === "IMG") list.push(root);
    list.forEach(function (im) {
      var p = im.getAttribute("data-pk") || im.getAttribute("src") || "";
      if (p.indexOf("img/") !== 0 || im._pk === p) return;
      var c = DATA[p.split("/")[1]]; if (!c || !c.pk || c.pk[p] == null) return;
      im._pk = p; im.setAttribute("data-pk", p); im.setAttribute("src", BLANK);
      pack(c.id, c.pk[p]).then(function (m) { if (m[p] && im._pk === p) im.setAttribute("src", m[p]); });
    });
  }
  if (window.MutationObserver) new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === "attributes") fillPics(m.target);
      else [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) fillPics(n); });
    });
  }).observe(document.documentElement, {childList: true, subtree: true, attributes: true, attributeFilter: ["src"]});
  function fixImgs(c) {
    if (c.pk) {  // keep the path out of src so the browser does not ask for a file that is not there
      c.lectures.forEach(function (L) {
        ["learn", "learn_ar"].forEach(function (k) { if (L[k]) L[k] = L[k].replace(/src="(img\/[^"]+)"/g, function (m, p) { return 'src="' + BLANK + '" data-pk="' + p + '"'; }); });
      });
    }
    if (!c.imgs) return;
    c.items.forEach(function (it) { if (it.img && c.imgs[it.img]) it.img = c.imgs[it.img]; });
    c.lectures.forEach(function (L) {
      ["learn", "learn_ar"].forEach(function (k) { if (L[k]) L[k] = L[k].replace(/src="(img\/[^"]+)"/g, function (m, p) { return 'src="' + (c.imgs[p] || p) + '"'; }); });
    });
  }
  // ------------------------------------------------------------- answer marker
  var GREEK = {"α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "µ": "micro", "μ": "micro", "°": " ", "¾": " 3 4 "};
  // A letter that is a name, not an article: "vitamin A", "type A", "hepatitis A".
  var LETTERED = /\b(vitamin|type|class|group|grade|stage|zone|hepatitis|influenza|factor|band|form|ig|immunoglobulin|coenzyme|protein|blood|point|line|angle|plane|option|answer)\s+a\b/g;
  function norm(s) {
    s = String(s).toLowerCase().replace(/[αβγδµμ°¾]/g, function (c) { return " " + GREEK[c] + " "; });
    s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/n[’']t\b/g, " not").replace(/(\d)\.(\d)/g, "$1point$2")
      .replace(/(\d)([a-z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").replace(/[^a-z0-9]+/g, " ").trim();
    if (s === "a") return "a";
    return s.replace(LETTERED, "$1 lettera").replace(/\b(the|a|an|of|and)\b/g, " ").replace(/\s+/g, " ").trim();
  }
  // Word parts that turn a term into a different term. A spelling slip may not cross them.
  var TWINS = ["blast", "clast", "inter", "intra", "hyper", "hypo", "macro", "micro", "ante", "anti", "abduct", "adduct", "afferent", "efferent",
    "endo", "exo", "ecto", "supra", "infra", "ase", "ose", "philic", "phobic", "ility", "able", "gram", "graph", "meter", "metry", "langer"];
  function sameKind(x, a) {
    // Short words (numerals, Roman numerals, letters, units) must match exactly, and so must the twin parts.
    function shorts(t) { return t.split(" ").filter(function (w) { return w.length <= 3; }).sort().join(" "); }
    if (shorts(x) !== shorts(a)) return false;
    // A slip rarely hits the first letter; opposites often differ there (de/re-polarization).
    function heads(t) { return t.split(" ").map(function (w) { return w.charAt(0); }).join(""); }
    if (heads(x) !== heads(a)) return false;
    return TWINS.every(function (p) { return (x.indexOf(p) >= 0) === (a.indexOf(p) >= 0); });
  }
  function digits(t) { return (t.match(/\d+/g) || []).sort().join(" "); }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var d = []; for (var i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (var j = 1; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  // Every typed answer a course accepts, so that a list of guesses ("enamel dentin pulp") is not marked right.
  function vocabOf(C) {
    if (!C || C._vocab) return C ? C._vocab : [];
    var seen = {}, out = [];
    function add(str) { String(str).replace(/^@/, "").split("|").forEach(function (w) { w = norm(w); if (w.length > 2 && !seen[w]) { seen[w] = 1; out.push(w); } }); }
    C.items.forEach(function (it) {
      if (it.t === "blank") { var m, re = /\{\{([^}]+)\}\}/g; while ((m = re.exec(it.text))) add(m[1]); }
      if (it.t === "pic") { if (it.names.charAt(0) !== "@") add(it.names); (it.qs || []).forEach(function (q) { if (q[1].charAt(0) !== "@") add(q[1]); }); }
    });
    C._vocab = out; return out;
  }
  function judge(input, accepted, vocab) {
    var x = norm(input); if (!x) return false;
    var raw = String(input).toLowerCase().replace(/(\d)[,.](\d)/g, "$1$2"), LIST = /[,;\/]|\bor\b/;
    return accepted.split("|").some(function (acc) {
      var a = norm(acc); if (!a) return false;
      if (x === a) return true;
      var tol = /\d/.test(a) ? 0 : a.length > 12 ? 2 : a.length > 5 ? 1 : 0;
      if (tol && lev(x, a) <= tol && sameKind(x, a)) return true;
      var xs = " " + x + " ";
      if (xs.indexOf(" " + a + " ") >= 0) {
        // The answer inside a short sentence passes. A list of guesses, another number, or a negation does not.
        if (digits(x) !== digits(a)) return false;
        if (LIST.test(raw) && !LIST.test(acc.toLowerCase())) return false;
        var extra = x.split(" ").length - a.split(" ").length, rest = xs.replace(" " + a + " ", " ");
        var mine = accepted.split("|").map(norm);
        if ((vocab || []).some(function (w) { return mine.indexOf(w) < 0 && a.indexOf(w) < 0 && rest.indexOf(" " + w + " ") >= 0; })) return false;
        return extra <= 3 && !/\b(non|not|no|without|never|except)\b/.test(xs.replace(" " + a + " ", " "));
      }
      return false;
    });
  }

  if (location.search === "?test") window.__hub = {judge: judge, norm: norm, vocabOf: vocabOf, course: function (id) { return course(id); }};
  // =====================================================================
  // Ders, second rebuild (22 Dec 2026): every screen and flow written from the game study briefs in research/.
  // Kept from before, unchanged: the data, the loaders, the answer marker, and the renderers of typed answers.
  // =====================================================================
  var CHECKED = "December 2026";        // About says “Ders was last gone through in …”. Change it only when the whole app has been gone through again (HANDOVER.md).
  S.exam = S.exam || {}; S.opt = S.opt || {}; S.asked = S.asked || {}; S.la = S.la || {}; S.mk = S.mk || {}; S.past = S.past || {};
  function live(id) { return CAT && CAT.some(function (c) { return c.id === id; }); }
  function lecName(C, id) { var L = C.lectures.find(function (l) { return l.id === id; }); return L ? L.name : id; }
  function dayNo() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); }
  function dateNo(s) { var p = String(s).split("-"); return Math.floor(Date.UTC(+p[0], p[1] - 1, +p[2]) / 864e5); }
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function niceDate(s) { var p = String(s).split("-"); return (+p[2]) + " " + MONTHS[p[1] - 1]; }
  var FRAMED = (function () { try { return window.top !== window; } catch (e) { return true; } })();

  // ------------------------------------------------------------ the record (roblox 1; retention 3, 6)
  // sch[id] = [box, due day]. Gaps of 1, 3, 7, 16, 35 and 90 days are our starting values; after the last a piece graduates.
  // The last two carry what is held to the final (fourth pass). A piece that graduated under the old four gaps comes back once, in 35 days.
  var GAPS = [1, 3, 7, 16, 35, 90];
  if (!S.g6) { Object.keys(S.sch).forEach(function (id) { var s = S.sch[id]; if (s && s[0] >= 4 && !s[1]) s[1] = dayNo() + 35; }); S.g6 = 1; save(); }
  var asked = false;
  // self: the student marked it herself (cards, model pictures, recall without keys); it climbs, but not to the last gaps.
  // cid: the course, so that no return is set on or after that course's exam day.
  // The last week spread out (seventh pass, A7): what would come back on or after the exam day comes back on one of the last seven
  // days before it, by a hash of its id, always later than today. The day is the same for the same piece until the last week begins;
  // inside that week the days left shrink, so a piece spread then may get another. On the eve itself no such day is left.
  function spreadDay(id, ex) {
    var lo = Math.max(dayNo() + 1, ex - 7), n = ex - lo, h = 2166136261, k; if (n < 1) return ex - 1;
    for (k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
    return lo + ((h ^ (h >>> 15)) >>> 0) % n;
  }
  // S.sp[course] = the exam date the course was last spread for. Another date, or none there (a join brings that), means one more look,
  // when the course is next opened: what lies on the eve or later is spread. No box changes.
  function spreadOnce(C) {
    var v = S.exam[C.id], ex = v ? dateNo(v) : 0; if (!ex || (S.sp && S.sp[C.id] === v) || ex - 1 <= dayNo()) return;
    C.items.forEach(function (it) { var s = S.sch[it.id]; if (s && s[1] >= ex - 1 && !spent(it.id, s, ex)) { s[1] = spreadDay(it.id, ex); oneLeft(it.id, ex); } });
    S.sp = S.sp || {}; S.sp[C.id] = v; save();
  }
  // The last week (second part of the seventh pass): a piece answered right gets at most one more return before the exam. S.w[id] = the
  // exam day (a day number) for which that one return has been set. Answered right on it, the piece waits until after the exam.
  // A miss takes the mark away. A mark made for another exam day means nothing.
  function oneLeft(id, ex) { S.w = S.w || {}; S.w[id] = ex; }
  function spent(id, s, ex) { return !!(S.w && S.w[id] === ex && s[1] > ex); }      // had its return, and waits until after this exam
  // Where an answer sends a piece: its schedule [box, day] and the mark of its one return before the exam, worked out and not yet kept.
  // had: the schedule it holds now, or nothing. luck: right, and she says she guessed: it keeps its box and that box's own gap.
  // null: nothing moves (a right answer to a piece whose day has not come).
  function planNext(id, had, w, ok, self, cid, luck) {
    var t = dayNo(), s = had || [0, 0], ex = cid && S.exam[cid] ? dateNo(S.exam[cid]) : 0; if (ok && had && s[1] > t) return null;
    var box = luck ? s[0] : ok ? Math.min(s[0] + 1, self ? GAPS.length - 2 : GAPS.length) : 0, dd = box >= GAPS.length ? 0 : t + GAPS[box];
    // Before the exam nothing is set on or after its day, and a piece does not climb on a shortened gap (so none graduates
    // through the clamp; after the exam the climb resumes with real gaps). Fifth pass, C4.
    var hold = function () { if (had) box = Math.min(box, Math.max(s[0], 1)); };
    if (ex > t) {
      var lastWeek = ex - t <= 7;
      if (!ok) { w = 0; if (dd >= ex) dd = t; }                      // a miss comes back tomorrow; on the eve, today
      else if (ex === t + 1 || (lastWeek && w === ex)) { hold(); dd = Math.max(ex + 1, t + GAPS[Math.min(box, GAPS.length - 1)]); w = ex; }     // no day left, or its one return is behind it: after the exam
      else if (!dd || dd >= ex) { hold(); dd = spreadDay(id, ex); w = ex; }
      else if (lastWeek) w = ex;                                     // its own gap ends before the exam: that is its one return
    }
    else if (ex && ex === t && ok && had) { hold(); dd = box >= GAPS.length ? 0 : t + GAPS[box]; }   // the exam day's answer came on a gap the exam shortened: it holds its box, so it returns for a later final
    return {sch: [box, dd], w: w || 0};
  }
  // The mark as it counts when an answer arrives (third part of the seventh pass): a last answer that was right and given inside this exam's
  // last week counts as one too, whether it was due or early, and whether the exam date was known then or not. So the return that follows
  // such an answer is the only one before the exam. Read before the new answer is written.
  function markNow(id, cid) {
    var ex = cid && S.exam[cid] ? dateNo(S.exam[cid]) : 0, r = S.r[id], d = S.la[id] ? secDay(S.la[id]) : 0;
    return ex && r && r[2] === 1 && d >= ex - 7 && d <= dayNo() ? ex : (S.w || {})[id];
  }
  function putNext(id, p) { S.sch[id] = p.sch; if (p.w) oneLeft(id, p.w); else if (S.w) delete S.w[id]; }
  function mark(id, ok, self, cid, guess) {
    try { remember(id, ok, guess || 0); } catch (e) {}     // the memory estimate, beside the record; it reads the old fields, so it comes first
    if (!asked) { asked = true; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }
    var w = markNow(id, cid), r = S.r[id] || [0, 0], grew = ok && r[2] === 0 && r[1] > 0;
    S.f = S.f || {}; var first = S.f[id]; if (!first) S.f[id] = dayNo();
    r[ok ? 0 : 1]++; r[2] = ok ? 1 : 0; S.r[id] = r; S.la[id] = Math.round(Date.now() / 1000);
    var p = planNext(id, S.sch[id], w, ok, self, cid); if (p) putNext(id, p);
    S.day = dayNo(); save();
    if (grew) return "You missed this one before. Today: first try.";
    if (ok && first && dayNo() - first >= 14) { var fd = new Date(first * 864e5); return "You first met this on " + fd.getUTCDate() + " " + MONTHS[fd.getUTCMonth()] + ". Still yours."; }
    return "";
  }
  function missed(it) { var r = S.r[it.id]; return (r && r[2] === 0) || S.flag[it.id]; }
  function askGuessOn() { return !(S.so && S.so[0]); }
  function due(it) { var s = S.sch[it.id]; return s && s[1] && s[1] <= dayNo(); }
  function held(it) { var s = S.sch[it.id]; return s ? s[0] : 0; }
  function comes(it) { return !!(due(it) || S.flag[it.id]); }     // what a set brings back: due, or flagged (a miss is due tomorrow; on the eve of an exam, the same day)
  function lastAt(it) { return S.la[it.id] || 0; }
  function heldRight(it) { var r = S.r[it.id]; return !!(r && r[2] === 1 && held(it) >= 1); }
  var SOFT = /\b(not|except|least|false)\b/i;
  // A sitting opens on something she holds: up to two choice or true or false pieces last answered right, the most recent first.
  // If nothing is held, on the first plain multiple choice question (no not, except, least, false).
  function openFirst(pool, list, fall) {
    var lead = pool.filter(function (it) { var r = S.r[it.id]; return r && r[2] === 1 && (it.t === "mcq" || it.t === "tf" || it.t === "tf1"); })
      .sort(function (a, b) { return lastAt(b) - lastAt(a) || held(b) - held(a); }).slice(0, 2);
    if (!lead.length) { var e = (fall || list).filter(function (it) { return it.t === "mcq" && !SOFT.test(it.q); })[0]; if (e) lead = [e]; }
    var ids = lead.map(function (it) { return it.id; });
    return lead.concat(list.filter(function (it) { return ids.indexOf(it.id) < 0; }));
  }
  // Keep a set at its length after the openers: drop pieces already met and not due first, then one from the end of the larger
  // group, returns or new (never a case, never the remembered "Next").
  function trimTo(list, cap) {
    var k;
    for (k = list.length - 1; k >= 2 && list.length > cap; k--) if (S.r[list[k].id] && !comes(list[k]) && list[k].t !== "case") list.splice(k, 1);
    var isOld = function (it) { return !!S.r[it.id] && it.t !== "case"; }, isNew = function (it) { return !S.r[it.id] && it.t !== "case" && !(S.peek && S.peek.id === it.id); };
    while (list.length > cap) {
      var rest = list.slice(2), nOld = rest.filter(isOld).length, nNew = rest.filter(isNew).length, f = nOld >= nNew ? isOld : isNew, cut = -1;
      if (!nOld && !nNew) break;
      for (k = list.length - 1; k >= 2; k--) if (f(list[k])) { cut = k; break; }
      if (cut < 0) break; list.splice(cut, 1);
    }
    return list;
  }
  function stats(C) {            // per lecture: how many pieces, met, held
    var m = {}; C.lectures.forEach(function (L) { m[L.id] = {n: 0, met: 0, held: 0}; });
    C.items.forEach(function (it) { var x = m[it.lec]; if (!x) return; x.n++; if (S.r[it.id]) { x.met++; if (held(it) >= 2) x.held++; } });
    Object.keys(m).forEach(function (k) { var x = m[k]; x.done = x.n > 0 && x.met >= Math.min(x.n, 20); });
    return m;
  }
  function nextLec(C, st) { st = st || stats(C); return C.lectures.find(function (L) { return st[L.id].n && !st[L.id].done; }) || null; }
  function stateWords(x) { return !x.n ? "Notes only" : !x.met ? "Not started" : x.held >= x.n ? "Held" : x.met >= x.n ? "All met" : x.met * 2 < x.n ? "Begun" : "Most of it met"; }
  // The same rule as the file restore in About: per piece the side with more answers wins; flags, seen courses and exam dates are joined.
  function mergeRec(o) {
    var hadHere = {}; Object.keys(S.r).forEach(function (id) { hadHere[id] = 1; });      // what this phone held before the join
    Object.keys(o.r || {}).forEach(function (id) { var m = S.r[id], t = o.r[id]; if (!t) return; if (!m || (t[0] + t[1]) > (m[0] + m[1])) { S.r[id] = t; if (o.sch && o.sch[id]) S.sch[id] = o.sch[id];
      if (S.m) { if (o.m && o.m[id]) S.m[id] = o.m[id]; else delete S.m[id]; }          // its estimate comes with it, or is rebuilt later
      if (o.w && o.w[id]) oneLeft(id, o.w[id]); else if (S.w) delete S.w[id];          // and so does the mark of its one return before the exam
    } });
    var ft = o.ft || {}; S.ft = S.ft || {};      // flags: the later change wins where it is known; else they are joined, as before
    Object.keys(o.flag || {}).forEach(function (id) { if (!(S.ft[id] > (ft[id] || 0))) S.flag[id] = 1; });
    Object.keys(ft).forEach(function (id) { if (ft[id] > (S.ft[id] || 0)) { if (o.flag && o.flag[id]) S.flag[id] = 1; else delete S.flag[id]; S.ft[id] = ft[id]; } });
    Object.keys(o.seen || {}).forEach(function (id) { S.seen[id] = 1; });
    Object.keys(o.exam || {}).forEach(function (id) { if (!S.exam[id]) S.exam[id] = o.exam[id]; });
    Object.keys(o.past || {}).forEach(function (id) { if (!S.past[id]) S.past[id] = o.past[id]; });
    // "I guessed": S.u[id] = [answers counted for the piece when she said it, the second of that answer]. It moves the schedule without
    // adding an answer, so it brings its own schedule with it, but only when both sides hold the very same answer: right, the same count
    // and the same second in S.la. Two phones can hold the same count for different answers; then this side stays as it is. Where the
    // other side won above, its schedule is here already and only the word comes along. Read before S.la is joined, just below.
    S.u = S.u || {}; var isFor = function (x, id, u) { var r = (x.r || {})[id]; return !!(u && u.length === 2 && r && r[2] === 1 && u[0] === r[0] + r[1] && u[1] === (x.la || {})[id]); };
    Object.keys(o.u || {}).forEach(function (id) {
      var t = o.u[id]; if (!isFor(o, id, t) || !(o.sch && o.sch[id])) return;
      if (S.r[id] === o.r[id]) { S.u[id] = t; return; }
      if (!isFor(S, id, t) || isFor(S, id, S.u[id])) return;
      S.u[id] = t; S.sch[id] = o.sch[id]; if (o.w && o.w[id]) oneLeft(id, o.w[id]); else if (S.w) delete S.w[id];
    });
    Object.keys(o.la || {}).forEach(function (id) { if (!S.la[id] || o.la[id] > S.la[id]) S.la[id] = o.la[id]; });
    Object.keys(S.u).forEach(function (id) { if (!isFor(S, id, S.u[id])) delete S.u[id]; });      // a word about an earlier answer, or in an older form
    ["setDay", "savedAt", "bkAt"].forEach(function (k) { if (o[k] && (!S[k] || o[k] > S[k])) S[k] = o[k]; });
    if (o.helpSeen) S.helpSeen = 1;
    if (o.y) { S.y = S.y || {}; Object.keys(o.y).forEach(function (id) {      // why she missed it: both sides' words, one for each miss (the word here stands for the same miss)
      var l = (S.y[id] || []).slice(); (o.y[id] || []).forEach(function (x) { if (x && !l.some(function (z) { return z[0] === x[0]; })) l.push(x); });
      l.sort(function (a, b) { return a[0] - b[0]; }); if (l.length) S.y[id] = l.slice(-6); }); }
    if (o.tm) { S.tm = S.tm || {}; Object.keys(o.tm).forEach(function (c) {      // times: both sides' answers, each once, the newest sixty
      var had = {}, l = (S.tm[c] || []).concat(o.tm[c] || []).filter(function (x) { if (!x || had[x[0]]) return false; had[x[0]] = 1; return true; });
      l.sort(function (a, b) { return a[0] - b[0]; }); S.tm[c] = l.slice(-60); }); }
    if (o.r && S.sp) Object.keys(S.sp).forEach(function (c) { if (!o.sp || o.sp[c] !== S.sp[c]) delete S.sp[c]; });      // the other side was spread for another date, or not at all: look again when the course is next opened
    if (o.so && (!S.so || o.so[1] > S.so[1])) S.so = o.so;                // the setting: the later change stands
    if (o.m) { S.m = S.m || {}; Object.keys(o.m).forEach(function (id) { if (S.r[id] === (o.r || {})[id] || !S.m[id]) S.m[id] = o.m[id]; }); }   // the memory estimate travels with the side whose answers won
    if (o.log && o.log.length) {       // the two logs are joined: one row for an item on a day, oldest first, the newest 4,000 kept
      var seenRow = {}, all = (S.log || []).concat(o.log).filter(function (x) { var k = x && x[0] + "|" + x[1]; if (!x || seenRow[k]) return false; seenRow[k] = 1; return true; });
      all.sort(function (a, b) { return a[1] - b[1]; }); S.log = all.slice(-4000);
    }
    // First days: where both sides have one, the earlier is the true one. A piece that either side already held with no
    // first day (an old record, or an older file) is not new, so it has none after the join.
    S.n = S.n || {}; var on = o.n || {}, or = o.r || {};
    Object.keys(on).forEach(function (id) { if (hadHere[id] && !S.n[id]) return; if (!S.n[id] || on[id] < S.n[id]) S.n[id] = on[id]; });
    Object.keys(S.n).forEach(function (id) { if (or[id] && !on[id]) delete S.n[id]; });
    if (o.me) {       // the term: dates and week rows are joined by their id; grades and aims fill courses that have none here
      var mm = S.me = S.me || {}; mm.d = mm.d || []; mm.t = mm.t || []; mm.g = mm.g || {}; mm.a = mm.a || {};
      mm.del = mm.del || {}; Object.keys(o.me.del || {}).forEach(function (i) { mm.del[i] = 1; });     // a row removed on either side stays removed
      ["d", "t"].forEach(function (k) {
        (o.me[k] || []).forEach(function (x) { if (!x || !x.i || mm.del[x.i]) return; var y = mm[k].filter(function (z) { return z.i === x.i; })[0]; if (!y) mm[k].push(x); else { if ((x.e || 0) > (y.e || 0)) Object.keys(x).forEach(function (f) { if (f !== "x") y[f] = x[f]; }); if (x.x) y.x = 1; } });       // a row changed on either side: the later change stands (x.e)
        mm[k] = mm[k].filter(function (x) { return !mm.del[x.i]; });
      });
      Object.keys(o.me.g || {}).forEach(function (c) {       // grade parts are joined one by one; a mark known on either side is kept
        var here = mm.g[c] = mm.g[c] || [];
        (o.me.g[c] || []).forEach(function (g) { if (!g || !g.i || mm.del[g.i]) return; var y = here.filter(function (z) { return z.i === g.i; })[0]; if (!y) here.push(g); else if ((g.e || 0) > (y.e || 0)) Object.keys(g).forEach(function (f) { y[f] = g[f]; }); else if (!y.e && y.got == null && g.got != null) { y.got = g.got; y.of = g.of; } });
        mm.g[c] = here.filter(function (g) { return !mm.del[g.i]; });
      });
      Object.keys(o.me.a || {}).forEach(function (c) { if (!mm.a[c]) mm.a[c] = o.me.a[c]; });
    }
  }
  // Another tab of Ders saved: join its record into this one, without saving back (the next answer here saves both).
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY || !e.newValue || BADREAD) return;
    try { mergeRec(fill(JSON.parse(e.newValue))); } catch (er) {}
  });

  // ------------------------------------------------------- words, meanings, listening
  var DICT = null, DICTP = null;
  function dict() { return DICTP || (DICTP = getJSON("data/dict.json").then(function (d) { DICT = d; return d; }, function () { DICT = {}; return DICT; })); }
  function stems(w) {
    var c = [w];
    if (/ies$/.test(w)) c.push(w.slice(0, -3) + "y");
    if (/es$/.test(w)) c.push(w.slice(0, -2));
    if (/s$/.test(w) && !/ss$/.test(w)) c.push(w.slice(0, -1));
    if (/ed$/.test(w)) c.push(w.slice(0, -2), w.slice(0, -1));
    if (/ing$/.test(w)) c.push(w.slice(0, -3), w.slice(0, -3) + "e");
    if (/ly$/.test(w)) c.push(w.slice(0, -2));
    if (/ae$/.test(w)) c.push(w.slice(0, -1));
    return c;
  }
  function meaning(w) {
    if (!DICT) return "";
    w = w.toLowerCase(); var s = stems(w);
    for (var i = 0; i < s.length; i++) if (DICT[s[i]] && DICT[s[i]] !== "-") return DICT[s[i]];
    return "";
  }
  var PLAIN = /^(this|that|these|those|with|from|which|what|when|where|will|would|could|should|into|than|then|them|they|their|there|have|been|being|does|also|such|more|most|other|some|only|both|very|each|about|over|under|after|before|during|while|between|following|called|known|true|false|statement|because|closer|classed|teeth|tooth|each|same|different|first|second|third|number|type|types|part|parts|made|make|makes|used|uses|using|found|seen|shown|shows|given|gives|means|mean|many|much|every|always|never|usually|often|mainly|least|except|correct|incorrect|best|right|wrong|slide|slides|lecture|according)$/;
  function glossList(text, max) {
    var seen = {}, out = [];
    (String(text).match(/[A-Za-z][a-z]{3,}/g) || []).forEach(function (w) {
      var k = w.toLowerCase(); if (seen[k] || PLAIN.test(k)) return; seen[k] = 1;
      var m = meaning(k); if (m) out.push([w, m]);
    });
    return out.slice(0, max || 8);
  }
  // Touch any English word in a question or an explanation to see its meaning.
  function wordAt(x, y) {
    var r, n, o;
    if (document.caretRangeFromPoint) { r = document.caretRangeFromPoint(x, y); if (r) { n = r.startContainer; o = r.startOffset; } }
    else if (document.caretPositionFromPoint) { r = document.caretPositionFromPoint(x, y); if (r) { n = r.offsetNode; o = r.offset; } }
    if (!n || n.nodeType !== 3) return "";
    var t = n.nodeValue, a = o, b = o;
    while (a > 0 && /[A-Za-z]/.test(t.charAt(a - 1))) a--;
    while (b < t.length && /[A-Za-z]/.test(t.charAt(b))) b++;
    return t.slice(a, b);
  }
  function arLine(html) { return html.replace(/([A-Za-z][A-Za-z0-9 .,'’()\/-]*[A-Za-z0-9)])/g, '<bdi dir="ltr" lang="en">$1</bdi>'); }
  var AU = {}, player = null;
  var AUI = null;
  function clip(w) {             // Ava's recording of a term: packs of equal size, found through an index of first words
    var c = stems(w.toLowerCase());
    AUI = AUI || getJSON("data/au/index.json").then(function (d) { return d; }, function () { return []; });
    return AUI.then(function (ix) {
      if (!ix.length) return null;
      var packOf = function (x) { var lo = 0, hi = ix.length - 1; while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (ix[mid] <= x) lo = mid; else hi = mid - 1; } return lo; };
      var tryAt = function (i) {
        if (i >= c.length) return null;
        var k = packOf(c[i]), n = "p" + ("00" + k).slice(-3);
        AU[n] = AU[n] || getJSON("data/au/" + n + ".json").then(function (d) { return d; }, function () { return {}; });
        return AU[n].then(function (d) { return d[c[i]] || tryAt(i + 1); });
      };
      return tryAt(0);
    });
  }
  function say(w, btn) {
    clip(w).then(function (b) {
      if (!b) { if (btn) { btn.textContent = "No recording yet"; btn.disabled = true; } return; }
      try { if (player) player.pause(); player = new Audio("data:audio/mpeg;base64," + b); player.play().catch(function () {}); } catch (e) {}
    });
  }
  var pop = document.createElement("div"); pop.className = "pop"; pop.hidden = true; document.body.appendChild(pop);
  function zoom(img) {          // a picture opens large: black, contained, pinch zoom allowed
    var z = document.createElement("div"); z.className = "zoom"; z.setAttribute("role", "dialog"); z.setAttribute("aria-modal", "true");
    z.innerHTML = '<img alt=""><button class="tbtn zx" type="button">Close</button>';
    var im = z.querySelector("img"); im.src = img.currentSrc || img.src; im.alt = img.alt || "";
    if (!img.complete || /^data:image\/gif/.test(img.getAttribute("src") || "")) img.addEventListener("load", function () { im.src = img.currentSrc || img.src; });
    var key = function (e) { if (e.key === "Escape") shut(); };
    var shut = function () { if (z.parentNode) z.parentNode.removeChild(z); document.removeEventListener("keydown", key); document.body.classList.remove("zoomed"); };
    z.onclick = function (e) { if (e.target === z || (e.target.classList && e.target.classList.contains("zx"))) { e.stopPropagation(); shut(); } };
    document.addEventListener("keydown", key); document.body.appendChild(z); document.body.classList.add("zoomed"); z.querySelector(".zx").focus();
  }
  function report(btn) {       // a possible mistake, shared or copied; nothing goes to a server
    var box = btn.closest("[data-aid]"), it = box && ITEMS[box.getAttribute("data-aid")]; if (!it) return;
    var cid = box.getAttribute("data-cid"), D = DATA[cid] || it._c || {}, ln = D.lectures ? lecName(D, String(it.lec).split("/").pop()) : it.lec;
    var q = String(stemOf(it) || it.m || "").replace(/\s+/g, " ").trim().slice(0, 80);
    var text = "Ders: possible mistake · " + (D.name || cid) + " · " + ln + " · " + it.id + " · " + q;
    var say = function (t) { var m = btn.parentNode.querySelector(".repm"); if (!m) { btn.insertAdjacentHTML("afterend", ' <small class="repm" role="status"></small>'); m = btn.parentNode.querySelector(".repm"); } m.textContent = t; };
    var copy = function () {
      var done = function () { say("Copied. Send it to the person who gave you Ders."); };
      var old = function () { try { var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); var r = document.execCommand("copy"); document.body.removeChild(ta); if (r) done(); else say(text); } catch (e) { say(text); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
    };
    if (navigator.share) { try { navigator.share({title: "Ders", text: text}).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); } catch (e) { copy(); } }
    else copy();
  }
  document.addEventListener("click", function (e) {
    if (e.target.tagName === "IMG" && e.target.closest && e.target.closest(".q,.rev,.learn") && !e.target.closest(".zoom")) { zoom(e.target); return; }
    var lb = e.target.closest && e.target.closest(".seel"); if (lb) { seeLecture(lb); return; }
    var rb = e.target.closest && e.target.closest(".rep"); if (rb) { report(rb); return; }
    var sb = e.target.closest && e.target.closest(".say");
    if (sb) { if (sb.dataset.w) { e.preventDefault(); say(sb.dataset.w, sb); } return; }
    pop.hidden = true;
    var host = e.target.closest && e.target.closest(".tw");
    var ctl = e.target.closest("button,a,input,textarea,summary"); if (!host || (ctl && !(ctl.classList && ctl.classList.contains("done")))) return;
    var w = wordAt(e.clientX, e.clientY); if (w.length < 3) return;
    dict().then(function () {
      var m = meaning(w); if (!m) return;
      pop.innerHTML = '<bdi dir="ltr" lang="en">' + esc(w) + '</bdi><span dir="rtl" lang="ar-EG">' + esc(m) + '</span><button class="say" type="button" data-w="' + esc(w.toLowerCase()) + '">Listen</button>';
      pop.hidden = false;
      var pw = Math.min(300, window.innerWidth - 24);
      pop.style.maxWidth = pw + "px";
      pop.style.left = Math.max(12, Math.min(e.clientX - pw / 2, window.innerWidth - pw - 12)) + "px";
      pop.style.top = (e.clientY + window.scrollY + 18) + "px";
    });
  });
  // The Egyptian line of each question, written for that question (data/ar/<course>.json).
  function arSafe(raw) {     // English runs are isolated left to right; a bracket that opened in the Arabic closes in the Arabic
    return String(raw).split(/([A-Za-z][A-Za-z0-9 .,'’()\/\u2192-]*[A-Za-z0-9)])/).map(function (p, i) {
      if (!(i % 2)) return esc(p);
      var tail = ""; while (/\)$/.test(p) && (p.match(/\)/g) || []).length > (p.match(/\(/g) || []).length) { p = p.slice(0, -1); tail += ")"; }
      return '<bdi dir="ltr" lang="en">' + esc(p) + '</bdi>' + tail;
    }).join("");
  }
  var ARQ = {}, AQ = {}, AQI = null;
  // Recorded lines (Salma reads the Egyptian, Ava says each English term), packed per lecture where they exist.
  function lineClip(cid, lec, id) {
    AQI = AQI || getJSON("data/aq/index.json").then(function (d) { return d; }, function () { return {}; });
    return AQI.then(function (ix) {
      var k = cid + "-" + String(lec).split("/").pop().replace(/[^A-Za-z0-9]/g, "_"); if (!ix[k]) return null;
      AQ[k] = AQ[k] || getJSON("data/aq/" + k + ".json").then(function (d) { return d; }, function () { return {}; });
      return AQ[k].then(function (d) { return d[id] || null; });
    });
  }
  function arq(cid) { return ARQ[cid] || (ARQ[cid] = getJSON("data/ar/" + cid + ".json").then(function (d) { return d; }, function () { return {}; })); }

  // -------------------------------------------- Egyptian everywhere (the third pass)
  // Every answer choice, statement and reason has its Egyptian wording in data/at/<course>.json, keyed like the item.
  // English stays first because the exam is English; the Egyptian sits under it wherever «بالمصري» is on, the exam included.
  var ITEMS = {}, ART = {};
  function art(cid) { return ART[cid] || (ART[cid] = getJSON("data/at/" + cid + ".json").then(function (d) { return d; }, function () { return {}; })); }
  function pairs(it, t) {      // English text of this item -> its Egyptian
    var m = [], add = function (en, k) { if (en && t[k] && t[k] !== "=") m.push([String(en).replace(/\s+/g, " ").trim(), t[k]]); };
    if (it.t === "mcq") { add(it.a, "o0"); it.o.forEach(function (o, k) { add(o, "o" + (k + 1)); }); add(it.ex, "ex"); (it.why || []).forEach(function (w, k) { add(w, "w" + k); }); }
    else if (it.t === "tf") { add(it.T, "T"); add(it.F, "F"); }
    else if (it.t === "tf1") add(it.fix, "fix");
    else if (it.t === "blank") add(it.note, "note");
    else if (it.t === "pic") { (it.qs || []).forEach(function (q, k) { add(q[0], "q" + k); }); (it.facts || []).forEach(function (f, k) { add(f, "f" + k); }); }
    else if (it.t === "card") add(it.b, "b");
    else if (it.t === "recall") add(it.a, "ra");
    else if (it.t === "case") it.steps.forEach(function (st, k) { add(st[0], "s" + k + "q"); add(st[1], "s" + k + "a"); st[2].forEach(function (w, j) { add(w, "s" + k + "o" + j); }); add(st[3], "s" + k + "w"); });
    return m.sort(function (a, b) { return b[0].length - a[0].length; });
  }
  function ownLine(it, t, op, txt) {
    var key = "", eq = function (s) { return String(s).replace(/\s+/g, " ").trim() === txt; };
    if (it.t === "mcq") { if (eq(it.a)) key = "o0"; else it.o.forEach(function (o, j) { if (!key && eq(o)) key = "o" + (j + 1); }); }
    else if (it.t === "case") {
      var box = op.closest(".step"), all = box && box.parentNode ? [].slice.call(box.parentNode.querySelectorAll(".step")) : [], k = all.indexOf(box), st = it.steps[k];
      if (st) { if (eq(st[1])) key = "s" + k + "a"; else st[2].forEach(function (o, j) { if (!key && eq(o)) key = "s" + k + "o" + j; }); }
    }
    return key && t[key] && t[key] !== "=" ? [txt, t[key]] : null;
  }
  var DONE = typeof WeakSet === "function" ? new WeakSet() : null;
  function egFill(box) {
    var it = ITEMS[box.getAttribute("data-aid")]; if (!it || !DONE) return;
    art(box.getAttribute("data-cid")).then(function (all) {
      var t = all[it.id]; if (!t || !S.eg || !document.body.contains(box)) return;
      var m = pairs(it, t); if (!m.length) return;
      var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null), n, todo = [];
      while ((n = w.nextNode())) { if (DONE.has(n) || !n.nodeValue.trim() || (n.parentNode.closest && n.parentNode.closest(".ara,.arl,input,textarea,[data-en]"))) continue; todo.push(n); }
      box.querySelectorAll("[data-en]").forEach(function (x) {
        if (DONE.has(x)) return; var en = x.getAttribute("data-en").replace(/\s+/g, " ").trim(), p = m.filter(function (q) { return q[0] === en; })[0]; if (!p) return;
        DONE.add(x); var sp = document.createElement("span"); sp.className = "ara"; sp.setAttribute("dir", "rtl"); sp.setAttribute("lang", "ar-EG"); sp.innerHTML = arSafe(p[1]);
        x.parentNode.insertBefore(sp, x.nextSibling);
      });
      todo.forEach(function (n) {
        // Fifth pass (S1, C5): a choice gets only its own line (the key of that choice, in that question or that step of a case),
        // never the line of the same English elsewhere in the item, so a group shown in English only stays English only.
        // Any other text: exact first, one line for one text; a longer line that holds a piece of 25 characters or more gets it
        // only when nothing matches exactly, and never a piece that sits inside a longer hit.
        var txt = n.nodeValue.replace(/\s+/g, " ").trim(), op = n.parentNode.closest && n.parentNode.closest(".opt"), hit;
        if (op) { var own = ownLine(it, t, op, txt); hit = own ? [own] : []; }
        else if ((hit = m.filter(function (p) { return txt === p[0]; })).length) hit = [hit[0]];
        else {
          m.forEach(function (p) { if (p[0].length >= 25 && txt.indexOf(p[0]) >= 0) hit.push(p); });
          hit = hit.filter(function (p, k) { return !hit.some(function (q, j) { return (q[0].length > p[0].length && q[0].indexOf(p[0]) >= 0) || (j < k && q[0] === p[0]); }); });
        }
        if (!hit.length) return; DONE.add(n);
        hit.sort(function (a, b) { return txt.indexOf(a[0]) - txt.indexOf(b[0]); });
        var sp = document.createElement("span"); sp.className = "ara"; sp.setAttribute("dir", "rtl"); sp.setAttribute("lang", "ar-EG");
        sp.innerHTML = hit.map(function (p) { return arSafe(p[1]); }).join(" ");
        if (n.nextSibling) n.parentNode.insertBefore(sp, n.nextSibling); else n.parentNode.appendChild(sp);
      });
    });
  }
  // The app's own words in Egyptian when the switch is on: buttons, headings, hints, results.
  var UI = {
    "Learn": "اتعلّم", "Practise": "اتمرّن", "Exam": "امتحان", "My mistakes": "غلطاتي", "All courses": "كل المواد", "All lectures": "كل المحاضرات", "Home": "الرئيسية",
    "Start": "ابدأ", "Continue": "كمّل", "Open": "افتح", "Next": "اللي بعده", "Finish": "خلّص", "Close": "اقفل", "Done": "تمام", "Check": "صحّح", "Save": "احفظ", "Clear": "امسح", "Read": "اقرا",
    "Flag": "علّم عليه", "Flagged": "متعلّم عليه", "Show the choices": "ورّيني الاختيارات", "Show answer": "ورّيني الإجابة", "Show the answer": "ورّيني الإجابة", "Skip": "عدّي",
    "Answer in your head first.": "جاوب في دماغك الأول.", "Right.": "صح.", "Why": "ليه", "Why not the others": "ليه الباقي لأ", "True": "True · صح", "False": "False · غلط",
    "Not yet": "لسه", "I had it": "كنت عارفها", "Try these again": "جرّب دول تاني", "Start the next": "ابدأ اللي بعده", "Hand over": "ادّي الموبايل", "Send them as a link": "ابعتهم لينك",
    "Start with one question.": "ابدأ بسؤال واحد.", "Carry on.": "كمّل.", "Still with you.": "لسه معاك.", "Your year": "سنتك", "Today’s set": "مجموعة النهارده", "Next": "اللي بعده",
    "Pick up where you stopped": "كمّل من مكان ما وقفت", "What you met before, brought back, with a few new ones.": "اللي قابلته قبل كده راجعلك، ومعاه كام سؤال جديد.",
    "Ten more from this lecture": "عشرة كمان من المحاضرة دي", "Practise this lecture": "اتمرّن على المحاضرة دي", "The notes": "الشرح", "Before you read: can you answer this?": "قبل ما تقرا: تعرف تجاوب ده؟",
    "Touch any English word for its meaning and to hear it.": "دوس على أي كلمة إنجليزي تشوف معناها وتسمعها.", "Choose a set yourself": "اختار مجموعة بنفسك", "Lectures": "المحاضرات", "Practical": "العملي", "Question type": "نوع السؤال",
    "Everything": "كله", "Multiple choice": "اختيار من متعدد", "True or false": "صح ولا غلط", "True or false (exam style)": "صح ولا غلط (زي الامتحان)", "Fill the blank": "كمّل الناقص", "Pictures": "صور", "Write it out": "اكتبها", "Cards": "كروت", "Cases": "حالات", "Terms: type the English": "مصطلحات: اكتبها بالإنجليزي", "All": "الكل",
    "Every answer": "كل الإجابات", "What to read again": "ترجع تقرا إيه", "Quiz a friend": "اسأل صاحبك", "Theory paper": "ورقة النظري", "Practical paper": "ورقة العملي",
    "Each one, with its reason": "كل واحد ومعاه السبب", "Listen": "اسمع", "No recording yet": "لسه مفيش تسجيل", "Set your exam date": "حدّد ميعاد امتحانك", "Change the date": "غيّر الميعاد",
    "Say your answer out loud, then turn it over.": "قول إجابتك بصوت عالي، وبعدين اقلب.", "Answer in your head, then turn it over.": "جاوب في دماغك، وبعدين اقلب.", "Model answer": "الإجابة النموذجية", "Answer": "الإجابة", "The full line": "الجملة كاملة", "About this picture": "عن الصورة دي",
    "You hold this one. Type the answer in English.": "دي إنت ماسكها. اكتب الإجابة بالإنجليزي.", "Every one right. They come back, spaced out, until they stay.": "كله صح. هيرجعولك على فترات لحد ما يثبتوا.", "Every one right.": "كله صح.",
    "Each one below shows the answer and why. They come back until they stay.": "كل واحد تحت معاه الإجابة والسبب. هيرجعولك لحد ما يثبتوا.", "Each one below shows the answer and why.": "كل واحد تحت معاه الإجابة والسبب.",
    "You missed this one before. Today: first try.": "دي غلطت فيها قبل كده. النهارده: من أول مرة.", "One of its questions. No need to answer now.": "ده سؤال منها. مش لازم تجاوب دلوقتي.",
    "Nothing here. A question you miss or flag waits here, and comes back in your sets until you get it right.": "مفيش حاجة هنا. السؤال اللي تغلط فيه أو تعلّم عليه بيستنى هنا، وبيرجعلك في المجموعات لحد ما تجاوبه صح.",
    "These come back in your sets by themselves. Get one right and it leaves; one you flagged stays until you take the flag off.": "دول بيرجعولك في المجموعات لوحدهم. جاوب واحد صح يمشي؛ واللي علّمت عليه يفضل لحد ما تشيل العلامة.",
    "Your final: papers and notes": "امتحانك: الورق والنوتس", "The real final, January 2022": "الفاينل الحقيقي، يناير 2022", "Final papers and notes": "ورق الفاينل والنوتس", "Search every course": "دوّر في كل المواد", "Not started": "لسه ما بدأتش", "Held": "ثابتة معاك", "Notes only": "شرح بس", "Your own set": "مجموعتك", "Type the English term": "اكتب المصطلح بالإنجليزي", "Nothing is saved": "مفيش حاجة بتتسجل", "The ones not yet": "اللي لسه", "Once more": "مرة كمان",
    // fourth pass
    "Begun": "بدأت فيها", "Most of it met": "قابلت أغلبها", "All met": "قابلتها كلها", "Not yet.": "لسه.",
    "It stands.": "ثابتة.", "Most of this stands.": "أغلبها ثابت.", "Much of this is not yet right.": "لسه كتير منها مش مظبوط.", "The case in one line": "الحالة في سطر",
    "The true version:": "الجملة الصح:", "A false version would say:": "الجملة الغلط كانت هتقول:", "Say it out loud once.": "قولها بصوت عالي مرة.", "A hint": "تلميحة",
    "Hard ones. Here is one you know.": "دول صعبين. خد واحد إنت عارفه.", "Here it is. It will come back to you.": "أهي الإجابة. وهترجعلك تاني.", "You saw this one last time.": "السؤال ده شفته المرة اللي فاتت.",
    "Just one": "سؤال واحد", "One question you have met before.": "سؤال واحد قابلته قبل كده.", "Words of this lecture": "كلمات المحاضرة دي",
    "Done.": "خلصت.", "The ones you had right": "اللي جاوبتهم صح", "Five questions from a friend": "خمس أسئلة من صاحبك", "See this course": "شوف المادة دي", "One more case": "حالة كمان",
    "What you found hard": "اللي كان صعب عليك", "The ones you missed more than once, a few at a time.": "اللي غلطت فيهم أكتر من مرة، شوية شوية.",
    "Report a mistake": "بلّغ عن غلطة", "Copied. Send it to the person who gave you Ders.": "اتنسخت. ابعتها للي بعتلك «درس».",
    "This browser is not keeping your progress. Open Ders in your normal browser window to keep it.": "المتصفح ده مش بيحفظ تقدّمك. افتح «درس» في المتصفح العادي علشان يتحفظ.",
    "Your progress lives on this phone only. Save a copy.": "تقدّمك محفوظ على الموبايل ده بس. احفظ منه نسخة.", "Save a copy": "احفظ نسخة",
    "Saved. Keep the file somewhere safe.": "اتحفظ. خلّي الملف في مكان أمان.", "Opening…": "بيفتح…", "Save my progress to a file": "احفظ تقدّمي في ملف", "Restore from a file": "رجّع من ملف",
    "First what you hold, then a few new ones": "الأول اللي إنت ماسكه، وبعدين كام سؤال جديد", "A few new ones from the lectures you opened": "كام سؤال جديد من المحاضرات اللي فتحتها",
    // fifth pass: every interface text that was still English (C1, C2, C6)
    "Right. It is true.": "صح. الجملة صح.", "Right. It is false.": "صح. الجملة غلط.", "Not yet. It is true.": "لسه. الجملة صح.", "Not yet. It is false.": "لسه. الجملة غلط.",
    "Why not:": "ليه لأ:", "Not yet. The answer:": "لسه. الإجابة:", "Accepted. Spelled:": "مقبولة. بتتكتب:", "The true statement:": "الجملة الصح:", "Right": "صح", "Terms": "مصطلحات",
    "Your friend answers these five": "صاحبك يجاوب الخمسة دول", "Link copied.": "اللينك اتنسخ.", "Your set": "مجموعتك", "Nothing to ask here yet.": "لسه مفيش أسئلة هنا.",
    "Five from this set, on this phone or by link. Nobody is scored against anybody.": "خمسة من المجموعة دي، على الموبايل ده أو بلينك. محدش بيتقارن بحد.",
    "Five from this set, on this phone. Nobody is scored against anybody.": "خمسة من المجموعة دي، على الموبايل ده. محدش بيتقارن بحد.",
    "Your saved progress could not be read just now, so nothing is being written over it. Reload the page; if this stays, open About and restore your saved file.": "تقدّمك المحفوظ مش بيتقري دلوقتي، فمش هنكتب فوقه حاجة. حدّث الصفحة؛ ولو فضلت كده، افتح «عن درس» ورجّع الملف اللي حفظته.",
    "Ders has been rebuilt. Every year, course and lecture is where it was, and everything you did is still yours.": "«درس» اتعمل من جديد. كل سنة ومادة ومحاضرة في مكانها، وكل اللي عملته لسه بتاعك.",
    "Being written": "لسه بتتكتب", "Elective courses in the plan": "المواد الاختيارية في الخطة", "University electives to choose from:": "مواد اختيارية من الجامعة تختار منها:",
    "About Ders, your settings and your saved progress": "عن «درس»، وإعداداتك، وتقدّمك المحفوظ",
    "The courses of this year are being written. Pick another year below to try a question.": "مواد السنة دي لسه بتتكتب. اختار سنة تانية تحت وجرّب سؤال.",
    "Gathering today’s set…": "بنجهّز مجموعة النهارده…", "This course did not load. Check your connection and reload.": "المادة دي ما فتحتش. اتأكد من النت وحدّث الصفحة.",
    "The course list did not load. Check your connection and reload.": "قايمة المواد ما فتحتش. اتأكد من النت وحدّث الصفحة.",
    "Ders then says what today holds. It is kept on this phone only.": "وساعتها «درس» يقولك تعمل إيه النهارده. الميعاد بيتحفظ على الموبايل ده بس.",
    "Back to English": "رجّعه إنجليزي",
    "Every lecture here has been opened. What you hold keeps coming back in Today’s set, and you can choose any lecture below.": "كل المحاضرات هنا اتفتحت. اللي إنت ماسكه هيفضل يرجعلك في مجموعة النهارده، وتقدر تختار أي محاضرة تحت.",
    "Brought back, spaced out": "بيرجعلك على فترات", "No terms found here yet": "لسه مفيش مصطلحات هنا",
    "Twenty questions from every lecture, in the exam’s own form, with no help while you answer. Each answer is saved as you give it. At the end you see every answer and why.": "عشرين سؤال من كل المحاضرات، بشكل الامتحان نفسه، ومن غير أي مساعدة وإنت بتجاوب. كل إجابة بتتحفظ أول ما تجاوبها. وفي الآخر تشوف كل إجابة وليه.",
    "Multiple choice and true or false, as on the paper · 20 questions · no clock": "اختيار من متعدد وصح ولا غلط، زي الورقة · 20 سؤال · من غير وقت",
    "Pictures, blanks and statements, typed answers · 20 questions · no clock": "صور وكمّل الناقص وجمل، والإجابة بتتكتب · 20 سؤال · من غير وقت",
    "Saved the unreadable record as it is. Keep it; it may be repaired.": "اتحفظ التسجيل اللي مش بيتقري زي ما هو. خلّيه عندك؛ ممكن يتصلّح.",
    "About Ders": "عن «درس»", "Your settings": "إعداداتك", "Show the choices at once": "ورّيني الاختيارات على طول",
    "Off: you see the question first and answer in your head, then the choices. That is how memory is built. The exam tab always shows them at once.": "وهي مقفولة: بتشوف السؤال الأول وتجاوب في دماغك، وبعدين الاختيارات. كده الحفظ بيثبت. صفحة الامتحان دايمًا بتوريها على طول.",
    "Each question said in Egyptian Arabic, with its English terms kept. You can also switch it in any set.": "كل سؤال متقال بالمصري، والمصطلحات الإنجليزي زي ما هي. وتقدر تشغّله أو تقفله في أي مجموعة.",
    "Set the unreadable record aside and start again": "شيل التسجيل اللي مش بيتقري على جنب وابدأ من جديد",
    "That file could not be read, so nothing was changed.": "الملف ده ما اتقراش، فمفيش حاجة اتغيّرت.",
    "Type at least three letters to search every course.": "اكتب تلات حروف على الأقل علشان تدوّر في كل المواد.",
    "Lectures and courses with this in the name.": "محاضرات ومواد الكلمة دي في اسمها.", "No lecture or course has this in its name.": "مفيش محاضرة ولا مادة الكلمة دي في اسمها.",
    "Course": "مادة", "Search inside every question and note": "دوّر جوّه كل سؤال وكل شرح", "Searching every course…": "بندوّر في كل المواد…", "No results.": "مفيش نتايج.", "notes": "الشرح",
    // placeholders and labels read aloud (set by uiFill as the search box is)
    "Type the answer": "اكتب الإجابة", "Type the term in English": "اكتب المصطلح بالإنجليزي", "Type your answer": "اكتب إجابتك", "Write what you remember": "اكتب اللي فاكره",
    "Exam date": "ميعاد الامتحان", "Missing word": "الكلمة الناقصة"
  };
  // Counting in Egyptian: one, two, three to ten (plural), eleven and up (singular).
  function cnt(n, one, two, few, many) { n = +n; return n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? n + " " + few : n + " " + many; }
  var MAR = {January: "يناير", February: "فبراير", March: "مارس", April: "أبريل", May: "مايو", June: "يونيو", July: "يوليو", August: "أغسطس", September: "سبتمبر", October: "أكتوبر", November: "نوفمبر", December: "ديسمبر"};
  function hoursAr(h) { return /\+/.test(h) ? "ساعات معتمدة: " + h : cnt(h, "ساعة معتمدة واحدة", "ساعتين معتمدتين", "ساعات معتمدة", "ساعة معتمدة"); }
  function lecsAr(n) { return cnt(n, "محاضرة واحدة", "محاضرتين", "محاضرات", "محاضرة"); }
  var STW = {"Not started": "لسه ما بدأتش", "Begun": "بدأت فيها", "Most of it met": "قابلت أغلبها", "All met": "قابلتها كلها", "Held": "ثابتة معاك", "Notes only": "شرح بس"};
  function nLetters(n) { return +n >= 3 && +n <= 10 ? "حروف" : "حرف"; }
  var UIR = [
    [/^(\d+) questions from the papers and notes you sent\. Ten at a time, new ones first\.$/, "$1 سؤال من الورق والنوتس اللي بعتّيها. عشرة عشرة، والجديد الأول."],
    [/^(\d+) questions in the paper’s own words\.$/, "$1 سؤال بنفس كلام ورقة الامتحان."], [/^(\d+) of (\d+) still new$/, "$1 من $2 لسه جداد"], [/^All (\d+) met; these are coming back$/, "قابلتي الـ $1 كلهم؛ دول راجعين"],
    [/^(\d+) of (\d+)$/, "$1 من $2"], [/^Right (\d+)\. Not yet (\d+)\.$/, "صح $1. لسه $2."], [/^Not yet\. The answer: ([\s\S]+)$/, "لسه. الإجابة: $1"], [/^Accepted\. Spelled: ([\s\S]+)$/, "مقبولة. بتتكتب: $1"], [/^Your answer: ([\s\S]+)$/, "إجابتك: $1"], [/^The answer:$/, "الإجابة:"],
    [/^Start (\d+) questions?$/, function (t, n) { return "ابدأ " + cnt(n, "سؤال واحد", "سؤالين", "أسئلة", "سؤال"); }], [/^Try (ten|them) now$/, "جرّبهم دلوقتي"], [/^Year (\d)$/, "سنة $1"],
    [/^You named (\d+) of (\d+) key points\.$/, "قلت $1 من $2 نقط أساسية."], [/^You first met this on (.+)\. Still yours\.$/, "أول مرة قابلتها كانت $1. ولسه معاك."], [/^(.+): complete\.$/, "$1: خلصت."], [/^Today’s set is complete\.$/, "مجموعة النهارده خلصت."],
    // fourth pass
    [/^(.+): opened\.$/, "$1: اتفتحت."], [/^You still hold (\d+) questions? from (.+)\.$/, "لسه فاكر $1 سؤال من $2."], [/^From Year (\d), something you have already studied\.$/, "من سنة $1، حاجة إنت ذاكرتها قبل كده."],
    [/^It starts with “(.+)” and has (\d+) letters?\.$/, function (t, a, n) { return "بتبدأ بـ “" + a + "” وفيها " + n + " " + nLetters(n) + "."; }],
    [/^True, and not the one asked here: ([\s\S]+)$/, "صح، بس مش دي اللي متسألة هنا: $1"],
    [/^(Not started|Begun|Most of it met|All met|Held|Notes only)\. The rest of this lecture is waiting\.$/, function (t, s) { return STW[s] + ". باقي المحاضرة مستنيك."; }],
    [/^(Lecture|Practical) (\d+) of (\d+) · (Not started|Begun|Most of it met|All met|Held|Notes only)$/, function (t, k, a, b, s) { return (k === "Lecture" ? "محاضرة " : "عملي ") + a + " من " + b + " · " + STW[s]; }],
    [/^(?:(?:\d+ new|\d+ coming back|then one case)(?:, |$|\. ))+(?:That is enough new for today\.)?$/, function (t) {
      return t.replace(/(\d+) new/, "$1 جداد").replace(/(\d+) coming back/, "$1 راجعين").replace("then one case", "وبعدين حالة واحدة").replace("That is enough new for today.", "كفاية جديد كده النهارده.").replace(/, /g, "، ");
    }],
    // fifth pass (C6): the lines built from parts
    [/^Your exam: (\d+) (\w+)$/, function (t, d, mo) { return "امتحانك يوم " + d + " " + (MAR[mo] || mo); }],
    [/^When is your (.+) exam\?$/, "امتحان $1 إمتى؟"],
    [/^(\d+(?: \+ \d+)?) credit hours?$/, function (t, h) { return hoursAr(h); }], [/^(\d+) cr$/, function (t, h) { return cnt(h, "ساعة", "ساعتين", "ساعات", "ساعة"); }],
    [/^(\d+) lectures$/, function (t, n) { return lecsAr(n); }], [/^(\d+) lectures and practical sections$/, "عدد المحاضرات والعملي: $1"],
    [/^Classes and credit hours from the college Courses Study Plan\. Whole programme: (\d+) credit hours\.$/, "المواد والساعات المعتمدة من الخطة الدراسية للكلية. البرنامج كله: $1 ساعة معتمدة."],
    [/^question (\d+) of (\d+)$/, "سؤال $1 من $2"],
    [/^Terms · (.+)$/, function (t, x) { return "مصطلحات · " + (UI[x] || x.replace(/^(\d+) lectures$/, function (a, n) { return lecsAr(n); })); }],
    [/^Why not “([\s\S]+)”:$/, "ليه مش “$1”:"],
    [/^Joined with what was here: (\d+) answered questions now\.$/, "اتجمع مع اللي كان هنا: دلوقتي عندك $1 سؤال جاوبته."],
    [/^(\d+)(\+?) results?$/, function (t, n, p) { return p ? n + " نتيجة وأكتر" : cnt(n, "نتيجة واحدة", "نتيجتين", "نتايج", "نتيجة"); }]
  ];
  // The places inside a question that hold the app's own words. Choices, stems, statements, reasons, facts, notes, answers
  // and the changed words of a true or false pair are drawn elsewhere (or in their own span inside these), so they never change.
  var LABELS = ".verdict,.think,.lead,.explain > b,.lbl,.why,.rr,.ra,summary,button:not(.opt),a.btn,.hint,.grew,.repm,.mt,.rh";
  var ORIG = typeof WeakMap === "function" ? new WeakMap() : null;
  function uiFill() {
    if (!ORIG) return;
    document.body.classList.toggle("eg", !!S.eg);
    document.querySelectorAll("[data-eg]").forEach(function (x) {
      if (x._en == null) x._en = x.textContent;
      var want = S.eg ? x.getAttribute("data-eg") : x._en;
      if (x.textContent !== want) { x.textContent = want; x.setAttribute("dir", S.eg ? "rtl" : "auto"); x.setAttribute("lang", S.eg ? "ar-EG" : "en"); }
    });
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (n) {
      var par = n.parentNode; if (!par || !par.closest || par.closest(".ara,.arl,.learn,script,style,.pop,[data-eg],[lang^='ar']:not([data-ui]),.xw,.kept")) return;
      if (!S.eg) { if (ORIG.has(n)) { n.nodeValue = ORIG.get(n); ORIG.delete(n); if (par.getAttribute("data-ui")) { par.removeAttribute("data-ui"); par.removeAttribute("lang"); par.removeAttribute("dir"); } } return; }
      if (ORIG.has(n)) return;
      var raw = n.nodeValue, txt = raw.trim(); if (!txt || /[\u0600-\u06ff]/.test(txt)) return;
      var ar = Object.prototype.hasOwnProperty.call(UI, txt) ? UI[txt] : null;
      if (ar == null) for (var i = 0; i < UIR.length; i++) if (UIR[i][0].test(txt)) { ar = txt.replace(UIR[i][0], UIR[i][1]); break; }
      if (ar == null) return;
      if (par.closest("[data-aid]")) {          // inside a question only the app's own labels change, never the exam's words:
        var tfb = (txt === "True" || txt === "False") && par.classList.contains("opt") && par.parentNode.classList.contains("twin");
        if (!tfb && !par.matches(LABELS)) return;   // a text is changed only when its own element is a label place (fifth pass, S5)
      }
      ORIG.set(n, raw); n.nodeValue = raw.replace(txt, ar);
      if (par.childNodes.length === 1 && !par.getAttribute("lang")) { par.setAttribute("data-ui", "1"); par.setAttribute("lang", "ar-EG"); par.setAttribute("dir", "auto"); }
    });
    var q = document.getElementById("q"); if (q) q.placeholder = S.eg ? UI["Search every course"] : "Search every course";
    document.querySelectorAll("#view [placeholder], #view [aria-label]").forEach(function (x) {
      ["placeholder", "aria-label"].forEach(function (at) {
        var k = "_" + at; if (!x.hasAttribute(at)) return; if (x[k] == null) x[k] = x.getAttribute(at);
        var want = S.eg && Object.prototype.hasOwnProperty.call(UI, x[k]) ? UI[x[k]] : x[k]; if (x.getAttribute(at) !== want) x.setAttribute(at, want);
      });
    });
  }
  var egBusy = false, egT = 0;
  function egAll() {
    if (egBusy) return; egBusy = true;
    try {
      if (!S.eg) document.querySelectorAll(".ara").forEach(function (x) { var p = x.previousSibling; x.remove(); if (p && DONE) DONE.delete(p); });
      else document.querySelectorAll("[data-aid]").forEach(egFill);
      uiFill();
    } finally { setTimeout(function () { egBusy = false; }, 0); }
  }
  if (window.MutationObserver) new MutationObserver(function () { clearTimeout(egT); egT = setTimeout(egAll, 25); }).observe(document.body, {childList: true, subtree: true});
  // A meaning that only spells the English word in Arabic letters would give a term away in the Terms round.
  var A2L = {"ب": "b", "ت": "t", "ث": "s", "ج": "g", "ح": "h", "خ": "k", "د": "d", "ذ": "z", "ر": "r", "ز": "z", "س": "s", "ش": "s", "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "ف": "f", "ق": "k", "ك": "k", "ل": "l", "م": "m", "ن": "n", "ه": "h", "پ": "p", "ڤ": "v"};
  function soundsLike(w, m) {
    var en = w.toLowerCase().replace(/ph/g, "f").replace(/[aeiouy]/g, "").replace(/c/g, "k").replace(/x/g, "ks").replace(/q/g, "k").replace(/v/g, "f").replace(/p/g, "b").replace(/(.)\1/g, "$1");
    return String(m).split(/[\s\/()،,]+/).some(function (word) {
      var ar = word.replace(/^ال/, "").split("").map(function (c) { return A2L[c] || ""; }).join("").replace(/p/g, "b").replace(/v/g, "f").replace(/(.)\1/g, "$1");
      return ar.length >= 3 && en.length >= 3 && (ar === en || (ar.length >= 4 && (en.indexOf(ar) === 0 || ar.indexOf(en) === 0)));
    });
  }

  // ------------------------------------------------------------------- routes
  window.addEventListener("hashchange", route);
  catalog().then(route).catch(function () { V.innerHTML = '<p class="empty">The course list did not load. Check your connection and reload.</p>'; });
  function route() {
    var h = (location.hash || "#home").slice(1).split("/");
    window.scrollTo(0, 0); pop.hidden = true; document.body.classList.remove("sitting"); shutLecture(true);
    var zz = document.querySelector(".zoom .zx"); if (zz) zz.click();      // a picture left open closes with the page
    function dec(x) { try { return x && decodeURIComponent(x); } catch (e) { return x; } }
    if (h[0] === "c" && h[1]) return showCourse(h[1], h[2] || "learn", dec(h[3]));
    if (h[0] === "s" && h[1]) return openSet(h[1], dec(h[2]));
    if (h[0] === "q" && h[1]) return friendSet(h[1], dec(h[2] || ""));
    if (h[0] === "go") return resume();
    if (h[0] === "fin" && h[1]) return finSet(h[1], h[2]);
    if (h[0] === "one" && h[1]) return showOne(h[1], dec(h[2] || ""));
    if (h[0] === "find") return showSearch(decodeURIComponent(h[1] || ""));
    if (h[0] === "today" || h[0] === "warmup") return showToday();
    if (h[0] === "about") return showAbout();
    if (h[0] === "me") return showMe();
    if (h[0] === "teeth") return showTeeth();
    if (h[0] === "tonight" && h[1]) return showTonight(h[1]);
    if (h[0] === "slip" && h[1]) return showSlip(h[1]);
    return showHome();
  }

  // --------------------------------------------------------------------- home
  // A newcomer meets a question before anything else (retention 1). Someone returning meets one next act (retention 5),
  // and after a week away opens on something still held, with no word about the gap (loops 5, retention 7).
  function showHome() {
    var Y = window.YEARS, y = Y.find(function (x) { return x.n === S.year; }) || Y.find(function (x) { return x.courses && x.courses.length; }) || Y[0];
    var used = Object.keys(S.r).length > 0, away = used && S.day && dayNo() - S.day >= 7, html = "";
    if (BADREAD) html += '<p class="note">Your saved progress could not be read just now, so nothing is being written over it. Reload the page; if this stays, open About and restore your saved file.</p>';
    else if (NOSAVE) html += '<p class="note">This browser is not keeping your progress. Open Ders in your normal browser window to keep it.</p>';
    if (S.moved) { html += '<p class="note">Ders has been rebuilt. Every year, course and lecture is where it was, and everything you did is still yours.</p>'; delete S.moved; save(); }
    var near = used ? examsAhead()[0] : null; if (near && near.left > NEAR) near = null;      // an exam in the next two weeks chooses the course of the one next act
    html += '<h1>' + (away ? "Still with you." : used ? "Carry on." : "Start with one question.") + '</h1><div id="hold"></div><div id="first"></div><div id="nextact"></div><div id="mine"></div>';
    html += '<h2>Your year</h2><div class="chips">' + Y.map(function (x) {
      return '<button class="chip" data-year="' + x.n + '" aria-pressed="' + (x.n === y.n) + '">Year ' + x.n + '</button>';
    }).join("") + '</div>';
    if (y.cr) html += '<p class="lead"><span>Year ' + y.n + '</span>: <b>' + (y.cr[0] + y.cr[1]) + ' credit hours</b> · ' + esc(y.sem[0]) + ': ' + y.cr[0] + ' · ' + esc(y.sem[1]) + ': ' + y.cr[1] + '</p>';
    html += '<div class="grid">' + y.courses.map(function (c) {
      var cr = c[3] ? (c[3][0] != null && c[3][1] != null ? c[3][0] + " + " + c[3][1] : (c[3][0] != null ? c[3][0] : c[3][1])) + " credit hours" : "";
      if (cr === "1 credit hours") cr = "1 credit hour";
      var on = live(c[0]), st = style(c[0]), cat = on && CAT.find(function (k) { return k.id === c[0]; });
      return (on ? '<a class="course" href="#c/' + c[0] + '/learn">' : '<div class="course off">') +
        '<span class="mark" style="background:' + (on ? st.c : "#7E888C") + '">' + esc(on ? st.k : c[1].slice(0, 2)) + '</span>' +
        '<span><b>' + esc(c[1]) + '</b><small>' + esc(c[2]) + (cr ? ' · <span>' + cr + '</span>' : '') + (on ? ' · <span>' + cat.lectures.length + ' lectures</span>' : (window.NO_BANK && window.NO_BANK[c[0]] ? "" : ' · <span>Being written</span>')) + '</small></span>' +
        (on ? '</a>' : '</div>');
    }).join("") + '</div>';
    if (y.n === 1 && window.ELECTIVES) html += '<h2>Elective courses in the plan</h2><div class="list">' + window.ELECTIVES.map(function (e) {
      return '<div class="row"><span><b>' + esc(e[0]) + '</b><br><small>' + esc(e[1]) + '</small></span><span class="pill">' + e[2] + ' cr</span></div>';
    }).join("") + '</div>';
    if (y.n === 2 && window.UNI_ELECTIVES) html += '<p class="lead"><span>University electives to choose from:</span> ' + esc(window.UNI_ELECTIVES.join(", ")) + '.</p>';
    html += '<p style="margin-top:18px"><small>Classes and credit hours from the college Courses Study Plan. Whole programme: ' + Y.reduce(function (t, x) { return t + (x.cr ? x.cr[0] + x.cr[1] : 0); }, 0) + ' credit hours. <a href="#about">About Ders, your settings and your saved progress</a></small></p>';
    V.innerHTML = html;
    V.querySelectorAll("[data-year]").forEach(function (b) { b.onclick = function () { S.year = +b.dataset.year; S.yearSet = 1; save(); showHome(); }; });
    meHome();
    if (!used) return firstQuestion(y);
    var na = document.getElementById("nextact"), cur = S.cur && S.cur.ids && S.cur.i < S.cur.ids.length ? S.cur : null;
    if (cur) na.innerHTML = '<div class="next"><span><b>Pick up where you stopped</b><small><span>' + esc(cur.name || "Your set") + '</span> · <span>question ' + (cur.i + 1) + ' of ' + cur.ids.length + '</span></small></span><a class="btn" href="#go">Continue</a></div>';
    var lc = near ? near.c : S.last && live(S.last.c) ? S.last.c : null;
    if (lc) na.style.minHeight = "190px";          // the place is held while the course loads, so nothing below it jumps
    if (lc) course(lc).then(function (C) {
      na.style.minHeight = ""; if (!document.body.contains(na)) return;
      var mineR = C.items.filter(function (it) { return heldRight(it) && it.t !== "case"; }).sort(function (a, b) { return lastAt(b) - lastAt(a); });
      if (away) {     // after a week away: what is still held, said once, and one of them to answer
        var nh = C.items.filter(function (it) { return held(it) >= 1; }).length, hm = mineR.filter(function (it) { return it.t === "mcq"; })[0], hb = document.getElementById("hold");
        if (nh && hb) hb.innerHTML = '<p class="lead">You still hold ' + nh + (nh === 1 ? " question" : " questions") + ' from ' + esc(C.name) + '.</p>';
        if (hm) inlineQ(C, hm, document.getElementById("first"), "");
      }
      var st = stats(C), L = nextLec(C, st), any = C.items.some(comes);
      if (near) {        // the unfinished set comes first, except in the last three days before the exam
        var eve = near.left > 0 && near.left <= CLOSE && C.items.some(function (it) { return S.r[it.id]; });
        na.insertAdjacentHTML(eve ? "afterbegin" : "beforeend", examCard(C, st, near.left, eve || !cur)); if (eve && cur) na.querySelector('a[href="#go"]').classList.add("ghost");
      }
      else if (!cur && L) na.insertAdjacentHTML("beforeend", '<div class="next"><span><b>' + esc(L.name) + '</b><small>' + esc(C.name) + ' · ' + (planLine(C, st) || '<span>' + stateWords(st[L.id]) + '</span>') + '</small></span><a class="btn" href="#s/' + C.id + '/' + encodeURIComponent(L.id) + '">Start</a></div>');
      if (S.setDay === dayNo()) na.insertAdjacentHTML("beforeend", '<p class="note">Today’s set is complete.</p>');
      else if (any) na.insertAdjacentHTML("beforeend", '<div class="next"><span><b>Today’s set</b><small>What you met before, brought back, with a few new ones.</small></span><a class="btn ghost" href="#today">Open</a></div>');
      if (mineR.length) na.insertAdjacentHTML("beforeend", '<div class="next"><span><b>Just one</b><small>One question you have met before.</small></span><a class="btn ghost" href="#one/' + C.id + '/' + encodeURIComponent(mineR[0].id) + '">Open</a></div>');
    }, function () { na.style.minHeight = ""; });
  }
  // pre: a try before anything is taught (Home for a newcomer, before a lecture, a course's first question): a miss is not recorded.
  function inlineQ(C, it, host, after, pre, lead) {
    host.innerHTML = (lead ? '<p class="think">' + esc(lead) + '</p>' : "") + '<p class="egrow"><button class="tbtn egb" type="button" lang="ar-EG" aria-pressed="' + !!S.eg + '">بالمصري</button></p><div class="q tw iq"></div>';
    var fq = host.querySelector(".q"), eb = host.querySelector(".egb");
    eb.onclick = function () { S.eg = S.eg ? 0 : 1; save(); eb.setAttribute("aria-pressed", !!S.eg); egLine(C, it, fq, !!fq._done); egAll(); };
    render(C, it, fq, false, function (ok, given) {
      fq._done = true; dict();
      var kept = ok !== null && !(pre && !ok), g = kept ? mark(it.id, ok, given === undefined, C.id, guessOf(it, given === undefined)) : "";
      if (kept) { S.last = S.last || {c: C.id, t: "learn"}; save(); }
      if (g) fq.insertAdjacentHTML("beforeend", '<p class="grew">' + g + '</p>');
      egLine(C, it, fq, true);
      if (host.id !== "first" || !/\/learn\//.test(location.hash)) seeUnder(fq);      // inside a lecture its notes are already below
      if (after) fq.insertAdjacentHTML("beforeend", '<div class="actions">' + after + '</div>');
    });
    egLine(C, it, fq, false);
  }
  function firstQuestion(y) {
    var host = document.getElementById("first"); if (!host) return;
    getJSON("data/first.json").then(function (F) {
      var py = y.n - 1, prev = S.yearSet && py >= 1 && F[py] && F[py].length, list = prev ? F[py] : (F[y.n] || []); if (!document.body.contains(host)) return;
      if (!list.length) { host.innerHTML = '<p class="note">The courses of this year are being written. Pick another year below to try a question.</p>'; return; }
      var e = list[Math.floor(Math.random() * list.length)], C = {id: e.c, name: e.cn, lectures: [{id: e.it.lec, name: e.ln}], items: [e.it]};
      inlineQ(C, e.it, host, '<a class="btn" href="#s/' + e.c + '/' + encodeURIComponent(e.it.lec) + '">Ten more from this lecture</a>', true, prev ? "From Year " + py + ", something you have already studied." : "");
    }, function () {});
  }
  // With an exam date the course says what today holds, recomputed each time, never "behind" (retention 5, 6).
  function planLine(C, st) {
    var d = S.exam[C.id]; if (!d) return "";
    var left = dateNo(d) - dayNo(); if (left < 0) { S.past[C.id] = d; delete S.exam[C.id]; if (S.sp) delete S.sp[C.id]; save(); return ""; }
    return '<span>' + (left === 0 ? "Today is the day." : "Exam on " + niceDate(d) + (left === 1 ? ", tomorrow" : "") + ".") + '</span> <span>' + planWords(C, st) + '</span>';
  }
  // The one count, in lectures. In the last three days, and wherever the count could not be done, no number is said.
  function planWords(C, st) {
    var left = dateNo(S.exam[C.id]) - dayNo(); if (left === 0) return "Go with what you know.";
    if (left <= CLOSE) return C.items.some(function (it) { return S.r[it.id]; }) ? "What you have already met is worth the most now." : "";
    var todo = C.lectures.filter(function (L) { return st[L.id].n && !st[L.id].done; }).length, per = todo / left, open = todo + (todo === 1 ? " lecture" : " lectures") + " to open"; if (!todo) return "Every lecture is open. Now review, then try a mock paper.";
    if (per > 2) return open + ". Start with the next one.";
    return open + ": " + (per <= 0.5 ? "one every " + Math.max(2, Math.floor(1 / per)) + " days" : per <= 1 ? "one a day" : "about " + Math.ceil(per) + " a day") + ", at your pace.";
  }

  // ------------------------------------------------------------- sets
  // A sitting is a named set with an end (loops 4). It opens on something already held, then the lecture's own
  // pieces in their fixed order, then one case as the high point (loops 7; fun 1). Returns are capped (retention 6).
  function setFor(C, L) {
    var mine = C.items.filter(function (it) { return it.lec === L.id; }), waiting = C.items.filter(comes);
    // What is waiting in the course decides how much is new: more than 60, 8 returns and 2 new; more than 30, 7 and 3; else 3 and the rest new.
    var nb = waiting.length > 60 ? 8 : waiting.length > 30 ? 7 : 3;
    var back = shuffle(waiting).sort(function (a, b) { return held(b) - held(a); }).slice(0, nb);
    var nn = waiting.length > 60 ? 2 : waiting.length > 30 ? 3 : 10 - back.length;
    var news = mine.filter(function (it) { return !S.r[it.id] && it.t !== "case" && back.indexOf(it) < 0; });
    var pk = S.peek && S.peek.c === C.id && S.peek.lec === L.id ? news.filter(function (it) { return it.id === S.peek.id; })[0] : null;
    if (pk) news = [pk].concat(news.filter(function (it) { return it !== pk; }));
    var fresh = news.slice(0, nn), less = waiting.length > 30 && news.length > fresh.length;
    if (fresh.length + back.length < 10) fresh = fresh.concat(shuffle(mine.filter(function (it) { return S.r[it.id] && it.t !== "case" && back.indexOf(it) < 0 && fresh.indexOf(it) < 0; })).slice(0, 10 - back.length - fresh.length));
    var met = mine.filter(function (it) { return S.r[it.id]; }).length, cs = met >= 5 ? mine.filter(function (it) { return it.t === "case" && !S.r[it.id]; })[0] : null;
    var cap = back.length + fresh.length, list = trimTo(openFirst(C.items, back.concat(fresh), mine), cap).concat(cs ? [cs] : []);
    var n = list.filter(function (it) { return !S.r[it.id] && it.t !== "case"; }).length, nback = list.filter(comes).length;
    var say = [n ? n + " new" : "", nback ? nback + " coming back" : "", cs ? "then one case" : ""].filter(Boolean).join(", ");
    return {items: list, name: L.name, say: say + (less && n ? ". That is enough new for today." : "")};
  }
  function openSet(cid, lec) {
    if (!live(cid)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Opening…</p>';
    course(cid).then(function (C) {
      spreadOnce(C);
      var L = C.lectures.find(function (l) { return l.id === lec; }) || nextLec(C) || C.lectures[0], set = setFor(C, L);
      S.last = {c: cid, t: "practise"}; S.seen[cid] = 1; save(); dict();
      if (!set.items.length) { location.hash = "#c/" + cid + "/learn/" + encodeURIComponent(L.id); return; }
      sit(C, set.items, {name: set.name, say: set.say, lec: L.id, back: function () { location.hash = "#c/" + cid + "/learn"; }});
    }).catch(function () { V.innerHTML = '<p class="empty">This course did not load. Check your connection and reload.</p><p><a class="pill" href="#home">Home</a></p>'; });
  }
  // Five questions for a friend: nothing is saved to the record, nobody is ranked (retention 10; fun 8).
  // A friend's link is a set like any other on the phone that opens it: the answers are kept (fourth pass); handing over on one phone stays a guest.
  function friendSet(cid, ids) {
    if (!live(cid)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Opening…</p>';
    course(cid).then(function (C) {
      var want = ids.split(","), items = C.items.filter(function (it) { return want.indexOf(it.id) >= 0; });
      if (!items.length) { location.hash = "#c/" + cid + "/learn"; return; }
      S.seen[cid] = 1; save(); dict();
      sit(C, items, {name: "Five questions from a friend", say: C.name, link: 1, back: function () { location.hash = "#c/" + cid + "/learn"; }});
    }, function () { V.innerHTML = '<p class="empty">This course did not load. Check your connection and reload.</p><p><a class="pill" href="#home">Home</a></p>'; });
  }
  // Just one: a sitting of one held piece. Its answer is marked like any other, but it never takes the place of an unfinished set.
  function showOne(cid, id) {
    if (!live(cid)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Opening…</p>';
    course(cid).then(function (C) {
      var it = C.items.filter(function (x) { return x.id === id; })[0];
      if (!it) { location.hash = "#home"; return; }
      S.last = {c: cid, t: "practise"}; save(); dict();
      sit(C, [it], {name: "Just one", say: C.name, nosave: 1, back: function () { location.hash = "#home"; }});     // never over an unfinished set
    }, function () { location.hash = "#home"; });
  }
  function isFinG(it) { return /^Final /.test(it.src || ""); }
  function isPaperG(it) { return /^Final sheet: 2021 exam paper/.test(it.src || ""); }
  // The final set: ten of the final's own questions, the ones not yet met first.
  function finSet(cid, which) {
    if (!live(cid)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Opening…</p>';
    course(cid).then(function (C) {
      S.last = {c: cid, t: "practise"}; S.seen[cid] = 1; save(); dict();
      var pool = C.items.filter(which === "paper" ? isPaperG : isFinG), left = pool.filter(function (it) { return !S.r[it.id]; }).length;
      if (!pool.length) { location.hash = "#c/" + cid + "/practise"; return; }
      sit(C, bag(pool, 10), {name: which === "paper" ? "The real final, January 2022" : "Final papers and notes", say: left ? left + " of " + pool.length + " still new" : "All " + pool.length + " met; these are coming back", back: function () { location.hash = "#c/" + cid + "/practise"; }});
    }).catch(function () { V.innerHTML = '<p class="empty">This course did not load. Check your connection and reload.</p><p><a class="pill" href="#home">Home</a></p>'; });
  }
  function resume() {
    var c = S.cur; if (!c || !c.ids) { location.hash = "#home"; return; }
    var cs = c.cs || [c.c];
    Promise.all(cs.filter(function (x, k) { return cs.indexOf(x) === k; }).map(function (id) { return course(id); })).then(function (list) {
      var by = {}; list.forEach(function (C) { C.items.forEach(function (it) { by[it.id] = [it, C]; }); });
      var mixed = list.length > 1 || !!c.today;
      var items = c.ids.map(function (id) { var p = by[id]; if (!p) return null; if (!mixed) return p[0]; var o = {}; for (var k in p[0]) o[k] = p[0][k]; o._c = p[1]; o.lec = p[1].id + "/" + p[0].lec; return o; }).filter(Boolean);
      if (!items.length) { S.cur = null; save(); location.hash = "#home"; return; }     // nothing of it can be found: the card goes
      if (items.length === c.ids.length) (c.rp || []).forEach(function (k) { if (items[k]) items[k] = twin(items[k]); });
      var C = mixed ? multi(list) : list[0];
      sit(C, items, {name: c.name, say: c.say, lec: c.lec, exam: c.exam, today: c.today, link: c.link, sk: c.sk, bf: c.bf, i: Math.min(c.i, items.length), log: (c.log || []).map(function (x) { var p = by[x[0]]; if (!p) return null; var q = items.find(function (it) { return it.id === x[0] && !it._again === !x[4]; }) || items.find(function (it) { return it.id === x[0]; }) || p[0]; if (x[3]) { q._shown = x[3][0]; q._ask = x[3][1]; q._ans = x[3][2]; } return [q, x[1], x[2]]; }).filter(Boolean),
        back: function () { location.hash = mixed ? "#home" : "#c/" + list[0].id + (c.exam ? "/exam" : "/learn"); }});
    }, function () { location.hash = "#home"; });
  }
  function twin(it) { var o = {}; for (var k in it) o[k] = it[k]; o._again = 1; return o; }   // a missed piece asked once more in the same sitting
  function multi(list) {
    var lects = [], mix = [];
    list.forEach(function (C) {
      C.lectures.forEach(function (L) { lects.push({id: C.id + "/" + L.id, name: C.name + " · " + L.name}); });
      C.items.forEach(function (it) { var c = {}; for (var k in it) c[k] = it[k]; c.lec = C.id + "/" + it.lec; c._c = C; mix.push(c); });
    });
    return {id: "today", name: "Today’s set", lectures: lects, items: mix, ar: {}, _multi: 1};
  }
  // Today's set: what is due comes back across courses, most firmly held first, with a few new ones and an end.
  function showToday() {
    V.innerHTML = '<p class="empty">Gathering today’s set…</p>';
    var yc = S.seenAll ? ((window.YEARS.find(function (x) { return x.n === S.year; }) || {courses: []}).courses || []).map(function (c) { return c[0]; }) : [];
    var want = CAT.filter(function (c) { return S.seen[c.id] || (S.seenAll && (yc.indexOf(c.id) >= 0 || (S.last && S.last.c === c.id))); }).map(function (c) { return c.id; });
    if (!want.length && S.last && live(S.last.c)) want = [S.last.c];
    if (!want.length) { var yy = (window.YEARS.find(function (x) { return x.n === S.year; }) || {courses: []}).courses.filter(function (c) { return live(c[0]); })[0]; want = [yy ? yy[0] : CAT[0].id]; }
    Promise.all(want.map(function (id) { return course(id).then(function (c) { return c; }, function () { return null; }); })).then(function (list) {
      list = list.filter(Boolean); list.forEach(spreadOnce);
      if (S.seenAll) { list.forEach(function (C) { if (C.items.some(function (it) { return S.r[it.id]; })) S.seen[C.id] = 1; }); delete S.seenAll; save(); list = list.filter(function (C) { return S.seen[C.id] || want.length === 1; }); }
      var W = multi(list), mix = W.items;
      var back = shuffle(mix.filter(comes)).sort(function (a, b) { return held(b) - held(a); }).slice(0, 12);
      var seenL = {}; mix.forEach(function (it) { if (S.r[it.id]) seenL[it.lec] = 1; });
      var fresh = shuffle(mix.filter(function (it) { return !S.r[it.id] && seenL[it.lec] && it.t !== "case"; })).slice(0, back.length >= 8 ? 2 : back.length ? 5 : 10);   // many returns, fewer new ones
      var pick = back.concat(fresh);
      if (!pick.length) pick = shuffle(mix.filter(function (it) { return !S.r[it.id] && it.t !== "case"; })).slice(0, 10);
      pick = trimTo(openFirst(mix, pick, pick), pick.length);
      sit(W, pick, {name: "Today’s set", say: back.length ? "First what you hold, then a few new ones" : "A few new ones from the lectures you opened", today: 1, back: function () { location.hash = "#home"; }});
    });
  }

  // ------------------------------------------------------------------- course
  // The four places stay where they were (ui 3; retention 7). Inside each, the next act is one (retention 5).
  var TABS = [["learn", "Learn"], ["practise", "Practise"], ["exam", "Exam"], ["mistakes", "My mistakes"]];
  function showCourse(id, tab, arg) {
    if (!live(id)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">' + esc((CAT.find(function (c) { return c.id === id; }) || {}).name || "") + '</p>';
    course(id).then(function (C) {
      S.last = {c: id, t: tab}; S.seen[id] = 1; save(); spreadOnce(C); dict();
      var st = style(id); document.documentElement.style.setProperty("--acc", st.c);
      V.innerHTML = '<a href="#home" class="pill">All courses</a><div class="banner" style="margin-top:10px"><h1>' + esc(C.name) +
        '</h1><p>' + C.lectures.length + ' lectures and practical sections</p></div><nav class="tabs">' +
        TABS.map(function (t) { return '<a class="tab" href="#c/' + id + '/' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</a>'; }).join("") +
        '</nav><div id="fincard"></div><section id="pane"></section>';
      // The final's own questions are one touch from the course page, never behind a filter (her note, 31 Dec).
      var finN = C.items.filter(isFinG).length, papN = C.items.filter(isPaperG).length, fc = document.getElementById("fincard");
      if (fc && finN && tab !== "exam" && !arg) fc.innerHTML = '<div class="next" style="border-color:var(--act)"><span><b>Your final: papers and notes</b><small>' + finN + ' questions from the papers and notes you sent. Ten at a time, new ones first.</small></span><a class="btn" href="#fin/' + id + '">Start</a></div>' +
        (papN ? '<div class="next"><span><b>The real final, January 2022</b><small>' + papN + ' questions in the paper’s own words.</small></span><a class="btn ghost" href="#fin/' + id + '/paper">Start</a></div>' : "");
      var P = document.getElementById("pane");
      ({learn: learnTab, practise: practiseTab, exam: examTab, mistakes: mistakesTab}[tab] || learnTab)(C, P, arg);
    }).catch(function () { V.innerHTML = '<p class="empty">This course did not load. Check your connection and reload.</p><p><a class="pill" href="#home">All courses</a></p>'; });
  }
  // A date typed when pieces are already set: what would come back on or after the exam day, or has graduated, comes back
  // in its last week (on the eve itself: today), and a graduated piece steps down one box so it returns again after the exam (fifth pass, S2).
  function clampTo(C, v) {
    var ex = dateNo(v), t = dayNo(); if (!(ex > t)) return;
    C.items.forEach(function (it) { var s = S.sch[it.id]; if (s && !spent(it.id, s, ex) && (s[1] >= ex || (!s[1] && s[0] >= GAPS.length))) { var r = S.r[it.id]; s[1] = ex === t + 1 && r && r[2] === 1 && S.la && S.la[it.id] && secDay(S.la[it.id]) === t ? Math.max(s[1], ex + 1) : spreadDay(it.id, ex); s[0] = Math.min(s[0], GAPS.length - 1); oneLeft(it.id, ex); } });
    S.sp = S.sp || {}; S.sp[C.id] = v;
  }
  function examAsk(C, host, after) {
    var d = S.exam[C.id];
    host.innerHTML = '<div class="note"><b>' + (d ? "Your exam: " + niceDate(d) : "When is your " + esc(C.name) + " exam?") + '</b><div class="field"><input type="date" id="exd" value="' + esc(d || "") + '" aria-label="Exam date"><button class="tbtn" id="exs">Save</button>' + (d ? '<button class="tbtn" id="exc">Clear</button>' : "") + '</div><small>Ders then says what today holds. It is kept on this phone only.</small></div>';
    host.querySelector("#exs").onclick = function () { var v = host.querySelector("#exd").value; if (!v) return; S.exam[C.id] = v; S.asked[C.id] = 1; clampTo(C, v); save(); if (after) after(); else route(); };
    if (d) host.querySelector("#exc").onclick = function () { delete S.exam[C.id]; if (S.sp) delete S.sp[C.id]; save(); if (after) after(); else route(); };
  }
  function learnTab(C, P, lec) {
    var st = stats(C);
    if (lec) return lecture(C, P, lec, st);
    var N = nextLec(C, st), plan = planLine(C, st), k = 0, groups = [["theory", "Lectures"], ["practical", "Practical"]];
    var newc = !C.items.some(function (it) { return S.r[it.id]; }), op1 = newc && N ? C.items.filter(function (it) { return it.lec === N.id && it.t === "mcq" && it.ex; })[0] : null;
    var hard = S.past[C.id] ? C.items.filter(function (it) { return S.r[it.id] && S.r[it.id][1] >= 2; }) : [];
    var dl = plan ? dateNo(S.exam[C.id]) - dayNo() : 99, any = !newc, last = dl > 0 && dl <= CLOSE && any;       // the last three days: what is met comes first, a new lecture second
    P.innerHTML = (op1 && dl > CLOSE ? '<h2>Start with one question.</h2><div id="cfirst"></div>' : "") +
      (hard.length ? '<div class="next"><span><b>What you found hard</b><small>The ones you missed more than once, a few at a time.</small></span><button class="btn ghost" id="hard">Open</button></div>' : "") +
      (plan ? '<p class="note plan">' + plan + ' <a href="#" id="chg">Change the date</a></p>' : "") + '<div id="exa"></div>' + standOf(C) +
      (last ? '<div class="next"><span><b>One last round</b><small>What you missed most, then what you are most likely to forget.</small></span><a class="btn" href="#tonight/' + C.id + '">Revise</a></div>' : "") +
      (N ? '<div class="next"><span><b>' + esc(N.name) + '</b><small>' + stateWords(st[N.id]) + '</small></span><a class="btn' + (dl <= CLOSE ? " ghost" : "") + '" href="#s/' + C.id + '/' + encodeURIComponent(N.id) + '">' + (st[N.id].met ? "Continue" : "Start") + '</a></div>' : "") +
      (C.id === "hdent" ? '<div class="next"><span><b>Tooth numbers</b><small>Ten quick questions.</small></span><a class="btn ghost" href="#teeth">Open</a></div>' : "") +
      groups.map(function (g) {
        var ls = C.lectures.filter(function (l) { return l.kind === g[0]; });
        return ls.length ? '<h2>' + g[1] + '</h2><div class="list">' + ls.map(function (L, j) {
          return '<a class="row' + (N && N.id === L.id ? " here" : "") + '" href="#c/' + C.id + '/learn/' + encodeURIComponent(L.id) + '"><span><b>' + esc(L.name) + '</b><br><small>' + g[1].replace(/s$/, "") + ' ' + (j + 1) + ' of ' + ls.length + ' · ' + stateWords(st[L.id]) + '</small></span><span class="pill">' + (L.learn ? "Read" : "Practise") + '</span></a>';
        }).join("") + '</div>' : "";
      }).join("") + (plan ? "" : '<p style="margin-top:18px"><a href="#" id="chg">Set your exam date</a></p>');
    var chg = P.querySelector("#chg"); if (chg) chg.onclick = function (e) { e.preventDefault(); examAsk(C, P.querySelector("#exa")); };
    if (op1 && dl > CLOSE) inlineQ(C, op1, P.querySelector("#cfirst"), "", true);
    var hd = P.querySelector("#hard"); if (hd) hd.onclick = function () { sit(C, shuffle(hard).slice(0, 10), {name: "What you found hard", say: C.name, back: function () { goTo("#c/" + C.id + "/learn"); }}); };
  }
  function goTo(h) { if (location.hash === h) route(); else location.hash = h; }
  // A lecture opens on one of its own questions, then the notes, then one action (retention 1; fun 7; design 8).
  function lecture(C, P, lec, st) {
    var L = C.lectures.find(function (l) { return l.id === lec; });
    if (!L) { location.hash = "#c/" + C.id + "/learn"; return; }
    var same = C.lectures.filter(function (l) { return l.kind === L.kind; }), full = !!L.learn_ar, short = !full && C.ar && C.ar[L.id];
    var en = L.learn || '<p class="empty" data-eg="الشرح المفصّل للمحاضرة دي لسه بيتكتب. اتمرّن عليها دلوقتي: كل إجابة معاها السبب.">The explained notes for this lecture are being written. Practise it now: every answer comes with its reason.</p>';
    var opener = C.items.filter(function (it) { return it.lec === L.id && it.t === "mcq" && it.ex && !S.r[it.id]; })[0];
    P.innerHTML = '<a class="pill" href="#c/' + C.id + '/learn">All lectures</a><p class="setname" style="margin-top:12px">' + (L.kind === "practical" ? "Practical " : "Lecture ") + (same.indexOf(L) + 1) + ' of ' + same.length + ' · ' + stateWords(st[L.id]) + '</p><h1 style="margin-top:0">' + esc(L.name) + '</h1>' +
      (opener ? '<h2>Before you read: can you answer this?</h2><div id="first"></div>' : "") + '<div id="lwords"></div>' +
      '<h2>The notes</h2>' + (full ? '<p><button class="tbtn" id="lar" lang="ar-EG" dir="rtl" aria-pressed="false">اقرا الدرس بالمصري</button></p>' : short ? '<details class="own"><summary lang="ar-EG" dir="rtl">الدرس ده بالمصري في سطرين</summary><div class="arl" dir="rtl" lang="ar-EG">' + C.ar[L.id] + '</div></details>' : "") +
      '<p class="hint">Touch any English word for its meaning and to hear it.</p><div class="learn tw" id="lrn">' + en + '</div>' +
      (st[L.id].n ? '<div class="dock"><a class="btn wide" href="#s/' + C.id + '/' + encodeURIComponent(L.id) + '">Practise this lecture</a></div>' : "");
    if (opener) inlineQ(C, opener, document.getElementById("first"), "", true);
    var lw = P.querySelector("#lwords");
    dict().then(function () {       // up to twelve terms of this lecture, each with its meaning and Ava's voice
      if (!lw || !document.body.contains(lw)) return;
      var ws = termWords(C, [L.id]).ws.slice(0, 12); if (!ws.length) return;
      lw.innerHTML = '<details class="own lw"><summary>Words of this lecture</summary><ul class="gloss words">' + ws.map(function (w) {
        return '<li><button class="say" type="button" data-w="' + esc(w) + '">Listen</button><bdi dir="ltr" lang="en">' + esc(w) + '</bdi><span dir="rtl" lang="ar-EG">' + esc(DICT[w]) + '</span></li>'; }).join("") + '</ul></details>';
    });
    var lb = P.querySelector("#lar"), box = P.querySelector("#lrn");
    if (lb) {
      lb.onclick = function () {
        var ar = lb.getAttribute("aria-pressed") !== "true"; lb.setAttribute("aria-pressed", ar ? "true" : "false");
        lb.textContent = ar ? "Back to English" : "اقرا الدرس بالمصري";
        if (ar) { lb.removeAttribute("lang"); lb.removeAttribute("dir"); } else { lb.setAttribute("lang", "ar-EG"); lb.setAttribute("dir", "rtl"); }
        box.innerHTML = ar ? L.learn_ar : en;
        if (ar) { box.setAttribute("dir", "rtl"); box.setAttribute("lang", "ar-EG"); box.classList.add("ar"); } else { box.removeAttribute("dir"); box.removeAttribute("lang"); box.classList.remove("ar"); }
        S.arLearn = ar; save();
      };
      if (S.arLearn) lb.onclick();
    }
  }

  // ----------------------------------------------------------------- practise
  var TYPES = [["all", "Everything"], ["mcq", "Multiple choice"], ["tf", "True or false"], ["tf1", "True or false (exam style)"], ["blank", "Fill the blank"], ["pic", "Pictures"], ["recall", "Write it out"], ["card", "Cards"], ["case", "Cases"], ["term", "Terms: type the English"]];
  function bag(p, n) {     // every piece gets its turn before any repeats (loops 6)
    var a = shuffle(p.filter(comes)).slice(0, 4);
    var b = shuffle(p.filter(function (x) { return !S.r[x.id] && a.indexOf(x) < 0; })), c = shuffle(p.filter(function (x) { return S.r[x.id] && a.indexOf(x) < 0; }));
    return a.concat(b, c).slice(0, n);
  }
  function practiseTab(C, P, lec) {
    if (lec) return openSet(C.id, lec);
    var st = stats(C), N = nextLec(C, st), pickL = [], pickT = "all", pickF = "", nFin = C.items.filter(isFin).length;
    function isFin(it) { return /^Final /.test(it.src || ""); }
    function pool() { return C.items.filter(function (it) { return (!pickL.length || pickL.indexOf(it.lec) >= 0) && (pickT === "all" || it.t === pickT) && (!pickF || isFin(it)); }); }
    function draw(open) {
      var have = {}; C.items.forEach(function (it) { have[it.t] = 1; }); have.term = 1;
      var n = pickT === "term" ? 10 : pool().length, set = N ? setFor(C, N) : null;
      P.innerHTML = (set ? '<div class="next"><span><b>' + esc(set.name) + '</b><small><span>' + esc(set.say) + '</span>' + (minutesOf(C, set.items) ? ' · <span>' + minutesOf(C, set.items) + '</span>' : "") + '</small></span><a class="btn" href="#s/' + C.id + '/' + encodeURIComponent(N.id) + '">Start</a></div>' : '<p class="note">Every lecture here has been opened. What you hold keeps coming back in Today’s set, and you can choose any lecture below.</p><div class="next"><span><b>Today’s set</b><small>Brought back, spaced out</small></span><a class="btn" href="#today">Open</a></div>') +
        '<details class="own"' + (open ? " open" : "") + '><summary>Choose a set yourself</summary><h2>Lectures</h2><div class="chips"><button class="chip" data-l="" aria-pressed="' + !pickL.length + '">All</button>' +
        C.lectures.map(function (L) { return '<button class="chip" data-l="' + esc(L.id) + '" aria-pressed="' + (pickL.indexOf(L.id) >= 0) + '">' + esc(L.name) + '</button>'; }).join("") +
        '</div>' + (nFin ? '<h2>From</h2><div class="chips"><button class="chip" data-f="" aria-pressed="' + !pickF + '">Everything</button><button class="chip" data-f="1" aria-pressed="' + !!pickF + '">Final papers and notes (' + nFin + ')</button></div>' : "") + '<h2>Question type</h2><div class="chips">' + TYPES.filter(function (t) { return t[0] === "all" || have[t[0]]; }).map(function (t) {
          return '<button class="chip" data-t="' + t[0] + '" aria-pressed="' + (pickT === t[0]) + '">' + t[1] + '</button>';
        }).join("") + '</div><div class="actions"><button class="btn ghost wide" id="go"' + (n ? "" : " disabled") + '>Start ' + Math.min(10, n) + (Math.min(10, n) === 1 ? ' question' : ' questions') + '</button></div>' + (n && pickT !== "term" && minutesOf(C, pool().slice(0, 10)) ? '<p class="hint">' + minutesOf(C, pool().slice(0, 10)) + '</p>' : "") + '</details>';
      P.querySelectorAll("[data-l]").forEach(function (b) { b.onclick = function () { var l = b.dataset.l; if (!l) pickL = []; else { var i = pickL.indexOf(l); if (i >= 0) pickL.splice(i, 1); else pickL.push(l); } draw(true); }; });
      P.querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { pickT = b.dataset.t; draw(true); }; });
      P.querySelectorAll("[data-f]").forEach(function (b) { b.onclick = function () { pickF = b.dataset.f; draw(true); }; });
      P.querySelector("#go").onclick = function () {
        var back = function () { location.hash = "#c/" + C.id + "/practise"; route(); }, nm = (pickL.length === 1 ? lecName(C, pickL[0]) : pickL.length ? pickL.length + " lectures" : "All lectures");
        if (pickT === "term") return dict().then(function () { var T = terms(C, pickL); if (!T.length) { P.querySelector("#go").textContent = "No terms found here yet"; return; } sit(C, T, {name: "Terms · " + nm, say: "Type the English term", back: back, nosave: 1}); });
        sit(C, bag(pool(), 10), {name: nm, say: pickF ? "Final papers and notes" : "Your own set", back: back});
      };
    }
    draw(false);
  }
  // Terms: the Egyptian meaning is shown, the English term is typed. Recall is the tested part (Gates 1917); the direction is ours.
  function terms(C, lecs) {
    var T = termWords(C, lecs);
    return bag(T.ws.map(function (w) { return {t: "term", id: "term:" + C.id + ":" + w, w: w, m: DICT[w], lec: T.lecOf[w]}; }), 10);
  }
  function termWords(C, lecs) {
    var count = {}, lecOf = {};
    C.items.forEach(function (it) {
      if (lecs.length && lecs.indexOf(it.lec) < 0) return;
      var src = [];
      if (it.t === "mcq") src.push(it.a); if (it.t === "card") src.push(it.f);
      if (it.t === "blank") { var m, re = /\{\{([^}|]+)/g; while ((m = re.exec(it.text))) src.push(m[1]); }
      src.join(" ").replace(/[A-Za-z][a-z]{4,}/g, function (w) { w = w.toLowerCase(); if (!PLAIN.test(w) && DICT[w] && DICT[w] !== "-" && !/[A-Za-z]/.test(DICT[w])) { count[w] = (count[w] || 0) + 1; lecOf[w] = it.lec; } return w; });
    });
    var seenM = {}, ws = Object.keys(count).filter(function (w) { return w.length >= 6 && !soundsLike(w, DICT[w]); }).sort(function (a, b) { return count[b] - count[a]; }).filter(function (w) { var m = DICT[w]; if (seenM[m]) return false; seenM[m] = 1; return true; }).slice(0, 40);
    return {ws: ws, lecOf: lecOf};
  }

  // --------------------------------------------------------- the Egyptian line
  // Each question has its own line, written for it, that says what is asked and never the answer (design 4; loops 2).
  // It is a switch the student wears: off costs nothing, on stays on (loops 9). After the answer it adds the words and the note.
  var KIND = {
    mcq: "اختار إجابة واحدة صح. اقرا السؤال كويس، وخد بالك من كلمات زي except و not و most.",
    tf: "الجملة دي صح ولا غلط؟ كلمة واحدة متغيّرة ممكن تخلّيها غلط.",
    tf1: "الجملة دي صح ولا غلط؟ كلمة واحدة متغيّرة ممكن تخلّيها غلط.",
    blank: "اكتب الكلمة الناقصة بالإنجليزي، زي ما هتكتبها في الامتحان.",
    pic: "بُصّ على الصورة كويس، واكتب الإجابة بالإنجليزي.",
    card: "جاوب من دماغك الأول، وبعدين اقلب وشوف الإجابة.",
    recall: "اكتب اللي فاكره من دماغك الأول، وبعدين قارن بالإجابة.",
    "case": "دي حالة. كل خطوة بتبني على اللي قبلها، فجاوب خطوة خطوة.",
    term: "ده معنى الكلمة. اكتب الـ term بالإنجليزي."
  };
  function stemOf(it) {
    return it.t === "mcq" ? it.q : it.t === "tf" ? (it._shown || it.T) : it.t === "tf1" ? it.s : it.t === "blank" ? (it._ask || it.text.replace(/\{\{[^}]+\}\}/, "_____").replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1")) : it.t === "pic" ? (it._ask || it.ask) : it.t === "case" ? it.title + " " + it.story : it.t === "term" ? "" : (it.q || it.f || "");
  }
  function egText(C, it) { var D = it._c || C; if (!D || !D.ar) return ""; var l = String(it.lec).split("/").pop(); return D.ar[it.top] || D.ar[l] || ""; }
  function egLine(C, it, host, done) {
    if (!host) return;
    var a = host.querySelector(".arl"), w = host.querySelector(".arw");
    if (!S.eg || it.t === "term") { if (a) a.remove(); if (w) w.remove(); return; }
    if (!a) { a = document.createElement("div"); a.className = "arl"; a.setAttribute("dir", "rtl"); a.setAttribute("lang", "ar-EG"); var at = host.querySelector("h3"); if (at) at.insertAdjacentElement("afterend", a); else host.appendChild(a); }
    var D = it._c || C;
    Promise.all([arq(D.id), dict()]).then(function (x) {
      if (!document.body.contains(a)) return;
      var a0 = a;
      var own = (it.t === "pic" && it._ask && it._ask !== it.ask) || it.t === "tf" ? "" : x[0][it.id];
      if (it.t === "tf" || (it.t === "pic" && !own)) { a.remove(); a = null; }
      if (a)   // a picture has several questions; the line was written for the first
      a.innerHTML = '<p>' + arSafe(own || KIND[it.t] || "") + '</p>';
      if (own && a) lineClip(D.id, it.lec, it.id).then(function (b) {
        if (!b || !document.body.contains(a) || a.querySelector(".hear")) return;
        var hb = document.createElement("button"); hb.type = "button"; hb.className = "say hear"; hb.textContent = "اسمع"; hb.style.marginTop = "8px"; a.appendChild(hb);
        hb.onclick = function (e) { e.stopPropagation(); try { if (player) player.pause(); player = new Audio("data:audio/mpeg;base64," + b); player.play().catch(function () {}); } catch (er) {} };
      });
      if (!done) return;
      // After the answer: the words of the question and the answer, each with its meaning and Ava's voice, then the lecture note.
      var g = glossList(stemOf(it) + " " + rightOf(it), 6), lec = egText(C, it);
      if (!g.length && !lec) return;
      if (!w) { w = document.createElement("div"); w.className = "arl arw"; w.setAttribute("dir", "rtl"); w.setAttribute("lang", "ar-EG"); var dk = host.querySelector(".dock"); if (dk) host.insertBefore(w, dk); else host.appendChild(w); }
      w.innerHTML = (g.length ? '<p class="egh" style="margin-top:0">كلمات السؤال والإجابة</p><ul class="gloss">' + g.map(function (v) { return '<li><button class="say" type="button" data-w="' + esc(v[0].toLowerCase()) + '">Listen</button><bdi dir="ltr" lang="en">' + esc(v[0]) + '</bdi><span>' + esc(v[1]) + '</span></li>'; }).join("") + '</ul>' : "") +
        (lec ? '<details class="own"><summary>عن المحاضرة</summary>' + lec + '</details>' : "");
    });
  }

  // ---------------------------------------------------------------- a sitting
  // Status, content, control (ui 1c). Every answer is saved as it is given and a closed sitting is picked up where it
  // stopped (roblox 1; loops 4). No clock, no count of misses, nothing sounds or moves that the student did not cause.
  function sit(C, items, o) {
    o = o || {}; var i = o.i || 0, log = o.log || [], miss = 0, whys = 0, easy = null, sk = (o.sk || []).slice(), again = {}, backs = 0;
    items.forEach(function (x) { if (x._again) { again[x.id] = 1; backs++; } });
    var practice = !o.exam && !o.guest && !o.link;      // her own practice: not a paper, not a friend's five
    var own = !o.exam && !o.guest;                       // practice on her own record: returns inside the sitting, the calm piece, reports
    var before = o.bf !== undefined ? o.bf : (function () { var x = !C._multi && own && o.lec ? stats(C)[o.lec] : null; return x ? {done: x.done, all: x.n > 0 && x.met >= x.n} : null; })();
    function keep() {
      if (o.guest || o.nosave) return;
      S.cur = {c: C.id, cs: items.map(function (it) { return (it._c || C).id; }), ids: items.map(function (it) { return it.id; }), i: i,
        log: log.map(function (x) { return [x[0].id, x[1], x[2], [x[0]._shown, x[0]._ask, x[0]._ans], x[0]._again ? 1 : 0]; }), exam: !!o.exam, today: !!o.today, name: o.name || "", say: o.say || "", lec: o.lec || "",
        rp: items.map(function (it, k) { return it._again ? k : -1; }).filter(function (k) { return k >= 0; }), sk: sk, bf: before, link: o.link ? 1 : 0}; save();
    }
    var clock = null;                 // the card on screen, once answered: [course, when it appeared]
    function stopClock() { if (clock) { var c = clock; clock = null; timed(c[0], c[1]); } }
    function out() { stopClock(); document.body.classList.remove("sitting"); (o.back || function () { location.hash = "#home"; })(); }
    function next() {
      if (!items.length) { V.innerHTML = '<p class="empty">Nothing to ask here yet.</p><p><a class="pill" href="#home">Home</a></p>'; return; }
      if (i >= items.length) return done();
      var it = items[i]; keep(); document.body.classList.add("sitting"); pop.hidden = true;
      it._typed = i >= 2 && !o.exam && !o.guest && it.t === "mcq" && held(it) >= 2 && /^[A-Za-z][A-Za-z -]{3,23}$/.test(it.a) && it.a.trim().split(/\s+/).length <= 2 &&
        !/\b(not|except|least|false|incorrect|example|examples|one of|which of|following|true)\b/i.test(it.q) && !/\b(one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|class|type|grade|stage|i{1,3}|iv|v|vi)\b/i.test(it.a);   // the known thing returns, changed (never as the first two)
      var help = !S.helpSeen && own && i === 0;
      if (help) { S.helpSeen = 1; save(); }
      V.innerHTML = '<div class="status"><button class="tbtn" id="sx">Close</button><span class="count">' + (i + 1) + ' of ' + items.length + '</span>' +
        '<button class="tbtn" id="eg" lang="ar-EG" aria-pressed="' + !!S.eg + '">بالمصري</button></div>' +
        '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + items.length + '" aria-valuenow="' + i + '"><i style="width:' + Math.round(100 * i / items.length) + '%"></i></div>' +
        (help ? '<p class="hint helpl" data-eg="واقف عند الإنجليزي؟ دوس على «بالمصري» تشوف السؤال ده بالمصري، أو دوس على أي كلمة تشوف معناها.">Stuck on the English? Tap بالمصري for this question in Egyptian, or touch any word for its meaning.</p>' : "") +
        (i === 0 && o.name ? '<p class="setname"><b>' + esc(o.name) + '</b>' + (o.say ? ' · <span>' + esc(o.say) + '</span>' : "") + (own && minutesOf(C, items) ? ' · <span>' + minutesOf(C, items) + '</span>' : "") + '</p>' : "") + '<div class="q' + (o.exam ? "" : " tw") + '" id="card"></div>';
      var card = document.getElementById("card"), eb = V.querySelector("#eg"), born = Date.now(), tops = [], fired = false;
      V.querySelector("#sx").onclick = out;
      if (eb) eb.onclick = function () { S.eg = S.eg ? 0 : 1; save(); eb.setAttribute("aria-pressed", !!S.eg); egLine(C, it, card, !!card._done); egAll(); };
      if (easy === it) { tops.push("Hard ones. Here is one you know."); easy = null; }
      if (own && S.peek && S.peek.id === it.id) { tops.push("You saw this one last time."); delete S.peek; save(); }
      render(C, it, card, !!o.exam, function (ok, given, how) {
        if (o.exam && Date.now() - born < 350) return;          // a second tap meant for the last question
        if (o.exam && how === "skip" && sk.indexOf(it.id) < 0) { sk.push(it.id); items.push(items.splice(i, 1)[0]); return next(); }   // first Skip: to the end of the paper, once
        if (fired) return; fired = true;                       // one answer per card, whatever is tapped
        var was = [S.sch[it.id], markNow(it.id, (it._c || C).id)];
        var g = ok !== null && !o.guest && !it._again ? mark(it.id, ok, given === undefined, (it._c || C).id, guessOf(it, given === undefined)) : "";   // its return in the sitting is not marked again: it stays due tomorrow (on the eve of an exam, today)
        log.push([it, ok, given]); i++;
        if (o.exam) return next();
        card._done = true; if (own) clock = [(it._c || C).id, born]; miss = ok === false ? miss + 1 : 0;
        if (g) card.insertAdjacentHTML("beforeend", '<p class="grew">' + g + '</p>');
        if (ok === false && !o.guest && S.r[it.id] && S.r[it.id][1] >= 3) card.insertAdjacentHTML("beforeend", '<p class="think">Here it is. It will come back to you.</p>');
        if (ok === false && own && it.t !== "case" && !it._again && !again[it.id] && backs < 3) { again[it.id] = 1; backs++; items.splice(Math.min(i + 2, items.length), 0, twin(it)); }   // once more, three places on
        egLine(C, it, card, true);
        if (miss >= 2 && own) {          // after two slips, something already held, and it is said
          var k, mv = null;
          for (k = i; k < items.length; k++) if (held(items[k]) >= 1 && !items[k]._again) { mv = items.splice(k, 1)[0]; break; }
          if (!mv && !o.nosave) mv = shuffle(C.items.filter(function (x) { return held(x) >= 2 && x.t !== "case" && !items.some(function (y) { return y.id === x.id; }); }))[0] || null;
          if (!mv) for (k = i; k < items.length; k++) if (items[k].t === "tf" || items[k].t === "tf1") { mv = items.splice(k, 1)[0]; break; }
          if (mv) { items.splice(i, 0, mv); easy = mv; }
          miss = 0;
        }
        if (ok && practice && !it._again && askGuessOn()) askGuess(card, it, (it._c || C).id, was);
        if (own) seeUnder(card);
        if (ok === false && practice && !it._again && it.t !== "term" && whys < 2 && S.r[it.id][1] >= 2) { whys++; askWhy(card, it); }
        if (own) card.insertAdjacentHTML("beforeend", REP);
        keep();
        var a = document.createElement("div"); a.className = "dock";
        a.innerHTML = (o.guest ? "" : '<button class="btn ghost" id="fl" style="flex:0 1 auto">' + (S.flag[it.id] ? "Flagged" : "Flag") + '</button>') + '<button class="btn" id="nx">' + (i < items.length ? "Next" : "Finish") + '</button>';
        card.appendChild(a);
        var fl = a.querySelector("#fl"); if (fl) fl.onclick = function () { if (S.flag[it.id]) delete S.flag[it.id]; else S.flag[it.id] = 1; S.ft = S.ft || {}; S.ft[it.id] = Date.now(); save(); fl.textContent = S.flag[it.id] ? "Flagged" : "Flag"; };
        a.querySelector("#nx").onclick = function () { stopClock(); window.scrollTo(0, 0); next(); };
      });
      if (tops.length) card.insertAdjacentHTML("afterbegin", tops.map(function (t) { return '<p class="think">' + t + '</p>'; }).join(""));
      egLine(C, it, card, false);
    }
    // The end says what was kept, shows every miss with its reason, and names what comes next, already begun (retention 2; ui 5).
    function done() {
      document.body.classList.remove("sitting");
      if (!o.guest && !o.nosave) { S.cur = null; if (o.today) S.setDay = dayNo(); save(); }
      var first = log.filter(function (x) { return !x[0]._again; });      // the score counts each piece's first answer in the sitting
      var marked = first.filter(function (x) { return x[1] !== null; }), right = marked.filter(function (x) { return x[1]; }), notyet = marked.filter(function (x) { return !x[1]; });
      var kept = right.map(function (x) { var w = rightOf(x[0]); return x[0].t === "tf" || x[0].t === "tf1" || x[0].t === "case" || !w || w.length > 70 ? "" : w; }).filter(Boolean).filter(function (w, k, a) { return a.indexOf(w) === k; }).slice(0, 4);
      var byL = {}; marked.forEach(function (x) { var b = byL[x[0].lec] = byL[x[0].lec] || [0, 0]; b[1]++; if (x[1]) b[0]++; });
      var nextUp = "", N = null, same = false, opened = false;
      if (!C._multi && !o.guest && !o.exam) {
        var st = stats(C); N = o.lec && st[o.lec] && !st[o.lec].done && !o.exam ? C.lectures.find(function (l) { return l.id === o.lec; }) : nextLec(C, st); same = !!(N && N.id === o.lec);
        if (before && o.lec && st[o.lec]) { var now = st[o.lec]; opened = (!before.done && now.done) || (!before.all && now.n > 0 && now.met >= now.n); }
        if (N) { var op = C.items.filter(function (it) { return it.lec === N.id && !S.r[it.id] && (it.t === "mcq" || it.t === "tf1"); })[0];
          if (op && !same) { S.peek = {c: C.id, lec: N.id, id: op.id}; save(); }      // this question opens the next set of that lecture
          nextUp = '<h2>Next</h2><div class="card"><b>' + esc(N.name) + '</b><br><small>' + (same ? stateWords(st[N.id]) + ". The rest of this lecture is waiting." : "One of its questions. No need to answer now.") + '</small>' + (op && !same ? '<p class="lead xw">' + esc(stemOf(op)) + '</p>' : "") + '</div>'; }
      }
      var cs = !C._multi && own && o.lec && !log.some(function (x) { return x[0].t === "case"; }) ? C.items.filter(function (it) { return it.lec === o.lec && it.t === "case" && !S.r[it.id]; })[0] : null;
      var five = shuffle(right.map(function (x) { return x[0]; }).filter(function (it) { return it.t !== "term"; })).slice(0, 5);
      var nrec = Object.keys(S.r).length, bku = !o.guest && !NOSAVE && !BADREAD && nrec >= 20 && dayNo() - Math.max(S.savedAt || 0, S.bkAt || 0) >= 30;
      if (bku) { S.bkAt = dayNo(); save(); }
      var rv = function (list) { return list.map(function (x) { return review(C, x[0], x[1], x[2]); }).join(""); };
      var score = o.guest ? "" : '<p class="score">Right ' + right.length + '. Not yet ' + notyet.length + '.</p>';
      var read = "";
      if (o.exam && Object.keys(byL).length > 1) { var miss2 = Object.keys(byL).filter(function (l) { return byL[l][0] < byL[l][1]; });
        if (miss2.length) read = '<h2>What to read again</h2><div class="list">' + miss2.map(function (l) { var b = byL[l]; return '<a class="row" href="#c/' + C.id + '/learn/' + encodeURIComponent(l) + '"><span>' + esc(lecName(C, l)) + '</span><span class="pill">' + b[0] + ' of ' + b[1] + '</span></a>'; }).join("") + '</div>'; }
      var body;
      if (o.guest) body = first.length ? '<p class="lead">Each one below shows the answer and why.</p><h2>Every answer</h2>' + rv(first) : "";
      else if (o.exam) body = score + (notyet.length ? '<p class="lead">Each one below shows the answer and why. They come back until they stay.</p><h2>Not yet</h2>' + rv(notyet) : marked.length ? '<p class="lead">Every one right.</p>' : "") +
        (right.length ? '<details class="own"><summary>The ones you had right</summary>' + rv(right) + '</details>' : "") + read;
      else body = score + (opened ? nextUp : "") + (kept.length ? '<ul class="kept tw">' + kept.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join("") + '</ul>' : "") +
        (notyet.length ? '<p class="lead">Each one below shows the answer and why. They come back until they stay.</p><h2>Not yet</h2>' + rv(notyet) : marked.length ? '<p class="lead">Every one right. They come back, spaced out, until they stay.</p>' : "");
      V.innerHTML = '<h1>' + (o.guest ? "Done." : opened ? esc(lecName(C, o.lec)) + ": opened." : o.today ? "Today’s set is complete." : esc(o.name || "Set") + ": complete.") + '</h1>' +
        (NOSAVE && !o.guest ? '<p class="note">This browser is not keeping your progress. Open Ders in your normal browser window to keep it.</p>' : "") + body + (opened && !o.exam ? "" : nextUp) +
        (bku ? '<div class="next"><span><b>Your progress lives on this phone only. Save a copy.</b></span><button class="btn ghost" id="bku">Save a copy</button></div><p class="lead" id="bkm" role="status"></p>' : "") +
        (!C._multi && !o.guest && !notyet.length && five.length >= 3 ? '<div class="next"><span><b>Quiz a friend</b><small>Five from this set, on this phone' + (FRAMED ? "" : " or by link") + '. Nobody is scored against anybody.</small></span><button class="btn ghost" id="fr">Hand over</button></div>' + (FRAMED ? "" : '<p><button class="tbtn" id="frl">Send them as a link</button> <small id="frm" role="status"></small></p>') : "") +
        (cs ? '<div class="actions"><button class="btn ghost wide" id="mc">One more case</button></div>' : "") +
        '<div class="dock"><button class="btn ghost" id="bk">Done</button>' + (o.link ? '<a class="btn" href="#c/' + C.id + '/learn">See this course</a>' : notyet.length ? '<button class="btn" id="ag">Try these again</button>' : N && !o.exam ? '<button class="btn" id="ag">' + (same ? "Continue" : "Start the next") + '</button>' : "") + '</div>';
      V.querySelector("#bk").onclick = out;
      var ag = V.querySelector("#ag"); if (ag) ag.onclick = function () {
        if (notyet.length) return sit(C, shuffle(notyet.map(function (x) { return x[0]; })), {name: "Once more", say: "The ones not yet", back: o.back, guest: o.guest, nosave: o.nosave, lec: o.lec});
        if (location.hash === "#s/" + C.id + "/" + encodeURIComponent(N.id)) openSet(C.id, N.id); else location.hash = "#s/" + C.id + "/" + encodeURIComponent(N.id);
      };
      var mc = V.querySelector("#mc"); if (mc) mc.onclick = function () { sit(C, [cs], {name: "One more case", say: lecName(C, cs.lec), back: o.back, lec: o.lec}); };
      var bb = V.querySelector("#bku"); if (bb) bb.onclick = function () { V.querySelector("#bkm").textContent = saveFile(); };
      var fr = V.querySelector("#fr"); if (fr) fr.onclick = function () { sit(C, five, {name: "Your friend answers these five", say: "Nothing is saved", guest: true, back: o.back}); };
      var frl = V.querySelector("#frl"); if (frl) frl.onclick = function () {
        var url = location.href.split("#")[0] + "#q/" + C.id + "/" + five.map(function (it) { return it.id; }).join(","), msg = V.querySelector("#frm");
        if (navigator.share) navigator.share({title: "Ders", text: "Five questions from " + C.name, url: url}).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { msg.textContent = "Link copied."; }, function () { msg.textContent = url; });
        else msg.textContent = url;
      };
      window.scrollTo(0, 0);
    }
    next();
  }
  // "I guessed" (it takes the place of "sure or not sure" before every answer; CRITIQUE_2.md): one quiet link beside "Right.", only on choices
  // and true or false, only where the word would truly bring the question back sooner. Touched, the question keeps the box it had.
  // before: [its schedule, its one return mark (markNow)] as they stood before this answer.
  function askGuess(card, it, cid, before) {
    if (!(guessOf(it) > 0) || !S.sch[it.id]) return;
    var id = it.id, count = function () { return S.r[id][0] + S.r[id][1]; }, n = count(), sec = S.la[id], now = S.sch[id], to = planNext(id, before[0], before[1], true, false, cid, true); if (!to || !to.sch[1] || (now[1] && to.sch[1] >= now[1])) return;
    var at = card.querySelector(".verdict.ok") || card.querySelector(".explain"); if (!at) return;
    var line = document.createElement("p"); line.className = "guessl"; line.innerHTML = '<button class="linkb" type="button">I guessed</button>'; at.insertAdjacentElement("afterend", line);
    line.firstChild.onclick = function () { if (count() !== n) { line.remove(); return; }      // answered again in another tab since: the word is about an older answer
      S.u = S.u || {}; S.u[id] = [n, sec]; putNext(id, to); save(); line.innerHTML = '<small class="repm" role="status">It comes back sooner.</small>'; };
  }
  // What happened? Asked only when this question has now been missed twice or more, and at most twice in a sitting; "Next" never waits
  // for it (A3). S.y[id] = [[second of the miss, kind], ...], at most the last six misses. A second touch on the same word takes it back.
  var WHYS = ["Did not know", "Mixed up", "Misread"], WHYN = ["not known", "mixed up", "misread"];
  function askWhy(card, it) {
    var at = S.la[it.id], box = document.createElement("div"); if (!at) return; box.className = "whym";
    box.innerHTML = '<p class="think">What happened?</p><div class="chips">' + WHYS.map(function (w, k) { return '<button class="chip" type="button" data-y="' + k + '" aria-pressed="false">' + w + '</button>'; }).join("") + '</div>';
    card.appendChild(box);
    box.querySelectorAll("[data-y]").forEach(function (b) { b.onclick = function () {
      var k = +b.dataset.y, on = b.getAttribute("aria-pressed") === "true"; S.y = S.y || {};
      var l = (S.y[it.id] || []).filter(function (x) { return x[0] !== at; }); if (!on) l.push([at, k]);
      if (l.length) S.y[it.id] = l.slice(-6); else delete S.y[it.id]; save();
      box.querySelectorAll("[data-y]").forEach(function (x) { x.setAttribute("aria-pressed", !on && x === b ? "true" : "false"); });
    }; });
  }
  // What to read again: the three lectures with most questions standing wrong now, closed until she asks. Beside the count, what she said
  // herself, one word a question (her latest), so there are never more words than questions.
  function missRank(C) {
    var by = {};
    C.items.forEach(function (it) {
      var r = S.r[it.id], y = ((S.y || {})[it.id] || []).slice(-1)[0]; if (!r || r[2] !== 0) return;
      var b = by[it.lec] = by[it.lec] || {n: 0, k: [0, 0, 0]}; b.n++; if (y && b.k[y[1]] != null) b.k[y[1]]++;
    });
    var ls = C.lectures.filter(function (L) { return by[L.id]; }).sort(function (a, b) { return by[b.id].n - by[a.id].n; }).slice(0, 3); if (!ls.length) return "";
    return '<details class="own mrank"><summary>What to read again</summary><div class="list">' + ls.map(function (L) { var b = by[L.id];
      return '<a class="row" href="#c/' + C.id + '/learn/' + encodeURIComponent(L.id) + '"><span><b>' + esc(L.name) + '</b><br><small>' + [b.n + " still to get right"].concat(WHYN.map(function (w, k) { return b.k[k] ? w + " " + b.k[k] : ""; }).filter(Boolean)).map(function (t) { return '<span>' + t + '</span>'; }).join(" · ") + '</small></span><span class="pill">Read</span></a>'; }).join("") + '</div></details>';
  }
  // Minutes, not counts (A6). S.tm[course] = the last sixty practice questions, [when, seconds], timed from the card appearing to
  // leaving it, so the reading of the reason is in it. A gap over three minutes is a pause and is not kept. Nothing is said below twenty.
  function timed(cid, born) {
    var s = Math.round((Date.now() - born) / 1000); if (s < 0 || s > 180) return;
    S.tm = S.tm || {}; (S.tm[cid] = S.tm[cid] || []).push([Date.now(), s]); if (S.tm[cid].length > 60) S.tm[cid] = S.tm[cid].slice(-60); save();
  }
  function perQ(cid) { var l = (S.tm || {})[cid] || []; return l.length < 20 ? 0 : l.reduce(function (t, x) { return t + x[1]; }, 0) / l.length; }
  function minutesOf(C, items) {      // "about 6 minutes", or nothing when a course in it has not been timed enough
    var sum = 0, ok = items.length > 0; items.forEach(function (it) { var p = perQ((it._c || C).id); if (!p) ok = false; sum += p; });
    var m = Math.max(1, Math.round(sum / 60)); return ok ? "about " + m + (m === 1 ? " minute" : " minutes") : "";
  }
  function rightOf(it) {
    return it.t === "mcq" ? it.a : it.t === "tf" ? (it._shown && it._shown === it.F ? "False" : "True") : it.t === "tf1" ? (it.v ? "True" : "False") :
      it.t === "blank" ? (it._ans || (it.text.match(/\{\{([^}|]+)/) || ["", ""])[1]).split("|")[0] : it.t === "pic" ? (it._ans || it.names).replace(/^@/, "").split("|")[0] : it.t === "term" ? it.w : it.t === "case" ? it.steps.map(function (s) { return s[1]; }).join("; ") : (it.a || it.b || "");
  }
  // The reason lines of a review card: every reason, explanation, fact and note in its own span (its Egyptian attaches under
  // it), and the labels apart from them (fifth pass, C2).
  function whyHtml(it, given) {
    if (it.t === "mcq") { var k = it.o.indexOf(given), w = k >= 0 && (it.why || [])[k]; return (w ? '<span class="lbl">Why not “' + esc(given) + '”:</span>' + enSpan(w) : "") + (it.ex ? enSpan(it.ex) : ""); }
    if (it.t === "tf") return '<span class="lbl">The true statement:</span>' + enSpan(it.T);
    if (it.t === "tf1") return it.fix ? enSpan(it.fix) : "";
    if (it.t === "blank") return esc(it.text.replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1")) + (it.note ? enSpan(it.note) : "");
    if (it.t === "pic") return (it.facts || []).map(function (f) { return enSpan(f); }).join("");
    return "";
  }
  // The words that differ between two versions of a statement, found from both ends, in bold. Drawn in its own element;
  // data-en lets egFill put the Egyptian of the whole statement under it.
  function diffHtml(from, to) {
    var a = String(from).split(/\s+/), b = String(to).split(/\s+/), p = 0, s = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    var head = b.slice(0, p).join(" "), mid = b.slice(p, b.length - s).join(" "), tail = b.slice(b.length - s).join(" ");
    if (!mid) return esc(to);
    return esc(head) + (head ? " " : "") + '<b class="chg">' + esc(mid) + '</b>' + (tail ? " " : "") + esc(tail);
  }
  function tfVersion(label, from, to) { return '<span class="lbl">' + label + '</span><span class="tfd" data-en="' + esc(to) + '">' + diffHtml(from, to) + '</span>'; }
  function hintAt(el, ans) {   // the first tap of "A hint": the first letter and how many letters
    var a = String(ans).split("|")[0].replace(/^@/, "").trim(), n = (a.match(/[A-Za-z0-9]/g) || []).length, act = el.querySelector(".actions");
    if (act && a) act.insertAdjacentHTML("beforebegin", '<p class="hint hintl">It starts with “' + esc(a.charAt(0)) + '” and has ' + n + (n === 1 ? ' letter.' : ' letters.') + '</p>');
  }
  var SEEB = '<button class="tbtn seel" type="button">See it in the lecture</button>', SEE = '<p class="repl">' + SEEB + '</p>';
  var REP = '<p class="repl"><button class="linkb rep" type="button">Report a mistake</button></p>';
  var TWO = '<p class="repl two"><button class="linkb seel" type="button">See it in the lecture</button><button class="linkb rep" type="button">Report a mistake</button></p>';      // on a list of cards: one line
  // Directly under the reason, before "Why not the others".
  function seeUnder(card) { var o = card.querySelector("details.own"), e = card.querySelectorAll(".explain"), l = e[e.length - 1]; if (o) o.insertAdjacentHTML("beforebegin", SEE); else if (l) l.insertAdjacentHTML("afterend", SEE); else card.insertAdjacentHTML("beforeend", SEE); }
  function review(C, it, ok, given) {
    var q = stemOf(it) || (it.t === "term" ? it.m : "");
    var D = it._c || C, l = String(it.lec).split("/").pop(); ITEMS[it.id] = it;
    var top = '<div class="rev tw ' + (ok ? "ok" : "notyet") + '" data-aid="' + esc(it.id) + '" data-cid="' + esc(D.id) + '"><small><span class="rh">' + (ok ? "Right" : "Not yet") + '</span> · ' + esc(lecName(D, l)) + (it.src ? " · " + esc(it.src) : "") + '</small>' +
      (it.img ? '<img src="' + esc(it.img) + '" alt="Picture from the practical files">' : "");     // a picture question is read with its picture (C3)
    if (it.t === "case") return top + '<p class="rq">' + esc(it.title) + '</p><p class="rw">' + esc(it.story) + '</p>' +
      it.steps.map(function (s) { return '<p class="rw">' + esc(s[0]) + '<br><b>' + esc(s[1]) + '</b><br>' + esc(s[3]) + '</p>'; }).join("") + TWO + '</div>';
    var wh = whyHtml(it, given), why = it.t === "tf" && it._shown && it._shown === it.F ? '<p class="rw">' + tfVersion("The true version:", it.F, it.T) + '</p>' : wh ? '<p class="rw">' + wh + '</p>' : "";
    return top + '<p class="rq"' + (it.t === "term" ? ' dir="rtl" lang="ar-EG"' : "") + '>' + esc(q) + '</p>' +
      (given != null && given !== "" && !ok ? '<p class="ra">Your answer: ' + esc(given) + '</p>' : "") +
      '<p class="rr">The answer: <b>' + esc(rightOf(it)) + '</b></p>' + why + TWO + '</div>';
  }
  function meta(C, it) { var D = it._c || C, l = String(it.lec).split("/").pop(); return '<div class="meta"><span>' + esc((C._multi ? D.name + " · " : "") + lecName(D, l)) + '</span><span>' + esc(it.src || "") + '</span></div>'; }
  function explain(title, body) { return body ? '<div class="explain"><b>' + esc(title) + '</b>' + esc(body) + '</div>' : ""; }
  // Seventh pass (31 Dec 2026), A1: the lecture behind an answer, laid over the sitting so the way back is the same card, untouched.
  // The place is only ever one the data names: the item's own part (it.top is the id of a chapter of the notes, or the title of
  // one), then, inside that chapter, the slide mark that carries the item's own source. Where the data names none, it says so.
  function slideRef(s) {          // "Lec 1 slide 4–5" -> {p: "lec 1 slide", a: 4, b: 5}
    var m = /^(.*?)(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(String(s || "").replace(/\s+/g, " ").trim()); if (!m) return null;
    return {p: m[1].toLowerCase().replace(/\bslides\b/, "slide").replace(/[\s.,·]+$/, ""), a: +m[2], b: +(m[3] || m[2])};
  }
  function placeOf(D, L, it, box) {
    var arts = [].slice.call(box.querySelectorAll("article")), plain = function (x) { return String(x).replace(/\s+/g, " ").trim().toLowerCase(); };
    var art = it.top ? arts.filter(function (a) { return a.id === "c-" + it.top || a.id === it.top; })[0] : null;
    if (!art && it.top) {
      var tp = (L.topics || []).filter(function (t) { return t[0] === it.top; })[0];
      var same = tp ? arts.filter(function (a) { var t = a.querySelector("h3"); return t && plain(t.textContent) === plain(tp[1]); }) : [];
      if (same.length === 1) art = same[0];
    }
    if (!art) return null;
    var q = slideRef(it.src), at = null;
    if (q) {
      var decks = {}; D.items.forEach(function (x) { if (x.lec === L.id) { var r = slideRef(x.src); if (r) decks[r.p] = 1; } });
      var one = Object.keys(decks).length === 1 && /slide$/.test(q.p);          // a bare "slide 4" in the notes is trusted only when the lecture has one set of slides
      at = [].slice.call(art.querySelectorAll(".sref")).filter(function (x) { var r = slideRef(x.textContent); return r && r.a <= q.a && q.a <= r.b && (r.p === q.p || (one && r.p === "slide")); })[0] || null;
    }
    return {art: art, at: at};
  }
  var LV = null;            // the open lecture view: {el, from, pushed}
  function shutLecture(byBack) {
    if (!LV) return; var v = LV; LV = null; pop.hidden = true;
    if (v.el.parentNode) v.el.parentNode.removeChild(v.el);
    document.body.classList.remove("reading"); document.removeEventListener("keydown", v.key);
    if (v.pushed && !byBack) { try { history.back(); } catch (e) {} }
    if (v.from && document.body.contains(v.from)) { try { v.from.focus({preventScroll: true}); } catch (e) {} }
  }
  window.addEventListener("popstate", function () { shutLecture(true); });
  function seeLecture(btn) {
    var host = btn.closest("[data-aid]"), it = host && ITEMS[host.getAttribute("data-aid")]; if (!it || LV) return;
    var cid = host.getAttribute("data-cid"), el = document.createElement("div");
    el.className = "lecv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "The lecture");
    el.innerHTML = '<div class="lvtop"><div class="lvbar"><button class="tbtn" id="lvb" type="button">' + (host.classList.contains("rev") ? "Back to the list" : "Back to the question") + '</button><button class="tbtn" id="lva" type="button" hidden></button></div><p class="lvn" id="lvn" role="status"><span>Opening…</span></p></div><div class="lvin"><h1 id="lvh"></h1><div class="learn tw" id="lvl"></div></div>';
    LV = {el: el, from: btn, key: function (e) { if (e.key === "Escape" && !document.querySelector(".zoom")) shutLecture(); }};
    document.body.appendChild(el); document.body.classList.add("reading"); pop.hidden = true; document.addEventListener("keydown", LV.key);
    try { history.pushState({lecture: 1}, ""); LV.pushed = 1; } catch (e) {}       // the phone's own back gesture closes the lecture, not the sitting
    el.querySelector("#lvb").onclick = function () { shutLecture(); }; el.querySelector("#lvb").focus({preventScroll: true});
    el.addEventListener("scroll", function () { pop.hidden = true; });
    var say = function (parts, name) { el.querySelector("#lvn").innerHTML = (name ? '<b class="xw">' + esc(name) + '</b><br>' : "") + parts.map(function (p) { return '<span>' + p + '</span>'; }).join(" "); };
    course(cid).then(function (D) {
      if (!LV || LV.el !== el) return;
      var L = D.lectures.filter(function (l) { return l.id === String(it.lec).split("/").pop(); })[0];
      if (!L || !L.learn) { say(["The explained notes for this lecture are being written."]); return; }
      dict(); el.querySelector("#lvh").textContent = L.name;
      var box = el.querySelector("#lvl"), tb = el.querySelector("#lva"), ar = false, moved = false, target = null;
      var go = function () { if (!target || moved) return; el.scrollTop += target.getBoundingClientRect().top - el.querySelector(".lvtop").getBoundingClientRect().bottom - 12; };
      ["touchmove", "wheel", "keydown", "mousedown"].forEach(function (k) { el.addEventListener(k, function () { moved = true; }, {passive: true}); });
      box.addEventListener("load", go, true);          // pictures above the place arrive late and push it down
      var put = function (a) {
        ar = a; box.innerHTML = a ? L.learn_ar : L.learn; box.classList.toggle("ar", a);
        if (a) { box.setAttribute("dir", "rtl"); box.setAttribute("lang", "ar-EG"); } else { box.removeAttribute("dir"); box.removeAttribute("lang"); }
        tb.hidden = !L.learn_ar; tb.textContent = a ? "Back to English" : "اقرا الدرس بالمصري"; if (a) tb.removeAttribute("lang"); else tb.setAttribute("lang", "ar-EG");
        return placeOf(D, L, it, box);
      };
      var show = function (a) {
        var p = put(a);
        moved = false; target = p ? (p.at && p.at.closest("p,li,h4,tr,figure")) || p.at || p.art : null;
        if (p) { (p.at || p.art).classList.add(p.at ? "lvat" : "lvart"); if (p.at && target !== p.at) target.classList.add("lvat-line"); }
        say([p && p.at ? "The slide is marked below (" + esc(it.src) + ")." : p ? "Your question comes from this part." : "We could not find the exact place, so here is the whole lecture."], L.name);
        if (target) go(); else el.scrollTop = 0;
        return p;
      };
      tb.onclick = function () { show(!ar); };
      if (!(S.arLearn && L.learn_ar && show(true))) show(false);       // Egyptian notes first for a reader of them, when they hold the same place
    }, function () { say(["This course did not load. Check your connection and reload."]); });
  }
  function verdict(ok, ans) { return '<p class="verdict ' + (ok ? "ok" : "notyet") + '">' + (ok ? "Right." : "Not yet. The answer: " + enSpan(ans)) + '</p>'; }
  // A piece of the exam's own words in its own element, so its Egyptian attaches under it and the app's labels around it can change.
  function enSpan(en, shown) { return '<span data-en="' + esc(en) + '">' + esc(shown == null ? en : shown) + '</span>'; }
  function explainH(title, html) { return html ? '<div class="explain"><b>' + esc(title) + '</b>' + html + '</div>' : ""; }
  function lock(el, isRight, picked) { el.querySelectorAll(".opt").forEach(function (x) { x.onclick = null; x.classList.add("done"); x.setAttribute("aria-disabled", "true"); if (isRight(x)) x.classList.add("ok"); else if (x === picked) x.classList.add("notyet"); }); }

  // The stem comes first and the choices wait for one touch, so the answer is brought back before it can be
  // recognised (loops 1; the_best 1). The exam keeps the exam's own form. A firmly held term returns to be typed.
  function render(C, it, el, exam, cb) {
    var h = meta(C, it), V2 = vocabOf(it._c || C);
    ITEMS[it.id] = it; el.setAttribute("data-aid", it.id); el.setAttribute("data-cid", (it._c || C).id);
    if (it.t === "mcq" && it._typed) {
      el.innerHTML = h + '<h3>' + esc(it.q) + '</h3><p class="think">You hold this one. Type the answer in English.</p><input class="ans" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the answer"><div class="actions"><button class="btn ghost" id="show">Show the choices</button><button class="btn" id="chk">Check</button></div>';
      var mi = el.querySelector("#ans");
      el.querySelector("#show").onclick = function () { it._typed = false; render(C, it, el, exam, cb); var b = el.querySelector("#rv"); if (b) b.click(); };
      var mf = function () {
        if (!mi.value.trim()) return; var ok = judge(mi.value, it.a, V2); mi.disabled = true; el.querySelector(".actions").remove();
        el.insertAdjacentHTML("beforeend", (ok && norm(mi.value) !== norm(it.a) ? '<p class="verdict ok">Accepted. Spelled: ' + enSpan(it.a) + '</p>' : verdict(ok, it.a)) + explain("Why", it.ex));
        cb(!!ok, mi.value);
      };
      el.querySelector("#chk").onclick = mf; mi.onkeydown = function (e) { if (e.key === "Enter") mf(); };
    } else if (it.t === "mcq") {
      var opts = shuffle([[it.a, 1, ""]].concat(it.o.map(function (o, k) { return [o, 0, (it.why || [])[k] || ""]; })));
      el.innerHTML = h + '<h3>' + esc(it.q) + '</h3><div id="opts"></div>';
      var show = function () {
        var box = el.querySelector("#opts");
        var born = Date.now();       // a second tap meant for "Show the choices" is not an answer
        box.innerHTML = opts.map(function (o, k) { return '<button class="opt" data-k="' + k + '">' + esc(o[0]) + '</button>'; }).join("");
        box.querySelectorAll(".opt").forEach(function (b) {
          b.onclick = function () {
            var pick = opts[+b.dataset.k]; if (exam) return cb(!!pick[1], pick[0]); if (Date.now() - born < 350) return;
            lock(el, function (x) { return opts[+x.dataset.k][1]; }, b);
            el.querySelectorAll(".opt").forEach(function (x) { var o = opts[+x.dataset.k]; if (!o[1] && o[2] && x === b) x.insertAdjacentHTML("beforeend", '<span class="why">Why not: ' + enSpan(o[2]) + '</span>'); });
            el.insertAdjacentHTML("beforeend", (pick[1] ? '<p class="verdict ok">Right.</p>' : '<p class="verdict notyet">Not yet. The answer: ' + enSpan(it.a) + '</p>') + explain("Why", it.ex) +
              (it.o.some(function (o, k) { return (it.why || [])[k] && o !== pick[0]; }) ? '<details class="own"><summary>Why not the others</summary>' + it.o.map(function (o, k) { return (it.why || [])[k] && o !== pick[0] ? '<p><b>' + esc(o) + '</b><br>' + esc(it.why[k]) + '</p>' : ""; }).join("") + '</details>' : ""));
            cb(!!pick[1], pick[0]);
          };
        });
      };
      if (exam || S.opt.atOnce) show();
      else {
        el.querySelector("#opts").innerHTML = '<p class="think">Answer in your head first.</p><div class="dock"><button class="btn wide" id="rv">Show the choices</button></div>';
        el.querySelector("#rv").onclick = show;
      }
    } else if (it.t === "tf" || it.t === "tf1") {
      var truth = it.t === "tf" ? Math.random() < .5 : it.v; it._truth = truth; it._shown = it.t === "tf" ? (truth ? it.T : it.F) : it.s;
      el.innerHTML = h + '<h3>' + esc(it._shown) + '</h3><div class="twin"><button class="opt" data-v="1">True</button><button class="opt" data-v="0">False</button></div>';
      el.querySelectorAll(".opt").forEach(function (b) {
        b.onclick = function () {
          var ok = (b.dataset.v === "1") === truth, said = b.dataset.v === "1" ? "True" : "False"; if (exam) return cb(ok, said);
          lock(el, function (x) { return (x.dataset.v === "1") === truth; }, b);
          var body = it.t === "tf1" ? esc(it.fix || "") : !truth ? tfVersion("The true version:", it.F, it.T) : !ok ? tfVersion("A false version would say:", it.T, it.F) : "";
          el.insertAdjacentHTML("beforeend", '<div class="explain"><b>' + (ok ? "Right. " : "Not yet. ") + (truth ? "It is true." : "It is false.") + '</b>' + body + '</div>');
          cb(ok, said);
        };
      });
    } else if (it.t === "blank") {
      var parts = [], re = /\{\{([^}]+)\}\}/g, m, last = 0;
      while ((m = re.exec(it.text))) { parts.push([it.text.slice(last, m.index), m[1]]); last = re.lastIndex; }
      var tail = it.text.slice(last), ask = Math.floor(Math.random() * parts.length);
      it._ans = parts[ask][1];
      it._ask = parts.map(function (p, k) { return p[0] + (k === ask ? "_____" : p[1].split("|")[0]); }).join("") + tail;
      var sent = parts.map(function (p, k) {
        return esc(p[0]) + (k === ask ? '<input class="ans inl" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Missing word">' : "<b>" + esc(p[1].split("|")[0]) + "</b>");
      }).join("") + esc(tail);
      el.innerHTML = h + (it.img ? '<img src="' + esc(it.img) + '" alt="Picture from the practical files">' : "") + '<h3 class="plain">' + sent + '</h3>' +
        '<div class="actions"><button class="btn ghost" id="show">' + (exam ? "Skip" : "A hint") + '</button><button class="btn" id="chk">Check</button></div>';
      var bi = el.querySelector("#ans"), bh = 0;
      var fin = function (given) {
        if (given && !bi.value.trim()) return;
        var ok = given && judge(bi.value, it._ans, V2); if (exam) return cb(!!ok, bi.value);
        bi.disabled = true; el.querySelector(".actions").remove();
        var exact = ok && norm(bi.value) !== norm(it._ans.split("|")[0]) && !it._ans.split("|").some(function (a) { return norm(a) === norm(bi.value); });
        el.insertAdjacentHTML("beforeend", (exact ? '<p class="verdict ok">Accepted. Spelled: ' + enSpan(it._ans.split("|")[0]) + '</p>' : verdict(ok, it._ans.split("|")[0])) +
          '<div class="explain"><b>The full line</b>' + esc(it.text.replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1")) + (it.note ? "<br><small>" + esc(it.note) + "</small>" : "") + '</div>');
        cb(!!ok, bi.value);
      };
      el.querySelector("#chk").onclick = function () { fin(true); };
      el.querySelector("#show").onclick = function () {
        if (exam) return cb(false, bi.value, "skip");
        if (!bh++) { hintAt(el, it._ans); this.textContent = "Show the answer"; return; }
        fin(false);
      };
      bi.onkeydown = function (e) { if (e.key === "Enter") fin(true); };
    } else if (it.t === "term") {
      el.innerHTML = '<div class="meta"><span class="mt">Terms</span><span class="mt">Type the English term</span></div><h3 class="arq" dir="rtl" lang="ar-EG">' + esc(it.m) + '</h3>' +
        '<input class="ans" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the term in English"><div class="actions"><button class="btn ghost" id="show">A hint</button><button class="btn" id="chk">Check</button></div>';
      var ti = el.querySelector("#ans"), th = 0;
      var tfin = function (given) {
        if (given && !ti.value.trim()) return;
        var val = ti.value.trim(), ok = given && judge(val, it.w, V2) && !/[,;\/]/.test(val) && val.split(/\s+/).length <= 2;
        var other = given && !ok && norm(val) !== norm(it.w) && meaning(val) === it.m;      // another true English word for the same meaning: not a miss, not marked
        ti.disabled = true; el.querySelector(".actions").remove();
        el.insertAdjacentHTML("beforeend", (other ? '<p class="verdict ok">True, and not the one asked here: ' + esc(it.w) + '</p>' : ok && norm(val) !== norm(it.w) ? '<p class="verdict ok">Accepted. Spelled: ' + esc(it.w) + '</p>' : verdict(ok, it.w)) +
          '<p class="think">Say it out loud once.</p><p><button class="say" type="button" data-w="' + esc(it.w.toLowerCase()) + '">Listen</button></p>');
        cb(other ? null : !!ok, ti.value);
      };
      el.querySelector("#chk").onclick = function () { tfin(true); };
      el.querySelector("#show").onclick = function () { if (!th++) { hintAt(el, it.w); this.textContent = "Show the answer"; return; } tfin(false); };
      ti.onkeydown = function (e) { if (e.key === "Enter") tfin(true); };
    } else if (it.t === "pic") {
      var pool = [[it.ask, it.names]].concat(it.qs || []).filter(function (q) { return q[1].charAt(0) !== "@" || !exam; });
      var q = pool[Math.floor(Math.random() * pool.length)], model = q[1].charAt(0) === "@";
      it._ask = q[0]; it._ans = model ? q[1].slice(1) : q[1];
      el.innerHTML = h + '<img src="' + esc(it.img) + '" alt="Picture from the practical files">' + '<h3>' + esc(q[0]) + '</h3>' +
        (model ? '<p class="lead">Say your answer out loud, then turn it over.</p><button class="btn wide" id="turn">Show the answer</button>'
               : '<input class="ans" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer"><div class="actions"><button class="btn ghost" id="show">' + (exam ? "Skip" : "A hint") + '</button><button class="btn" id="chk">Check</button></div>');
      var facts = (it.facts && it.facts.length) ? '<div class="explain"><b>About this picture</b>' + esc(it.names.charAt(0) === "@" ? "" : it.names.split("|")[0]) + '<ul>' + it.facts.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + '</ul></div>' : "";
      if (model) {
        el.querySelector("#turn").onclick = function () {
          this.remove();
          el.insertAdjacentHTML("beforeend", explain("Model answer", it._ans) + facts + '<div class="actions"><button class="btn ghost" id="no">Not yet</button><button class="btn" id="yes">I had it</button></div>');
          el.querySelector("#no").onclick = function () { this.parentNode.remove(); cb(false); };
          el.querySelector("#yes").onclick = function () { this.parentNode.remove(); cb(true); };
        };
      } else {
        var inp = el.querySelector("#ans");
        var finish = function (given) {
          if (given && !inp.value.trim()) return;
          var ok = given && judge(inp.value, it._ans, V2); if (exam) return cb(!!ok, inp.value);
          inp.disabled = true; el.querySelector(".actions").remove();
          el.insertAdjacentHTML("beforeend", verdict(ok, it._ans.split("|")[0]) + facts);
          cb(!!ok, inp.value);
        };
        var ph = 0;
        el.querySelector("#chk").onclick = function () { finish(true); };
        el.querySelector("#show").onclick = function () {
          if (exam) return cb(false, inp.value, "skip");
          if (!ph++) { hintAt(el, it._ans); this.textContent = "Show the answer"; return; }
          finish(false);
        };
        inp.onkeydown = function (e) { if (e.key === "Enter") finish(true); };
      }
    } else if (it.t === "card" || it.t === "recall") {
      var front = it.t === "card" ? it.f : it.q, bk = it.t === "card" ? it.b : it.a;
      el.innerHTML = h + '<h3>' + esc(front) + '</h3>' + (it.t === "recall" ? '<textarea class="ans" id="ans" rows="4" placeholder="Write what you remember"></textarea>' : '<p class="lead">Answer in your head, then turn it over.</p>') +
        '<button class="btn wide" id="turn" style="margin-top:10px">Show the answer</button>';
      el.querySelector("#turn").onclick = function () {
        this.remove();
        if (it.t === "recall" && it.keys && it.keys.length) {     // with key points the engine marks it: right when at least half are named
          var ta = el.querySelector("#ans"), typed = ta.value, txt = norm(typed);
          var got = it.keys.filter(function (k) { return k.split("|").some(function (w) { return norm(w) && (" " + txt + " ").indexOf(" " + norm(w) + " ") >= 0; }); }), rok = got.length * 2 >= it.keys.length;
          ta.disabled = true;
          el.insertAdjacentHTML("beforeend", '<p class="lead">You named ' + got.length + ' of ' + it.keys.length + ' key points.</p><p class="verdict ' + (rok ? "ok" : "notyet") + '">' + (rok ? "Right." : "Not yet.") + '</p>' + explain("Answer", bk));
          return cb(rok, typed);
        }
        el.insertAdjacentHTML("beforeend", explain("Answer", bk) + '<div class="actions"><button class="btn ghost" id="no">Not yet</button><button class="btn" id="yes">I had it</button></div>');
        el.querySelector("#no").onclick = function () { this.parentNode.remove(); cb(false); };
        el.querySelector("#yes").onclick = function () { this.parentNode.remove(); cb(true); };
      };
    } else if (it.t === "case") {
      var k = 0, right = 0;
      var step = function () {
        if (k >= it.steps.length) {
          var ns = it.steps.length, last = it.steps[ns - 1], all = right === ns;
          el.insertAdjacentHTML("beforeend", '<p class="verdict ' + (all ? "ok" : "notyet") + '">' + (all ? "It stands." : right * 2 >= ns ? "Most of this stands." : "Much of this is not yet right.") + '</p>' +
            explainH("The case in one line", enSpan(last[1], String(last[1]).replace(/[.\s]+$/, "")) + ". " + enSpan(last[3])));
          return cb(all, right + "/" + ns);
        }
        var s = it.steps[k], o = shuffle([[s[1], 1]].concat(s[2].map(function (w) { return [w, 0]; })));
        var box = document.createElement("div"); box.className = "step";
        box.innerHTML = '<h3>' + esc(s[0]) + '</h3>' + o.map(function (x, j) { return '<button class="opt" data-j="' + j + '">' + esc(x[0]) + '</button>'; }).join("");
        el.appendChild(box);
        box.querySelectorAll(".opt").forEach(function (b) {
          b.onclick = function () {
            var p = o[+b.dataset.j]; if (p[1]) right++;
            lock(box, function (x) { return o[+x.dataset.j][1]; }, b);
            box.insertAdjacentHTML("beforeend", explain("Why", s[3]));
            k++; step();
          };
        });
      };
      el.innerHTML = h + '<h3>' + esc(it.title) + '</h3><p>' + esc(it.story) + '</p>';
      step();
    }
  }

  // --------------------------------------------------------------------- exam
  // The exam's own form, no help and no answers during the paper; at the end every answer with its reason (loops 2; fun 7).
  function examTab(C, P) {
    var hasPic = C.items.some(function (it) { return /^P-/.test(it.lec); });
    P.innerHTML = '<p class="lead">Twenty questions from every lecture, in the exam’s own form, with no help while you answer. Each answer is saved as you give it. At the end you see every answer and why.</p><div class="list">' +
      '<button class="row" data-k="theory"><span><b>Theory paper</b><br><small>Multiple choice and true or false, as on the paper · 20 questions · no clock</small></span><span class="pill">Start</span></button>' +
      (hasPic ? '<button class="row" data-k="practical"><span><b>Practical paper</b><br><small>Pictures, blanks and statements, typed answers · 20 questions · no clock</small></span><span class="pill">Start</span></button>' : "") + '</div>';
    P.querySelectorAll("[data-k]").forEach(function (b) {
      b.onclick = function () {
        var prac = b.dataset.k === "practical";
        var pool = C.items.filter(function (it) { return prac ? ((it.t === "pic" && it.names.charAt(0) !== "@") || it.t === "blank" || it.t === "tf1") && /^P-/.test(it.lec) : ((it.t === "mcq" || it.t === "tf" || it.t === "tf1") && !/^P-/.test(it.lec)); });
        var mk = C.id + ":" + b.dataset.k, used = S.mk[mk] || [], un = pool.filter(function (it) { return used.indexOf(it.id) < 0; });
        if (un.length < 20) { used = []; un = pool; }     // every question has had its turn: start again
        var byL = {}; shuffle(un).forEach(function (it) { (byL[it.lec] = byL[it.lec] || []).push(it); });
        var out = [], ls = Object.keys(byL);
        while (out.length < 20 && ls.some(function (l) { return byL[l].length; })) ls.forEach(function (l) { if (out.length < 20 && byL[l].length) out.push(byL[l].pop()); });
        S.mk[mk] = used.concat(out.map(function (it) { return it.id; })); save();
        sit(C, shuffle(out), {exam: 1, name: prac ? "Practical paper" : "Theory paper", back: function () { if (location.hash === "#c/" + C.id + "/exam") route(); else location.hash = "#c/" + C.id + "/exam"; }});
      };
    });
  }

  // ----------------------------------------------------------------- mistakes
  // The place she knows stays. Inside, nothing is a pile: these come back by themselves, and the list only shows them (loops 4).
  function mistakesTab(C, P) {
    var list = C.items.filter(missed), back = function () { if (location.hash === "#c/" + C.id + "/mistakes") route(); else location.hash = "#c/" + C.id + "/mistakes"; };
    if (!list.length) { P.innerHTML = '<p class="empty">Nothing here. A question you miss or flag waits here, and comes back in your sets until you get it right.</p>'; return; }
    P.innerHTML = '<p class="lead">These come back in your sets by themselves. Get one right and it leaves; one you flagged stays until you take the flag off.</p>' + missRank(C) + '<h2>Each one, with its reason</h2>' +
      list.slice(0, 60).map(function (it) { return review(C, it, false, null).replace('rev tw notyet', 'rev tw').replace('<span class="rh">Not yet</span> · ', ""); }).join("") + '<div class="dock"><button class="btn wide" id="go">Try ' + (list.length > 10 ? "ten" : "them") + ' now</button></div>';
    P.querySelector("#go").onclick = function () { sit(C, shuffle(list).slice(0, 10), {name: "My mistakes", say: C.name, back: back}); };
  }

  // -------------------------------------------------------------------- about
  function saveFile() {      // About's "Save my progress to a file", also offered at the end of a set
    if (!BADREAD) { S.savedAt = dayNo(); save(); }
    var body = JSON.stringify(S), name = "ders-progress.json";
    if (BADREAD) { try { body = localStorage.getItem(KEY) || body; name = "ders-progress-unreadable.txt"; } catch (e) {} }
    try { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], {type: "application/json"})); a.download = name; a.click(); } catch (e) {}
    return BADREAD ? "Saved the unreadable record as it is. Keep it; it may be repaired." : "Saved. Keep the file somewhere safe.";
  }
  function showAbout() {
    V.innerHTML = '<a href="#home" class="pill">Home</a><h1>About Ders</h1>' +
      '<h2>Your settings</h2><label class="sw"><span><b>Show the choices at once</b><br><small>Off: you see the question first and answer in your head, then the choices. That is how memory is built. The exam tab always shows them at once.</small></span><input type="checkbox" id="o1"' + (S.opt.atOnce ? " checked" : "") + '></label>' +
      '<label class="sw"><span><b lang="ar-EG">بالمصري</b><br><small>Each question said in Egyptian Arabic, with its English terms kept. You can also switch it in any set.</small></span><input type="checkbox" id="o2"' + (S.eg ? " checked" : "") + '></label>' +
      '<label class="sw"><span><b>Offer “I guessed” after a right answer</b><br><small>In practice only, on choices and true or false. A right guess comes back sooner.</small></span><input type="checkbox" id="o3"' + (askGuessOn() ? " checked" : "") + '></label>' +
      '<div class="learn" style="margin-top:14px"><article><h3>How it was made</h3><p>The questions, pictures and notes follow the lecture slides and practical files of each course; every item names its lecture, and most name the slide. If you find a mistake, tell the person who sent you Ders and it is fixed for everyone. The tooth drawings in “Tooth numbers” are by Zoltan Dul (React Advanced Odontogram, MIT licence).</p>' +
      '<p>The Egyptian Arabic line and the word meanings are there to help you understand. Your exam is in English, so the English of your lecture is what you write. Touch any English word to see its meaning and hear it said.</p></article></div><p class="hint">Ders was last gone through in ' + CHECKED + '.</p><div class="learn"><article><h3>How it brings things back</h3><p>A question you get right comes back after about 3 days, then a week, then about two weeks, then about a month, then about three months, so what you hold is still there at the final. A right answer you say you guessed keeps the gap it had, so it comes back sooner. A question you miss comes back the next day and starts again. One you hold firmly may come back to be typed, not chosen. When you give an exam date, what would come back on or after that day is spread over the last seven days before it. In that last week a question you get right is set to come back at most once more before the exam. On the day before the exam, one you miss comes back the same day, and one you get right is set for after it. A set may also open with one or two you already know, so you can meet a question before its day. These gaps are our starting values, not a tested schedule. When you give an exam date, Ders also estimates how much of what you have met will still be with you on that day, using FSRS, an open method tested on the records of about 10,000 Anki users. It is an estimate. It has not been tested on dental students. Answers carried over from the first Ders have no date, so the estimate leaves them out until you answer them again. Nothing is lost by being away.</p></article>' +
      '<article><h3>Your progress</h3><p>Your progress is kept on this phone, in this browser. A browser can clear it, so save a copy from time to time.</p></article></div>' +
      '<div class="actions"><button class="btn" id="exp">Save my progress to a file</button><label class="btn ghost" for="imp">Restore from a file</label><input id="imp" type="file" accept="application/json,.json" hidden></div><p class="lead" id="msg" role="status"></p>';
    if (BADREAD) { V.querySelector("#msg").insertAdjacentHTML("afterend", '<p><button class="tbtn" id="aside">Set the unreadable record aside and start again</button></p>'); V.querySelector("#aside").onclick = function () { try { localStorage.setItem(KEY + "_unreadable_" + dayNo(), localStorage.getItem(KEY) || ""); } catch (e) {} BADREAD = false; save(); location.hash = "#home"; }; }
    V.querySelector("#o1").onchange = function () { S.opt.atOnce = this.checked ? 1 : 0; save(); };
    V.querySelector("#o3").onchange = function () { S.so = [this.checked ? 0 : 1, Date.now()]; save(); };
    V.querySelector("#o2").onchange = function () { S.eg = this.checked ? 1 : 0; save(); egAll(); };
    V.querySelector("#exp").onclick = function () { V.querySelector("#msg").textContent = saveFile(); };
    V.querySelector("#imp").onchange = function () {
      var f = this.files[0], msg = V.querySelector("#msg"); if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try { var o = JSON.parse(rd.result); if (!o || typeof o.r !== "object") throw 0; o = fill(o);
          mergeRec(o);
          if (BADREAD) { try { localStorage.setItem(KEY + "_unreadable_" + dayNo(), localStorage.getItem(KEY) || ""); } catch (er) {} BADREAD = false; }
          save(); msg.textContent = "Joined with what was here: " + Object.keys(S.r).length + " answered questions now."; }
        catch (e) { msg.textContent = "That file could not be read, so nothing was changed."; }
      };
      rd.readAsText(f);
    };
  }

  // ------------------------------------------------------------------- search
  var qi = document.getElementById("q"), timer;
  qi.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { location.hash = "#find/" + encodeURIComponent(qi.value.trim()); }, 250); });
  // Lecture and course names are searched at once from the small catalog; the 16 MB of questions and notes only when asked (roblox 3).
  function showSearch(term, deep) {
    if (qi.value !== term) qi.value = term;
    if (term.length < 3) { V.innerHTML = '<p class="empty">Type at least three letters to search every course.</p>'; return; }
    if (!deep) {
      var t0 = norm(term), quick = [];
      CAT.forEach(function (c) {
        if (norm(c.name).indexOf(t0) >= 0) quick.push('<a class="hit" href="#c/' + c.id + '/learn"><b>' + esc(c.name) + '</b><small>Course</small></a>');
        (c.lectures || []).forEach(function (L) { if (L && L.name && norm(L.name).indexOf(t0) >= 0) quick.push('<a class="hit" href="#c/' + c.id + '/learn/' + encodeURIComponent(L.id) + '"><b>' + esc(L.name) + '</b><small>' + esc(c.name) + '</small></a>'); });
      });
      V.innerHTML = '<h1>“' + esc(term) + '”</h1><p class="lead">' + (quick.length ? "Lectures and courses with this in the name." : "No lecture or course has this in its name.") + '</p>' + quick.slice(0, 40).join("") + '<div class="actions"><button class="btn ghost wide" id="deep">Search inside every question and note</button></div>';
      V.querySelector("#deep").onclick = function () { showSearch(term, true); };
      return;
    }
    V.innerHTML = '<p class="empty">Searching every course…</p>';
    Promise.all(CAT.map(function (c) { return course(c.id).then(function (x) { return x; }, function () { return null; }); })).then(function (cs) {
      var t = norm(term), hits = [];
      cs.filter(Boolean).forEach(function (C) {
        C.lectures.forEach(function (L) {
          if (norm(L.name).indexOf(t) >= 0 || (L.learn && norm(L.learn.replace(/<[^>]+>/g, " ")).indexOf(t) >= 0))
            hits.push('<a class="hit" href="#c/' + C.id + '/learn/' + encodeURIComponent(L.id) + '"><b>' + esc(L.name) + '</b><small>' + esc(C.name) + ' · <span>notes</span></small></a>');
        });
        C.items.forEach(function (it) {
          var text = it.q || it.f || it.T || it.s || it.ask || it.title || (it.text || "").replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1"), ans = it.a || it.b || it.names || "";
          if (hits.length < 80 && norm(text + " " + ans).indexOf(t) >= 0)
            hits.push('<a class="hit" href="#c/' + C.id + '/learn/' + encodeURIComponent(it.lec) + '"><span class="xw">' + esc(text) + '</span><small>' + esc(C.name) + ' · ' + esc(lecName(C, it.lec)) + '</small></a>');
        });
      });
      V.innerHTML = '<h1>“' + esc(term) + '”</h1><p class="lead">' + (hits.length ? hits.length + (hits.length >= 80 ? "+" : "") + (hits.length === 1 ? " result" : " results") : "No results.") + '</p>' + hits.join("");
    });
  }

  // ------------------------------------------------------------- my term (dates, week, grades)
  // The student's own side of a term: what is dated, when the lectures are, and where the marks stand. Kept in the same
  // record as the answers, on this phone only. From the study of Noodle and its kin (30 Dec 2026, revival_study/dental):
  // Noodle drew this screen and never built it; here it sits on top of courses and questions that already exist.
  var KINDS = ["Quiz", "Practical exam", "Midterm", "Hand in", "Final exam", "Other"];
  var WEEK = [[6, "Saturday"], [0, "Sunday"], [1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"]];
  var AIMS = [50, 60, 65, 70, 75, 80, 85, 90];
  function me() { var m = S.me = S.me || {}; m.d = m.d || []; m.t = m.t || []; m.g = m.g || {}; m.a = m.a || {}; m.del = m.del || {}; return m; }
  // The one tie between "My term" and a course's exam date, kept as small as it can be: a final exam row sets the date
  // only when the course has none. A row never changes a date that is there, and removing or finishing a row never
  // touches it; the date is changed or cleared on the course's own page, and passes by itself when the day goes by.
  function uid() { return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function allCourses() { var out = []; window.YEARS.forEach(function (y) { (y.courses || []).forEach(function (c) { out.push({id: c[0], name: c[1], y: y.n}); }); }); return out; }
  function cname(id) { var c = allCourses().filter(function (x) { return x.id === id; })[0]; return c ? c.name : id; }
  function courseSelect(idAttr, val) {
    var ys = window.YEARS.filter(function (y) { return y.courses && y.courses.length; }).sort(function (a, b) { return (b.n === S.year) - (a.n === S.year) || a.n - b.n; });
    return '<select id="' + idAttr + '" aria-label="Course">' + ys.map(function (y) {
      return '<optgroup label="Year ' + y.n + '">' + y.courses.map(function (c) { return '<option value="' + esc(c[0]) + '"' + (c[0] === val ? " selected" : "") + '>' + esc(c[1]) + '</option>'; }).join("") + '</optgroup>';
    }).join("") + '</select>';
  }
  function inDays(n) { return n === 0 ? "Today" : n === 1 ? "Tomorrow" : "In " + n + " days"; }
  function coming(max) {
    var t = dayNo();
    return me().d.filter(function (x) { return !x.x && dateNo(x.d) >= t && (max == null || dateNo(x.d) - t <= max); }).sort(function (a, b) { return dateNo(a.d) - dateNo(b.d); });
  }
  // A row shows what it is; touching it opens the same row for changing, and "Remove" is inside.
  function editRow(key, head, body) {
    return '<details class="mrow" data-row="' + esc(key) + '"><summary class="row"><span>' + head + '</span><span class="chw">Change</span></summary><div class="medit">' + body + '<p class="hint err" role="status"></p></div></details>';
  }
  function lab(name, field) { return '<label class="fl"><small>' + name + '</small>' + field + '</label>'; }
  function picks(attrs, list, val) { return '<select ' + attrs + '>' + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? " selected" : "") + '>' + esc(o[1]) + '</option>'; }).join("") + '</select>'; }
  function dueHead(x) {
    var n = dateNo(x.d) - dayNo();
    return '<b><span>' + esc(x.k) + '</span>' + (x.t ? ": " + esc(x.t) : "") + '</b><br><small>' + esc(cname(x.c)) + ' · <span>' + niceDate(x.d) + '</span>' + (n < 0 ? "" : ' · <span>' + inDays(n) + '</span>') + '</small>';
  }
  function dueRow(x) { return '<div class="row"><span>' + dueHead(x) + '</span>' + (live(x.c) ? '<a class="pill" href="#c/' + x.c + '/practise">Practise</a>' : "") + '</div>'; }
  function dueEdit(x) {
    return editRow("d|" + x.i, dueHead(x), '<div class="field">' + lab("Kind", picks('data-f="k"', KINDS.map(function (k) { return [k, k]; }), x.k)) + lab("Date", '<input type="date" data-f="d" value="' + esc(x.d) + '">') + lab("What it covers", '<input type="text" maxlength="60" data-f="t" value="' + esc(x.t || "") + '">') +
      '</div><div class="actions"><button class="tbtn" data-save>Save</button><button class="tbtn" data-done>Mark done</button><button class="tbtn" data-rm>Remove</button></div>');
  }
  // The exams ahead, soonest first. No course is loaded for this.
  function examsAhead() {
    return Object.keys(S.exam).filter(function (c) { return live(c) && dateNo(S.exam[c]) >= dayNo(); }).map(function (c) { return {c: c, left: dateNo(S.exam[c]) - dayNo()}; }).sort(function (a, b) { return a.left - b.left; });
  }
  // Home: what today holds of the student's own (retention 5: one next act, said plainly). Today and tomorrow only; the rest is in "My term".
  function meHome() {
    var host = document.getElementById("mine"); if (!host) return;
    var m = me(), wd = new Date().getDay(), html = "";
    var up = coming(1).filter(function (x) { return !(x.k === "Final exam" && S.exam[x.c] === x.d); });       // an exam the course already knows is shown as an exam, once
    var lec = m.t.filter(function (x) { return x.w === wd; }).sort(function (a, b) { return a.h < b.h ? -1 : 1; });
    if (lec.length || up.length) {
      html += '<h2>Today</h2><div class="list">';
      lec.forEach(function (x) { html += '<div class="row"><span><b>' + esc(cname(x.c)) + '</b><br><small>' + esc(x.h) + (x.p ? ' · ' + esc(x.p) : "") + '</small></span>' + (live(x.c) ? '<a class="pill" href="#c/' + x.c + '/learn">Open</a>' : "") + '</div>'; });
      up.slice(0, 4).forEach(function (x) { html += dueRow(x); });
      html += '</div>';
    }
    var ex = examsAhead(); if (ex.length && ex[0].left <= NEAR && Object.keys(S.r).length) ex = ex.slice(1);     // the nearest is the card above
    if (ex.length) {
      var row = function (e) { return '<a class="row" href="#c/' + e.c + '/learn"><span><b>' + esc(cname(e.c)) + '</b></span><small>' + inDays(e.left) + '</small></a>'; };
      html += '<h2>Your exams</h2><div class="list">' + ex.slice(0, 3).map(row).join("") + '</div>' + (ex.length > 3 ? '<details class="own"><summary>The others</summary><div class="list">' + ex.slice(3).map(row).join("") + '</div></details>' : "");
    }
    host.innerHTML = html + '<div class="actions"><a class="pill" href="#me">My term</a></div>';
  }
  // The nearest exam as the one next act on Home: its day, one sentence, one button. In the last three days the button brings back what
  // she has met and never opens a new lecture; on the day itself there is no button. solid: this is the one filled button of Home.
  var NEAR = 14, CLOSE = 3;
  function examCard(C, st, left, solid) {
    var met = C.items.some(function (it) { return S.r[it.id]; }), L = nextLec(C, st), w = planWords(C, st), b = "btn wide" + (solid ? "" : " ghost"), act = "";
    if (left === 0) act = "";
    else if (left <= CLOSE) act = met ? '<a class="' + b + '" href="#tonight/' + C.id + '">Revise</a>' : '<a class="btn wide ghost" href="#c/' + C.id + '/learn">Open</a>';
    else act = L ? '<a class="' + b + '" href="#s/' + C.id + '/' + encodeURIComponent(L.id) + '">Start</a>' : '<a class="' + b + '" href="#c/' + C.id + '/practise">Practise</a>';
    return '<div class="card exam"><b><a href="#c/' + C.id + '/learn">' + esc(C.name) + '</a></b><p class="when">' + inDays(left) + '</p>' + (w ? '<p class="lead">' + w + '</p>' : "") + (left > CLOSE && L ? '<p class="lead xw">' + esc(L.name) + '</p>' : "") + (act ? '<div class="actions">' + act + '</div>' : "") + '</div>';
  }
  // What the course's own page says about its exam (moved here from Home). before: pieces set to come back before the exam day, by their
  // own dates; today: those of them that are due now. toOpen: the same count the plan line uses, up to 20 pieces a lecture.
  function paceOf(C) {
    var exd = dateNo(S.exam[C.id]), t = dayNo(), before = 0, today = 0, st = stats(C), toOpen = 0;
    C.items.forEach(function (it) { var s = S.sch[it.id]; if (s && s[1] && s[1] < exd) { before++; if (s[1] <= t) today++; } });
    Object.keys(st).forEach(function (k) { var x = st[k]; toOpen += Math.max(0, Math.min(x.n, 20) - x.met); });
    return {per: perQ(C.id), before: before, today: today, toOpen: toOpen, left: exd - t, f: forecast(C.items, exd)};
  }
  function standOf(C) {       // nothing in the last three days: a number cannot help then
    if (!S.exam[C.id]) return ""; var p = paceOf(C); if (p.left <= CLOSE) return "";
    var m = p.per ? Math.ceil((p.toOpen + p.before) * p.per / 60 / p.left / 5) * 5 : 0, out = "", more = "";
    if (m && m <= 90 && p.toOpen / p.left <= 40) out += '<p class="lead">At your speed, new questions and reviews take about ' + m + ' minutes a day until this exam.</p>';
    if (p.before > 12) more += '<p class="lead">' + p.before + ' questions are waiting to come back before this exam' + (p.today ? ', ' + p.today + ' of them today' : "") + '.</p>';
    if (p.f.met >= 30) more += '<p class="lead">' + holdWords(p.f) + '</p><div class="actions"><a class="tbtn" href="#slip/' + C.id + '">Practise what you may forget</a></div>';
    return out + (more ? '<details class="own"><summary>How you stand for this exam</summary>' + more + '</details>' : "");
  }
  // Where the marks of one course stand. Each part is worth some marks of the course; a part with no mark yet is still to come.
  // aim: only what she chose herself; with none, no need is worked out.
  function standing(list, aim) {
    var total = 0, decided = 0, earned = 0;
    list.forEach(function (g) { total += g.w; if (g.got != null && g.of > 0) { decided += g.w; earned += g.w * Math.min(g.got, g.of) / g.of; } });
    var left = total - decided, r1 = function (v) { return Math.round(v * 10) / 10; }, out = [];
    if (decided) out.push("So far you have " + r1(earned) + " of " + r1(decided) + " marks.");
    if (left > 0) {
      var need = aim * total / 100 - earned, say = "Still to come: " + r1(left) + " marks.";
      if (!aim) out.push(say);
      else if (need <= 0) out.push(say + " You already hold " + aim + "% overall.");
      else if (need > left) out.push(say + " The most you can reach now is " + r1((earned + left) * 100 / total) + "%.");
      else out.push(say + " For " + aim + "% overall you need " + r1(need) + " of them (" + Math.round(need * 100 / left) + "%).");
    } else out.push("Whole course: " + r1(earned) + " of " + r1(total) + " marks (" + Math.round(earned * 100 / total) + "%).");
    if (Math.abs(total - 100) > 0.01) out.push("Your parts add up to " + r1(total) + " marks, not 100. That is fine if your course is marked out of " + r1(total) + ".");
    return out;
  }
  // What each overall mark would ask of what is still to come, from the first one not already held.
  function aimsTable(list) {
    var total = 0, decided = 0, earned = 0;
    list.forEach(function (g) { total += g.w; if (g.got != null && g.of > 0) { decided += g.w; earned += g.w * Math.min(g.got, g.of) / g.of; } });
    var left = total - decided, open = AIMS.filter(function (a) { return a * total / 100 - earned > 0; }); if (!(left > 0) || !decided || !open.length) return "";
    return '<details class="own"><summary>What each result needs</summary><table class="aims">' + open.map(function (a) {
      var need = a * total / 100 - earned;
      return '<tr><th scope="row">' + a + '%</th><td>' + (need > left ? "Out of reach" : Math.round(need * 100 / left) + "% of what is left") + '</td></tr>';
    }).join("") + '</table></details>';
  }
  // Her own year's courses first; every other year is behind one last choice. Rows that are not courses are left out.
  function courseOpts(all, val) {
    var ok = function (c) { return !(window.NO_BANK && window.NO_BANK[c[0]]); }, opt = function (c) { return '<option value="' + esc(c[0]) + '"' + (c[0] === val ? " selected" : "") + '>' + esc(c[1]) + '</option>'; };
    if (all) return '<option value="">Choose the course</option>' + window.YEARS.map(function (y) { return '<optgroup label="Year ' + y.n + '">' + (y.courses || []).filter(ok).map(opt).join("") + '</optgroup>'; }).join("");
    var y = window.YEARS.filter(function (x) { return x.n === S.year; })[0] || window.YEARS[0], mine = (y.courses || []).filter(ok);
    var away = val && !mine.some(function (c) { return c[0] === val; }) ? [[val, cname(val)]] : [];
    return away.concat(mine).map(opt).join("") + '<option value="*">A course from another year</option>';
  }
  function courseField(id) { return lab("Course", '<select id="' + id + '" data-course>' + courseOpts(false, S.last && live(S.last.c) ? S.last.c : "") + '</select>'); }
  function wholeList(s) { s.innerHTML = courseOpts(true, ""); s.value = ""; }
  function addForm(id, name, fields) {
    return '<details class="meform" id="' + id + '"><summary class="tbtn">' + name + '</summary><div class="field">' + fields + '</div><div class="actions"><button class="btn" data-add>Add</button></div><p class="hint err" role="status"></p></details>';
  }
  function showMe() {
    var m = me(), up = coming(null), t = dayNo(), DAYS = WEEK.map(function (d) { return [d[0], d[1]]; });
    var past = m.d.filter(function (x) { return !x.x && dateNo(x.d) < t; });
    var html = '<a href="#home" class="pill">Home</a><h1>My term</h1><p class="lead">Your dates, your timetable and your marks. Kept on this phone only, and saved with your progress file.</p><p class="note" id="memsg" role="status" hidden></p>';
    html += '<h2>Coming up</h2><div class="list">' + (up.length ? up.map(dueEdit).join("") : '<p class="hint">No dates yet.</p>') + '</div>';
    if (past.length) html += '<details class="own"><summary>Earlier dates</summary><div class="list">' + past.map(dueEdit).join("") + '</div></details>';
    html += addForm("fmd", "Add a date", courseField("mdc") + lab("Kind", picks('id="mdk"', KINDS.map(function (k) { return [k, k]; }))) + lab("Date", '<input id="mdd" type="date">'));
    html += '<h2>My timetable</h2>';
    var any = false;
    WEEK.forEach(function (d) {
      var rows = m.t.filter(function (x) { return x.w === d[0]; }).sort(function (a, b) { return a.h < b.h ? -1 : 1; }); if (!rows.length) return; any = true;
      html += '<h3 class="day">' + d[1] + '</h3><div class="list">' + rows.map(function (x) {
        return editRow("t|" + x.i, '<b>' + esc(cname(x.c)) + '</b><br><small>' + esc(x.h) + (x.p ? ' · ' + esc(x.p) : "") + '</small>', '<div class="field">' + lab("Day", picks('data-f="w"', DAYS, x.w)) + lab("Time", '<input type="time" data-f="h" value="' + esc(x.h) + '">') + lab("Place", '<input type="text" maxlength="40" data-f="p" value="' + esc(x.p || "") + '">') +
          '</div><div class="actions"><button class="tbtn" data-save>Save</button><button class="tbtn" data-rm>Remove</button></div>');
      }).join("") + '</div>';
    });
    if (!any) html += '<p class="hint">No lectures added yet.</p>';
    html += addForm("fmt", "Add a lecture or lab", courseField("mtc") + lab("Day", picks('id="mtw"', DAYS, new Date().getDay())) + lab("Time", '<input id="mth" type="time">'));
    html += '<h2>My grades</h2>';
    var gc = Object.keys(m.g).filter(function (c) { return m.g[c] && m.g[c].length; }), mk = 'class="mk" type="number" inputmode="decimal"';
    gc.forEach(function (c) {
      var aim = m.a[c] || 0;
      html += '<div class="card megr"><b>' + esc(cname(c)) + '</b><div class="list" style="margin-top:8px">' + m.g[c].map(function (g) {
        var marked = g.got != null && g.of > 0;
        return editRow("g|" + g.i + "|" + c, '<b>' + esc(g.n) + '</b><br><small><span>Worth ' + g.w + '</span>' + (marked ? ' · <span>' + g.got + ' of ' + g.of + '</span>' : ' · <span>Still to come</span>') + '</small>',
          '<div class="field">' + lab("Your mark", '<input ' + mk + ' min="0" data-f="got" value="' + (marked ? g.got : "") + '">') + lab("Out of", '<input ' + mk + ' min="1" data-f="of" value="' + (marked ? g.of : g.w) + '">') + lab("Worth", '<input ' + mk + ' min="1" data-f="wo" value="' + g.w + '">') +
          '</div><div class="actions"><button class="tbtn" data-save>Save</button><button class="tbtn" data-rm>Remove</button></div>');
      }).join("") + '</div><div class="field"><label class="fl"><small>Aim for</small>' + picks('data-aim="' + esc(c) + '"', [["", "Choose"]].concat(AIMS.map(function (a) { return [a, a + "%"]; })), aim || "") + '</label></div>' +
        standing(m.g[c], aim).map(function (s) { return '<p class="lead">' + esc(s) + '</p>'; }).join("") + aimsTable(m.g[c]) + '</div>';
    });
    if (!gc.length) html += '<p class="hint">Add the parts of a course (midterm, practical, final) and what each is worth. Ders then says where you stand and what you need on what is left.</p>';
    html += addForm("fmg", "Add a part of a course", courseField("mgc") + lab("Name of the part", '<input id="mgn" type="text" maxlength="40" placeholder="Midterm, practical, final…">') + lab("Worth", '<input id="mgw" ' + mk + ' min="1">') +
      '<small class="fh">Worth: its marks out of the course total, as your course outline gives them.</small>');
    V.innerHTML = html;

    // News about an exam date goes to the top and is brought into view; a form's own fault is said inside that form.
    function news(s, link) {
      var e = document.getElementById("memsg"); if (!e) return; e.innerHTML = '<span>' + esc(s) + '</span>' + (link ? ' <a href="' + link + '">Change it here</a>' : ""); e.hidden = false;
      try { e.scrollIntoView({block: "center"}); } catch (er) { window.scrollTo(0, 0); }
    }
    function fail(box, s) { var e = box.querySelector(".err"); if (e) { e.textContent = s; try { e.scrollIntoView({block: "nearest"}); } catch (er) {} } }
    // Drawn again after a change; a form that is open and half filled in elsewhere on the page comes back as it was.
    function again(done) {
      var kept = [].slice.call(V.querySelectorAll("details.meform[open]")).filter(function (f) { return f !== done; }).map(function (f) {
        return [f.id, [].slice.call(f.querySelectorAll("input,select")).map(function (x) { return [x.id, x.value]; })]; });
      save(); showMe();
      kept.forEach(function (k) { var f = document.getElementById(k[0]); f.open = true; k[1].forEach(function (v) { var x = document.getElementById(v[0]); x.value = v[1]; if (x.value !== v[1] && x.hasAttribute("data-course")) { wholeList(x); x.value = v[1]; } }); });
    }
    function num(x) { var v = parseFloat(x.value); return isFinite(v) ? v : null; }
    // A final exam row sets the course's date only when it has none. It never changes one that is there.
    function finalRow(c, k, d) {
      if (k !== "Final exam" || !live(c) || dateNo(d) <= dayNo()) return;
      if (!S.exam[c] || dateNo(S.exam[c]) < dayNo()) { S.exam[c] = d; S.asked[c] = 1; save(); course(c).then(function (C) { clampTo(C, d); save(); }, function () {}); news(cname(c) + ": exam date set to " + niceDate(d) + "."); }
      else if (S.exam[c] !== d) news(cname(c) + " already has an exam on " + niceDate(S.exam[c]) + ", and it stays.", "#c/" + c + "/learn");
    }
    function removed(back) {      // one touch brings it back, as a new row: the old id stays removed on every phone it reaches
      var b = document.createElement("div"); b.className = "toast"; b.setAttribute("role", "status"); b.innerHTML = '<span>Removed.</span> <button class="tbtn" type="button">Undo</button>'; V.appendChild(b);
      b.querySelector("button").onclick = function () { back(uid()); again(); };
      setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 8000);
    }
    V.querySelectorAll("[data-course]").forEach(function (s) { s.onchange = function () { if (s.value === "*") wholeList(s); }; });
    V.querySelectorAll("details.meform,details.mrow").forEach(function (d) { d.addEventListener("toggle", function () {       // one open at a time
      if (d.open) V.querySelectorAll("details.meform[open],details.mrow[open]").forEach(function (o) { if (o !== d) o.open = false; }); }); });
    var courseOf = function (f, id) { var c = f.querySelector(id).value; if (!c || c === "*") { fail(f, "Choose the course first."); return ""; } return c; };
    var fd = document.getElementById("fmd"), ft = document.getElementById("fmt"), fg = document.getElementById("fmg");
    fd.querySelector("[data-add]").onclick = function () {
      var c = courseOf(fd, "#mdc"), d = fd.querySelector("#mdd").value, k = fd.querySelector("#mdk").value; if (!c) return; if (!d) return fail(fd, "Choose the date first.");
      me().d.push({i: uid(), c: c, k: k, t: "", d: d}); again(fd); finalRow(c, k, d);
    };
    ft.querySelector("[data-add]").onclick = function () {
      var c = courseOf(ft, "#mtc"), h = ft.querySelector("#mth").value; if (!c) return; if (!h) return fail(ft, "Choose the time first.");
      me().t.push({i: uid(), c: c, w: +ft.querySelector("#mtw").value, h: h, p: ""}); again(ft);
    };
    fg.querySelector("[data-add]").onclick = function () {
      var c = courseOf(fg, "#mgc"), n = fg.querySelector("#mgn").value.trim(), w = num(fg.querySelector("#mgw")); if (!c) return; if (!n || !(w > 0)) return fail(fg, "Give the part a name and what it is worth.");
      var g = me().g; (g[c] = g[c] || []).push({i: uid(), n: n, w: w, got: null, of: null}); again(fg);
    };
    V.querySelectorAll(".mrow").forEach(function (box) {
      // Another tab may have put a new list in the record since this page was drawn, so every touch reads the list and the row as they
      // are now, and changes only the row with this id. A row removed in the other tab is gone here too: the page is drawn again.
      var p = box.dataset.row.split("|"), kind = p[0], f = function (n) { return box.querySelector('[data-f="' + n + '"]'); };
      var list = function () { var m = me(); return (kind === "d" ? m.d : kind === "t" ? m.t : m.g[p[2]]) || []; }, row = function () { return list().filter(function (z) { return z.i === p[1]; })[0]; };
      var set = function (l) { var m = me(); if (kind === "d") m.d = l; else if (kind === "t") m.t = l; else m.g[p[2]] = l; };
      box.querySelector("[data-save]").onclick = function () {
        var x = row(); if (!x) return again();
        if (kind === "d") { if (!f("d").value) return fail(box, "Choose the date first."); var was = x.k + x.d; x.k = f("k").value; x.d = f("d").value; x.t = f("t").value.trim(); }
        else if (kind === "t") { if (!f("h").value) return fail(box, "Choose the time first."); x.w = +f("w").value; x.h = f("h").value; x.p = f("p").value.trim(); }
        else {
          var got = num(f("got")), of = num(f("of")), w = num(f("wo"));
          if (!(w > 0)) return fail(box, "Give the part a name and what it is worth.");
          if (got != null && (!(of > 0) || got < 0)) return fail(box, "Give the mark and what it is out of.");
          if (got != null && got > of) return fail(box, "The mark is higher than its total. Check the two numbers.");
          x.w = w; x.got = got; x.of = got != null ? of : null;
        }
        x.e = Date.now(); again(); if (kind === "d" && was !== x.k + x.d) finalRow(x.c, x.k, x.d);
      };
      var dn = box.querySelector("[data-done]"); if (dn) dn.onclick = function () { var x = row(); if (x) x.x = 1; again(); };
      box.querySelector("[data-rm]").onclick = function () {
        var x = row(); if (!x) return again();
        set(list().filter(function (z) { return z.i !== p[1]; })); me().del[p[1]] = 1; again();
        removed(function (id) { var o = {}; Object.keys(x).forEach(function (k) { o[k] = x[k]; }); o.i = id; set(list().concat([o])); });
      };
    });
    V.querySelectorAll("[data-aim]").forEach(function (s) { s.onchange = function () { var a = me().a; if (s.value) a[s.dataset.aim] = +s.value; else delete a[s.dataset.aim]; again(); }; });
  }
  // The Egyptian wording of the screens of 30 and 31 December, after two second readings (EGYPTIAN_READ.md, EGYPTIAN_READ_2.md). The lines
  // marked “new” were written with a changed English sentence in the second part of the seventh pass and have been read by nobody yet.
  (function () {
    var add = {"My term": "الترم بتاعي", "Today": "النهارده", "Tomorrow": "بكرة", "Coming up": "اللي جاي", "Earlier dates": "مواعيد عدّت", "My timetable": "جدولي", "My grades": "درجاتي",
      "Add": "ضيف", "Mark done": "خلص", "Remove": "شيل", "Quiz": "كويز", "Practical exam": "امتحان عملي", "Midterm": "ميدترم", "Hand in": "تسليم", "Final exam": "امتحان الفاينل", "Other": "حاجة تانية",
      "Saturday": "السبت", "Sunday": "الأحد", "Monday": "الاتنين", "Tuesday": "التلات", "Wednesday": "الأربع", "Thursday": "الخميس", "Friday": "الجمعة",
      "No dates yet.": "لسه مفيش مواعيد.", "No lectures added yet.": "لسه مفيش محاضرات.", "Add a date": "ضيف ميعاد", "Add a lecture or lab": "ضيف محاضرة أو معمل", "Add a part of a course": "ضيف امتحان أو جزء عليه درجات", "Still to come": "لسه جاي", "Aim for": "هدفك",
      "Your dates, your timetable and your marks. Kept on this phone only, and saved with your progress file.": "مواعيدك وجدولك ودرجاتك. محفوظين على الموبايل ده بس، وبيتحفظوا كمان في ملف تقدّمك.",
      "Add the parts of a course (midterm, practical, final) and what each is worth. Ders then says where you stand and what you need on what is left.": "ضيف أجزاء المادة (ميدترم، عملي، فاينل) وكل جزء عليه كام درجة، و«درس» يقولك إنت فين ومحتاج كام في اللي فاضل.",
      "Worth: its marks out of the course total, as your course outline gives them.": "عليه كام: درجاته من مجموع المادة، زي ما هو مكتوب في توصيف المادة.",
      "What it covers": "داخل فيه إيه", "Place": "المكان", "Your mark": "جبت كام", "Out of": "من كام", "Worth": "عليه كام", "Midterm, practical, final…": "ميدترم، عملي، فاينل…", "Date": "التاريخ", "Time": "الوقت", "Day": "اليوم", "Kind": "النوع", "Name of the part": "اسم الجزء",
      "Choose the date first.": "اختار التاريخ الأول.", "Choose the time first.": "اختار الوقت الأول.", "Give the part a name and what it is worth.": "اكتب اسم الجزء وعليه كام درجة.", "Give the mark and what it is out of.": "اكتب جبت كام ومن كام.",
      "What each result needs": "محتاج كام لكل نتيجة", "Out of reach": "ما بقتش ممكنة", "Your exams": "امتحاناتك", "The others": "الباقي",
      "Gathering…": "بنجهّز الأسئلة…", "See how it went": "شوف عملت إيه", "Practise what you may forget": "اتمرّن على أكتر أسئلة ممكن تنساها", "What you may forget": "أكتر أسئلة ممكن تنساها",
      "The ones you have met that are least likely to last until the exam": "أسئلة قابلتها قبل كده، وغالبًا هتنساها قبل الامتحان لو ما راجعتهاش.",
      "Tooth numbers": "أرقام السنان", "The rule": "القاعدة", "Ten more": "عشرة كمان", "None left.": "خلصوا كلهم.", "Only the ones you missed.": "اللي غلطت فيهم بس.",
      "You have not started this course yet. Open a lecture first.": "لسه ما بدأتش في المادة دي. افتح محاضرة الأول.",
      "The same tooth, but in the other jaw and on the other side.": "نفس السِنّة، بس في الفك التاني والناحية التانية.", "The same tooth, but in the other jaw.": "نفس السِنّة، بس في الفك التاني.", "The same tooth, but on the other side.": "نفس السِنّة، بس في الناحية التانية.", "The correct quadrant, but another tooth.": "الـ quadrant صح، بس سِنّة تانية.",
      // new
      "Change": "غيّر", "Removed.": "اتشال.", "Undo": "رجّعه", "Choose": "اختار", "Choose the course": "اختار المادة", "Choose the course first.": "اختار المادة الأول.", "A course from another year": "مادة من سنة تانية", "Change it here": "غيّره من هنا",
      "The mark is higher than its total. Check the two numbers.": "الدرجة أكبر من النهاية العظمى. راجع الرقمين.", "How you stand for this exam": "إنت فين من الامتحان ده", "Revise": "راجع", "One last round": "مراجعة أخيرة",
      "What you missed most, then what you are most likely to forget.": "أكتر حاجة غلطت فيها، وبعدها اللي ممكن تنساه.", "Ten quick questions.": "عشر أسئلة سريعة.",
      "Today is the day.": "النهارده يوم الامتحان.", "Go with what you know.": "ادخل باللي إنت عارفه.", "What you have already met is worth the most now.": "أهم حاجة دلوقتي اللي قابلته قبل كده.",
      "Every lecture is open. Now review, then try a mock paper.": "كل المحاضرات اتفتحت. دلوقتي راجع، وبعدين جرّب امتحان تجريبي."};
    Object.keys(add).forEach(function (k) { UI[k] = add[k]; });
    function deg(n) { return cnt(n, "درجة واحدة", "درجتين", "درجات", "درجة"); }
    function sual(n) { return cnt(n, "سؤال واحد", "سؤالين", "أسئلة", "سؤال"); }
    UIR.push([/^In (\d+) days$/, function (t, n) { return "بعد " + cnt(n, "يوم", "يومين", "أيام", "يوم"); }]);
    UIR.push([/^(\d+) (January|February|March|April|May|June|July|August|September|October|November|December)$/, function (t, d, mo) { return d + " " + MAR[mo]; }]);
    UIR.push([/^You have met (\d+) questions here\. If you stopped today, you would probably remember about (\d+) of them on exam day\.$/, function (t, a, b) { return "قابلت هنا " + sual(a) + ". لو وقفت النهارده، غالبًا هتفتكر منهم حوالي " + b + " يوم الامتحان."; }]);
    UIR.push([/^Of (\d+) recent questions, you would probably remember about (\d+) on exam day\.$/, "من آخر $1 سؤال جاوبتهم، غالبًا هتفتكر حوالي $2 يوم الامتحان."]);
    UIR.push([/^(\d+) questions are waiting to come back before this exam(?:, (\d+) of them today)?\.$/, function (t, n, d) { return sual(n) + " هيرجعولك قبل الامتحان ده" + (d ? "، منهم " + d + " النهارده" : "") + "."; }]);
    UIR.push([/^At your speed, new questions and reviews take about (\d+) minutes a day until this exam\.$/, function (t, n) { return "بسرعتك، الأسئلة الجديدة والمراجعة هياخدوا حوالي " + cnt(n, "دقيقة", "دقيقتين", "دقايق", "دقيقة") + " في اليوم لحد الامتحان ده."; }]);
    UIR.push([/^(\d+)% of what is left$/, "$1% من اللي فاضل"], [/^(\d+) left$/, "فاضل $1"], [/^Worth ([\d.]+)$/, function (t, n) { return "عليه " + deg(n); }]);
    UIR.push([/^So far you have ([\d.]+) of ([\d.]+) marks\.$/, "جبت لحد دلوقتي $1 من $2 درجة."]);
    UIR.push([/^Still to come: ([\d.]+) marks\.$/, function (t, n) { return "لسه فيه " + deg(n) + "."; }]);
    UIR.push([/^Still to come: ([\d.]+) marks\. You already hold (\d+)% overall\.$/, function (t, n, a) { return "لسه فيه " + deg(n) + ". إنت ضامن " + a + "% من المجموع من دلوقتي."; }]);
    UIR.push([/^Still to come: ([\d.]+) marks\. The most you can reach now is ([\d.]+)%\.$/, function (t, n, x) { return "لسه فيه " + deg(n) + ". أقصى حاجة ممكن توصلها دلوقتي " + x + "%."; }]);
    UIR.push([/^Still to come: ([\d.]+) marks\. For (\d+)% overall you need ([\d.]+) of them \((\d+)%\)\.$/, function (t, n, a, x, p) { return "لسه فيه " + deg(n) + ". عشان توصل لـ " + a + "% من المجموع محتاج تجيب " + x + " منهم (" + p + "%)."; }]);
    UIR.push([/^Whole course: ([\d.]+) of ([\d.]+) marks \((\d+)%\)\.$/, "المادة كلها: $1 من $2 درجة ($3%)."]);
    UIR.push([/^Your parts add up to ([\d.]+) marks, not 100\. That is fine if your course is marked out of ([\d.]+)\.$/, "الأجزاء مجموعها $1 درجة، مش 100. ده تمام لو المادة من $2."]);
    UIR.push([/^(\d+) questions?, each answered right at least once\. This was extra\. Your usual reviews have not changed\.$/, function (t, n) { return (+n === 1 ? "سؤال واحد، جاوبته صح." : sual(n) + "، جاوبت كل واحد صح مرة على الأقل.") + " دي مراجعة زيادة، ومراجعاتك العادية زي ما هي."; }]);
    UIR.push([/^(.+): exam date set to (\d+) (\w+)\.$/, function (t, c, d, mo) { return "ميعاد امتحان " + c + " بقى " + d + " " + (MAR[mo] || mo) + "."; }]);
    UIR.push([/^(.+) already has an exam on (\d+) (\w+), and it stays\.$/, function (t, c, d, mo) { return "مادة " + c + " ليها ميعاد امتحان أصلًا: " + d + " " + (MAR[mo] || mo) + "، وما اتغيّرش."; }]);
    UIR.push([/^Exam on (\d+) (\w+)(, tomorrow)?\.$/, function (t, d, mo, w) { return "الامتحان يوم " + d + " " + (MAR[mo] || mo) + (w ? "، بكرة" : "") + "."; }]);
    UIR.push([/^(\d+) lectures? to open: (?:one every (\d+) days|one a day|about (\d+) a day), at your pace\.$/, function (t, n, ev, ab) { return "فاضل " + lecsAr(n) + " تتفتح: " + (ev ? "واحدة كل " + cnt(ev, "يوم", "يومين", "أيام", "يوم") : ab ? "حوالي " + cnt(ab, "محاضرة", "محاضرتين", "محاضرات", "محاضرة") + " في اليوم" : "واحدة كل يوم") + "، على راحتك."; }]);
    UIR.push([/^(\d+) lectures? to open\. Start with the next one\.$/, function (t, n) { return "فاضل " + lecsAr(n) + " تتفتح. ابدأ باللي عليها الدور."; }]);
  })();

  // The Egyptian wording of the seventh pass (31 Dec 2026), after the same second reading.
  (function () {
    var add = {"See it in the lecture": "شوفها في المحاضرة", "Back to the question": "ارجع للسؤال", "Back to the list": "ارجع للقايمة", "The lecture": "المحاضرة",
      "Your question comes from this part.": "السؤال ده جاي من الجزء ده.", "We could not find the exact place, so here is the whole lecture.": "ما لقيناش المكان بالظبط، فدي المحاضرة كلها.",
      "I guessed": "خمّنتها", "It comes back sooner.": "هترجعلك أسرع.", "What happened?": "إيه اللي حصل؟", "Did not know": "ما كنتش عارفها", "Mixed up": "لخبطتها", "Misread": "قريتها غلط",
      "Offer “I guessed” after a right answer": "ورّيني «خمّنتها» بعد الإجابة الصح", "In practice only, on choices and true or false. A right guess comes back sooner.": "في التمرين بس، في الاختيارات وصح ولا غلط. اللي خمّنته صح بيرجعلك أسرع.",
      "The explained notes for this lecture are being written.": "شرح المحاضرة دي لسه بيتكتب.",
      "Front view": "من قدّام", "Biting surface": "سطح العض", "Midline": "الـ midline", "Drawn as on a dental chart, with the inside of the tooth showing. The dotted line is the midline.": "مرسومة زي الـ dental chart، وجوّه السِنّة باين. الخط المنقّط هو الـ midline."};
    Object.keys(add).forEach(function (k) { UI[k] = add[k]; });
    UIR.push([/^The slide is marked below \((.+)\)\.$/, "السلايد متعلّم عليها تحت ($1)."]);
    UIR.push([/^Ders was last gone through in (\w+) (\d{4})\.$/, function (t, m, y) { return "آخر مرة راجعنا فيها «درس» كانت في " + (MAR[m] || m) + " " + y + "."; }]);
    UIR.push([/^about (\d+) minutes?$/, function (t, n) { return "حوالي " + cnt(n, "دقيقة", "دقيقتين", "دقايق", "دقيقة"); }]);
    UIR.push([/^(\d+) still to get right$/, function (t, n) { return "لسه " + cnt(n, "سؤال واحد", "سؤالين", "أسئلة", "سؤال"); }]);
    UIR.push([/^not known (\d+)$/, "ما كنتش عارفها: $1"], [/^mixed up (\d+)$/, "لخبطة: $1"], [/^misread (\d+)$/, "قراية غلط: $1"]);
  })();

  // ------------------------------------------------------------- memory estimate (beside the record)
  // Memory model: FSRS-6 (formulas and default weights from open-spaced-repetition/ts-fsrs, MIT, (c) 2026 Open Spaced Repetition).
  // Step 1 and 2 of revival_study/dental/research/memory.md: a state [strength in days, difficulty, day last answered] for
  // every answered piece and a short log of returns, written beside S.r and S.sch, which go on exactly as before. It does
  // not choose any day yet. It is used for one thing: an estimate of what will still be held on the exam day.
  var MEM = (function () {
    var W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614,
             0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
    var DEC = -W[20], FAC = Math.pow(0.9, 1 / DEC) - 1, OLD = [1, 3, 7, 16, 35, 90];
    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
    function recall(st, days) { st = st > 0 ? st : 0.01; return Math.pow(1 + FAC * Math.max(0, days) / st, DEC); }
    function d0(g) { return W[4] - Math.exp(W[5] * (g - 1)) + 1; }
    function nextD(d, ok) { var e = d + (ok ? 0 : 2 * W[6]) * (10 - d) / 9; return clamp(W[7] * d0(4) + (1 - W[7]) * e, 1, 10); }
    // guess: 0.25 for four choices, 0.5 for true or false, 0 typed or self marked (our addition: a right answer that may be luck counts for less).
    function step(m, ok, today, guess) {
      if (!m) return {s: ok ? W[2] : W[0], d: clamp(d0(ok ? 3 : 1), 1, 10), l: today};
      var st = m.s > 0 ? m.s : 0.01, t = Math.max(0, today - m.l), r = recall(st, t), n;
      if (ok) {
        if (t === 0) n = st;
        else { n = st * Math.exp(W[8]) * (11 - m.d) * Math.pow(st, -W[9]) * (Math.exp((1 - r) * W[10]) - 1); n = st + n * (guess ? r / (r + (1 - r) * guess) : 1); }
      } else if (t === 0) n = st * Math.min(1, Math.pow(st, -W[19]) * Math.exp(W[17] * (W[18] - 2)));
      else n = Math.min(st, W[11] * Math.pow(m.d, -W[12]) * (Math.pow(st + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]));
      return {s: clamp(isFinite(n) ? n : 0.01, 0.01, 36500), d: nextD(m.d, ok), l: today};
    }
    // An old record becomes a state once: the box says the last gap it was given, the misses say how hard it is.
    function fromOld(sch, r, la) {
      var wrong = r ? r[1] : 0, d = d0(wrong ? 1 : 3), i; for (i = 1; i < wrong; i++) d = nextD(d, false);
      return {s: OLD[Math.min(sch[0], OLD.length - 1)], d: clamp(d, 1, 10), l: la};
    }
    return {recall: recall, step: step, fromOld: fromOld, OLD: OLD};
  })();
  function secDay(sec) { return Math.floor((sec * 1000 - new Date(sec * 1000).getTimezoneOffset() * 60000) / 864e5); }
  function guessOf(it, self) { if (self || it._typed) return 0; if (it.t === "mcq") return 1 / (1 + (it.o || []).length); if (it.t === "tf" || it.t === "tf1") return 0.5; return 0; }
  function memOf(id) {
    S.m = S.m || {}; var x = S.m[id];
    if (x) return {s: x[0] > 0 ? x[0] : 0.01, d: x[1] >= 1 && x[1] <= 10 ? x[1] : 5, l: isFinite(x[2]) ? x[2] : dayNo()};     // a stored 0 or a broken value is repaired on reading
    var c = S.sch[id]; if (!c) return null;
    // A record moved from the first Ders holds no day for its answers (its due day is a placeholder). No day, no state:
    // such a piece is left out of the estimate and its next answer starts its state afresh, with no row in the log.
    var l = S.la[id] ? secDay(S.la[id]) : c[1] > 19000 ? c[1] - MEM.OLD[Math.min(c[0], 5)] : 0;
    if (!(l > 19000)) return null;
    return MEM.fromOld(c, S.r[id], Math.min(l, dayNo()));
  }
  function remember(id, ok, guess) {
    if (!S.r[id] && !S.sch[id]) { S.n = S.n || {}; S.n[id] = dayNo(); }      // the day a piece was truly first met (S.f is also written for old pieces)
    var m = memOf(id), t = dayNo(), n = MEM.step(m, ok, t, guess);
    if (m && t > m.l) { S.log = S.log || []; S.log.push([id, t, t - m.l, ok ? 1 : 0, +m.s.toFixed(2), guess || 0]); if (S.log.length > 4000) S.log.shift(); }
    S.m[id] = [Math.max(0.01, +n.s.toFixed(2)), +n.d.toFixed(2), n.l]; return n;
  }
  // What is likely still held on the exam day if nothing more were done: the sum of each met piece's chance of recall.
  function forecast(items, examDay) {
    var rows = [], sum = 0, older = 0;
    items.forEach(function (it) { if (!S.r[it.id]) return; var m = memOf(it.id); if (!m) { older++; return; } var p = MEM.recall(m.s, examDay - m.l); sum += p; rows.push({it: it, p: p}); });
    rows.sort(function (a, b) { return a.p - b.p; });
    return {met: rows.length, older: older, hold: Math.round(isFinite(sum) ? sum : 0), rows: rows};
  }
  function holdWords(f) {
    if (f.older) return "Of " + f.met + " recent questions, you would probably remember about " + f.hold + " on exam day.";      // the older ones have no date; About says so
    return "You have met " + f.met + " questions here. If you stopped today, you would probably remember about " + f.hold + " of them on exam day.";
  }
  // The ten met pieces most likely to slip before the exam, as one sitting.
  function showSlip(cid) {
    if (!live(cid) || !S.exam[cid]) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Gathering…</p>';
    course(cid).then(function (C) {
      var f = forecast(C.items.filter(function (it) { return it.t !== "case"; }), dateNo(S.exam[cid])), pick = f.rows.slice(0, 10).map(function (x) { return x.it; });
      if (!pick.length) { location.hash = "#c/" + cid + "/learn"; return; }
      sit(C, pick, {name: "What you may forget", say: "The ones you have met that are least likely to last until the exam", nosave: 1, back: function () { location.hash = "#c/" + cid + "/learn"; }});
    }, function () { location.hash = "#home"; });
  }


  // ------------------------------------------------------------- tooth numbers (a drill made by rule)
  // Every question and its reason come from the numbering rules, so nothing is written by hand and nothing can be mis-keyed:
  // 52 teeth, three systems (FDI two digit, Universal, Palmer). The rules as in ZoliQua/React-Advanced-Odontogram
  // (src/utils/numbering.ts, MIT), written again here. Wording follows the Human Dentition lecture ("Upper right deciduous canine").
  // Nothing is recorded: it is practice by rule beside the course's own questions. (today_and_teeth.md, exercise 1.)
  var TN = (function () {
    var SIDE = {1: "Upper right", 2: "Upper left", 3: "Lower left", 4: "Lower right", 5: "Upper right", 6: "Upper left", 7: "Lower left", 8: "Lower right"};
    var PERM = ["", "central incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar", "second molar", "third molar"];
    var DECI = ["", "central incisor", "lateral incisor", "canine", "first molar", "second molar"];
    var all = [];
    [1, 2, 3, 4].forEach(function (q) { for (var p = 1; p <= 8; p++) all.push(q * 10 + p); });
    [5, 6, 7, 8].forEach(function (q) { for (var p = 1; p <= 5; p++) all.push(q * 10 + p); });
    function q(f) { return Math.floor(f / 10); } function pos(f) { return f % 10; } function deci(f) { return q(f) >= 5; }
    function name(f) { return SIDE[q(f)] + (deci(f) ? " deciduous " + DECI[pos(f)] : " permanent " + PERM[pos(f)]); }
    function uni(f) {
      var Q = q(f), P = pos(f), L = function (base, k) { return String.fromCharCode(base.charCodeAt(0) + k); };
      if (Q === 1) return String(9 - P); if (Q === 2) return String(8 + P); if (Q === 3) return String(25 - P); if (Q === 4) return String(24 + P);
      if (Q === 5) return L("A", 5 - P); if (Q === 6) return L("F", P - 1); if (Q === 7) return L("K", 5 - P); return L("P", P - 1);
    }
    function pal(f) { return (deci(f) ? "ABCDE".charAt(pos(f) - 1) : String(pos(f))) + " in the " + SIDE[q(f)].toLowerCase() + " bracket"; }
    function why(f) {          // three short lines, one for each system
      var Q = q(f), P = pos(f), d = deci(f);
      return ['<b>FDI ' + f + '.</b> ' + Q + ' is ' + SIDE[Q].toLowerCase() + (d ? ", deciduous" : ", permanent") + '. ' + P + ' is the ' + (d ? DECI[P] : PERM[P]) + '.',
        '<b>Universal ' + uni(f) + '.</b> ' + (d ? "Letters A to T" : "Numbers 1 to 32") + ', starting at the upper right.', '<b>Palmer ' + (d ? "ABCDE".charAt(P - 1) : P) + ',</b> ' + SIDE[Q].toLowerCase() + '.'];
    }
    function upper(f) { var Q = q(f); return Q === 1 || Q === 2 || Q === 5 || Q === 6; }
    function rightSide(f) { var Q = q(f); return Q === 1 || Q === 4 || Q === 5 || Q === 8; }
    return {all: all, q: q, pos: pos, deci: deci, name: name, uni: uni, pal: pal, why: why, upper: upper, rightSide: rightSide};
  })();
  // The drawings: forty by Zoltan Dul (MIT; the notice is in data/teeth.json), cut down by src/teeth_cut.py. The project draws the
  // upper right and the lower left only: the lower ones are turned by half a circle, and the other side is the same drawing mirrored
  // across the midline, never between the jaws (its src/anatomy/measured.ts). So the midline lies on the right of the drawing for the
  // patient's right, and on the left for the patient's left, as on a chart read facing the patient.
  var TDRAW = null;
  function toothPic(f) {
    var Q = TN.q(f), tpl = (Q % 2 ? Q : Q - 1) * 10 + TN.pos(f), turn = (Q % 2 ? "" : "scaleX(-1) ") + (TN.upper(f) ? "" : "rotate(180deg)");
    var one = function (k, w) { return TDRAW[k] ? '<span class="tv"><span class="ts ' + w + '" style="transform:' + (turn || "none") + '">' + TDRAW[k] + '</span><small>' + (w === "side" ? "Front view" : "Biting surface") + '</small></span>' : ""; };
    var mid = '<span class="tm"><i></i><small>Midline</small></span>', both = one(tpl, "side") + one(tpl + "_occl", "occ");
    return '<div class="tdraw" dir="ltr" role="img" aria-label="A tooth with its roots pointing ' + (TN.upper(f) ? "up, " : "down, ") + {incisor: "a straight biting edge", canine: "one pointed cusp", premolar: "a narrow crown", molar: "a wide crown"}[toothClass(f)] + ', and the midline on its ' + (TN.rightSide(f) ? "right" : "left") + '.">' + (TN.rightSide(f) ? both + mid : mid + both) + '</div>';
  }
  function toothClass(f) { var p = TN.pos(f); return p <= 2 ? "incisor" : p === 3 ? "canine" : !TN.deci(f) && p <= 5 ? "premolar" : "molar"; }
  function drawWhy(f) {
    var k = toothClass(f), side = TN.rightSide(f) ? "right" : "left";
    return ['Roots point ' + (TN.upper(f) ? 'up: upper.' : 'down: lower.'), 'Midline on the ' + side + ': the patient’s ' + side + '.',
      {incisor: "One root, a straight edge: an incisor.", canine: "One root, one pointed cusp: a canine.", premolar: "Narrow crown, two or three cusps: a premolar.", molar: "Wide crown, several cusps: a molar."}[k]]
      .concat(k === "canine" ? [] : [{incisor: "Central or lateral", premolar: "First or second", molar: TN.deci(f) ? "First or second" : "First, second or third"}[k] + " cannot be told from this drawing; the choices settle it."], ['<b>FDI ' + f + '.</b>']);
  }
  function ruleBox(Q) { return '<div class="explain rule"><b class="rt">The rule</b>' + (Q.draw ? drawWhy(Q.f) : TN.why(Q.f)).map(function (l) { return '<p>' + l + '</p>'; }).join("") + '</div>'; }
  function drawQ(f) {        // the wrong choices never include a second tooth of the same group on the same side, which one drawing alone could not settle
    var same = TN.all.filter(function (x) { return x !== f && TN.pos(x) === TN.pos(f) && TN.deci(x) === TN.deci(f); });
    var near = TN.all.filter(function (x) { return TN.q(x) === TN.q(f) && toothClass(x) !== toothClass(f); });
    return {f: f, draw: 1, stem: "Which " + (TN.deci(f) ? "deciduous" : "permanent") + " tooth is this?", right: TN.name(f), opts: shuffle([f].concat(shuffle(same).slice(0, 2), shuffle(near).slice(0, 1))).map(function (x) { return {f: x, text: TN.name(x)}; })};
  }
  function toothQ(f, form) {
    if (form.from === "draw") return drawQ(f);
    // wrong choices that teach: the same tooth on another side, and a neighbour on the same side
    var same = TN.all.filter(function (x) { return x !== f && TN.pos(x) === TN.pos(f) && TN.deci(x) === TN.deci(f); });
    var near = TN.all.filter(function (x) { return x !== f && TN.q(x) === TN.q(f) && Math.abs(TN.pos(x) - TN.pos(f)) <= 2; });
    var wrong = shuffle(same).slice(0, 2).concat(shuffle(near).slice(0, 1)), val = {fdi: String, name: TN.name, uni: TN.uni, pal: TN.pal}[form.to];
    var stem = form.from === "name" ? "What is the " + {fdi: "FDI (two digit) number", uni: "Universal number or letter", pal: "Palmer notation"}[form.to] + " of the " + TN.name(f).toLowerCase() + "?"
      : form.from === "fdi" ? (form.to === "name" ? "Which tooth is FDI " + f + "?" : "FDI " + f + " in the " + (form.to === "uni" ? "Universal system" : "Palmer notation") + " is:")
      : "Universal " + TN.uni(f) + (form.to === "name" ? " is which tooth?" : " in the FDI system is:");
    return {f: f, stem: stem, right: val(f), opts: shuffle([f].concat(wrong)).map(function (x) { return {f: x, text: val(x)}; })};
  }
  function showTeeth() {
    V.innerHTML = '<p class="empty">Gathering…</p>'; var here = location.hash;
    if (TDRAW) return teethDrill();
    getJSON("data/teeth.json").then(function (d) { TDRAW = d.svg; }, function () {}).then(function () { if (location.hash === here) teethDrill(); });     // no drawings, no drawing questions: the rest stands
  }
  function egSwitch() { return '<button class="tbtn" id="eg" lang="ar-EG" aria-pressed="' + !!S.eg + '">بالمصري</button>'; }
  function setBar(i, n) { return '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + i + '"><i style="width:' + Math.round(100 * i / n) + '%"></i></div>'; }
  function teethDrill() {
    var FORMS = [{from: "name", to: "fdi"}, {from: "fdi", to: "name"}, {from: "fdi", to: "uni"}, {from: "uni", to: "fdi"}, {from: "name", to: "pal"}, {from: "uni", to: "name"}, {from: "name", to: "uni"}];
    if (TDRAW) { FORMS.unshift({from: "draw"}); FORMS.splice(4, 0, {from: "draw"}); }       // three of the ten
    var qs = shuffle(TN.all.slice()).slice(0, 10).map(function (f, i) { return toothQ(f, FORMS[i % FORMS.length]); }), i = 0, ok = 0, missed = [], home = live("hdent") ? "#c/hdent/learn" : "#home";
    function draw() {
      if (i >= qs.length) {
        document.body.classList.remove("sitting");
        V.innerHTML = '<a href="#home" class="pill">Home</a><h1>Tooth numbers</h1><p class="verdict ' + (missed.length ? "notyet" : "ok") + '">Right ' + ok + '. Not yet ' + missed.length + '.</p>' +
          (missed.length ? '<h2>Not yet</h2>' + missed.map(function (m) { return '<div class="rev"><b>' + esc(m.stem) + '</b>' + (m.draw ? toothPic(m.f) : "") + '<p class="lead">' + esc(m.right) + '</p>' + ruleBox(m) + '</div>'; }).join("") : "") +
          '<div class="actions"><a class="btn" href="#teeth" id="tnagain">Ten more</a>' + (live("hdent") ? '<a class="btn ghost" href="#c/hdent/learn">Human Dentition</a>' : "") + '</div>';
        V.querySelector("#tnagain").onclick = function (e) { e.preventDefault(); showTeeth(); };
        return;
      }
      var Q = qs[i];
      V.innerHTML = '<div class="status"><a class="tbtn" href="' + home + '">Close</a><span class="count">' + (i + 1) + ' of ' + qs.length + '</span>' + egSwitch() + '</div>' + setBar(i, qs.length) + '<div class="q"><div class="meta"><span>Tooth numbers</span></div><h3>' + esc(Q.stem) + '</h3>' + (Q.draw ? toothPic(Q.f) + '<p class="lead">Drawn as on a dental chart, with the inside of the tooth showing. The dotted line is the midline.</p>' : "") + '<div class="opts">' +
        Q.opts.map(function (o, k) { return '<button class="opt" data-k="' + k + '">' + esc(o.text) + '</button>'; }).join("") + '</div><div id="tnafter"></div></div>';
      var eb = V.querySelector("#eg"); eb.onclick = function () { S.eg = S.eg ? 0 : 1; save(); eb.setAttribute("aria-pressed", !!S.eg); egAll(); };
      V.querySelectorAll(".opt").forEach(function (b) {
        b.onclick = function () {
          var pick = Q.opts[+b.dataset.k], right = pick.f === Q.f;
          lock(V, function (x) { return Q.opts[+x.dataset.k].f === Q.f; }, b);
          if (right) ok++; else missed.push(Q);
          var near = right ? "" : TN.pos(pick.f) === TN.pos(Q.f) ? (TN.upper(pick.f) !== TN.upper(Q.f) ? (TN.rightSide(pick.f) !== TN.rightSide(Q.f) ? "The same tooth, but in the other jaw and on the other side." : "The same tooth, but in the other jaw.") : "The same tooth, but on the other side.") : TN.q(pick.f) === TN.q(Q.f) ? "The correct quadrant, but another tooth." : "";
          V.querySelector("#tnafter").innerHTML = '<p class="verdict ' + (right ? "ok" : "notyet") + '">' + (right ? "Right." : "Not yet.") + '</p>' + (near ? '<p class="think">' + near + '</p>' : "") + ruleBox(Q);
          V.querySelector(".q").insertAdjacentHTML("beforeend", '<div class="dock"><button class="btn" id="tnnext">' + (i + 1 < qs.length ? "Next" : "See how it went") + '</button></div>');
          V.querySelector("#tnnext").onclick = function () { i++; draw(); window.scrollTo(0, 0); };
        };
      });
    }
    document.body.classList.add("sitting"); draw();
  }


  // ------------------------------------------------------------- tonight (the eve of an exam)
  // After Mnemosyne's cramming scheduler (deadapps.md, top ten 1): what she has missed in this course, most often missed
  // first, each once; then only the wrong ones, until none is left. Nothing is recorded, so tomorrow's returns and the
  // memory estimate stand exactly as they were. With too few misses it is filled with what is least likely to last.
  function showTonight(cid) {
    if (!live(cid)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Gathering…</p>';
    course(cid).then(function (C) {
      var pool = C.items.filter(function (it) { return S.r[it.id] && it.t !== "case"; });
      var q = pool.filter(function (it) { return S.r[it.id][1] > 0; }).sort(function (a, b) { return S.r[b.id][1] - S.r[a.id][1]; }).slice(0, 40);
      if (q.length < 20) forecast(pool, dayNo() + 1).rows.forEach(function (x) { if (q.length < 20 && q.indexOf(x.it) < 0) q.push(x.it); });
      if (q.length < 20) pool.forEach(function (it) { if (q.length < 20 && q.indexOf(it) < 0) q.push(it); });      // answers with no date (a record from the first Ders) still fill the night
      if (!q.length) { V.innerHTML = '<a href="#home" class="pill">Home</a><h1>One last round</h1><p class="note">You have not started this course yet. Open a lecture first.</p><div class="actions"><a class="btn" href="#c/' + cid + '/learn">' + esc(C.name) + '</a></div>'; return; }
      var first = q.length, round = 1, wrong = [], i = 0, seen = 0;
      document.body.classList.add("sitting");
      function draw() {
        pop.hidden = true;
        if (i >= q.length) {
          if (!wrong.length) {
            document.body.classList.remove("sitting");
            V.innerHTML = '<h1>One last round</h1><p class="verdict ok">None left.</p><p class="lead">' + first + (first === 1 ? " question" : " questions") + ', each answered right at least once. This was extra. Your usual reviews have not changed.</p><div class="actions"><a class="btn" href="#home">Home</a></div>';
            return;
          }
          q = wrong; wrong = []; i = 0; round++;
        }
        var it = q[i];
        V.innerHTML = '<div class="status"><a class="tbtn" href="#home">Close</a><span class="count">' + (round === 1 ? (i + 1) + ' of ' + q.length : q.length - i + ' left') + '</span>' + egSwitch() + '</div>' + setBar(i, q.length) + (round === 1 && i === 0 ? '<p class="setname"><b>One last round</b> · <span>What you missed most, then what you are most likely to forget.</span></p>' : "") + (round > 1 && i === 0 ? '<p class="think">Only the ones you missed.</p>' : "") + '<div class="q tw"></div>';
        var fq = V.querySelector(".q"), eb = V.querySelector("#eg");
        eb.onclick = function () { S.eg = S.eg ? 0 : 1; save(); eb.setAttribute("aria-pressed", !!S.eg); egLine(C, it, fq, !!fq._done); egAll(); };
        render(C, it, fq, false, function (ok) {
          if (!ok) wrong.push(it); fq._done = true;
          egLine(C, it, fq, true); seeUnder(fq);
          fq.insertAdjacentHTML("beforeend", REP + '<div class="dock"><button class="btn" id="tgnext">Next</button></div>');
          fq.querySelector("#tgnext").onclick = function () { i++; draw(); window.scrollTo(0, 0); };
        });
        egLine(C, it, fq, false);
      }
      draw();
    }, function () { location.hash = "#home"; });
  }

})();
