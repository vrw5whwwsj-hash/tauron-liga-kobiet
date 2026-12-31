(() => {
  const paths = {
    "sec-table": "/tabela/",
    "sec-scorers": "/rankingi/",
    "sec-stats": "/porownania-zawodniczek/",
    "sec-schedule": "/terminarz/",
    "sec-cup": "/puchar-polski/",
    "sec-cev": "/liga-mistrzyn/",
    "sec-news": "/newsy/",
    "sec-transfers": "/transfery/",
    "sec-rules": "/regulamin/",
    "sec-lovb": "/lovb/",
    "sec-podcast": "/podcast/",
  };

  document.querySelectorAll("nav.tabs button[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      const path = paths[button.dataset.tab];
      if (!path || !window.goatcounter || typeof window.goatcounter.count !== "function") return;
      window.goatcounter.count({ path });
    });
  });
})();
