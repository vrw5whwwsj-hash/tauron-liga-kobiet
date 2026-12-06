#!/usr/bin/env python3
"""VolleyNews Guard - ochrona danych strony zligowychhal.pl (tylko biblioteka standardowa).

Sprawdza stan plikow w HEAD. Jesli cos jest zepsute (pusty plik, PLACEHOLDER,
obciete dane, zly skladnia JS), przywraca najnowsza poprawna wersje z historii gita,
podbija cache (index.html ?v=, sw.js tlk-2026-27-vNNN), commituje i pushuje.
Gdy wszystko jest poprawne - nic nie zmienia.

Zmienne srodowiskowe:
  GUARD_NO_PUSH=1   - commit lokalnie, bez pusha (testy lokalne)
  GUARD_NO_COMMIT=1 - tylko sprawdzenie i naprawa w working tree
"""
import json
import os
import re
import subprocess
import sys
import tempfile

TEAM_IDS = {"bud", "dev", "opo", "bks", "lks", "che", "mie", "byd", "rad", "kal", "mog", "wro"}
REQUIRED_DATA = ["data/matches.json", "data/season.json", "data/news.json"]
MIN_NEWS = 50
MIN_MATCHES = 130
ROUNDS = 22
BAD_PATTERNS = [
    (re.compile(r"place[\s_\-]?holder", re.I), "zawiera PLACEHOLDER"),
    (re.compile(r"FULL_CONTENT_FROM_FILE", re.I), "zawiera FULL_CONTENT_FROM_FILE"),
    (re.compile(r"\$\("), "zawiera $( (podstawienie powloki)"),
]
MAX_HISTORY = 400


def git(*args, check=True, text=True):
    r = subprocess.run(["git", *args], capture_output=True, text=text)
    if check and r.returncode != 0:
        raise RuntimeError("git %s: %s" % (" ".join(args), r.stderr.strip()))
    return r


def read_head(path):
    r = git("show", "HEAD:" + path, check=False, text=False)
    return r.stdout if r.returncode == 0 else None


def read_work(path):
    try:
        with open(path, "rb") as f:
            return f.read()
    except OSError:
        return None


# ---------- sprawdzanie pojedynczych plikow (bez odwolania do poprzedniej wersji) ----------

def check_text_generic(raw):
    errs = []
    if raw is None:
        return ["plik nie istnieje"]
    if not raw.strip():
        return ["plik jest pusty"]
    try:
        txt = raw.decode("utf-8")
    except UnicodeDecodeError:
        return ["plik nie jest poprawnym UTF-8"]
    for rx, msg in BAD_PATTERNS:
        if rx.search(txt):
            errs.append(msg)
    return errs


def parse_json(raw):
    return json.loads(raw.decode("utf-8"))


def stats_matches(data):
    rounds = data["rounds"]
    total = sum(len(r["matches"]) for r in rounds)
    recaps = sum(1 for r in rounds for m in r["matches"] if m.get("recap"))
    return len(rounds), total, recaps


def check_data_file(path, raw):
    """Zwraca liste bledow bezwzglednych dla pliku data/*.json."""
    errs = check_text_generic(raw)
    if errs:
        return errs
    try:
        data = parse_json(raw)
    except Exception as e:  # noqa
        return ["niepoprawny JSON: %s" % e]
    name = os.path.basename(path)
    try:
        if name == "matches.json":
            if not isinstance(data, dict) or not isinstance(data.get("rounds"), list):
                return ["brak listy rounds"]
            for r in data["rounds"]:
                if not isinstance(r.get("matches"), list):
                    return ["kolejka bez listy matches"]
            n_rounds, total, _ = stats_matches(data)
            if n_rounds != ROUNDS:
                errs.append("liczba kolejek %d (wymagane %d)" % (n_rounds, ROUNDS))
            if total < MIN_MATCHES:
                errs.append("liczba meczow %d (min. %d)" % (total, MIN_MATCHES))
            bad = sorted({m.get(k) for r in data["rounds"] for m in r["matches"] for k in ("home", "away")
                          if m.get(k) not in TEAM_IDS}, key=str)
            if bad:
                errs.append("nieznane id druzyn w meczach: %s" % bad)
        elif name == "season.json":
            teams = data.get("teams") if isinstance(data, dict) else None
            if not isinstance(teams, list):
                return ["brak listy teams"]
            # js/app.js czyta x.id z obiektow druzyn (computeTable, TEAM[x.id])
            if not all(isinstance(t, dict) and isinstance(t.get("id"), str) for t in teams):
                return ["teams musza byc obiektami z tekstowym id (app.js czyta x.id)"]
            ids = [t["id"] for t in teams]
            if len(ids) != 12 or set(ids) != TEAM_IDS:
                errs.append("id druzyn %s (wymagane dokladnie %s)" % (sorted(ids), sorted(TEAM_IDS)))
            if not all(isinstance(t.get("name"), str) and t["name"].strip() for t in teams):
                errs.append("druzyna bez nazwy")
        elif name == "news.json":
            if not isinstance(data, dict) or not isinstance(data.get("items"), list):
                return ["brak listy items"]
            if len(data["items"]) < MIN_NEWS:
                errs.append("newsow %d (min. %d)" % (len(data["items"]), MIN_NEWS))
    except Exception as e:  # noqa
        errs.append("nieoczekiwana struktura: %s" % e)
    return errs


