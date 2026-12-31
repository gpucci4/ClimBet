// Endpoint di docs/contracts/openapi.yaml (registrati con prefisso /api).
// Le route sono "sottili": tutta la logica sta in services/gameService.js.
import { GameError } from '../services/gameService.js';

const sessionParams = {
  type: 'object',
  required: ['sessionId'],
  properties: { sessionId: { type: 'string', minLength: 1 } },
};

const answerBody = {
  type: 'object',
  additionalProperties: false,
  required: ['servedId', 'optionId', 'stake', 'responseTimeMs'],
  properties: {
    servedId: { type: 'string', minLength: 1 },
    optionId: { type: ['string', 'null'] },
    stake: { type: 'integer', minimum: 1 },
    responseTimeMs: { type: 'integer', minimum: 0 },
  },
};

export default async function sessionRoutes(app, { game }) {
  // Il body è facoltativo: lo validiamo a mano invece che con lo schema di Fastify.
  app.post('/sessions', async (req, reply) => {
    const body = req.body ?? {};
    const { playerId, nickname, category } = body;
    if (typeof body !== 'object' || Array.isArray(body)) {
      throw new GameError(400, 'VALIDATION_ERROR', 'Il body deve essere un oggetto');
    }
    if (playerId !== undefined && (typeof playerId !== 'string' || !playerId)) {
      throw new GameError(400, 'VALIDATION_ERROR', 'playerId non valido');
    }
    if (nickname !== undefined && (typeof nickname !== 'string' || nickname.length < 1 || nickname.length > 30)) {
      throw new GameError(400, 'VALIDATION_ERROR', 'nickname deve avere 1–30 caratteri');
    }
    if (category !== undefined && category !== null && (typeof category !== 'string' || !category)) {
      throw new GameError(400, 'VALIDATION_ERROR', 'category non valida');
    }
    reply.code(201);
    return game.createSession({ playerId, nickname, category });
  });

  // Materie tra cui scegliere la modalità a materia singola.
  app.get('/categories', () => game.listCategories());

  app.get('/sessions/:sessionId', { schema: { params: sessionParams } }, (req) =>
    game.getSession(req.params.sessionId));

  app.post('/sessions/:sessionId/next-question', { schema: { params: sessionParams } }, (req) =>
    game.nextQuestion(req.params.sessionId));

  app.post('/sessions/:sessionId/answers', { schema: { params: sessionParams, body: answerBody } }, (req) =>
    game.submitAnswer(req.params.sessionId, req.body));

  app.post('/sessions/:sessionId/end', { schema: { params: sessionParams } }, (req) =>
    game.endSession(req.params.sessionId));

  app.get('/sessions/:sessionId/result', { schema: { params: sessionParams } }, (req) =>
    game.getResult(req.params.sessionId));
}
