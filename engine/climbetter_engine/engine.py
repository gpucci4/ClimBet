"""Logica dell'engine senza I/O: riceve una busta (docs/contracts/events) e restituisce le buste da pubblicare."""
import math
import random
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Callable

from .rating import QUESTION_RD, START_RATING, START_RD, AdattatoreGlicko, ModelloRating, Valutazione
from .categories import CategoryState
from .convergence import rating_converged
from .flow import FlowState, answer_signal, relative_time, time_limit_ms
from .repetition import RepetitionState
from .stato_giocatore import DOMANDA_DI_PROVA, RIPETIZIONE_SPAZIATA, TOO_FAST, Flow, ProfiloGiocatore, segnale_da_risposta
from .domande import creatore_per
from .tattiche import Catalogo, Contesto, PianificatoreAdattivo, nuovo_pianificatore

# Fine della calibrazione (la decide l'engine col campo phase di QuestionPlanned).
# Il backend ascolta la decisione solo tra la 5ª e l'8ª risposta (calibrationMin/Max in backend/src/game/rules.js).
CALIBRATION_MIN = 5
CALIBRATION_MAX = 8
CALIBRATION_RD = 150.0  # sotto questa incertezza il livello è stimato abbastanza bene (documento: soglia sull'RD)


@dataclass
class SessionState:
    rating: float = START_RATING
    rd: float = START_RD  # incertezza del rating (Glicko): scende a ogni risposta
    # Variazioni del rating in calibrazione: se le ultime due vanno in direzioni opposte il rating oscilla
    # attorno al livello vero (stabile); se vanno nella stessa direzione la stima sta ancora salendo/scendendo.
    calibration_steps: list[float] = field(default_factory=list)
    asked: set[str] = field(default_factory=set)
    served_index: dict[str, int] = field(default_factory=dict)  # servedId -> indice della domanda
    flow: FlowState = field(default_factory=FlowState)
    # True se l'engine ha visto la partita dalla prima domanda: solo allora il suo rating è affidabile
    # (se si avvia a partita in corso riparte da 1000 e il rating finale lo stima il backend).
    from_start: bool = False
    repetition: RepetitionState = field(default_factory=RepetitionState)
    categories: CategoryState = field(default_factory=CategoryState)
    profilo: ProfiloGiocatore = field(default_factory=ProfiloGiocatore)  # stato del giocatore (pattern State)
    pianificatore: PianificatoreAdattivo = field(default_factory=nuovo_pianificatore)  # tattiche + bandit (pattern Strategy), uno per partita
    playing_answers: int = 0  # risposte date in partita (dopo il tutorial), ripetizioni comprese
    playing_history: list[float] = field(default_factory=list)  # rating dopo ogni risposta di partita (no ripetizioni)
    prove: set[str] = field(default_factory=set)  # domande di prova pianificate (tattiche.DomandaDiProva)
    # domande azzeccate dal giocatore in una sua partita precedente: non si ripropongono finché ce ne sono altre
    # alla sua altezza (avviso di Senapo del 29 dic: tornavano con il cartellino "Si ritorna!")
    gia_azzeccate: set[str] = field(default_factory=set)
    # domande sbagliate in passato e mai azzeccate: tornano solo con la ripetizione spaziata (al massimo MAX_PASSATE
    # per partita), non scelte per caso dalle altre tattiche
    gia_sbagliate: set[str] = field(default_factory=set)
    sbagliate_recenti: list[str] = field(default_factory=list)  # gia_sbagliate, dalla sbagliata più di recente
    # modalità a materia singola (AnswerSubmitted.sessionCategory): domande solo di questa materia; None = classica
    materia: str | None = None

    def evita(self) -> set[str]:
        """Domande da non scegliere con le tattiche normali: già viste in una partita precedente (azzeccate o
        sbagliate); quelle sbagliate le fa tornare la ripetizione spaziata, al momento giusto."""
        return self.gia_azzeccate | self.gia_sbagliate | set(self.repetition.pending)


