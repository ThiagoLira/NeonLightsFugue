# Bach Fugue — Separated Voices MIDI: Guide for Claude Code

## Goal

Create a ZIP file containing MIDI files of a Bach fugue with **each contrapuntal voice isolated into its own separate MIDI file**, plus a combined version with all voices on distinct tracks/channels. Use **BWV 847 (Fugue No. 2 in C minor, WTC Book I)** — it's a clean 3-voice fugue and a classic.

## Deliverables

```
bach_bwv847_voices/
├── BWV847_all_voices.mid      ← All 3 voices, each on its own MIDI track & channel
├── BWV847_soprano.mid         ← Voice 1 (top) alone
├── BWV847_alto.mid            ← Voice 2 (middle) alone  
├── BWV847_bass.mid            ← Voice 3 (bottom) alone
└── README.txt                 ← Brief description of what's in each file
```

Then ZIP the whole folder.

---

## Approach: Use `music21`

The **music21** Python library (MIT's computational musicology toolkit) is the right tool. It ships with a large corpus of Bach works including the complete WTC in MusicXML format, with voices already separated into distinct `Part` objects. This means someone already did the hard work of separating the voices — we just need to export them.

### Step 1: Install

```bash
pip install music21
```

No other dependencies needed. You do **not** need MuseScore or Lilypond installed for MIDI export — `music21` writes MIDI natively.

### Step 2: Python Script

Create and run the following Python script. It does everything:

```python
#!/usr/bin/env python3
"""
Extract separated voices from Bach's Fugue No. 2 in C minor (BWV 847)
using music21's built-in corpus, and export each voice as a separate MIDI file.
"""

import os
import zipfile
from music21 import corpus, midi, stream, instrument, tempo, key

# --- Configuration ---
OUTPUT_DIR = "bach_bwv847_voices"
ZIP_NAME = "bach_bwv847_voices.zip"
BWV = "bach/wtc1-fugue02"  # music21 corpus path for BWV 847

# If the above corpus key doesn't work, try these alternatives:
# BWV = "bach/bwv847"
# Or search: corpus.search('847', 'bach')
# Or search: corpus.search('well-tempered', 'bach')
# You can list available Bach works with:
#   for item in corpus.search('bach', 'composer'): print(item)

os.makedirs(OUTPUT_DIR, exist_ok=True)

# --- Load the fugue ---
print("Loading BWV 847 from music21 corpus...")

# Try multiple ways to find it
score = None
search_attempts = [
    "bach/wtc1-fugue02",
    "bach/bwv847",  
]

for attempt in search_attempts:
    try:
        score = corpus.parse(attempt)
        print(f"  Found via: {attempt}")
        break
    except Exception as e:
        print(f"  '{attempt}' didn't work: {e}")

# If direct paths fail, search the corpus
if score is None:
    print("  Searching corpus for BWV 847...")
    results = corpus.search('bach')
    for r in results:
        md = r.metadata
        if md and '847' in str(r):
            try:
                score = r.parse()
                print(f"  Found via search: {r}")
                break
            except:
                continue

# Last resort: search more broadly
if score is None:
    results = corpus.search('well-tempered')
    for r in results:
        if 'fugue' in str(r).lower() and ('02' in str(r) or '2' in str(r)):
            try:
                score = r.parse()
                print(f"  Found via broad search: {r}")
                break
            except:
                continue

if score is None:
    raise RuntimeError(
        "Could not find BWV 847 in the music21 corpus. "
        "Try running: python3 -c \"from music21 import corpus; "
        "[print(x) for x in corpus.search('bach') if '847' in str(x) or 'fugue' in str(x).lower()]\""
    )

# --- Inspect the score ---
parts = list(score.parts)
print(f"\nScore has {len(parts)} parts:")
for i, part in enumerate(parts):
    name = part.partName or part.id or f"Part {i+1}"
    notes = list(part.recurse().notes)
    print(f"  Part {i}: '{name}' — {len(notes)} notes")

# --- Name the voices ---
voice_names = ["Soprano", "Alto", "Bass"]
# If there are more or fewer parts than expected, adapt
if len(parts) == 4:
    voice_names = ["Soprano", "Alto", "Tenor", "Bass"]
elif len(parts) == 2:
    voice_names = ["Upper", "Lower"]
elif len(parts) != 3:
    voice_names = [f"Voice_{i+1}" for i in range(len(parts))]

# --- Export individual voice MIDI files ---
for i, part in enumerate(parts):
    vname = voice_names[i] if i < len(voice_names) else f"Voice_{i+1}"
    
    # Create a single-part score for this voice
    s = stream.Score()
    s.insert(0, tempo.MetronomeMark(number=72))  # Typical performance tempo
    
    # Clone the part so we don't mutate the original
    p = part.deepcopy()
    
    # Set MIDI channel (0-indexed): soprano=0, alto=1, bass=2
    # Use different instruments/programs for clarity when listening
    programs = [0, 0, 0]  # All piano (program 0) — clean and neutral
    # Alternative: use different timbres for easier listening:
    #   programs = [73, 71, 42]  # Flute, Clarinet, Cello
    
    # Set the MIDI program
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
    p = part.deepcopy()
    # Assign each voice to a different MIDI channel so they can be 
    # independently muted/soloed in any DAW
    for note_obj in p.recurse().notes:
        # This ensures they end up on separate MIDI channels
        pass  # music21 handles this automatically with separate Parts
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

Source: music21 corpus (MusicXML → MIDI)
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
```

### Step 3: Run it

```bash
python3 create_bach_voices.py
```

This should produce the ZIP in the current directory.

---

## Troubleshooting

### "Can't find BWV 847 in corpus"

The music21 corpus key names vary by version. Run this to find available Bach fugues:

```python
from music21 import corpus
results = corpus.search('bach', 'composer')
for r in results:
    s = str(r)
    if 'fugue' in s.lower() or '847' in s or 'wtc' in s.lower():
        print(r)
```

### Alternative: Load from MusicXML file instead of corpus

If the built-in corpus doesn't have BWV 847 in a voice-separated form, you can download a MusicXML from **MuseScore.com** or **IMSLP** and load it directly:

```python
from music21 import converter
score = converter.parse('path/to/bwv847.musicxml')
# Then proceed with the same export logic above
```

### Voices end up on the same track

Some corpus versions store the fugue as a single part with multiple `Voice` objects inside. If `score.parts` returns only 1 part, extract the internal voices:

```python
part = score.parts[0]
voices = {}
for el in part.recurse():
    if hasattr(el, 'activeSite') and hasattr(el.activeSite, 'id'):
        vid = el.activeSite.id
        if vid not in voices:
            voices[vid] = stream.Part()
        voices[vid].append(el)

# Now `voices` is a dict of voice_id → Part, and you can export each
```

### Want a different fugue?

Just change the corpus path. Some good ones:

| Fugue | Voices | Corpus key (try these) |
|-------|--------|----------------------|
| BWV 846 Fugue 1, C major | 4 | `bach/wtc1-fugue01` |
| BWV 847 Fugue 2, C minor | 3 | `bach/wtc1-fugue02` |
| BWV 849 Fugue 4, C# minor | 5 | `bach/wtc1-fugue04` |
| BWV 858 Fugue 13, F# major | 3 | `bach/wtc1-fugue13` |
| BWV 1080 Art of Fugue No.1 | 4 | `bach/artOfFugue01` |

### Want different timbres per voice?

Change the instrument assignments so each voice has a distinct sound (makes it much easier to follow by ear):

```python
instruments_by_voice = [
    instrument.Flute(),       # Soprano — bright, high
    instrument.Clarinet(),    # Alto — warm, middle  
    instrument.Violoncello(), # Bass — rich, low
]

# Replace the Piano line in the script:
p.insert(0, instruments_by_voice[i])
```

---

## What you get

The combined MIDI opened in a DAW (Reaper, Ableton, FL Studio, etc.) will show 3 separate tracks you can solo/mute. The individual files let you listen to any single voice in isolation — extremely useful for studying how Bach constructs the counterpoint, following the subject entries, understanding the episodes, etc.
