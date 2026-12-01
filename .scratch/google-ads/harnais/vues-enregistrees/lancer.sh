#!/bin/sh
# Lance le harnais des vues enregistrées de la page Google, d'où qu'on l'appelle :
#   sh .scratch/google-ads/harnais/vues-enregistrees/lancer.sh
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$(cd "$ICI/../../../.." && pwd)"
cd "$RACINE" || exit 1
WEB="$RACINE/saas/web" exec node --no-warnings --import "$ICI/resoudre.mjs" --test "$ICI"/*.test.ts
