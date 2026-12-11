const canvas = document.getElementById('demo-canvas');
const stage = document.getElementById('demo-stage');

const voiceWindow = stage.querySelector('.voice-window--tasks');
const voiceToolbar = stage.querySelector('#voice-toolbar');
const unifiedMicrophone = voiceToolbar.querySelector('.voice-toolbar__microphone');
const dictationTranscript = document.getElementById('dictation-transcript');
const messagesWindow = stage.querySelector('.voice-window--messages');
const messagesComposer = stage.querySelector('.messages-composer');
const messagesEditor = messagesComposer.querySelector('.messages-editor');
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
const sabydocFrame = stage.querySelector('.demo-stage__sabydoc');
const sabydocOrigin = location.protocol === 'file:' ? '*' : location.origin;
const sabydocMessageOrigin = location.protocol === 'file:' ? 'null' : location.origin;

const processingDuration = 2000;
const recordingDuration = 12000;
const recordingSampleInterval = 80;
stage.style.setProperty('--dictation-processing-duration', `${processingDuration}ms`);
let unifiedProcessingTimeout;

function createRecordingTranscriptRenderer(transcript, text, duration) {
  const words = text.split(/\s+/);
  const transcriptDuration = duration / 1.5;
  let displayedWords = -1;

  return elapsed => {
    const wordCount = Math.floor(Math.min(elapsed / transcriptDuration, 1) * words.length);
    if (wordCount === displayedWords) return;
    transcript.textContent = wordCount ? words.slice(0, wordCount).join(' ') : 'Здесь появится текст';
    transcript.classList.toggle('voice-window__text--placeholder', wordCount === 0);
    displayedWords = wordCount;
  };
}

