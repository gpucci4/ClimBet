"""Tattiche di scelta della domanda (pattern Strategy, documento "Design Patterns", sezione 2).

Ogni tattica è una classe con la stessa interfaccia (Tattica): un nome, applicabile(stato) e
scegli_domanda(stato, catalogo). Il PianificatoreAdattivo tiene le tattiche registrate e, a ogni domanda:
  1. prende quelle ammesse dallo stato del giocatore (pattern State, stato_giocatore.py) e applicabili ora;
  2. se una tattica è obbligatoria adesso (es. una domanda sbagliata per la prima volta, all'ultimo momento utile
     per tornare) usa
     quella; altrimenti ne fa scegliere una al SelettoreBandit (Thompson sampling);
  3. le fa scegliere la domanda; se nessuna tattica serve, usa la scelta base (rotazione bilanciata).
Alla risposta successiva il bandit riceve la ricompensa: 1 se il giocatore è in Flow, 0 altrimenti
(decisione del 23 dic: si premia la tattica che mantiene il giocatore nella sfida giusta, non quella che
fa rispondere giusto, che renderebbe il gioco sempre più facile).
La ricompensa conta solo quando il bandit ha scelto davvero, cioè tra almeno due tattiche: una tattica usata
perché era l'unica possibile non deve accumulare punti "a porta vuota" (provato il 25 dic: la pressione sulla
materia, quasi sempre l'unica disponibile, aveva soffocato la ripetizione spaziata).

Aggiungere una tattica = scrivere una classe e registrarla in nuovo_pianificatore(): il resto non cambia.
"""
import random
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from .categories import choose_category
from .domande import CreatoreIncrociato, Domanda, creatore_per
from .elo import rating_for_expected
from .planner import choose_question
from .repetition import pick_repeat
from .stato_giocatore import DOMANDA_DI_PROVA, DOMANDE_INCROCIATE, PRESSIONE_CATEGORIA, PUNTO_DEBOLE, RIPETIZIONE_SPAZIATA


@dataclass
class Catalogo:
    """La banca delle domande vista dall'engine."""
    rating: dict[str, float]     # id domanda -> rating della domanda
    categorie: dict[str, str]    # id domanda -> categoria
    collegate: dict[str, list[str]] = field(default_factory=dict)  # domande incrociate: id -> altre categorie

    def categorie_disponibili(self, gia_fatte: set[str]) -> list[str]:
        return sorted({c for q, c in self.categorie.items() if q in self.rating and q not in gia_fatte})


@dataclass
class Contesto:
    """Quello che una tattica deve sapere per decidere: la sessione e la prossima domanda da pianificare."""
    sessione: Any               # SessionState (engine.py)
    catalogo: Catalogo
    prossimo_indice: int        # indice della domanda da pianificare
    fase: str                   # fase della prossima domanda: calibration | playing
    rng: random.Random
    proposte: dict[str, str] = field(default_factory=dict)  # domanda già trovata da applicabile(), per tattica


class Tattica(ABC):
    nome: str

    @abstractmethod
    def applicabile(self, stato: Contesto) -> bool:
        """Si può usare adesso? (es. la ripetizione solo se c'è una domanda sbagliata da riproporre)"""

    @abstractmethod
    def scegli_domanda(self, stato: Contesto, catalogo: Catalogo) -> Domanda | None:
        """La domanda proposta dalla tattica (None = non ne trova: si usa la scelta base).

        La Domanda la costruisce un creatore (Factory Method, domande.py): standard o incrociata."""

    def obbligatoria(self, stato: Contesto) -> bool:
        """True se va usata adesso senza chiedere al bandit (chiamata solo se applicabile)."""
        return False


