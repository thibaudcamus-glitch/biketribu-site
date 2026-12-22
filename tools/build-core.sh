#!/bin/sh
# Régénère supabase/functions/create-order/core.js à partir de l'appli publiée
# (même calcul de prix et même texte de contrat que l'appli, exécutés côté serveur).
# Usage : sh tools/build-core.sh   (Node + npm i acorn acorn-walk dans tools/)
set -e
cd "$(dirname "$0")/.."
python3 -I - biketribu-site/app/index.html /tmp/bt-app.js <<'PY'
import re,sys
s=open(sys.argv[1],encoding='utf-8').read()
open(sys.argv[2],'w',encoding='utf-8').write(max(re.findall(r'<script>(.*?)</script>',s,re.S),key=len))
PY
node tools/extract-core.mjs /tmp/bt-app.js quote,contractText,cgvText,dateRule,availability,itemLeft,CGV_VERSION,accShortPrice,addDays,todayISO,ceil,clone,deliveryOk,legalLang,uid8,sha256,applyShort,modelRank,extraOf,lldOnline,lldPrice,lldMo,eqPrice /tmp/bt-core.js
{ echo '// FICHIER GÉNÉRÉ par tools/build-core.sh depuis biketribu-site/app/index.html : ne pas modifier à la main.'
  echo 'export function makeCore(data){'
  cat /tmp/bt-core.js
  echo
  echo 'Object.assign(S.d,data);'
  echo 'return {S,settings,quote,contractText,cgvText,dateRule,availability,itemLeft,CGV_VERSION,accShortPrice,addDays,todayISO,ceil,clone,deliveryOk,legalLang,uid8,sha256,applyShort,modelRank,extraOf,lldOnline,lldPrice,lldMo,eqPrice};'
  echo '}'
} > supabase/functions/create-order/core.js
echo "core.js régénéré"
