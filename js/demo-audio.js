const audioAssets = new URL('../assets/', document.currentScript.src).href;
const audioMenuTemplate = document.createElement('template');
audioMenuTemplate.innerHTML = `
  <div class="audio-widget-menu" hidden>
    <div class="audio-widget-menu__items" role="menu" aria-label="Команды аудио">
      <button type="button" class="audio-widget-menu__item" role="menuitem" data-audio-command="emoji" tabindex="-1">
        <img class="audio-widget-menu__icon" src="${audioAssets}voice-toolbar/audio-menu-emoji.svg" width="24" height="24" alt="">
        Эмодзи
      </button>
      <button type="button" class="audio-widget-menu__item" role="menuitem" data-audio-command="insert-widget" tabindex="-1">
        <span class="audio-widget-menu__icon" aria-hidden="true">&#xE6D3;</span>
        Добавить виджет
        <span class="audio-widget-menu__arrow" aria-hidden="true">&#xE9AB;</span>
      </button>
      <button type="button" class="audio-widget-menu__item" role="menuitem" data-audio-command="cut" tabindex="-1">
        <span class="audio-widget-menu__icon" aria-hidden="true">&#xE969;</span>
        Вырезать
      </button>
      <button type="button" class="audio-widget-menu__item" role="menuitem" data-audio-command="copy" tabindex="-1">
        <span class="audio-widget-menu__icon" aria-hidden="true">&#xE6FD;</span>
        Скопировать
      </button>
      <button type="button" class="audio-widget-menu__item" role="menuitem" data-audio-command="paste" tabindex="-1">
        <span class="audio-widget-menu__icon" aria-hidden="true">&#xE9A1;</span>
        Вставить
      </button>
      <button type="button" class="audio-widget-menu__item" role="menuitem" data-audio-command="duplicate" tabindex="-1">
        <span class="audio-widget-menu__icon" aria-hidden="true">&#xE669;</span>
        Дублировать
      </button>
      <button type="button" class="audio-widget-menu__item audio-widget-menu__item--delete" role="menuitem" data-audio-command="delete">
        <span class="audio-widget-menu__icon" aria-hidden="true">&#xEB72;</span>
        Удалить
      </button>
    </div>
    <button type="button" class="audio-widget-menu__close close-button close-button--external" aria-label="Закрыть меню"><img src="${audioAssets}voice-toolbar/audio-menu-close.svg" width="12" height="12" alt=""></button>
    <div class="reaction-picker reaction-picker--popup" role="group" aria-label="Выбор реакции" hidden></div>
  </div>`;

const editorAudioTemplate = document.createElement('template');
editorAudioTemplate.innerHTML = `
  <div class="editor-audio" role="group" tabindex="0" aria-label="Аудио, 12 секунд" aria-keyshortcuts="Backspace Delete" hidden>
    <div class="tb tb--style-info audio-widget-toolbar" role="group" aria-label="Действия с аудио">
      <button type="button" data-audio-command="emoji" aria-label="Выбрать реакцию">
        <img src="${audioAssets}voice-toolbar/audio-toolbar-emoji.svg" alt="">
      </button>
      <button type="button" data-audio-command="delete" aria-label="Удалить аудио">&#xEB72;</button>
      <button type="button" data-audio-command="more" aria-label="Ещё" aria-haspopup="menu">&#xEAB4;</button>
    </div>
    <div class="editor-audio__reaction-anchor reaction-picker-anchor">
      <button type="button" class="editor-audio__reaction-button reaction-picker__emoji" aria-label="Изменить эмодзи" aria-expanded="false" hidden>
        <span class="reaction-picker__glyph" aria-hidden="true"></span>
      </button>
    </div>
    <span class="editor-audio__controls">
      <span class="editor-audio__play" aria-hidden="true">&#xEC80;</span>
      <span class="voice-window__waveform" aria-hidden="true"></span>
      <time datetime="PT12S" aria-hidden="true">0:12</time>
      <span class="editor-audio__speed" aria-hidden="true">1x</span>
      <span class="editor-audio__volume" aria-hidden="true"></span>
    </span>
    <div class="editor-audio__transcript" aria-live="polite"></div>
    <div class="editor-audio__processing" role="status">
      <span>Идет обработка, это может занять некоторое время</span>
      <span class="voice-processing-spinner" aria-hidden="true">${"<span></span>".repeat(12)}</span>
    </div>
    <button type="button" class="editor-audio__more" aria-expanded="false" aria-label="Развернуть расшифровку">
      <img src="${audioAssets}scene/editor-audio-more.svg" alt="">
    </button>
  </div>`;

