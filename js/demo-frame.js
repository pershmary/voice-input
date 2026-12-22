const canvas = document.getElementById('demo-canvas');
const stage = document.getElementById('demo-stage');

const voiceWindow = stage.querySelector('.voice-window--tasks');
const voiceToolbar = stage.querySelector('#voice-toolbar');
const unifiedMicrophone = voiceToolbar.querySelector('.voice-toolbar__microphone');
const dictationTranscript = document.getElementById('dictation-transcript');
const messagesWindow = stage.querySelector('.voice-window--messages');
const messagesComposer = stage.querySelector('.messages-composer');
const messagesEditor = messagesComposer.querySelector('.messages-editor');
const afterAudioTemplate = document.getElementById('message-after-audio');
let messageTarget = messagesEditor;
const messagesDismiss = messagesWindow.querySelector('.voice-window__dismiss');
const messagesToolbar = messagesWindow.querySelector('.voice-window__toolbar');
const taskInsertOptions = [...voiceWindow.querySelectorAll('[data-unified-variant]')];
const messagesInsertOptions = taskInsertOptions.map(options => {
  const copy = options.cloneNode(true);
  for (const input of copy.querySelectorAll('.tumbler__input')) {
    input.name = `messages-${input.name}`;
  }
  return copy;
});
messagesToolbar.append(...messagesInsertOptions);
const insertOptions = [...taskInsertOptions, ...messagesInsertOptions];
const previewInputs = voiceWindow.querySelectorAll('.voice-window__preview-input');
const editorAudioPanel = stage.querySelector('.editor-audio-panel');
const editorAudioTemplate = document.getElementById('editor-audio-template');
const processingControls = document.getElementById('voice-processing-controls').content;
const processingSpinner = processingControls.querySelector('.voice-processing-spinner');
const rawText = voiceWindow.querySelector('.voice-window__text').textContent.trim();
const processedText = 'Нужно отрисовать объединенный механизм голосового ввода и отправки аудиосообщения. Также нужно добавить возможность голосового ввода в любое поле на сайте по шорткату';
const sampleOpening = 'Сейчас голосовой ввод работает только в БТР.';
const sampleText = `${sampleOpening} По проекту добавим возможность ввода во все поля на сайте`;
const maximumProcessedText = [
  'Нужно спроектировать единый интерфейс для голосового ввода и отправки аудиосообщений.',
  'Пользователь должен сразу понимать, в каком режиме он находится: диктует текст или записывает аудио.',
  'Для каждого режима нужно показать, что произойдёт после остановки записи.',
  'При диктовке речь преобразуется в текст и появляется в активном поле, где её можно отредактировать перед отправкой.',
  'Продиктованный фрагмент добавляется в место, где стоял курсор, а уже введённый текст сохраняется.',
  'Если пользователь отменяет диктовку, содержимое поля возвращается к тому виду, который был до её запуска.',
  'В режиме аудиосообщения пользователь записывает голос и видит длительность записи.',
  'После остановки он может прослушать запись и решить, отправить её или удалить.',
  'Если запись не получилась, нужно дать возможность записать сообщение заново.',
  'При этом ни текст, ни аудио не должны отправляться автоматически.',
  'Остановка записи завершает только работу с микрофоном, а отправка происходит отдельным действием.',
  'Отдельно нужно предусмотреть запуск диктовки по сочетанию клавиш в любом текстовом поле сайта.',
  'При нажатии сочетания диктовка должна начаться в том поле, где стоит курсор.',
  'Если ни одно поле не активно, интерфейс должен подсказать, что сначала нужно поставить курсор.',
  'Если пользователь открыл другое поле во время диктовки, распознанный текст не должен неожиданно появляться в новом месте.',
  'Нужно также показать, как остановить или отменить запись с клавиатуры и мышью, чтобы для завершения диктовки не приходилось переключаться на другой способ управления.',
  'В макетах важно показать, как интерфейс запрашивает доступ к микрофону, обозначает активную запись и сообщает об ошибке.',
  'Если доступ не выдан, нужно объяснить, как разрешить его и повторить попытку.',
  'Если микрофон недоступен или речь не удалось распознать, пользователь должен иметь возможность продолжить ввод вручную.',
  'Уже набранный текст при этом должен остаться на месте.',
  'Для обоих режимов стоит показать весь путь от запуска до отмены или отправки, чтобы было понятно, когда микрофон работает, что сохранится после остановки и какое действие отправит сообщение.',
].join(' ');
const maximumRawText = maximumProcessedText.toLowerCase().replace(/[.,:]/g, '');
const maximumSeconds = 10 * 60 + 12;
const isMaximum = () => stage.dataset.mode === 'maximum';

const taskTranscript = voiceWindow.querySelector('.voice-window__text');
function updateTranscriptShadows() {
  const { scrollTop, scrollHeight, clientHeight } = taskTranscript;
  const preview = taskTranscript.parentElement;
  preview.toggleAttribute('data-more-above', scrollTop > 0);
  preview.toggleAttribute('data-more-below', scrollHeight - clientHeight - scrollTop > 1);
}
taskTranscript.addEventListener('scroll', updateTranscriptShadows);

const sabydocFrame = stage.querySelector('.demo-stage__sabydoc');
const sabydocOrigin = location.protocol === 'file:' ? '*' : location.origin;
const sabydocMessageOrigin = location.protocol === 'file:' ? 'null' : location.origin;

const processingDuration = 2000;
const recordingDuration = 12000;
const recordingSampleInterval = 80;
stage.style.setProperty('--dictation-processing-duration', `${processingDuration}ms`);
let unifiedProcessingTimeout;

function createRecordingTranscriptRenderer(transcript, text, duration, maximum) {
  const words = text.split(/\s+/);
  const transcriptDuration = duration / 1.5;
  let displayedWords = -1;

  return elapsed => {
    const progress = Math.min(elapsed / transcriptDuration, 1);
    const wordCount = Math.floor((maximum ? Math.floor(progress * 6) / 6 : progress) * words.length);
    if (wordCount === displayedWords) return;
    transcript.textContent = wordCount ? words.slice(0, wordCount).join(' ') : 'Здесь появится текст';
    transcript.classList.toggle('voice-window__text--placeholder', wordCount === 0);
    if (maximum) {
      transcript.scrollTop = transcript.scrollHeight;
      updateTranscriptShadows();
    }
    displayedWords = wordCount;
  };
}

function setVoiceTime(timer, seconds) {
  timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  timer.dateTime = `PT${seconds}S`;
}

function bindVoiceRecording(panel, field, { text = rawText, duration = recordingDuration } = {}) {
  const pauseButton = panel.querySelector('[data-unified-pause]');
  const timer = panel.querySelector('.voice-window__timer');
  const bars = panel.querySelector('.voice-window__waveform').children;
  const transcript = panel.querySelector('.voice-window__text');
  let placeholder;
  let interval;
  let togglePause;

  function setPaused(paused) {
    panel.toggleAttribute('data-recording-paused', paused);
    pauseButton.setAttribute('aria-label', paused ? 'Продолжить' : 'Пауза');
    pauseButton.firstElementChild.textContent = paused ? '\uE9B1' : '\uE639';
  }

  function stop() {
    clearInterval(interval);
    togglePause = undefined;
  }

  function close() {
    stop();
    placeholder?.hide();
  }

  function start({ complete = false } = {}) {
    close();
    const target = typeof field === 'function' ? field() : field;
    if (target) {
      const lineBottom = target instanceof HTMLTextAreaElement
        ? field => getTextAreaLineBottom(field, false)
        : undefined;
      placeholder = bindRecordingPlaceholder(target, stage, lineBottom);
      placeholder.show();
    }
    setPaused(false);
    const maximum = panel === voiceWindow && isMaximum();
    const renderTranscript = createRecordingTranscriptRenderer(transcript, maximum ? maximumRawText : text, duration, maximum);
    let startedAt = performance.now();
    let recordedTime = complete ? duration : 0;
    let displayedSeconds = -1;

    panel.toggleAttribute('data-recording-preview', !complete);
    for (const bar of bars) bar.style.removeProperty('--recording-height');

    function render(elapsed) {
      const seconds = Math.floor(maximum ? elapsed / duration * maximumSeconds : elapsed / 1000);
      if (seconds !== displayedSeconds) {
        setVoiceTime(timer, seconds);
        displayedSeconds = seconds;
      }

      renderTranscript(elapsed);
      if (complete) return;

      const sample = Math.floor(elapsed / recordingSampleInterval);
      for (let index = 0; index < Math.min(sample, bars.length); index++) {
        const recordedSample = sample - index;
        const envelope = Math.max(0, Math.sin(recordedSample * 0.31));
        const variation = 0.4 + 0.6 * Math.abs(Math.sin(recordedSample * 1.7));
        const height = 2 + Math.round(18 * envelope * variation);
        bars[index].style.setProperty('--recording-height', `${height}px`);
      }
    }

    function update() {
      const elapsed = Math.min(recordedTime + performance.now() - startedAt, duration);
      render(elapsed);
      if (elapsed === duration) clearInterval(interval);
      return elapsed;
    }

    render(recordedTime);

    togglePause = () => {
      const paused = !panel.hasAttribute('data-recording-paused');
      if (paused) {
        recordedTime = update();
        clearInterval(interval);
      } else if (recordedTime < duration) {
        startedAt = performance.now();
        interval = setInterval(update, recordingSampleInterval);
      }
      setPaused(paused);
    };

    if (!complete) interval = setInterval(update, recordingSampleInterval);
  }

  pauseButton.addEventListener('click', () => togglePause?.());
  pauseButton.before(document.getElementById('voice-paused-play').content.cloneNode(true));
  panel.querySelector('[data-unified-restart]').addEventListener('click', start);
  return { start, stop, close };
}

