# Podstrony SEO — jak to działa

Od 23.12.2026 każdy dział strony ma własny adres i statyczną podstronę:

| Adres | Dział |
|---|---|
| `/` | Pierwsza strona (news + tabela + absencje) |
| `/tabela/` | Tabela TAURON Ligi Kobiet |
| `/rankingi/` | Rankingi indywidualne PLS |
| `/porownania-zawodniczek/` | Porównania zawodniczek (VBLineup) |
| `/terminarz/` | Terminarz rundy zasadniczej |
| `/puchar-polski/` | TAURON Puchar Polski Kobiet |
| `/liga-mistrzyn/` | Liga Mistrzyń CEV |
| `/newsy/` | Newsy |
| `/lovb/` | LOVB — League One Volleyball |
| `/transfery/` | Transfery |
| `/regulamin/` | Regulamin i punktacja |

## Regeneracja (WAŻNE przy każdej zmianie danych)

Podstrony to statyczne pliki `<dział>/index.html` generowane z `data/*.json`.
Po **każdej** zmianie danych (wyniki, rankingi, newsy, LOVB, puchar, transfery)
uruchom w stagingu przed pushem:

```bash
python3 scripts/build_subpages.py            # podstrony + sitemap.xml
python3 scripts/build_subpages.py --cache NNN  # + podbicie wersji cache PWA
```

Generator odświeża też statyczną treść pierwszej strony w `index.html`
i `sitemap.xml` (wszystkie adresy z datą modyfikacji). Bez regeneracji
Google widzi nieaktualną treść podstron (aplikacja po załadowaniu JS pokazuje
świeże dane, więc użytkownicy różnicy nie widzą).

## Jak działa nawigacja

- `js/app.js` (`TAB_PATHS`, `show()`, `popstate`) aktualizuje adres przez
  `history.pushState` przy klikaniu działów; wejście na podstronę otwiera
  właściwy dział; przyciski wstecz/dalej działają.
- Podstrony mają `<base href="/">`, dzięki czemu względne ścieżki aplikacji
  (`./css`, `./js`, `./data`) działają z każdego katalogu.
- Ścieżki w `js/analytics.js` odpowiadają adresom podstron (GoatCounter).
- `sitemap.xml` jest zgłoszony w Google Search Console — po dodaniu nowego
  działu dopisz go do `PAGES` w `scripts/build_subpages.py`, do `TAB_PATHS`
  w `js/app.js` i do mapy w `js/analytics.js`, a potem zregeneruj.
