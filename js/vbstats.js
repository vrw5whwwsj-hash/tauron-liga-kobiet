// Zakladka "Porownania meczowe zawodniczek": dane z data/comparisons.json
// (liczby z box score VBLineup, zdjecia z tauronligakobiet.pl). Format: rounds -> matches -> pairs.
let VBDATA = null;
function vbEsc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function vbUrl(u) {
  return /^https:\/\//.test(u || "") ? vbEsc(u) : "";
}
function vbInitials(name) {
  return String(name || "?").split(/\s+/).filter(Boolean).map((w) => w.charAt(0)).slice(0, 2).join("").toUpperCase();
}
function vbPhotoFail(img) {
  const s = document.createElement("span");
  s.className = "vbs-ini";
  s.textContent = vbInitials(img.alt);
  img.parentNode.classList.add("vbs-noimg");
  img.replaceWith(s);
}
function vbPlayer(p, side) {
  if (!p) return "";
  const pos = t("vbsPos" + p.pos) || p.pos;
  const img = p.photo
    ? `<span class="vbs-ph"><img loading="lazy" referrerpolicy="no-referrer" src="${vbUrl(p.photo)}" alt="${vbEsc(p.name)}" onerror="vbPhotoFail(this)"></span>`
    : `<span class="vbs-ph"><span class="vbs-ini">${vbEsc(vbInitials(p.name))}</span></span>`;
  const pic = p.profile ? `<a href="${vbUrl(p.profile)}" target="_blank" rel="noopener">${img}</a>` : img;
  return `<div class="vbs-pl vbs-${side}">${pic}<div class="vbs-nm">${vbEsc(p.name)}</div><div class="muted">${vbEsc(teamName(p.team))}</div><div class="muted">${vbEsc(pos)}${p.no ? " \u00b7 #" + p.no : ""}</div></div>`;
}
const VB_ROWS = [
  ["sets", "vbsLblSets", 0], ["pts", "vbsLblPts", 1], ["kills", "vbsLblKills", 1], ["att", "vbsLblAtt", 0],
  ["killPct", "vbsLblKillPct", 1, "%"], ["eff", "vbsLblEff", 1, "%"], ["blk", "vbsLblBlk", 1], ["ace", "vbsLblAce", 1], ["err", "vbsLblErr", -1]
];
function vbStatRows(a, b) {
  return VB_ROWS.map(([k, lbl, dir, suf]) => {
    const x = a.stats ? a.stats[k] : null, y = b.stats ? b.stats[k] : null;
    if (x == null && y == null) return "";
    const f = (v) => (v == null ? "\u2014" : v + (suf || ""));
    let ca = "", cb = "";
    if (dir !== 0 && x != null && y != null && x !== y) {
      const aWins = dir > 0 ? x > y : x < y;
      if (aWins) ca = " best"; else cb = " best";
    }
    return `<div class="vbs-row"><span class="vbs-v${ca}">${f(x)}</span><span class="vbs-l">${t(lbl)}</span><span class="vbs-v${cb}">${f(y)}</span></div>`;
  }).join("");
}
function vbMatchCard(m) {
  const home = vbEsc(teamName(m.home)), away = vbEsc(teamName(m.away));
  const when = (m.date || "").split("-").reverse().join(".") + (m.time ? ", " + m.time : "");
  if (m.status !== "finished") {
    return `<div class="card vbs-match"><h2>${home} \u2014 ${away}</h2><p class="muted">${t("vbsUpcoming")} \u00b7 ${vbEsc(when)}</p><div class="note">${t("vbsAfter")}</div></div>`;
  }
  const sets = (m.sets || []).map((s) => s[0] + ":" + s[1]).join(", ");
  const pairs = (m.pairs || []).map((p) => `<div class="vbs-pair"><div class="vbs-head">${vbPlayer(p.home, "a")}<div class="vbs-vs">${t("vbsVs")}</div>${vbPlayer(p.away, "b")}</div>${vbStatRows(p.home, p.away)}</div>`).join("");
  const mvp = m.mvp ? `<p class="vbs-mvp">${t("vbsMvp")}: <strong>${vbEsc(m.mvp)}</strong></p>` : "";
  const links = [m.vblineup ? `<a href="${vbUrl(m.vblineup)}" target="_blank" rel="noopener">VBLineup \u2014 ${t("vbsBox")}</a>` : "", m.official ? `<a href="${vbUrl(m.official)}" target="_blank" rel="noopener">tauronligakobiet.pl \u2014 ${t("vbsOfficial")}</a>` : ""].filter(Boolean).join(" \u00b7 ");
  return `<div class="card vbs-match"><h2>${home} <span class="vbs-score">${m.score[0]}:${m.score[1]}</span> ${away}</h2><p class="muted">${vbEsc(when)} \u00b7 ${t("vbsSetsLbl")}: ${vbEsc(sets)}</p>${mvp}${pairs}<p class="vbs-links">${links}</p></div>`;
}
function renderVbStats() {
  const wrap = document.getElementById("vbstats-wrap");
  if (!wrap) return;
  if (!VBDATA) { wrap.innerHTML = `<p class="muted">${t("noData")}</p>`; return; }
  const rounds = (VBDATA.rounds || []).slice().sort((a, b) => b.round - a.round);
  const vbMatchSort = (a, b) => {
    const fa = a.status === "finished" ? 0 : 1, fb = b.status === "finished" ? 0 : 1;
    if (fa !== fb) return fa - fb;
    const ka = (a.date || "") + " " + (a.time || ""), kb = (b.date || "") + " " + (b.time || "");
    return fa === 0 ? kb.localeCompare(ka) : ka.localeCompare(kb);
  };
  wrap.innerHTML = rounds.map((r) => `<div class="card"><h2>${t("vbsRoundN").replace("{n}", r.round)}</h2><p class="muted">${t("vbsRoundP")}</p></div>` + (r.matches || []).slice().sort(vbMatchSort).map(vbMatchCard).join("")).join("");
}
async function loadVbStats() {
  try {
    const r = await fetch("./data/comparisons.json?v=209", { cache: "no-store" });
    VBDATA = await r.json();
  } catch (e) { VBDATA = null; }
  if (typeof TEAM !== "undefined" && Object.keys(TEAM).length) renderVbStats();
}
loadVbStats();
