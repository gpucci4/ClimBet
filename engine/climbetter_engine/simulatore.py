"""Giocatori simulati per verificare e tarare l'engine senza giocatori reali (sfida S7 del documento architetturale).

I quattro profili sono quelli dello stato dell'arte ("Validazione prevista"): un esperto, un giocatore distratto,
uno troppo sicuro di sé e uno debole in una sola categoria. Per ognuno si giocano molte partite complete contro
l'Engine vero (stessi eventi del backend, stesse regole di puntata di backend/src/game/rules.js) e si misura:
  - se converge verso il tasso di successo bersaglio (documento: 0,70 in Flow);
  - quanto è vicino il rating finale al livello vero del giocatore;
  - quanto tempo passa in ogni stato (Flow, Noia, Frustrazione, Disattenzione) e quali tattiche usa il bandit;
  - durata e motivo di fine partita;
  - etichette per materia (come backend/src/game/categories.js): materia debole riconosciuta, etichette sbagliate.
Il modello di rating si sceglie (pattern Adapter): si possono confrontare Glicko ed Elo sugli stessi giocatori.

Uso:  python -m climbetter_engine.simulatore [--partite 200] [--modello glicko|elo] [--seed 7]
      (legge la banca domande da backend/src/db/questions.seed.json)
"""
import argparse
import json
import random
import statistics
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from .ciclo import costruisci_ciclo
from .engine import Engine
from .eventi import Evento
from .rating import AdattatoreElo, AdattatoreGlicko
from .repository import RepositoryInMemoria
from .stato_giocatore import TUTTE_LE_TATTICHE

SEED_PATH = Path(__file__).resolve().parents[2] / "backend" / "src" / "db" / "questions.seed.json"
START_BALANCE = 1000
STAKE_STEP = 100
MAX_DOMANDE = 120          # sicurezza: nessuna partita vera arriva qui (l'engine chiude al massimo dopo 8 + 50)
BERSAGLIO_FLOW = 0.70      # probabilità di risposta corretta che l'engine cerca in Flow (documento)
OPZIONI = 4                # risposte per domanda: chi tira a caso indovina 1 volta su 4


@dataclass
class Risposta:
    corretta: bool
    tempo_relativo: float  # frazione del tempo disponibile usata per rispondere (0–1)
    puntata: float         # frazione del saldo puntata (0–1)


@dataclass
class Profilo:
    """Un tipo di giocatore: livello vero per materia e modo di rispondere e puntare."""
    nome: str
    livello: Callable[[str], float]   # categoria -> livello vero (scala del rating)
    rispondi: Callable[[float, float, random.Random], Risposta]  # (livello, rating domanda, rng)
    debole_in: str | None = None      # materia debole, se ce n'è una (per controllare le etichette)


def probabilita_vera(livello: float, rating_domanda: float) -> float:
    """Probabilità di rispondere giusto: modello logistico (Elo) più la possibilità di indovinare a caso."""
    sa = 1 / (1 + 10 ** ((rating_domanda - livello) / 400))
    return 1 / OPZIONI + (1 - 1 / OPZIONI) * sa


def _normale(liv, q, rng, tempo=(0.3, 0.7), puntata=0.15):
    return Risposta(rng.random() < probabilita_vera(liv, q), rng.uniform(*tempo), puntata)


def esperto(liv, q, rng):
    return _normale(liv, q, rng, tempo=(0.2, 0.5), puntata=0.2)


def distratto(liv, q, rng):
    if rng.random() < 0.35:  # un terzo delle volte risponde a caso, in un lampo
        return Risposta(rng.random() < 1 / OPZIONI, rng.uniform(0.03, 0.10), 0.1)
    return _normale(liv, q, rng)


def troppo_sicuro(liv, q, rng):
    # risponde in fretta e punta tanto, ma il suo livello vero è medio-basso
    return Risposta(rng.random() < probabilita_vera(liv, q), rng.uniform(0.15, 0.35), 0.45)


def debole_in_una(liv, q, rng):
    return _normale(liv, q, rng)


PROFILI = [
    Profilo("esperto", lambda c: 1400, esperto),
    Profilo("distratto", lambda c: 1000, distratto),
    Profilo("troppo sicuro di sé", lambda c: 900, troppo_sicuro),
    Profilo("debole in Fisica", lambda c: 600 if c == "Fisica" else 1100, debole_in_una, debole_in="Fisica"),
]


def carica_banca(path: Path = SEED_PATH):
    seed = json.loads(path.read_text(encoding="utf-8"))
    rating = {q["_id"]: float(q["rating"]) for q in seed}
    categorie = {q["_id"]: q["category"] for q in seed}
    collegate = {q["_id"]: list(q["relatedCategories"]) for q in seed if q.get("relatedCategories")}
    return rating, categorie, collegate


