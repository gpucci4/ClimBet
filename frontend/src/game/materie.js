// Scelta della materia prima del tutorial (31 dic, decisione di Senapo con l'ok di Nitti e Pucci).
// Le 8 materie sono le categorie della banca domande (backend/src/db/questions.seed.json); la nona scelta è la
// "modalità finale": tutte le materie mescolate, con la grafica scura. Al backend la scelta arriva come
// `category` in POST /sessions: una delle 8 materie, oppure assente per la modalità finale.

export const MATERIE = [
  'Analisi matematica',
  'Fisica',
  'Programmazione',
  'Algoritmi e strutture dati',
  'Basi di dati',
  'Reti di calcolatori',
  'Sistemi operativi',
  'Calcolatori elettronici',
];

// Nome mostrato al giocatore. La banca domande del backend usa ancora "Reti di calcolatori" (è il valore di category
// che si manda e si riceve): qui cambia solo la scritta, decisione di Senapo del 31 dic.
const NOMI_MOSTRATI = { 'Reti di calcolatori': 'Reti di telecomunicazioni' };
export const nomeMateria = (category) => NOMI_MOSTRATI[category] ?? category;

// category della modalità finale (tutte le materie): null
export const FINALE = null;

// La partita è nella modalità finale? Il backend può non mandare ancora category (undefined): allora vale la scelta
// salvata nel browser quando la partita è iniziata.
export function categoriaDellaPartita(session, salvata) {
  if (session && Object.prototype.hasOwnProperty.call(session, 'category') && session.category !== undefined) {
    return session.category;
  }
  return salvata === undefined ? FINALE : salvata;
}

// Scelta salvata insieme alla partita, per ritrovare il tema giusto se si ricarica la pagina.
// '' = modalità finale; localStorage può mancare (navigazione privata): il gioco funziona lo stesso.
const KEY = 'climbetter.materia';
export const savedCategory = {
  get() {
    try {
      const v = localStorage.getItem(KEY);
      return v === null ? undefined : v === '' ? FINALE : v;
    } catch {
      return undefined;
    }
  },
  save(category) {
    try {
      localStorage.setItem(KEY, category ?? '');
    } catch {
      /* ignora */
    }
  },
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignora */
    }
  },
};