let taskTarget = dictationTranscript;
const taskRecording = bindVoiceRecording(voiceWindow, () => taskTarget);
const messagesRecording = bindVoiceRecording(messagesWindow, () => messageTarget);
const taskReaction = bindVoiceReaction(voiceWindow);
const messagesReaction = bindVoiceReaction(messagesWindow);

function startVoiceProcessing(panel, finish, text = processedText) {
  panel.setAttribute('data-processing', '');
  panel.querySelector('.voice-window__skip')?.focus({ preventScroll: true });
  return setTimeout(() => finish(text), processingDuration);
}

function createAudioWidgetMenu() {
  const template = document.getElementById('audio-widget-menu-template');
  const menu = template.content.firstElementChild.cloneNode(true);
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
    const rect = menu.getBoundingClientRect();
    picker.toggleAttribute('data-left', rect.right + picker.offsetWidth > window.innerWidth && rect.left >= picker.offsetWidth);
  });

  deleteCommand.addEventListener('click', () => {
    const current = context;
    if (!current) return;
    close();
    current.remove();
  });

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

  function open(event, widget, reaction, remove) {
    context = { widget, reaction, remove };
    menu.hidden = false;
    const edge = 8;
    const maxLeft = window.innerWidth - menu.offsetWidth - closeButton.offsetWidth / 2 - edge;
    const left = Math.max(edge, Math.min(event.clientX, maxLeft));
    const top = Math.max(edge, Math.min(event.clientY, window.innerHeight - menu.offsetHeight - edge));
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
  widget.querySelector('.editor-audio__processing').append(processingSpinner.cloneNode(true));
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

const taskClips = [];
const spareTaskClips = [];
const descriptionAfterAudio = document.getElementById('description-after-audio');
let taskClipCount = 0;

function createTaskClip() {
  const number = ++taskClipCount;
  const host = number === 1 ? editorAudioPanel : editorAudioPanel.cloneNode(false);
  const after = number === 1 ? descriptionAfterAudio : descriptionAfterAudio.cloneNode(false);
  if (number > 1) {
    after.id = 'description-after-audio-' + number;
    voiceToolbar.before(host, after);
  }
  const audio = mountDemoAudio(host, number === 1 ? 'editor-audio' : 'editor-audio-' + number,
    () => removeUnifiedAudio(clip));
  const clip = { audio, host, after };
  audioLayoutResize.observe(host);
  return clip;
}

const messagesAudio = new Map(
  Array.from(stage.querySelectorAll('[data-message-audio]'), host => {
    const location = host.dataset.messageAudio;
    return [location, { host, clips: [], spare: [] }];
  })
);

function setUnifiedWindowOpen(open) {
  voiceWindow.hidden = !open;
  voiceToolbar.setAttribute('aria-disabled', String(open));
  unifiedMicrophone.disabled = open;
  unifiedMicrophone.setAttribute('aria-expanded', String(open));
}

function closeUnifiedWindow() {
  clearTimeout(unifiedProcessingTimeout);
  taskRecording.close();
  taskReaction.reset();
  setUnifiedWindowOpen(false);
  voiceWindow.removeAttribute('data-processing');
  for (const input of previewInputs) input.disabled = false;
  voiceWindow.style.removeProperty('top');
}

function openUnifiedWindow(target = dictationTranscript, complete = false) {
  if (!voiceWindow.hidden) return;
  selectTaskOutput('text');
  taskTarget = target;
  voiceWindow.style.top = `${taskTarget.offsetTop + getTextAreaLineBottom(taskTarget)}px`;
  setUnifiedWindowOpen(true);
  taskRecording.start({ complete });
  voiceWindow.focus({ preventScroll: true });
}

function dismissUnifiedWindow() {
  closeUnifiedWindow();
  taskTarget.focus({ preventScroll: true });
}

function hideUnifiedAudio() {
  while (taskClips.length) removeUnifiedAudio(taskClips.at(-1), false);
  taskTarget = dictationTranscript;
}

function removeUnifiedAudio(clip, focus = true) {
  const index = taskClips.indexOf(clip);
  if (index < 0) return;
  const before = index ? taskClips[index - 1].after : dictationTranscript;
  before.value += clip.lineBreak;
  const caret = before.value.length;
  before.value += clip.after.value;
  before.setSelectionRange(caret, caret);
  clip.audio.clear();
  clip.after.value = '';
  clip.after.hidden = true;
  taskClips.splice(index, 1);
  spareTaskClips.push(clip);
  stage.classList.toggle('demo-stage--inline-audio', taskClips.length > 0);
  taskTarget = before === dictationTranscript && !before.value && taskClips.length
    ? taskClips[0].after : before;
  if (focus) {
    resizeDescription();
    taskTarget.focus({ preventScroll: true });
  }
}

function finishUnifiedProcessing(text) {
  const restoreFocus = voiceWindow.contains(document.activeElement);
  closeUnifiedWindow();
  writeInsertion(taskTarget, text);
  resizeDescription();
  if (restoreFocus) taskTarget.focus({ preventScroll: true });
}

function insertUnifiedText() {
  taskReaction.close();
  taskRecording.stop();
  for (const input of previewInputs) input.disabled = true;
  unifiedProcessingTimeout = startVoiceProcessing(voiceWindow, finishUnifiedProcessing, isMaximum() ? maximumProcessedText : processedText);
}

function insertUnifiedAudio() {
  const emoji = taskReaction.getSelection();
  closeUnifiedWindow();
  const clip = spareTaskClips.pop() ?? createTaskClip();
  const index = taskClips.findIndex(item => item.after === taskTarget) + 1;
  taskClips.splice(index, 0, clip);
  const caret = taskTarget.selectionStart;
  const before = taskTarget.value.slice(0, caret);
  clip.lineBreak = before.endsWith('\n') ? '\n' : '';
  clip.after.value = taskTarget.value.slice(caret);
  taskTarget.value = before.slice(0, caret - clip.lineBreak.length);
  clip.after.hidden = false;
  stage.classList.add('demo-stage--inline-audio');
  clip.audio.show(emoji, isMaximum());
  resizeDescription();
  clip.after.setSelectionRange(0, 0);
  clip.after.focus({ preventScroll: true });
}

function bindVoiceInsertion(panel, insertText, insertAudio) {
  const choices = panel.querySelectorAll('.tumbler__input, .voice-window__preview-input');
  const confirmButtons = panel.querySelectorAll('.voice-window__tumbler-confirm');

  function selectOutput(value) {
    for (const choice of choices) choice.checked = choice.value === value;
    for (const button of confirmButtons) {
      button.setAttribute('aria-label', value === 'audio' ? 'Вставить аудио' : 'Вставить текст');
    }
  }

  for (const button of panel.querySelectorAll('[data-insert-voice]')) {
    button.addEventListener('click', button.dataset.insertVoice === 'text' ? insertText : insertAudio);
  }
  for (const choice of choices) {
    choice.addEventListener('change', () => selectOutput(choice.value));
  }
  for (const button of confirmButtons) {
    const options = button.closest('[data-unified-variant]');
    button.addEventListener('click', () => {
      if (options.querySelector('.tumbler__input:checked').value === 'audio') {
        insertAudio();
      } else {
        insertText();
      }
    });
  }

  return selectOutput;
}

voiceWindow.tabIndex = -1;
voiceWindow.querySelector('.voice-window__toolbar').prepend(processingControls.cloneNode(true));
voiceWindow.querySelector('.voice-window__dismiss').addEventListener('click', dismissUnifiedWindow);
voiceWindow.querySelector('.voice-window__skip').addEventListener('click', () => finishUnifiedProcessing(isMaximum() ? maximumRawText : rawText));

const selectTaskOutput = bindVoiceInsertion(voiceWindow, insertUnifiedText, insertUnifiedAudio);

const waveformPeaks = {
  7: 4, 8: 20, 9: 20, 10: 14, 11: 10, 12: 4,
  22: 10, 23: 10, 35: 14, 36: 10, 37: 20, 38: 14,
  51: 14, 52: 14, 53: 20, 54: 20, 55: 10, 56: 4,
  80: 10, 81: 10, 82: 10, 113: 4, 114: 4, 115: 20,
  116: 20, 117: 14, 164: 4, 165: 20, 166: 14, 167: 10, 168: 4
};
for (const waveform of [...stage.querySelectorAll('.voice-window__waveform'),
  editorAudioTemplate.content.querySelector('.voice-window__waveform'),
  document.querySelector('#messages-sent-voice').content.querySelector('.voice-window__waveform')]) {
  const bars = Array.from({ length: 209 }, (_, index) => {
    const bar = document.createElement('span');
    bar.style.setProperty('--waveform-height', `${waveformPeaks[index] ?? 2}px`);
    return bar;
  });
  waveform.append(...bars);
}

const stateExamples = stage.querySelectorAll('.window-states section');
for (const [index, example] of stateExamples.entries()) {
  const preview = voiceWindow.cloneNode(true);
  preview.classList.remove('voice-window--tasks');
  preview.removeAttribute('tabindex');
  preview.hidden = false;
  for (const extra of preview.querySelectorAll('input, [data-unified-variant]:not([data-unified-variant="primary-secondary"])')) {
    extra.remove();
  }
  if (index === 0) {
    const timer = preview.querySelector('.voice-window__timer');
    timer.dateTime = 'PT0S';
    timer.textContent = '0:00';
    const transcript = preview.querySelector('.voice-window__text');
    transcript.classList.add('voice-window__text--placeholder');
    transcript.textContent = 'Здесь появится текст';
  }
  preview.toggleAttribute('data-processing', index === 2);
  for (const button of preview.querySelectorAll('button')) {
    button.tabIndex = -1;
    button.setAttribute('aria-disabled', 'true');
  }
  preview.addEventListener('mousedown', event => event.preventDefault());
  preview.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
  });
  example.append(preview);
}

