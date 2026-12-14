(function () {
  "use strict";
  var V = document.getElementById("view");
  var CAT = null, DATA = {}, ALL = null;
  var KEY = "ders_hub_v1";
  var S = load();

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  S.r = S.r || {}; S.flag = S.flag || {}; S.last = S.last || null; S.year = S.year || 2;
  S.streak = S.streak || 0; S.day = S.day || null; S.warm = S.warm || null;
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function yesterday() { var d = new Date(Date.now() - 864e5); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function touchDay() { var t = today(); if (S.day === t) return; S.streak = (S.day === yesterday()) ? S.streak + 1 : 1; S.day = t; save(); }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function style(id) { return (window.COURSE_STYLE || {})[id] || {c: "#5E676B", k: "··"}; }
  function getJSON(u) { if (window.__DATA && window.__DATA[u]) return Promise.resolve(window.__DATA[u]); return fetch(u, {cache: "no-cache"}).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  function catalog() { return CAT ? Promise.resolve(CAT) : getJSON("data/catalog.json").then(function (c) { CAT = c; return c; }); }
  function course(id) { return DATA[id] ? Promise.resolve(DATA[id]) : getJSON("data/" + id + ".json").then(function (c) { fixImgs(c); DATA[id] = c; return c; }); }
  // The preview edition carries its pictures inside the course file (c.imgs); swap the paths for them once.
  function fixImgs(c) {
    if (!c.imgs) return;
    c.items.forEach(function (it) { if (it.img && c.imgs[it.img]) it.img = c.imgs[it.img]; });
    c.lectures.forEach(function (L) { L.learn = L.learn.replace(/src="(img\/[^"]+)"/g, function (m, p) { return 'src="' + (c.imgs[p] || p) + '"'; }); });
  }
  function live(id) { return CAT && CAT.some(function (c) { return c.id === id; }); }
  function mark(id, ok) { touchDay(); var r = S.r[id] || [0, 0]; r[ok ? 0 : 1]++; r[2] = ok ? 1 : 0; S.r[id] = r; save(); }
  function missed(it) { var r = S.r[it.id]; return (r && r[2] === 0) || S.flag[it.id]; }
  function lecName(C, id) { var L = C.lectures.find(function (l) { return l.id === id; }); return L ? L.name : id; }

  // ------------------------------------------------------------- answer marker
  var GREEK = {"α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "µ": "micro", "μ": "micro", "°": " ", "¾": " 3 4 "};
  function norm(s) {
    s = String(s).toLowerCase().replace(/[αβγδµμ°¾]/g, function (c) { return " " + GREEK[c] + " "; });
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(\d)([a-z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2")
      .replace(/[^a-z0-9]+/g, " ").replace(/\b(the|a|an|of|and)\b/g, " ").replace(/\s+/g, " ").trim();
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var d = []; for (var i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (var j = 1; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function judge(input, accepted) {
    var x = norm(input); if (!x) return false;
    return accepted.split("|").some(function (a) {
      a = norm(a); if (!a) return false;
      if (x === a) return true;
      var tol = /\d/.test(a) ? 0 : a.length > 12 ? 2 : a.length > 5 ? 1 : 0;
      if (tol && lev(x, a) <= tol) return true;
      var xs = " " + x + " ";
      if (xs.indexOf(" " + a + " ") >= 0) {
        var extra = x.split(" ").length - a.split(" ").length;
        return extra <= 6 && !/\b(non|not|no|without|never)\b/.test(xs.replace(" " + a + " ", " "));
      }
      return false;
    });
  }

  if (location.search === "?test") window.__hub = {judge: judge, norm: norm};

  // ------------------------------------------------------------------- routes
  window.addEventListener("hashchange", route);
  catalog().then(route).catch(function () { V.innerHTML = '<p class="empty">The course list did not load. Check your connection and reload.</p>'; });

  function route() {
    var h = (location.hash || "#home").slice(1).split("/");
    window.scrollTo(0, 0);
    if (h[0] === "c" && h[1]) return showCourse(h[1], h[2] || "learn", h[3]);
    if (h[0] === "find") return showSearch(decodeURIComponent(h[1] || ""));
    if (h[0] === "warmup") return showWarmup();
    return showHome();
  }

  // --------------------------------------------------------------------- home
  function showHome() {
    var Y = window.YEARS, y = Y.find(function (x) { return x.n === S.year; }) || Y[1];
    var warmedToday = S.warm === today();
    var streakLine = S.streak > 0 ? '<p class="lead" style="margin-bottom:10px">' + (S.day === today() ? "Studied today. " : "") + '🔥 ' + S.streak + ' day' + (S.streak === 1 ? "" : "s") + ' in a row.</p>' : "";
    var html = '<h1>Study every course, one way.</h1><p class="lead">Pick your year and course. Every course has the same four tabs: Learn, Practise, Exam, My mistakes.</p>' + streakLine +
      '<div class="today"><div><b>' + (warmedToday ? "Warmup done" : "Daily warmup") + '</b><br><small>' + (warmedToday ? "Come back tomorrow to keep your streak." : "Ten quick questions from what you have studied.") + '</small></div><a class="btn" href="#warmup">' + (warmedToday ? "Again" : "Start") + '</a></div>';
    if (S.last && live(S.last.c)) {
      var lc = CAT.find(function (c) { return c.id === S.last.c; });
      html += '<div class="today"><div><b>Pick up where you left off</b><br><small>' + esc(lc.name) + '</small></div><a class="btn" href="#c/' + lc.id + '/' + (S.last.t || "learn") + '">Continue</a></div>';
    }
    html += '<div class="chips" role="tablist">' + Y.map(function (x) {
      return '<button class="chip" data-year="' + x.n + '" aria-pressed="' + (x.n === y.n) + '">Year ' + x.n + '</button>';
    }).join("") + '</div><div class="grid">';
    html += y.courses.map(function (c) {
      var on = live(c[0]), st = style(c[0]), cat = on && CAT.find(function (k) { return k.id === c[0]; });
      var n = cat ? Object.keys(cat.counts).reduce(function (s, k) { return s + cat.counts[k]; }, 0) : 0;
      return (on ? '<a class="course" href="#c/' + c[0] + '/learn">' : '<div class="course off">') +
        '<span class="mark" style="background:' + (on ? st.c : "#9AA4A8") + '">' + esc(on ? st.k : c[1].slice(0, 2)) + '</span>' +
        '<span><b>' + esc(c[1]) + '</b><small>' + esc(c[2]) + ' · ' + (on ? n + " questions and cards" : "Coming: send your lecture files") + '</small></span>' +
        (on ? '</a>' : '</div>');
    }).join("") + '</div>';
    V.innerHTML = html;
    V.querySelectorAll("[data-year]").forEach(function (b) { b.onclick = function () { S.year = +b.dataset.year; save(); showHome(); }; });
  }

  // ----------------------------------------------------------------- warmup
  function showWarmup() {
    V.innerHTML = '<p class="empty">Gathering your warmup…</p>';
    // Courses the student has studied; else every live course in their year.
    var touched = {};
    Object.keys(S.r).forEach(function (id) { touched[id] = 1; });
    var ids = CAT.map(function (c) { return c.id; });
    Promise.all(ids.map(function (id) { return course(id).then(function (c) { return c; }, function () { return null; }); })).then(function (list) {
      var mix = [], lects = [];
      list.filter(Boolean).forEach(function (C) {
        var used = C.items.some(function (it) { return S.r[it.id] || S.flag[it.id]; });
        var pool = used ? C.items : (C.id === CAT[0].id ? C.items : []);
        C.lectures.forEach(function (L) { lects.push({id: C.id + "/" + L.id, name: C.name + " · " + L.name}); });
        pool.forEach(function (it) {
          var copy = {}; for (var k in it) copy[k] = it[k];
          copy.lec = C.id + "/" + it.lec; mix.push(copy);
        });
      });
      if (!mix.length) list.filter(Boolean).forEach(function (C) {
        C.items.forEach(function (it) { var copy = {}; for (var k in it) copy[k] = it[k]; copy.lec = C.id + "/" + it.lec; mix.push(copy); });
      });
      var miss = shuffle(mix.filter(missed)), rest = shuffle(mix.filter(function (x) { return !missed(x); }));
      var pick = miss.slice(0, 4).concat(rest).slice(0, 10);
      var W = {id: "warmup", name: "Daily warmup", lectures: lects, items: mix};
      V.innerHTML = '<a href="#home" class="pill">← Home</a><div class="banner" style="background:#0F2A2E;margin-top:10px"><h1>Daily warmup</h1><p>Ten questions from across your courses.</p></div><section id="pane"></section>';
      document.documentElement.style.setProperty("--acc", "#1F6F78");
      run(W, document.getElementById("pane"), pick, false, function () { S.warm = today(); save(); location.hash = "#home"; });
    });
  }

  // ------------------------------------------------------------------- course
  var TABS = [["learn", "Learn"], ["practise", "Practise"], ["exam", "Exam"], ["mistakes", "My mistakes"]];
  function showCourse(id, tab, arg) {
    if (!live(id)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Loading…</p>';
    course(id).then(function (C) {
      S.last = {c: id, t: tab}; save();
      var st = style(id);
      document.documentElement.style.setProperty("--acc", st.c);
      var head = '<a href="#home" class="pill">← All courses</a><div class="banner" style="background:' + st.c + ';margin-top:10px"><h1>' + esc(C.name) +
        '</h1><p>' + C.lectures.length + ' lectures and practical sections</p></div><nav class="tabs" role="tablist">' +
        TABS.map(function (t) { return '<a class="tab" role="tab" href="#c/' + id + '/' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</a>'; }).join("") +
        '</nav><section id="pane"></section>';
      V.innerHTML = head;
      var P = document.getElementById("pane");
      ({learn: learnTab, practise: practiseTab, exam: examTab, mistakes: mistakesTab}[tab] || learnTab)(C, P, arg);
    });
  }

  function lecRow(C, L, href, extra) {
    return '<a class="row" href="' + href + '"><span><b>' + esc(L.name) + '</b><br><small>' + (L.kind === "practical" ? "Practical" : "Theory") +
      ' · ' + (extra || (L.n + " items")) + '</small></span><span class="pill">' + (L.learn ? "Read" : "Notes to come") + '</span></a>';
  }

  function learnTab(C, P, lec) {
    if (lec) {
      var L = C.lectures.find(function (l) { return l.id === lec; });
      if (!L) { location.hash = "#c/" + C.id + "/learn"; return; }
      var eg = C.ar && C.ar[L.id] ? '<div class="eg"><button class="egbtn" type="button" aria-expanded="false"><span>بالمصري</span><span aria-hidden="true">؟</span></button><div class="egpanel" dir="rtl" lang="ar-EG" hidden>' + C.ar[L.id] + '</div></div>' : "";
      P.innerHTML = '<a class="pill" href="#c/' + C.id + '/learn">← All lectures</a><h2>' + esc(L.name) + '</h2>' + eg +
        '<div class="learn">' + (L.learn || '<p class="empty">The explained notes for this lecture are being written. Practise it now, and every answer comes with its explanation.</p>') + '</div>' +
        '<div class="actions"><a class="btn" href="#c/' + C.id + '/practise/' + L.id + '">Practise this lecture</a></div>';
      var lb = P.querySelector(".egbtn");
      if (lb) lb.onclick = function () { var pp = P.querySelector(".egpanel"); var open = pp.hidden; pp.hidden = !open; lb.setAttribute("aria-expanded", open ? "true" : "false"); };
      return;
    }
    var groups = [["theory", "Lectures"], ["practical", "Practical"]];
    P.innerHTML = '<p class="lead">Read a lecture, then practise it. The notes follow your lecture slides.</p>' + groups.map(function (g) {
      var ls = C.lectures.filter(function (l) { return l.kind === g[0]; });
      return ls.length ? '<h2>' + g[1] + '</h2><div class="list">' + ls.map(function (L) { return lecRow(C, L, "#c/" + C.id + "/learn/" + L.id); }).join("") + '</div>' : "";
    }).join("");
  }

  // ----------------------------------------------------------------- practise
  var TYPES = [["all", "Everything"], ["mcq", "Multiple choice"], ["tf", "True or false"], ["tf1", "True or false (exam style)"], ["blank", "Fill the blank"], ["pic", "Pictures"], ["recall", "Write it out"], ["card", "Cards"], ["case", "Cases"]];
  function practiseTab(C, P, lec) {
    var pickL = lec ? [lec] : [], pickT = "all";
    function pool() {
      return C.items.filter(function (it) {
        return (!pickL.length || pickL.indexOf(it.lec) >= 0) && (pickT === "all" || it.t === pickT);
      });
    }
    function draw() {
      var n = pool().length, have = {};
      C.items.forEach(function (it) { have[it.t] = 1; });
      P.innerHTML = '<p class="lead">Choose what to practise. Every answer shows why it is right, and why the others are wrong where we have it.</p>' +
        '<h2>Lectures</h2><div class="chips">' + '<button class="chip" data-l="" aria-pressed="' + !pickL.length + '">All</button>' +
        C.lectures.map(function (L) { return '<button class="chip" data-l="' + L.id + '" aria-pressed="' + (pickL.indexOf(L.id) >= 0) + '">' + esc(L.name) + '</button>'; }).join("") +
        '</div><h2>Question type</h2><div class="chips">' + TYPES.filter(function (t) { return t[0] === "all" || have[t[0]]; }).map(function (t) {
          return '<button class="chip" data-t="' + t[0] + '" aria-pressed="' + (pickT === t[0]) + '">' + t[1] + '</button>';
        }).join("") + '</div><button class="btn wide" id="go"' + (n ? "" : " disabled") + '>Start ' + Math.min(10, n) + ' questions</button><p class="lead" style="margin-top:8px">' + n + ' in this selection.</p>';
      P.querySelectorAll("[data-l]").forEach(function (b) {
        b.onclick = function () {
          var l = b.dataset.l;
          if (!l) pickL = []; else { var i = pickL.indexOf(l); if (i >= 0) pickL.splice(i, 1); else pickL.push(l); }
          draw();
        };
      });
      P.querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { pickT = b.dataset.t; draw(); }; });
      P.querySelector("#go").onclick = function () {
        var p = pool(), miss = shuffle(p.filter(missed)), rest = shuffle(p.filter(function (x) { return !missed(x); }));
        run(C, P, miss.slice(0, 4).concat(rest).slice(0, 10), false, draw);
      };
    }
    draw();
  }

  // --------------------------------------------------------- Egyptian help
  function egText(C, it) {
    if (!C || !C.ar) return "";
    return C.ar[it.top] || C.ar[it.lec] || "";
  }
  function egHelp(C, it, host) {
    var t = egText(C, it);
    if (!t || !host) return;
    var w = document.createElement("div"); w.className = "eg";
    w.innerHTML = '<button class="egbtn" type="button" aria-expanded="false"><span>بالمصري</span><span aria-hidden="true">؟</span></button><div class="egpanel" dir="rtl" lang="ar-EG" hidden>' + t + '</div>';
    host.appendChild(w);
    var b = w.querySelector(".egbtn"), p = w.querySelector(".egpanel");
    b.onclick = function () { var open = p.hidden; p.hidden = !open; b.setAttribute("aria-expanded", open ? "true" : "false"); };
  }

  // ---------------------------------------------------------- question runner
  function run(C, P, items, exam, back) {
    var i = 0, score = 0, log = [], t0 = Date.now();
    function next() {
      if (i >= items.length) return done();
      var it = items[i];
      P.innerHTML = '<div class="bar"><i style="width:' + Math.round(100 * i / items.length) + '%"></i></div><div class="q" id="card"></div>';
      render(C, it, document.getElementById("card"), exam, function (ok) {
        if (ok !== null) { mark(it.id, ok); if (ok) score++; }
        log.push([it, ok]);
        if (exam) { i++; next(); return; }
        var a = document.createElement("div"); a.className = "actions";
        a.innerHTML = '<button class="btn ghost" id="fl">' + (S.flag[it.id] ? "Flagged" : "Flag for review") + '</button><button class="btn" id="nx">' + (i + 1 < items.length ? "Next" : "See how you did") + '</button>';
        document.getElementById("card").appendChild(a);
        a.querySelector("#fl").onclick = function () { S.flag[it.id] = S.flag[it.id] ? 0 : 1; if (!S.flag[it.id]) delete S.flag[it.id]; save(); this.textContent = S.flag[it.id] ? "Flagged" : "Flag for review"; };
        a.querySelector("#nx").onclick = function () { i++; next(); };
        a.querySelector("#nx").focus();
      });
      if (!exam) egHelp(C, it, document.getElementById("card"));
    }
    function done() {
      var marked = log.filter(function (x) { return x[1] !== null; }), byL = {};
      marked.forEach(function (x) { var b = byL[x[0].lec] = byL[x[0].lec] || [0, 0]; b[1]++; if (x[1]) b[0]++; });
      var mins = Math.round((Date.now() - t0) / 60000);
      P.innerHTML = '<div class="q"><h3>' + (exam ? "Exam marked" : "Round done") + ': ' + score + ' of ' + marked.length + '</h3><p class="lead">' + (mins ? mins + " min · " : "") +
        (score === marked.length ? "Every one right." : "The ones you missed are saved in My mistakes.") + '</p>' +
        (exam ? '<h2>By lecture</h2><div class="list">' + Object.keys(byL).map(function (l) {
          var b = byL[l]; return '<a class="row" href="#c/' + C.id + '/learn/' + l + '"><span>' + esc(lecName(C, l)) + '</span><span class="pill">' + b[0] + ' / ' + b[1] + '</span></a>';
        }).join("") + '</div>' : "") +
        (exam ? '<h2>Answers</h2>' + log.map(function (x) { return review(C, x[0], x[1]); }).join("") : "") +
        '<div class="actions"><button class="btn ghost" id="bk">Back</button><button class="btn" id="ag">' + (exam ? "New exam" : "Another round") + '</button></div></div>';
      P.querySelector("#bk").onclick = back;
      P.querySelector("#ag").onclick = function () { exam ? back(true) : run(C, P, shuffle(items), exam, back); };
    }
    next();
  }

  function review(C, it, ok) {
    var q = it.t === "mcq" ? it.q : it.t === "tf" ? (it._shown || it.T) : it.t === "tf1" ? it.s : it.t === "blank" ? (it._ask || it.text.replace(/\{\{[^}]+\}\}/, "_____").replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1")) : it.t === "pic" ? (it._ask || it.ask) : (it.q || it.f || it.title);
    var a = it.t === "mcq" ? it.a : it.t === "tf" ? "True statement: " + it.T : it.t === "tf1" ? (it.v ? "True" : "False. " + (it.fix || "")) : it.t === "blank" ? (it._ans || (it.text.match(/\{\{([^}|]+)/) || ["", ""])[1]).split("|")[0] : it.t === "pic" ? (it._ans || it.names).replace(/^@/, "").split("|")[0] : (it.a || it.b || "");
    return '<div class="row" style="display:block;margin-bottom:8px"><small>' + (ok ? "✓ Right" : "✗ Missed") + ' · ' + esc(lecName(C, it.lec)) + (it.src ? " · " + esc(it.src) : "") +
      '</small><br>' + esc(q) + '<br><b>' + esc(a) + '</b></div>';
  }

  function meta(C, it) {
    return '<div class="meta"><span>' + esc(lecName(C, it.lec)) + '</span><span>' + esc(it.src || "") + '</span></div>';
  }

  function explain(title, body) { return body ? '<div class="explain"><b>' + esc(title) + '</b>' + esc(body) + '</div>' : ""; }

  function render(C, it, el, exam, cb) {
    var h = meta(C, it);
    if (it.t === "mcq") {
      var opts = shuffle([[it.a, 1, ""]].concat(it.o.map(function (o, k) { return [o, 0, (it.why || [])[k] || ""]; })));
      el.innerHTML = h + '<h3>' + esc(it.q) + '</h3>' + opts.map(function (o, k) { return '<button class="opt" data-k="' + k + '">' + esc(o[0]) + '</button>'; }).join("");
      el.querySelectorAll(".opt").forEach(function (b) {
        b.onclick = function () {
          var pick = opts[+b.dataset.k]; if (exam) return cb(!!pick[1]);
          el.querySelectorAll(".opt").forEach(function (x) {
            var o = opts[+x.dataset.k]; x.disabled = true;
            if (o[1]) x.classList.add("ok"); else if (x === b) x.classList.add("bad");
            if (!o[1] && o[2]) x.insertAdjacentHTML("beforeend", '<span class="why">Why not: ' + esc(o[2]) + '</span>');
          });
          el.insertAdjacentHTML("beforeend", explain(pick[1] ? "Right. Why:" : "The answer: " + it.a + ". Why:", it.ex));
          cb(!!pick[1]);
        };
      });
    } else if (it.t === "tf") {
      var truth = Math.random() < .5; it._shown = truth ? it.T : it.F;
      el.innerHTML = h + '<h3>' + esc(it._shown) + '</h3><button class="opt" data-v="1">True</button><button class="opt" data-v="0">False</button>';
      el.querySelectorAll(".opt").forEach(function (b) {
        b.onclick = function () {
          var ok = (b.dataset.v === "1") === truth; if (exam) return cb(ok);
          el.querySelectorAll(".opt").forEach(function (x) { x.disabled = true; if ((x.dataset.v === "1") === truth) x.classList.add("ok"); else if (x === b) x.classList.add("bad"); });
          el.insertAdjacentHTML("beforeend", explain(truth ? "It is true." : "It is false. The true version:", truth ? "" : it.T) || '<div class="explain"><b>It is true.</b></div>');
          cb(ok);
        };
      });
    } else if (it.t === "tf1") {
      it._shown = it.s;
      el.innerHTML = h + '<h3>' + esc(it.s) + '</h3><button class="opt" data-v="1">True</button><button class="opt" data-v="0">False</button>';
      el.querySelectorAll(".opt").forEach(function (b) {
        b.onclick = function () {
          var ok = (b.dataset.v === "1") === it.v; if (exam) return cb(ok);
          el.querySelectorAll(".opt").forEach(function (x) { x.disabled = true; if ((x.dataset.v === "1") === it.v) x.classList.add("ok"); else if (x === b) x.classList.add("bad"); });
          el.insertAdjacentHTML("beforeend", '<div class="explain"><b>' + (it.v ? "It is true." : "It is false.") + '</b>' + esc(it.fix || "") + '</div>');
          cb(ok);
        };
      });
    } else if (it.t === "blank") {
      var parts = [], re = /\{\{([^}]+)\}\}/g, m, last = 0;
      while ((m = re.exec(it.text))) { parts.push([it.text.slice(last, m.index), m[1]]); last = re.lastIndex; }
      var tail = it.text.slice(last), ask = Math.floor(Math.random() * parts.length);
      it._ans = parts[ask][1];
      it._ask = parts.map(function (p, k) { return p[0] + (k === ask ? "_____" : p[1].split("|")[0]); }).join("") + tail;
      var sent = parts.map(function (p, k) {
        return esc(p[0]) + (k === ask ? '<input class="ans" id="ans" style="display:inline-block;width:auto;min-width:9em;padding:6px 10px;margin:2px 0" autocomplete="off" autocapitalize="off" aria-label="Missing word">' : "<b>" + esc(p[1].split("|")[0]) + "</b>");
      }).join("") + esc(tail);
      el.innerHTML = h + (it.img ? '<img src="' + esc(it.img) + '" alt="Picture from the practical files">' : "") + '<h3 style="font-weight:500">' + sent + '</h3>' +
        '<div class="actions"><button class="btn ghost" id="show">Show answer</button><button class="btn" id="chk">Check</button></div>';
      var bi = el.querySelector("#ans");
      var fin = function (given) {
        var ok = given && judge(bi.value, it._ans); if (exam) return cb(!!ok);
        bi.disabled = true; el.querySelector(".actions").remove();
        el.insertAdjacentHTML("beforeend", '<p class="verdict ' + (ok ? "ok" : "bad") + '">' + (ok ? "Right." : "The answer: " + esc(it._ans.split("|")[0])) + '</p>' +
          '<div class="explain"><b>The full line</b>' + esc(it.text.replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1")) + (it.note ? "<br><small>" + esc(it.note) + "</small>" : "") + '</div>');
        cb(!!ok);
      };
      el.querySelector("#chk").onclick = function () { fin(true); };
      el.querySelector("#show").onclick = function () { fin(false); };
      bi.onkeydown = function (e) { if (e.key === "Enter") fin(true); };
      if (!exam) setTimeout(function () { bi.focus(); }, 50);
    } else if (it.t === "pic") {
      var pool = [[it.ask, it.names]].concat(it.qs || []).filter(function (q) { return q[1].charAt(0) !== "@" || !exam; });
      var q = pool[Math.floor(Math.random() * pool.length)], model = q[1].charAt(0) === "@";
      it._ask = q[0]; it._ans = model ? q[1].slice(1) : q[1];
      el.innerHTML = h + '<img src="' + esc(it.img) + '" alt="Picture from the practical files">' + '<h3>' + esc(q[0]) + '</h3>' +
        (model ? '<p class="lead">Say your answer out loud, then turn it over.</p><button class="btn wide" id="turn">Show the answer</button>'
               : '<input class="ans" id="ans" autocomplete="off" autocapitalize="off" placeholder="Type your answer"><div class="actions"><button class="btn ghost" id="show">Show answer</button><button class="btn" id="chk">Check</button></div>');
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
          var ok = given && judge(inp.value, it._ans); if (exam) return cb(!!ok);
          inp.disabled = true; el.querySelector(".actions").remove();
          el.insertAdjacentHTML("beforeend", '<p class="verdict ' + (ok ? "ok" : "bad") + '">' + (ok ? "Right." : "The answer: " + esc(it._ans.split("|")[0])) + '</p>' + facts);
          cb(!!ok);
        };
        el.querySelector("#chk").onclick = function () { finish(true); };
        el.querySelector("#show").onclick = function () { finish(false); };
        inp.onkeydown = function (e) { if (e.key === "Enter") finish(true); };
        if (!exam) setTimeout(function () { inp.focus(); }, 50);
      }
    } else if (it.t === "card" || it.t === "recall") {
      var front = it.t === "card" ? it.f : it.q, back = it.t === "card" ? it.b : it.a;
      el.innerHTML = h + '<h3>' + esc(front) + '</h3>' + (it.t === "recall" ? '<textarea class="ans" id="ans" rows="4" placeholder="Write what you remember"></textarea>' : '<p class="lead">Answer in your head, then turn it over.</p>') +
        '<button class="btn wide" id="turn" style="margin-top:10px">Show the answer</button>';
      el.querySelector("#turn").onclick = function () {
        this.remove();
        var found = "";
        if (it.t === "recall" && it.keys && it.keys.length) {
          var txt = norm(el.querySelector("#ans").value);
          var got = it.keys.filter(function (k) { return k.split("|").some(function (w) { return txt.indexOf(norm(w)) >= 0; }); });
          found = '<p class="lead">You named ' + got.length + ' of ' + it.keys.length + ' key points.</p>';
        }
        el.insertAdjacentHTML("beforeend", found + explain("Answer", back) + '<div class="actions"><button class="btn ghost" id="no">Not yet</button><button class="btn" id="yes">I had it</button></div>');
        el.querySelector("#no").onclick = function () { this.parentNode.remove(); cb(false); };
        el.querySelector("#yes").onclick = function () { this.parentNode.remove(); cb(true); };
      };
    } else if (it.t === "case") {
      var k = 0, right = 0;
      var step = function () {
        if (k >= it.steps.length) { el.insertAdjacentHTML("beforeend", '<p class="verdict ok">Case done: ' + right + ' of ' + it.steps.length + '</p>'); return cb(right === it.steps.length); }
        var s = it.steps[k], o = shuffle([[s[1], 1]].concat(s[2].map(function (w) { return [w, 0]; })));
        var box = document.createElement("div"); box.style.marginTop = "12px";
        box.innerHTML = '<h3>' + esc(s[0]) + '</h3>' + o.map(function (x, j) { return '<button class="opt" data-j="' + j + '">' + esc(x[0]) + '</button>'; }).join("");
        el.appendChild(box);
        box.querySelectorAll(".opt").forEach(function (b) {
          b.onclick = function () {
            var p = o[+b.dataset.j]; if (p[1]) right++;
            box.querySelectorAll(".opt").forEach(function (x) { x.disabled = true; if (o[+x.dataset.j][1]) x.classList.add("ok"); else if (x === b) x.classList.add("bad"); });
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
  function examTab(C, P) {
    var hasPic = C.items.some(function (it) { return /^P-/.test(it.lec); });
    function intro() {
      P.innerHTML = '<p class="lead">Twenty questions from every lecture, no help until the end. Then a report by lecture shows what to read again.</p><div class="list">' +
        '<button class="row" data-k="theory"><span><b>Theory exam</b><br><small>Multiple choice and true or false · 20 questions</small></span><span class="pill">Start</span></button>' +
        (hasPic ? '<button class="row" data-k="practical"><span><b>Practical exam</b><br><small>Pictures, blanks and statements, typed answers · 20 questions</small></span><span class="pill">Start</span></button>' : "") + '</div>';
      P.querySelectorAll("[data-k]").forEach(function (b) {
        b.onclick = function () {
          var prac = b.dataset.k === "practical";
          var pool = C.items.filter(function (it) { return prac ? ((it.t === "pic" && it.names.charAt(0) !== "@") || it.t === "blank" || it.t === "tf1") && /^P-/.test(it.lec) : (it.t === "mcq" || it.t === "tf"); });
          var byL = {}; shuffle(pool).forEach(function (it) { (byL[it.lec] = byL[it.lec] || []).push(it); });
          var out = [], ls = Object.keys(byL);
          while (out.length < 20 && ls.some(function (l) { return byL[l].length; })) ls.forEach(function (l) { if (out.length < 20 && byL[l].length) out.push(byL[l].pop()); });
          run(C, P, shuffle(out), true, intro);
        };
      });
    }
    intro();
  }

  // ----------------------------------------------------------------- mistakes
  function mistakesTab(C, P) {
    var list = C.items.filter(missed);
    if (!list.length) { P.innerHTML = '<p class="empty">Nothing here yet. Questions you miss or flag will wait here for you.</p>'; return; }
    P.innerHTML = '<p class="lead">' + list.length + ' questions you missed or flagged. Get one right and it leaves the list.</p><button class="btn wide" id="go">Redo ' + Math.min(10, list.length) + ' of them</button><h2>The list</h2>' +
      list.slice(0, 60).map(function (it) { return review(C, it, false); }).join("");
    P.querySelector("#go").onclick = function () { run(C, P, shuffle(list).slice(0, 10), false, function () { mistakesTab(C, P); }); };
  }

  // ------------------------------------------------------------------- search
  var qi = document.getElementById("q"), timer;
  qi.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { location.hash = "#find/" + encodeURIComponent(qi.value.trim()); }, 250); });
  function showSearch(term) {
    if (qi.value !== term) qi.value = term;
    if (term.length < 3) { V.innerHTML = '<p class="empty">Type at least three letters to search every course.</p>'; return; }
    V.innerHTML = '<p class="empty">Searching…</p>';
    Promise.all(CAT.map(function (c) { return course(c.id); })).then(function (cs) {
      var t = norm(term), hits = [];
      cs.forEach(function (C) {
        C.lectures.forEach(function (L) {
          if (norm(L.name).indexOf(t) >= 0 || (L.learn && norm(L.learn.replace(/<[^>]+>/g, " ")).indexOf(t) >= 0))
            hits.push('<a class="hit" href="#c/' + C.id + '/learn/' + L.id + '"><b>' + esc(L.name) + '</b><small>' + esc(C.name) + ' · notes</small></a>');
        });
        C.items.forEach(function (it) {
          var text = it.q || it.f || it.T || it.s || it.ask || it.title || (it.text || "").replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1"), ans = it.a || it.b || it.names || "";
          if (hits.length < 80 && norm(text + " " + ans).indexOf(t) >= 0)
            hits.push('<a class="hit" href="#c/' + C.id + '/learn/' + it.lec + '">' + esc(text) + '<small>' + esc(C.name) + ' · ' + esc(lecName(C, it.lec)) + '</small></a>');
        });
      });
      V.innerHTML = '<h1>“' + esc(term) + '”</h1><p class="lead">' + (hits.length ? hits.length + (hits.length >= 80 ? "+" : "") + " results" : "No results.") + '</p>' + hits.join("");
    });
  }
})();
