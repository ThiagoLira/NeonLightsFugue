import * as Tone from 'tone';

const SALAMANDER_URLS = {
  A0: 'A0.mp3', C1: 'C1.mp3', 'D#1': 'Ds1.mp3', 'F#1': 'Fs1.mp3',
  A1: 'A1.mp3', C2: 'C2.mp3', 'D#2': 'Ds2.mp3', 'F#2': 'Fs2.mp3',
  A2: 'A2.mp3', C3: 'C3.mp3', 'D#3': 'Ds3.mp3', 'F#3': 'Fs3.mp3',
  A3: 'A3.mp3', C4: 'C4.mp3', 'D#4': 'Ds4.mp3', 'F#4': 'Fs4.mp3',
  A4: 'A4.mp3', C5: 'C5.mp3', 'D#5': 'Ds5.mp3', 'F#5': 'Fs5.mp3',
  A5: 'A5.mp3', C6: 'C6.mp3', 'D#6': 'Ds6.mp3', 'F#6': 'Fs6.mp3',
  A6: 'A6.mp3', C7: 'C7.mp3', 'D#7': 'Ds7.mp3', 'F#7': 'Fs7.mp3',
  A7: 'A7.mp3', C8: 'C8.mp3',
};

let sampler = null;

export function createSampler() {
  return new Promise((resolve) => {
    sampler = new Tone.Sampler({
      urls: SALAMANDER_URLS,
      baseUrl: 'https://tonejs.github.io/audio/salamander/',
      release: 1,
      onload: () => resolve(sampler),
    }).toDestination();
  });
}

export function scheduleNotes(voices) {
  const transport = Tone.getTransport();
  transport.cancel();

  for (const voice of voices) {
    for (const note of voice.notes) {
      transport.schedule((time) => {
        sampler.triggerAttackRelease(note.name, note.duration, time, note.velocity);
      }, note.time);
    }
  }
}

export async function startPlayback() {
  await Tone.start();
  Tone.getTransport().start();
}

export function pausePlayback() {
  Tone.getTransport().pause();
}

export function stopPlayback() {
  Tone.getTransport().stop();
  Tone.getTransport().seconds = 0;
}

export function getTransportSeconds() {
  return Tone.getTransport().seconds;
}

export function isPlaying() {
  return Tone.getTransport().state === 'started';
}
