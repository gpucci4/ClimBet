import { randomUUID } from 'node:crypto';

export const GAME_STREAM = 'climbetter:game';

// Pubblica eventi su Redis Streams nel formato di docs/contracts/events/envelope.schema.json.
// Un errore di Redis non deve bloccare la partita: si registra e si va avanti.
export function createEventPublisher({ redis, stream = GAME_STREAM, logger = console }) {
  return {
    async publish(type, { sessionId, playerId }, payload) {
      const envelope = {
        eventId: randomUUID(),
        type,
        version: 1,
        occurredAt: new Date().toISOString(),
        sessionId,
        playerId,
        payload,
      };
      try {
        await redis.xadd(stream, 'MAXLEN', '~', '100000', '*', 'data', JSON.stringify(envelope));
      } catch (err) {
        logger.warn?.({ err, type }, 'pubblicazione evento fallita');
      }
      return envelope;
    },
  };
}
