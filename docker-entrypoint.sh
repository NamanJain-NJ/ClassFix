#!/bin/bash
set -euo pipefail
: "${CLASSFIX_DB_URL:?Set the MySQL JDBC URL}"
: "${CLASSFIX_DB_USER:?Set the MySQL user}"
: "${CLASSFIX_DB_PASSWORD:?Set the MySQL password}"
: "${CLASSFIX_FRONTEND_URL:?Set the public HTTPS origin}"
if [[ ! "$CLASSFIX_FRONTEND_URL" =~ ^https://[a-zA-Z0-9.-]+$ || "$CLASSFIX_DB_URL" != jdbc:mysql://* ]]; then
  echo "Expected an HTTPS origin without trailing slash and a jdbc:mysql:// database URL." >&2
  exit 1
fi

children=()
shutdown() {
  trap - EXIT TERM INT
  kill -TERM "${children[@]}" 2>/dev/null || :
  wait
}
trap shutdown EXIT
trap 'exit 143' TERM
trap 'exit 130' INT

java -Xms32m -Xmx112m -Xss512k -XX:+UseSerialGC -XX:ActiveProcessorCount=1 \
  -XX:TieredStopAtLevel=1 -XX:ReservedCodeCacheSize=40m -XX:+ExitOnOutOfMemoryError \
  -jar app.jar --spring.profiles.active=render &
children+=("$!")

# Give the web process only the configuration it needs.
env -i PATH="$PATH" HOME="$HOME" NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
  CLASSFIX_RENDER=true CLASSFIX_API_ORIGIN=http://127.0.0.1:18080 \
  MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 HOSTNAME=0.0.0.0 PORT="${PORT:-10000}" \
  node --max-old-space-size=80 --max-semi-space-size=2 server.js &
children+=("$!")

status=0
wait -n || status=$?
echo "A ClassFix service exited unexpectedly (status $status). Stopping container." >&2
if (( status == 0 )); then exit 1; fi
exit "$status"
