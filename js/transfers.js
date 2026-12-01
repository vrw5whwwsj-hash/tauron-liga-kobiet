(function(){
  const POS = {
    pl: { "środkowa": "środkowa", "rozgrywająca": "rozgrywająca", "atakująca": "atakująca", "przyjmująca": "przyjmująca", "libero": "libero" },
    en: { "środkowa": "middle blocker", "rozgrywająca": "setter", "atakująca": "opposite", "przyjmująca": "outside hitter", "libero": "libero" },
    tr: { "środkowa": "orta", "rozgrywająca": "pasör", "atakująca": "pasör çaprazı", "przyjmująca": "smaçör", "libero": "libero" }
  };
  function posLabel(pos){
    if(!pos) return "";
    const lang = (typeof LANG !== "undefined" && POS[LANG]) ? LANG : "pl";
    return POS[lang][pos] || pos;
  }
  function sourceLabel(){
    if(typeof t === "function") return t("sourceLabel") || "Źródło";
    return "Źródło";
  }
  async function loadTransfers(){
    try{
      const r = await fetch("./data/transfers.json?v="+Date.now());
      const d = await r.json();
      const wrap = document.getElementById("transfers-wrap");
      if(!wrap) return;
      if(!d.items || !d.items.length){ wrap.innerHTML = "<p>Brak wpisów.</p>"; return; }
      wrap.innerHTML = d.items.map(t => `
        <div class="card" style="margin-bottom:12px">
          <strong>${t.player}</strong> <span class="muted">(${posLabel(t.pos)})</span><br>
          <span>${t.from||"?"} → <b>${t.to}</b></span>
          ${t.date ? `<span class="muted"> · ${t.date}</span>` : ""}
          <p style="margin:6px 0 0">${t.bio||""}</p>
          ${t.source ? `<small class="muted">${sourceLabel()}: ${t.source}</small>` : ""}
        </div>`).join("");
    }catch(e){ console.error(e); }
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", loadTransfers);
  else loadTransfers();
  document.addEventListener("click", e => {
    if(e.target.closest("[data-tab=sec-transfers]") || e.target.closest("[data-lang]")) setTimeout(loadTransfers, 50);
  });
})();
