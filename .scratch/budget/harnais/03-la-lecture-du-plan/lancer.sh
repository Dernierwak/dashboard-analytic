#!/bin/sh
# Lance le harnais du ticket 03 du chantier Budget, d'où qu'on l'appelle :
#   sh .scratch/budget/harnais/03-la-lecture-du-plan/lancer.sh
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$(cd "$ICI/../../../.." && pwd)"
cd "$RACINE" || exit 1
WEB="$RACINE/saas/web" exec node --no-warnings --import "$ICI/resoudre.mjs" --test "$ICI"/*.test.ts
