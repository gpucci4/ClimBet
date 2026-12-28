#!/usr/bin/env bash
# Prova di fumo dello stack avviato con `docker compose up`:
# gioca una partita breve passando dal frontend (nginx → /api → backend) e controlla Mongo e Redis.
# Uso: ./scripts/smoke-test.sh [URL]   (default http://localhost:8080)
set -euo pipefail

BASE="${1:-http://localhost:${FRONTEND_PORT:-8080}}"
API="$BASE/api"
json() { python3 -c "import sys, json; d = json.load(sys.stdin); print($1)"; }
post() { curl -sf -X POST "$API$1" -H 'content-type: application/json' -d "${2:-{\}}"; }
fail() { echo "❌ $*" >&2; exit 1; }

echo "→ attendo il backend su $BASE ..."
# /health va chiesto al backend: nginx inoltra solo /api/, e per ogni altro percorso
# risponde con index.html (200), quindi "$BASE/health" risulterebbe ok anche a backend spento.
BACKEND="${BACKEND_URL:-http://localhost:${BACKEND_PORT:-3000}}"
for i in $(seq 1 60); do
  curl -sf "$BACKEND/health" > /dev/null 2>&1 && break
  [ "$i" = 60 ] && fail "il backend non risponde su $BACKEND/health"
  sleep 2
done
curl -sf "$BASE/" > /dev/null || fail "il frontend non risponde su $BASE/"
echo "✓ frontend e backend attivi"

SID=$(post /sessions '{"nickname":"smoke-test"}' | json 'd["sessionId"]')
echo "✓ sessione creata: $SID"

# 3 risposte di calibrazione (sempre la prima opzione, puntata 1).
for n in 1 2 3; do
  Q=$(post "/sessions/$SID/next-question")
  SERVED=$(echo "$Q" | json 'd["servedId"]')
  OPT=$(echo "$Q" | json 'd["options"][0]["optionId"]')
  post "/sessions/$SID/answers" "{\"servedId\":\"$SERVED\",\"optionId\":\"$OPT\",\"stake\":1,\"responseTimeMs\":1000}" > /dev/null \
    || fail "risposta n. $n rifiutata"
done
echo "✓ 3 domande servite e risposte"

post "/sessions/$SID/end" > /dev/null || fail "fine partita non riuscita"
RESULT=$(curl -sf "$API/sessions/$SID/result") || fail "risultato non disponibile"
# Partita chiusa durante il tutorial (3 risposte): niente rating né livello, ma la campana degli altri c'è.
echo "$RESULT" | json 'd["rated"] is False and d["rating"] is None and d["level"] is None and d["population"]["percentile"] is None' \
  | grep -qx True || fail "partita chiusa nel tutorial: il risultato non dovrebbe avere un rating"
echo "✓ risultato: nessun rating (tutorial non finito), campana degli altri presente"

N=$(docker compose exec -T mongo mongosh climbetter --quiet --eval "db.answers.countDocuments({sessionId: '$SID'})")
[ "$N" = 3 ] || fail "in Mongo ci sono $N risposte invece di 3"
EV=$(docker compose exec -T redis redis-cli XLEN climbetter:game)
[ "$EV" -ge 7 ] || fail "sullo stream climbetter:game ci sono solo $EV eventi"
echo "✓ Mongo (3 risposte) e Redis ($EV eventi) aggiornati"

if [ "${MONGO_VALIDATION:-error}" != off ]; then
  V=$(docker compose exec -T mongo mongosh climbetter --quiet --eval \
    'db.getCollectionInfos({name: {$in: ["players","sessions","answers","questions"]}}).filter(c => c.options.validator).length')
  [ "$V" = 4 ] || fail "validatori Mongo attivi su $V collezioni invece di 4"
  echo "✓ validatori Mongo attivi sulle 4 collezioni"
fi

# Engine: dopo ogni risposta deve pubblicare un QuestionPlanned per questa sessione.
# L'engine è asincrono e appena avviato può essere ancora in partenza: recupera gli eventi persi
# (il suo gruppo legge lo stream dall'inizio), quindi si aspetta fino a 60 s.
for i in $(seq 1 30); do
  PLANS=$(docker compose exec -T redis redis-cli XRANGE climbetter:engine - + | grep -c "$SID" || true)
  [ "$PLANS" -ge 1 ] && break
  [ "$i" = 30 ] && fail "l'engine non ha pubblicato piani per la sessione (docker compose logs engine)"
  sleep 2
done
FROM_ENGINE=$(docker compose exec -T redis redis-cli XRANGE climbetter:game - + | grep "$SID" | grep -c '"source":"engine"' || true)
echo "✓ engine: $PLANS piani pubblicati, $FROM_ENGINE domande servite dal piano dell'engine"
echo "✅ smoke test superato"