def domanda_bilanciata(stato: Contesto, catalogo: Catalogo, pressione: bool,
                       probabilita: float | None = None) -> Domanda | None:
    """Scelta base: materia a rotazione bilanciata (con o senza pressione sulle deboli), poi la domanda
    con la difficoltà decisa dallo stato del giocatore (o con la probabilità di successo data)."""
    s = stato.sessione
    disponibili = catalogo.categorie_disponibili(s.asked)
    categoria = choose_category(s.categories, disponibili, s.rating, stato.fase, stato.rng, pressione)
    if categoria is None:  # niente categorie (o tutte esaurite): su tutta la banca
        pool, livello = catalogo.rating, s.rating
    else:
        pool = {q: r for q, r in catalogo.rating.items() if catalogo.categorie.get(q) == categoria}
        livello = s.categories.estimate(categoria, s.rating)
    bersaglio = rating_for_expected(livello, probabilita if probabilita is not None else s.profilo.probabilita_bersaglio())
    return _domanda(catalogo, choose_question(pool, bersaglio, s.asked, stato.rng, evita=s.evita()))


def _domanda(catalogo: Catalogo, id_domanda: str | None) -> Domanda | None:
    """Costruisce la Domanda col creatore adatto ai suoi dati (Factory Method)."""
    return creatore_per(catalogo, id_domanda).prepara(catalogo, id_domanda) if id_domanda else None


class RipetizioneSpaziata(Tattica):
    """Ripropone più avanti una domanda sbagliata (la "vendetta", regole in repetition.py)."""
    nome = RIPETIZIONE_SPAZIATA

    def applicabile(self, stato):
        if stato.fase != "playing":
            return False
        s = stato.sessione
        domanda = pick_repeat(s.repetition, stato.prossimo_indice, s.flow.index, stato.catalogo.rating, stato.rng)
        if domanda is None or s.categories.would_repeat_too_much(stato.catalogo.categorie.get(domanda)):
            return False  # nessuna in scadenza, o sarebbe la 3ª domanda di fila della stessa materia
        stato.proposte[self.nome] = domanda
        return True

    def scegli_domanda(self, stato, catalogo):
        return _domanda(catalogo, stato.proposte.get(self.nome))

    def obbligatoria(self, stato):
        """Il PRIMO ritorno di una domanda sbagliata è garantito: all'ultima domanda della sua finestra torna
        comunque (è un gioco di apprendimento, decisione di Nitti del 26 dic). Se la si sbaglia di nuovo, il
        secondo ritorno lo decide il bandit (e se la partita finisce prima, non torna)."""
        attesa = stato.sessione.repetition.pending.get(stato.proposte.get(self.nome))
        return attesa is not None and attesa.returns == 0 and stato.prossimo_indice >= attesa.window()[1]


class PressioneCategoria(Tattica):
    """Fa uscire un po' più spesso le materie dove il giocatore va peggio (pesi in categories.py),
    senza far sparire le altre."""
    nome = PRESSIONE_CATEGORIA

    def applicabile(self, stato):
        return stato.fase == "playing" and len(stato.catalogo.categorie_disponibili(stato.sessione.asked)) >= 2

    def scegli_domanda(self, stato, catalogo):
        return domanda_bilanciata(stato, catalogo, pressione=True)


class PuntoDebole(Tattica):
    """Va dritta sulla materia più debole e sceglie una domanda della difficoltà a cui il giocatore ha sbagliato.

    Diversa da PressioneCategoria, che fa solo uscire un po' più spesso le materie deboli dentro la rotazione:
    qui la domanda è mirata alla "zona" dove il giocatore inciampa. Il livello resta vicino a quello giusto per lo
    stato del giocatore (al massimo MAX_SPOSTAMENTO punti di differenza), per non trasformarla in una punizione.
    """
    nome = PUNTO_DEBOLE
    SOGLIA = -75          # scarto dal rating generale sotto cui una materia è "chiaramente debole"
    MIN_RISPOSTE = 2      # risposte minime nella materia prima di giudicarla
    MAX_SPOSTAMENTO = 150

    def _materia_debole(self, stato) -> str | None:
        s = stato.sessione
        disponibili = set(stato.catalogo.categorie_disponibili(s.asked))
        deboli = [(v.rating, c) for c, v in s.categories.offsets.items()
                  if v.rating <= self.SOGLIA and s.categories.answers.get(c, 0) >= self.MIN_RISPOSTE
                  and c in disponibili and not s.categories.would_repeat_too_much(c)]
        return min(deboli)[1] if deboli else None

    def applicabile(self, stato):
        return stato.fase == "playing" and self._materia_debole(stato) is not None

    def scegli_domanda(self, stato, catalogo):
        s, materia = stato.sessione, self._materia_debole(stato)
        if materia is None:
            return None
        normale = rating_for_expected(s.categories.estimate(materia, s.rating), s.profilo.probabilita_bersaglio())
        sbagliate = [q for q, _, esito in s.categories.history.get(materia, []) if esito == 0]
        bersaglio = sum(sbagliate) / len(sbagliate) if sbagliate else normale
        bersaglio = max(normale - self.MAX_SPOSTAMENTO, min(normale + self.MAX_SPOSTAMENTO, bersaglio))
        pool = {q: r for q, r in catalogo.rating.items() if catalogo.categorie.get(q) == materia}
        return _domanda(catalogo, choose_question(pool, bersaglio, s.asked, stato.rng, evita=s.evita()))