const processedText = 'Нужно отрисовать объединенный механизм голосового ввода и отправки аудиосообщения. Также нужно добавить возможность голосового ввода в любое поле на сайте по шорткату';
const maximumSeconds = 10 * 60 + 12;
const processingDuration = 2000;
const recordingDuration = 12000;

function setVoiceTime(timer, seconds) {
  timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  timer.dateTime = `PT${seconds}S`;
}

function startVoiceProcessing(panel, finish, text = processedText) {
  panel.setAttribute('data-processing', '');
  panel.querySelector('.voice-window__skip')?.focus({ preventScroll: true });
  return setTimeout(() => finish(text), processingDuration);
}

function audioToolbarAnchor(trigger) {
  const button = trigger.getBoundingClientRect();
  const toolbar = trigger.closest('.audio-widget-toolbar').getBoundingClientRect();
  return { centerX: button.left + button.width / 2, top: toolbar.bottom + 4 };
}

function createAudioWidgetMenu() {
  const menu = audioMenuTemplate.content.firstElementChild.cloneNode(true);
  const emojiCommand = menu.querySelector('[data-audio-command="emoji"]');
  const picker = menu.querySelector('.reaction-picker');
  const reactions = initReactionPicker(picker, emojiPanel, {
    onSelect(emoji) {
      context.reaction.setSelection(emoji);
      close(true);
    },
    onEscape() {
      hideReactions();
      emojiCommand.focus({ preventScroll: true });
    }
  });
  emojiCommand.setAttribute('aria-expanded', 'false');
  const deleteCommand = menu.querySelector('[data-audio-command="delete"]');
  const closeButton = menu.querySelector('.audio-widget-menu__close');
  closeButton.addEventListener('click', () => close(true));
  for (const command of menu.querySelectorAll('[data-audio-command]')) {
    if (command === emojiCommand || command === deleteCommand) continue;
    command.setAttribute('aria-disabled', 'true');
  }
  document.body.append(menu);

  let context;

  function hideReactions() {
    reactions.close();
    emojiCommand.setAttribute('aria-expanded', 'false');
  }

  function close(restoreFocus = false) {
    const widget = context?.widget;
    hideReactions();
    context = undefined;
    menu.hidden = true;
    if (restoreFocus) widget?.focus({ preventScroll: true });
  }

  emojiCommand.addEventListener('click', () => {
    const current = context;
    if (!current) return;
    reactions.setSelection(current.reaction.getSelection());
    emojiCommand.setAttribute('aria-expanded', 'true');
    reactions.openAt();
  });

  deleteCommand.addEventListener('click', () => {
    const current = context;
    if (!current) return;
    close();
    current.remove();
  });

  // Меню находится в body, но клик по нему относится к выбранному виджету.
  menu.addEventListener('click', event => event.stopPropagation());

  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  });

  document.addEventListener('pointerdown', event => {
    if (context && !menu.contains(event.target)) close();
  });
  window.addEventListener('resize', () => close());
  window.addEventListener('scroll', () => close());

  function open({ trigger, clientX, clientY }, widget, reaction, remove) {
    context = { widget, reaction, remove };
    menu.hidden = false;
    if (trigger) {
      const anchor = audioToolbarAnchor(trigger);
      const icon = emojiCommand.querySelector('.audio-widget-menu__icon').getBoundingClientRect();
      const iconCenter = icon.left - menu.getBoundingClientRect().left + icon.width / 2;
      clientX = anchor.centerX - iconCenter;
      clientY = anchor.top;
    }
    const edge = 8;
    const maxLeft = document.documentElement.clientWidth - menu.offsetWidth - closeButton.offsetWidth / 2 - edge;
    const left = Math.max(edge, Math.min(clientX, maxLeft));
    const top = Math.max(edge, Math.min(clientY, document.documentElement.clientHeight - menu.offsetHeight - edge));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    emojiCommand.focus({ preventScroll: true });
  }

  return {
    open,
    closeFor(widget) {
      if (context?.widget === widget) close();
    }
  };
}

const audioWidgetMenu = createAudioWidgetMenu();