const team = [
  {
    label: 'Дизайн',
    name: 'Першина Мария',
    icon: 'design',
    links: [
      {
        title: 'Согласование макета',
        href: 'https://online.saby.ru/opendoc.html?guid=01a061f0-b497-7d83-9087-1b2947bce022&client=3'
      },
      {
        title: 'Описание',
        href: 'https://online.saby.ru/page/kbase_entity/2aee34b7-3088-4811-8175-d43fb76422d8?folderId=65c21653-43bd-42a6-ad62-1301361c5d89'
      }
    ]
  },
  {
    label: 'Разработка',
    name: 'Струнина Яна',
    icon: 'development',
    links: [
      {
        title: 'Проект',
        href: 'https://project.saby.ru/uuid/01a03de6-d338-7226-a8f8-192d21fadad2/page/project-main'
      }
    ]
  }
];

const mobileScene = canvas.querySelector('.mobile-scene');
const frame = DemoFrame.mount({
  stage,
  onScale() {
    mobileScene.style.transform = stage.style.transform;
  },
  viewport: canvas,
  headHeight: 100 + 16,
  gap: 10,
  panelWidth: 280,
  head: {
    title: 'Голосовой ввод',
    version: '27.1100',
    status: 'Устный ок 20.11.26',
    href: 'http://axure.tensor.ru/StandardsV8/guidelines.html'
  },
  device: 'monitor',
  devices: [
    { id: 'phone', label: 'МП', size: '375x812', name: 'телефон' },
    { id: 'monitor', label: 'Web', size: '1600x900', name: 'монитор' }
  ],
  onDevice(id) {
    if (id === 'monitor') {
      window.location.reload();
      return;
    }
    stage.inert = true;
    canvas.classList.add('is-mobile');
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
  },
  team
});

const headLink = frame.head.querySelector('.df-head__link');
headLink.target = '_blank';
headLink.rel = 'noopener';

const headBack = document.createElement('img');
headBack.src = 'assets/scene/heading-back.svg';
headBack.alt = '';
headLink.querySelector('.df-head__back').replaceChildren(headBack);

const headDescription = document.createElement('p');
headDescription.className = 'demo-head-description';
headDescription.textContent = 'Голосовой ввод позволяет набирать текст голосом в БТР и полях ввода. В БТР пользователь может решить, в каком виде сохранить набранный текст: аудио или обычный текст';
frame.head.append(headDescription);

frame.panel.setAttribute('aria-label', 'Системная область');
for (const button of frame.panel.querySelectorAll('.df-device')) {
  button.textContent = button.getAttribute('aria-label');
}
const panelOptions = document.getElementById('demo-panel-options-template').content.cloneNode(true);
const standardMode = panelOptions.querySelector('input[name="demo-mode"][value="standard"]');
const locationGroup = panelOptions.querySelector('.demo-location-group');
const hintsSwitch = panelOptions.querySelector('.demo-hints-switch');
hintsSwitch.addEventListener('pointerdown', event => {
  const focused = document.activeElement;
  if (event.button === 0 && stage.contains(focused) && focused.matches('input[type="text"], textarea')) {
    event.preventDefault();
  }
});
const editorTextSwitch = panelOptions.querySelector('#demo-editor-text');
const appliedEditorText = { tasks: false, sabydoc: false, messages: false, 'messages-long': false };
const panelTop = frame.panel.querySelector('.df-panel__top');
panelTop.append(panelOptions);
const mobileCard = document.createElement('div');
mobileCard.className = 'df-card df-card--scen demo-mobile-options';
mobileCard.innerHTML = `
  <div class="df-options"><div class="df-radio is-on" role="radio" aria-checked="true" aria-readonly="true">
    <span class="df-radio__box"></span><span class="df-radio__text">Типовое</span>
  </div></div>
  <div class="df-group">Сценарии</div>
  <div class="df-options"><div class="df-radio is-on" role="radio" aria-checked="true" aria-readonly="true">
    <span class="df-radio__box"></span><span class="df-radio__text">Отправка голосового сообщения</span>
  </div></div>`;
panelTop.append(mobileCard);

function selectUnifiedVariant() {
  for (const options of insertOptions) {
    options.hidden = options.dataset.unifiedVariant !== 'primary-secondary' || Boolean(options.closest('[data-text-only]'));
  }
}
selectUnifiedVariant();

function setSabydocState(focus = false) {
  const withText = editorTextSwitch.checked;
  appliedEditorText.sabydoc = withText;
  sabydocFrame.contentWindow?.postMessage({
    type: 'sabydoc-editor-state',
    text: withText ? sampleText : '',
    caret: withText ? sampleOpening.length : 0,
    focus
  }, sabydocOrigin);
}

sabydocFrame.addEventListener('load', () => {
  if (sabydocFrame.hasAttribute('src')) setSabydocState(!sabydocFrame.hidden);
});

function applyEditorText(location, focus = false) {
  const withText = isMaximum() || editorTextSwitch.checked;
  appliedEditorText[location] = withText;

  if (location === 'sabydoc') {
    closeSabydocVoice();
    setSabydocState(focus);
    return;
  }

  const inMessages = location === 'messages' || location === 'messages-long';
  if (inMessages) {
    clearMessageClips(messagesAudio.get(location));
    closeMessagesWindow();
  } else {
    closeUnifiedWindow();
    hideUnifiedAudio();
  }

  const field = inMessages ? messagesEditor : dictationTranscript;
  const initialText = withText ? sampleText : '';
  field.value = isMaximum() ? `${initialText}\n` : initialText;
  const caret = isMaximum() ? field.value.length : withText ? sampleOpening.length : 0;
  field.setSelectionRange(caret, caret);
  if (inMessages) resizeMessagesEditor();
  else resizeDescription();
  if (focus) field.focus({ preventScroll: true });
}

