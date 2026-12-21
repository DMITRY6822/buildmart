#!/usr/bin/env bash
# Package the same Compose settings for preloaded images or Docker Hub.
set -euo pipefail

output="$1"
mkdir -p "$output/BuildMart"
docker compose -f compose.yaml config > "$output/BuildMart/compose.yaml"
cp docker/README.txt "$output/BuildMart/"
for file in Start.cmd Stop.cmd; do
  sed 's/\r$//;s/$/\r/' "docker/$file" > "$output/BuildMart/$file"
done
if [[ -z "${BUILDMART_PREFIX:-}" ]]; then
  mapfile -t images < <(docker compose -f compose.yaml config --images)
  docker save --output "$output/BuildMart/images.tar" "${images[@]}"
  archive=BuildMart-Docker-linux-amd64.zip
else
  archive=BuildMart-DockerHub.zip
fi
cd "$output"
docker compose -f BuildMart/compose.yaml config --quiet
zip -q -1 -r "$archive" BuildMart
unzip -tq "$archive"
sha256sum "$archive" > "$archive.sha256"
