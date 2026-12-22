function createEmojiButton(emoji, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'reaction-picker__emoji';
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', 'false');
  const glyph = document.createElement('span');
  glyph.className = 'reaction-picker__glyph';
  glyph.setAttribute('aria-hidden', 'true');
  glyph.textContent = emoji;
  button.append(glyph);
  return button;
}

const defaultReactions = new Map([
  ['😊', 'Улыбка'],
  ['😡', 'Злость'],
  ['🤔', 'Размышление'],
  ['😭', 'Плач'],
  ['👍', 'Палец вверх'],
  ['👎', 'Палец вниз'],
  ['💗', 'Сердце'],
  ['😂', 'Смех до слёз'],
  ['😍', 'Влюблённость'],
  ['😲', 'Удивление'],
  ['😱', 'Испуг'],
  ['😐', 'Нейтральное лицо'],
  ['😑', 'Без выражения'],
  ['😅', 'Смущённый смех'],
  ['😓', 'Волнение']
]);
const reactionOrderKey = 'voice-input.reaction-order';
const compactReactionCount = 4;
const reactionOrderListeners = new Set();
let reactionOrder = readReactionOrder();

function readReactionOrder() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(reactionOrderKey));
    if (Array.isArray(stored) && stored.length === defaultReactions.size &&
        stored.every(entry => Array.isArray(entry) && entry.length === 2 &&
          entry.every(value => typeof value === 'string' && value.length > 0)) &&
        new Set(stored.map(([emoji]) => emoji)).size === defaultReactions.size) {
      return stored;
    }
  } catch {
    // The picker can also run with browser storage disabled.
  }
  return [...defaultReactions];
}

function promoteReaction(emoji, label) {
  const index = reactionOrder.findIndex(([reaction]) => reaction === emoji);
  if (index === 0) return;

  const nextOrder = [...reactionOrder];
  if (index > 0) {
    nextOrder.unshift(...nextOrder.splice(index, 1));
  } else {
    const lastDefault = nextOrder.findLastIndex(([reaction]) => defaultReactions.has(reaction));
    const replaced = lastDefault >= 0 ? lastDefault : nextOrder.length - 1;
    nextOrder.splice(replaced, 1);
    nextOrder.unshift([emoji, defaultReactions.get(emoji) ?? label ?? emoji]);
  }
  reactionOrder = nextOrder;

  try {
    sessionStorage.setItem(reactionOrderKey, JSON.stringify(reactionOrder));
  } catch {
    // Keep the new order in memory until the page closes.
  }
  reactionOrderListeners.forEach(render => render());
}