def check_js(raw):
    errs = check_text_generic(raw)
    if errs:
        return errs
    with tempfile.NamedTemporaryFile(suffix=".js", delete=False) as f:
        f.write(raw)
        tmp = f.name
    try:
        r = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
        if r.returncode != 0:
            lines = [l for l in r.stderr.splitlines() if "Error" in l] or r.stderr.splitlines() or ["blad"]
            return ["node --check: %s" % lines[0].strip()]
    finally:
        os.unlink(tmp)
    return []


def check_index(raw):
    if raw is None:
        return ["plik nie istnieje"]
    if not raw.strip():
        return ["plik jest pusty"]
    t = raw.decode("utf-8", "replace")
    errs = []
    if "<html" not in t.lower():
        errs.append("brak <html")
    if "app.js" not in t:
        errs.append("brak odwolania do app.js")
    return errs


def check_sw(raw):
    if raw is None:
        return ["plik nie istnieje"]
    if not raw.strip():
        return ["plik jest pusty"]
    if b"tlk-2026-27-v" not in raw:
        return ["brak tlk-2026-27-v"]
    return []


def absolute_check(path, raw):
    if path.startswith("data/") and path.endswith(".json"):
        return check_data_file(path, raw)
    if path.startswith("js/") and path.endswith(".js"):
        return check_js(raw)
    if path == "index.html":
        return check_index(raw)
    if path == "sw.js":
        return check_sw(raw)
    return []


# ---------- porownanie z poprzednia poprawna wersja (monotonicznosc) ----------

def metric(path, raw):
    """Liczniki, ktore nie moga spadac (None, gdy brak/nie dotyczy)."""
    try:
        data = parse_json(raw)
        if path == "data/matches.json":
            n_rounds, total, recaps = stats_matches(data)
            return {"relacje": recaps, "mecze": total}
        if path == "data/news.json":
            return {"newsy": len(data["items"])}
    except Exception:  # noqa
        return None
    return None


def history(path):
    r = git("log", "--format=%H", "-n", str(MAX_HISTORY), "--", path, check=False)
    return [x for x in r.stdout.split() if x]


def blob_at(sha, path):
    r = git("show", "%s:%s" % (sha, path), check=False, text=False)
    return r.stdout if r.returncode == 0 else None


def find_valid_ancestor(path, current_raw):
    """Najnowsza wersja z historii, ktora przechodzi testy bezwzgledne i rozni sie od current_raw."""
    for sha in history(path):
        raw = blob_at(sha, path)
        if raw is None or raw == current_raw:
            continue
        if not absolute_check(path, raw):
            return sha, raw
    return None, None


def evaluate(path, raw):
    """Zwraca (bledy, ref) gdzie ref=(sha, raw) poprzedniej poprawnej wersji, jesli liczono."""
    errs = absolute_check(path, raw)
    ref = None
    if not errs and metric(path, raw) is not None:
        sha, ref_raw = find_valid_ancestor(path, raw)
        if sha:
            cur, old = metric(path, raw), metric(path, ref_raw)
            for k, v in old.items():
                if cur.get(k, 0) < v:
                    errs.append("%s spadlo: %d < %d (poprzednia poprawna wersja %s)" % (k, cur.get(k, 0), v, sha[:7]))
            ref = (sha, ref_raw)
    return errs, ref


# ---------- cache ----------

def bump_cache():
    idx, sw = read_work("index.html"), read_work("sw.js")
    if check_index(idx) or check_sw(sw):
        return None, "pominieto podbicie cache (index.html/sw.js niepoprawne)"
    it, st = idx.decode("utf-8"), sw.decode("utf-8")
    vs = [int(x) for x in re.findall(r"\?v=(\d+)", it)]
    sn = [int(x) for x in re.findall(r"tlk-2026-27-v(\d+)", st)]
    if not vs or not sn:
        return None, "pominieto podbicie cache (brak ?v= lub numeru w sw.js)"
    new = max(max(vs), max(sn)) + 1
    it2 = re.sub(r"\?v=\d+", "?v=%d" % new, it)
    st2 = re.sub(r"tlk-2026-27-v\d+", "tlk-2026-27-v%d" % new, st)
    with open("index.html", "w", encoding="utf-8", newline="") as f:
        f.write(it2)
    with open("sw.js", "w", encoding="utf-8", newline="") as f:
        f.write(st2)
    return new, "cache v%d" % new


