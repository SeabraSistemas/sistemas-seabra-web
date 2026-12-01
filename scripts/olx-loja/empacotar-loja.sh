#!/bin/sh
# Monta o .zip que eu envio para a Chrome Web Store (painel de desenvolvedor → Pacote → Enviar novo pacote).
# Diferenças para o zip de instalação manual (scripts/olx-extensao-empacotar.sh):
#   - os arquivos ficam na raiz do zip (a loja exige o manifest.json na raiz);
#   - sai o "http://localhost" das permissões e da ponte com o painel (só serve para eu testar contra o npm run dev);
#   - não vai o LEIAME.md.
# A versão sai do manifest.json e precisa ser maior que a última enviada à loja.
set -eu
raiz="$(cd "$(dirname "$0")/../.." && pwd)"
origem="$raiz/scripts/olx-extensao"
versao="$(node -p "require('$origem/manifest.json').version")"
destino="$raiz/reports/olx-loja/prospeccao-seabra-loja-$versao.zip"
mkdir -p "$raiz/reports/olx-loja"
rm -f "$destino"
tmp="$(mktemp -d)"
cp "$origem/"*.js "$origem/"*.html "$origem/"*.png "$tmp/"
rm -f "$tmp/local.js"
node -e "
const fs = require('fs');
const m = JSON.parse(fs.readFileSync('$origem/manifest.json', 'utf8'));
m.host_permissions = m.host_permissions.filter((h) => !h.startsWith('http://localhost'));
for (const c of m.content_scripts || []) c.matches = c.matches.filter((h) => !h.startsWith('http://localhost'));
fs.writeFileSync('$tmp/manifest.json', JSON.stringify(m, null, 2) + '\n');
"
(cd "$tmp" && zip -qr -X "$destino" .)
rm -rf "$tmp"
echo "$destino"
unzip -l "$destino"
