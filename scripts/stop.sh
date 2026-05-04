#!/bin/bash
set -e

# -------------------------------
# Resolve project paths
# -------------------------------
SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPTS_DIR")"

BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

echo
echo "======================================="
echo "  TelecomHub - Stop running services"
echo "======================================="
echo

# -------------------------------
# Stop backend (port 5000)
# -------------------------------
BACKEND_PID=$(lsof -ti:5000)
if [ -n "$BACKEND_PID" ]; then
    echo "Stopping backend (PID $BACKEND_PID)..."
    kill -9 $BACKEND_PID
    echo "     Backend stopped"
else
    echo "     No backend process running on port 5000"
fi

# -------------------------------
# Stop frontend (port 3000)
# -------------------------------
FRONTEND_PID=$(lsof -ti:3000)
if [ -n "$FRONTEND_PID" ]; then
    echo "Stopping frontend (PID $FRONTEND_PID)..."
    kill -9 $FRONTEND_PID
    echo "     Frontend stopped"
else
    echo "     No frontend process running on port 3000"
fi

echo
echo "======================================="
echo "  [OK] All services stopped"
echo "======================================="
echo
read -p "Press enter to exit"