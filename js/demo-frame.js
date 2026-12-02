const canvas = document.getElementById('demo-canvas');
const stage = document.getElementById('demo-stage');

const voiceWindow = stage.querySelector('.voice-window--variants');
const messagesWindow = stage.querySelector('.voice-window--messages');
const messagesDismiss = messagesWindow.querySelector('.voice-window__dismiss');
const taskInsertOptions = [...voiceWindow.querySelectorAll('[data-unified-variant]')];
const messagesInsertOptions = taskInsertOptions.map(options => {
  const preview = options.cloneNode(true);
  preview.inert = true;
  for (const input of preview.querySelectorAll('.tumbler__input')) {
    input.removeAttribute('name');
  }
  return preview;
});
messagesDismiss.before(...messagesInsertOptions);
const insertOptions = [...taskInsertOptions, ...messagesInsertOptions];
const tumblerChoices = voiceWindow.querySelectorAll('.tumbler__input, .voice-window__preview-input');
const previewInputs = voiceWindow.querySelectorAll('.voice-window__preview-input');
const tumblerConfirmButtons = voiceWindow.querySelectorAll('.voice-window__tumbler-confirm');
const editorAudio = document.getElementById('editor-audio');
const processingControls = document.getElementById('voice-processing-controls').content;
const rawText = voiceWindow.querySelector('.voice-window__text').textContent.trim();
messagesWindow.querySelector('.voice-window__transcript').textContent = rawText;
const processedText = 'Нужно отрисовать объединенный механизм голосового ввода и отправки аудиосообщения. Также нужно добавить возможность голосового ввода в любое поле на сайте по шорткату';
const sampleOpening = 'Сейчас голосовой ввод работает только в БТР.';
const sampleText = `${sampleOpening} По проекту добавим возможность ввода во все поля на сайте`;
editorAudio.querySelector('.editor-audio__transcript').textContent = processedText;

const processingDuration = 2000;
stage.style.setProperty('--dictation-processing-duration', `${processingDuration}ms`);
let unifiedProcessingTimeout;
let unifiedRecordingInterval;
let toggleUnifiedRecordingPause;

function setUnifiedRecordingPaused(paused) {
  voiceWindow.toggleAttribute('data-recording-paused', paused);
  const button = voiceWindow.querySelector('[data-unified-pause]');
  button.setAttribute('aria-label', paused ? 'Продолжить' : 'Пауза');
  button.firstElementChild.textContent = paused ? '\uE9B1' : '\uE639';
}

function startUnifiedRecording() {
  clearInterval(unifiedRecordingInterval);
  setUnifiedRecordingPaused(false);
  const words = rawText.split(/\s+/);
  const duration = 12000;
  const sampleInterval = 80;
  let startedAt = performance.now();
  let recordedTime = 0;
  let displayedSeconds = -1;
  let displayedWords = -1;

  voiceWindow.setAttribute('data-recording-preview', '');
  for (const bar of voiceWindow.querySelector('.voice-window__waveform').children) {
    bar.style.removeProperty('--recording-height');
  }

  function render(elapsed) {
    const seconds = Math.floor(elapsed / 1000);
    if (seconds !== displayedSeconds) {
      const timer = voiceWindow.querySelector('.voice-window__timer');
      timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      timer.dateTime = `PT${seconds}S`;
      displayedSeconds = seconds;
    }

    const wordCount = Math.floor(elapsed / duration * words.length);
    if (wordCount !== displayedWords) {
      const transcript = voiceWindow.querySelector('.voice-window__text');
      transcript.textContent = wordCount ? words.slice(0, wordCount).join(' ') : 'Здесь появится текст';
      transcript.classList.toggle('voice-window__text--placeholder', wordCount === 0);
      displayedWords = wordCount;
    }

    const sample = Math.floor(elapsed / sampleInterval);
    const bars = voiceWindow.querySelector('.voice-window__waveform').children;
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
    if (elapsed === duration) clearInterval(unifiedRecordingInterval);
    return elapsed;
  }

  toggleUnifiedRecordingPause = () => {
    const paused = !voiceWindow.hasAttribute('data-recording-paused');
    if (paused) {
      recordedTime = update();
      clearInterval(unifiedRecordingInterval);
    } else if (recordedTime < duration) {
      startedAt = performance.now();
      unifiedRecordingInterval = setInterval(update, sampleInterval);
    }
    setUnifiedRecordingPaused(paused);
  };

  render(0);
  unifiedRecordingInterval = setInterval(update, sampleInterval);
}

