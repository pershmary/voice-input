(() => {
  const chat = document.querySelector('.mobile-chat');
  const timer = chat.querySelector('.mobile-duration');
  const grip = chat.querySelector('.mobile-drag');
  const wave = chat.querySelector('.mobile-preview .mobile-wave');
  const sentWave = chat.querySelector('.mobile-player .mobile-wave');
  const heights = [
    2,2,2,2,2,2,2,4,20,20,14,10,4,2,2,2,2,2,2,2,2,
    2,10,10,2,2,2,2,2,2,2,2,2,2,2,14,10,20,14,2,2,2
  ];
  const sentHeights = [...heights, 2,2,2,2,2,2,2,2,2,14,14,20,20,10,4,2,2,2,2,2,2,2,2,2];
  for (const [index, height] of sentHeights.entries()) {
    const bar = document.createElement('i');
    bar.style.height = height + 'px';
    sentWave.append(bar);
    if (index < heights.length) wave.append(bar.cloneNode());
  }

  let started;
  let interval;
  function updateTime() {
    const seconds = Math.floor((performance.now() - started) / 1000);
    timer.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function cancel() {
    clearInterval(interval);
    chat.dataset.state = 'idle';
    timer.textContent = '';
  }

  chat.querySelector('.mobile-start').onclick = () => {
    started = performance.now();
    chat.dataset.state = 'record';
    updateTime();
    interval = setInterval(updateTime, 250);
  };
  chat.querySelector('.mobile-control.mobile-record').onclick = () => {
    chat.dataset.state = 'locked';
  };
  chat.querySelector('.mobile-control.mobile-locked').onclick = () => {
    clearInterval(interval);
    updateTime();
    chat.dataset.state = 'draft';
  };
  chat.querySelector('.mobile-cancel').onclick = cancel;
  chat.querySelector('.mobile-discard').onclick = cancel;
  chat.querySelector('.mobile-restart').onclick = cancel;
  for (const button of chat.querySelectorAll('.mobile-send')) {
    button.onclick = () => {
      if (chat.dataset.state === 'locked') {
        clearInterval(interval);
        updateTime();
      }
      chat.querySelector('.mobile-sent-time').textContent = timer.textContent;
      chat.dataset.state = 'sent';
    };
  }

  let startX;
  grip.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    startX = event.clientX;
    grip.setPointerCapture(event.pointerId);
  };
  grip.onpointerup = event => {
    if (!grip.hasPointerCapture(event.pointerId) || chat.dataset.state !== 'record') return;
    if (startX - event.clientX >= grip.getBoundingClientRect().width / 2) cancel();
  };
})();
