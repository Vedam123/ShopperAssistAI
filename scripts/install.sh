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
echo "  TelecomHub - Installation (Linux/Ubuntu)"
echo "  Project : $PROJECT_DIR"
echo "  Backend : $BACKEND_DIR"
echo "======================================="
echo

# -------------------------------
# Verify folders
# -------------------------------
if [ ! -d "$BACKEND_DIR" ]; then
    echo "[ERROR] backend folder not found: $BACKEND_DIR"
    exit 1
fi

if [ ! -d "$FRONTEND_DIR" ]; then
    echo "[ERROR] frontend folder not found: $FRONTEND_DIR"
    exit 1
fi

# -------------------------------
# Check Python
# -------------------------------
if ! command -v python3 &> /dev/null; then
    echo "[ERROR] Python not found. Install Python 3.10+"
    exit 1
fi

python3 --version

# -------------------------------
# Check npm / Node.js
# -------------------------------
if ! command -v npm &> /dev/null; then
    echo "[WARNING] npm not found. Node.js is required (v18+)."
    read -p "Do you want to install Node.js 18+ automatically? (y/N): " INSTALL_NODE
    if [[ "$INSTALL_NODE" =~ ^[Yy]$ ]]; then
        # Install Node.js 18 on Ubuntu
        sudo apt update
        sudo apt install -y curl
        curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
        sudo apt install -y nodejs
        echo "Node.js and npm installed successfully"
    else
        echo "[ERROR] npm is required. Exiting."
        exit 1
    fi
fi

npm --version

echo
echo "[OK] Dependency check passed"
echo

# -------------------------------
# Step 1 - Create virtual environment
# -------------------------------
echo "[1/4] Creating backend virtual environment..."
cd "$BACKEND_DIR"

if [ ! -d ".venv" ]; then
    python3 -m venv .venv
    echo "     .venv created"
else
    echo "     .venv already exists"
fi

# -------------------------------
# Step 2 - Install Python dependencies
# -------------------------------
echo
echo "[2/4] Installing Python dependencies..."
source .venv/bin/activate

pip install --upgrade pip
pip install -r "$BACKEND_DIR/requirements.txt"

echo "     Python packages installed"

# -------------------------------
# Step 3 - Initialize database
# -------------------------------
echo
echo "[3/4] Initializing database..."
python app.py --init-db
echo "     Database ready"

deactivate

# -------------------------------
# Step 4 - Frontend install
# -------------------------------
echo
echo "[4/4] Installing frontend dependencies..."
cd "$FRONTEND_DIR"

npm install
echo "     Frontend dependencies installed"

# -------------------------------
# SUCCESS
# -------------------------------
echo
echo "======================================="
echo "  [OK] INSTALLATION COMPLETE"
echo "  Run: ./start.sh"
echo "======================================="
echo
read -p "Press enter to exit"