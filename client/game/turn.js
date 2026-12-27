(function () {
  const TURN_SECONDS = 25;
  let turnTimerInterval = null;
  let timeLeft = TURN_SECONDS;

  function renderTimer() {\n    const cronometroEl = document.getElementById('cronometro');\n    const cronometroNum = document.getElementById('cronometroNum');\n    if (!cronometroEl || !cronometroNum) return;\n    const progress = Math.max(0, Math.min(100, (timeLeft / TURN_SECONDS) * 100));\n    cronometroEl.style.setProperty('--timer-progress', progress + '%');\n    cronometroNum.textContent = `${timeLeft}s`;\n  }\n\n  function startTurnTimer() {
    if (turnTimerInterval) clearInterval(turnTimerInterval);
    timeLeft = TURN_SECONDS;

    const cronometroEl = document.getElementById('cronometro');
    const cronometroNum = document.getElementById('cronometroNum');
    if (!cronometroEl || !cronometroNum) return;

    cronometroEl.classList.remove('oculto');
    renderTimer();
    turnTimerInterval = setInterval(() => {
      timeLeft--;
      renderTimer();
      if (timeLeft <= 0) {
        clearTurnTimer();
        window.autoPlayRandomCard?.();
      }
    }, 1000);
  }

  function clearTurnTimer() {
    if (turnTimerInterval) {
      clearInterval(turnTimerInterval);
      turnTimerInterval = null;
    }
    document.getElementById('cronometro')?.classList.add('oculto');
  }

  window.gameTurn = {
    startTurnTimer,
    clearTurnTimer
  };

  window.startTurnTimer = startTurnTimer;
  window.clearTurnTimer = clearTurnTimer;
})();