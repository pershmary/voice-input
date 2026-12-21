(() => {
  const chat = document.querySelector('.mobile-chat');
  const timer = chat.querySelector('.mobile-duration');
  const grip = chat.querySelector('.mobile-drag');
  const wave = chat.querySelector('.mobile-preview .mobile-wave');
  const sentWave = chat.querySelector('.mobile-player .mobile-wave');
  const sentEmoji = chat.querySelector('.mobile-sent-emoji');
  const heights = [
    2,2,2,2,2,2,2,4,20,20,14,10,4,2,2,2,2,2,2,2,2,
    2,10,10,2,2,2,2,2,2,2,2,2,2,2,14,10,20,14,2,2,2
  ];
  const sentHeights = [...heights, 2,2,2,2,2,2,2,2,2,14,14,20,20,10,4,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2];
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
    chat.querySelector('.mobile-draft-time').textContent = timer.textContent;
    chat.dataset.state = 'draft';
  };
  chat.querySelector('.mobile-cancel').onclick = cancel;
  chat.querySelector('.mobile-discard').onclick = cancel;
  chat.querySelector('.mobile-restart').onclick = cancel;
  for (const button of chat.querySelectorAll('.mobile-send')) {
    button.onclick = event => {
      if (button === grip && (chat.dataset.state !== 'record' || (event.detail && dragged))) return;
      if (chat.dataset.state !== 'draft') {
        clearInterval(interval);
        updateTime();
      }
      const emoji = button.querySelector('img');
      sentEmoji.hidden = !emoji;
      sentEmoji.replaceChildren();
      if (emoji) sentEmoji.append(emoji.cloneNode());
      chat.querySelector('.mobile-sent-time').textContent = timer.textContent;
      chat.dataset.state = 'sent';
    };
  }

  let startX;
  let startY;
  let dragged;
  let scale;
  let maxShift;
  grip.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    startX = event.clientX;
    startY = event.clientY;
    dragged = false;
    const bounds = grip.getBoundingClientRect();
    scale = bounds.width / grip.offsetWidth;
    maxShift = (bounds.left - chat.getBoundingClientRect().left) / scale - 6;
    grip.setPointerCapture(event.pointerId);
  };
  grip.onpointermove = event => {
    if (!grip.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - startX;
    if (Math.hypot(dx, event.clientY - startY) > 8) dragged = true;
    grip.style.translate = Math.max(-maxShift, Math.min(0, dx / scale)) + 'px';
  };
  grip.onlostpointercapture = () => {
    grip.style.removeProperty('translate');
  };
  grip.onpointerup = event => {
    if (!grip.hasPointerCapture(event.pointerId) || chat.dataset.state !== 'record') return;
    if (startX - event.clientX >= grip.getBoundingClientRect().width / 2) cancel();
  };
})();
