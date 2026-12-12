// Podcast „Z ligowych hal” — lista odcinków z data/podcast.json.
// Nowy odcinek: dopisz wpis w data/podcast.json i wgraj pliki audio do podcast/.
// Audio jest trójjęzyczne: ep.audio = { pl: {duration, durationSec, parts},
// en: {...}, tr: {...} } — odtwarzacz podaje wersję zgodną z językiem strony,
// a gdy jej brakuje, wersję polską z informacją o przygotowywanej wersji.
// parts to lista plików .mp3.b64.partN (base64 w częściach — snapshot przez
// GitHub connector przyjmuje tylko tekst UTF-8 i ma limit rozmiaru requestu;
// części są łączone i dekodowane w przeglądarce do Blob przed odtworzeniem).
// Starszy format (ep.audioParts + ep.duration) jest traktowany jako wersja PL.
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

function podcastAudioEntry(ep) {
  const byLang = (ep.audio && typeof ep.audio === "object") ? ep.audio : null;
  if (byLang && byLang[LANG]) return { entry: byLang[LANG], lang: LANG, pending: false };
  if (byLang && byLang.pl) return { entry: byLang.pl, lang: "pl", pending: LANG !== "pl" };
  const legacy = { duration: ep.duration, durationSec: ep.durationSec, parts: ep.audioParts, file: typeof ep.audio === "string" ? ep.audio : null };
  return { entry: legacy, lang: "pl", pending: LANG !== "pl" };
}

async function podcastAudioUrl(ep, sel) {
  const key = ep.slug + ":" + sel.lang;
  if (podcastBlobUrls[key]) return podcastBlobUrls[key];
  const entry = sel.entry;
  if (entry.file && !/\.b64($|\?)/.test(entry.file)) return "./" + entry.file;
  const parts = entry.parts && entry.parts.length ? entry.parts : [entry.file];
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
  podcastBlobUrls[key] = url;
  return url;
}

function renderPodcast() {
  const wrap = document.getElementById("podcast-list");
  if (!wrap || !PODCAST) return;
  wrap.querySelectorAll("audio").forEach((a) => { try { a.pause(); } catch (e) {} });
  const hosts = (PODCAST.podcast && PODCAST.podcast.hosts || []).join(LANG === "en" ? " and " : LANG === "tr" ? " ve " : " i ");
  const eps = [...(PODCAST.episodes || [])].sort((a, b) => (a.date < b.date ? 1 : -1));
  wrap.innerHTML = eps.map((ep) => {
    const title = podcastPick(ep.title);
    const highlights = podcastPick(ep.highlights) || [];
    const sel = podcastAudioEntry(ep);
    return `<article class="podcast-ep" data-slug="${podcastEsc(ep.slug)}" data-audio-lang="${podcastEsc(sel.lang)}">
      <div class="podcast-meta">${podcastEsc(podcastDate(ep.date))} · ${podcastEsc(sel.entry.duration || ep.duration || "")} · ${podcastEsc(t("podcastHosts"))}: ${podcastEsc(hosts)}</div>
      ${sel.pending ? `<p class="podcast-lang-note">${podcastEsc(t("podcastLangPending"))}</p>` : ""}
      <h3 class="podcast-title">${podcastEsc(title)}</h3>
      <p class="podcast-desc">${podcastEsc(podcastPick(ep.description))}</p>
      <div class="podcast-player">
        <button type="button" class="podcast-play" data-play="${podcastEsc(ep.slug)}">▶ ${podcastEsc(t("podcastPlay"))}</button>
        <audio controls preload="none" hidden></audio>
        <a class="podcast-dl" href="#" data-dl="${podcastEsc(ep.slug)}" download="${podcastEsc(ep.slug)}-${podcastEsc(sel.lang)}.mp3">${podcastEsc(t("podcastDownload"))}</a>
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
        audio.src = await podcastAudioUrl(ep, podcastAudioEntry(ep));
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
      const sel = podcastAudioEntry(ep);
      if (sel.entry.file && !/\.b64($|\?)/.test(sel.entry.file)) { a.href = "./" + sel.entry.file; return; }
      if (a.dataset.ready) return;
      ev.preventDefault();
      try { a.href = await podcastAudioUrl(ep, sel); a.dataset.ready = "1"; a.click(); } catch (e) {}
    });
  });
}

fetch("./data/podcast.json", { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
  .then((data) => { PODCAST = data; renderPodcast(); })
  .catch(() => {});
