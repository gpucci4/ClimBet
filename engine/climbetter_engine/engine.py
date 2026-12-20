"""Logica dell'engine senza I/O: riceve una busta (docs/contracts/events) e restituisce le buste da pubblicare."""
import random
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Callable

from .rating import QUESTION_RD, START_RATING, START_RD, AdattatoreGlicko, ModelloRating, Valutazione
from .flow import FlowState, answer_signal, target_rating, time_limit_ms
from .planner import choose_question
from .repetition import RepetitionState, pick_repeat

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


class Engine:
    """Stato delle sessioni in memoria: se l'engine si riavvia, le partite in corso ripartono da rating 1000."""

    def __init__(self, questions: Callable[[], dict[str, float]], rng: random.Random | None = None,
                 modello: ModelloRating | None = None):
        self.questions = questions  # funzione che restituisce {id domanda: rating}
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
            state = self.sessions[session_id] = SessionState(
                from_start=kind == "QuestionServed" and payload.get("index") == 0)
        if kind == "QuestionServed":
            state.asked.add(payload["questionId"])
            state.served_index[payload["servedId"]] = payload["index"]
            return []
        if kind == "AnswerSubmitted":
            return self._on_answer(env, state, payload)
        return []

    def final_rating(self, session_id: str) -> int | None:
        """Rating da scrivere in sessions.finalRating, o None se l'engine non ha visto la partita dall'inizio.

        Va scritto dopo ogni risposta, non a fine partita: il backend, quando chiude la sessione, usa
        sessions.finalRating se c'è già, altrimenti calcola la sua stima provvisoria.
        """
        state = self.sessions.get(session_id)
        if state is None or not state.from_start:
            return None
        return round(state.rating)

    def _on_answer(self, env: dict, state: SessionState, payload: dict) -> list[dict]:
        questions = self.questions()
        phase = payload.get("phase", "playing")
        correct = bool(payload.get("correct"))
        question_id = payload["questionId"]
        player = Valutazione(state.rating, state.rd)
        question = Valutazione(questions.get(question_id, START_RATING), QUESTION_RD)
        # Domanda ripetuta (vendetta): misura la memoria, non il livello → non tocca né rating né flow.
        is_repeat = state.repetition.is_repeat(question_id)

        if phase == "playing" and not is_repeat:  # in calibrazione si stima solo il livello, il flow parte dalla partita
            expected = self.modello.probabilita(player, question)  # prima dell'aggiornamento: è la previsione
            state.flow.update(answer_signal(
                expected, correct,
                payload.get("responseTimeMs", 0), payload.get("timeLimitMs"), bool(payload.get("timedOut")),
                payload.get("stake", 0), payload.get("balanceBefore", 0), phase,
            ))
        if not is_repeat:
            new = self.modello.aggiorna(player, question, correct, calibrazione=phase == "calibration")
            if phase == "calibration":
                state.calibration_steps.append(new.rating - state.rating)
            state.rating, state.rd = new.rating, new.rd

        index = state.served_index.pop(payload.get("servedId"), None)
        if index is None:  # QuestionServed perso (es. engine avviato a metà partita): niente piano, il backend va in fallback
            return []
        state.repetition.record(question_id, index, correct, phase, is_repeat)
        next_phase = next_phase_after(state, phase, answered=index + 1)

        repeat = None
        if phase == "playing":  # in calibrazione le domande sbagliate non tornano
            repeat = pick_repeat(state.repetition, index + 1, state.flow.index, questions, self.rng)
        state.repetition.planned(repeat is not None)
        if repeat:
            next_id, reason = repeat, "spaced_repetition"
        else:
            next_id = choose_question(questions, target_rating(state.rating, state.flow, next_phase), state.asked, self.rng)
            reason = "calibration" if next_phase == "calibration" else "flow"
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
