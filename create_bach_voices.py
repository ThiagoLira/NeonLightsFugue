#!/usr/bin/env python3
"""
Extract separated voices from Bach's Fugue No. 2 in C minor (BWV 847)
from a pre-downloaded MIDI file (bachcentral.com) that already has
voices on separate tracks, and export each voice as a separate MIDI file.
"""

import os
import copy
import zipfile
from music21 import converter, midi, stream, instrument, tempo

# --- Configuration ---
SOURCE_MIDI = "Fugue2_bachcentral.mid"
OUTPUT_DIR = "bach_bwv847_voices"
ZIP_NAME = "bach_bwv847_voices.zip"

os.makedirs(OUTPUT_DIR, exist_ok=True)

# --- Load the fugue ---
print(f"Loading BWV 847 from {SOURCE_MIDI}...")
score = converter.parse(SOURCE_MIDI)

# --- Inspect the score ---
parts = list(score.parts)
print(f"\nScore has {len(parts)} parts:")
for i, part in enumerate(parts):
    name = part.partName or part.id or f"Part {i+1}"
    notes = list(part.recurse().notes)
    print(f"  Part {i}: '{name}' — {len(notes)} notes")

# --- Name the voices ---
voice_names = ["Soprano", "Alto", "Bass"]
if len(parts) == 4:
    voice_names = ["Soprano", "Alto", "Tenor", "Bass"]
elif len(parts) == 2:
    voice_names = ["Upper", "Lower"]
elif len(parts) != 3:
    voice_names = [f"Voice_{i+1}" for i in range(len(parts))]

# --- Export individual voice MIDI files ---
for i, part in enumerate(parts):
    vname = voice_names[i] if i < len(voice_names) else f"Voice_{i+1}"

    s = stream.Score()
    s.insert(0, tempo.MetronomeMark(number=72))

    p = copy.deepcopy(part)
    p.insert(0, instrument.fromString('Piano'))
    s.insert(0, p)

    outpath = os.path.join(OUTPUT_DIR, f"BWV847_{vname.lower()}.mid")
    mf = midi.translate.music21ObjectToMidiFile(s)
    mf.open(outpath, 'wb')
    mf.write()
    mf.close()
    print(f"Wrote: {outpath}")

# --- Export combined MIDI (all voices, separate tracks) ---
print("\nCreating combined multi-track MIDI...")
combined = stream.Score()
combined.insert(0, tempo.MetronomeMark(number=72))

for i, part in enumerate(parts):
    p = copy.deepcopy(part)
    p.insert(0, instrument.fromString('Piano'))
    combined.insert(0, p)

combined_path = os.path.join(OUTPUT_DIR, "BWV847_all_voices.mid")
mf = midi.translate.music21ObjectToMidiFile(combined)
mf.open(combined_path, 'wb')
mf.write()
mf.close()
print(f"Wrote: {combined_path}")

# --- Write README ---
readme_text = f"""BWV 847 — Fugue No. 2 in C minor
J.S. Bach, Well-Tempered Clavier, Book I

This folder contains the fugue with each voice separated into its own MIDI file.

Files:
  BWV847_all_voices.mid  — All {len(parts)} voices on separate MIDI tracks
"""
for i, vname in enumerate(voice_names[:len(parts)]):
    readme_text += f"  BWV847_{vname.lower()}.mid  — {vname} voice (Part {i+1}) isolated\n"

readme_text += """
Each file uses General MIDI Piano (program 0) at ~72 BPM.
Open the individual files to study each voice's line in isolation.
Open the combined file in a DAW to mute/solo voices independently.

Source: bachcentral.com MIDI (voice-separated tracks)
"""

readme_path = os.path.join(OUTPUT_DIR, "README.txt")
with open(readme_path, 'w') as f:
    f.write(readme_text)
print(f"Wrote: {readme_path}")

# --- Create ZIP ---
print(f"\nCreating {ZIP_NAME}...")
with zipfile.ZipFile(ZIP_NAME, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk(OUTPUT_DIR):
        for fname in sorted(files):
            fpath = os.path.join(root, fname)
            arcname = os.path.join(OUTPUT_DIR, fname)
            zf.write(fpath, arcname)

print(f"\nDone! ZIP file: {ZIP_NAME}")
print("Contents:")
with zipfile.ZipFile(ZIP_NAME, 'r') as zf:
    for info in zf.infolist():
        print(f"  {info.filename} ({info.file_size} bytes)")
