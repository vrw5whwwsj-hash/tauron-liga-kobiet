(function(){
  async function loadTransfers(){
    try{
      const r = await fetch("./data/transfers.json?v="+Date.now());
      const d = await r.json();
      const wrap = document.getElementById("transfers-wrap");
      if(!wrap) return;
      if(!d.items || !d.items.length){ wrap.innerHTML = "<p>Brak wpisów.</p>"; return; }
      wrap.innerHTML = d.items.map(t => `
        <div class="card" style="margin-bottom:12px">
          <strong>${t.player}</strong> <span class="muted">(${t.pos||""})</span><br>
          <span>${t.from||"?"} → <b>${t.to}</b></span>
          ${t.date ? `<span class="muted"> · ${t.date}</span>` : ""}
          <p style="margin:6px 0 0">${t.bio||""}</p>
          ${t.source ? `<small class="muted">Źródło: ${t.source}</small>` : ""}
        </div>`).join("");
    }catch(e){ console.error(e); }
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", loadTransfers);
  else loadTransfers();
  document.addEventListener("click", e => {
    if(e.target.closest("[data-tab=sec-transfers]")) setTimeout(loadTransfers, 50);
  });
})();
