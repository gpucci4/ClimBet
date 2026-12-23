import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExport, toCsv, parseArgs } from '../src/tools/exportData.js';

const parse = (csv) => {
  const [head, ...lines] = csv.trim().split('\n');
  const cols = head.split(',');
  return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v])));
};

function data() {
  const t = (min) => new Date(Date.UTC(2026, 11, 21, 10, min));
  const ans = (sessionId, index, phase, correct, extra = {}) => ({
    _id: `${sessionId}-${index}`, sessionId, playerId: sessionId === 's3' ? 'p2' : 'p1', index, phase,
    questionId: index % 2 ? 'q2' : 'q1', category: 'Fisica', questionRating: 900, correct, timedOut: false,
    errorType: correct ? null : 'confonde_con_forza', stake: phase === 'playing' ? 200 : 1, balanceBefore: 1000,
    delta: phase === 'playing' ? (correct ? 200 : -200) : 0, responseTimeMs: 4000, source: 'engine',
    planReason: phase === 'playing' ? 'noia' : 'calibration', ...extra,
  });
  const answers = [
    ...[0, 1, 2, 3, 4, 5].map((i) => ans('s1', i, 'calibration', i % 2 === 0)),
    ans('s1', 6, 'playing', true), ans('s1', 7, 'playing', false, { timedOut: true, errorType: null, responseTimeMs: 30000 }),
    ans('s2', 0, 'calibration', true), // partita di prova: 1 risposta
  ];
  return {
    sessions: [
      { _id: 's1', playerId: 'p1', phase: 'ended', endReason: 'player_quit', startedAt: t(0), endedAt: t(5),
        questionsAnswered: 8, correctCount: 4, balance: 1000, finalRating: 1040 },
      { _id: 's2', playerId: 'p1', phase: 'calibration', startedAt: t(10), endedAt: null, questionsAnswered: 1,
        correctCount: 1, balance: 1000, finalRating: null },
    ],
    answers,
    questions: [{ _id: 'q2', category: 'Fisica', rating: 950, text: 'Domanda, con "virgolette"' }, { _id: 'q1', category: 'Fisica', rating: 900, text: 'Uno' }],
    players: [{ _id: 'p1', nickname: 'pucci' }],
    seedQuestions: [{ _id: 'q1', rating: 900 }, { _id: 'q2', rating: 1000 }],
  };
}

test('export: CSV con virgolette e campi vuoti', () => {
  const csv = toCsv([{ a: 'x,y', b: 'di "lui"', c: null, d: 0.123456 }], ['a', 'b', 'c', 'd']);
  assert.equal(csv, 'a,b,c,d\n"x,y","di ""lui""",,0.123\n');
});

test('export: partite, risposte e domande, escluse le partite troppo corte', () => {
  const { files, summary } = buildExport(data());
  const sessions = parse(files['sessions.csv']);
  assert.equal(sessions.length, 1); // s2 ha 1 sola risposta
  assert.equal(summary.sessionsExcluded, 1);
  const s = sessions[0];
  assert.equal(s.nickname, 'pucci');
  assert.equal(s.durationS, '300');
  assert.equal(s.calibrationAnswers, '6');
  assert.equal(s.playingAccuracy, '0.5');
  assert.equal(s.timeouts, '1');
  assert.equal(s.engineQuestions, '8');
  assert.equal(s.maxBalance, '1200');

  const answers = parse(files['answers.csv']);
  assert.equal(answers.length, 8);
  assert.equal(answers[6].stakeRatio, '0.2');
  assert.equal(answers[0].stakeRatio, ''); // in calibrazione la puntata non conta
  assert.equal(answers[7].sessionFinalRating, '1040');
  assert.equal(answers[7].planReason, 'noia');        // stato del giocatore deciso dall'engine
  assert.equal(answers[0].planReason, 'calibration');

  const questions = files['questions.csv'].trim().split('\n');
  assert.equal(questions.length, 3);
  assert.ok(questions[1].startsWith('q1,Fisica,900,900,4,1,4000,0,,Uno'));
  assert.ok(questions[2].startsWith('q2,Fisica,1000,950,4,0,4000,1,confonde_con_forza,"Domanda, con ""virgolette"""'));
});

test('export: --all include tutto, --since filtra per data', () => {
  assert.equal(buildExport(data(), { minAnswers: 0 }).summary.sessions, 2);
  assert.equal(buildExport(data(), { minAnswers: 0, since: new Date('2026-12-21T10:05:00Z') }).summary.sessions, 1);
  assert.deepEqual(parseArgs(['--all', '--out', '/x']).minAnswers, 0);
  assert.throws(() => parseArgs(['--since', 'ieri']));
  assert.throws(() => parseArgs(['--boh']));
});
