'use strict';

(() => {
  const editor = document.querySelector('.doc');
  const page = editor.closest('.page');
  const placeholder = page.querySelector('.doc-line-placeholder');
  const label = placeholder.querySelector('.doc-line-placeholder__text');
  const lineSelector = 'p, div, li, h1, h2, h3, h4, h5, h6';
  const widgetSelector = 'img, table, hr, [contenteditable="false"]';
  let frame;
  let recordingRange;

  function lines(fragment) {
    for (const br of fragment.querySelectorAll('br')) br.replaceWith('\n');
    return fragment.textContent.replaceAll('\u200b', '').split('\n');
  }

  function caretLine(caret) {
    if (!caret.collapsed || !editor.contains(caret.startContainer)) return;
    const anchor = caret.startContainer;
    const element = anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement;
    const nearestBlock = element.closest(lineSelector);
    const block = editor.contains(nearestBlock) ? nearestBlock : editor;
    if (block.querySelector(widgetSelector)) return;

    const before = document.createRange();
    before.selectNodeContents(block);
    before.setEnd(anchor, caret.startOffset);
    const preceding = lines(before.cloneContents());
    const after = document.createRange();
    after.selectNodeContents(block);
    after.setStart(anchor, caret.startOffset);
    return {
      block,
      empty: !preceding.at(-1).trim() && !lines(after.cloneContents())[0].trim(),
      index: preceding.length - 1,
      rect: caret.getClientRects()[0] || block.getBoundingClientRect()
    };
  }
  editor.caretLine = caretLine;

  function update() {
    const selection = window.getSelection();
    placeholder.hidden = true;
    if (!recordingRange &&
        (document.activeElement !== editor || !selection.isCollapsed || !editor.contains(selection.anchorNode))) return;

    const caret = recordingRange || selection.getRangeAt(0);
    const line = caretLine(caret);
    if (!line?.empty) return;
    const { rect } = line;
    const editorRect = editor.getBoundingClientRect();
    const pageRect = page.getBoundingClientRect();
    placeholder.style.top = `${rect.top + (rect.height - 24) / 2 - pageRect.top}px`;
    placeholder.style.left = `${editorRect.left - pageRect.left}px`;
    placeholder.style.width = `${editorRect.width}px`;
    const singleEmptyLine = !editor.textContent.replaceAll('\u200b', '').trim() &&
      !editor.querySelector(widgetSelector) &&
      editor.querySelectorAll(lineSelector).length <= 1 &&
      editor.querySelectorAll('br').length <= 1;
    label.hidden = !recordingRange && !singleEmptyLine;
    placeholder.hidden = false;
  }

  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  }

  document.addEventListener('selectionchange', schedule);
  editor.addEventListener('input', schedule);
  editor.addEventListener('focus', schedule);
  editor.addEventListener('blur', schedule);
  editor.addEventListener('voice-recording', event => {
    recordingRange = event.detail;
    placeholder.toggleAttribute('data-recording', Boolean(recordingRange));
    label.textContent = recordingRange ? 'Идет запись...' : 'Введите текст';
    schedule();
  });
  new ResizeObserver(schedule).observe(editor);
})();
