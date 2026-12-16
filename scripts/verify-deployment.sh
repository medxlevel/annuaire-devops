#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1

image="${1:?Usage: verify-deployment.sh IMAGE [VERSION]}"
version="${2:-demo}"
export APP_CONTAINER="annuaire-proof-$$"
export APP_VOLUME="annuaire-proof-data-$$"
export APP_PORT="${PROOF_PORT:-5000}"
failed_image="annuaire-proof-failure:$$"
url="http://127.0.0.1:$APP_PORT"
email="persistance@example.test"

verify_contact() {
  curl --fail --silent --show-error "$url/?q=$email" |
    grep --fixed-strings "href=\"mailto:$email\""
}

cleanup() {
  docker rm --force "$APP_CONTAINER" "$APP_CONTAINER-previous" >/dev/null 2>&1 || true
  docker volume rm "$APP_VOLUME" >/dev/null 2>&1 || true
  docker image rm "$failed_image" >/dev/null 2>&1 || true
}
trap cleanup EXIT

bash scripts/deploy.sh "$image" "$version"
curl --fail --silent --show-error --data-urlencode "nom=Persistance" \
  --data-urlencode "prenom=Contact" --data-urlencode "telephone=0000000000" \
  --data-urlencode "email=$email" "$url/ajouter" >/dev/null
before="$(docker inspect --format '{{.Id}}' "$APP_CONTAINER")"
bash scripts/deploy.sh "$image" "${version}-recreated"
after="$(docker inspect --format '{{.Id}}' "$APP_CONTAINER")"
test "$before" != "$after"
verify_contact
printf 'Persistance vérifiée après remplacement du conteneur.\n'

candidate="$(docker create "$image")"
docker commit --change 'ENTRYPOINT ["/bin/false"]' "$candidate" "$failed_image"
docker rm "$candidate"
if HEALTH_ATTEMPTS=6 bash scripts/deploy.sh "$failed_image" version-en-panne; then
  printf 'Une version en panne a été acceptée.\n' >&2
  exit 1
fi
test "$(docker inspect --format '{{.Id}}' "$APP_CONTAINER")" = "$after"
curl --fail --silent "$url/healthz" | grep --fixed-strings "${version}-recreated"
verify_contact
printf 'Retour à la version saine vérifié. Le contact est toujours présent.\n'
