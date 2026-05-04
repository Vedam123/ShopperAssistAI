#!/bin/bash
set -e

# -------------------------------
# Resolve project root
# -------------------------------
SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPTS_DIR")"

BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

echo
echo "======================================="
echo "  TelecomHub - Starting"
echo "======================================="
echo "  Backend  : $BACKEND_DIR"
echo "  Frontend : $FRONTEND_DIR"
echo "======================================="
echo

# -------------------------------
# Validate backend
# -------------------------------
if [ ! -f "$BACKEND_DIR/app.py" ]; then
    echo "[ERROR] Backend NOT found or missing app.py"
    echo "Path: $BACKEND_DIR"
    read -p "Press enter to exit"
    exit 1
fi

# -------------------------------
# Validate frontend
# -------------------------------
if [ ! -f "$FRONTEND_DIR/package.json" ]; then
    echo "[ERROR] Frontend NOT found or missing package.json"
    echo "Path: $FRONTEND_DIR"
    read -p "Press enter to exit"
    exit 1
fi

# -------------------------------
# Start backend
# -------------------------------
echo "Starting backend..."
(
    cd "$BACKEND_DIR"
    source .venv/bin/activate
    python3 app.py
) &
BACKEND_PID=$!

# Give backend some time to start
sleep 6

# -------------------------------
# Check backend health
# -------------------------------
if ! curl -s http://localhost:5000/health > /dev/null; then
    echo
    echo "[ERROR] Backend not running on port 5000"
    echo "Frontend will NOT start"
    read -p "Press enter to exit"
    kill $BACKEND_PID 2>/dev/null || true
    exit 1
fi

# -------------------------------
# Start frontend
# -------------------------------
echo "Starting frontend..."
(
    cd "$FRONTEND_DIR"
    npm start
) &
FRONTEND_PID=$!

echo
echo "======================================="
echo "  Backend  : http://localhost:5000"
echo "  Frontend : http://localhost:3000"
echo "======================================="
echo

read -p "Press enter to exit"

# Optional: keep the script running so background processes stay alive
wait $BACKEND_PID
wait $FRONTEND_PID