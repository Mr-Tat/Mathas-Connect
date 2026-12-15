#!/usr/bin/env bash
# All changes below target uniquely named disposable containers and /tmp only.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
TOOLS=${MATHAS_TEST_TOOLS:-/workspace/.mathas-tools}
LAB=$(mktemp -d /tmp/mathas-mixed-local.XXXXXX)
RUN_NAME=mathas-mixed-test-$$
LOCAL_PORT=${MATHAS_LOCAL_AUTH_PORT:-55431}
STATIC_PORT=${MATHAS_LOCAL_STATIC_PORT:-8876}
STATIC_PID=; RELAY_PID=
docker_local(){ env -u DOCKER_HOST -u DOCKER_CONTEXT -u DOCKER_TLS -u DOCKER_TLS_VERIFY -u DOCKER_CERT_PATH docker --host=unix:///var/run/docker.sock "$@"; }
cleanup(){
 test -z "$STATIC_PID" || kill "$STATIC_PID" 2>/dev/null || true
 test -z "$RELAY_PID" || kill "$RELAY_PID" 2>/dev/null || true
 for name in kong catalog projection-v2 api results rest auth db; do docker_local rm -fv "$RUN_NAME-$name" >/dev/null 2>&1 || true; done
 docker_local network rm "$RUN_NAME" >/dev/null 2>&1 || true
 # Includes generated LOCAL credentials. Never preserve these in a published snapshot.
 rm -rf "$LAB"
}
trap cleanup EXIT
node "$ROOT/tests/local/calculs-melanges-prepare.mjs" "$ROOT" "$LAB" "http://127.0.0.1:$LOCAL_PORT"
printf "export {createClient} from '@supabase/supabase-js';\n" > "$TOOLS/mixed-sdk-entry.mjs"
"$TOOLS/node_modules/.bin/esbuild" "$TOOLS/mixed-sdk-entry.mjs" --bundle --platform=browser --format=esm --target=es2022 --outfile="$LAB/results/sdk.mjs" >/dev/null
cp "$LAB/results/sdk.mjs" "$LAB/api/sdk.mjs"
cp "$LAB/results/sdk.mjs" "$LAB/projection-v2/sdk.mjs"
cp "$LAB/results/sdk.mjs" "$LAB/catalog/sdk.mjs"
cp "$ROOT/tests/local/calculs-melanges-kong.yml" "$LAB/kong.yml"
chmod 755 "$LAB"
chmod 644 "$LAB/kong.yml"
docker_local info >/dev/null
# Official registry images, no build and no network access required inside containers.
for image in postgres:17-alpine supabase/gotrue:v2.186.0 postgrest/postgrest:v14.3 supabase/edge-runtime:v1.70.0 kong:2.8.1; do docker_local image inspect "$image" >/dev/null 2>&1 || docker_local pull "$image" >/dev/null; done
docker_local network create --internal "$RUN_NAME" >/dev/null
docker_local run -d --name "$RUN_NAME-db" --network "$RUN_NAME" --network-alias mathas-mixed-db --env-file "$LAB/postgres.env" postgres:17-alpine >/dev/null
# Do not accept the socket-only temporary server used during image init.
MIXED_POSTGRES_READY=false
for attempt in $(seq 1 60); do
 if docker_local exec "$RUN_NAME-db" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then MIXED_POSTGRES_READY=true;break;fi
 sleep 1
done
if [ "$MIXED_POSTGRES_READY" != true ]; then
 printf 'ERROR: disposable PostgreSQL did not start its final TCP server within 60 seconds\n' >&2
 # Startup only: Auth and fictitious pupil fixtures have not been started yet.
 docker_local logs --tail 40 "$RUN_NAME-db" >&2 || true
 exit 1
fi
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
CREATE SCHEMA auth;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
GRANT anon,authenticated,service_role TO postgres;
SQL
# The fixture's first two lines are a comment and the three role declarations above.
tail -n +3 "$ROOT/tests/postgres/calculs-melanges-fixture.sql" | docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 >/dev/null
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/supabase/release-candidates/calculs_melanges_locked_v1.sql" >/dev/null
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/tests/postgres/calculs-melanges-auth-fixture.sql" >/dev/null
# Production connect_mixed_record_v1 needs this trusted teacher-player helper.
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/tests/postgres/calculs-melanges-teacher-player.sql" >/dev/null
# The real online-start authorization table is created by the production candidate migration.
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/supabase/migrations/20261127131500_school_start_tickets.sql" >/dev/null
# Durable trophy RPCs and profile summaries in this disposable lab only.
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/supabase/release-candidates/20261031_permanent_trophies_hub_v1.sql" >/dev/null
# Test the new operations authorization table and HARD RPC, not only the old fixture.
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/supabase/migrations/20261205131500_mixed_operation_locks_hard_selection.sql" >/dev/null
# Load the exact subsequent full-mastery fix (#410), disposable database only.
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/supabase/migrations/20261205140500_mixed_gold_full_operations_proof.sql" >/dev/null
# Candidate capture is additive and is installed only in the disposable local DB.
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/supabase/pedagogical-results/mixed-capture-v1.sql" >/dev/null
docker_local run -d --name "$RUN_NAME-auth" --network "$RUN_NAME" --network-alias mathas-mixed-auth --env-file "$LAB/auth.env" supabase/gotrue:v2.186.0 >/dev/null
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/tests/postgres/calculs-melanges-projection-fixture.sql" >/dev/null
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 < "$ROOT/supabase/migrations/20261206190000_mixed_daily_projection.sql" >/dev/null
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 -c "CREATE TRIGGER connect_projection_capture_scores_v1 AFTER INSERT OR UPDATE OF state_data ON public.connect_states FOR EACH ROW EXECUTE FUNCTION public.connect_projection_capture_scores_v1();" >/dev/null
docker_local exec -i "$RUN_NAME-db" psql -U postgres -v ON_ERROR_STOP=1 -c "ALTER TABLE public.connect_hub_preset_entries ADD CONSTRAINT lab_catalog_app_fk FOREIGN KEY(app_key) REFERENCES public.connect_apps(app_key) NOT VALID;" >/dev/null
# PostgREST must see the final RPCs and FK relationships in its initial schema cache.
docker_local run -d --name "$RUN_NAME-rest" --network "$RUN_NAME" --network-alias mathas-mixed-rest --env-file "$LAB/rest.env" postgrest/postgrest:v14.3 >/dev/null
for name in results api projection-v2 catalog; do docker_local run -d --name "$RUN_NAME-$name" --network "$RUN_NAME" --network-alias "mathas-mixed-$name" --env-file "$LAB/$name/edge.env" -e NO_PROXY=mathas-mixed-kong,localhost,127.0.0.1 -e no_proxy=mathas-mixed-kong,localhost,127.0.0.1 --mount "type=bind,src=$LAB/$name,dst=/lab,readonly" supabase/edge-runtime:v1.70.0 start --main-service /lab >/dev/null; done
docker_local run -d --name "$RUN_NAME-kong" --network "$RUN_NAME" --network-alias mathas-mixed-kong -e KONG_DATABASE=off -e KONG_DECLARATIVE_CONFIG=/lab/kong.yml -e KONG_PROXY_LISTEN=0.0.0.0:8000 -e KONG_ADMIN_LISTEN=off --mount "type=bind,src=$LAB/kong.yml,dst=/lab/kong.yml,readonly" kong:2.8.1 >/dev/null
LOCAL_IP=$(docker_local inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$RUN_NAME-kong")
node "$ROOT/tests/local/calculs-melanges-proxy.mjs" "$LOCAL_IP" "$LOCAL_PORT" > "$LAB/relay.log" 2>&1 & RELAY_PID=$!
(cd "$ROOT" && python -m http.server "$STATIC_PORT" --bind 127.0.0.1) > "$LAB/static.log" 2>&1 & STATIC_PID=$!
for attempt in $(seq 1 45); do if curl --noproxy 127.0.0.1 --fail --silent "http://127.0.0.1:$LOCAL_PORT/auth/v1/health" >/dev/null; then break; fi; sleep 1; done
set -a
. "$LAB/local.env"
set +a
export SDK_BROWSER_PATH="$LAB/results/sdk.mjs"
export SUPABASE_SDK_MODULE="$TOOLS/node_modules/@supabase/supabase-js/dist/index.mjs"
export PLAYWRIGHT_MODULE="$TOOLS/node_modules/playwright/index.mjs"
export MATHAS_TEST_SITE="http://127.0.0.1:$STATIC_PORT"
export CHROMIUM_PATH=${CHROMIUM_PATH:-/usr/bin/chromium}
if ! node "$ROOT/tests/calculs-melanges-auth-local.e2e.mjs"; then
  # Disposable local container only. Filter out headers/tokens by printing
  # exclusively our error-code diagnostic, not the full Edge request logs.
  docker_local logs "$RUN_NAME-results" 2>&1 | grep 'LOCAL_READ_QUERY_FAILURE' | tail -n 12 >&2 || true
  docker_local logs "$RUN_NAME-projection-v2" 2>&1 | grep -E 'LOCAL_PROJECTION_FAILURE|error:|failed to|Error:.*module|Module not found' | tail -n 20 >&2 || true
  docker_local logs "$RUN_NAME-catalog" 2>&1 | grep 'LOCAL_CATALOG_FAILURE' | tail -n 12 >&2 || true
  exit 1
fi