class Engine:
    """Stato delle sessioni in memoria: se l'engine si riavvia, le partite in corso ripartono da rating 1000."""

    def __init__(self, questions: Callable[[], dict[str, float]], rng: random.Random | None = None,
                 modello: ModelloRating | None = None,
                 categories: Callable[[], dict[str, str]] | None = None,
                 related: Callable[[], dict[str, list[str]]] | None = None,
                 storico: Callable[[str, str], list[tuple[str, bool]]] | None = None):
        self.questions = questions  # funzione che restituisce {id domanda: rating}
        # funzione che restituisce {id domanda: categoria}; senza, l'engine ignora le categorie
        self.categories = categories or (lambda: {})
        # funzione che restituisce {id domanda: [altre categorie]} per le domande incrociate (relatedCategories)
        self.related = related or (lambda: {})
        # funzione (playerId, sessionId) -> [(id domanda, giusta)] delle risposte del giocatore nelle sue ALTRE
        # partite, dalla più vecchia alla più recente (collezione answers); senza, ogni partita parte da zero
        self.storico = storico or (lambda player_id, session_id: [])
        self.rng = rng or random.Random()
        self.modello = modello or AdattatoreGlicko()
        self.sessions: dict[str, SessionState] = {}

    def handle(self, env: dict) -> list[dict]:
        kind = env.get("type")
        session_id = env.get("sessionId")
        payload = env.get("payload") or {}
        if not session_id:
            return []
        if kind == "SessionEnded":
            self.sessions.pop(session_id, None)
            return []
        state = self.sessions.get(session_id)
        if state is None:
            state = self._nuova_sessione(env, from_start=kind == "QuestionServed" and payload.get("index") == 0)
        if kind == "QuestionServed":
            state.asked.add(payload["questionId"])
            category = self.categories().get(payload["questionId"])
            if category:
                state.categories.served_question(category)
            state.served_index[payload["servedId"]] = payload["index"]
            return []
        if kind == "AnswerSubmitted":
            contesto = self.analizza(env)
            return self.pianifica(env, contesto) if contesto else []
        return []

    def analizza(self, env: dict) -> dict | None:
        """Monitor + Analyze di una risposta (AnswerSubmitted): aggiorna rating, materie, flow e stato del giocatore.

        Restituisce quello che serve a pianifica() (indice e fasi), o None se non c'è niente da pianificare.
        """
        payload = env.get("payload") or {}
        state = self.sessions.get(env.get("sessionId"))
        if state is None:
            state = self._nuova_sessione(env, from_start=False)
        return self._analizza(env, state, payload)

    def _nuova_sessione(self, env: dict, from_start: bool) -> SessionState:
        """Stato di una partita nuova (o vista dall'engine per la prima volta), con lo storico del giocatore."""
        state = self.sessions[env["sessionId"]] = SessionState(
            from_start=from_start, pianificatore=nuovo_pianificatore(self.rng))
        player_id = env.get("playerId")
        if player_id:
            azzeccate, ultimo_errore = set(), {}
            for i, (qid, giusta) in enumerate(self.storico(player_id, env["sessionId"])):
                if giusta:
                    azzeccate.add(qid)
                else:
                    ultimo_errore[qid] = i
            state.gia_azzeccate = azzeccate
            # tornano le sbagliate mai azzeccate, prima quelle sbagliate più di recente
            sbagliate = sorted((q for q in ultimo_errore if q not in azzeccate), key=lambda q: -ultimo_errore[q])
            state.gia_sbagliate = set(sbagliate)
            state.sbagliate_recenti = sbagliate
            state.repetition.carica_passate(sbagliate)
        return state

    def _imposta_materia(self, state: SessionState, materia: str) -> None:
        """Modalità a materia singola (arriva con la prima AnswerSubmitted): tornano solo le sbagliate di quella materia."""
        state.materia = materia
        state.categories.unica = True
        if state.playing_answers == 0:  # prima della partita: le domande passate da far tornare si scelgono ora
            categories = self.categories()
            state.repetition = RepetitionState()
            state.repetition.carica_passate([q for q in state.sbagliate_recenti if categories.get(q) == materia])

    def _catalogo(self, state: SessionState) -> tuple[dict[str, float], dict[str, str], dict[str, list[str]]]:
        """Banca vista dalla partita: tutta, oppure solo la materia scelta (niente domande incrociate)."""
        questions, categories = self.questions(), self.categories()
        if state.materia is None:
            return questions, categories, self.related()
        return ({q: r for q, r in questions.items() if categories.get(q) == state.materia},
                {q: c for q, c in categories.items() if c == state.materia}, {})

    def pianifica(self, env: dict, contesto: dict) -> list[dict]:
        """Plan + Execute: sceglie la prossima domanda (o la fine partita) e restituisce il QuestionPlanned."""
        state = self.sessions.get(env.get("sessionId"))
        return self._pianifica(env, state, **contesto) if state else []

    def final_rating(self, session_id: str) -> int | None:
        """Rating da scrivere in sessions.finalRating, o None se l'engine non ha visto la partita dall'inizio.

        Va scritto dopo ogni risposta, non a fine partita: il backend, quando chiude la sessione, usa
        sessions.finalRating se c'è già, altrimenti calcola la sua stima provvisoria.
        """
        state = self.sessions.get(session_id)
        if state is None or not state.from_start:
            return None
        return round(state.rating)

    def _analizza(self, env: dict, state: SessionState, payload: dict) -> dict | None:
        materia = payload.get("sessionCategory")
        if materia and state.materia != materia:
            self._imposta_materia(state, materia)
        questions = self.questions()
        phase = payload.get("phase", "playing")
        correct = bool(payload.get("correct"))
        question_id = payload["questionId"]
        categories = self.categories()
        category = categories.get(question_id)
        player = Valutazione(state.rating, state.rd)
        question = Valutazione(questions.get(question_id, START_RATING), QUESTION_RD)
        # per la previsione conta il livello nella materia della domanda (se l'ha già vista)
        in_category = state.categories.valutazione(category, state.rating) if category else player
        # Domanda ripetuta (vendetta): misura la memoria, non il livello → non tocca né rating né flow.
        is_repeat = state.repetition.is_repeat(question_id)
        # Domanda di prova (più difficile) sbagliata: era prevista, quindi non dice che il giocatore è in difficoltà
        # → non tocca flow e stato del giocatore. Il rating sì (scende poco, perché era difficile).
        prova_sbagliata = question_id in state.prove and not correct

        if phase == "playing" and not is_repeat and not prova_sbagliata:  # in calibrazione si stima solo il livello, il flow parte dalla partita
            expected = self.modello.probabilita(in_category, question)  # prima dell'aggiornamento: è la previsione
            state.flow.update(answer_signal(
                expected, correct,
                payload.get("responseTimeMs", 0), payload.get("timeLimitMs"), bool(payload.get("timedOut")),
                payload.get("stake", 0), payload.get("balanceBefore", 0), phase,
            ))
        # Disattenzione: una risposta giusta ma velocissima è probabilmente fortuna e non fa salire il rating
        lucky = (correct and not payload.get("timedOut")
                 and relative_time(payload.get("responseTimeMs", 0), payload.get("timeLimitMs")) < TOO_FAST)
        counts = not (lucky and not state.profilo.stato.premia_risposte_fortunate())
        if not is_repeat and counts:
            # Factory Method: la domanda (standard o incrociata) sa quali rating per materia aggiorna
            catalogo = Catalogo(questions, categories, self._catalogo(state)[2])
            domanda = creatore_per(catalogo, question_id).prepara(catalogo, question_id)
            for agg in domanda.aggiornamenti():
                state.categories.update(agg.categoria, state.rating, agg.domanda, correct, conta=agg.conta)
            new = self.modello.aggiorna(player, question, correct, calibrazione=phase == "calibration")
            if phase == "calibration":
                state.calibration_steps.append(new.rating - state.rating)
            state.rating, state.rd = new.rating, new.rd
            if phase == "playing":
                state.playing_history.append(state.rating)
        if phase == "playing":
            state.playing_answers += 1

        index = state.served_index.pop(payload.get("servedId"), None)
        if index is None:  # QuestionServed perso (es. engine avviato a metà partita): niente piano, il backend va in fallback
            return None
        state.repetition.record(question_id, index, correct, phase, is_repeat)
        next_phase = next_phase_after(state, phase, answered=index + 1)
        # Analyze: il segnale della risposta aggiorna lo stato del giocatore (Calibrazione → Flow → Noia…)
        if not prova_sbagliata:
            state.profilo.registra(segnale_da_risposta(
                correct, payload.get("responseTimeMs", 0), payload.get("timeLimitMs"), bool(payload.get("timedOut")),
                payload.get("stake", 0), payload.get("balanceBefore", 0), phase,
                calibrazione_conclusa=phase == "calibration" and next_phase == "playing"))
        # il bandit premia la tattica della domanda appena risposta se il giocatore è (ancora) in Flow
        state.pianificatore.ricompensa(isinstance(state.profilo.stato, Flow))
        return {"phase": phase, "index": index, "next_phase": next_phase}

    def _pianifica(self, env: dict, state: SessionState, phase: str, index: int, next_phase: str) -> list[dict]:
        questions, categories, related = self._catalogo(state)
        bank_categories = {categories[q] for q in questions if q in categories}
        if phase == "playing" and rating_converged(state.playing_answers, state.playing_history,
                                                   state.categories.answers, bank_categories,
                                                   materia_singola=state.materia is not None):
            # livello stabilito: niente prossima domanda, il backend chiude la partita con il nostro finalRating
            return [envelope("QuestionPlanned", env, {
                "afterIndex": index, "playerRating": round(state.rating, 1), "phase": "playing",
                "ratingConverged": True, "reason": "rating_converged"})]

        # Plan: il pianificatore (Strategy) fa scegliere al bandit una tattica tra quelle ammesse e applicabili
        contesto = Contesto(state, Catalogo(questions, categories, related), index + 1, next_phase, self.rng)
        tattica, domanda = state.pianificatore.pianifica(contesto)
        next_id = domanda.id if domanda else None
        state.repetition.planned(tattica == RIPETIZIONE_SPAZIATA)
        if tattica == RIPETIZIONE_SPAZIATA:
            reason = "spaced_repetition"
        elif tattica == DOMANDA_DI_PROVA and next_id:
            reason = "domanda_di_prova"
            state.prove.add(next_id)
        else:
            # reason = stato del giocatore che ha deciso la difficoltà (flow, noia, frustrazione, disattenzione)
            reason = "calibration" if next_phase == "calibration" else state.profilo.stato.nome
        if next_id is None:
            return []
        plan = {
            "questionId": next_id,
            "afterIndex": index,
            "playerRating": round(state.rating, 1),
            "reason": reason,
            "phase": next_phase,
        }
        if next_phase == "playing":
            # anche sulla prima domanda della partita; in calibrazione niente timeLimitMs (nessun timer nel tutorial)
            plan["timeLimitMs"] = time_limit_ms(state.flow)
        return [envelope("QuestionPlanned", env, plan)]

    def category_ratings(self, session_id: str) -> dict[str, int] | None:
        """Rating per categoria da salvare in players.categoryRatings (solo le categorie viste in partita)."""
        state = self.sessions.get(session_id)
        if state is None or not state.from_start:
            return None
        cats = state.categories
        return {c: round(cats.estimate(c, state.rating)) for c in cats.offsets}

    def category_results(self, session_id: str) -> dict[str, dict] | None:
        """Dettaglio per categoria di QUESTA partita, da salvare in sessions.categoryResults per la schermata finale.

        answers dice quanto è affidabile il rating (con 1 risposta poco); prudent = rating − 2·RD (documento).
        """
        state = self.sessions.get(session_id)
        if state is None or not state.from_start:
            return None
        cats, out = state.categories, {}
        for c, offset in cats.offsets.items():
            # incertezza = quella del rating generale + quella dello scarto
            v = Valutazione(cats.estimate(c, state.rating), math.hypot(state.rd, offset.rd))
            out[c] = {"rating": round(v.rating), "rd": round(v.rd), "prudent": round(v.prudente()),
                      "answers": cats.answers.get(c, 0)}
        return out


def next_phase_after(state: SessionState, phase: str, answered: int) -> str:
    """Fase della prossima domanda: la calibrazione finisce quando il livello è stimato bene.

    Serve un'incertezza bassa (RD sotto CALIBRATION_RD) e un rating stabile (le ultime due variazioni in
    direzioni opposte); comunque non prima di CALIBRATION_MIN risposte e non dopo CALIBRATION_MAX.
    """
    if phase != "calibration":
        return "playing"
    if answered >= CALIBRATION_MAX:
        return "playing"
    steps = state.calibration_steps
    stable = len(steps) >= 2 and steps[-1] * steps[-2] < 0
    if answered >= CALIBRATION_MIN and state.rd < CALIBRATION_RD and stable:
        return "playing"
    return "calibration"


def envelope(kind: str, cause: dict, payload: dict) -> dict:
    return {
        "eventId": str(uuid.uuid4()),
        "type": kind,
        "version": 1,
        "occurredAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "sessionId": cause["sessionId"],
        "playerId": cause["playerId"],
        "payload": payload,
    }
