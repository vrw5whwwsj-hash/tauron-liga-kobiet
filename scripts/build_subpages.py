#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generator statycznych podstron SEO dla zligowychhal.pl.

Po co: strona główna to aplikacja (index.html + js/app.js), która bez JS jest
prawie pusta dla Google. Ten skrypt generuje dla każdego działu osobny,
prawdziwy adres (katalog/index.html, np. rankingi/index.html) z własnym
<title>, meta description, canonical, tagami OG oraz STATYCZNĄ treścią
startową zbudowaną z data/*.json. Po załadowaniu JS podstrona zachowuje się
jak dotychczasowa aplikacja otwarta na właściwym dziale (deep link —
nawigację obsługuje js/app.js przez history.pushState).

Użycie (z katalogu głównego repo, po każdej zmianie danych w data/*.json):

    python3 scripts/build_subpages.py                 # regeneruje podstrony i sitemap.xml
    python3 scripts/build_subpages.py --cache 286     # dodatkowo podbija wersję cache PWA
                                                      # (?v=NNN w HTML i CACHE w sw.js)

Podstrony trzeba regenerować przy KAŻDEJ zmianie danych (wyniki ligowe,
LOVB, Puchar Polski, rankingi, newsy, transfery), w stagingu przed pushem —
inaczej statyczna treść podstron będzie nieaktualna (aplikacja po załadowaniu
JS i tak pokaże świeże dane, ale Google zobaczy starą wersję).

Pliki wynikowe: <dział>/index.html dla każdego działu z listy PAGES,
sitemap.xml z wszystkimi adresami. Strona główna (index.html) dostaje
statyczną treść pierwszej strony (news + tabela + absencje) wstrzykniętą
w kontenery — aplikacja nadpisuje ją po załadowaniu, zachowanie bez zmian.
"""
import argparse
import html
import json
import re
import sys
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://zligowychhal.pl"

PAGES = [
    # ścieżka, id sekcji, tytuł, opis
    ("/tabela/", "sec-table",
     "Tabela TAURON Ligi Kobiet 2026/27 — Z Ligowych Hal",
     "Aktualna tabela TAURON Ligi Kobiet 2026/27: punkty, zwycięstwa, bilans setów i małych punktów wszystkich 12 drużyn. UNI Opole, Budowlani Łódź, DevelopRes Rzeszów, ŁKS Łódź i reszta stawki."),
    ("/rankingi/", "sec-scorers",
     "Rankingi TAURON Ligi Kobiet 2026/27 — punkty, atak, blok, zagrywka, MVP — Z Ligowych Hal",
     "Rankingi indywidualne TAURON Ligi Kobiet 2026/27 według PLS: najlepiej punktujące, atak, blok, zagrywka, przyjęcie, obrona i klasyfikacja MVP."),
    ("/porownania-zawodniczek/", "sec-stats",
     "Porównania zawodniczek TAURON Ligi Kobiet — box score VBLineup — Z Ligowych Hal",
     "Meczowe porównania zawodniczek TAURON Ligi Kobiet 2026/27 na podstawie box score VBLineup: punkty, atak, blok i asy w kolejnych meczach sezonu."),
    ("/terminarz/", "sec-schedule",
     "Terminarz TAURON Ligi Kobiet 2026/27 — kolejki, daty, wyniki — Z Ligowych Hal",
     "Terminarz rundy zasadniczej TAURON Ligi Kobiet 2026/27: wszystkie 22 kolejki z datami meczów, wynikami i krótkimi relacjami."),
    ("/puchar-polski/", "sec-cup",
     "TAURON Puchar Polski Kobiet 2027 — drabinka i wyniki — Z Ligowych Hal",
     "TAURON Puchar Polski Kobiet 2027: drabinka, wyniki 1/8 i 1/4 finału oraz finałowy turniej w Elblągu (6–7 lutego 2027)."),
    ("/liga-mistrzyn/", "sec-cev",
     "Liga Mistrzyń CEV 2026/27 — tabele grup i wyniki polskich drużyn — Z Ligowych Hal",
     "Liga Mistrzyń CEV 2026/27: tabele wszystkich grup fazy grupowej oraz wyniki UNI Opole, DevelopResu Rzeszów i Budowlanych Łódź."),
    ("/newsy/", "sec-news",
     "Newsy — TAURON Liga Kobiet i Liga Mistrzyń — Z Ligowych Hal",
     "Bieżące newsy o TAURON Lidze Kobiet, Lidze Mistrzyń CEV i polskich siatkarkach: wyniki, transfery, kontuzje i zapowiedzi meczów."),
    ("/lovb/", "sec-lovb",
     "LOVB — League One Volleyball 2026/27 — wyniki, tabele, Polki w lidze — Z Ligowych Hal",
     "LOVB (League One Volleyball) 2026/27: wyniki, tabele konferencji i najbliższe mecze. Polki i byłe Wilczyce z UNI Opole w lidze: Aleksandra Szczygłowska, Uxue Guereca, Hanna Hellvig, Jenni Nogueras."),
    ("/transfery/", "sec-transfers",
     "Transfery siatkówki kobiet — Z Ligowych Hal",
     "Transfery siatkówki kobiet: podpisane umowy oraz plotki i doniesienia transferowe — TAURON Liga Kobiet i kluby zagraniczne. Kto przyszedł, kto odszedł."),
    ("/regulamin/", "sec-rules",
     "Regulamin i punktacja TAURON Ligi Kobiet — Z Ligowych Hal",
     "Punktacja i zasady kolejności w tabeli TAURON Ligi Kobiet: 3/2/1/0 punktów, tie-breaki i system rozgrywek (12 drużyn, 22 kolejki, play-off 1–8)."),
    ("/podcast/", "sec-podcast",
     "Podcast „Behind the Net” Bartłomieja Dąbrowskiego — Z Ligowych Hal",
     "„Behind the Net” — podcast Bartłomieja Dąbrowskiego, trenera UNI Opole: rozmowy z ludźmi siatkówki o drodze na szczyt, presji i kulisach karier. Odtwarzacz YouTube, odcinek #01 z Dawidem Michorem — premiera 4 stycznia 2027."),
]


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def load(name):
    with open(ROOT / "data" / name, encoding="utf-8") as f:
        return json.load(f)


def ratio(a, b):
    if not b and not a:
        return 0.0
    if not b:
        return 999.0
    return a / b


def fmt_ratio(a, b):
    if not a and not b:
        return "—"
    return f"{ratio(a, b):.3f}"


# ---------- tabela ligowa (logika zgodna z computeTable w js/app.js) ----------
def league_table(season, matches):
    teams = {t["id"]: dict(t, played=0, pts=0, w=0, l=0, sw=0, sl=0, pw=0, pl=0)
             for t in season["teams"]}
    for rnd in matches.get("rounds", []):
        for m in rnd.get("matches", []):
            if not m.get("score") or not isinstance(m.get("sets"), list) or len(m["sets"]) < 3:
                continue
            home, away = teams.get(m["home"]), teams.get(m["away"])
            if not home or not away:
                continue
            hs, as_ = m["score"]
            home["played"] += 1
            away["played"] += 1
            home["sw"] += hs
            home["sl"] += as_
            away["sw"] += as_
            away["sl"] += hs
            for hp, ap in m["sets"]:
                home["pw"] += hp
                home["pl"] += ap
                away["pw"] += ap
                away["pl"] += hp
            if hs > as_:
                home["w"] += 1
                away["l"] += 1
            else:
                away["w"] += 1
                home["l"] += 1
            home["pts"] += 3 if hs == 3 and as_ <= 1 else 2 if hs == 3 else 1 if as_ == 3 and hs == 2 else 0
            away["pts"] += 3 if as_ == 3 and hs <= 1 else 2 if as_ == 3 else 1 if hs == 3 and as_ == 2 else 0
    rows = list(teams.values())
    rows.sort(key=lambda x: (-x["pts"], -x["w"], -ratio(x["sw"], x["sl"]),
                             -ratio(x["pw"], x["pl"]), x["name"]))
    return rows


def table_html(rows):
    body = ""
    for i, x in enumerate(rows):
        cls = "po" if i < 8 else "rel" if i == 11 else ""
        body += (f'<tr class="{cls}"><td class="pos">{i + 1}</td>'
                 f'<td class="team">{esc(x["name"])}</td><td>{x["played"]}</td>'
                 f'<td><strong>{x["pts"]}</strong></td><td>{x["w"]}-{x["l"]}</td>'
                 f'<td>{x["sw"]}:{x["sl"]}</td><td>{fmt_ratio(x["sw"], x["sl"])}</td>'
                 f'<td>{fmt_ratio(x["pw"], x["pl"])}</td></tr>')
    return ('<div class="table-scroll"><table class="standings"><thead><tr>'
            "<th>#</th><th>Drużyna</th><th>M</th><th>Pkt</th><th>W-P</th>"
            "<th>Sety</th><th>S-ratio</th><th>P-ratio</th></tr></thead>"
            f"<tbody>{body}</tbody></table></div>")


def front_news_html(news):
    items = news.get("items") or []
    if not items:
        return ""
    n = items[0]
    return (f'<div class="front-kicker">Najnowszy news</div>'
            f'<div class="front-date">{esc(n.get("d", ""))}</div>'
            f'<h2>{esc(n.get("t", ""))}</h2>'
            f'<p class="front-lead">{esc((n.get("b") or "")[:600])}</p>')


def injuries_html(season):
    out = ""
    for i in season.get("injuries", []):
        out += (f'<div class="card"><strong>{esc(i.get("player", ""))}</strong> · '
                f'{esc(i.get("team", ""))}<p>{esc(i.get("note", ""))}</p>'
                f'<div class="muted">Aktualizacja {esc(i.get("updated", ""))}</div></div>')
    return out or '<p class="muted">Brak zgłoszonych absencji.</p>'


# ---------- rankingi ----------
RANK_VALUE = {
    "mvp": ("MVP", lambda p: p.get("mvp", p.get("pts", "—"))),
    "points": ("Punkty", lambda p: p.get("pts", "—")),
    "attack": ("Atak", lambda p: p.get("attack", "—")),
    "block": ("Bloki", lambda p: p.get("block", "—")),
    "serve": ("Asy", lambda p: p.get("ace", "—")),
    "receive": ("Pozytywne %", lambda p: p.get("posPct", "—")),
    "dig": ("Obrony", lambda p: p.get("digs", "—")),
}


def scorers_html(scorers):
    out = f'<div class="note">{esc(scorers.get("note", ""))}</div>'
    for r in scorers.get("rankings", []):
        label, getter = RANK_VALUE.get(r.get("id"), ("Wartość", lambda p: p.get("pts", "—")))
        body = ""
        for p in (r.get("players") or [])[:5]:
            body += (f'<tr><td class="pos">{esc(p.get("rank", ""))}</td>'
                     f'<td class="team">{esc(p.get("name", ""))}<span class="p-club">{esc(p.get("team", ""))}</span></td>'
                     f'<td class="c-club">{esc(p.get("team", ""))}</td><td class="c-m">{esc(p.get("matches", "—"))}</td>'
                     f'<td class="c-sets">{esc(p.get("sets", "—"))}</td><td><strong>{esc(getter(p))}</strong></td></tr>')
        out += (f'<div class="card"><h2>{esc(r.get("title", ""))}</h2>'
                '<div class="table-scroll"><table class="standings"><thead><tr>'
                f"<th>#</th><th>Zawodniczka</th><th class=\"c-club\">Klub</th><th class=\"c-m\">M</th><th class=\"c-sets\">Sety</th><th>{esc(label)}</th>"
                f"</tr></thead><tbody>{body}</tbody></table></div></div>")
    return out


# ---------- porównania ----------
def comparisons_html(comp, season):
    names = {t["id"]: t["name"] for t in season["teams"]}
    out = ""
    rounds = sorted(comp.get("rounds", []), key=lambda r: r.get("round", 0), reverse=True)[:3]
    for rnd in rounds:
        for m in rnd.get("matches", []):
            score = m.get("score") or ["–", "–"]
            out += (f'<article class="card"><div class="muted">{esc(m.get("date", ""))} · '
                    f'{esc(rnd.get("round", ""))}. kolejka</div>'
                    f'<div class="match"><div class="side">{esc(names.get(m["home"], m["home"]))}</div>'
                    f'<div class="mid"><strong>{score[0]}:{score[1]}</strong></div>'
                    f'<div class="side away">{esc(names.get(m["away"], m["away"]))}</div></div>')
            if m.get("mvp"):
                out += f'<p class="muted">MVP: {esc(m["mvp"])}</p>'
            pairs = ""
            for pr in m.get("pairs", []):
                h, a = pr.get("home") or {}, pr.get("away") or {}
                hp = (h.get("stats") or {}).get("pts", "—")
                ap = (a.get("stats") or {}).get("pts", "—")
                pairs += (f'<li><strong>{esc(h.get("name", ""))}</strong> ({esc(h.get("pos", ""))}) '
                          f'{esc(hp)} pkt – <strong>{esc(a.get("name", ""))}</strong> '
                          f'({esc(a.get("pos", ""))}) {esc(ap)} pkt</li>')
            if pairs:
                out += f"<ul>{pairs}</ul>"
            out += "</article>"
    return out


# ---------- terminarz ----------
def match_line(m, names):
    score = m.get("score")
    mid = f'{score[0]}:{score[1]}' if score else "– : –"
    when = " ".join(x for x in [m.get("date", ""), m.get("time", "")] if x)
    venue = m.get("venue", "")
    return (f'<div class="muted">{esc(when)}{" · " + esc(venue) if venue else ""}</div>'
            f'<div class="match"><div class="side">{esc(names.get(m["home"], m["home"]))}</div>'
            f'<div class="mid"><strong>{mid}</strong></div>'
            f'<div class="side away">{esc(names.get(m["away"], m["away"]))}</div></div>')


def schedule_html(matches, season):
    names = {t["id"]: t["name"] for t in season["teams"]}
    rounds = matches.get("rounds", [])
    out = ""
    upcoming = [r for r in rounds if any(not m.get("score") for m in r.get("matches", []))]
    last_played = [r for r in rounds if r.get("matches") and all(m.get("score") for m in r["matches"])]
    if last_played:
        r = last_played[-1]
        out += (f'<div class="card"><h2>Ostatnia rozegrana: {esc(r.get("label", ""))} '
                f'({esc(r.get("window", ""))})</h2>'
                + "".join(match_line(m, names) for m in r["matches"]) + "</div>")
    for r in upcoming[:2]:
        out += (f'<div class="card"><h2>{esc(r.get("label", ""))} ({esc(r.get("window", ""))})</h2>'
                + "".join(match_line(m, names) for m in r.get("matches", [])) + "</div>")
    return out


# ---------- Liga Mistrzyń ----------
def cev_html(cev):
    teams = cev["teams"]
    results = cev.get("results", {})

    def pairs(ids):
        return [(a, b) for a in ids for b in ids if a != b]

    out = ""
    polish = {"opole", "rzeszow", "budowlani"}
    polish_matches = []
    for g in cev.get("groups", []):
        stats = {tid: dict(played=0, w=0, l=0, pts=0, sw=0, sl=0, pw=0, pl=0) for tid in g["teams"]}
        for home, away in pairs(g["teams"]):
            r = results.get(f"{home}-{away}")
            if not r or not r.get("score") or not r.get("sets"):
                continue
            H, A = stats[home], stats[away]
            hs, as_ = r["score"]
            H["played"] += 1
            A["played"] += 1
            H["sw"] += hs
            H["sl"] += as_
            A["sw"] += as_
            A["sl"] += hs
            for hp, ap in r["sets"]:
                H["pw"] += hp
                H["pl"] += ap
                A["pw"] += ap
                A["pl"] += hp
            if hs > as_:
                H["w"] += 1
                A["l"] += 1
            else:
                A["w"] += 1
                H["l"] += 1
            H["pts"] += 3 if hs == 3 and as_ <= 1 else 2 if hs == 3 else 1 if as_ == 3 and hs == 2 else 0
            A["pts"] += 3 if as_ == 3 and hs <= 1 else 2 if as_ == 3 else 1 if hs == 3 and as_ == 2 else 0
            if home in polish or away in polish:
                polish_matches.append((home, away, r))
        rows = sorted(stats.items(), key=lambda kv: (-kv[1]["w"], -kv[1]["pts"],
                                                     -ratio(kv[1]["sw"], kv[1]["sl"]),
                                                     -ratio(kv[1]["pw"], kv[1]["pl"])))
        body = ""
        for i, (tid, x) in enumerate(rows):
            nm = teams.get(tid, {}).get("short", tid)
            body += (f'<tr><td class="pos">{i + 1}</td><td class="team">{esc(nm)}</td>'
                     f'<td>{x["played"]}</td><td>{x["w"]}</td><td>{x["l"]}</td>'
                     f'<td><strong>{x["pts"]}</strong></td><td>{x["sw"]}:{x["sl"]}</td></tr>')
        out += (f'<div class="card"><h2>Tabela grupy {esc(g["id"])}</h2>'
                '<div class="table-scroll"><table class="standings"><thead><tr>'
                "<th>#</th><th>Drużyna</th><th>M</th><th>Z</th><th>P</th><th>Pkt</th><th>Sety</th>"
                f"</tr></thead><tbody>{body}</tbody></table></div></div>")
    if polish_matches:
        out += '<div class="card"><h2>Wyniki polskich drużyn</h2>'
        for home, away, r in polish_matches:
            hn = teams.get(home, {}).get("name", home)
            an = teams.get(away, {}).get("name", away)
            sets = ", ".join(f"{a}:{b}" for a, b in r.get("sets", []))
            out += (f'<div class="match"><div class="side">{esc(hn)}</div>'
                    f'<div class="mid"><strong>{r["score"][0]}:{r["score"][1]}</strong></div>'
                    f'<div class="side away">{esc(an)}</div></div>'
                    f'<div class="muted">Sety: {esc(sets)}</div>')
        out += "</div>"
    return out


# ---------- newsy ----------
def news_html(news, limit=15):
    out = ""
    for n in (news.get("items") or [])[:limit]:
        body = re.sub(r"<[^>]+>", "", n.get("b") or "")
        if len(body) > 320:
            body = body[:320].rsplit(" ", 1)[0] + "…"
        out += (f'<article class="card news-card"><div class="muted">{esc(n.get("d", ""))}</div>'
                f'<h3>{esc(n.get("t", ""))}</h3><p>{esc(body)}</p></article>')
    return out


# ---------- transfery ----------
def tr_initials(name):
    parts = [p for p in str(name or "?").split() if p]
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def tr_row(it, rumor=False):
    ava_cls = "tr-ava tr-dash" if rumor else "tr-ava"
    to_cls = "tr-to tr-dashbox" if rumor else "tr-to"
    # Dopisek sezonu tylko przy rekordach z polem season (jak w js/transfers.js).
    pos_txt = it.get("pos", "")
    if it.get("season"):
        pos_txt = f'{pos_txt} · na sezon {it["season"]}'
    return (f'<div class="tr-row"><span class="{ava_cls}">{esc(tr_initials(it.get("player", "")))}</span>'
            f'<span class="tr-who"><strong class="tr-name">{esc(it.get("player", ""))}</strong>'
            f'<span class="tr-pos">{esc(pos_txt)}</span></span>'
            f'<span class="tr-move"><span class="tr-from">{esc(it.get("from", ""))}</span> '
            f'<span class="tr-arrow">»</span> <strong class="{to_cls}">{esc(it.get("to", ""))}</strong></span></div>')


# Lustrzana kopia klasyfikacji z js/transfers.js (isTLK) — liczniki zakładek
# liczone tą samą funkcją klasyfikującą, w obrębie aktywnego filtra.
TR_TLK = ["PGE Budowlani Łódź", "ŁKS Commercecon Łódź", "KS DevelopRes Rzeszów",
          "LOTTO Chemik Police", "MOYA Radomka Radom", "Metalkas Pałac Bydgoszcz",
          "UNI Opole", "NETLAND MKS Kalisz", "BKS ZGO Bielsko-Biała",
          "ITA TOOLS Stal Mielec", "Sokół & Hagric Mogilno", "#VolleyWrocław"]
TR_TLK_TOKENS = ["developres", "commercecon", "budowlani łódź", "chemik police",
                 "radomka radom", "pałac bydgoszcz", "uni opole", "mks kalisz",
                 "bks zgo", "stal mielec", "hagric mogilno", "volleywrocław"]


def tr_norm(s):
    import unicodedata
    s = unicodedata.normalize("NFD", (s or "").lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", s).strip()


TR_TLK_NORM = [tr_norm(x) for x in TR_TLK]
TR_TLK_TOKENS_NORM = [tr_norm(x) for x in TR_TLK_TOKENS]


def tr_is_tlk(club):
    n = tr_norm(club)
    if not n:
        return False
    if n in TR_TLK_NORM:
        return True
    return any(tok in n for tok in TR_TLK_TOKENS_NORM)


def tr_count(rows, filt):
    # Odpowiednik countFor() z js/transfers.js.
    if filt == "tlk":
        return sum(1 for it in rows if tr_is_tlk(it.get("to")))
    if filt == "foreign":
        return sum(1 for it in rows if not tr_is_tlk(it.get("to")))
    return len(rows)


def transfers_html(transfers):
    # Statyczny odpowiednik domyślnego widoku js/transfers.js (zakładka
    # „Podpisane umowy”, filtr „Wszystkie”); po załadowaniu JS aplikacja
    # przejmuje renderowanie (zakładki i filtry działają bez przeładowania,
    # a liczniki przelicza countFor() z js/transfers.js dla aktywnego filtra).
    items = sorted(transfers.get("items", []),
                   key=lambda it: it.get("date", ""), reverse=True)
    rumors = transfers.get("rumors", [])
    out = ('<div class="tr-filters" role="group">'
           '<button type="button" class="tr-pill active" data-tr-filter="all">Wszystkie</button>'
           '<button type="button" class="tr-pill" data-tr-filter="tlk">Do TAURON Ligi Kobiet</button>'
           '<button type="button" class="tr-pill" data-tr-filter="foreign">Do klubów zagranicznych</button></div>'
           '<div class="tr-tabs">'
           f'<button type="button" class="tr-tab active" data-tr-tab="signed">Podpisane umowy <span class="tr-count">{tr_count(items, "all")}</span></button>'
           f'<button type="button" class="tr-tab" data-tr-tab="rumors">Plotki <span class="tr-count">{tr_count(rumors, "all")}</span></button></div>'
           '<div class="tr-list">'
           + "".join(tr_row(it) for it in items)
           + "</div>")
    return out


# ---------- LOVB ----------
def lovb_table(lovb, conf):
    teams = lovb["teams"]
    stats = {tid: dict(played=0, w=0, l=0, sw=0, sl=0, pw=0, pl=0)
             for tid, t in teams.items() if t.get("conf") == conf}
    for r in lovb.get("results", []):
        if not r.get("score"):
            continue
        hs, as_ = r["score"]
        H, A = stats.get(r["home"]), stats.get(r["away"])
        if H:
            H["played"] += 1
            H["sw"] += hs
            H["sl"] += as_
            H["w" if hs > as_ else "l"] += 1
        if A:
            A["played"] += 1
            A["sw"] += as_
            A["sl"] += hs
            A["w" if as_ > hs else "l"] += 1
        for hp, ap in r.get("sets", []):
            if H:
                H["pw"] += hp
                H["pl"] += ap
            if A:
                A["pw"] += ap
                A["pl"] += hp

    def pct(w, n):
        return w / n if n else 0.0

    rows = sorted(stats.items(), key=lambda kv: (-pct(kv[1]["w"], kv[1]["played"]),
                                                  -pct(kv[1]["sw"], kv[1]["sw"] + kv[1]["sl"]),
                                                  -pct(kv[1]["pw"], kv[1]["pw"] + kv[1]["pl"])))
    body = ""
    for i, (tid, x) in enumerate(rows):
        wp = f'{x["w"] / x["played"]:.3f}' if x["played"] else "—"
        body += (f'<tr><td class="pos">{i + 1}</td><td class="team">{esc(teams[tid]["name"])}</td>'
                 f'<td>{x["played"]}</td><td>{x["w"]}</td><td>{x["l"]}</td>'
                 f'<td>{x["sw"]}:{x["sl"]}</td><td>{wp}</td></tr>')
    return ('<div class="table-scroll"><table class="standings"><thead><tr>'
            "<th>#</th><th>Drużyna</th><th>M</th><th>Z</th><th>P</th><th>Sety</th><th>% zw.</th>"
            f"</tr></thead><tbody>{body}</tbody></table></div>")


def lovb_fragments(lovb):
    teams = lovb["teams"]

    def nm(tid):
        return teams.get(tid, {}).get("name", tid)

    players = ""
    for p in lovb.get("players", []):
        note = p.get("note") or {}
        txt = note.get("pl", "") if isinstance(note, dict) else str(note)
        players += (f'<div class="card"><strong>{esc(p.get("name", ""))}</strong>'
                    f'<p>{esc(txt)}</p></div>')
    results = ""
    for r in reversed(lovb.get("results", [])):
        if not r.get("score"):
            continue
        sets = ", ".join(f"{a}:{b}" for a, b in r.get("sets", []))
        results += (f'<article class="card"><div class="muted">{esc(r.get("date", ""))} · '
                    f'{esc(r.get("venue", ""))}</div>'
                    f'<div class="match"><div class="side">{esc(nm(r["home"]))}</div>'
                    f'<div class="mid"><strong>{r["score"][0]}:{r["score"][1]}</strong></div>'
                    f'<div class="side away">{esc(nm(r["away"]))}</div></div>'
                    f'<div class="muted">Sety: {esc(sets)}</div></article>')
    upcoming = ""
    warsaw = ZoneInfo("Europe/Warsaw")
    for m in lovb.get("upcoming", []):
        when = ""
        try:
            dt = datetime.fromisoformat(m["dt"])
            when = dt.astimezone(warsaw).strftime("%d.%m.%Y, %H:%M")
        except Exception:
            when = esc(m.get("dt", ""))
        upcoming += (f'<article class="card"><div class="muted">{esc(when)} czasu polskiego · '
                     f'{esc(m.get("venue", ""))}</div>'
                     f'<div class="match"><div class="side">{esc(nm(m["home"]))}</div>'
                     f'<div class="mid"><strong>– : –</strong></div>'
                     f'<div class="side away">{esc(nm(m["away"]))}</div></div></article>')
    teams_html = "".join(
        f'<p><strong>{esc(t["name"])}</strong> · {esc(t.get("city", ""))} · {esc(t.get("venue", ""))}</p>'
        for t in teams.values())
    return {
        "lovb-players": players,
        "lovb-table-east": lovb_table(lovb, "east"),
        "lovb-table-west": lovb_table(lovb, "west"),
        "lovb-results": results,
        "lovb-upcoming": upcoming,
        "lovb-teams": teams_html,
    }


# ---------- składanie stron ----------
def inject(page_html, container_id, fragment, article=False):
    if article:
        pat = re.compile(r'(<article[^>]*id="' + re.escape(container_id) + r'")></article>')
        return pat.sub(lambda mo: mo.group(1) + ">" + fragment + "</article>", page_html, count=1)
    pat = re.compile(r'(<div id="' + re.escape(container_id) + r'")></div>')
    return pat.sub(lambda mo: mo.group(1) + ">" + fragment + "</div>", page_html, count=1)


def build_page(template, path, section, title, description, fragments):
    out = template
    out = out.replace("<head>", '<head>\n  <base href="/" />', 1)
    out = re.sub(r"<title>.*?</title>", f"<title>{esc(title)}</title>", out, count=1)
    out = re.sub(r'(<meta name="description" content=")[^"]*(")',
                 lambda mo: mo.group(1) + esc(description) + mo.group(2), out, count=1)
    url = BASE_URL + path
    out = re.sub(r'(<link rel="canonical" href=")[^"]*(")',
                 lambda mo: mo.group(1) + url + mo.group(2), out, count=1)
    og = (f'\n  <meta property="og:type" content="website" />'
          f'\n  <meta property="og:site_name" content="Z Ligowych Hal" />'
          f'\n  <meta property="og:title" content="{esc(title)}" />'
          f'\n  <meta property="og:description" content="{esc(description)}" />'
          f'\n  <meta property="og:url" content="{url}" />'
          f'\n  <meta name="twitter:card" content="summary" />')
    out = out.replace('<link rel="manifest"', og + '\n  <link rel="manifest"', 1)
    # aktywna sekcja i zakładka nawigacji
    if section != "sec-table":
        out = out.replace('<section id="sec-table" class="active">', '<section id="sec-table">', 1)
        out = re.sub(r'(<section id="' + section + r'")>', r'\1 class="active">', out, count=1)
        out = out.replace('<button class="active" data-tab="sec-table"', '<button data-tab="sec-table"', 1)
        out = out.replace(f'<button data-tab="{section}"', f'<button class="active" data-tab="{section}"', 1)
    for cid, frag in fragments.items():
        if cid == "front-news":
            out = inject(out, cid, frag, article=True)
        else:
            out = inject(out, cid, frag)
    return out


def build_sitemap(today):
    urls = [(BASE_URL + "/", "1.0", "daily")]
    urls += [(BASE_URL + p, "0.8", "daily") for p, *_ in PAGES]
    body = "".join(
        f'  <url>\n    <loc>{u}</loc>\n    <lastmod>{today}</lastmod>\n'
        f'    <changefreq>{cf}</changefreq>\n    <priority>{pr}</priority>\n  </url>\n'
        for u, pr, cf in urls)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + body + "</urlset>\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", type=int, default=None,
                    help="podbij wersję cache PWA do vNNN (?v= w HTML i CACHE w sw.js)")
    args = ap.parse_args()

    template_path = ROOT / "index.html"
    template = template_path.read_text(encoding="utf-8")

    if args.cache:
        template = re.sub(r"\?v=\d+", f"?v={args.cache}", template)
        sw_path = ROOT / "sw.js"
        sw = sw_path.read_text(encoding="utf-8")
        sw = re.sub(r"tlk-2026-27-v\d+", f"tlk-2026-27-v{args.cache}", sw)
        sw_path.write_text(sw, encoding="utf-8")
        print(f"cache PWA -> v{args.cache}")

    season = load("season.json")
    matches = load("matches.json")
    scorers = load("scorers.json")
    news = load("news.json")
    cev = load("cev.json")
    lovb = load("lovb.json")
    transfers = load("transfers.json")
    comp = load("comparisons.json")

    rows = league_table(season, matches)
    front_fragments = {
        "front-news": front_news_html(news),
        "table-wrap": table_html(rows),
        "injuries": injuries_html(season),
    }
    fragments_by_section = {
        "sec-table": front_fragments,
        "sec-scorers": {"scorers-wrap": scorers_html(scorers)},
        "sec-stats": {"vbstats-wrap": comparisons_html(comp, season)},
        "sec-schedule": {"schedule-wrap": schedule_html(matches, season)},
        "sec-cup": {},
        "sec-cev": {"cev-table": cev_html(cev)},
        "sec-news": {"news": news_html(news)},
        "sec-lovb": lovb_fragments(lovb),
        "sec-transfers": {"transfers-wrap": transfers_html(transfers)},
        "sec-rules": {},
        "sec-podcast": {},
    }

    # strona główna: statyczna treść pierwszej strony (JS nadpisze po załadowaniu)
    home = template
    for cid, frag in front_fragments.items():
        home = inject(home, cid, frag, article=(cid == "front-news"))
    template_path.write_text(home, encoding="utf-8")
    print("index.html: wstrzyknięto statyczną treść pierwszej strony")

    for path, section, title, description in PAGES:
        page = build_page(template, path, section, title, description,
                          fragments_by_section.get(section, {}))
        out_dir = ROOT / path.strip("/")
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "index.html").write_text(page, encoding="utf-8")
        print(f"{path} -> {out_dir / 'index.html'}")

    (ROOT / "sitemap.xml").write_text(build_sitemap(date.today().isoformat()), encoding="utf-8")
    print("sitemap.xml: zaktualizowano")
    return 0


if __name__ == "__main__":
    sys.exit(main())
