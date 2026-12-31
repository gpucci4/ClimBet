#!/usr/bin/env python3
"""Aggiunge domande nuove alla banca da un file compatto (una materia per file).

Uso: python3 scripts/add-questions.py <file.json>

Il file ha la forma {"categoria": "...", "prefisso": "an", "file_spiegazioni": "analisi-matematica.json",
"domande": [{"r": 700, "q": "testo", "a": ["risposta giusta", "spiegazione"],
"d": [["sbagliata", "error_type", "perché"], ...3], "rel": ["altra materia"]}]}.
Le domande nuove prendono i numeri dopo l'ultimo della materia; vanno in backend/src/db/questions.seed.json e, con le
spiegazioni, in docs/spiegazioni/<file_spiegazioni> (segnate "da controllare").
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "backend/src/db/questions.seed.json"
NOTA = "aggiunta il 31 dic 2026 con Claude: da controllare"


# Stesso stile compatto del file scritto a mano (una domanda in poche righe).
def _j(x):
    return json.dumps(x, ensure_ascii=False)


def _opt(o):
    return "{ " + ", ".join(f"{_j(k)}: {_j(v)}" for k, v in o.items()) + " }"


def _entry(q):
    head = ", ".join(f"{_j(k)}: {_j(q[k])}" for k in q if k not in ("relatedCategories", "correct", "distractors"))
    lines = ["  { " + head + ","]
    if "relatedCategories" in q:
        lines.append(f'    "relatedCategories": {_j(q["relatedCategories"])},')
    lines.append(f'    "correct": {_opt(q["correct"])},')
    lines.append('    "distractors": [')
    ds = [_opt(d) for d in q["distractors"]]
    lines += ["      " + d + "," for d in ds[:-1]] + ["      " + ds[-1] + " ] }"]
    return "\n".join(lines)


def dump_seed(seed):
    return "[\n" + ",\n".join(_entry(q) for q in seed) + "\n]\n"


def main(path: str) -> None:
    src = json.loads(Path(path).read_text())
    cat, pre = src["categoria"], src["prefisso"]
    seed = json.loads(SEED.read_text())
    expl_path = ROOT / "docs/spiegazioni" / src["file_spiegazioni"]
    expl = json.loads(expl_path.read_text())
    assert expl["categoria"] == cat
    categories = {q["category"] for q in seed}
    existing = {q["text"].strip().lower() for q in seed}
    n = max(int(q["_id"].split("-")[1]) for q in seed if q["category"] == cat)
    # le nuove vanno subito dopo l'ultima domanda della materia (il file è raggruppato per materia)
    at = max(i for i, q in enumerate(seed) if q["category"] == cat) + 1
    for d in src["domande"]:
        n += 1
        qid = f"{pre}-{n:04d}"
        correct, spiegazione = d["a"]
        assert len(d["d"]) == 3, qid
        texts = [correct] + [x[0] for x in d["d"]]
        assert len({t.strip().lower() for t in texts}) == 4, f"{qid}: opzioni uguali"
        assert d["q"].strip().lower() not in existing, f"{qid}: domanda già presente: {d['q']}"
        existing.add(d["q"].strip().lower())
        assert 500 <= d["r"] <= 2000, qid
        assert 0 < len(spiegazione) <= 200, f"{qid}: spiegazione di {len(spiegazione)} caratteri"
        for _, err, why in d["d"]:
            assert re.fullmatch(r"[a-z0-9_]+", err), f"{qid}: errorType {err}"
            assert why.strip(), qid
        rel = d.get("rel", [])
        assert all(c in categories and c != cat for c in rel), f"{qid}: rel {rel}"
        letters = "bcd"
        q = {
            "_id": qid, "category": cat, "rating": d["r"], "text": d["q"],
            "correct": {"optionId": f"{qid}-a", "text": correct},
            "distractors": [{"optionId": f"{qid}-{letters[i]}", "text": t, "errorType": e}
                            for i, (t, e, _) in enumerate(d["d"])],
        }
        if rel:
            q["relatedCategories"] = rel
        seed.insert(at, q)
        at += 1
        expl["domande"].append({
            "id": qid, "rating": d["r"], "domanda": d["q"], "risposta_corretta": correct, "spiegazione": spiegazione,
            "risposte_sbagliate": [{"optionId": f"{qid}-{letters[i]}", "testo": t, "perche": w}
                                   for i, (t, _, w) in enumerate(d["d"])],
            "nota": NOTA,
        })
    expl["domande"].sort(key=lambda x: x.get("rating", 0))
    SEED.write_text(dump_seed(seed))
    expl_path.write_text(json.dumps(expl, ensure_ascii=False, indent=2) + "\n")
    print(f"{cat}: aggiunte {len(src['domande'])} domande, ora {sum(1 for q in seed if q['category'] == cat)}")


if __name__ == "__main__":
    main(sys.argv[1])
