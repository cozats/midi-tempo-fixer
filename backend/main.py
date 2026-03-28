"""
FastAPI backend for MIDI Tempo Fixer.
Wraps midi_engine.py with REST endpoints.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os

from midi_engine import scan_folder, fix_files

app = FastAPI(title="MIDI Tempo Fixer")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ScanRequest(BaseModel):
    folder: str


class FixRequest(BaseModel):
    folder: str
    filenames: list[str]


@app.post("/api/scan")
def scan(req: ScanRequest):
    folder = os.path.expanduser(req.folder)
    if not os.path.isdir(folder):
        raise HTTPException(status_code=400, detail=f"Not a valid directory: {req.folder}")

    files = scan_folder(folder)
    return {
        "folder": folder,
        "files": files,
        "summary": {
            "total": len(files),
            "has_tempo": sum(1 for f in files if f["status"] == "has_tempo"),
            "ready": sum(1 for f in files if f["status"] == "ready"),
            "no_bpm": sum(1 for f in files if f["status"] == "no_bpm"),
            "error": sum(1 for f in files if f["status"] == "error"),
        },
    }


@app.post("/api/fix")
def fix(req: FixRequest):
    folder = os.path.expanduser(req.folder)
    if not os.path.isdir(folder):
        raise HTTPException(status_code=400, detail=f"Not a valid directory: {req.folder}")

    results = fix_files(folder, req.filenames)
    return {
        "results": results,
        "summary": {
            "fixed": sum(1 for r in results if r["success"]),
            "failed": sum(1 for r in results if not r["success"]),
        },
    }