def etichette(risultati: dict[str, dict], rating_finale: float, riferimento: str = "mediana") -> dict[str, str]:
    """Etichette per materia come backend/src/game/categories.js (soglia max(100, rd)).

    riferimento "finale" = rating finale (regola attuale del backend); "mediana" = mediana dei rating delle materie
    (proposta del 26 dic a Pucci).
    """
    ref = statistics.median(r["rating"] for r in risultati.values()) if riferimento == "mediana" else rating_finale
    out = {}
    for c, r in risultati.items():
        soglia = max(100, r.get("rd", 0))
        out[c] = ("few_answers" if r["answers"] < 3 else "strong" if r["rating"] >= ref + soglia
                  else "weak" if r["rating"] <= ref - soglia else "average")
    return out


@dataclass
class Partita:
    domande: int = 0
    fine: str = ""
    rating_finale: float | None = None
    giuste_in_partita: int = 0
    risposte_in_partita: int = 0
    attese_in_partita: list[float] = field(default_factory=list)  # probabilità vera di ogni domanda di partita
    prove: int = 0              # domande di prova (tattiche.DomandaDiProva): non contano in giuste/risposte_in_partita
    prove_giuste: int = 0
    stati: Counter = field(default_factory=Counter)
    motivi: Counter = field(default_factory=Counter)               # reason dei piani
    tattiche: Counter = field(default_factory=Counter)
    risultati_materie: dict = field(default_factory=dict)


def gioca(profilo: Profilo, banca, rng: random.Random, modello: str = "glicko") -> Partita:
    """Una partita completa: calibrazione, partita, fine decisa dall'engine (o saldo a zero)."""
    rating, categorie, collegate = banca
    eng = Engine(lambda: rating, rng, modello=AdattatoreElo() if modello == "elo" else AdattatoreGlicko(),
                 categories=lambda: categorie, related=lambda: collegate)
    # lo stesso percorso del gioco vero: eventi -> bus (Observer) -> fasi del ciclo (Template Method) -> repository
    # in memoria al posto di Mongo (Repository) -> piani pubblicati in una lista al posto di Redis
    repo, piani = RepositoryInMemoria(), []
    bus = costruisci_ciclo(eng, repo, piani.append)
    contatore = iter(range(10 ** 6))
    manda = lambda k, dati: bus.notifica(Evento.da_busta({
        "eventId": f"e{next(contatore)}", "type": k, "version": 1, "occurredAt": "x", "sessionId": "s",
        "playerId": "p", "payload": dati}))
    p = Partita()
    qid = rng.choice([q for q in rating if rating[q] < 1100])  # prima domanda: il backend la sceglie a caso
    fase, limite, saldo, motivo = "calibration", None, START_BALANCE, None
    for i in range(MAX_DOMANDE):
        manda("QuestionServed", {"servedId": f"v{i}", "questionId": qid, "index": i})
        liv = profilo.livello(categorie[qid])
        r = profilo.rispondi(liv, rating[qid], rng)
        if fase == "playing":
            puntata = min(saldo, max(STAKE_STEP, round(saldo * r.puntata / STAKE_STEP) * STAKE_STEP))
        else:
            puntata = 1  # tutorial: la puntata non conta
        tempo_ms = int((limite or 30000) * r.tempo_relativo)
        manda("AnswerSubmitted", {
            "servedId": f"v{i}", "questionId": qid, "optionId": "x", "correct": r.corretta, "stake": puntata,
            "balanceBefore": saldo, "responseTimeMs": tempo_ms, "timeLimitMs": limite, "timedOut": False,
            "phase": fase})
        out = piani.pop()
        p.domande += 1
        stato = eng.sessions["s"]
        if fase == "playing":
            saldo += puntata if r.corretta else -puntata
            if motivo == "domanda_di_prova":  # più difficile apposta: il successo si misura sulle domande normali
                p.prove += 1
                p.prove_giuste += r.corretta
            else:
                p.risposte_in_partita += 1
                p.giuste_in_partita += r.corretta
                p.attese_in_partita.append(probabilita_vera(liv, rating[qid]))
            p.stati[stato.profilo.stato.nome] += 1
        piano = out["payload"]
        p.motivi[piano.get("reason")] += 1
        ultima = stato.pianificatore.ultima
        if ultima:
            p.tattiche[ultima] += 1
        if piano.get("ratingConverged"):
            p.fine = "rating_converged"
            break
        if fase == "playing" and saldo <= 0:
            p.fine = "balance_zero"
            break
        qid, fase, limite, motivo = piano["questionId"], piano["phase"], piano.get("timeLimitMs"), piano.get("reason")
    else:
        p.fine = "limite_simulatore"
    salvato = repo.partite.get("s", {})
    p.rating_finale = salvato.get("finalRating")
    p.risultati_materie = salvato.get("categoryResults", {})
    return p