function initReactionPicker(picker, emojiPanel, { onSelect, onEscape } = {}) {
  let selected = null;
  const choices = document.createElement('div');
  choices.className = 'reaction-picker__choices';
  picker.append(choices);

  function setSelection(emoji) {
    selected = emoji;
    reactionOrder.forEach(([reaction], index) => {
      choices.children[index].setAttribute('aria-pressed', String(reaction === selected));
    });
  }

  function commitSelection(emoji, label) {
    if (emoji) promoteReaction(emoji, label);
    setSelection(emoji);
    onSelect?.(emoji);
  }

  function renderChoices() {
    const focused = choices.contains(document.activeElement) ? document.activeElement.textContent : null;
    const buttons = reactionOrder.map(([emoji, label], index) => {
      const button = createEmojiButton(emoji, label);
      if (index >= compactReactionCount) button.classList.add('reaction-picker__extra');
      button.setAttribute('aria-pressed', String(emoji === selected));
      button.addEventListener('click', () => commitSelection(selected === emoji ? null : emoji, label));
      return button;
    });
    choices.replaceChildren(...buttons);
    const focusIndex = reactionOrder.findIndex(([emoji]) => emoji === focused);
    buttons[focusIndex]?.focus({ preventScroll: true });
  }

  reactionOrderListeners.add(renderChoices);
  renderChoices();

  function appendAction(className, label, icon) {
    const cell = document.createElement('div');
    cell.className = `reaction-picker__action ${className}`;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--filled btn--style-pale btn--size-m btn--icon';
    button.setAttribute('aria-label', label);

    const glyph = document.createElement('span');
    glyph.className = 'btn__icon';
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = icon;
    button.append(glyph);

    cell.append(button);
    picker.append(cell);
    return button;
  }

  const more = appendAction('reaction-picker__more', 'Показать больше реакций', '\uEAB4');
  const plus = appendAction('reaction-picker__extra', 'Открыть панель смайлов', '\uEADD');
  plus.setAttribute('aria-haspopup', 'dialog');

  plus.addEventListener('click', () => {
    emojiPanel.open(choices.firstElementChild, picker.parentElement, {
      selected,
      onSelect: commitSelection,
      onClose: restoreFocus => {
        picker.removeAttribute('data-panel-open');
        if (restoreFocus) plus.focus({ preventScroll: true });
      }
    });
    picker.setAttribute('data-panel-open', '');
  });

  more.addEventListener('click', () => {
    picker.setAttribute('data-expanded', '');
    choices.children[compactReactionCount].focus({ preventScroll: true });
  });

  picker.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (onEscape) {
      onEscape();
    } else if (picker.hasAttribute('data-expanded')) {
      picker.removeAttribute('data-expanded');
      more.focus();
    }
  });

  function openAt(referenceRect) {
    picker.toggleAttribute('data-expanded', reactionOrder.findIndex(([emoji]) => emoji === selected) >= compactReactionCount);
    picker.hidden = false;
    if (referenceRect) placeReactionPopup(picker, referenceRect, choices.firstElementChild);
    const active = picker.querySelector('[aria-pressed="true"]');
    (active ?? choices.firstElementChild).focus({ preventScroll: true });
  }

  function close() {
    if (picker.hasAttribute('data-panel-open')) emojiPanel.close(false);
    picker.hidden = true;
  }

  return { getSelection: () => selected, setSelection, openAt, close };
}

const emojiPanel = createEmojiPanel();
document.querySelectorAll('.reaction-picker').forEach(picker => initReactionPicker(picker, emojiPanel));
function placeReactionPopup(popup, target, firstEmoji) {
  popup.style.left = '0px';
  popup.style.top = '0px';
  const first = firstEmoji.getBoundingClientRect();
  popup.style.left = `${target.left + (target.width - first.width) / 2 - first.left}px`;
  popup.style.top = `${target.top + (target.height - first.height) / 2 - first.top}px`;
}


function bindReactionControl(trigger, icon, showSelection, focusTarget = () => trigger) {
  const anchor = trigger.parentElement;
  const picker = document.createElement('div');
  picker.className = 'reaction-picker reaction-picker--popup';
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Выбор реакции');
  picker.hidden = true;
  anchor.append(picker);

  const reactionPicker = initReactionPicker(picker, emojiPanel, {
    onSelect: emoji => {
      showSelection(emoji);
      close(true);
    },
    onEscape: () => close(true)
  });

  function close(restoreFocus = false) {
    reactionPicker.close();
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) focusTarget().focus({ preventScroll: true });
  }

  function setSelection(emoji) {
    close();
    reactionPicker.setSelection(emoji);
    showSelection(emoji);
  }

  function open(referenceRect = icon.getBoundingClientRect()) {
    trigger.setAttribute('aria-expanded', 'true');
    reactionPicker.openAt(referenceRect);
  }

  trigger.addEventListener('click', () => {
    if (!picker.hidden) {
      close(true);
    } else {
      open();
    }
  });

  document.addEventListener('pointerdown', event => {
    if (!picker.hidden && !anchor.contains(event.target)) close();
  });

  return {
    open,
    close,
    getSelection: reactionPicker.getSelection,
    setSelection,
    reset: () => setSelection(null)
  };
}

function bindVoiceReaction(panel) {
  const trigger = panel.querySelector('.voice-window__reaction');
  const icon = trigger.querySelector('.voice-window__reaction-icon');
  const defaultIcon = icon.querySelector('img');
  const glyph = icon.querySelector('.voice-window__reaction-emoji');

  return bindReactionControl(trigger, icon, emoji => {
    defaultIcon.hidden = Boolean(emoji);
    glyph.hidden = !emoji;
    glyph.textContent = emoji ?? '';
    trigger.setAttribute('aria-label', emoji ? `Изменить эмодзи ${emoji}` : 'Выбрать эмодзи');
  });
}
