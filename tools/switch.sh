#!/bin/bash
# Kullanım: tools/switch.sh ev-kasasi   -> eski (Ev Kasası) sürüme dön
#           tools/switch.sh butcem      -> yeni Bütçem uygulamasına geç
set -e
cd "$(dirname "$0")/.."
case "$1" in
  ev-kasasi) cp apps/ev-kasasi/index.html index.html ;;
  butcem) python3 tools/build_butcem.py index.html ;;
  *) echo "ev-kasasi | butcem"; exit 1 ;;
esac
git add -A && git commit -m "Uygulama: $1" && git push origin main
