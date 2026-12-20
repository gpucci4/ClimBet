#!/usr/bin/env bash
# Esporta partite, risposte e domande da MongoDB in CSV, per la taratura dei parametri e la relazione.
# Uso:  ./scripts/export-data.sh                  partite con almeno 6 risposte (calibrazione completa)
#       ./scripts/export-data.sh --all            tutte le partite, anche quelle di prova
#       ./scripts/export-data.sh --since 2026-12-21 --min-answers 10
# I file finiscono in exports/<data-ora>/ (cartella ignorata da git: contiene i nickname dei giocatori).
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="exports/$(date +%Y%m%d-%H%M%S)"
docker compose up -d --wait mongo >/dev/null 2>&1 || { echo "✗ MongoDB non parte: docker compose logs mongo" >&2; exit 1; }  # serve solo Mongo
mkdir -p "$OUT"
docker compose run --rm -T --no-deps --user "$(id -u):$(id -g)" -v "$PWD/$OUT:/export" \
  backend node src/tools/exportData.js --out /export "$@"
echo "✓ export in $OUT: $(ls "$OUT" | tr '\n' ' ')"