editorTextSwitch.addEventListener('change', () => {
  applyEditorText(stage.dataset.location, true);
});
unifiedMicrophone.addEventListener('click', () => openUnifiedWindow(taskTarget));

frame.panel.querySelectorAll('.df-team__label').forEach((label, index) => {
  const member = team[index];
  const icon = document.createElement('img');
  icon.src = `assets/system-panel/${member.icon}.svg`;
  icon.alt = member.label;
  label.replaceChildren(icon);
});

canvas.prepend(frame.root);

stage.addEventListener('focusin', event => {
  if (event.target.matches('.dictation-transcript')) taskTarget = event.target;
});

function resizeTextArea(field) {
  field.style.height = '0';
  const borderHeight = field.offsetHeight - field.clientHeight;
  field.style.height = `${field.scrollHeight + borderHeight}px`;
  return field.offsetHeight;
}

function resizeMessagesEditor() {
  resizeTextArea(messagesEditor);
  for (const clip of messagesAudio.get(stage.dataset.location)?.clips ?? []) {
    resizeTextArea(clip.after);
  }
  resizeLongMessagesComposer();
  updateMessagesSend();
}

function resizeLongMessagesComposer() {
  if (stage.dataset.location !== 'messages-long') return;
  const minHeight = parseFloat(getComputedStyle(stage).getPropertyValue('--messages-long-editor-height'));
  stage.style.setProperty('--messages-long-composer-growth', `${Math.max(0, messagesComposer.offsetHeight - minHeight)}px`);
}

function getTextAreaLineBottom(field, clampToField = true) {
  return textAreaCaretPosition(field, clampToField).bottom;
}

function textAreaCaretPosition(field, clampToField = true) {
  const { value, selectionStart, selectionEnd, selectionDirection, clientWidth, clientHeight, scrollTop } = field;
  const caret = selectionDirection === 'backward' ? selectionStart : selectionEnd;
  const { font, lineHeight, letterSpacing, paddingTop, paddingLeft, paddingRight, tabSize } = getComputedStyle(field);

  // Measure the full text so that wrapped words retain their original line breaks.
  const mirror = document.createElement('div');
  Object.assign(mirror.style, {
    position: 'absolute',
    visibility: 'hidden',
    width: `${clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)}px`,
    font,
    lineHeight,
    letterSpacing,
    tabSize,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word'
  });
  mirror.setAttribute('aria-hidden', 'true');
  stage.append(mirror);

  const rect = measureTextAreaCaret(mirror, value, caret);
  const mirrorRect = mirror.getBoundingClientRect();
  const scale = mirrorRect.height / mirror.offsetHeight;
  const lineHeightPx = parseFloat(lineHeight);
  const lineCenter = (rect.top + rect.height / 2 - mirrorRect.top) / scale;
  const line = Math.max(0, Math.floor(lineCenter / lineHeightPx));
  mirror.remove();

  const lineBottom = parseFloat(paddingTop) + (line + 1) * lineHeightPx - scrollTop;
  return {
    left: field.clientLeft + parseFloat(paddingLeft) + (rect.left - mirrorRect.left) / scale,
    bottom: field.clientTop + (clampToField ? Math.min(clientHeight, Math.max(0, lineBottom)) : lineBottom)
  };
}

function resizeDescription() {
  if (dictationTranscript.hidden || stage.dataset.location !== 'tasks') return;
  let height = resizeTextArea(dictationTranscript);
  if (taskClips.length && !dictationTranscript.value) height = 0;
  for (const [index, {host, after}] of taskClips.entries()) {
    const last = index === taskClips.length - 1;
    after.hidden = !last && !after.value && after !== document.activeElement;
    host.classList.toggle('editor-audio-panel--consecutive', after.hidden);
    host.classList.toggle('editor-audio-panel--first', height === 0);
    host.style.setProperty('--inline-audio-offset', height + 'px');
    height += host.offsetHeight;
    after.style.setProperty('--after-audio-offset', height + 'px');
    after.style.borderBottom = last ? '' : '0';
    if (!after.hidden) height += resizeTextArea(after);
  }
  stage.style.setProperty('--dictation-editor-height', `${height}px`);
}

stage.addEventListener('input', event => {
  if (event.target.matches('.dictation-transcript')) resizeDescription();
});

const stagePlaceholder = stage.querySelector('.demo-stage__placeholder');
const search = stage.querySelector('.scene-search--autocomplete');
const searchField = search.querySelector('.scene-search__field');
const searchFilterSwitch = locationGroup.querySelector('#demo-search-filter');
const searchFilterLabel = searchFilterSwitch.closest('label');
const searchEmployeeFilter = search.querySelector('.scene-filter-search__employee');

function updateSearchEmployeeFilter() {
  searchEmployeeFilter.hidden = !searchFilterSwitch.checked;
}

searchFilterSwitch.addEventListener('change', updateSearchEmployeeFilter);
searchEmployeeFilter.querySelector('.scene-filter-search__remove').addEventListener('click', () => {
  searchField.focus({ preventScroll: true });
  searchFilterSwitch.checked = false;
  updateSearchEmployeeFilter();
});
searchFilterLabel.addEventListener('pointerdown', event => {
  if (event.button === 0 && document.activeElement === searchField) event.preventDefault();
});
updateSearchEmployeeFilter();
const searchSubmit = search.querySelector('.scene-search__submit');
const searchSuggestions = search.querySelector('.scene-search__suggestions-crop');
const searchResults = search.querySelector('.scene-search__results');
const searchEmpty = search.querySelector('.scene-search__empty');
const searchOpenElements = search.querySelectorAll('.scene-search__header-actions, .scene-search__suggestions');
const inputFieldWindow = document.getElementById('input-field-voice-window');
const sabydocVoiceWindow = inputFieldWindow.cloneNode(true);
sabydocVoiceWindow.id = 'sabydoc-voice-window';
sabydocVoiceWindow.classList.add('voice-window--sabydoc');
sabydocVoiceWindow.setAttribute('aria-label', 'Голосовой ввод в документе');
stage.append(sabydocVoiceWindow);
const sabydocRecording = bindVoiceRecording(sabydocVoiceWindow, null);
const sabydocDismiss = sabydocVoiceWindow.querySelector('.voice-window__dismiss');
const sabydocTranscript = sabydocVoiceWindow.querySelector('.voice-window__text');
let sabydocProcessingTimeout;
let sabydocCapturedText = '';

function closeSabydocVoice({ restoreFocus = false, text = '' } = {}) {
  if (sabydocVoiceWindow.hidden) return;
  clearTimeout(sabydocProcessingTimeout);
  sabydocRecording.close();
  sabydocVoiceWindow.hidden = true;
  sabydocVoiceWindow.removeAttribute('data-processing');
  sabydocFrame.contentWindow.postMessage({ type: 'sabydoc-voice-close', text, restoreFocus }, sabydocOrigin);
}

function openSabydocVoice({ left, width, top, bottom }) {
  if (!sabydocVoiceWindow.hidden) return;
  sabydocVoiceWindow.style.setProperty('--sabydoc-column-left', `${left}px`);
  sabydocVoiceWindow.style.setProperty('--sabydoc-column-width', `${width}px`);
  sabydocVoiceWindow.hidden = false;
  sabydocRecording.start();
  const height = sabydocVoiceWindow.offsetHeight;
  const y = bottom + height <= stage.clientHeight - 16 ? bottom : top - height;
  sabydocVoiceWindow.style.top = `${Math.max(16, y)}px`;
  sabydocDismiss.focus({ preventScroll: true });
}

window.addEventListener('message', event => {
  if (stage.dataset.location !== 'sabydoc' || event.source !== sabydocFrame.contentWindow ||
      event.origin !== sabydocMessageOrigin || event.data?.type !== 'sabydoc-voice-open') return;
  const { left, width, top, bottom } = event.data;
  if ([left, width, top, bottom].every(Number.isFinite) && width > 0) {
    openSabydocVoice({ left, width, top, bottom });
  }
});

