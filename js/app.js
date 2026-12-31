const TEAM = {};
let SEASON = null;
let MATCHES = null;
let SCORERS = null;
let NEWS = { items: [] };
const emptyStats = () => ({ played: 0, pts: 0, w: 0, l: 0, sw: 0, sl: 0, pw: 0, pl: 0 });
function setRatio(a, b) { if (!b && !a) return 0; if (!b) return a > 0 ? 999 : 0; return a / b; }
function computeTable(teams, rounds) {
  const map = {};
  teams.forEach((x) => { map[x.id] = { ...x, ...emptyStats() }; });
  rounds.forEach((r) => {
    (r.matches || []).forEach((m) => {
      if (!m.score || !Array.isArray(m.sets) || m.sets.length < 3) return;
      const home = map[m.home], away = map[m.away];
      if (!home || !away) return;
      const hs = m.score[0], as = m.score[1];
      home.played++; away.played++;
      home.sw += hs; home.sl += as; away.sw += as; away.sl += hs;
      m.sets.forEach(([hp, ap]) => { home.pw += hp; home.pl += ap; away.pw += ap; away.pl += hp; });
      if (hs > as) { home.w++; away.l++; } else { away.w++; home.l++; }
      const hp = hs === 3 && as <= 1 ? 3 : hs === 3 ? 2 : as === 3 && hs === 2 ? 1 : 0;
      const ap = as === 3 && hs <= 1 ? 3 : as === 3 ? 2 : hs === 3 && as === 2 ? 1 : 0;
      home.pts += hp; away.pts += ap;
    });
  });
  const rows = Object.values(map);
  rows.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.w !== a.w) return b.w - a.w;
    const srA = setRatio(a.sw, a.sl), srB = setRatio(b.sw, b.sl);
    if (srB !== srA) return srB - srA;
    const prA = setRatio(a.pw, a.pl), prB = setRatio(b.pw, b.pl);
    if (prB !== prA) return prB - prA;
    return a.name.localeCompare(b.name, LANG === "tr" ? "tr" : LANG === "en" ? "en" : "pl");
  });
  return rows;
}
function fmtRatio(a, b) { if (!a && !b) return "\u2014"; return setRatio(a, b).toFixed(3); }
function teamName(id) { return TEAM[id]?.name || id; }
function teamShort(id) { return TEAM[id]?.short || id; }
function teamBadge(id) {
  const t = TEAM[id];
  if (!t) return "";
  const logoPath = `./logos/${id}.svg`;
  const initials = (t.short || t.name || "?").slice(0, 3).toUpperCase();
  const color = t.color || "#f7f0dc";
  return `<img class="team-logo" src="${logoPath}" alt="${t.short || id}" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex'" /><span class="team-badge" style="background:${color};display:none">${initials}</span>`;
}
function pick(obj, plKey, enKey, trKey) {
  if (!obj) return "";
  if (LANG === "tr" && trKey && obj[trKey]) return obj[trKey];
  if (LANG === "tr" && obj[enKey]) return obj[enKey];
  if (LANG === "en" && obj[enKey]) return obj[enKey];
  return obj[plKey] || obj[enKey] || "";
}
function clipBtn(url, label) {
  if (!url) return "";
  const lab = label || (LANG === "en" ? "Match highlights" : LANG === "tr" ? "Ma\u00e7 \u00f6zeti" : "Skr\u00f3t meczu");
  return `<p class="clip-wrap"><a class="clip-btn" href="${url}" target="_blank" rel="noopener">${lab}</a></p>`;
}
function setLine(m) {
  if (!Array.isArray(m.sets) || !m.sets.length) return "";
  const line = m.sets.map((s, i) => `${i + 1}. ${s[0]}:${s[1]}`).join(" \u00b7 ");
  const lab = LANG === "en" ? "Sets" : LANG === "tr" ? "Setler" : "Sety";
  return `<div class="sets"><span class="muted">${lab}:</span> ${line}</div>`;
}
function confLabel(c) {
  if (LANG === "en") return ({ wysoka: "high", "\u015brednia": "medium", "\u015brednia+": "medium+", niska: "low" }[c]) || c || "";
  if (LANG === "tr") return ({ wysoka: "y\u00fcksek", "\u015brednia": "orta", "\u015brednia+": "orta+", niska: "d\u00fc\u015f\u00fck" }[c]) || c || "";
  return c || "";
}
function topList(arr) {
  if (!arr || !arr.length) return "";
  return arr.slice(0, 3).map((p) => `<li><strong>${p.n || p.name}</strong> \u00b7 ${p.p ?? p.pts} pkt</li>`).join("");
}
function renderTable(rows) {
  const body = rows.map((x, i) => {
    const cls = i < 8 ? "po" : i === 11 ? "rel" : "";
    return `<tr class="${cls}"><td class="pos">${i + 1}</td><td class="team">${teamBadge(x.id)}${x.name}</td><td>${x.played}</td><td><strong>${x.pts}</strong></td><td>${x.w}-${x.l}</td><td>${x.sw}:${x.sl}</td><td>${fmtRatio(x.sw, x.sl)}</td><td>${fmtRatio(x.pw, x.pl)}</td></tr>`;
  }).join("");
  document.getElementById("table-wrap").innerHTML = `<div class="legend"><span><i class="dot" style="background:var(--gold)"></i>${t("legendPo")}</span><span><i class="dot" style="background:var(--loss)"></i>${t("legendRel")}</span></div><div class="table-scroll"><table class="standings"><thead><tr><th>#</th><th>${t("thTeam")}</th><th>${t("thM")}</th><th>${t("thPts")}</th><th>${t("thWL")}</th><th>${t("thSets")}</th><th>S-ratio</th><th>P-ratio</th></tr></thead><tbody>${body}</tbody></table></div>`;
}
function renderScorers() {
  const wrap = document.getElementById("scorers-wrap");
  if (!wrap) return;
  if (!SCORERS) { wrap.innerHTML = `<p class='muted'>${t("noData")}</p>`; return; }
  const note = pick(SCORERS, "note", "noteEn", "noteTr") || t("scorersEmpty");
  const rankings = SCORERS.rankings || [];
  if (!rankings.length) {
    const players = (SCORERS.players || []).slice().sort((a, b) => b.pts - a.pts || b.avg - a.avg);
    if (!players.length) { wrap.innerHTML = `<div class="note">${note}</div>`; return; }
    const body = players.map((p, i) => {
      const avg = p.sets ? (p.pts / p.sets).toFixed(2) : (p.avg || "\u2014");
      return `<tr><td class="pos">${i + 1}</td><td class="team">${p.name}<span class="p-club">${p.team || ""}</span></td><td class="c-club">${p.team}</td><td>${p.pos || ""}</td><td class="c-m">${p.matches || 0}</td><td><strong>${p.pts}</strong></td><td>${avg}</td><td>${p.attack ?? "\u2014"}</td><td>${p.block ?? "\u2014"}</td><td>${p.ace ?? "\u2014"}</td></tr>`;
    }).join("");
    wrap.innerHTML = `<div class="table-scroll"><table class="standings"><thead><tr><th>#</th><th>${t("player")}</th><th class="c-club">${t("club")}</th><th>${t("pos")}</th><th class="c-m">${t("thM")}</th><th>${t("thPts")}</th><th>${t("avg")}</th><th>${t("attack")}</th><th>${t("block")}</th><th>${t("ace")}</th></tr></thead><tbody>${body}</tbody></table></div>`;
    return;
  }
  const setsLab = LANG === "en" ? "Sets" : LANG === "tr" ? "Set" : "Sety";
  const nLab = LANG === "en" ? "Recv" : LANG === "tr" ? "Kar\u015f." : "Liczba";
  const digLab = LANG === "en" ? "Digs" : LANG === "tr" ? "Savunma" : "Obrony";
  wrap.innerHTML = `<div class="note">${note}</div>` + rankings.map((r) => {
    const title = pick(r, "title", "titleEn", "titleTr");
    const kind = r.id;
    const stuffLab = LANG === "en" ? "Stuff" : LANG === "tr" ? "Stuff" : "Wyblok";
    const stuffAvg = LANG === "en" ? "Stuff/set" : LANG === "tr" ? "Stuff/set" : "Wyblok/set";
    const mvpLab = LANG === "en" ? "MVPs" : LANG === "tr" ? "MVP" : "MVP";
    const head = kind === "mvp" ? ["#", t("player"), t("club"), mvpLab]
      : kind === "block" ? ["#", t("player"), t("club"), t("thM"), setsLab, t("block"), t("avg"), stuffLab, stuffAvg]
      : kind === "serve" ? ["#", t("player"), t("club"), t("thM"), setsLab, t("ace"), t("avg")]
      : kind === "attack" ? ["#", t("player"), t("club"), t("thM"), setsLab, t("attack"), "Eff%"]
      : kind === "receive" ? ["#", t("player"), t("club"), t("thM"), setsLab, nLab, "poz%", "perf%"]
      : kind === "dig" ? ["#", t("player"), t("club"), t("thM"), setsLab, digLab, t("avg")]
      : ["#", t("player"), t("club"), t("thM"), setsLab, t("thPts"), t("avg")];
    // klasy kolumn: na telefonie CSS chowa c-club/c-m/c-sets/c-n/c-stuffavg,
    // a klub pokazuje pod nazwiskiem (span.p-club) — patrz css/app.css
    const cls = kind === "mvp" ? ["pos", "team", "c-club", ""]
      : kind === "block" ? ["pos", "team", "c-club", "c-m", "c-sets", "", "", "", "c-stuffavg"]
      : kind === "receive" ? ["pos", "team", "c-club", "c-m", "c-sets", "c-n", "", ""]
      : ["pos", "team", "c-club", "c-m", "c-sets", "", ""];
    const limit = 5;
    const dash = "\u2014";
    const body = (r.players || []).slice(0, limit).map((p) => {
      const cells = kind === "mvp" ? [p.rank, p.name, p.team || "—", `<strong style="color:var(--gold)">${p.mvp ?? p.pts ?? dash}</strong>`]
        : kind === "block" ? [p.rank, p.name, p.team, p.matches, p.sets, `<strong>${p.block ?? dash}</strong>`, p.perSet || dash, p.stuff ?? dash, p.stuffPerSet || dash]
        : kind === "serve" ? [p.rank, p.name, p.team, p.matches, p.sets, `<strong>${p.ace}</strong>`, p.perSet]
        : kind === "attack" ? [p.rank, p.name, p.team, p.matches, p.sets, `<strong>${p.attack}</strong>`, p.eff]
        : kind === "receive" ? [p.rank, p.name, p.team, p.matches, p.sets, p.n, `<strong>${p.posPct}</strong>`, p.perf]
        : kind === "dig" ? [p.rank, p.name, p.team, p.matches, p.sets, `<strong>${p.digs}</strong>`, p.perSet]
        : [p.rank, p.name, p.team, p.matches, p.sets, `<strong>${p.pts}</strong>`, p.perSet];
      return `<tr>${cells.map((c, i) => `<td class="${cls[i] || ""}">${i === 1 ? `${c}<span class="p-club">${p.team || ""}</span>` : c}</td>`).join("")}</tr>`;
    }).join("");
    return `<div class="card"><h2>${title}</h2><div class="table-scroll"><table class="standings"><thead><tr>${head.map((h, i) => `<th class="${cls[i] || ""}">${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div></div>`;
  }).join("");
}
function renderRound(roundObj) {
  if (!roundObj) return `<p class='muted'>${t("noData")}</p>`;
  return (roundObj.matches || []).map((m) => {
    const played = Array.isArray(m.score) && m.score.length === 2;
    const score = played ? `${m.score[0]}:${m.score[1]}` : "\u2013 : \u2013";
    const tv = typeof tvLine === "function" ? tvLine(m) : "";
    const when = [m.date || "", m.time || ""].filter(Boolean).join(" ");
    const rec = m.recap || {};
    const recText = pick(rec, "text", "textEn", "textTr");
    const homeTop = topList(rec.homeTop || rec.home);
    const awayTop = topList(rec.awayTop || rec.away);
    const tops = (homeTop || awayTop) ? `<div class="recap-tops"><div><div class="muted">${teamShort(m.home)}</div><ul>${homeTop}</ul></div><div><div class="muted">${teamShort(m.away)}</div><ul>${awayTop}</ul></div></div>` : "";
    const head = `<div class="muted">${when} \u00b7 ${m.venue || ""}</div><div class="match"><div class="side">${teamBadge(m.home)}${teamName(m.home)}</div><div class="mid"><strong>${score}</strong></div><div class="side away">${teamBadge(m.away)}${teamName(m.away)}</div></div>${setLine(m)}${tv}`;
    if (played) {
      const title = pick(rec, "title", "titleEn", "titleTr") || t("match");
      return `<article class="card">${head}${clipBtn(m.clip || rec.clip)}<h3>${title}</h3><div class="preview-body">${recText || ""}</div>${tops}</article>`;
    }
    const headline = pick(m.preview || {}, "headline", "headlineEn", "headlineTr") || t("match");
    const text = pick(m.preview || {}, "text", "textEn", "textTr");
    const keysArr = LANG === "tr" && m.preview?.keysTr ? m.preview.keysTr : (LANG === "en" && m.preview?.keysEn ? m.preview.keysEn : (m.preview?.keys || []));
    const predRaw = m.preview?.prediction;
    const pred = predRaw && predRaw !== "\u2014" ? `<div class="pred">${t("pred")}: ${predRaw} \u00b7 ${confLabel(m.preview.confidence)}</div>` : "";
    const keys = keysArr.map((k) => `<span>${k}</span>`).join("");
    const body = m.preview ? `<div class="preview-body">${text || ""}</div>${keys ? `<div class="keys">${keys}</div>` : ""}` : "";
    return `<article class="card">${head}${clipBtn(m.clip)}<h3>${headline}</h3>${pred}${body}</article>`;
  }).join("");
}
function newsSource(n) {
  if (!n.u) return "";
  const label = LANG === "tr" ? "Kaynak" : (LANG === "en" ? "Source" : "\u0179r\u00f3d\u0142o");
  const name = n.un || n.u;
  return `<p class="news-src"><a href="${n.u}" target="_blank" rel="noopener">${label}: ${name}</a></p>`;
}


function renderTeams() {
  const wrap = document.getElementById("teams-wrap");
  if (!wrap || !SEASON) return;
  wrap.innerHTML = SEASON.teams.map(t => {
    const logo = teamBadge(t.id);
    return `<div class="team-card" data-id="${t.id}">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">
        ${logo}
        <div>
          <h3 style="margin:0;font-size:16px">${t.name}</h3>
          <div class="muted">${t.city || ""} · ${t.short || ""}</div>
        </div>
      </div>
      <p>${pick(t, "note", "noteEn", "noteTr") || ""}</p>
      ${t.coach ? `<p class="muted">Trener: ${t.coach}</p>` : ""}
    </div>`;
  }).join("");
}

function renderSchedule() {
  const sel = document.getElementById("round-select");
  const wrap = document.getElementById("schedule-wrap");
  if (!sel || !wrap) return;
  const rounds = (MATCHES && MATCHES.rounds) || [];
  if (!sel.options.length) {
    rounds.forEach((r) => {
      const o = document.createElement("option");
      o.value = r.round;
      o.textContent = r.label + " (" + (r.window || "") + ")";
      sel.appendChild(o);
    });
    sel.addEventListener("change", renderSchedule);
  }
  const cur = rounds.find((r) => String(r.round) === sel.value) || rounds[0];
  if (!cur) { wrap.innerHTML = ""; return; }
  wrap.innerHTML = renderRound(cur);
}

function escAttr(v) { return String(v || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }
function newsPhoto(n, title) {
  if (!n || !n.img) return "";
  const alt = escAttr(n.imgAlt || title || "");
  const cap = n.imgCaption || n.imgSource || "";
  return `<figure class="news-photo"><img src="${escAttr(n.img)}" alt="${alt}" loading="lazy" onerror="this.closest('figure').style.display='none'" />${cap ? `<figcaption>${escAttr(cap)}</figcaption>` : ""}</figure>`;
}
function renderFrontNews() {
  const el = document.getElementById("front-news");
  if (!el) return;
  const n = (NEWS.items || [])[0];
  if (!n) { el.innerHTML = ""; el.style.display = "none"; return; }
  el.style.display = "";
  const title = pick(n, "t", "te", "tt");
  const body = pick(n, "b", "be", "bt");
  const loc = LANG === "en" ? "en-GB" : LANG === "tr" ? "tr-TR" : "pl-PL";
  let dateTxt = n.d || "";
  const dt = n.d ? new Date(n.d + "T12:00:00") : null;
  if (dt && !Number.isNaN(dt.getTime())) {
    dateTxt = new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(dt);
    dateTxt = dateTxt.charAt(0).toUpperCase() + dateTxt.slice(1);
  }
  el.innerHTML =
    `<div class="front-kicker">${t("latestNews")}</div>` +
    (dateTxt ? `<div class="front-date">${dateTxt}</div>` : "") +
    `<h2>${title}</h2>` + newsPhoto(n, title) +
    (body ? `<p class="front-lead">${body}</p>` : "") +
    newsSource(n) +
    `<button type="button" class="front-more" onclick="show('sec-news')">${t("readInNews")}</button>`;
}
function renderNews() {
  return (NEWS.items || []).map((n) => {
    const title = pick(n, "t", "te", "tt");
    const body = pick(n, "b", "be", "bt");
    const clip = clipBtn(n.clip, n.clipL);
    const src = newsSource(n);
    return `<details class="card news-card"><summary><div class="muted">${n.d}</div><div class="news-head"><p>${title}</p><span class="chev">\u203a</span></div>${newsPhoto(n, title)}</summary>${body ? `<div class="news-body">${body}${clip}${src}</div>` : `${clip}${src}`}</details>`;
  }).join("");
}
function paintRound(id, n) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = renderRound(MATCHES.rounds.find((r) => r.round === n));
}
function refresh() {
  applyI18n();
  renderTable(computeTable(SEASON.teams, MATCHES.rounds));
  renderTeams();
  renderScorers();
  paintRound("round1", 1);
  paintRound("round2", 2);
  paintRound("round3", 3);
  const next = document.getElementById("rounds-next");
  if (next) next.innerHTML = (MATCHES.rounds || []).filter((r) => r.round > 3).map((r) => `<div class="card"><h2>${r.label || (r.round + ". kolejka")}</h2><p class="muted">${r.window || ""}</p>${renderRound(r)}</div>`).join("") || `<p class="muted">${t("noData")}</p>`;
  document.getElementById("news").innerHTML = renderNews();
  renderFrontNews();
  if (typeof renderAnalysis === "function") renderAnalysis();
  if (typeof renderCev === "function") renderCev();
  if (typeof renderVbStats === "function") renderVbStats();
  const inj = (SEASON.injuries || []).map((i) => `<div class="card"><strong>${i.player}</strong> \u00b7 ${i.team}<p>${pick(i, "note", "noteEn", "noteTr")}</p><div class="muted">${t("updatedShort")} ${i.updated}</div></div>`).join("") || `<p class='muted'>${t("noInj")}</p>`;
  document.getElementById("injuries").innerHTML = inj;
}
// Routing podstron SEO: każdy dział ma własny adres (generowany przez
// scripts/build_subpages.py). show() aktualizuje adres przez history.pushState,
// wejście bezpośrednie na podstronę otwiera właściwy dział, popstate obsługuje
// przyciski wstecz/dalej.
const TAB_PATHS = {
  "sec-table": "/",
  "sec-scorers": "/rankingi/",
  "sec-stats": "/porownania-zawodniczek/",
  "sec-schedule": "/terminarz/",
  "sec-cup": "/puchar-polski/",
  "sec-cev": "/liga-mistrzyn/",
  "sec-news": "/newsy/",
  "sec-lovb": "/lovb/",
  "sec-transfers": "/transfery/",
  "sec-rules": "/regulamin/",
  "sec-podcast": "/podcast/"
};
const PATH_TABS = { "/tabela": "sec-table", "/tabela/": "sec-table" };
Object.entries(TAB_PATHS).forEach(([tab, path]) => { PATH_TABS[path] = tab; });
function tabFromPath() {
  return PATH_TABS[location.pathname] || "sec-table";
}
function show(tab, skipNav) {
  document.querySelectorAll("section").forEach((s) => s.classList.toggle("active", s.id === tab));
  document.querySelectorAll("nav.tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  if (tab === "sec-cev" && typeof renderCev === "function") renderCev();
  if (tab === "sec-schedule") renderSchedule();
  if (!skipNav) {
    const path = TAB_PATHS[tab] || "/";
    if (location.pathname !== path) history.pushState({ tab }, "", path);
  }
}
window.addEventListener("popstate", () => show(tabFromPath(), true));
async function init() {
  LANG = detectLang();
  const bust = { cache: "no-store" };
  const [s, m, sc, nw, an, r3, cev] = await Promise.all([
    fetch("./data/season.json?v=210", bust).then((r) => r.json()),
    fetch("./data/matches.json?v=210", bust).then((r) => r.json()),
    fetch("./data/scorers.json?v=210", bust).then((r) => r.json()).catch(() => ({ updated: "\u2014", players: [] })),
    fetch("./data/news.json?v=210", bust).then((r) => r.json()).catch(() => ({ items: [] })),
    fetch("./data/analysis.json?v=210", bust).then((r) => r.json()).catch(() => ({ charts: [], legend: [] })),
    fetch("./data/r3.json?v=210", bust).then((r) => r.json()).catch(() => null),
    fetch("./data/cev.json?v=210", bust).then((r) => r.json()).catch(() => null)
  ]);
  SEASON = s; MATCHES = m; SCORERS = sc; NEWS = nw;
  if (r3 && r3.round && !(m.rounds || []).some((x) => x.round === r3.round)) m.rounds.push(r3);
  if (typeof ANALYSIS !== "undefined") ANALYSIS = an; else window.ANALYSIS = an;
  if (cev) CEV = cev;
  s.teams.forEach((x) => { TEAM[x.id] = x; });
  try { localStorage.removeItem("tlk-results"); localStorage.removeItem("tlk-cev"); } catch (e) {}
  document.querySelectorAll("nav.tabs button").forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));
  show(tabFromPath(), true);
  document.querySelectorAll(".lang button").forEach((b) => {
    if (b.classList.contains("cev-sub")) return;
    b.addEventListener("click", () => setLang(b.dataset.lang));
  });
  if (typeof cevBind === "function") cevBind();
  refresh();
  if (typeof trackVisit === "function") trackVisit();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.update()));
    navigator.serviceWorker.register("./sw.js?v=210");
  }
}
init().catch((e) => { document.getElementById("table-wrap").innerHTML = "<p>" + t("loadErr") + e.message + "</p>"; });