function bindTranscriptExpansion(widget, more) {
  function setExpanded(expanded) {
    widget.toggleAttribute('data-transcript-expanded', expanded);
    more.setAttribute('aria-expanded', String(expanded));
    more.setAttribute('aria-label', expanded ? 'Свернуть расшифровку' : 'Развернуть расшифровку');
  }

  more.addEventListener('click', () => setExpanded(!widget.hasAttribute('data-transcript-expanded')));
  return setExpanded;
}

function mountDemoAudio(host, id, remove) {
  const widget = editorAudioTemplate.content.firstElementChild.cloneNode(true);
  const reactionAnchor = widget.querySelector('.editor-audio__reaction-anchor');
  const reactionButton = reactionAnchor.querySelector('.editor-audio__reaction-button');
  const reactionGlyph = reactionButton.querySelector('.reaction-picker__glyph');
  const transcript = widget.querySelector('.editor-audio__transcript');
  const more = widget.querySelector('.editor-audio__more');
  widget.id = id;
  transcript.id = `${id}-transcript`;
  more.setAttribute('aria-controls', transcript.id);
  host.append(widget);

  const reaction = bindReactionControl(reactionButton, reactionGlyph, emoji => {
    widget.toggleAttribute('data-has-reaction', Boolean(emoji));
    reactionButton.hidden = !emoji;
    reactionGlyph.textContent = emoji ?? '';
    reactionButton.setAttribute('aria-label', emoji ? `Изменить эмодзи ${emoji}` : 'Изменить эмодзи');
  }, () => reactionButton.hidden ? widget : reactionButton);
  const { select, clearSelection } = bindAudioWidgetSelection(widget, remove, () => !widget.closest('[hidden]'));
  let processingTimeout;

  const toolbar = widget.querySelector('.audio-widget-toolbar');
  toolbar.querySelector('[data-audio-command="emoji"]').addEventListener('click', event => {
    const button = event.currentTarget;
    reaction.open({ getAnchor: () => audioToolbarAnchor(button) });
  });
  toolbar.querySelector('[data-audio-command="delete"]').addEventListener('click', () => remove());
  toolbar.querySelector('[data-audio-command="more"]').addEventListener('click', event => {
    audioWidgetMenu.open({ trigger: event.currentTarget }, widget, reaction, remove);
  });

  widget.addEventListener('contextmenu', event => {
    if (event.target.closest('.reaction-picker, .emoji-panel')) return;
    event.preventDefault();
    reaction.close();
    select();
    audioWidgetMenu.open(event, widget, reaction, remove);
  });

  const setExpanded = bindTranscriptExpansion(widget, more);
  widget.addEventListener('keydown', event => {
    if (event.target !== widget || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    widget.click();
  });

  function clear() {
    clearTimeout(processingTimeout);
    audioWidgetMenu.closeFor(widget);
    reaction.reset();
    widget.hidden = true;
    widget.removeAttribute('data-processing');
    clearSelection();
    setExpanded(false);
  }

  function show(emoji = null, maximum = false) {
    clear();
    setVoiceTime(widget.querySelector('time'), maximum ? maximumSeconds : recordingDuration / 1000);
    widget.setAttribute('aria-label', maximum ? 'Аудио, 10 минут 12 секунд' : 'Аудио, 12 секунд');
    reaction.setSelection(emoji);
    more.disabled = true;
    transcript.textContent = '';
    processingTimeout = startVoiceProcessing(widget, text => {
      widget.removeAttribute('data-processing');
      transcript.textContent = text;
      more.disabled = false;
    });
    widget.hidden = false;
  }

  return { widget, host, show, clear, getReaction: reaction.getSelection };
}

const waveformPeaks = {
  7: 4, 8: 20, 9: 20, 10: 14, 11: 10, 12: 4,
  22: 10, 23: 10, 35: 14, 36: 10, 37: 20, 38: 14,
  51: 14, 52: 14, 53: 20, 54: 20, 55: 10, 56: 4,
  80: 10, 81: 10, 82: 10, 113: 4, 114: 4, 115: 20,
  116: 20, 117: 14, 164: 4, 165: 20, 166: 14, 167: 10, 168: 4
};
function fillVoiceWaveform(waveform) {
  const bars = Array.from({ length: 209 }, (_, index) => {
    const bar = document.createElement('span');
    bar.style.setProperty('--waveform-height', `${waveformPeaks[index] ?? 2}px`);
    return bar;
  });
  waveform.append(...bars);
}

fillVoiceWaveform(editorAudioTemplate.content.querySelector('.voice-window__waveform'));