sabydocVoiceWindow.querySelector('.voice-window__toolbar').prepend(processingControls.cloneNode(true));
sabydocDismiss.addEventListener('click', () => closeSabydocVoice({ restoreFocus: true }));
sabydocVoiceWindow.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeSabydocVoice({ restoreFocus: true });
});
sabydocVoiceWindow.querySelector('.voice-window__skip').addEventListener('click', () => {
  closeSabydocVoice({ restoreFocus: true, text: sabydocCapturedText });
});
sabydocVoiceWindow.querySelector('.voice-window__input-confirm').addEventListener('click', () => {
  if (sabydocVoiceWindow.hasAttribute('data-processing')) return;
  sabydocRecording.stop();
  sabydocCapturedText = sabydocTranscript.classList.contains('voice-window__text--placeholder')
    ? ''
    : sabydocTranscript.textContent;
  const captured = sabydocCapturedText;
  const text = captured === rawText ? processedText : captured && captured[0].toUpperCase() + captured.slice(1) + '.';
  sabydocProcessingTimeout = startVoiceProcessing(sabydocVoiceWindow, result => {
    closeSabydocVoice({ restoreFocus: true, text: result });
  }, text);
});
let searchHasVoiceResults = false;

function bindSearchVoice(root, field, { id, label, transcript, mount, onConfirm }) {
  const panel = inputFieldWindow.cloneNode(true);
  panel.id = id;
  panel.tabIndex = -1;
  panel.setAttribute('aria-label', label);
  mount.append(panel);

  const recording = bindVoiceRecording(panel, field, { text: transcript, duration: 2400 });
  const query = transcript[0].toUpperCase() + transcript.slice(1);
  panel.querySelector('.voice-window__toolbar').prepend(processingControls.cloneNode(true));
  let processingTimeout;

  function open() {
    if (!panel.hidden) return;
    panel.hidden = false;
    recording.start();
    panel.focus({ preventScroll: true });
  }

  function close() {
    if (panel.hidden) return;
    clearTimeout(processingTimeout);
    recording.close();
    panel.hidden = true;
    panel.removeAttribute('data-processing');
  }

  function dismiss() {
    if (panel.hidden) return false;
    field.focus({ preventScroll: true });
    close();
    return true;
  }

  function finish() {
    dismiss();
    const end = field.value.length;
    field.setSelectionRange(end, end);
    writeInsertion(field, query);
    onConfirm(query);
  }

  panel.querySelector('.voice-window__dismiss').addEventListener('click', dismiss);
  panel.querySelector('.voice-window__skip').addEventListener('click', finish);
  panel.querySelector('.voice-window__input-confirm').addEventListener('click', () => {
    if (panel.hasAttribute('data-processing')) return;
    recording.stop();
    processingTimeout = startVoiceProcessing(panel, finish, query);
  });
  root.addEventListener('keydown', event => {
    if (event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && event.code === 'KeyC') {
      event.preventDefault();
      open();
    }
  });

  return { isOpen: () => !panel.hidden, close, dismiss };
}

const searchVoice = bindSearchVoice(search, searchField, {
  id: 'search-voice-window',
  label: 'Окно голосового ввода в поиск. Только текст',
  transcript: 'голосовой ввод',
  mount: search.querySelector('.scene-search__input-wrap'),
  onConfirm(query) {
    searchHasVoiceResults = searchField.value === query;
    setSearchOpen(true);
  }
});


function updateSearchQueryState() {
  const hasText = searchField.value.length > 0;
  searchSuggestions.hidden = hasText;
  searchResults.hidden = !searchHasVoiceResults;
  searchEmpty.hidden = !hasText || searchHasVoiceResults;
  updateSearchSubmit(searchSubmit, hasText);
}

function updateSearchSubmit(button, hasText) {
  button.classList.toggle('btn--filled', hasText);
  button.classList.toggle('btn--style-primary', hasText);
  button.classList.toggle('btn--ghost', !hasText);
  button.classList.toggle('btn--style-secondary', !hasText);
}

function setSearchOpen(open) {
  if (open) {
    updateSearchQueryState();
  } else {
    searchVoice.close();
  }
  setSearchPopupState(search, searchField, searchOpenElements, open);
}

function openSearchSuggestions() {
  if (!searchVoice.isOpen()) setSearchOpen(true);
}