function closeUnifiedWindow() {
  clearTimeout(unifiedProcessingTimeout);
  clearInterval(unifiedRecordingInterval);
  toggleUnifiedRecordingPause = undefined;
  voiceWindow.hidden = true;
  voiceWindow.removeAttribute('data-processing');
  for (const input of previewInputs) input.disabled = false;
  voiceWindow.style.removeProperty('top');
  unifiedMicrophone.setAttribute('aria-expanded', 'false');
}

function openUnifiedWindow() {
  if (unifiedMicrophone.getAttribute('aria-expanded') === 'true') return;
  selectTumblerOutput('text');
  startUnifiedRecording();
  voiceWindow.style.top = `${getDescriptionLineBottom()}px`;
  voiceWindow.hidden = false;
  unifiedMicrophone.setAttribute('aria-expanded', 'true');
  voiceWindow.focus({ preventScroll: true });
}

function dismissUnifiedWindow() {
  closeUnifiedWindow();
  dictationTranscript.focus({ preventScroll: true });
}

function removeUnifiedAudio() {
  clearEditorAudioSelection();
  editorAudio.hidden = true;
  dictationTranscript.hidden = false;
  joinDescription();
  resizeDescription();
  unifiedMicrophone.focus({ preventScroll: true });
}

function finishUnifiedProcessing(text) {
  const restoreFocus = voiceWindow.contains(document.activeElement);
  closeUnifiedWindow();
  const { value, selectionStart, selectionEnd } = dictationTranscript;
  writeInsertion({ value, selectionStart, selectionEnd }, text);
  if (restoreFocus) dictationTranscript.focus({ preventScroll: true });
}

const clearEditorAudioSelection = bindAudioWidgetSelection(
  editorAudio, removeUnifiedAudio, () => !editorAudio.hidden && !editorAudio.disabled
);
function insertUnifiedText() {
  clearInterval(unifiedRecordingInterval);
  voiceWindow.setAttribute('data-processing', '');
  for (const input of previewInputs) input.disabled = true;
  voiceWindow.querySelector('.voice-window__skip').focus({ preventScroll: true });
  unifiedProcessingTimeout = setTimeout(() => finishUnifiedProcessing(processedText), processingDuration);
}

function insertUnifiedAudio() {
  closeUnifiedWindow();
  if (dictationTranscript.value) splitDescription();
  else dictationTranscript.hidden = true;
  editorAudio.hidden = false;
  resizeDescription();
  editorAudio.focus({ preventScroll: true });
}

function selectTumblerOutput(value) {
  for (const choice of tumblerChoices) choice.checked = choice.value === value;
  for (const button of tumblerConfirmButtons) {
    button.setAttribute('aria-label', value === 'audio' ? 'Вставить аудио' : 'Вставить текст');
  }
}

voiceWindow.tabIndex = -1;
voiceWindow.querySelector('.voice-window__toolbar').prepend(processingControls.cloneNode(true));
voiceWindow.querySelector('.voice-window__dismiss').addEventListener('click', dismissUnifiedWindow);
const pauseButton = voiceWindow.querySelector('[data-unified-pause]');
pauseButton.addEventListener('click', () => toggleUnifiedRecordingPause?.());
pauseButton.before(document.getElementById('voice-paused-play').content.cloneNode(true));
voiceWindow.querySelector('[data-unified-restart]').addEventListener('click', startUnifiedRecording);
voiceWindow.querySelector('.voice-window__skip').addEventListener('click', () => finishUnifiedProcessing(rawText));

