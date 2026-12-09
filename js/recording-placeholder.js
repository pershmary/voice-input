function isBlankRecordingLine(value, caret) {
  const start = caret === 0 ? 0 : value.lastIndexOf('\n', caret - 1) + 1;
  const end = value.indexOf('\n', caret);
  return !value.slice(start, end === -1 ? value.length : end).trim();
}

function measureTextAreaCaret(mirror, value, caret) {
  // Give the range a measurable character at an empty line or at the end of the field.
  const content = value[caret] === '\n'
    ? `${value.slice(0, caret)}\u200b${value.slice(caret)}`
    : `${value}\u200b`;
  const text = document.createTextNode(content);
  mirror.append(text);
  const range = document.createRange();
  range.setStart(text, caret);
  range.setEnd(text, caret + 1);
  return range.getBoundingClientRect();
}

function bindRecordingPlaceholder(field, stage, getLineBottom) {
  const text = 'Идет запись...';
  const idlePlaceholder = field.placeholder;
  const placeholder = document.createElement('span');
  placeholder.className = 'recording-line-placeholder';
  placeholder.textContent = text;
  Object.assign(placeholder.style, {
    position: 'absolute',
    pointerEvents: 'none',
    color: 'var(--components-input-placeholder-color_inputtext)'
  });

  function hide() {
    field.placeholder = idlePlaceholder;
    placeholder.remove();
  }

  function show() {
    hide();
    const { value, selectionStart, selectionEnd, selectionDirection } = field;
    if (!value) {
      field.placeholder = text;
      return;
    }

    const caret = selectionDirection === 'backward' ? selectionStart : selectionEnd;
    if (!getLineBottom || !isBlankRecordingLine(value, caret)) return;

    const { font, letterSpacing, lineHeight, paddingLeft } = getComputedStyle(field);
    const height = parseFloat(lineHeight);
    const lineBottom = getLineBottom(field);
    if (lineBottom < field.clientTop + height || lineBottom > field.clientTop + field.clientHeight) return;

    const { top, left } = field.getBoundingClientRect();
    const scene = stage.getBoundingClientRect();
    Object.assign(placeholder.style, {
      font,
      letterSpacing,
      top: `${(top - scene.top) * stage.offsetHeight / scene.height + lineBottom - height}px`,
      left: `${(left - scene.left) * stage.offsetWidth / scene.width + field.clientLeft + parseFloat(paddingLeft)}px`
    });
    stage.append(placeholder);
  }

  return { show, hide };
}