searchField.addEventListener('input', () => {
  searchHasVoiceResults = false;
  if (searchField.value && !searchVoice.isOpen() && !search.hasAttribute('data-open')) {
    setSearchOpen(true);
  } else {
    updateSearchQueryState();
  }
});
function clearSearchQuery(field) {
  if (!field.value) return;
  field.value = '';
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

const standardSearch = stage.querySelector('.scene-search--standard');
const standardField = standardSearch.querySelector('.scene-search__field');
const standardVoice = bindSearchVoice(standardSearch, standardField, {
  id: 'search-standard-voice-window',
  label: 'Окно голосового ввода в поиск. Только текст',
  transcript: 'голосовой ввод',
  mount: standardSearch,
  onConfirm() {
    standardSearch.setAttribute('data-voice-query', '');
  }
});
standardField.addEventListener('input', () => {
  standardSearch.removeAttribute('data-voice-query');
});
standardSearch.addEventListener('keydown', event => {
  if (event.key === 'Escape' && standardVoice.dismiss()) event.preventDefault();
});
standardSearch.querySelector('.scene-search-standard-clear').addEventListener('click', () => {
  clearSearchQuery(standardField);
  standardField.focus({ preventScroll: true });
});

search.querySelector('.scene-search__clear').addEventListener('click', () => {
  searchField.focus({ preventScroll: true });
  clearSearchQuery(searchField);
});

function setSearchPopupState(root, field, elements, open) {
  root.toggleAttribute('data-open', open);
  field.setAttribute('aria-expanded', String(open));
  for (const element of elements) element.hidden = !open;
}

function bindSearchPopup(root, field, { setOpen, open, isOpen, dismissVoice }) {
  function close() {
    field.focus({ preventScroll: true });
    setOpen(false);
  }

  field.addEventListener('focus', open);
  field.addEventListener('click', open);
  root.querySelector('.scene-search__suggestions').addEventListener('pointerdown', event => {
    if (event.button === 0) event.preventDefault();
  });
  root.addEventListener('focusout', event => {
    if (!root.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener('pointerdown', event => {
    if (event.defaultPrevented && (hintsSwitch.contains(event.target) || searchFilterLabel.contains(event.target))) return;
    if (!root.contains(event.target) && isOpen()) setOpen(false);
  });
  root.querySelector('.scene-search__close').addEventListener('click', () => {
    clearSearchQuery(field);
    close();
  });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !isOpen()) return;
    event.preventDefault();
    if (!dismissVoice?.()) close();
  });
}

bindSearchPopup(search, searchField, {
  setOpen: setSearchOpen,
  open: openSearchSuggestions,
  isOpen: () => search.hasAttribute('data-open') || searchVoice.isOpen(),
  dismissVoice: searchVoice.dismiss
});


const directorySearch = stage.querySelector('.scene-search--directory');
const directoryField = directorySearch.querySelector('.scene-search-directory-field');
const directoryOpenElements = directorySearch.querySelectorAll(
  '.scene-search__close, .scene-search__suggestions'
);
const directorySuggestions = directorySearch.querySelector('.scene-search__suggestions-crop');
const directoryEmpty = directorySearch.querySelector('.scene-search__empty');
const directoryResults = directorySearch.querySelector('.scene-search-directory-results');
let directoryHasVoiceResults = false;
const directoryVoice = bindSearchVoice(directorySearch, directoryField, {
  id: 'search-directory-voice-window',
  label: 'Окно голосового ввода в поиск торгов. Только текст',
  transcript: 'поставка бензина',
  mount: directorySearch,
  onConfirm(query) {
    directoryHasVoiceResults = directoryField.value === query;
    updateDirectoryQueryState();
    setDirectorySearchOpen(true);
  }
});

function setDirectorySearchOpen(open) {
  if (!open) directoryVoice.close();
  setSearchPopupState(directorySearch, directoryField, directoryOpenElements, open);
}

bindSearchPopup(directorySearch, directoryField, {
  setOpen: setDirectorySearchOpen,
  open: () => {
    if (!directoryVoice.isOpen()) setDirectorySearchOpen(true);
  },
  isOpen: () => directorySearch.hasAttribute('data-open') || directoryVoice.isOpen(),
  dismissVoice: directoryVoice.dismiss
});
function updateDirectoryQueryState() {
  const hasText = directoryField.value.length > 0;
  directorySuggestions.hidden = hasText;
  directoryResults.hidden = !directoryHasVoiceResults;
  directoryEmpty.hidden = !hasText || directoryHasVoiceResults;
}

directoryField.addEventListener('input', () => {
  directoryHasVoiceResults = false;
  updateDirectoryQueryState();
  if (directoryField.value) setDirectorySearchOpen(true);
});
directorySearch.querySelector('.scene-search__clear').addEventListener('click', () => {
  directoryField.focus({ preventScroll: true });
  clearSearchQuery(directoryField);
});
const taskBody = stage.querySelector('.scene-background__task-body');
const messagesBody = stage.querySelector('.scene-background__messages-body');
const longMessagesBody = stage.querySelector('.scene-background__messages-long-body');
const messagesRestart = messagesComposer.querySelector('.messages-restart-tip');
const messagesMicrophone = stage.querySelector('.messages-microphone');
const messagesVoiceDraft = stage.querySelector('.messages-voice-draft');
const messagesSend = stage.querySelector('.messages-send');
const messagesHistory = stage.querySelector(':scope > .messages-history');
const longMessagesHistory = stage.querySelector('.messages-history--long');
const sentVoiceTemplate = document.getElementById('messages-sent-voice').content;
const sentTextTemplate = document.getElementById('messages-sent-text').content;
const messagesDrafts = new Map();
let messagesProcessingTimeout;
const inputFieldBody = stage.querySelector('.scene-background__input-field-body');
const inputFieldEditor = stage.querySelector('.scene-input-editor');
const inputField = inputFieldEditor.querySelector('.scene-input-field');
const inputFieldDismiss = inputFieldWindow.querySelector('.voice-window__dismiss');
const inputFieldTranscript = inputFieldWindow.querySelector('.voice-window__text');
const inputFieldRecording = bindVoiceRecording(inputFieldWindow, inputField, {
  text: inputFieldTranscript.textContent.trim()
});
let inputFieldProcessingTimeout;
let inputFieldCapturedText = '';
let inputFieldWidth;

function resizeInputField() {
  if (inputFieldEditor.hidden) return;
  resizeTextArea(inputField);
  inputFieldWidth = inputField.offsetWidth;
  stage.style.setProperty('--scene-input-field-height', `${inputFieldEditor.offsetHeight}px`);
}

function openInputFieldWindow() {
  if (!inputFieldWindow.hidden) return;
  inputFieldRecording.start();
  inputFieldWindow.hidden = false;
  inputFieldDismiss.focus({ preventScroll: true });
}

function closeInputFieldWindow() {
  clearTimeout(inputFieldProcessingTimeout);
  inputFieldRecording.close();
  inputFieldWindow.hidden = true;
  inputFieldWindow.removeAttribute('data-processing');
}

function finishInputFieldProcessing(text) {
  closeInputFieldWindow();
  writeInsertion(inputField, text);
  resizeInputField();
  inputField.focus({ preventScroll: true });
}

inputFieldWindow.querySelector('.voice-window__toolbar').prepend(processingControls.cloneNode(true));
inputFieldWindow.querySelector('.voice-window__skip').addEventListener('click', () => {
  finishInputFieldProcessing(inputFieldCapturedText);
});
inputFieldWindow.querySelector('.voice-window__input-confirm').addEventListener('click', () => {
  inputFieldRecording.stop();
  inputFieldCapturedText = inputFieldTranscript.classList.contains('voice-window__text--placeholder')
    ? ''
    : inputFieldTranscript.textContent;
  const text = inputFieldCapturedText;
  const processed = text ? text[0].toUpperCase() + text.slice(1) + '.' : '';
  inputFieldProcessingTimeout = startVoiceProcessing(inputFieldWindow, finishInputFieldProcessing, processed);
});

inputField.addEventListener('input', resizeInputField);
inputFieldEditor.querySelector('.scene-input-microphone').addEventListener('click', openInputFieldWindow);
inputFieldDismiss.addEventListener('click', () => {
  closeInputFieldWindow();
  inputField.focus({ preventScroll: true });
});

document.addEventListener('keydown', event => {
  if (stage.inert || !event.ctrlKey || !event.shiftKey ||
      event.altKey || event.metaKey || event.code !== 'KeyC') return;

  switch (stage.dataset.location) {
    case 'tasks':
      event.preventDefault();
      openUnifiedWindow(taskTarget);
      break;
    case 'messages':
    case 'messages-long':
      event.preventDefault();
      if (messagesWindow.hidden) messagesMicrophone.click();
      break;
    case 'sabydoc':
      event.preventDefault();
      if (sabydocVoiceWindow.hidden) {
        sabydocFrame.contentWindow.postMessage({ type: 'sabydoc-voice-request' }, sabydocOrigin);
      }
      break;
    case 'input-field':
      event.preventDefault();
      openInputFieldWindow();
      break;
  }
});

function updateMessagesSend() {
  messagesSend.disabled = messagesSend.hidden || (messagesVoiceDraft.hidden && !messagesEditor.value.trim());
}

function setMessagesWindowOpen(open) {
  const audio = messagesAudio.get(stage.dataset.location);
  const hasMessagesAudio = audio?.clips.length > 0;
  const hideScene = !audio;
  messagesWindow.hidden = !open;
  messagesHistory.hidden = messagesBody.hidden || !messagesHistory.childElementCount;
  const history = stage.dataset.location === 'messages-long' ? longMessagesHistory : messagesHistory;
  messagesRestart.hidden = open || hideScene || !history.childElementCount;
  messagesVoiceDraft.hidden = hideScene || !hasMessagesAudio;
  messagesComposer.hidden = hideScene;
  if (hideScene) stage.style.removeProperty('--messages-long-composer-growth');
  messagesComposer.inert = open;
  messagesMicrophone.hidden = hideScene || open;
  messagesMicrophone.setAttribute('aria-expanded', String(open));
  messagesSend.hidden = hideScene;
  messagesSend.inert = open;
  updateMessagesSend();
}

function closeMessagesWindow() {
  clearTimeout(messagesProcessingTimeout);
  messagesRecording.close();
  messagesReaction.reset();
  messagesWindow.removeAttribute('data-processing');
  setMessagesWindowOpen(false);
}

function finishMessagesProcessing(text) {
  const restoreFocus = messagesWindow.contains(document.activeElement);
  closeMessagesWindow();
  writeInsertion(messageTarget, text);
  resizeMessagesEditor();
  if (restoreFocus) messageTarget.focus({ preventScroll: true });
}

function insertMessagesText() {
  messagesReaction.close();
  messagesRecording.stop();
  messagesProcessingTimeout = startVoiceProcessing(messagesWindow, finishMessagesProcessing);
}

function createMessageClip(draft) {
  const count = draft.clips.length;
  const id = draft.host.dataset.messageAudio + '-audio' + (count ? '-' + count : '');
  const after = afterAudioTemplate.content.firstElementChild.cloneNode(true);
  const clip = mountDemoAudio(draft.host, id, () => removeMessageClip(draft, clip));
  clip.after = after;
  clip.widget.addEventListener('focusin', () => { messageTarget = after; });
  return clip;
}

// Reuse mounted controls and their document-level selection and reaction listeners.
function releaseMessageClip(draft, clip) {
  clip.clear();
  clip.widget.remove();
  clip.after.remove();
  clip.after.value = '';
  draft.spare.push(clip);
}

function clearMessageClips(draft) {
  for (const clip of draft.clips) releaseMessageClip(draft, clip);
  draft.clips.length = 0;
  messageTarget = messagesEditor;
}

function insertMessagesAudio() {
  const draft = messagesAudio.get(stage.dataset.location);
  const index = draft.clips.findIndex(clip => clip.after === messageTarget) + 1;
  const clip = draft.spare.pop() ?? createMessageClip(draft);
  const splitAt = messageTarget.selectionStart;
  const before = messageTarget.value.slice(0, splitAt);
  clip.lineBreak = before.endsWith('\n') ? '\n' : '';
  clip.after.value = messageTarget.value.slice(splitAt);
  clip.after.setSelectionRange(0, 0);
  messageTarget.value = before.slice(0, splitAt - clip.lineBreak.length);
  draft.host.insertBefore(clip.widget, draft.clips[index]?.widget ?? null);
  clip.widget.after(clip.after);
  draft.clips.splice(index, 0, clip);
  clip.show(messagesReaction.getSelection());
  closeMessagesWindow();
  resizeMessagesEditor();
  clip.widget.focus({ preventScroll: true });
}

function removeMessageClip(draft, clip) {
  const index = draft.clips.indexOf(clip);
  const field = draft.clips[index - 1]?.after ?? messagesEditor;
  const before = field.value + clip.lineBreak;
  field.value = before + clip.after.value;
  field.setSelectionRange(before.length, before.length);
  draft.clips.splice(index, 1);
  releaseMessageClip(draft, clip);
  closeMessagesWindow();
  field.focus({ preventScroll: true });
  resizeMessagesEditor();
}

function appendSentMessage(history, message) {
  const now = new Date();
  const day = now.toDateString();
  if (history.dataset.day !== day) {
    const date = document.createElement('time');
    date.className = 'messages-history__date';
    date.dateTime = now.toISOString();
    date.textContent = now.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
    history.append(date);
    history.dataset.day = day;
  }

  const time = message.querySelector('.messages-sent__time');
  time.dateTime = now.toISOString();
  time.textContent = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (history === longMessagesHistory) lastMessageObserver.disconnect();
  history.append(message);
  history.hidden = false;
  if (history === messagesHistory) {
    stage.style.setProperty('--messages-composer-offset', `${history.offsetHeight}px`);
  }
  history.scrollTop = history.scrollHeight;
  if (history === longMessagesHistory) lastMessageObserver.observe(message);
}

function sendMessagesDraft() {
  if (messagesSend.hidden || messagesSend.disabled || messagesSend.inert) return;
  const history = stage.dataset.location === 'messages-long' ? longMessagesHistory : messagesHistory;
  if (!messagesVoiceDraft.hidden) {
    sendMessagesVoiceDraft(history);
    return;
  }

  const message = sentTextTemplate.firstElementChild.cloneNode(true);
  message.querySelector('.messages-sent__text').textContent = messagesEditor.value.trim();
  appendSentMessage(history, message);
  messagesEditor.value = '';
  closeMessagesWindow();
  resizeMessagesEditor();
  messagesEditor.focus({ preventScroll: true });
}

function sendMessagesVoiceDraft(history) {
  const message = sentVoiceTemplate.firstElementChild.cloneNode(true);
  const draft = messagesAudio.get(stage.dataset.location);
  const audioTemplate = message.querySelector('.messages-sent__audio');
  audioTemplate.remove();
  const time = message.querySelector('.messages-sent__time');

  function appendText(text) {
    if (!text.trim()) return;
    const block = document.createElement('div');
    block.className = 'messages-sent__text';
    block.textContent = text;
    time.before(block);
  }

  appendText(messagesEditor.value.trimStart());
  for (const clip of draft.clips) {
    const audio = audioTemplate.cloneNode(true);
    audio.querySelector('.editor-audio__transcript').textContent = processedText;
    bindTranscriptExpansion(audio, audio.querySelector('.editor-audio__more'));
    const emoji = clip.getReaction();
    if (emoji) {
      audio.setAttribute('data-has-reaction', '');
      const sentEmoji = audio.querySelector('.messages-sent__emoji');
      sentEmoji.textContent = emoji;
      sentEmoji.hidden = false;
    }
    time.before(audio);
    appendText(clip === draft.clips.at(-1) ? clip.after.value.trimEnd() : clip.after.value);
  }
  appendSentMessage(history, message);
  clearMessageClips(draft);
  messagesEditor.value = '';
  closeMessagesWindow();
  resizeMessagesEditor();
  messagesEditor.focus({ preventScroll: true });
}

const selectMessagesOutput = bindVoiceInsertion(messagesWindow, insertMessagesText, insertMessagesAudio);
messagesSend.addEventListener('click', sendMessagesDraft);
messagesRestart.addEventListener('click', () => {
  const location = stage.dataset.location;
  const history = location === 'messages-long' ? longMessagesHistory : messagesHistory;
  if (history === longMessagesHistory) lastMessageObserver.disconnect();
  history.replaceChildren();
  history.hidden = true;
  delete history.dataset.day;
  if (history === messagesHistory) stage.style.removeProperty('--messages-composer-offset');

  applyEditorText(location, true);
});
messagesComposer.addEventListener('focusin', event => {
  if (event.target.matches('.messages-editor')) messageTarget = event.target;
});
messagesComposer.addEventListener('input', resizeMessagesEditor);
function dismissMessagesWindow() {
  closeMessagesWindow();
  messagesMicrophone.focus({ preventScroll: true });
}

messagesDismiss.addEventListener('click', dismissMessagesWindow);
messagesWindow.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  dismissMessagesWindow();
});
messagesMicrophone.addEventListener('click', () => {
  const isLongConversation = !longMessagesBody.hidden;
  const { paddingLeft, lineHeight } = getComputedStyle(messageTarget);
  const textLeft = messagesComposer.offsetLeft + messageTarget.offsetLeft + messageTarget.clientLeft + parseFloat(paddingLeft);
  messagesWindow.style.setProperty('--voice-target-left', `${textLeft}px`);
  const editorTop = messagesComposer.offsetTop + messageTarget.offsetTop;
  const lineBottom = editorTop + getTextAreaLineBottom(messageTarget);

  if (isLongConversation) {
    messagesWindow.style.removeProperty('top');
    const lineTop = Math.max(editorTop, lineBottom - parseFloat(lineHeight));
    messagesWindow.style.bottom = `${stage.clientHeight - lineTop + 4}px`;
  } else {
    messagesWindow.style.removeProperty('bottom');
    messagesWindow.style.top = `${lineBottom}px`;
  }
  selectMessagesOutput('text');
  selectUnifiedVariant();
  messagesRecording.start();
  setMessagesWindowOpen(true);
  messagesDismiss.focus({ preventScroll: true });
});
messagesToolbar.prepend(processingControls.cloneNode(true));
messagesWindow.querySelector('.voice-window__skip').addEventListener('click', () => finishMessagesProcessing(rawText));
messagesWindow.querySelector('.voice-window__input-confirm').addEventListener('click', insertMessagesText);