# ---------- glowny przebieg ----------

def list_files():
    files = set(REQUIRED_DATA)
    r = git("ls-tree", "-r", "--name-only", "HEAD")
    for p in r.stdout.split():
        if (p.startswith("data/") and p.endswith(".json")) or (p.startswith("js/") and p.endswith(".js")):
            files.add(p)
    files |= {"index.html", "sw.js"}
    return sorted(files)


def run_once():
    """Jeden przebieg: zwraca (restored: dict path->sha, remaining: dict path->errs, failures: dict, cache_msg)."""
    failures, restored, remaining = {}, {}, {}
    for p in list_files():
        raw = read_head(p)
        errs, _ = evaluate(p, raw) if raw is not None else (["plik nie istnieje"], None)
        if errs:
            failures[p] = errs
    for p, errs in failures.items():
        raw = read_head(p)
        sha, old = find_valid_ancestor(p, raw)
        if sha is None:
            remaining[p] = errs + ["brak poprawnej wersji w historii"]
            continue
        os.makedirs(os.path.dirname(p) or ".", exist_ok=True)
        with open(p, "wb") as f:
            f.write(old)
        restored[p] = sha
    cache_msg = None
    if restored:
        _, cache_msg = bump_cache()
    return restored, remaining, failures, cache_msg


def summary(lines):
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    text = "\n".join(lines) + "\n"
    print(text)
    if path:
        with open(path, "a", encoding="utf-8") as f:
            f.write(text)


def set_output(k, v):
    p = os.environ.get("GITHUB_OUTPUT")
    if p:
        with open(p, "a") as f:
            f.write("%s=%s\n" % (k, v))


def commit_message(restored):
    shas = set(restored.values())
    names = ", ".join(os.path.basename(p) if p.startswith("data/") else p for p in sorted(restored))
    if len(shas) == 1:
        return "Auto-naprawa: przywrócono %s z %s" % (names, next(iter(shas))[:7])
    parts = ["%s z %s" % (os.path.basename(p) if p.startswith("data/") else p, restored[p][:7]) for p in sorted(restored)]
    return "Auto-naprawa: przywrócono " + "; ".join(parts)


def main():
    branch = git("rev-parse", "--abbrev-ref", "HEAD").stdout.strip()
    if branch == "HEAD":
        branch = os.environ.get("GITHUB_REF_NAME", "")
    exit_code = 0
    for attempt in range(1, 4):
        restored, remaining, failures, cache_msg = run_once()
        if not failures:
            summary(["## VolleyNews Guard", "", "Wszystkie kontrole OK (gałąź `%s`). Brak zmian." % branch])
            set_output("repaired", "false")
            return 0
        lines = ["## VolleyNews Guard - wykryto problemy (gałąź `%s`)" % branch, ""]
        for p, errs in failures.items():
            lines.append("- `%s`: %s" % (p, "; ".join(errs)))
        lines.append("")
        if restored:
            lines.append("### Przywrócono")
            for p, sha in sorted(restored.items()):
                lines.append("- `%s` z `%s`" % (p, sha[:7]))
            if cache_msg:
                lines.append("- %s" % cache_msg)
        if remaining:
            lines.append("")
            lines.append("### Nie udało się naprawić")
            for p, errs in remaining.items():
                lines.append("- `%s`: %s" % (p, "; ".join(errs)))
            exit_code = 1
        if not restored:
            summary(lines)
            set_output("repaired", "false")
            return 1
        if os.environ.get("GUARD_NO_COMMIT"):
            summary(lines)
            return exit_code
        git("config", "user.name", "VolleyNews Guard")
        git("config", "user.email", "guard@zligowychhal.pl")
        git("add", "-A", "data", "js", "index.html", "sw.js")
        msg = commit_message(restored)
        git("commit", "-m", msg)
        lines.append("")
        lines.append("Commit: `%s`" % msg)
        if os.environ.get("GUARD_NO_PUSH"):
            summary(lines)
            set_output("repaired", "true")
            return exit_code
        r = git("push", "origin", "HEAD:refs/heads/%s" % branch, check=False)
        if r.returncode == 0:
            lines.append("Wypchnięto na `%s`: `%s`" % (branch, git("rev-parse", "--short", "HEAD").stdout.strip()))
            summary(lines)
            set_output("repaired", "true")
            return exit_code
        print("push odrzucony (próba %d): %s" % (attempt, r.stderr.strip()))
        git("fetch", "origin", branch)
        git("reset", "--hard", "origin/%s" % branch)
    summary(["## VolleyNews Guard", "", "Nie udało się wypchnąć naprawy po 3 próbach."])
    return 1


if __name__ == "__main__":
    sys.exit(main())