class DomandeIncrociate(Tattica):
    """Una domanda che collega due materie (relatedCategories), alla difficoltà giusta per il giocatore.

    Tra quelle possibili preferisce le domande che toccano la materia più debole del giocatore: allena il
    collegamento proprio dove serve. La risposta aggiorna il rating di entrambe le materie (engine.py).
    """
    nome = DOMANDE_INCROCIATE
    MAX_DISTANZA = 200  # differenza massima tra il rating della domanda e quello ideale per il giocatore

    def applicabile(self, stato):
        if stato.fase != "playing":
            return False
        s, cat = stato.sessione, stato.catalogo
        p = s.profilo.probabilita_bersaglio()
        candidate = []
        evita = s.evita()
        for q, altre in cat.collegate.items():
            principale = cat.categorie.get(q)
            if q in s.asked or q in evita or q not in cat.rating or not principale or s.categories.would_repeat_too_much(principale):
                continue
            bersaglio = rating_for_expected(s.categories.estimate(principale, s.rating), p)
            distanza = abs(cat.rating[q] - bersaglio)
            if distanza <= self.MAX_DISTANZA:
                # più è debole la materia più debole tra quelle della domanda, prima viene la domanda
                debolezza = min(s.categories.estimate(c, s.rating) for c in [principale, *altre])
                candidate.append((round(debolezza), distanza, q))
        if not candidate:
            return False
        candidate.sort()
        # un po' di varietà, ma solo tra le domande che toccano la materia più debole (scarto entro 25 punti)
        migliori = [c for c in candidate if c[0] <= candidate[0][0] + 25][:2]
        stato.proposte[self.nome] = stato.rng.choice(migliori)[2]
        return True

    def scegli_domanda(self, stato, catalogo):
        id_domanda = stato.proposte.get(self.nome)
        return CreatoreIncrociato().prepara(catalogo, id_domanda) if id_domanda else None  # documento: CreatoreIncrociato


class DomandaDiProva(Tattica):
    """Ogni 4–5 domande di partita, una domanda più difficile del solito (circa 35% di successo atteso invece del 70%).

    Proposta di Nitti dopo una partita vera (27 dic): con un tutorial andato male il rating partiva basso, le domande
    restavano facili e il livello non saliva mai, anche rispondendo bene (e il giocatore si annoiava). Con le sole
    domande facili il rating può salire poco a ogni risposta giusta e scende molto a ogni errore; una domanda
    difficile azzeccata invece lo fa salire molto, così il livello stimato può raggiungere quello vero.
    Una domanda di prova sbagliata è prevista: non tocca flow e stato del giocatore (engine.py), il rating scende poco.
    Non nel tutorial, e non in Frustrazione o Disattenzione (lo decide lo stato del giocatore). Non passa dal bandit:
    arriva a cadenza fissa; se nello stesso momento deve tornare una domanda sbagliata (vendetta), slitta di una.
    """
    nome = DOMANDA_DI_PROVA
    PROBABILITA = 0.35          # successo atteso: circa 250 punti sopra le domande normali (70%)
    OGNI = (4, 5)               # domande di partita tra una prova e la successiva (scelto a caso ogni volta)

    def __init__(self):
        self.prossima: int | None = None  # risposte di partita dopo cui arriva la prossima prova

    def _dovuta(self, stato) -> bool:
        fatte = stato.sessione.playing_answers
        if self.prossima is None:  # la prima: contata dall'inizio della partita (dopo il tutorial)
            self.prossima = stato.rng.randint(*self.OGNI)
        return fatte >= self.prossima

    def applicabile(self, stato):
        return stato.fase == "playing" and stato.sessione.playing_answers > 0 and self._dovuta(stato)

    def obbligatoria(self, stato):
        return True

    def scegli_domanda(self, stato, catalogo):
        domanda = domanda_bilanciata(stato, catalogo, pressione=False, probabilita=self.PROBABILITA)
        if domanda is not None:
            self.prossima = stato.sessione.playing_answers + stato.rng.randint(*self.OGNI)
        return domanda


