#!/usr/bin/env bash
set -e

# Development only. Docker runs the packaged services via docker-entrypoint.sh.
if [[ "${RENDER:-}" == true || "${NODE_ENV:-}" == production ]]; then
  echo "Use the Dockerfile for production. start.sh starts local development with H2." >&2
  exit 1
fi

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"

DEV_API_ORIGIN="$(node --env-file-if-exists="$FRONTEND_DIR/.env.development.local" -p 'process.env.CLASSFIX_DEV_API_ORIGIN ?? ""')"
if [[ -n "$DEV_API_ORIGIN" ]]; then
    export CLASSFIX_DEV_API_ORIGIN="$DEV_API_ORIGIN"
    DEV_API_PORT="$(node -e '
      const url = new URL(process.argv[1]);
      if (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
        process.stdout.write(url.port || "80");
      }
    ' "$DEV_API_ORIGIN")"
fi
BACKEND_PORT="${CLASSFIX_SERVER_PORT:-${DEV_API_PORT:-8080}}"
REUSE_BACKEND=false
if command -v lsof >/dev/null; then
    if backend_listener="$(lsof -nP -tiTCP:"$BACKEND_PORT" -sTCP:LISTEN 2>/dev/null)"; then
        if [[ "$backend_listener" =~ ^[0-9]+$ ]] &&
            lsof -nP -a -p "$backend_listener" -d cwd -Fn | grep -Fxq "n$BACKEND_DIR" &&
            curl -fsS --max-time 3 "http://localhost:$BACKEND_PORT/api/health" |
                node -e 'try { const health = JSON.parse(require("node:fs").readFileSync(0, "utf8")); process.exit(health.service === "classfix-backend" && health.status === "UP" && health.database === "UP" ? 0 : 1); } catch { process.exit(1); }'; then
            REUSE_BACKEND=true
            echo "Reusing the running ClassFix backend on port $BACKEND_PORT (PID $backend_listener)."
        else
            echo "Port $BACKEND_PORT is occupied by a process that could not be verified as this ClassFix backend." >&2
            lsof -nP -iTCP:"$BACKEND_PORT" -sTCP:LISTEN >&2
            exit 1
        fi
    fi
fi

export CLASSFIX_API_ORIGIN="${DEV_API_ORIGIN:-${CLASSFIX_API_ORIGIN:-http://localhost:$BACKEND_PORT}}"

# Keep the printed QR URL and the backend's allowed browser origins in sync.
if [[ -z "${CLASSFIX_FRONTEND_URL:-}" ]]; then
    LAN_ADDRESS="$(cd "$FRONTEND_DIR" && node --input-type=module -e '
      import { localWifiAddress } from "./scripts/local-wifi-address.mjs";
      process.stdout.write(localWifiAddress() ?? "");
    ')"
    CLASSFIX_FRONTEND_URL="http://${LAN_ADDRESS:-localhost}:3000"
fi
export CLASSFIX_FRONTEND_URL
QR_ORIGIN="$(node -e 'process.stdout.write(new URL(process.argv[1]).origin)' "$CLASSFIX_FRONTEND_URL")"
export CLASSFIX_CORS_ORIGINS="${CLASSFIX_CORS_ORIGINS:-http://localhost:3000,$QR_ORIGIN}"

print_wifi_access() {
  if [[ "$QR_ORIGIN" == "http://localhost:3000" ]]; then
    echo " Wi-Fi access: set CLASSFIX_FRONTEND_URL to this computer’s Wi-Fi URL."
  elif "$REUSE_BACKEND" && ! curl -fsS --max-time 3 -o /dev/null \
    -H "Origin: $QR_ORIGIN" "${CLASSFIX_API_ORIGIN%/}/api/auth/csrf"; then
    echo " Wi-Fi sign-in requires a backend restart to allow $QR_ORIGIN." >&2
  else
    echo " Wi-Fi access: $QR_ORIGIN"
    if "$REUSE_BACKEND"; then
      echo " Classroom QR links use the existing backend's configuration."
    else
      echo " Classroom QR links: $CLASSFIX_FRONTEND_URL"
    fi
  fi
}

