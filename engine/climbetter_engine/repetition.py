"""Ripetizione spaziata, la "vendetta" (tattica 2 di CLAUDE.md).

Decisione di Pucci del 28 dic (con il permesso di Nitti, 29 dic): **le domande sbagliate non tornano più nella
stessa partita** ma nella partita successiva dello stesso giocatore. Nei test con persone reali i ritorni dopo poche
domande sembravano un errore del gioco, e dopo il riquadro "Perché?" la risposta giusta il giocatore se la ricorda
comunque: dopo giorni la risposta misura davvero se ha imparato.
- All'inizio della partita l'engine legge da `answers` le domande che il giocatore ha sbagliato nelle sue partite
  precedenti e non ha mai azzeccato (carica_passate): ne fa tornare al massimo MAX_PASSATE, le più recenti prima,
  una ogni PAST_STAGGER domande circa dall'inizio della partita (dopo il tutorial), ognuna al massimo una volta.
- Il ritorno nella stessa partita resta disponibile (stessa_partita=True, regole qui sotto) ma l'engine non lo usa.

Regole delle finestre (valgono per entrambi i casi). Una domanda torna dentro una finestra (non a un passo fisso):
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
STESSA_PARTITA = False   # le sbagliate tornano nella stessa partita? (no dal 29 dic: tornano nella partita dopo)
MAX_PASSATE = 6          # domande sbagliate nelle partite precedenti che tornano in una partita
PAST_STAGGER = 5         # distanza tra le finestre delle domande delle partite precedenti (una ogni ~5 domande)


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
    stessa_partita: bool = STESSA_PARTITA

    def carica_passate(self, sbagliate: list[str]) -> None:
        """Domande sbagliate nelle partite precedenti (dalla più recente): tornano in questa partita, una volta sola.

        La finestra si apre con la partita (dopo il tutorial), scaglionata di PAST_STAGGER domande."""
        for qid in sbagliate[:MAX_PASSATE]:
            self.pending.setdefault(qid, Pending(qid))

    def is_repeat(self, question_id: str) -> bool:
        """Una domanda in attesa che viene di nuovo risposta è una ripetizione (le altre non tornano mai)."""
        return question_id in self.pending

    def record(self, question_id: str, index: int, correct: bool, phase: str, is_repeat: bool) -> None:
        """Aggiorna le domande in attesa dopo una risposta (index = posizione della domanda nella sessione)."""
        if is_repeat:
            p = self.pending[question_id]
            p.returns += 1
            if not self.stessa_partita:  # torna una volta sola per partita; se sbagliata, tornerà nella prossima
                del self.pending[question_id]
                if correct:
                    self.won += 1
                else:
                    self.lost += 1
            elif correct:
                del self.pending[question_id]
                self.won += 1
            elif p.returns >= MAX_RETURNS:
                del self.pending[question_id]
                self.lost += 1
            else:
                p.wrong_at = index  # nuova finestra, più larga, dal nuovo errore
        elif not correct and self.stessa_partita:
            self.pending[question_id] = Pending(question_id, wrong_at=index if phase == "playing" else None)
        if phase == "playing":
            # errori della calibrazione (o delle partite precedenti): la finestra parte con la partita, scaglionata
            stagger = CALIBRATION_STAGGER if self.stessa_partita else PAST_STAGGER
            waiting = [p for p in self.pending.values() if p.wrong_at is None]
            for k, p in enumerate(waiting):
                p.wrong_at = index + k * stagger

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
