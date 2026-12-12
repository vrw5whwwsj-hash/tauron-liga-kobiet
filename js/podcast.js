// Podcast „Z ligowych hal” — lista odcinków z data/podcast.json.
// Nowy odcinek: dopisz wpis w data/podcast.json i wgraj plik audio do podcast/.
// audio może wskazywać bezpośrednio na .mp3. Alternatywnie audioParts to
// lista plików .mp3.b64.partN (base64 w częściach — snapshot przez GitHub
// connector przyjmuje tylko tekst UTF-8 i ma limit rozmiaru requestu;
// części są łączone i dekodowane w przeglądarce do Blob przed odtworzeniem).
let PODCAST = null;
const podcastBlobUrls = {};

function podcastPick(obj) {
  if (!obj) return "";
  return obj[LANG] || obj.pl || "";
}
function podcastDate(iso) {
  const loc = LANG === "en" ? "en-GB" : LANG === "tr" ? "tr-TR" : "pl-PL";
  const d = new Date(iso + "T12:00:00");
  const txt = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", year: "numeric" }).format(d);
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}
function podcastEsc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function podcastAudioUrl(ep) {
  if (podcastBlobUrls[ep.slug]) return podcastBlobUrls[ep.slug];
  if (ep.audio && !/\.b64($|\?)/.test(ep.audio)) return "./" + ep.audio;
  const parts = ep.audioParts && ep.audioParts.length ? ep.audioParts : [ep.audio];
  const texts = await Promise.all(parts.map(async (p) => {
    const res = await fetch("./" + p, { cache: "no-cache" });
    if (!res.ok) throw new Error("audio " + res.status);
    return res.text();
  }));
  const b64 = texts.join("").replace(/\s+/g, "");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
  podcastBlobUrls[ep.slug] = url;
  return url;
}

function renderPodcast() {
  const wrap = document.getElementById("podcast-list");
  if (!wrap || !PODCAST) return;
  const hosts = (PODCAST.podcast && PODCAST.podcast.hosts || []).join(LANG === "en" ? " and " : LANG === "tr" ? " ve " : " i ");
  const eps = [...(PODCAST.episodes || [])].sort((a, b) => (a.date < b.date ? 1 : -1));
  wrap.innerHTML = eps.map((ep) => {
    const title = podcastPick(ep.title);
    const highlights = podcastPick(ep.highlights) || [];
    return `<article class="podcast-ep" data-slug="${podcastEsc(ep.slug)}">
      <div class="podcast-meta">${podcastEsc(podcastDate(ep.date))} · ${podcastEsc(ep.duration || "")} · ${podcastEsc(t("podcastHosts"))}: ${podcastEsc(hosts)}</div>
      <h3 class="podcast-title">${podcastEsc(title)}</h3>
      <p class="podcast-desc">${podcastEsc(podcastPick(ep.description))}</p>
      <div class="podcast-player">
        <button type="button" class="podcast-play" data-play="${podcastEsc(ep.slug)}">▶ ${podcastEsc(t("podcastPlay"))}</button>
        <audio controls preload="none" hidden></audio>
        <a class="podcast-dl" href="#" data-dl="${podcastEsc(ep.slug)}" download="${podcastEsc(ep.slug)}.mp3">${podcastEsc(t("podcastDownload"))}</a>
      </div>
      ${highlights.length ? `<div class="podcast-highlights"><h4>${podcastEsc(t("podcastHighlights"))}</h4><ul>${highlights.map((h) => `<li>${podcastEsc(h)}</li>`).join("")}</ul></div>` : ""}
    </article>`;
  }).join("");

  const bySlug = Object.fromEntries(eps.map((e) => [e.slug, e]));
  wrap.querySelectorAll("[data-play]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ep = bySlug[btn.dataset.play];
      const audio = btn.parentElement.querySelector("audio");
      btn.disabled = true;
      btn.textContent = t("podcastLoading");
      try {
        audio.src = await podcastAudioUrl(ep);
        audio.hidden = false;
        btn.hidden = true;
        await audio.play();
      } catch (e) {
        btn.disabled = false;
        btn.textContent = t("podcastError");
      }
    });
  });
  wrap.querySelectorAll("[data-dl]").forEach((a) => {
    a.addEventListener("click", async (ev) => {
      const ep = bySlug[a.dataset.dl];
      if (ep.audio && !/\.b64($|\?)/.test(ep.audio)) { a.href = "./" + ep.audio; return; }
      if (a.dataset.ready) return;
      ev.preventDefault();
      try { a.href = await podcastAudioUrl(ep); a.dataset.ready = "1"; a.click(); } catch (e) {}
    });
  });
}

fetch("./data/podcast.json", { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
  .then((data) => { PODCAST = data; renderPodcast(); })
  .catch(() => {});