class SelettoreBandit:
    """Bandit con Thompson sampling: per ogni tattica due contatori, alfa (ha funzionato) e beta (no).

    Per scegliere estrae un numero da Beta(alfa, beta) per ogni tattica e prende il più alto: le tattiche
    che hanno funzionato spesso vincono di solito, ma anche quelle poco provate hanno qualche possibilità.
    """

    def __init__(self, rng: random.Random | None = None):
        self.alfa: dict[str, float] = {}
        self.beta: dict[str, float] = {}
        self.rng = rng or random.Random()

    def scegli(self, nomi: list[str]) -> str:
        return max(sorted(nomi), key=lambda n: self.rng.betavariate(self.alfa.get(n, 1.0), self.beta.get(n, 1.0)))

    def aggiorna(self, nome: str, ricompensa: float) -> None:
        self.alfa[nome] = self.alfa.get(nome, 1.0) + ricompensa
        self.beta[nome] = self.beta.get(nome, 1.0) + (1 - ricompensa)


class PianificatoreAdattivo:
    def __init__(self, bandit: SelettoreBandit | None = None):
        self.tattiche: dict[str, Tattica] = {}
        self.bandit = bandit or SelettoreBandit()
        self.ultima: str | None = None  # tattica usata per l'ultima domanda, in attesa della ricompensa

    def registra(self, tattica: Tattica) -> None:
        self.tattiche[tattica.nome] = tattica

    def ricompensa(self, in_flow: bool) -> None:
        """Da chiamare dopo la risposta alla domanda scelta dall'ultima tattica."""
        if self.ultima is not None:
            self.bandit.aggiorna(self.ultima, 1.0 if in_flow else 0.0)
            self.ultima = None

    def pianifica(self, stato: Contesto) -> tuple[str | None, Domanda | None]:
        """(tattica usata o None per la scelta base, prossima domanda)."""
        ammesse = stato.sessione.profilo.tattiche_ammesse()
        candidate = [n for n, t in self.tattiche.items() if n in ammesse and t.applicabile(stato)]
        self.ultima = None
        obbligatorie = [n for n in candidate if self.tattiche[n].obbligatoria(stato)]
        if obbligatorie:
            nome = obbligatorie[0]
        elif candidate:
            nome = self.bandit.scegli(candidate)
        else:
            nome = None
        if nome is not None:
            domanda = self.tattiche[nome].scegli_domanda(stato, stato.catalogo)
            if domanda is not None:
                if not obbligatorie and len(candidate) >= 2:
                    self.ultima = nome  # una scelta vera: aspetta la ricompensa
                return nome, domanda
        return None, domanda_bilanciata(stato, stato.catalogo, pressione=False)


def nuovo_pianificatore(rng: random.Random | None = None) -> PianificatoreAdattivo:
    """Il pianificatore di una partita con tutte le tattiche implementate."""
    p = PianificatoreAdattivo(SelettoreBandit(rng))
    p.registra(RipetizioneSpaziata())
    p.registra(PressioneCategoria())
    p.registra(DomandeIncrociate())
    p.registra(PuntoDebole())
    p.registra(DomandaDiProva())  # dopo la ripetizione: se sono dovute insieme, la vendetta passa prima
    return p