for (const button of voiceWindow.querySelectorAll('[data-insert-voice]')) {
  button.addEventListener('click', button.dataset.insertVoice === 'text' ? insertUnifiedText : insertUnifiedAudio);
}
for (const choice of tumblerChoices) {
  choice.addEventListener('change', () => selectTumblerOutput(choice.value));
}
for (const button of tumblerConfirmButtons) {
  const options = button.closest('[data-unified-variant]');
  button.addEventListener('click', () => {
    if (options.querySelector('.tumbler__input:checked').value === 'audio') {
      insertUnifiedAudio();
    } else {
      insertUnifiedText();
    }
  });
}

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
  headHeight: 100,
  head: {
    title: 'Голосовой ввод',
    version: '27.xxxx',
    status: 'Не показали'
  },
  devices: [
    { id: 'monitor', icon: 'monitor', label: 'Монитор', size: '1600х900', name: 'монитор' }
  ],
  links: [{ title: 'Эксперименты', href: './experiments/index.html' }],
  team
});

const headDescription = document.createElement('p');
headDescription.className = 'demo-head-description';
headDescription.textContent = 'Голосовой ввод позволяет набирать текст голосом в БТР и полях ввода. В БТР пользователь может решить, в каком виде сохранить набранный текст: аудио или обычный текст';
frame.head.append(headDescription);

frame.panel.setAttribute('aria-label', 'Системная область');
const scenarioCard = document.createElement('div');
scenarioCard.className = 'df-card df-card--scen';
const panelOptions = document.getElementById('demo-panel-options-template').content.cloneNode(true);
const editorStateGroup = panelOptions.querySelector('[aria-labelledby="demo-editor-state-title"]');
scenarioCard.append(panelOptions);
frame.panel.querySelector('.df-panel__top').append(scenarioCard);

const unifiedVariantGroup = scenarioCard.querySelector('[aria-labelledby="demo-unified-variant-title"]');
function selectUnifiedVariant() {
  const variant = unifiedVariantGroup.querySelector('input:checked').value;
  for (const options of insertOptions) options.hidden = options.dataset.unifiedVariant !== variant;
}
unifiedVariantGroup.addEventListener('change', selectUnifiedVariant);
selectUnifiedVariant();

