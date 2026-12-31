// Store in memoria con la stessa interfaccia di src/store/mongoStore.js, solo per i test.
const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const clone = (x) => structuredClone(x);

export function createMemoryStore({ questions = [] } = {}) {
  const qs = new Map(questions.map((q) => [q._id, clone(q)]));
  const players = new Map();
  const sessions = new Map();
  const answers = [];

  return {
    qs, players, sessions, answers, // esposti per le asserzioni
    async init() {},
    async upsertQuestions(docs) {
      let n = 0;
      for (const d of docs) {
        const old = qs.get(d._id);
        if (!old) { qs.set(d._id, clone(d)); n++; continue; }
        // come Mongo: rating e timesServed restano quelli aggiornati dal gioco, il resto segue il seed
        qs.set(d._id, { ...clone(d), rating: old.rating, timesServed: old.timesServed });
      }
      return n;
    },
    async removeQuestionsNotIn(ids) {
      let n = 0;
      for (const id of [...qs.keys()]) if (!ids.includes(id)) { qs.delete(id); n++; }
      return n;
    },
    async randomQuestion(excludeIds = [], category = null) {
      const pool = [...qs.values()].filter((q) => !excludeIds.includes(q._id) && (!category || q.category === category));
      return pool.length ? clone(pool[0]) : null; // deterministico
    },
    async listCategories() {
      const n = new Map();
      for (const q of qs.values()) n.set(q.category, (n.get(q.category) ?? 0) + 1);
      return [...n].sort(([a], [b]) => a.localeCompare(b)).map(([category, questions]) => ({ category, questions }));
    },
    async getQuestion(id) { return qs.has(id) ? clone(qs.get(id)) : null; },
    async getPlayer(id) { return players.has(id) ? clone(players.get(id)) : null; },
    async insertPlayer(doc) { players.set(doc._id, clone(doc)); },
    async incGamesPlayed(id) { players.get(id).gamesPlayed++; },
    async getSession(id) { return sessions.has(id) ? clone(sessions.get(id)) : null; },
    async insertSession(doc) { sessions.set(doc._id, clone(doc)); },
    async updateSession(id, set, expect = {}) {
      const s = sessions.get(id);
      if (!s) return false;
      for (const [k, v] of Object.entries(expect)) if ((get(s, k) ?? null) !== v) return false;
      Object.assign(s, clone(set));
      return true;
    },
    async listOpenSessions(startedBefore) {
      return [...sessions.values()].filter((s) => s.phase !== 'ended' && s.startedAt < startedBefore).map(clone);
    },
    async insertAnswer(doc) { answers.push(clone(doc)); },
    async answeredInOtherSession(playerId, questionId, sessionId) {
      return answers.some((a) => a.playerId === playerId && a.questionId === questionId && a.sessionId !== sessionId);
    },
    async seenInOtherSessions(playerId, sessionId, { correctOnly = false } = {}) {
      return [...new Set(answers
        .filter((a) => a.playerId === playerId && a.sessionId !== sessionId && (a.correct || !correctOnly))
        .map((a) => a.questionId))];
    },
    async listAnswers(sessionId) {
      return answers.filter((a) => a.sessionId === sessionId).sort((a, b) => a.index - b.index).map(clone);
    },
    async endedRatings({ minAnswers = 0, excludePlayerId = null, category = null } = {}) {
      const latest = new Map(); // playerId → ultima sessione finita
      for (const s of sessions.values()) {
        if (s.phase !== 'ended' || s.rated === false || s.finalRating == null || s.questionsAnswered < minAnswers) continue;
        if (s.playerId === excludePlayerId || (s.category ?? null) !== (category ?? null)) continue;
        const prev = latest.get(s.playerId);
        if (!prev || s.endedAt > prev.endedAt) latest.set(s.playerId, s);
      }
      return [...latest.values()].map((s) => s.finalRating);
    },
  };
}

export function fakeEvents() {
  const published = [];
  return {
    published,
    async publish(type, ids, payload) { published.push({ type, ...ids, payload }); },
  };
}
