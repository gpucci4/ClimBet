"""Ripetizione spaziata, la "vendetta" (tattica 2 di CLAUDE.md).

Una domanda sbagliata torna più avanti nella stessa partita, dentro una finestra (non a un passo fisso):
- primo ritorno tra la 3ª e la 6ª domanda dopo l'errore, secondo (se sbaglia ancora) tra la 6ª e la 10ª;
- dentro la finestra il ritorno arriva con probabilità crescente (bassa all'inizio, certa all'ultima domanda),
  ma non mentre il giocatore è in difficoltà (flow index basso), così la vendetta ha più possibilità di riuscire;
- all'ultima domanda della finestra torna comunque (garanzia), salvo che sia troppo vicina alla ripetizione
  precedente: allora la finestra slitta di poco;
- tra due ripetizioni almeno MIN_GAP domande nuove (al massimo una domanda su tre è già vista), così la partita
  resta fatta soprattutto di domande nuove e il ritmo non diventa ripetitivo;
- al massimo 2 ritorni, nessun ritorno in calibrazione;
- gli errori della calibrazione aprono la loro finestra con la partita, scaglionati (il primo subito, il secondo
  CALIBRATION_STAGGER domande dopo, …), così non scadono tutti insieme.
La risposta a una domanda ripetuta non cambia rating né flow: misura la memoria (il giocatore ha già visto la
risposta giusta), non il livello. Decisioni prese con l'area 3 il 19 dic; i valori sono da tarare col simulatore.
"""
import random
from dataclasses import dataclass, field

FIRST_WINDOW = (3, 6)    # primo ritorno: dalla 3ª alla 6ª domanda dopo l'errore
SECOND_WINDOW = (6, 10)  # secondo ritorno: dalla 6ª alla 10ª domanda dopo il nuovo errore
MAX_RETURNS = 2
STRUGGLING = -0.3        # flow index sotto cui si aspetta (se la finestra non è all'ultima domanda)
MIN_GAP = 2              # domande nuove minime tra due ripetizioni
CALIBRATION_STAGGER = 2  # distanza tra le finestre degli errori della calibrazione


@dataclass
class Pending:
    question_id: str
    returns: int = 0             # ritorni già fatti
    wrong_at: int | None = None  # indice della risposta sbagliata; None = errore in calibrazione, finestra non ancora aperta

    def window(self) -> tuple[int, int]:
        """Indici (compresi) delle domande in cui può tornare."""
        lo, hi = FIRST_WINDOW if self.returns == 0 else SECOND_WINDOW
        return self.wrong_at + lo, self.wrong_at + hi


@dataclass
class RepetitionState:
    pending: dict[str, Pending] = field(default_factory=dict)  # domande da far tornare
    since_last_repeat: int = MIN_GAP  # domande nuove pianificate dall'ultima ripetizione
    won: int = 0   # vendette riuscite
    lost: int = 0  # domande abbandonate dopo MAX_RETURNS ritorni sbagliati

    def is_repeat(self, question_id: str) -> bool:
        """Una domanda in attesa che viene di nuovo risposta è una ripetizione (le altre non tornano mai)."""
        return question_id in self.pending

    def record(self, question_id: str, index: int, correct: bool, phase: str, is_repeat: bool) -> None:
        """Aggiorna le domande in attesa dopo una risposta (index = posizione della domanda nella sessione)."""
        if is_repeat:
            p = self.pending[question_id]
            p.returns += 1
            if correct:
                del self.pending[question_id]
                self.won += 1
            elif p.returns >= MAX_RETURNS:
                del self.pending[question_id]
                self.lost += 1
            else:
                p.wrong_at = index  # nuova finestra, più larga, dal nuovo errore
        elif not correct:
            self.pending[question_id] = Pending(question_id, wrong_at=index if phase == "playing" else None)
        if phase == "playing":
            # errori della calibrazione: la finestra parte con la partita, scaglionata nell'ordine degli errori
            waiting = [p for p in self.pending.values() if p.wrong_at is None]
            for k, p in enumerate(waiting):
                p.wrong_at = index + k * CALIBRATION_STAGGER

    def planned(self, repeat: bool) -> None:
        """Da chiamare dopo ogni piano: tiene il conto delle domande nuove dall'ultima ripetizione."""
        self.since_last_repeat = 0 if repeat else self.since_last_repeat + 1


def pick_repeat(state: RepetitionState, next_index: int, flow_index: float, available, rng: random.Random) -> str | None:
    """Domanda da far tornare come prossima (indice next_index), o None per lasciar scegliere al flow."""
    if state.since_last_repeat < MIN_GAP:
        return None
    open_ = [p for p in state.pending.values()
             if p.wrong_at is not None and p.question_id in available and p.window()[0] <= next_index]
    if not open_:
        return None
    p = min(open_, key=lambda p: (p.window()[1], p.question_id))  # prima quella con la finestra che scade prima
    lo, hi = p.window()
    if next_index >= hi:
        return p.question_id  # garanzia: ultima domanda della finestra (o già oltre)
    if flow_index < STRUGGLING:
        return None
    chance = (next_index - lo + 1) / (hi - lo + 1)  # 1/4, 2/4, 3/4… nella prima finestra
    return p.question_id if rng.random() < chance else None
