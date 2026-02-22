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
  };
}
