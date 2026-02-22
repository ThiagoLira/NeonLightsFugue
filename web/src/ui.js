const INTERVAL_NAMES = [
  'Unison', 'm2', 'M2', 'm3', 'M3', 'P4',
  'TT', 'P5', 'm6', 'M6', 'm7', 'M7',
];
const VOICE_CLASSES = ['soprano', 'alto', 'bass'];

export function setupUI({ onPlay, onPause, isPlaying, onVizChange }) {
  const playBtn = document.getElementById('play-btn');
  const loadingEl = document.getElementById('loading');
  const timeDisplay = document.getElementById('time-display');
  const vizSelect = document.getElementById('viz-select');

  playBtn.addEventListener('click', async () => {
    if (isPlaying()) {
      onPause();
      playBtn.innerHTML = '&#9654; Play';
    } else {
      await onPlay();
      playBtn.innerHTML = '&#10074;&#10074; Pause';
    }
  });

  if (vizSelect) {
    vizSelect.addEventListener('change', () => {
      onVizChange(vizSelect.value);
    });
  }

  // --- Dev panel setup ---
  const devPanel = document.getElementById('dev-panel');
  const devToggle = document.getElementById('dev-toggle');
  const devHarmony = document.getElementById('dev-harmony');
  const devMelody = document.getElementById('dev-melody');

  const harmonyLights = [];
  const melodyLights = []; // melodyLights[interval][voiceIndex]

  for (let i = 0; i < 12; i++) {
    const label = `${i} ${INTERVAL_NAMES[i]}`;

    // Harmony row: label + 1 green light
    const hRow = document.createElement('div');
    hRow.className = 'dev-row';
    const hLabel = document.createElement('span');
    hLabel.className = 'dev-row-label';
    hLabel.textContent = label;
    const hLight = document.createElement('div');
    hLight.className = 'dev-light harmony';
    hRow.append(hLabel, hLight);
    devHarmony.append(hRow);
    harmonyLights.push(hLight);

    // Melody row: label + 3 voice-colored lights
    const mRow = document.createElement('div');
    mRow.className = 'dev-row';
    const mLabel = document.createElement('span');
    mLabel.className = 'dev-row-label';
    mLabel.textContent = label;
    mRow.append(mLabel);

    const voiceLights = [];
    for (let vi = 0; vi < 3; vi++) {
      const mLight = document.createElement('div');
      mLight.className = `dev-light ${VOICE_CLASSES[vi]}`;
      mRow.append(mLight);
      voiceLights.push(mLight);
    }
    devMelody.append(mRow);
    melodyLights.push(voiceLights);
  }

  devToggle.addEventListener('click', () => {
    devPanel.classList.toggle('visible');
  });

  return {
    enablePlay() {
      playBtn.disabled = false;
    },
    hideLoading() {
      loadingEl.classList.remove('visible');
    },
    updateTime(seconds) {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
      timeDisplay.textContent = `${mins}:${secs}`;
    },
    updateDevPanel(harmonicSet, melodicSets) {
      if (!devPanel.classList.contains('visible')) return;
      for (let i = 0; i < 12; i++) {
        harmonyLights[i].classList.toggle('on', harmonicSet?.has(i) ?? false);
        for (let vi = 0; vi < 3; vi++) {
          melodyLights[i][vi].classList.toggle('on', melodicSets?.[vi]?.has(i) ?? false);
        }
      }
    },
  };
}
