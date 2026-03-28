#!/bin/bash
# MIDI Tempo Fixer — one-shot launcher
# Installs deps, starts backend + frontend, opens browser

set -e
cd "$(dirname "$0")"

echo "⚡ Installing Python dependencies..."
pip install -q fastapi uvicorn mido 2>/dev/null || pip install -q --break-system-packages fastapi uvicorn mido

echo "⚡ Installing frontend dependencies..."
cd frontend
npm install --silent 2>/dev/null
cd ..

# Kill any previous instances on these ports
lsof -ti:8000 2>/dev/null | xargs kill -9 2>/dev/null || true
lsof -ti:5173 2>/dev/null | xargs kill -9 2>/dev/null || true

echo "⚡ Starting backend on :8000..."
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!
cd ..

echo "⚡ Starting frontend on :5173..."
cd frontend
npx vite --host 0.0.0.0 --port 5173 &
FRONTEND_PID=$!
cd ..

# Wait for Vite to be ready, then open browser
sleep 3
open http://localhost:5173

echo ""
echo "✓ Backend  → http://localhost:8000"
echo "✓ Frontend → http://localhost:5173"
echo ""
echo "Press Ctrl+C to stop both servers."

# Trap Ctrl+C to kill both processes
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