if command -v lsof >/dev/null &&
    frontend_listener="$(lsof -nP -tiTCP:3000 -sTCP:LISTEN 2>/dev/null)"; then
    if "$REUSE_BACKEND" && [[ "$frontend_listener" =~ ^[0-9]+$ ]] &&
        lsof -nP -a -p "$frontend_listener" -d cwd -Fn | grep -Fxq "n$FRONTEND_DIR" &&
        curl -fsS --max-time 5 -o /dev/null http://localhost:3000/api/health; then
        echo "ClassFix is already running at http://localhost:3000."
        print_wifi_access
        exit 0
    fi
    echo "Port 3000 is occupied by a process that could not be verified as this ClassFix frontend." >&2
    lsof -nP -iTCP:3000 -sTCP:LISTEN >&2
    exit 1
fi

if [[ ! -x "${JAVA_HOME:-}/bin/javac" || -z "${JAVA_HOME:-}" ]]; then
  unset JAVA_HOME
  if [[ -x /usr/libexec/java_home ]]; then
    JAVA_HOME="$(/usr/libexec/java_home -v '21+')"
    export JAVA_HOME
  fi
fi
if [[ -n "${JAVA_HOME:-}" ]]; then
  export PATH="$JAVA_HOME/bin:$PATH"
fi
if ! javac -version 2>&1 | awk '/^javac / && $2+0 >= 21 { ok=1 } END { exit !ok }'; then
  echo "ClassFix requires a JDK version 21 or newer." >&2
  exit 1
fi

echo "=================================================="
echo " Starting ClassFix (Backend & Frontend)           "
echo " JAVA_HOME: ${JAVA_HOME:-using PATH}"
echo "=================================================="

BACKEND_PID=""
FRONTEND_PID=""

# Function to clean up background processes on Ctrl+C / exit
cleanup() {
  echo ""
  echo "Shutting down ClassFix services..."
  if [ -n "$BACKEND_PID" ]; then
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
  if [ -n "$FRONTEND_PID" ]; then
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
  echo "All services stopped."
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# 2. Start Backend
if ! "$REUSE_BACKEND"; then
  echo "Starting Spring Boot Backend on http://localhost:$BACKEND_PORT..."
  (
    cd "$BACKEND_DIR"
    SPRING_PROFILES_ACTIVE=local \
    CLASSFIX_SERVER_PORT="$BACKEND_PORT" \
    exec ./mvnw spring-boot:run
  ) &
  BACKEND_PID=$!

  # Wait for backend to be ready
  echo "Waiting for Backend to start on port $BACKEND_PORT..."
  BACKEND_READY=false
  for i in $(seq 1 45); do
    if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
      echo "The ClassFix backend exited before it was ready." >&2
      exit 1
    fi
    if curl -fsS --max-time 2 "http://localhost:$BACKEND_PORT/actuator/health/readiness" > /dev/null 2>&1; then
      BACKEND_READY=true
      echo "✓ Backend is live and ready on http://localhost:$BACKEND_PORT"
      break
    fi
    sleep 1
  done
  if ! "$BACKEND_READY"; then
    echo "The ClassFix backend did not become ready. See its startup output above." >&2
    exit 1
  fi
fi

# 3. Start Frontend
echo "Starting Next.js Frontend on http://localhost:3000..."
(
  cd "$FRONTEND_DIR"
  exec npm run dev -- --hostname 0.0.0.0
) &
FRONTEND_PID=$!

echo ""
echo "=================================================="
echo " ClassFix is fully running!                       "
echo " Frontend:  http://localhost:3000                 "
echo " Sign-In:   http://localhost:3000/access          "
echo " Backend:   http://localhost:$BACKEND_PORT"
print_wifi_access
echo " Press Ctrl+C to stop the services started here."
echo "=================================================="
echo ""

# Exit and clean up owned processes if the frontend stops.
wait "$FRONTEND_PID"
