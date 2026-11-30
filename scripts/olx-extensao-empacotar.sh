#!/bin/sh
# Empacota a extensão do Chrome (scripts/olx-extensao) no .zip que o painel /olx oferece para baixar.
# A versão sai do manifest.json e precisa bater com VERSAO_ATUAL_EXTENSAO em src/lib/olx/extensao.ts.
set -eu
raiz="$(cd "$(dirname "$0")/.." && pwd)"
versao="$(node -p "require('$raiz/scripts/olx-extensao/manifest.json').version")"
no_codigo="$(sed -n "s/^export const VERSAO_ATUAL_EXTENSAO = '\(.*\)';/\1/p" "$raiz/src/lib/olx/extensao.ts")"
if [ "$versao" != "$no_codigo" ]; then
  echo "manifest.json está em $versao e extensao.ts em $no_codigo: alinhe os dois." >&2
  exit 1
fi
destino="$raiz/public/olx/prospeccao-olx-$versao.zip"
mkdir -p "$raiz/public/olx"
rm -f "$destino"
tmp="$(mktemp -d)"
mkdir "$tmp/prospeccao-olx"
cp "$raiz/scripts/olx-extensao/"*.js "$raiz/scripts/olx-extensao/"*.html "$raiz/scripts/olx-extensao/"*.json "$raiz/scripts/olx-extensao/"*.png "$raiz/scripts/olx-extensao/LEIAME.md" "$tmp/prospeccao-olx/"
rm -f "$tmp/prospeccao-olx/local.js"
(cd "$tmp" && zip -qr -X "$destino" prospeccao-olx)
rm -rf "$tmp"
echo "$destino"
unzip -l "$destino"
