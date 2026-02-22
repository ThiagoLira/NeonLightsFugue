import { Midi } from '@tonejs/midi';

export async function loadMidi(url) {
  const midi = await Midi.fromUrl(url);

  // Filter to tracks that have notes (skip empty conductor track)
  const noteTracks = midi.tracks.filter(track => track.notes.length > 0);

  // Build voice objects with structured note arrays
  const voices = noteTracks.map((track, index) => ({
    index,
    notes: track.notes.map(note => ({
      time: note.time,
      duration: note.duration,
      midi: note.midi,
      name: note.name,
      velocity: note.velocity,
      endTime: note.time + note.duration,
    })),
  }));

  // Detect voice order by average pitch (soprano = highest, bass = lowest)
  // The Python script used combined.insert(0, p) which may have reversed the order
  voices.sort((a, b) => {
    const avgA = a.notes.reduce((sum, n) => sum + n.midi, 0) / a.notes.length;
    const avgB = b.notes.reduce((sum, n) => sum + n.midi, 0) / b.notes.length;
    return avgB - avgA; // descending: highest pitch first (soprano)
  });

  // Reassign index after sorting
  voices.forEach((v, i) => { v.index = i; });

  // Compute global stats for scene layout
  const allNotes = voices.flatMap(v => v.notes);
  const minMidi = Math.min(...allNotes.map(n => n.midi));
  const maxMidi = Math.max(...allNotes.map(n => n.midi));
  const pitchCenter = (minMidi + maxMidi) / 2;
  const totalDuration = midi.duration;

  return { voices, minMidi, maxMidi, pitchCenter, totalDuration };
}
