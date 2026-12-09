'use strict';

(() => {
  const editor = document.querySelector('.doc');
  const title = document.querySelector('.doc-title input');
  const headerTitle = document.querySelector('.app-doc-title');
  const parentOrigin = location.protocol === 'file:' ? 'null' : location.origin;

  title.addEventListener('input', () => {
    headerTitle.textContent = title.value;
    document.title = title.value;
  });

  for (const button of document.querySelectorAll('.app-ghost:is([title="Отменить"], [title="Повторить"])')) {
    button.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('click', () => {
      const redo = button.title === 'Повторить';
      if (document.activeElement === title) {
        document.execCommand(redo ? 'redo' : 'undo');
      } else {
        DocumentHistory.travel(redo);
      }
    });
  }

  window.addEventListener('message', event => {
    const state = event.data;
    if (window.parent === window || event.source !== window.parent || event.origin !== parentOrigin ||
        state?.type !== 'sabydoc-editor-state') return;

    DocumentHistory.reset();
    const paragraph = document.createElement('p');
    const content = state.text ? document.createTextNode(state.text) : document.createElement('br');
    paragraph.append(content);
    editor.replaceChildren(paragraph);
    if (state.focus) {
      editor.focus({ preventScroll: true });
      window.getSelection().collapse(state.text ? content : paragraph, state.caret);
    }
  });
})();
