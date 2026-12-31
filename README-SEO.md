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
| `/podcast/` | Podcast „Behind the Net” (poza menu; link z bloku na pierwszej stronie) |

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

## Stopka i linki społecznościowe

Stopka (`footer.paper-footer`) jest częścią szablonu `index.html` — generator
kopiuje ją do wszystkich podstron przy regeneracji, więc zmiany w stopce
(adres strony, X, link do Strony „Z ligowych hal" na Facebooku, licznik
odwiedzin) wprowadzaj tylko w `index.html` i regeneruj podstrony jak zwykle.

## Tabele na telefonie (responsywność)

Żadna tabela nie może wychodzić poza ekran telefonu (~390 px) ani rozpychać
strony w poziomie; strona jako całość nigdy nie przewija się w poziomie.
Zasady są zaimplementowane w `css/app.css` (media query `max-width: 620px`)
i wymagają klas w markupie tabel rankingów — generują je `js/app.js`
(`renderScorers`) oraz `scorers_html` w `scripts/build_subpages.py`:

- komórka z nazwiskiem zawiera dodatkowo `<span class="p-club">KLUB</span>`
  (na desktopie ukryty; na telefonie klub pokazuje się małą czcionką POD
  nazwiskiem, a nazwisko nigdy się nie łamie),
- kolumny pomocnicze mają klasy `c-club` (Klub), `c-m` (M), `c-sets` (Sety),
  `c-n` (liczba przyjęć), `c-stuffavg` (Wyblok/set) — na telefonie są ukryte,
  dzięki czemu tabele rankingów mieszczą się w szerokości ekranu,
- tabela grupy LM CEV (`js/cev.js`) jest owinięta w `.table-scroll`,
  a na telefonie CSS chowa kolumny RS i RP (8. i 10.),
- pozostałe tabele są owinięte w `.table-scroll` (`overflow-x: auto`) —
  gdyby któraś nie mieściła się w ekranie, przewija się tylko wewnątrz
  własnego kontenera, nigdy cała strona.

Przy dodawaniu nowego rankingu lub tabeli trzymaj się tych klas; po zmianie
regeneruj podstrony jak zwykle.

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
