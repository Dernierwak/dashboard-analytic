#!/bin/sh
# Lance le harnais du ticket 11 de la construction Google Ads (mise en page), d'où qu'on l'appelle :
#   sh .scratch/google-ads/harnais/11-la-mise-en-page/lancer.sh
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$(cd "$ICI/../../../.." && pwd)"
cd "$RACINE" || exit 1
WEB="$RACINE/saas/web" exec node --no-warnings --import "$ICI/resoudre.mjs" --test "$ICI"/*.test.ts
