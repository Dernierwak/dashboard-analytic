#!/usr/bin/env bash
# Joue la migration 028 sur un PostgreSQL local (PGlite, WASM) et vérifie
# contraintes, déclencheur et RLS. N'approche aucune base distante.
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$(cd "$ICI/../../../.." && pwd)"
PG="${TMPDIR:-/tmp}/pulse-pglite"
if [ ! -d "$PG/node_modules/@electric-sql/pglite" ]; then
  mkdir -p "$PG" && (cd "$PG" && npm init -y >/dev/null && npm install --silent @electric-sql/pglite@0.2)
fi
PGLITE="$PG/node_modules/@electric-sql/pglite/dist/index.js" \
  node "$ICI/rls.mjs" "$RACINE/saas/data/supabase/migrations/028_les_postes_du_plan_budget.sql"