function bindVoiceRecording(panel, field, { text = rawText, duration = recordingDuration } = {}) {
  const pauseButton = panel.querySelector('[data-unified-pause]');
  const timer = panel.querySelector('.voice-window__timer');
  const bars = panel.querySelector('.voice-window__waveform').children;
  const transcript = panel.querySelector('.voice-window__text');
  const getLineBottom = field instanceof HTMLTextAreaElement
    ? field => getTextAreaLineBottom(field, false)
    : undefined;
  const placeholder = field && bindRecordingPlaceholder(field, stage, getLineBottom);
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

  function start() {
    close();
    placeholder?.show();
    setPaused(false);
    const renderTranscript = createRecordingTranscriptRenderer(transcript, text, duration);
    let startedAt = performance.now();
    let recordedTime = 0;
    let displayedSeconds = -1;

    panel.setAttribute('data-recording-preview', '');
    for (const bar of bars) bar.style.removeProperty('--recording-height');

    function render(elapsed) {
      const seconds = Math.floor(elapsed / 1000);
      if (seconds !== displayedSeconds) {
        timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        timer.dateTime = `PT${seconds}S`;
        displayedSeconds = seconds;
      }

      renderTranscript(elapsed);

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

    render(0);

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

    interval = setInterval(update, recordingSampleInterval);
  }

  pauseButton.addEventListener('click', () => togglePause?.());
  pauseButton.before(document.getElementById('voice-paused-play').content.cloneNode(true));
  panel.querySelector('[data-unified-restart]').addEventListener('click', start);
  return { start, stop, close };
}

const taskRecording = bindVoiceRecording(voiceWindow, dictationTranscript);
const messagesRecording = bindVoiceRecording(messagesWindow, messagesEditor);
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
  const emojiIcon = emojiCommand.querySelector('img');
  for (const command of menu.querySelectorAll('[data-audio-command]:not([data-audio-command="emoji"])')) {
    command.setAttribute('aria-disabled', 'true');
  }
  document.body.append(menu);

  let context;

  function close(restoreFocus = false) {
    const widget = context?.widget;
    context = undefined;
    menu.hidden = true;
    if (restoreFocus) widget?.focus({ preventScroll: true });
  }

  emojiCommand.addEventListener('click', () => {
    const current = context;
    if (!current) return;
    const referenceRect = emojiIcon.getBoundingClientRect();
    close();
    current.reaction.open(referenceRect);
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

  function open(event, widget, reaction) {
    context = { widget, reaction };
    menu.hidden = false;
    const edge = 8;
    const left = Math.max(edge, Math.min(event.clientX, window.innerWidth - menu.offsetWidth - edge));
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

function mountDemoAudio(host, id, remove, { withContextMenu = false } = {}) {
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

  if (withContextMenu) {
    widget.addEventListener('contextmenu', event => {
      if (event.target.closest('.reaction-picker, .emoji-panel')) return;
      event.preventDefault();
      reaction.close();
      select();
      audioWidgetMenu.open(event, widget, reaction);
    });
  }

  function setExpanded(expanded) {
    widget.toggleAttribute('data-transcript-expanded', expanded);
    more.setAttribute('aria-expanded', String(expanded));
    more.setAttribute('aria-label', expanded ? 'Свернуть расшифровку' : 'Развернуть расшифровку');
  }

  more.addEventListener('click', () => setExpanded(!widget.hasAttribute('data-transcript-expanded')));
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

  function show(emoji = null) {
    clear();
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

const taskAudio = mountDemoAudio(editorAudioPanel, 'editor-audio', removeUnifiedAudio, { withContextMenu: true });
const messagesAudioClearTemplate = document.getElementById('messages-voice-draft-clear');
const messagesAudio = new Map(
  Array.from(stage.querySelectorAll('[data-message-audio]'), host => {
    const location = host.dataset.messageAudio;
    const audio = mountDemoAudio(host, `${location}-audio`, closeMessagesVoiceDraft);
    const clearButton = messagesAudioClearTemplate.content.firstElementChild.cloneNode(true);
    clearButton.addEventListener('click', closeMessagesVoiceDraft);
    audio.widget.querySelector('.editor-audio__controls').prepend(clearButton);
    return [location, audio];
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

function openUnifiedWindow() {
  if (!voiceWindow.hidden) return;
  selectTaskOutput('text');
  taskRecording.start();
  voiceWindow.style.top = `${dictationTranscript.offsetTop + getTextAreaLineBottom(dictationTranscript)}px`;
  setUnifiedWindowOpen(true);
  voiceWindow.focus({ preventScroll: true });
}

function dismissUnifiedWindow() {
  closeUnifiedWindow();
  dictationTranscript.focus({ preventScroll: true });
}

function hideUnifiedAudio() {
  taskAudio.clear();
  dictationTranscript.hidden = false;
  joinDescription();
}

function removeUnifiedAudio() {
  hideUnifiedAudio();
  resizeDescription();
  unifiedMicrophone.focus({ preventScroll: true });
}

function finishUnifiedProcessing(text) {
  const restoreFocus = voiceWindow.contains(document.activeElement);
  closeUnifiedWindow();
  writeInsertion(dictationTranscript, text);
  resizeDescription();
  if (restoreFocus) dictationTranscript.focus({ preventScroll: true });
}

function insertUnifiedText() {
  taskReaction.close();
  taskRecording.stop();
  for (const input of previewInputs) input.disabled = true;
  unifiedProcessingTimeout = startVoiceProcessing(voiceWindow, finishUnifiedProcessing);
}

function insertUnifiedAudio() {
  const emoji = taskReaction.getSelection();
  closeUnifiedWindow();
  if (dictationTranscript.value) splitDescription();
  else dictationTranscript.hidden = true;
  taskAudio.show(emoji);
  resizeDescription();
  taskAudio.widget.focus({ preventScroll: true });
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
voiceWindow.querySelector('.voice-window__skip').addEventListener('click', () => finishUnifiedProcessing(rawText));

const selectTaskOutput = bindVoiceInsertion(voiceWindow, insertUnifiedText, insertUnifiedAudio);

const waveformPeaks = {
  7: 4, 8: 20, 9: 20, 10: 14, 11: 10, 12: 4,
  22: 10, 23: 10, 35: 14, 36: 10, 37: 20, 38: 14,
  51: 14, 52: 14, 53: 20, 54: 20, 55: 10, 56: 4,
  80: 10, 81: 10, 82: 10, 113: 4, 114: 4, 115: 20,
  116: 20, 117: 14, 164: 4, 165: 20, 166: 14, 167: 10, 168: 4
};
for (const waveform of stage.querySelectorAll('.voice-window__waveform')) {
  const bars = Array.from({ length: 209 }, (_, index) => {
    const bar = document.createElement('span');
    bar.style.setProperty('--waveform-height', `${waveformPeaks[index] ?? 2}px`);
    return bar;
  });
  waveform.append(...bars);
}

const team = [
  {
    label: 'Дизайн',
    name: 'Першина Мария',
    icon: 'design',
    links: [
      {
        title: 'Поручение',
        href: 'https://online.sbis.ru/opendoc.html?guid=01a061f0-b497-7d83-9087-1b2947bce022&client=3'
      }
    ]
  },
  { label: 'Разработка', name: 'Киямов Тимур', icon: 'development' }
];

const frame = DemoFrame.mount({
  stage,
  viewport: canvas,
  headHeight: 100 + 16,
  gap: 10,
  panelWidth: 280,
  head: {
    title: 'Голосовой ввод',
    version: '27.хххх',
    status: 'Устный ок 20.11.26',
    href: 'http://axure.tensor.ru/StandardsV8/guidelines.html'
  },
  devices: [
    { id: 'monitor', icon: 'monitor', label: 'Монитор', size: '1600х900', name: 'монитор' }
  ],
  links: [{ title: 'Эксперименты', href: './experiments/index.html' }],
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
const scenarioCard = document.createElement('div');
scenarioCard.className = 'df-card df-card--scen';
const panelOptions = document.getElementById('demo-panel-options-template').content.cloneNode(true);
const hintsSwitch = panelOptions.querySelector('.demo-hints-switch');
frame.panel.querySelector('.df-devices').append(hintsSwitch);
hintsSwitch.addEventListener('pointerdown', event => {
  const focused = document.activeElement;
  if (event.button === 0 && stage.contains(focused) && focused.matches('input[type="text"], textarea')) {
    event.preventDefault();
  }
});
const editorTextSwitch = panelOptions.querySelector('#demo-editor-text');
const appliedEditorText = { tasks: false, sabydoc: false, messages: false, 'messages-long': false };
scenarioCard.append(panelOptions);
frame.panel.querySelector('.df-panel__top').append(scenarioCard);

const unifiedVariants = scenarioCard.querySelector('.demo-window-variants');
const unifiedVariantGroup = unifiedVariants.querySelector('#demo-unified-variant-options');
const unifiedVariantToggle = unifiedVariants.querySelector('.demo-window-variants__toggle');
unifiedVariantToggle.addEventListener('click', () => {
  const expanded = unifiedVariantGroup.hidden;
  unifiedVariantGroup.hidden = !expanded;
  unifiedVariantToggle.setAttribute('aria-expanded', String(expanded));
});

function selectUnifiedVariant() {
  const variant = unifiedVariantGroup.querySelector('input:checked').value;
  for (const options of insertOptions) {
    options.hidden = options.dataset.unifiedVariant !== variant || Boolean(options.closest('[data-text-only]'));
  }
}
unifiedVariantGroup.addEventListener('change', selectUnifiedVariant);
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
  const withText = editorTextSwitch.checked;
  appliedEditorText[location] = withText;

  if (location === 'sabydoc') {
    closeSabydocVoice();
    setSabydocState(focus);
    return;
  }

  const inMessages = location === 'messages' || location === 'messages-long';
  if (inMessages) {
    messagesAudio.get(location).clear();
    closeMessagesWindow();
  } else {
    closeUnifiedWindow();
    hideUnifiedAudio();
  }

  const field = inMessages ? messagesEditor : dictationTranscript;
  field.value = withText ? sampleText : '';
  const caret = withText ? sampleOpening.length : 0;
  field.setSelectionRange(caret, caret);
  if (inMessages) resizeMessagesEditor();
  else resizeDescription();
  if (focus) field.focus({ preventScroll: true });
}

editorTextSwitch.addEventListener('change', () => {
  applyEditorText(stage.dataset.location, true);
});
unifiedMicrophone.addEventListener('click', openUnifiedWindow);

frame.panel.querySelectorAll('.df-team__label').forEach((label, index) => {
  const member = team[index];
  const icon = document.createElement('img');
  icon.src = `assets/system-panel/${member.icon}.svg`;
  icon.alt = member.label;
  label.replaceChildren(icon);
});

canvas.prepend(frame.root);

const descriptionAfterAudio = document.getElementById('description-after-audio');
let inlineAudio;

function splitDescription() {
  const splitAt = dictationTranscript.selectionStart;
  const value = dictationTranscript.value;
  inlineAudio = editorAudioPanel;
  stage.classList.add('demo-stage--inline-audio');
  dictationTranscript.value = value.slice(0, splitAt);
  descriptionAfterAudio.value = value.slice(splitAt);
  descriptionAfterAudio.hidden = !descriptionAfterAudio.value;
  resizeDescription();
}

function joinDescription() {
  if (!inlineAudio) return;
  const splitAt = dictationTranscript.value.length;
  dictationTranscript.value += descriptionAfterAudio.value;
  dictationTranscript.setSelectionRange(splitAt, splitAt);
  descriptionAfterAudio.value = '';
  descriptionAfterAudio.hidden = true;
  stage.classList.remove('demo-stage--inline-audio');
  inlineAudio = undefined;
  resizeDescription();
}

function resizeTextArea(field) {
  field.style.height = '0';
  const borderHeight = field.offsetHeight - field.clientHeight;
  field.style.height = `${field.scrollHeight + borderHeight}px`;
  return field.offsetHeight;
}

function resizeMessagesEditor() {
  resizeLongMessagesComposer(resizeTextArea(messagesEditor));
  updateMessagesSend();
}

function resizeLongMessagesComposer(height) {
  if (stage.dataset.location !== 'messages-long') return;
  const minHeight = parseFloat(getComputedStyle(messagesEditor).minHeight);
  stage.style.setProperty('--messages-long-composer-growth', `${Math.max(0, height - minHeight)}px`);
}

function resizeMessagesVoiceDraft() {
  if (!messagesVoiceDraft.hidden && stage.dataset.location === 'messages-long') {
    stage.style.setProperty(
      '--messages-long-composer-growth',
      `max(0px, ${messagesVoiceDraft.offsetHeight}px + 2 * var(--messages-long-audio-inset) - var(--messages-long-controls-height))`
    );
  }
}

function getTextAreaLineBottom(field, clampToField = true) {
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
  return field.clientTop + (clampToField ? Math.min(clientHeight, Math.max(0, lineBottom)) : lineBottom);
}

function resizeDescription() {
  if (dictationTranscript.hidden || stage.dataset.location !== 'tasks') return;
  let height = resizeTextArea(dictationTranscript);
  if (inlineAudio) {
    height = dictationTranscript.value ? height : 0;
    stage.style.setProperty('--inline-audio-offset', `${height}px`);
    height += inlineAudio.offsetHeight;
    stage.style.setProperty('--after-audio-offset', `${height}px`);
    if (!descriptionAfterAudio.hidden) height += resizeTextArea(descriptionAfterAudio);
  }
  stage.style.setProperty('--dictation-editor-height', `${height}px`);
}

dictationTranscript.addEventListener('input', resizeDescription);
descriptionAfterAudio.addEventListener('input', resizeDescription);

const locationGroup = scenarioCard.querySelector('[aria-labelledby="demo-location-title"]');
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
const searchMicrophone = search.querySelector('.scene-search__microphone');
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

  const microphone = root.querySelector('.scene-search__microphone');
  const recording = bindVoiceRecording(panel, field, { text: transcript, duration: 2400 });
  const query = transcript[0].toUpperCase() + transcript.slice(1);
  panel.querySelector('.voice-window__toolbar').prepend(processingControls.cloneNode(true));
  let processingTimeout;

  function open() {
    if (!panel.hidden) return;
    panel.hidden = false;
    microphone.setAttribute('aria-expanded', 'true');
    recording.start();
    panel.focus({ preventScroll: true });
  }

  function close() {
    if (panel.hidden) return;
    clearTimeout(processingTimeout);
    recording.close();
    panel.hidden = true;
    panel.removeAttribute('data-processing');
    microphone.setAttribute('aria-expanded', 'false');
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

  microphone.addEventListener('click', open);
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
const inputFieldOptions = scenarioCard.querySelector('#demo-input-field-options');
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
const inputFieldMicrophone = inputFieldEditor.querySelector('.scene-input-microphone');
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
inputFieldOptions.querySelector('input').addEventListener('pointerdown', event => {
  if (event.button === 0 && document.activeElement === inputField) event.preventDefault();
});
inputFieldMicrophone.addEventListener('click', openInputFieldWindow);
inputFieldDismiss.addEventListener('click', () => {
  closeInputFieldWindow();
  inputField.focus({ preventScroll: true });
});

document.addEventListener('keydown', event => {
  if (stage.dataset.location !== 'input-field' || !event.ctrlKey || !event.shiftKey ||
      event.altKey || event.metaKey || event.code !== 'KeyC') return;

  event.preventDefault();
  openInputFieldWindow();
});

function updateMessagesSend() {
  messagesSend.disabled = messagesSend.hidden || (messagesVoiceDraft.hidden && !messagesEditor.value.trim());
}

function setMessagesWindowOpen(open) {
  const audio = messagesAudio.get(stage.dataset.location);
  const hasMessagesAudio = audio && !audio.widget.hidden;
  const hideScene = !audio;
  messagesWindow.hidden = !open;
  messagesHistory.hidden = messagesBody.hidden || !messagesHistory.childElementCount;
  messagesRestart.hidden = open || messagesHistory.hidden;
  messagesVoiceDraft.hidden = hideScene || !hasMessagesAudio;
  const hideComposer = hideScene || hasMessagesAudio;
  messagesComposer.hidden = hideComposer;
  if (hasMessagesAudio) resizeMessagesVoiceDraft();
  else if (hideComposer) stage.style.removeProperty('--messages-long-composer-growth');
  messagesComposer.inert = open;
  messagesMicrophone.hidden = hideComposer || open;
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
  writeInsertion(messagesEditor, text);
  resizeMessagesEditor();
  if (restoreFocus) messagesEditor.focus({ preventScroll: true });
}

function insertMessagesText() {
  messagesReaction.close();
  messagesRecording.stop();
  messagesProcessingTimeout = startVoiceProcessing(messagesWindow, finishMessagesProcessing);
}

function insertMessagesAudio() {
  const audio = messagesAudio.get(stage.dataset.location);
  audio.show(messagesReaction.getSelection());
  closeMessagesWindow();
  audio.widget.focus({ preventScroll: true });
}

function closeMessagesVoiceDraft() {
  messagesAudio.get(stage.dataset.location).clear();
  closeMessagesWindow();
  resizeMessagesEditor();
  messagesEditor.focus({ preventScroll: true });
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
  history.append(message);
  history.hidden = false;
  if (history === messagesHistory) {
    stage.style.setProperty('--messages-composer-offset', `${history.offsetHeight}px`);
  }
  history.scrollTop = history.scrollHeight;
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
  const emoji = messagesAudio.get(stage.dataset.location).getReaction();
  if (emoji) {
    const sentEmoji = message.querySelector('.messages-sent__emoji');
    sentEmoji.textContent = emoji;
    sentEmoji.hidden = false;
  }
  const transcript = message.querySelector('.messages-sent__transcript');
  transcript.append(processingSpinner.cloneNode(true));
  appendSentMessage(history, message);
  closeMessagesVoiceDraft();

  setTimeout(() => {
    if (!message.isConnected) return;
    transcript.textContent = processedText;
    message.removeAttribute('data-processing');
    message.querySelector('.messages-sent__more').hidden = false;
  }, processingDuration);
}

const selectMessagesOutput = bindVoiceInsertion(messagesWindow, insertMessagesText, insertMessagesAudio);
messagesSend.addEventListener('click', sendMessagesDraft);
messagesRestart.addEventListener('click', () => {
  messagesHistory.replaceChildren();
  delete messagesHistory.dataset.day;
  stage.style.removeProperty('--messages-composer-offset');

  closeMessagesVoiceDraft();
  applyEditorText('messages');
});
messagesEditor.addEventListener('input', resizeMessagesEditor);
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
  const { paddingLeft, lineHeight } = getComputedStyle(messagesEditor);
  const textLeft = messagesComposer.offsetLeft + messagesEditor.offsetLeft + messagesEditor.clientLeft + parseFloat(paddingLeft);
  messagesWindow.style.setProperty('--voice-target-left', `${textLeft}px`);
  const editorTop = messagesComposer.offsetTop + messagesEditor.offsetTop;
  const lineBottom = editorTop + getTextAreaLineBottom(messagesEditor);

  if (isLongConversation) {
    messagesWindow.style.removeProperty('top');
    const lineTop = Math.max(editorTop, lineBottom - parseFloat(lineHeight));
    messagesWindow.style.bottom = `${stage.clientHeight - lineTop + 4}px`;
  } else {
    messagesWindow.style.removeProperty('bottom');
    messagesWindow.style.top = `${lineBottom}px`;
  }
  messagesWindow.toggleAttribute('data-text-only', messagesEditor.value.length > 0);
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
  const location = locationGroup.querySelector('input[name="demo-location"]:checked').value;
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
    messagesDrafts.set(previousLocation, { value, selectionStart, selectionEnd, selectionDirection, scrollTop });
  }
  stage.dataset.location = location;
  stage.toggleAttribute('data-placeholder', showPlaceholder);
  stagePlaceholder.textContent = showPlaceholder ? 'Макет готовится' : '';
  sabydocFrame.hidden = !showSabydoc;
  if (showSabydoc && !sabydocFrame.hasAttribute('src')) sabydocFrame.src = sabydocFrame.dataset.src;
  taskBody.hidden = !showTasks;
  messagesBody.hidden = !showMessages;
  longMessagesBody.hidden = !showLongMessages;
  for (const [audioLocation, { host }] of messagesAudio) host.hidden = audioLocation !== location;
  const draft = messagesDrafts.get(location);
  if (showMessagesComposer && previousLocation !== location) {
    messagesEditor.value = draft?.value ?? '';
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
  inputFieldOptions.hidden = !showInputField;
  editorTextSwitch.closest('label').hidden = !showEditorOptions;
  if (showEditorOptions && appliedEditorText[location] !== editorTextSwitch.checked) {
    applyEditorText(location);
  }
  unifiedVariants.hidden = !showTasks && !showMessagesComposer;

  if (!showTasks) {
    closeUnifiedWindow();
  } else {
    resizeDescription();
  }
  if (showInputField) inputField.focus({ preventScroll: true });
}

locationGroup.addEventListener('change', event => {
  if (event.target.name !== 'demo-location') return;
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
  if (inlineAudio) resizeDescription();
});
audioLayoutResize.observe(editorAudioPanel);
new ResizeObserver(resizeMessagesVoiceDraft).observe(messagesVoiceDraft);
new ResizeObserver(() => {
  longMessagesHistory.parentElement.style.setProperty('--messages-long-sent-height', `${longMessagesHistory.offsetHeight}px`);
}).observe(longMessagesHistory);

function writeInsertion(field, text) {
  const { value, selectionStart, selectionEnd } = field;
  const before = value.slice(0, selectionStart);
  const after = value.slice(selectionEnd);
  const prefix = text && /\S$/.test(before) ? ' ' : '';
  const suffix = text && /^\S/.test(after) ? ' ' : '';
  field.value = text ? before + prefix + text + suffix + after : value;
  const caret = selectionStart + prefix.length + text.length;
  field.setSelectionRange(caret, text ? caret : selectionEnd);
}
