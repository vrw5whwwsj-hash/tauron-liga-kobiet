// Zakladka "Statystyki": dane z kart meczowych VBLineup (box score), 10. kolejka.
// Liczby przepisane 1:1 z box score; nic nie jest liczone ani szacowane.
const VBSTATS = {
  matches: [
    {
      title: "#VolleyWrocław 1:3 DevelopRes Rzeszów",
      date: "06.12.2026",
      sets: "16:25, 15:25, 25:20, 20:25",
      rows: [
        { n: "Antonia Stautz", c: "Wrocław", p: 23, k: 20, b: 1, a: 2 },
        { n: "Uliana Kotar", c: "Rzeszów", p: 16, k: 9, b: 6, a: 1 },
        { n: "Magdalena Bukovská", c: "Rzeszów", p: 16, k: 13, b: 1, a: 2 },
        { n: "Mika Grbavica", c: "Rzeszów", p: 14, k: 10, b: 3, a: 1 },
        { n: "Alicja Grabka", c: "Rzeszów", p: 4, k: 2, b: 2, a: 0, role: "S" },
        { n: "Marlena Kowalewska", c: "Wrocław", p: 1, k: 0, b: 0, a: 1, role: "S" }
      ],
      official: "https://www.tauronligakobiet.pl/games/action/show/id/1105048.html",
      vb: "https://vblineup.com/women-tauronligakobiet2027/matches/volley-wroclaw-vs-developres-rzeszow-2026-12-06"
    },
    {
      title: "UNI Opole 3:2 ITA TOOLS Stal Mielec",
      date: "05.12.2026",
      sets: "25:27, 23:25, 25:22, 25:23, 15:13",
      rows: [
        { n: "Katarzyna Zaroślińska-Król", c: "Opole", p: 30, k: 28, b: 0, a: 2 },
        { n: "Aleksandra Adamczyk", c: "Mielec", p: 27, k: 24, b: 3, a: 0 },
        { n: "Vasja Filipović", c: "Opole", p: 19, k: 13, b: 5, a: 1 },
        { n: "Weronika Sobiczewska", c: "Mielec", p: 18, k: 17, b: 1, a: 0 },
        { n: "Iga Kępa", c: "Opole", p: 17, k: 16, b: 0, a: 1 },
        { n: "Marta Twardoch", c: "Mielec", p: 12, k: 8, b: 0, a: 4 }
      ],
      official: "https://www.tauronligakobiet.pl/games/action/show/id/1105046.html",
      vb: "https://vblineup.com/women-tauronligakobiet2027/matches/uni-opole-vs-stal-mielec-2026-12-05"
    },
    {
      title: "Sokół & Hagric Mogilno 0:3 ŁKS Commercecon Łódź",
      date: "05.12.2026",
      sets: "18:25, 21:25, 17:25",
      mvp: "Elles Dambrink",
      rows: [
        { n: "Karolina Drużkowska", c: "Mogilno", p: 20, k: 17, b: 3, a: 0 },
        { n: "Elles Dambrink", c: "ŁKS", p: 15, k: 13, b: 2, a: 0 },
        { n: "Melis Durul", c: "Mogilno", p: 11, k: 9, b: 1, a: 1 },
        { n: "Oleksandra Milenko", c: "ŁKS", p: 8, k: 6, b: 1, a: 1 }
      ],
      official: "https://www.tauronligakobiet.pl/games/action/show/id/1105049.html",
      vb: "https://vblineup.com/women-tauronligakobiet2027/matches/sokol-mogilno-vs-lks-lodz-2026-12-06"
    }
  ]
};
function vbEsc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function renderVbStats() {
  const wrap = document.getElementById("vbstats-wrap");
  if (!wrap) return;
  wrap.innerHTML = VBSTATS.matches.map((m) => {
    const body = m.rows.map((r) => `<tr><td class="team">${vbEsc(r.n)}${r.role ? ` <span class="muted">(${t("vbsSetter")})</span>` : ""}</td><td>${vbEsc(r.c)}</td><td><strong>${r.p}</strong></td><td>${r.k}</td><td>${r.b}</td><td>${r.a}</td></tr>`).join("");
    const mvp = m.mvp ? `<p class="vbs-mvp">${t("vbsMvp")}: <strong>${vbEsc(m.mvp)}</strong></p>` : "";
    return `<div class="card vbs-match"><h2>${vbEsc(m.title)}</h2><p class="muted">${t("vbsRound")} \u00b7 ${m.date} \u00b7 ${t("vbsSetsLbl")}: ${m.sets}</p><div class="table-scroll"><table class="standings"><thead><tr><th>${t("player")}</th><th>${t("club")}</th><th>${t("vbsPts")}</th><th>${t("vbsKills")}</th><th>${t("vbsBlk")}</th><th>${t("vbsAce")}</th></tr></thead><tbody>${body}</tbody></table></div>${mvp}<p class="vbs-links"><a href="${m.vb}" target="_blank" rel="noopener">VBLineup \u2014 ${t("vbsBox")}</a> \u00b7 <a href="${m.official}" target="_blank" rel="noopener">tauronligakobiet.pl \u2014 ${t("vbsOfficial")}</a></p></div>`;
  }).join("");
}
