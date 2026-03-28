"""
Core MIDI tempo detection and fixing engine.
Used by both the CLI script and the FastAPI backend.
"""

import mido
import os
import re
from typing import Optional


def get_bpm_from_name(path: str) -> Optional[int]:
    """Extract BPM from filename first, then walk up parent directories."""
    # Check filename first
    match = re.search(r'(\d+)\s*bpm', os.path.basename(path), re.IGNORECASE)
    if match:
        return int(match.group(1))
    # Walk up parent directories
    current = os.path.dirname(path)
    for _ in range(10):  # safety limit
        dirname = os.path.basename(current)
        if not dirname:
            break
        match = re.search(r'(\d+)\s*bpm', dirname, re.IGNORECASE)
        if match:
            return int(match.group(1))
        parent = os.path.dirname(current)
        if parent == current:
            break
        current = parent
    return None


def has_tempo_event(path: str) -> tuple[bool, Optional[float]]:
    """Check if a MIDI file already has a tempo meta-event in track 0."""
    mid = mido.MidiFile(path)
    if mid.tracks:
        for msg in mid.tracks[0]:
            if msg.type == 'set_tempo':
                return True, round(mido.tempo2bpm(msg.tempo), 1)
    return False, None


def scan_folder(folder: str) -> list[dict]:
    """Recursively scan a folder for MIDI files and return status info for each."""
    results = []
    midi_files: list[str] = []

    for root, _dirs, files in os.walk(folder):
        for f in files:
            if f.lower().endswith(('.mid', '.midi')):
                midi_files.append(os.path.join(root, f))

    midi_files.sort()

    for path in midi_files:
        rel_path = os.path.relpath(path, folder)
        try:
            has_tempo, existing_bpm = has_tempo_event(path)
            detected_bpm = get_bpm_from_name(path)

            if has_tempo:
                status = "has_tempo"
            elif detected_bpm:
                status = "ready"
            else:
                status = "no_bpm"

            results.append({
                "filename": rel_path,
                "path": path,
                "has_tempo": has_tempo,
                "existing_bpm": existing_bpm,
                "detected_bpm": detected_bpm,
                "status": status,
                "error": None,
            })
        except Exception as e:
            results.append({
                "filename": rel_path,
                "path": path,
                "has_tempo": False,
                "existing_bpm": None,
                "detected_bpm": None,
                "status": "error",
                "error": str(e),
            })

    return results


def fix_file(path: str) -> int:
    """Insert a set_tempo meta-event at the start of track 0."""
    bpm = get_bpm_from_name(path)
    if bpm is None:
        raise ValueError(f"No BPM pattern found in filename or folder: {path}")

    mid = mido.MidiFile(path)
    tempo_msg = mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm), time=0)
    mid.tracks[0].insert(0, tempo_msg)
    mid.save(path)
    return bpm


def fix_files(folder: str, filenames: list[str]) -> list[dict]:
    """Fix a list of MIDI files by inserting tempo events.

    filenames are relative paths from the root folder (e.g. "subfolder/kick_120bpm.mid").
    """
    results = []
    for rel_path in filenames:
        path = os.path.join(folder, rel_path)
        try:
            bpm = fix_file(path)
            results.append({
                "filename": rel_path,
                "success": True,
                "bpm": bpm,
                "error": None,
            })
        except Exception as e:
            results.append({
                "filename": rel_path,
                "success": False,
                "bpm": None,
                "error": str(e),
            })
    return results