function selectLocation() {
  const location = stage.dataset.mode === 'states'
    ? 'states'
    : locationGroup.querySelector('input[name="demo-location"]:checked').value;
  const previousLocation = stage.dataset.location;
  const showTasks = location === 'tasks';
  const showSabydoc = location === 'sabydoc';
  if (!showSabydoc) closeSabydocVoice();
  const showMessages = location === 'messages';
  const showLongMessages = location === 'messages-long';
  const showInputField = location === 'input-field';
  const showSearchStandard = location === 'search-standard';
  if (!showSearchStandard) standardVoice.close();
  const showSearchAutocomplete = location === 'search-autocomplete';
  const showSearchDirectory = location === 'search-directory';
  if (!showSearchAutocomplete) setSearchOpen(false);
  if (!showSearchDirectory) setDirectorySearchOpen(false);
  const showMessagesComposer = showMessages || showLongMessages;
  const showEditorOptions = showTasks || showSabydoc || showMessagesComposer;
  const showPlaceholder = !showEditorOptions && !showInputField &&
    !showSearchStandard && !showSearchAutocomplete && !showSearchDirectory;
  if (previousLocation !== location && (previousLocation === 'messages' || previousLocation === 'messages-long')) {
    const { value, selectionStart, selectionEnd, selectionDirection, scrollTop } = messagesEditor;
    messagesDrafts.set(previousLocation, { target: messageTarget, value, selectionStart, selectionEnd, selectionDirection, scrollTop });
  }
  stage.dataset.location = location;
  stage.toggleAttribute('data-placeholder', showPlaceholder);
  stagePlaceholder.textContent = showPlaceholder && location !== 'states' ? 'Макет готовится' : '';
  sabydocFrame.hidden = !showSabydoc;
  if (showSabydoc && !sabydocFrame.hasAttribute('src')) sabydocFrame.src = sabydocFrame.dataset.src;
  taskBody.hidden = !showTasks;
  messagesBody.hidden = !showMessages;
  longMessagesBody.hidden = !showLongMessages;
  for (const [audioLocation, { host }] of messagesAudio) host.hidden = audioLocation !== location;
  const draft = messagesDrafts.get(location);
  if (showMessagesComposer && previousLocation !== location) {
    messagesEditor.value = draft?.value ?? '';
    messageTarget = draft?.target ?? messagesEditor;
  }
  inputFieldBody.hidden = !showInputField;
  inputFieldEditor.hidden = !showInputField;
  closeInputFieldWindow();
  resizeInputField();
  closeMessagesWindow();
  if (showMessagesComposer && previousLocation !== location) {
    if (!messagesComposer.hidden) resizeMessagesEditor();
    if (draft) {
      messagesEditor.setSelectionRange(draft.selectionStart, draft.selectionEnd, draft.selectionDirection);
      messagesEditor.scrollTop = draft.scrollTop;
    }
  }
  editorTextSwitch.closest('label').hidden = !showEditorOptions;
  if (showEditorOptions && (isMaximum() || appliedEditorText[location] !== editorTextSwitch.checked)) {
    applyEditorText(location);
  }

  if (!showTasks) {
    closeUnifiedWindow();
  } else {
    resizeDescription();
  }
  if (showInputField) inputField.focus({ preventScroll: true });
}

