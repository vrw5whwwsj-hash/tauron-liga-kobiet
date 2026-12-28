(function(){
  const POS = {
    pl: { "środkowa": "środkowa", "rozgrywająca": "rozgrywająca", "atakująca": "atakująca", "przyjmująca": "przyjmująca", "libero": "libero" },
    en: { "środkowa": "middle blocker", "rozgrywająca": "setter", "atakująca": "opposite", "przyjmująca": "outside hitter", "libero": "libero" },
    tr: { "środkowa": "orta", "rozgrywająca": "pasör", "atakująca": "pasör çaprazı", "przyjmująca": "smaçör", "libero": "libero" }
  };
  const LBL = {
    pl: { all: "Wszystkie", tlk: "Do TAURON Ligi Kobiet", foreign: "Do klubów zagranicznych", signed: "Podpisane umowy", rumors: "Plotki", empty: "Brak wpisów.", season: "na sezon %s" },
    en: { all: "All", tlk: "To TAURON Liga Kobiet", foreign: "To foreign clubs", signed: "Signed contracts", rumors: "Rumours", empty: "No entries.", season: "for the %s season" },
    tr: { all: "Tümü", tlk: "TAURON Kadınlar Ligi'ne", foreign: "Yabancı kulüplere", signed: "İmzalanan sözleşmeler", rumors: "Söylentiler", empty: "Kayıt yok.", season: "%s sezonu için" }
  };
  // 12 klubów TAURON Ligi Kobiet (nazwy jak w data/season.json i tabeli) — klasyfikacja po klubie docelowym
  const TLK = [
    "PGE Budowlani Łódź", "ŁKS Commercecon Łódź", "KS DevelopRes Rzeszów",
    "LOTTO Chemik Police", "MOYA Radomka Radom", "Metalkas Pałac Bydgoszcz",
    "UNI Opole", "NETLAND MKS Kalisz", "BKS ZGO Bielsko-Biała",
    "ITA TOOLS Stal Mielec", "Sokół & Hagric Mogilno", "#VolleyWrocław"
  ];
  // charakterystyczne fragmenty nazw — odporność na skrócony zapis klubu docelowego
  const TLK_TOKENS = ["developres", "commercecon", "budowlani łódź", "chemik police",
    "radomka radom", "pałac bydgoszcz", "uni opole", "mks kalisz", "bks zgo",
    "stal mielec", "hagric mogilno", "volleywrocław"];
  function norm(s){
    return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  }
  const TLK_NORM = TLK.map(norm);
  const TLK_TOKENS_NORM = TLK_TOKENS.map(norm);
  function isTLK(club){
    const n = norm(club);
    if(!n) return false;
    if(TLK_NORM.indexOf(n) !== -1) return true;
    return TLK_TOKENS_NORM.some(tok => n.indexOf(tok) !== -1);
  }
  function lang(){ return (typeof LANG !== "undefined" && LBL[LANG]) ? LANG : "pl"; }
  function L(k){ return LBL[lang()][k]; }
  function posLabel(pos){
    if(!pos) return "";
    const p = POS[lang()];
    return (p && p[pos]) || pos;
  }
  // Dopisek sezonu — tylko przy rekordach z polem season (ruchy na sezon
  // inny niż bieżący, wprost nazwany w naszym wpisie źródłowym).
  function seasonNote(it){
    if(!it || !it.season) return "";
    const tpl = LBL[lang()].season || LBL.pl.season;
    return " · " + tpl.replace("%s", it.season);
  }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function initials(name){
    const parts = (name || "?").split(/\s+/).filter(Boolean);
    if(!parts.length) return "?";
    if(parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function byDateDesc(a, b){
    const da = a.date || "", db = b.date || "";
    return da < db ? 1 : da > db ? -1 : 0;
  }
  const state = { tab: "signed", filter: "all" };
  let DATA = { items: [], rumors: [] };
  function currentList(){
    const src = state.tab === "rumors" ? (DATA.rumors || []) : (DATA.items || []);
    const list = src.slice().sort(byDateDesc);
    if(state.filter === "tlk") return list.filter(it => isTLK(it.to));
    if(state.filter === "foreign") return list.filter(it => !isTLK(it.to));
    return list;
  }
  // Liczniki zakładek liczone w obrębie AKTYWNEGO filtra kierunkowego —
  // ta sama klasyfikacja isTLK, której używa lista (bez filtra = wszystkie).
  function countFor(src){
    const list = src || [];
    if(state.filter === "tlk") return list.filter(it => isTLK(it.to)).length;
    if(state.filter === "foreign") return list.filter(it => !isTLK(it.to)).length;
    return list.length;
  }
  function rowHtml(it){
    const rumor = state.tab === "rumors";
    return `<div class="tr-row">
      <span class="tr-ava${rumor ? " tr-dash" : ""}">${esc(initials(it.player))}</span>
      <span class="tr-who"><strong class="tr-name">${esc(it.player)}</strong><span class="tr-pos">${esc(posLabel(it.pos) + seasonNote(it))}</span></span>
      <span class="tr-move"><span class="tr-from">${esc(it.from || "?")}</span> <span class="tr-arrow">»</span> <strong class="tr-to${rumor ? " tr-dashbox" : ""}">${esc(it.to || "?")}</strong></span>
    </div>`;
  }
  function render(){
    const wrap = document.getElementById("transfers-wrap");
    if(!wrap) return;
    const signedN = countFor(DATA.items);
    const rumorsN = countFor(DATA.rumors);
    const list = currentList();
    wrap.innerHTML = `
      <div class="tr-filters" role="group">
        <button type="button" class="tr-pill${state.filter === "all" ? " active" : ""}" data-tr-filter="all">${esc(L("all"))}</button>
        <button type="button" class="tr-pill${state.filter === "tlk" ? " active" : ""}" data-tr-filter="tlk">${esc(L("tlk"))}</button>
        <button type="button" class="tr-pill${state.filter === "foreign" ? " active" : ""}" data-tr-filter="foreign">${esc(L("foreign"))}</button>
      </div>
      <div class="tr-tabs">
        <button type="button" class="tr-tab${state.tab === "signed" ? " active" : ""}" data-tr-tab="signed">${esc(L("signed"))} <span class="tr-count">${signedN}</span></button>
        <button type="button" class="tr-tab${state.tab === "rumors" ? " active" : ""}" data-tr-tab="rumors">${esc(L("rumors"))} <span class="tr-count">${rumorsN}</span></button>
      </div>
      <div class="tr-list">${list.length ? list.map(rowHtml).join("") : `<p class="muted">${esc(L("empty"))}</p>`}</div>`;
  }
  async function loadTransfers(){
    try{
      const r = await fetch("./data/transfers.json?v=" + Date.now());
      const d = await r.json();
      DATA = { items: d.items || [], rumors: d.rumors || [] };
      render();
    }catch(e){ console.error(e); }
  }
  document.addEventListener("click", e => {
    const pill = e.target.closest("[data-tr-filter]");
    if(pill){ state.filter = pill.getAttribute("data-tr-filter"); render(); return; }
    const tab = e.target.closest("[data-tr-tab]");
    if(tab){ state.tab = tab.getAttribute("data-tr-tab"); render(); return; }
    if(e.target.closest("[data-tab=sec-transfers]") || e.target.closest("[data-lang]")) setTimeout(loadTransfers, 50);
  });
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadTransfers);
  else loadTransfers();
})();
