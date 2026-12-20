// LOVB — League One Volleyball 2026/27. Dane z data/lovb.json (źródło: lovb.com).
// Tabela jest liczona w przeglądarce z wyników, według zasad ligi:
// najpierw procent zwycięstw, potem bilans setów i małych punktów.
// Godziny najbliższych meczów są przeliczane na czas polski (Europe/Warsaw).
let LOVB = null;

function lovbPick(obj) {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  return obj[LANG] || obj.pl || "";
}
function lovbEsc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function lovbTeam(id) { return (LOVB && LOVB.teams && LOVB.teams[id]) || { name: id, short: id }; }
function lovbLocale() { return LANG === "en" ? "en-GB" : LANG === "tr" ? "tr-TR" : "pl-PL"; }
function lovbDate(iso) {
  const d = new Date(iso + "T12:00:00");
  const txt = new Intl.DateTimeFormat(lovbLocale(), { day: "numeric", month: "long", year: "numeric" }).format(d);
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

function lovbTable(conf) {
  const map = {};
  Object.keys(LOVB.teams).forEach((id) => {
    if (LOVB.teams[id].conf === conf) map[id] = { id, played: 0, w: 0, l: 0, sw: 0, sl: 0, pw: 0, pl: 0 };
  });
  (LOVB.results || []).forEach((r) => {
    if (!r.score) return;
    const H = map[r.home], A = map[r.away];
    const hs = r.score[0], as = r.score[1];
    // Mecze między konferencjami też liczą się do tabeli każdej z nich.
    if (H) { H.played++; H.sw += hs; H.sl += as; if (hs > as) H.w++; else H.l++; }
    if (A) { A.played++; A.sw += as; A.sl += hs; if (as > hs) A.w++; else A.l++; }
    (r.sets || []).forEach(([hp, ap]) => {
      if (H) { H.pw += hp; H.pl += ap; }
      if (A) { A.pw += ap; A.pl += hp; }
    });
  });
  const rows = Object.values(map);
  const pct = (w, n) => (n ? w / n : 0);
  rows.sort((a, b) => {
    const wp = pct(b.w, b.played) - pct(a.w, a.played);
    if (wp) return wp;
    const sp = pct(b.sw, b.sw + b.sl) - pct(a.sw, a.sw + a.sl);
    if (sp) return sp;
    const pp = pct(b.pw, b.pw + b.pl) - pct(a.pw, a.pw + a.pl);
    if (pp) return pp;
    return lovbTeam(a.id).short.localeCompare(lovbTeam(b.id).short, "pl");
  });
  return rows;
}
function lovbRenderTable(elId, conf) {
  const el = document.getElementById(elId);
  if (!el || !LOVB) return;
  const rows = lovbTable(conf);
  const body = rows.map((x, i) => {
    const tm = lovbTeam(x.id);
    const wp = x.played ? (x.w / x.played).toFixed(3) : "—";
    const cls = i < 3 && x.played ? "po" : "";
    return `<tr class="${cls}"><td class="pos">${i + 1}</td><td class="team">${lovbEsc(tm.name)}</td><td>${x.played}</td><td>${x.w}</td><td>${x.l}</td><td>${x.sw}:${x.sl}</td><td>${wp}</td></tr>`;
  }).join("");
  el.innerHTML = `<div class="table-scroll"><table class="standings"><thead><tr><th>#</th><th>${lovbEsc(t("thTeam"))}</th><th>${lovbEsc(t("thM"))}</th><th>${lovbEsc(t("lovbThW"))}</th><th>${lovbEsc(t("lovbThL"))}</th><th>${lovbEsc(t("lovbThSets"))}</th><th>${lovbEsc(t("lovbThPct"))}</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function renderLovb() {
  if (!LOVB) return;
  lovbRenderTable("lovb-table-east", "east");
  lovbRenderTable("lovb-table-west", "west");

  const res = document.getElementById("lovb-results");
  if (res) {
    const items = [...(LOVB.results || [])].sort((a, b) => (a.date < b.date ? 1 : -1));
    res.innerHTML = items.map((r) => {
      const hn = lovbTeam(r.home), an = lovbTeam(r.away);
      const sc = r.score ? `${r.score[0]}:${r.score[1]}` : "– : –";
      const st = r.sets ? r.sets.map(([a, b]) => `${a}:${b}`).join(", ") : "";
      const accent = hn.accent || an.accent ? `<span class="tag">${lovbEsc(t("lovbAccentTag"))}</span>` : "";
      const note = lovbPick(r.note);
      return `<article class="card lovb-match"><div class="muted">${lovbEsc(lovbDate(r.date))}${r.venue ? " · " + lovbEsc(r.venue) : ""}</div><div class="match"><div class="side">${lovbEsc(hn.name)}</div><div class="mid"><strong>${sc}</strong></div><div class="side away">${lovbEsc(an.name)}</div></div>${st ? `<div class="muted sets">${lovbEsc(t("lovbSetsLbl"))}: ${st}</div>` : ""}${note ? `<p class="lovb-note">${lovbEsc(note)}</p>` : ""}${accent}</article>`;
    }).join("") || `<p class="muted">${lovbEsc(t("noData"))}</p>`;
  }

  const up = document.getElementById("lovb-upcoming");
  if (up) {
    const now = Date.now();
    const items = (LOVB.upcoming || []).filter((m) => new Date(m.dt).getTime() > now - 3 * 3600 * 1000);
    up.innerHTML = items.map((m) => {
      const hn = lovbTeam(m.home), an = lovbTeam(m.away);
      const d = new Date(m.dt);
      const day = new Intl.DateTimeFormat(lovbLocale(), { timeZone: "Europe/Warsaw", weekday: "long", day: "numeric", month: "long" }).format(d);
      const time = new Intl.DateTimeFormat(lovbLocale(), { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit" }).format(d);
      const motw = m.motw ? `<span class="tag">${lovbEsc(t("lovbMotw"))}</span>` : "";
      let stream = "";
      if (m.stream && m.stream.platform === "youtube" && m.stream.url) {
        stream = `<p class="lovb-stream"><a href="${lovbEsc(m.stream.url)}" target="_blank" rel="noopener">${lovbEsc(t("lovbWatchLive"))}</a></p>`;
      } else if (m.stream && m.stream.platform === "espn") {
        stream = `<p class="lovb-stream muted">${lovbEsc(t("lovbEspnNote"))}</p>`;
      }
      return `<article class="card lovb-match"><div class="muted">${lovbEsc(day.charAt(0).toUpperCase() + day.slice(1))} · ${lovbEsc(time)} (${lovbEsc(t("lovbTimePl"))})${m.venue ? " · " + lovbEsc(m.venue) : ""}</div><div class="match"><div class="side">${lovbEsc(hn.name)}</div><div class="mid"><strong>– : –</strong></div><div class="side away">${lovbEsc(an.name)}</div></div>${motw}${stream}</article>`;
    }).join("") || `<p class="muted">${lovbEsc(t("noData"))}</p>`;
  }

  const pl = document.getElementById("lovb-players");
  if (pl) {
    pl.innerHTML = (LOVB.players || []).map((p) => {
      const tm = lovbTeam(p.team);
      return `<article class="lovb-player"><div class="lovb-player-meta">${lovbEsc(tm.name)} · #${lovbEsc(p.num)} · ${lovbEsc(lovbPick(p.pos))}</div><h3 class="lovb-player-name">${lovbEsc(p.name)}</h3><p class="lovb-note">${lovbEsc(lovbPick(p.note))}</p></article>`;
    }).join("");
  }

  const te = document.getElementById("lovb-teams");
  if (te) {
    const group = (conf, label) => {
      const list = Object.keys(LOVB.teams).filter((id) => LOVB.teams[id].conf === conf).map((id) => {
        const tm = LOVB.teams[id];
        return `<li><strong>${lovbEsc(tm.name)}</strong> — ${lovbEsc(tm.city)}${tm.venue ? " · " + lovbEsc(tm.venue) : ""}${tm.accent ? ` <span class="tag">${lovbEsc(t("lovbAccentTag"))}</span>` : ""}</li>`;
      }).join("");
      return `<h3>${lovbEsc(label)}</h3><ul class="src-list">${list}</ul>`;
    };
    te.innerHTML = group("east", t("lovbConfEast")) + group("west", t("lovbConfWest"));
  }
}

fetch("./data/lovb.json", { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
  .then((data) => {
    LOVB = data;
    renderLovb();
    document.querySelectorAll(".lang button").forEach((b) => b.addEventListener("click", () => setTimeout(renderLovb, 0)));
    const navBtn = document.querySelector('nav.tabs button[data-tab="sec-lovb"]');
    if (navBtn) navBtn.addEventListener("click", () => setTimeout(renderLovb, 0));
  })
  .catch(() => {});
