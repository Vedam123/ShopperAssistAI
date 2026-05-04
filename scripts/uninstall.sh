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
echo "  TelecomHub - Uninstall"
echo "======================================="
echo

# -------------------------------
# Remove backend venv
# -------------------------------
if [ -d "$BACKEND_DIR/.venv" ]; then
    echo "Removing backend virtual environment..."
    rm -rf "$BACKEND_DIR/.venv"
    echo "     .venv removed"
else
    echo "     No backend virtual environment found"
fi

# -------------------------------
# Remove frontend node_modules
# -------------------------------
if [ -d "$FRONTEND_DIR/node_modules" ]; then
    echo "Removing frontend dependencies..."
    rm -rf "$FRONTEND_DIR/node_modules"
    echo "     node_modules removed"
else
    echo "     No frontend dependencies found"
fi

# -------------------------------
# Optionally remove database (if exists)
# -------------------------------
DB_FILE="$BACKEND_DIR/database.db" # adjust to your DB path
if [ -f "$DB_FILE" ]; then
    read -p "Remove database file $DB_FILE? (y/N): " CONFIRM
    if [[ "$CONFIRM" =~ ^[Yy]$ ]]; then
        rm -f "$DB_FILE"
        echo "     Database removed"
    else
        echo "     Database kept"
    fi
fi

echo
echo "======================================="
echo "  [OK] Uninstallation complete"
echo "======================================="
echo
read -p "Press enter to exit"