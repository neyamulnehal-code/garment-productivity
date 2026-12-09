(function () {
  "use strict";
  var S = window.SITE || {};
  var missing = [];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var NS = "http://www.w3.org/2000/svg";

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function sv(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function $(id) { return document.getElementById(id); }
  function num(n, d) { return Number(n).toLocaleString("en-US", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pct(x) { return Math.round(x * 100); }
  function mean(rs) { if (!rs.length) return NaN; var s = 0; rs.forEach(function (r) { s += r.met; }); return s / rs.length; }
  function fail(file, e) {
    missing.push(file + " (" + (e && e.message ? e.message : e) + ")");
    var box = $("err"); box.hidden = false;
    box.textContent = "Could not load: " + missing.join("; ") + ". Copy the notebook output files into docs/data and open the page through a web server.";
  }
  function text(file) {
    return fetch("data/" + file).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .catch(function (e) { fail(file, e); return null; });
  }
  function csv(file) {
    return text(file).then(function (t) { return t == null ? null : Papa.parse(t, { header: true, dynamicTyping: true, skipEmptyLines: true }).data; });
  }
  function icon(id) { var s = sv("svg", { "class": "ic", "aria-hidden": "true" }); s.append(sv("use", { href: "#" + id })); return s; }
  function dlabel(t0, t) { var d = new Date(t0 + t * 864e5); return MON[d.getUTCMonth()] + " " + d.getUTCDate(); }

  // header links
  (function () {
    var links = $("links");
    if (S.name) $("brand").textContent = S.name + ", data analysis project";
    [["Notebook", S.notebook], ["GitHub", S.github]].forEach(function (p) {
      if (!p[1]) return; var a = el("a", "", p[0]); a.href = p[1]; links.append(a);
    });
  })();

  Promise.all([text("findings_3.txt"), csv("site_garment_clean.csv")]).then(function (r) {
    var findings = r[0], raw = r[1];
    if (!raw || !raw.length) return;
    var lines = findings ? findings.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean) : [];
    function tagged(p) { var l = lines.filter(function (x) { return x.indexOf(p) === 0; })[0]; return l ? l.slice(p.length).trim() : ""; }

    var t0 = Infinity;
    raw.forEach(function (x) { var t = Date.parse(String(x.date)); if (t < t0) t0 = t; });
    var DATA = raw.map(function (x) {
      return {
        date: String(x.date), t: Math.round((Date.parse(String(x.date)) - t0) / 864e5),
        dept: String(x.department), team: String(x.team), day: String(x.day), quarter: String(x.quarter),
        target: x.targeted_productivity, actual: x.actual_productivity, gap: x.gap, met: x.met_target ? 1 : 0,
        inc: String(x.incentive_band), incAmt: x.incentive, idle: String(x.any_idle), sty: String(x.style_changes),
        ot: String(x.overtime_band), ts: String(x.team_size_band), otMin: x.over_time, workers: x.no_of_workers,
        idleTime: x.idle_time, idleMen: x.idle_men
      };
    });
    DATA.sort(function (a, b) { return a.t - b.t || (a.dept < b.dept ? -1 : a.dept > b.dept ? 1 : 0) || Number(a.team) - Number(b.team); });
    var maxT = 0; DATA.forEach(function (d) { if (d.t > maxT) maxT = d.t; });
    var ALL = mean(DATA);
    var firstDate = dlabel(t0, 0), lastDate = dlabel(t0, maxT);

    // ---------- hero ----------
    var byDept = {};
    DATA.forEach(function (d) { (byDept[d.dept] = byDept[d.dept] || []).push(d); });
    var misses = DATA.filter(function (d) { return !d.met; }).length;
    var dnames = Object.keys(byDept);
    var worst = dnames.slice().sort(function (a, b) { return mean(byDept[a]) - mean(byDept[b]); })[0];
    var worstMiss = byDept[worst].filter(function (d) { return !d.met; }).length;
    var worstShare = pct(worstMiss / misses);
    var worstOther = byDept[worst].filter(function (d) { return d.inc !== "0) none" || d.idle === "1" || d.sty !== "0"; }).length;
    $("hero-title").textContent = "";
    var hm = el("mark", "", worst.charAt(0).toUpperCase() + worst.slice(1) + " teams");
    $("hero-title").append(hm, document.createTextNode(" account for " + worstShare + "% of missed targets."));
    var other = dnames.filter(function (n) { return n !== worst; })[0];
    $("hero-text").textContent = pct(ALL) + "% of " + num(DATA.length) + " team-days met their productivity target (" + firstDate + " to " + lastDate + ", 2015). " +
      worst.charAt(0).toUpperCase() + worst.slice(1) + " teams met it " + pct(mean(byDept[worst])) + "% of the time and " + other + " teams " + pct(mean(byDept[other])) +
      "%. Only " + worstOther + " of " + num(byDept[worst].length) + " " + worst + " days have an incentive, idle time or a style change recorded, so the page can say much less about why they miss.";
    [[pct(ALL) + "%", "of team-days met target"],
     [num(DATA.length), "team-days in the data"],
     [pct(mean(byDept[other])) + "%", other + " days met target"],
     [pct(mean(byDept[worst])) + "%", worst + " days met target"]].forEach(function (t) {
      var d = el("div", "tile"); d.append(el("b", "", t[0]), el("span", "", t[1])); $("tiles").append(d);
    });

    // ---------- state and filters ----------
    var KEYS = ["dept", "inc", "idle", "sty", "ot", "ts", "day", "team"];
    var st = {}; KEYS.forEach(function (k) { st[k] = "All"; });
    var dmode = "daily";
    var NAMES = {
      dept: function (v) { return v.charAt(0).toUpperCase() + v.slice(1); },
      inc: function (v) { return { "0) none": "No incentive", "1) low": "Low incentive", "2) medium": "Medium incentive", "3) high": "High incentive" }[v] || v; },
      idle: function (v) { return v === "1" ? "Idle time or idle workers" : "No idle time"; },
      sty: function (v) { return v === "0" ? "No style change" : v === "1" ? "1 style change" : "2+ style changes"; },
      ot: function (v) { return v + " overtime"; },
      ts: function (v) { return v + " team size"; },
      day: function (v) { return v; },
      team: function (v) { return "Team " + v; }
    };
    var ORDER = {
      dept: ["sewing", "finishing"],
      inc: ["0) none", "1) low", "2) medium", "3) high"],
      idle: ["0", "1"],
      sty: ["0", "1", "2+"],
      ot: ["Q1 lowest", "Q2", "Q3", "Q4 highest"],
      ts: ["Q1 smallest", "Q2", "Q3", "Q4 largest"],
      day: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
      team: null
    };
    var ICONS = { dept: "i-tee", inc: "i-tag", idle: "i-clock", sty: "i-hanger", ot: "i-moon", ts: "i-people", day: "i-cal" };
    var TITLES = { dept: "Department", inc: "Incentive paid", idle: "Idle time or idle workers", sty: "Style changes that day", ot: "Overtime (quartile)", ts: "Team size (quartile)", day: "Day of week" };
    function levels(k) {
      var seen = {}; DATA.forEach(function (d) { seen[d[k]] = 1; });
      var have = Object.keys(seen);
      if (ORDER[k]) return ORDER[k].filter(function (v) { return seen[v]; });
      return have.sort(function (a, b) { return Number(a) - Number(b); });
    }
    function pass(d, skip) {
      for (var i = 0; i < KEYS.length; i++) { var k = KEYS[i]; if (k !== skip && st[k] !== "All" && d[k] !== st[k]) return false; }
      return true;
    }
    function rowsFor(skip) { return DATA.filter(function (d) { return pass(d, skip); }); }

    var selects = { inc: "f-inc", idle: "f-idle", sty: "f-sty", ot: "f-ot", ts: "f-ts", team: "f-team", day: "f-day" };
    var ALLLAB = { inc: "Any incentive", idle: "Any", sty: "Any", ot: "Any overtime", ts: "Any team size", team: "All teams", day: "Any day" };
    Object.keys(selects).forEach(function (k) {
      var s = $(selects[k]);
      var o = el("option", "", ALLLAB[k]); o.value = "All"; s.append(o);
      levels(k).forEach(function (v) { var op = el("option", "", NAMES[k](v)); op.value = v; s.append(op); });
      s.addEventListener("change", function () { st[k] = s.value; render(); });
    });
    var segBox = $("seg-dept");
    ["All"].concat(levels("dept")).forEach(function (v) {
      var b = el("button", "", v === "All" ? "All" : NAMES.dept(v)); b.type = "button"; b.dataset.v = v;
      b.addEventListener("click", function () { st.dept = v; render(); });
      segBox.append(b);
    });
    function syncControls() {
      Object.keys(selects).forEach(function (k) { $(selects[k]).value = st[k]; });
      Array.prototype.forEach.call(segBox.children, function (b) { b.setAttribute("aria-pressed", b.dataset.v === st.dept ? "true" : "false"); });
    }
    $("reset").addEventListener("click", function () { KEYS.forEach(function (k) { st[k] = "All"; }); render(); });
    $("d-mode").addEventListener("change", function () { dmode = this.value; renderDaily(rowsFor(null)); });

    function csvq(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }
    $("dl").addEventListener("click", function () {
      var rs = rowsFor(null);
      var head = ["date", "department", "team", "day", "quarter", "target", "actual", "gap", "met_target", "incentive", "idle_time", "idle_men", "style_changes", "overtime_minutes", "workers"];
      var out = [head.join(",")];
      rs.forEach(function (d) {
        out.push([d.date, d.dept, d.team, d.day, d.quarter, d.target, d.actual, Number(d.gap).toFixed(3), d.met, d.incAmt, d.idleTime, d.idleMen, d.sty, d.otMin, d.workers].map(csvq).join(","));
      });
      var blob = new Blob([out.join("\n")], { type: "text/csv" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "team-days.csv";
      document.body.append(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });

    // ---------- row of bars ----------
    function barRow(label, rate, n, selected, ref, onclick, ic) {
      var row = el("div", "row" + (n < 20 ? " few" : ""));
      var b = el("button", "lvl", label); b.type = "button"; b.setAttribute("aria-pressed", selected ? "true" : "false");
      b.addEventListener("click", onclick); if (ic) b.prepend(icon(ic));
      var trk = el("div", "trk"); var fill = el("i"); fill.style.width = (rate * 100).toFixed(1) + "%"; trk.append(fill);
      if (ref != null && !isNaN(ref)) { var rf = el("div", "ref"); rf.style.left = (ref * 100).toFixed(1) + "%"; trk.append(rf); }
      row.append(b, trk, el("div", "val", pct(rate) + "%"), el("div", "cnt", n < 20 ? "n=" + n + " few" : "n=" + num(n)));
      return row;
    }

    // ---------- renders ----------
    function renderResult(rows) {
      var n = rows.length, rate = mean(rows);
      var chips = $("chips"); chips.replaceChildren();
      KEYS.forEach(function (k) {
        if (st[k] === "All") return;
        var c = el("button", "chip", NAMES[k](st[k])); c.type = "button"; c.setAttribute("aria-label", "Remove filter " + NAMES[k](st[k]));
        c.addEventListener("click", function () { st[k] = "All"; render(); });
        chips.append(c);
      });
      if (!n) {
        $("tee-fill").style.transform = "scaleY(0)"; $("r-pct").textContent = "0"; $("r-head").textContent = "No team-days match these filters.";
        $("r-sub").textContent = "Loosen a filter to see results."; $("r-split").hidden = true; $("r-warn").hidden = true; return;
      }
      $("r-split").hidden = false;
      $("r-pct").textContent = pct(rate) + "%"; $("tee-fill").style.transform = "scaleY(" + rate.toFixed(3) + ")";
      $("r-head").textContent = "of " + num(n) + " team-days met their target";
      var diff = pct(rate) - pct(ALL);
      var avgGap = rows.reduce(function (s, d) { return s + d.gap; }, 0) / n;
      $("r-sub").textContent = (diff === 0 ? "The same as all team-days" : Math.abs(diff) + " points " + (diff > 0 ? "above" : "below") + " all team-days (" + pct(ALL) + "%)") +
        ". On average, actual productivity was " + (Math.abs(avgGap) < 0.005 ? "about equal to target." : Math.abs(avgGap).toFixed(2) + " " + (avgGap >= 0 ? "above" : "below") + " target.");
      var sp = $("r-split"); sp.replaceChildren();
      var ok = el("i", "ok"), no = el("i", "no"); ok.style.width = (rate * 100) + "%"; no.style.width = ((1 - rate) * 100) + "%"; sp.append(ok, no);
      var w = $("r-warn");
      if (n < 30) { w.hidden = false; w.textContent = "Only " + n + " team-days match. With so few, treat the rate as a hint, not a finding."; } else w.hidden = true;
    }

    function renderFactors() {
      var box = $("factors"); box.replaceChildren();
      Object.keys(TITLES).forEach(function (k) {
        var base = rowsFor(k);
        var g = el("div", "grp"); var gl = el("div", "gl"); gl.append(icon(ICONS[k]), document.createTextNode(TITLES[k])); g.append(gl);
        var ref = mean(base), any = false;
        levels(k).forEach(function (v) {
          var sub = base.filter(function (d) { return d[k] === v; });
          if (!sub.length) return; any = true;
          g.append(barRow(NAMES[k](v), mean(sub), sub.length, st[k] === v, ref, function () { st[k] = st[k] === v ? "All" : v; render(); }));
        });
        if (any) box.append(g);
      });
    }

    function renderTeams() {
      var box = $("teams"); box.replaceChildren();
      var base = rowsFor("team"), by = {};
      base.forEach(function (d) { (by[d.team] = by[d.team] || []).push(d); });
      var arr = Object.keys(by).map(function (t) { return { t: t, r: mean(by[t]), n: by[t].length }; }).sort(function (a, b) { return b.r - a.r; });
      var ref = mean(base);
      if (!arr.length) { box.append(el("p", "small", "No teams match these filters.")); return; }
      var g = el("div", "grp");
      arr.forEach(function (a) {
        g.append(barRow("Team " + a.t, a.r, a.n, st.team === a.t, ref, function () { st.team = st.team === a.t ? "All" : a.t; render(); }, "i-spool"));
      });
      box.append(g);
      if (st.dept === "All") box.append(el("p", "small", "These teams mix both departments. Choose a department above to compare like with like."));
    }

    // day by day line chart
    var dailyState = { pts: [], idx: -1, show: null, timer: null };
    function stopPlay() { if (dailyState.timer) { clearInterval(dailyState.timer); dailyState.timer = null; } var pb = $("d-play"); pb.setAttribute("aria-pressed", "false"); pb.textContent = "Play the days"; }
    $("d-range").addEventListener("input", function () { stopPlay(); if (dailyState.show) dailyState.show(Number(this.value)); });
    $("d-play").addEventListener("click", function () {
      if (dailyState.timer) { stopPlay(); return; }
      var pts = dailyState.pts; if (!pts.length || !dailyState.show) return;
      this.setAttribute("aria-pressed", "true"); this.textContent = "Pause";
      var i = dailyState.idx >= pts.length - 1 ? -1 : dailyState.idx;
      dailyState.timer = setInterval(function () { i++; if (i >= pts.length) { stopPlay(); return; } dailyState.show(i); }, 260);
    });
    function renderDaily(rows) {
      stopPlay(); var box = $("daily"); box.replaceChildren();
      var by = {}; rows.forEach(function (d) { (by[d.t] = by[d.t] || []).push(d); });
      var ts = Object.keys(by).map(Number).sort(function (a, b) { return a - b; });
      var pts = ts.map(function (t) {
        var src;
        if (dmode === "daily") src = by[t];
        else { src = []; for (var k = t - 6; k <= t; k++) if (by[k]) src = src.concat(by[k]); }
        return { t: t, v: mean(src), n: src.length };
      });
      dailyState.pts = pts; dailyState.idx = pts.length - 1;
      $("d-note").textContent = dmode === "daily"
        ? "Each point is one day. Days with few matching team-days jump around, so check the count."
        : "Each point pools the team-days of that day and the six days before it, which smooths the noise.";
      $("d-range").max = Math.max(0, pts.length - 1); $("d-range").disabled = !pts.length;
      if (!pts.length) { $("d-read").textContent = ""; dailyState.show = null; return; }
      var W = 640, H = 250, pl = 44, pr = 12, pt = 12, pb = 28;
      var svg = sv("svg", { viewBox: "0 0 " + W + " " + H, "class": "chart", role: "img", tabindex: "0", "aria-label": "Share of team-days meeting target by day. Use left and right arrow keys to read each day." });
      function X(t) { return pl + (maxT ? t / maxT : 0) * (W - pl - pr); }
      function Y(v) { return pt + (1 - v) * (H - pt - pb); }
      [0, 0.5, 1].forEach(function (v) {
        svg.append(sv("line", { x1: pl, x2: W - pr, y1: Y(v), y2: Y(v), "class": "ax" }));
        var tx = sv("text", { x: pl - 6, y: Y(v) + 4, "text-anchor": "end" }); tx.textContent = pct(v) + "%"; svg.append(tx);
      });
      for (var t = 0; t <= maxT; t += 14) {
        var tt = sv("text", { x: X(t), y: H - 8, "text-anchor": "middle" }); tt.textContent = dlabel(t0, t); svg.append(tt);
      }
      var d = pts.map(function (p, i) { return (i ? "L" : "M") + X(p.t).toFixed(1) + " " + Y(p.v).toFixed(1); }).join(" ");
      svg.append(sv("path", { d: d, "class": "ln" }));
      var guide = sv("line", { "class": "gd", y1: pt, y2: H - pb }), dot = sv("circle", { r: 5, "class": "dot" });
      svg.append(guide, dot);
      function show(i) {
        i = Math.max(0, Math.min(pts.length - 1, i)); dailyState.idx = i; var p = pts[i]; $("d-range").value = i;
        guide.setAttribute("x1", X(p.t)); guide.setAttribute("x2", X(p.t)); dot.setAttribute("cx", X(p.t)); dot.setAttribute("cy", Y(p.v));
        var rd = $("d-read"); rd.replaceChildren();
        rd.append(el("b", "", dlabel(t0, p.t) + ": " + pct(p.v) + "% met target"), document.createTextNode(" (" + (dmode === "daily" ? "" : "window of ") + num(p.n) + " team-days)"));
      }
      svg.addEventListener("pointermove", function (e) {
        var rc = svg.getBoundingClientRect(), x = (e.clientX - rc.left) / rc.width * W, best = 0, bd = 1e9;
        pts.forEach(function (p, i) { var dd = Math.abs(X(p.t) - x); if (dd < bd) { bd = dd; best = i; } });
        show(best);
      });
      svg.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") { show(dailyState.idx - 1); e.preventDefault(); }
        if (e.key === "ArrowRight") { show(dailyState.idx + 1); e.preventDefault(); }
      });
      dailyState.show = show; box.append(svg); show(pts.length - 1);
    }

    // histogram of gap
    var gmin = Infinity, gmax = -Infinity;
    DATA.forEach(function (d) { if (d.gap < gmin) gmin = d.gap; if (d.gap > gmax) gmax = d.gap; });
    var BW = 0.05, b0 = Math.floor(gmin / BW + 1e-9), b1 = Math.floor(gmax / BW + 1e-9), NB = b1 - b0 + 1;
    function renderHist(rows) {
      var box = $("hist"); box.replaceChildren();
      var cnt = []; for (var i = 0; i < NB; i++) cnt.push(0);
      rows.forEach(function (d) { cnt[Math.floor(d.gap / BW + 1e-9) - b0]++; });
      var mx = Math.max.apply(null, cnt.concat([1]));
      var W = 640, H = 232, pl = 12, pr = 12, pt = 10, pb = 46, bw = (W - pl - pr) / NB, base = H - pb;
      var svg = sv("svg", { viewBox: "0 0 " + W + " " + H, "class": "chart", role: "img", "aria-label": "Distribution of actual productivity minus target" });
      cnt.forEach(function (c, i) {
        var h = c / mx * (base - pt), idx = b0 + i, met = idx >= 0;
        var rc = sv("rect", { x: pl + i * bw + 1, y: base - h, width: Math.max(1, bw - 2), height: h, fill: met ? "#3A2BFF" : "#FF5B1F", stroke: "#0B0B1E", "stroke-width": c ? 1.5 : 0 });
        var tl = sv("title", {}); tl.textContent = (idx * BW).toFixed(2) + " to " + ((idx + 1) * BW).toFixed(2) + ": " + c + " team-days"; rc.append(tl);
        svg.append(rc);
      });
      // measuring tape under the bars
      svg.append(sv("rect", { x: pl, y: base + 6, width: W - pl - pr, height: 30, fill: "#FFD84A", stroke: "#0B0B1E", "stroke-width": 2 }));
      for (var j = 0; j <= NB; j++) {
        var tx0 = pl + j * bw, long = ((b0 + j) % 4 === 0);
        svg.append(sv("line", { x1: tx0, x2: tx0, y1: base + 6, y2: base + 6 + (long ? 14 : 7), stroke: "#0B0B1E", "stroke-width": long ? 2 : 1 }));
      }
      var zx = pl + (0 - b0) * bw;
      svg.append(sv("line", { x1: zx, x2: zx, y1: pt, y2: base + 36, "class": "zero" }));
      for (var v = Math.ceil(gmin / 0.2 - 1e-9) * 0.2; v <= gmax; v += 0.2) {
        var x = pl + (v / BW - b0) * bw, tx = sv("text", { x: x, y: base + 31, "text-anchor": "middle" });
        tx.textContent = (Math.abs(v) < 1e-9 ? "0" : (v > 0 ? "+" : "") + v.toFixed(1)); svg.append(tx);
      }
      box.append(svg);
      var rd = $("h-read");
      if (!rows.length) { rd.textContent = ""; return; }
      var gs = rows.map(function (d) { return d.gap; }).sort(function (a, b) { return a - b; }), med = gs[Math.floor(gs.length / 2)];
      rd.textContent = "Middle team-day: actual productivity " + (Math.abs(med) < 0.005 ? "about equal to" : Math.abs(med).toFixed(2) + (med >= 0 ? " above" : " below")) + " target. Orange bars missed it, blue bars met or beat it.";
    }

    // button board and work ticket
    var BC = 44, SP = 14, bsel = -1, bmatch = [];
    function ticket(i) {
      var box = $("ticket"); box.replaceChildren();
      if (i < 0) { box.append(el("h3", "", "Work ticket"), el("p", "small", "No team-day selected. Hover or tap a button on the board.")); return; }
      var d = DATA[i], diff = d.actual - d.target;
      box.append(el("h3", "", "Work ticket"));
      box.append(el("div", "tk-t", dlabel(t0, d.t) + " · " + NAMES.dept(d.dept) + " · Team " + d.team));
      box.append(el("div", "tk-v " + (d.met ? "ok" : "no"), d.met ? "Met target by " + diff.toFixed(2) : "Missed target by " + Math.abs(diff).toFixed(2)));
      var bars = el("div", "tk-b");
      [["Target", d.target, "t"], ["Actual", d.actual, ""]].forEach(function (p) {
        var row = el("div"), tr = el("span"), f = el("i", p[2]); f.style.width = Math.min(100, p[1] / 1.2 * 100) + "%"; tr.append(f);
        row.append(el("b", "", p[0]), tr, el("em", "", p[1].toFixed(2))); row.lastChild.style.fontStyle = "normal"; bars.append(row);
      });
      box.append(bars);
      var ul = el("ul", "tk-l");
      [NAMES.inc(d.inc) + (d.incAmt ? " (" + d.incAmt + ")" : ""),
       d.idle === "1" ? "Idle: " + d.idleTime + " min, " + d.idleMen + " workers" : "No idle time",
       NAMES.sty(d.sty), Math.round(d.otMin / 60 * 10) / 10 + " h overtime", num(d.workers) + " workers on the team"].forEach(function (t) { ul.append(el("li", "", t)); });
      box.append(ul);
    }
    var ring;
    function selectDot(i) {
      bsel = i; ticket(i);
      if (ring) { if (i < 0) ring.setAttribute("r", 0); else { ring.setAttribute("r", 8); ring.setAttribute("cx", (i % BC) * SP + SP / 2); ring.setAttribute("cy", Math.floor(i / BC) * SP + SP / 2 + 2); } }
    }
    function renderBoard() {
      var box = $("board"); box.replaceChildren();
      var rowsN = Math.ceil(DATA.length / BC), W = BC * SP, H = rowsN * SP + 4;
      var svg = sv("svg", { viewBox: "0 0 " + W + " " + H, role: "group", tabindex: "0", "aria-label": "Every team-day as a button. Use left and right arrow keys to move between matching team-days." });
      bmatch = DATA.map(function (d) { return pass(d, null); });
      DATA.forEach(function (d, i) {
        var m = bmatch[i];
        svg.append(sv("circle", { cx: (i % BC) * SP + SP / 2, cy: Math.floor(i / BC) * SP + SP / 2 + 2, r: m ? 5.2 : 3.4, fill: m ? (d.met ? "#3A2BFF" : "#FF5B1F") : "#E3E1F5", stroke: m ? "#0B0B1E" : "none", "stroke-width": 1.3 }));
      });
      ring = sv("circle", { r: 0, fill: "none", stroke: "#0B0B1E", "stroke-width": 3 }); svg.append(ring);
      function at(e) {
        var rc = svg.getBoundingClientRect(), x = (e.clientX - rc.left) / rc.width * W, y = (e.clientY - rc.top) / rc.height * H;
        var c = Math.floor(x / SP), r = Math.floor((y - 2) / SP), i = r * BC + c;
        return (c >= 0 && c < BC && r >= 0 && i >= 0 && i < DATA.length && bmatch[i]) ? i : -1;
      }
      svg.addEventListener("pointermove", function (e) { var i = at(e); if (i >= 0 && i !== bsel) selectDot(i); });
      svg.addEventListener("pointerdown", function (e) { var i = at(e); if (i >= 0) selectDot(i); });
      svg.addEventListener("keydown", function (e) {
        var dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!dir) return; e.preventDefault();
        var i = bsel < 0 ? (dir > 0 ? -1 : DATA.length) : bsel;
        for (i += dir; i >= 0 && i < DATA.length; i += dir) if (bmatch[i]) { selectDot(i); return; }
      });
      box.append(svg);
      var keep = (bsel >= 0 && bmatch[bsel]) ? bsel : bmatch.indexOf(true);
      selectDot(keep);
    }

    function render() {
      syncControls();
      var rows = rowsFor(null);
      renderResult(rows); renderFactors(); renderTeams(); renderDaily(rows); renderHist(rows); renderBoard();
    }

    // ---------- model and recommendation ----------
    var mline = lines.filter(function (l) { return /gradient boosting MAE/i.test(l); })[0] || "";
    var mm = mline.match(/MAE ([\d.]+) against ([\d.]+).*R2 (-?[\d.]+) versus (-?[\d.]+)/);
    if (mm) {
      var mae = parseFloat(mm[1]), base = parseFloat(mm[2]);
      $("model-text").textContent = "The model was trained on the first 80% of days and tested on the last 20%, because the same team appears on neighbouring days. Its average error (MAE) was " + mm[1] + ", against " + mm[2] +
        " for simply assuming every team meets its target (R2 " + mm[3] + " against " + mm[4] + "). " +
        (mae < base ? "It beats that baseline, but not by much." : "On average error it does not beat that baseline, so read the tables as a description of what happened, not as a forecast.");
    } else $("model-text").textContent = mline;

    var sew = DATA.filter(function (d) { return d.dept === "sewing"; });
    function grp(f) { return sew.filter(f); }
    var C = [
      { key: "inc", title: "Look at incentives first.", a: grp(function (d) { return d.inc === "0) none"; }), b: grp(function (d) { return d.inc === "3) high"; }), al: "days with no incentive", bl: "days with a high incentive" },
      { key: "idle", title: "Look at idle time first.", a: grp(function (d) { return d.idle === "1"; }), b: grp(function (d) { return d.idle === "0"; }), al: "days with idle time or idle workers", bl: "days without" },
      { key: "sty", title: "Look at style changes first.", a: grp(function (d) { return d.sty !== "0"; }), b: grp(function (d) { return d.sty === "0"; }), al: "days with a style change", bl: "days without one" }
    ].map(function (c) { c.ra = mean(c.a); c.rb = mean(c.b); c.gap = Math.abs(c.ra - c.rb); c.ok = c.a.length >= 30 && c.b.length >= 30; return c; });
    var elig = C.filter(function (c) { return c.ok; }).sort(function (a, b) { return b.gap - a.gap; });
    var pick = elig[0];
    if (pick && sew.length) {
      $("rec-title").textContent = pick.title;
      var t = "Among sewing teams, " + pick.al + " met target " + pct(pick.ra) + "% of the time (" + pick.a.length + " days), against " + pct(pick.rb) + "% for " + pick.bl + " (" + pick.b.length + " days).";
      C.filter(function (c) { return !c.ok && c.gap > 0.3 && c.a.length > 0; }).forEach(function (c) {
        t += " " + (c.key === "idle" ? "Idle time shows" : c.key === "sty" ? "Style changes show" : "Incentives show") + " a gap of " + pct(c.gap) + " points too, but on only " + Math.min(c.a.length, c.b.length) + " days, so treat that as a lead.";
      });
      t += " Finishing teams are left out of these comparisons because they have almost no incentive, idle or style-change records. Check whether incentives follow good days rather than cause them before changing pay.";
      $("rec-text").textContent = t;
    }
    var lim = tagged("Limit:");
    $("limit-text").textContent = lim ? "Limit: " + lim : "";

    render();
  });
})();
