#!/usr/bin/env bash
set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"

# 1. Detect or set JAVA_HOME
if [ -z "$JAVA_HOME" ] || [ ! -d "$JAVA_HOME" ]; then
  if [ -d "/Library/Java/JavaVirtualMachines/jdk-26.jdk/Contents/Home" ]; then
    export JAVA_HOME="/Library/Java/JavaVirtualMachines/jdk-26.jdk/Contents/Home"
  elif command -v /usr/libexec/java_home &> /dev/null; then
    export JAVA_HOME="$(/usr/libexec/java_home 2>/dev/null || true)"
  fi
fi

echo "=================================================="
echo " Starting ClassFix (Backend & Frontend)           "
echo " JAVA_HOME: $JAVA_HOME"
echo "=================================================="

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
  exit 0
}

trap cleanup INT TERM EXIT

# 2. Start Backend
echo "Starting Spring Boot Backend on http://localhost:8080..."
(
  cd "$BACKEND_DIR"
  SPRING_PROFILES_ACTIVE=local \
  CLASSFIX_DEV_SEED_PASSWORD=ClassFixDevOnly1 \
  CLASSFIX_BOOTSTRAP_ADMIN_EMAIL=admin@classfix.local \
  CLASSFIX_BOOTSTRAP_ADMIN_PASSWORD=ClassFixAdmin123! \
  CLASSFIX_BOOTSTRAP_ADMIN_NAME="System Administrator" \
  ./mvnw spring-boot:run
) &
BACKEND_PID=$!

# Wait for backend to be ready
echo "Waiting for Backend to start on port 8080..."
for i in $(seq 1 45); do
  if curl -s http://localhost:8080/api/auth/csrf > /dev/null 2>&1; then
    echo "✓ Backend is live and ready on http://localhost:8080"
    break
  fi
  sleep 1
done

# 3. Start Frontend
echo "Starting Next.js Frontend on http://localhost:3000..."
(
  cd "$FRONTEND_DIR"
  npm run dev
) &
FRONTEND_PID=$!

echo ""
echo "=================================================="
echo " ClassFix is fully running!                       "
echo " Frontend:  http://localhost:3000                 "
echo " Sign-In:   http://localhost:3000/access          "
echo " Backend:   http://localhost:8080                 "
echo " Press Ctrl+C at any time to stop both servers.   "
echo "=================================================="
echo ""

# Wait on background processes
wait "$FRONTEND_PID" "$BACKEND_PID"
