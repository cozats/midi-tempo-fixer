import mido
import os
import re
import sys

def get_bpm(path):
    """Try filename first, then walk up parent directories."""
    match = re.search(r'(\d+)\s*bpm', os.path.basename(path), re.IGNORECASE)
    if match:
        return int(match.group(1))
    current = os.path.dirname(path)
    for _ in range(10):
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
    raise ValueError(f"No BPM found in filename or folder: {path}")

def fix_midi(path):
    bpm = get_bpm(path)
    mid = mido.MidiFile(path)
    tempo_msg = mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm), time=0)
    mid.tracks[0].insert(0, tempo_msg)
    mid.save(path)
    return bpm

def batch_fix(folder):
    midi_files = []
    for root, _dirs, files in os.walk(folder):
        for f in files:
            if f.lower().endswith(('.mid', '.midi')):
                midi_files.append(os.path.join(root, f))

    if not midi_files:
        print("No .mid/.midi files found.")
        return

    midi_files.sort()
    ok, failed = 0, 0
    for path in midi_files:
        rel = os.path.relpath(path, folder)
        try:
            bpm = fix_midi(path)
            print(f"✓ {rel} -> {bpm} BPM")
            ok += 1
        except Exception as e:
            print(f"✗ {rel} -> {e}")
            failed += 1

    print(f"\nDone. {ok} fixed, {failed} failed.")

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python fix_midi_bpm.py /path/to/folder")
        sys.exit(1)
    batch_fix(sys.argv[1])