@dataclass
class Rapporto:
    profilo: str
    partite: list[Partita]
    livello_medio: float
    debole_in: str | None

    def mediana_domande(self) -> float:
        return statistics.median(p.domande for p in self.partite)

    def successo(self) -> float:
        """Tasso di risposte giuste nella partita (dopo il tutorial), su tutte le partite."""
        tot = sum(p.risposte_in_partita for p in self.partite)
        return sum(p.giuste_in_partita for p in self.partite) / tot if tot else 0.0

    def prove(self) -> tuple[float, float]:
        """(domande di prova per partita in mediana, quota di prove azzeccate)."""
        tot = sum(p.prove for p in self.partite)
        return statistics.median(p.prove for p in self.partite), sum(p.prove_giuste for p in self.partite) / (tot or 1)

    def errore_rating(self) -> float:
        """Distanza media tra rating finale e livello vero."""
        return statistics.mean(abs(p.rating_finale - self.livello_medio) for p in self.partite)

    def quota_stati(self) -> dict[str, float]:
        tot = Counter()
        for p in self.partite:
            tot += p.stati
        n = sum(tot.values()) or 1
        return {k: tot[k] / n for k in ("flow", "noia", "frustrazione", "disattenzione")}

    def fini(self) -> Counter:
        return Counter(p.fine for p in self.partite)

    def uso_tattiche(self) -> dict[str, float]:
        tot = Counter()
        for p in self.partite:
            tot += p.tattiche
        n = sum(tot.values()) or 1
        return {t: tot[t] / n for t in sorted(TUTTE_LE_TATTICHE) if tot[t]}

    def vendette(self) -> float:
        return statistics.median(p.motivi["spaced_repetition"] for p in self.partite)

    def etichette(self, riferimento="mediana") -> tuple[float, float | None]:
        """(quota di etichette sbagliate, quota di partite in cui la materia debole è segnata 'weak')."""
        sbagliate = totale = trovata = 0
        for p in self.partite:
            lab = etichette(p.risultati_materie, p.rating_finale, riferimento)
            for c, e in lab.items():
                totale += 1
                if c == self.debole_in:
                    trovata += e == "weak"
                elif e in ("strong", "weak"):
                    sbagliate += 1
        return sbagliate / (totale or 1), (trovata / len(self.partite) if self.debole_in else None)


def simula(partite: int = 200, modello: str = "glicko", seed: int = 7, banca=None) -> list[Rapporto]:
    banca = banca or carica_banca()
    rating, categorie, _ = banca
    materie = sorted(set(categorie.values()))
    out = []
    for prof in PROFILI:
        rng = random.Random(seed)
        giocate = [gioca(prof, banca, rng, modello) for _ in range(partite)]
        # livello vero medio del giocatore, pesato come le materie della banca
        livello = statistics.mean(prof.livello(c) for c in materie)
        out.append(Rapporto(prof.nome, giocate, livello, prof.debole_in))
    return out


def stampa(rapporti: list[Rapporto], modello: str) -> None:
    print(f"Modello di rating: {modello}. Bersaglio in Flow: {BERSAGLIO_FLOW:.0%} di risposte giuste.\n")
    for r in rapporti:
        fini = r.fini()
        n = len(r.partite)
        print(f"{r.profilo} (livello vero medio {r.livello_medio:.0f}, {n} partite)")
        print(f"  domande per partita (mediana): {r.mediana_domande():.0f} | fine: "
              + ", ".join(f"{k} {v / n:.0%}" for k, v in fini.most_common()))
        print(f"  risposte giuste in partita: {r.successo():.0%} | rating finale lontano dal livello vero in media "
              f"{r.errore_rating():.0f} punti")
        print("  stati: " + ", ".join(f"{k} {v:.0%}" for k, v in r.quota_stati().items()))
        print("  tattiche scelte dal bandit (quando c'era una scelta): " + (", ".join(f"{k} {v:.0%}" for k, v in r.uso_tattiche().items())
                                                 or "nessuna"))
        print(f"  vendette per partita (mediana): {r.vendette():.0f}")
        n_prove, prove_ok = r.prove()
        print(f"  domande di prova per partita (mediana): {n_prove:.0f}, azzeccate {prove_ok:.0%}")
        for rif in ("finale", "mediana"):
            sbagliate, trovata = r.etichette(rif)
            extra = f", {r.debole_in} 'da rinforzare' nel {trovata:.0%} delle partite" if trovata is not None else ""
            print(f"  etichette (riferimento {rif}): sbagliate {sbagliate:.1%}{extra}")
        print()


def main() -> None:
    ap = argparse.ArgumentParser(description="Giocatori simulati contro l'engine")
    ap.add_argument("--partite", type=int, default=200)
    ap.add_argument("--modello", choices=["glicko", "elo"], default="glicko")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # console di Windows: accenti leggibili
    stampa(simula(a.partite, a.modello, a.seed), a.modello)


if __name__ == "__main__":
    main()