panelTop.addEventListener('change', event => {
  if (event.target.name !== 'demo-mode') return;
  stage.dataset.mode = event.target.value;
  locationGroup.hidden = event.target.value === 'maximum';
  if (event.target.value === 'states') {
    locationGroup.querySelector('input[name="demo-location"]:checked').checked = false;
  } else {
    locationGroup.querySelector('input[value="tasks"]').checked = true;
  }
  closeUnifiedWindow();
  selectLocation();
  if (isMaximum()) openUnifiedWindow(dictationTranscript, true);
});

locationGroup.addEventListener('change', event => {
  if (event.target.name !== 'demo-location') return;
  standardMode.checked = true;
  stage.dataset.mode = standardMode.value;
  selectLocation();
  if (event.target.value === 'messages-long') {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
  }
});
selectLocation();
if (stage.dataset.location === 'tasks') dictationTranscript.focus({ preventScroll: true });
document.fonts.ready.then(resizeDescription);
document.fonts.ready.then(resizeInputField);
const inputFieldResize = new ResizeObserver(() => {
  if (!inputFieldEditor.hidden && inputField.offsetWidth !== inputFieldWidth) {
    requestAnimationFrame(resizeInputField);
  }
});
inputFieldResize.observe(inputField);
const audioLayoutResize = new ResizeObserver(() => {
  if (taskClips.length) resizeDescription();
});

function alignMessagesRestart() {
  const last = longMessagesHistory.lastElementChild;
  if (!last || stage.dataset.location !== 'messages-long' || messagesComposer.hidden) return;
  const composer = messagesComposer.getBoundingClientRect();
  const scale = composer.width / messagesComposer.offsetWidth;
  if (scale) messagesRestart.style.setProperty('--last-message-top', `${(last.getBoundingClientRect().top - composer.top) / scale}px`);
}

const lastMessageObserver = new ResizeObserver(alignMessagesRestart);
longMessagesHistory.addEventListener('scroll', alignMessagesRestart);
new ResizeObserver(() => {
  resizeLongMessagesComposer();
  alignMessagesRestart();
}).observe(messagesComposer);
new ResizeObserver(() => {
  if (!messagesHistory.hidden) stage.style.setProperty('--messages-composer-offset', `${messagesHistory.offsetHeight}px`);
}).observe(messagesHistory);
new ResizeObserver(() => {
  longMessagesHistory.parentElement.style.setProperty('--messages-long-sent-height', `${longMessagesHistory.offsetHeight}px`);
}).observe(longMessagesHistory);

function writeInsertion(field, text) {
  const { value, selectionStart, selectionEnd } = field;
  const before = value.slice(0, selectionStart);
  const after = value.slice(selectionEnd);
  const replaceSelection = selectionStart !== selectionEnd && field.matches('.dictation-transcript, .messages-editor');
  const prefix = text && !replaceSelection && /\S$/.test(before) ? ' ' : '';
  const suffix = text && !replaceSelection && /^\S/.test(after) ? ' ' : '';
  field.value = text ? before + prefix + text + suffix + after : value;
  const caret = selectionStart + prefix.length + text.length;
  field.setSelectionRange(caret, text ? caret : selectionEnd);
}

// Keep the editor selection intact while the floating microphone is pressed.
(() => {
  const toolbar = document.createElement('div');
  toolbar.className = 'tb tb--style-info editor-toolbar';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Редактирование текста');
  toolbar.hidden = true;
  stage.append(toolbar);

  function button(label, content, active = false) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'tb__btn';
    item.disabled = !active;
    item.setAttribute('aria-label', label);
    item.innerHTML = content;
    toolbar.append(item);
    return item;
  }
  function icon(label, glyph, active) {
    return button(label, '<span class="tb__icon" aria-hidden="true">' + glyph + '</span>', active);
  }
  function separator() {
    const line = document.createElement('span');
    line.className = 'tb__sep';
    toolbar.append(line);
  }

  button('Стиль текста', '<span class="tb__caption">Текст</span><span class="tb__arrow"></span>');
  separator();
  icon('Свойства текста', '\ue764');
  separator();
  const taskItems = [...toolbar.children];
  icon('Жирный', '\ue6c3');
  icon('Курсив', '\ue6c6');
  icon('Подчёркнутый', '\ue6ce');
  icon('Зачёркнутый', '\ue6cb');
  separator();
  button('Цвет текста', '<img src="assets/voice-toolbar/text-color.svg" alt="">');
  button('Цвет выделения', '<img src="assets/voice-toolbar/highlight.svg" alt="">');
  separator();
  icon('Ссылка', '\ue6a7');
  const mic = icon('Голосовой ввод', '\ue9b1', true);
  icon('Ещё', '\ueab4');

  let target;
  let lineBeforePress;
  function focusedLine(field) {
    if (field !== document.activeElement || !field.matches('.dictation-transcript, .messages-editor') ||
        field.selectionStart !== field.selectionEnd) return null;
    const caret = field.selectionStart;
    return caret ? field.value.lastIndexOf('\n', caret - 1) + 1 : 0;
  }
  let dragging = false;
  const hide = () => { toolbar.hidden = true; };
  function show(field, sameLineClick) {
    if (!field.matches('.dictation-transcript, .messages-editor') ||
        field !== document.activeElement || !voiceWindow.hidden || !messagesWindow.hidden ||
        (field.selectionStart === field.selectionEnd && !sameLineClick)) {
      hide();
      return;
    }
    target = field;
    const task = field.matches('.dictation-transcript');
    for (const item of taskItems) item.hidden = !task;
    toolbar.hidden = false;
    const scene = stage.getBoundingClientRect();
    const box = field.getBoundingClientRect();
    const caret = textAreaCaretPosition(field);
    const x = (box.left - scene.left) * stage.offsetWidth / scene.width + caret.left;
    const bottom = (box.top - scene.top) * stage.offsetHeight / scene.height + caret.bottom;
    const y = bottom - parseFloat(getComputedStyle(field).lineHeight) - toolbar.offsetHeight - 8;
    toolbar.style.left = Math.max(8, Math.min(x - toolbar.offsetWidth / 2, stage.offsetWidth - toolbar.offsetWidth - 8)) + 'px';
    toolbar.style.top = (y >= 8 ? y : bottom + 8) + 'px';
  }

  toolbar.addEventListener('mousedown', event => event.preventDefault());
  mic.addEventListener('click', () => {
    hide();
    if (target.matches('.messages-editor')) {
      messageTarget = target;
      messagesMicrophone.click();
    } else openUnifiedWindow(target);
  });
  document.addEventListener('pointerdown', event => {
    if (toolbar.contains(event.target)) return;
    lineBeforePress = toolbar.hidden ? focusedLine(event.target) : null;
    dragging = true;
    hide();
  }, true);
  document.addEventListener('pointerup', () => {
    if (dragging) show(document.activeElement, false);
    dragging = false;
  });
  document.addEventListener('pointercancel', () => { dragging = false; });
  stage.addEventListener('click', event => {
    const field = event.target;
    if (!field.matches('.dictation-transcript, .messages-editor')) return;
    show(field, lineBeforePress != null && lineBeforePress === focusedLine(field));
    lineBeforePress = null;
  });
  stage.addEventListener('select', event => {
    if (!dragging && event.target.selectionStart !== event.target.selectionEnd) show(event.target, false);
  });
  stage.addEventListener('input', hide);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' && !toolbar.contains(event.target)) hide();
    if (event.key === 'Escape') hide();
  });
  document.addEventListener('focusin', event => {
    if (event.target !== target && !toolbar.contains(event.target)) hide();
  });
  stage.addEventListener('scroll', hide, true);
})();