const unifiedMicrophone = stage.querySelector('.voice-toolbar__microphone');
editorStateGroup.addEventListener('change', () => {
  closeUnifiedWindow();
  clearEditorAudioSelection();
  editorAudio.hidden = true;
  dictationTranscript.hidden = false;
  joinDescription();
  const withText = editorStateGroup.querySelector('input:checked').value === 'text';
  dictationTranscript.value = withText ? sampleText : '';
  const caret = withText ? sampleOpening.length : 0;
  dictationTranscript.setSelectionRange(caret, caret);
  resizeDescription();
  dictationTranscript.focus({ preventScroll: true });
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

const dictationTranscript = document.getElementById('dictation-transcript');
const descriptionAfterAudio = document.getElementById('description-after-audio');
const editorAudioPanel = editorAudio.closest('.editor-audio-panel');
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

function getDescriptionLineBottom() {
  const { value, selectionStart, selectionEnd, selectionDirection, offsetTop, scrollTop } = dictationTranscript;
  const caret = selectionDirection === 'backward' ? selectionStart : selectionEnd;
  const { lineHeight, paddingTop } = getComputedStyle(dictationTranscript);
  const lineHeightPx = parseFloat(lineHeight);
  const paddingTopPx = parseFloat(paddingTop);

  // Measure the full text so that wrapped words retain their original line breaks.
  const mirror = document.createElement('div');
  mirror.className = 'dictation-preview';
  mirror.style.cssText = 'display: block; visibility: hidden;';
  mirror.setAttribute('aria-hidden', 'true');
  const text = document.createTextNode(`${value}\u200b`);
  mirror.append(text);
  stage.append(mirror);

  const range = document.createRange();
  range.setStart(text, caret);
  range.setEnd(text, caret + (value[caret] === '\n' ? 0 : 1));
  const rect = range.getBoundingClientRect();
  const mirrorRect = mirror.getBoundingClientRect();
  const scale = mirrorRect.height / mirror.offsetHeight;
  const lineCenter = (rect.top + rect.height / 2 - mirrorRect.top) / scale - paddingTopPx;
  const line = Math.max(0, Math.floor(lineCenter / lineHeightPx));
  mirror.remove();

  return offsetTop + paddingTopPx + (line + 1) * lineHeightPx - scrollTop;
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
const taskBody = stage.querySelector('.scene-background__task-body');
const messagesBody = stage.querySelector('.scene-background__messages-body');
const messagesMicrophone = stage.querySelector('.messages-microphone');
const inputFieldBody = stage.querySelector('.scene-background__input-field-body');
const inputField = stage.querySelector('.scene-input-field');
const inputFieldWindow = stage.querySelector('.voice-window--input-field');
const inputFieldDismiss = inputFieldWindow.querySelector('.voice-window__dismiss');

inputFieldDismiss.addEventListener('click', () => {
  inputFieldWindow.hidden = true;
  inputField.focus({ preventScroll: true });
});

document.addEventListener('keydown', event => {
  if (stage.dataset.location !== 'input-field' || !event.ctrlKey || !event.shiftKey ||
      event.altKey || event.metaKey || event.code !== 'KeyC') return;

  event.preventDefault();
  if (!inputFieldWindow.hidden) return;
  inputFieldWindow.hidden = false;
  inputFieldDismiss.focus({ preventScroll: true });
});

function setMessagesWindowOpen(open) {
  messagesWindow.hidden = !open;
  messagesMicrophone.hidden = open || messagesBody.hidden;
}

messagesDismiss.addEventListener('click', () => {
  setMessagesWindowOpen(false);
  messagesMicrophone.focus({ preventScroll: true });
});
messagesMicrophone.addEventListener('click', () => {
  setMessagesWindowOpen(true);
  messagesDismiss.focus({ preventScroll: true });
});

function selectLocation() {
  const location = locationGroup.querySelector('input:checked').value;
  const showMessages = location === 'messages';
  const showInputField = location === 'input-field';
  stage.dataset.location = location;
  taskBody.hidden = location !== 'tasks';
  messagesBody.hidden = !showMessages;
  inputFieldBody.hidden = !showInputField;
  inputField.hidden = !showInputField;
  inputFieldWindow.hidden = !showInputField;
  setMessagesWindowOpen(showMessages);
  editorStateGroup.hidden = location !== 'tasks';
  unifiedVariantGroup.hidden = showInputField;

  if (location !== 'tasks') {
    closeUnifiedWindow();
  } else {
    resizeDescription();
  }
}

locationGroup.addEventListener('change', selectLocation);
selectLocation();
if (stage.dataset.location === 'tasks') dictationTranscript.focus({ preventScroll: true });
document.fonts.ready.then(resizeDescription);
const audioLayoutResize = new ResizeObserver(() => {
  if (inlineAudio) resizeDescription();
});
audioLayoutResize.observe(editorAudioPanel);

function writeInsertion({ value, selectionStart, selectionEnd }, text) {
  const before = value.slice(0, selectionStart);
  const after = value.slice(selectionEnd);
  const prefix = text && /\S$/.test(before) ? ' ' : '';
  const suffix = text && /^\S/.test(after) ? ' ' : '';
  dictationTranscript.value = text ? before + prefix + text + suffix + after : value;
  const caret = selectionStart + prefix.length + text.length;
  dictationTranscript.setSelectionRange(caret, text ? caret : selectionEnd);
  resizeDescription();
}
