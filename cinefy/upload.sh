#!/bin/sh
set -eu
while :; do
  for file in /out/yayah-*.webm; do
    [ -f "$file" ] && [ ! -L "$file" ] || continue
    name=${file##*/}
    echo "$name" | grep -Eq '^yayah-[a-f0-9-]{36}\.webm$' || continue
    [ -f /reports/status.json ] && grep -Fq "$name" /reports/status.json || continue
    touch /drive/pending
    if rclone copyto "$file" "gdrive:CinefyLives/yayah/$name" --bwlimit 1M --retries 2 --timeout 60s --log-level ERROR; then
      printf '{"name":"%s"}' "$name" > /drive/last.tmp
      mv /drive/last.tmp /drive/last.json
      rm -f /drive/pending "$file"
      echo "Amostra enviada ao Drive."
    else
      echo "Envio pendente. Nova tentativa em 120 segundos."
      sleep 120
    fi
  done
  sleep 10
done
