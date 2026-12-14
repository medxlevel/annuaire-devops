#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1

image="${1:?Usage: deploy.sh IMAGE [VERSION]}"
version="${2:-local}"
name="${APP_CONTAINER:-annuaire-devops}"
volume="${APP_VOLUME:-annuaire-contacts}"
port="${APP_PORT:-5000}"
backup="$name-previous"

wait_for_health() {
  for ((attempt = 1; attempt <= ${HEALTH_ATTEMPTS:-20}; attempt++)); do
    if curl --fail --silent --max-time 2 "http://127.0.0.1:$port/healthz" >/dev/null; then
      return 0
    fi
    sleep 1
  done
  return 1
}

docker image inspect "$image" >/dev/null
if docker container inspect "$backup" >/dev/null 2>&1; then
  printf 'Déploiement interrompu précédemment. Inspecter le conteneur %s avant de réessayer.\n' "$backup" >&2
  exit 1
fi

if docker container inspect "$name" >/dev/null 2>&1; then
  docker stop "$name"
  docker rename "$name" "$backup"
fi

if docker run --detach --name "$name" --restart unless-stopped \
     --publish "127.0.0.1:$port:5000" --volume "$volume:/app/data" \
     --env "APP_VERSION=$version" "$image" && wait_for_health; then
  if docker container inspect "$backup" >/dev/null 2>&1; then
    docker rm "$backup"
  fi
  printf 'Version %s prête sur le port %s.\n' "$version" "$port"
  exit 0
fi

printf 'La nouvelle version a échoué au contrôle sur le port %s.\n' "$port" >&2
if docker container inspect "$name" >/dev/null 2>&1; then
  docker logs --tail 30 "$name" >&2
  docker rm --force "$name"
fi
if docker container inspect "$backup" >/dev/null 2>&1; then
  docker rename "$backup" "$name"
  docker start "$name"
  wait_for_health
  printf 'Version précédente restaurée.\n'
fi
exit 1
