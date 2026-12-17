import { hostname } from 'node:os';

export const ENGINE_STREAM = 'climbetter:engine';
export const BACKEND_GROUP = 'backend';

// Legge gli eventi dell'engine (QuestionPlanned) con un consumer group, come da docs/contracts/README.md.
// `redis` deve essere una connessione DEDICATA: XREADGROUP BLOCK la tiene occupata.
// Ogni messaggio viene confermato (XACK) anche se non valido, per non rileggerlo all'infinito.
export function createEngineConsumer({
  redis,
  handle,
  logger = console,
  stream = ENGINE_STREAM,
  group = BACKEND_GROUP,
  consumer = hostname(),
  blockMs = 5000,
}) {
  let running = false;
  let loop = null;

  async function ensureGroup() {
    try {
      // '$' = solo i messaggi nuovi; MKSTREAM crea lo stream se l'engine non ha ancora scritto nulla.
      await redis.xgroup('CREATE', stream, group, '$', 'MKSTREAM');
    } catch (err) {
      if (!String(err?.message).includes('BUSYGROUP')) throw err; // il gruppo esiste già
    }
  }

  async function processEntries(entries) {
    for (const [id, fields] of entries) {
      const raw = fields[fields.indexOf('data') + 1];
      try {
        const result = await handle(JSON.parse(raw));
        logger.debug?.({ id, result }, 'evento engine');
      } catch (err) {
        logger.warn?.({ err, id }, 'evento engine non gestito');
      }
      await redis.xack(stream, group, id);
    }
  }

  // Una lettura: prima i messaggi rimasti in sospeso (es. dopo un crash), poi i nuovi.
  async function poll({ block = blockMs } = {}) {
    for (const start of ['0', '>']) {
      const res = await redis.xreadgroup(
        'GROUP', group, consumer, 'COUNT', 50,
        ...(start === '>' ? ['BLOCK', block] : []),
        'STREAMS', stream, start,
      );
      const entries = res?.[0]?.[1] ?? [];
      await processEntries(entries);
    }
  }

  return {
    poll,
    async start() {
      await ensureGroup();
      running = true;
      loop = (async () => {
        while (running) {
          try {
            await poll();
          } catch (err) {
            if (!running) break;
            logger.error?.({ err }, 'lettura stream engine fallita, riprovo');
            await new Promise((r) => setTimeout(r, 1000));
          }
        }
      })();
    },
    async stop() {
      running = false;
      redis.disconnect(); // interrompe il BLOCK in corso
      await loop?.catch(() => {});
    },
  };
}
