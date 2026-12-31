// Accesso a MongoDB (collezioni descritte in docs/contracts/mongo/).
// Stessa interfaccia di test/support/memoryStore.js, usato nei test.
export function createMongoStore(db) {
  const questions = db.collection('questions');
  const players = db.collection('players');
  const sessions = db.collection('sessions');
  const answers = db.collection('answers');

  return {
    async init() {
      await answers.createIndex({ sessionId: 1, index: 1 });
      await answers.createIndex({ playerId: 1 });
      await sessions.createIndex({ phase: 1, finalRating: 1 });
      await sessions.createIndex({ phase: 1, endedAt: -1 });
      await questions.createIndex({ category: 1 });
    },

    // Inserisce solo le domande che mancano (non sovrascrive i rating aggiornati dall'engine).
    async upsertQuestions(docs) {
      if (!docs.length) return 0;
      const res = await questions.bulkWrite(
        // rating e timesServed li aggiorna il gioco: solo al primo inserimento; il resto segue il seed.
        docs.map(({ _id, rating, timesServed, ...content }) => ({
          updateOne: { filter: { _id }, update: { $set: content, $setOnInsert: { rating, timesServed } }, upsert: true },
        })),
      );
      return res.upsertedCount;
    },

    // Toglie le domande che non sono più nel seed (lo storico in answers resta).
    async removeQuestionsNotIn(ids) {
      const res = await questions.deleteMany({ _id: { $nin: ids } });
      return res.deletedCount;
    },

    // category: solo domande di quella materia (modalità a materia singola); null = tutta la banca.
    async randomQuestion(excludeIds = [], category = null) {
      const match = { _id: { $nin: excludeIds }, ...(category ? { category } : {}) };
      const [q] = await questions.aggregate([{ $match: match }, { $sample: { size: 1 } }]).toArray();
      return q ?? null;
    },

    // Materie della banca con il numero di domande, in ordine alfabetico.
    async listCategories() {
      const docs = await questions.aggregate([{ $group: { _id: '$category', questions: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray();
      return docs.map((d) => ({ category: d._id, questions: d.questions }));
    },

    getQuestion: (id) => questions.findOne({ _id: id }),

    getPlayer: (id) => players.findOne({ _id: id }),
    insertPlayer: (doc) => players.insertOne(doc),
    incGamesPlayed: (id) => players.updateOne({ _id: id }, { $inc: { gamesPlayed: 1 } }),

    getSession: (id) => sessions.findOne({ _id: id }),
    insertSession: (doc) => sessions.insertOne(doc),

    // Aggiorna solo se il documento soddisfa ancora `expect` (evita risposte doppie / gare).
    async updateSession(id, set, expect = {}) {
      const res = await sessions.updateOne({ _id: id, ...expect }, { $set: set });
      return res.matchedCount === 1;
    },

    // Partite non finite iniziate prima di `startedBefore` (candidate alla chiusura per inattività).
    listOpenSessions: (startedBefore) =>
      sessions.find({ phase: { $ne: 'ended' }, startedAt: { $lt: startedBefore } }).limit(1000).toArray(),

    insertAnswer: (doc) => answers.insertOne(doc),
    listAnswers: (sessionId) => answers.find({ sessionId }).sort({ index: 1 }).toArray(),
    // Il giocatore ha già risposto a questa domanda in un'altra partita?
    answeredInOtherSession: async (playerId, questionId, sessionId) =>
      (await answers.findOne({ playerId, questionId, sessionId: { $ne: sessionId } }, { projection: { _id: 1 } })) !== null,

    // Domande viste dal giocatore in un'altra partita (tutte, o solo quelle a cui ha risposto giusto).
    seenInOtherSessions: (playerId, sessionId, { correctOnly = false } = {}) =>
      answers.distinct('questionId', { playerId, sessionId: { $ne: sessionId }, ...(correctOnly ? { correct: true } : {}) }),

    // Rating della popolazione per il grafico finale: solo partite "vere" (almeno minAnswers risposte),
    // una per giocatore (l'ultima finita), escluso il giocatore stesso, e della stessa modalità
    // (category null = classica: anche le partite senza il campo, di prima del 31 dic).
    async endedRatings({ minAnswers = 0, excludePlayerId = null, category = null } = {}) {
      const match = {
        phase: 'ended', rated: { $ne: false }, finalRating: { $ne: null }, questionsAnswered: { $gte: minAnswers },
        category: category ?? null,
      };
      if (excludePlayerId) match.playerId = { $ne: excludePlayerId };
      const docs = await sessions
        .aggregate([
          { $match: match },
          { $sort: { endedAt: -1 } },
          { $group: { _id: '$playerId', finalRating: { $first: '$finalRating' } } },
          { $limit: 10000 },
        ])
        .toArray();
      return docs.map((d) => d.finalRating);
    },
  };
}
