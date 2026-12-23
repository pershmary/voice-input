'use strict';

(() => {
  const editor = document.querySelector('.doc');
  const microphone = document.querySelector('.app-toolbar [aria-label="Голосовой ввод"]');
  const floatingMicrophone = document.querySelector('.doc-toolbar [title="Голосовой ввод"]');
  const localFile = location.protocol === 'file:';
  const parentOrigin = localFile ? 'null' : location.origin;
  let lastRange;
  let insertionRange;

  function rememberSelection() {
    const selection = window.getSelection();
    if (selection.rangeCount && editor.contains(selection.anchorNode) && editor.contains(selection.focusNode)) {
      lastRange = selection.getRangeAt(0).cloneRange();
    }
  }

  function setRecording(active) {
    for (const button of [microphone, floatingMicrophone]) button?.setAttribute('aria-expanded', String(active));
    editor.dispatchEvent(new CustomEvent('voice-recording', { detail: active ? insertionRange : null }));
  }

  function open() {
    if (insertionRange || window.parent === window) return;
    rememberSelection();
    insertionRange = lastRange?.cloneRange() || document.createRange();
    if (!lastRange) {
      insertionRange.selectNodeContents(editor.firstElementChild || editor);
      insertionRange.collapse(true);
    }
    const column = editor.getBoundingClientRect();
    const anchor = insertionRange.getClientRects()[0] || column;
    setRecording(true);
    window.parent.postMessage({
      type: 'sabydoc-voice-open', left: column.left, width: column.width,
      top: anchor.top, bottom: anchor.bottom
    }, localFile ? '*' : parentOrigin);
  }

  let audioCount = 0;

  function insertAudio({ emoji }, range) {
    const host = document.createElement('div');
    host.className = 'doc-audio';
    host.contentEditable = 'false';
    const clip = mountDemoAudio(host, 'document-audio-' + ++audioCount, () => {
      DocumentHistory.change(() => {
        const next = host.nextSibling;
        host.remove();
        editor.focus({ preventScroll: true });
        if (next) getSelection().collapse(next, 0);
      });
    });
    clip.show(emoji);

    DocumentHistory.change(() => {
      range.deleteContents();
      const node = range.startContainer;
      const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
      const line = element.closest('p, h1, h2, h3, h4, h5, h6, div');
      const after = document.createElement('p');
      if (line && editor.contains(line)) {
        const tail = range.cloneRange();
        tail.setEnd(line, line.childNodes.length);
        after.append(tail.extractContents());
        line.after(host, after);
        if (!line.textContent && !line.querySelector('img, [contenteditable="false"]')) line.remove();
      } else {
        range.insertNode(host);
        host.after(after);
      }
      if (!after.hasChildNodes() || (!after.textContent && !after.querySelector('br, img'))) {
        after.append(document.createElement('br'));
      }
      getSelection().collapse(after, 0);
    });
    rememberSelection();
    host.scrollIntoView({ block: 'nearest' });
  }

  function insert(text, range) {
    const lineSelector = 'p, div, li, h1, h2, h3, h4, h5, h6';
    const blockFor = node => {
      const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
      const block = element.closest(lineSelector);
      return editor.contains(block) ? block : editor;
    };
    const before = range.cloneRange();
    const after = range.cloneRange();
    before.setStart(blockFor(range.startContainer), 0);
    const endBlock = blockFor(range.endContainer);
    after.setEnd(endBlock, endBlock.childNodes.length);
    const prefix = range.collapsed && /\S$/.test(before.toString()) ? ' ' : '';
    const suffix = range.collapsed && /^\S/.test(after.toString()) ? ' ' : '';
    DocumentHistory.change(() => document.execCommand('insertText', false, prefix + text + suffix));
    const selection = window.getSelection();
    if (suffix && selection.isCollapsed && selection.anchorOffset > 0) {
      selection.collapse(selection.anchorNode, selection.anchorOffset - 1);
    }
  }

  document.addEventListener('selectionchange', rememberSelection);
  document.addEventListener('keydown', event => {
    if (window.parent === window || !event.ctrlKey || !event.shiftKey ||
        event.altKey || event.metaKey || event.code !== 'KeyC') return;
    event.preventDefault();
    open();
  });
  for (const button of [microphone, floatingMicrophone]) {
    if (!button) continue;
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('click', open);
  }
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== parentOrigin) return;
    if (event.data?.type === 'sabydoc-voice-request') return open();
    if (event.data?.type !== 'sabydoc-voice-close' || !insertionRange) return;
    const { text, audio, restoreFocus } = event.data;
    const range = insertionRange;
    insertionRange = null;
    setRecording(false);
    if (!restoreFocus || !editor.contains(range.commonAncestorContainer)) return;
    editor.focus({ preventScroll: true });
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    if (audio) insertAudio(audio, range);
    else if (text) insert(text, range);
  });
})();
