# midi-tempo-fixer

Scans a folder of MIDI files (recursively), detects which ones are missing a tempo event, extracts the BPM from the filename or parent folder name, and injects it. Comes with a web UI for reviewing files before applying changes, and a standalone CLI script for batch processing.

## BPM detection

The tool looks for a `<number>bpm` pattern (case-insensitive) in:

1. The filename — `kick_120bpm.mid`
2. Any parent directory up the tree — `120bpm/drums/hats/hihat.mid`

---

## Quick start (web app)

```bash
git clone https://github.com/costasford/midi-tempo-fixer.git
cd midi-tempo-fixer
./start.sh
```

That's it. The script installs dependencies, starts the backend and frontend, and opens `http://localhost:5173` in your browser.

**To stop:** `Ctrl+C` in the terminal.

---

## Manual start

If you prefer to run things separately:

**Backend**

```bash
pip install -r requirements.txt
cd backend
uvicorn main:app --reload --port 8000
```

**Frontend** (separate terminal)

```bash
cd frontend
npm install
npm run dev
```

Then open `http://localhost:5173`.

---

## CLI usage

For batch processing without the UI:

```bash
python fix_midi_bpm.py /path/to/your/midi/folder
```

Walks the folder recursively, fixes every file that has a detectable BPM in its name or parent path, and prints a summary.

```
✓ drums/kick_120bpm.mid -> 120 BPM
✓ 140bpm/bass/bassline.mid -> 140 BPM
✗ misc/unknown.mid -> No BPM found in filename or folder
...
Done. 12 fixed, 1 failed.
```

---

## Project structure

```
midi-tempo-fixer/
├── start.sh              # one-command launcher
├── fix_midi_bpm.py       # standalone CLI script
├── requirements.txt      # Python deps (fastapi, uvicorn, mido)
├── backend/
│   ├── main.py           # FastAPI — POST /api/scan, POST /api/fix
│   └── midi_engine.py    # core logic (scan, detect, fix)
└── frontend/
    ├── package.json
    ├── vite.config.js    # proxies /api → :8000
    └── src/
        ├── App.jsx
        ├── main.jsx
        └── index.css
```

## Requirements

- Python 3.11+
- Node.js 18+
