"""Logica dell'engine senza I/O: riceve una busta (docs/contracts/events) e restituisce le buste da pubblicare."""
import random
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Callable

from .elo import K_CALIBRATION, K_PLAYING, START_RATING, update_rating
from .planner import choose_question


@dataclass
class SessionState:
    rating: float = START_RATING
    asked: set[str] = field(default_factory=set)
    served_index: dict[str, int] = field(default_factory=dict)  # servedId -> indice della domanda


class Engine:
    """Stato delle sessioni in memoria: se l'engine si riavvia, le partite in corso ripartono da rating 1000."""

    def __init__(self, questions: Callable[[], dict[str, float]], rng: random.Random | None = None):
        self.questions = questions  # funzione che restituisce {id domanda: rating}
        self.rng = rng or random.Random()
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
        state = self.sessions.setdefault(session_id, SessionState())
        if kind == "QuestionServed":
            state.asked.add(payload["questionId"])
            state.served_index[payload["servedId"]] = payload["index"]
            return []
        if kind == "AnswerSubmitted":
            return self._on_answer(env, state, payload)
        return []

    def _on_answer(self, env: dict, state: SessionState, payload: dict) -> list[dict]:
        questions = self.questions()
        k = K_CALIBRATION if payload.get("phase") == "calibration" else K_PLAYING
        q_rating = questions.get(payload["questionId"], START_RATING)
        state.rating = update_rating(state.rating, q_rating, bool(payload.get("correct")), k)

        index = state.served_index.pop(payload.get("servedId"), None)
        if index is None:  # QuestionServed perso (es. engine avviato a metà partita): niente piano, il backend va in fallback
            return []
        question_id = choose_question(questions, state.rating, state.asked, self.rng)
        if question_id is None:
            return []
        return [envelope("QuestionPlanned", env, {
            "questionId": question_id,
            "afterIndex": index,
            "playerRating": round(state.rating, 1),
            "reason": "nearest_rating",
        })]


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
