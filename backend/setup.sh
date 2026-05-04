#!/bin/bash

# Exit immediately if a command fails
set -e

# Name of the virtual environment (you can change this)
VENV_DIR=".venv"

echo "Creating virtual environment in $VENV_DIR..."
python3 -m venv $VENV_DIR

echo "Activating virtual environment..."
source $VENV_DIR/bin/activate

echo "Upgrading pip..."
pip install --upgrade pip

# Check if requirements.txt exists
if [ -f "requirements.txt" ]; then
    echo "Installing dependencies from requirements.txt..."
    pip install -r requirements.txt
else
    echo "requirements.txt not found. Skipping dependency installation."
fi

echo "Setup complete. Virtual environment is active."
echo "To activate later, run: source $VENV_DIR/bin/activate"