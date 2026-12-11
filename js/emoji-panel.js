const emojiPanelGroups = [
  ['Недавние', '\uE68D', `
    🙏 Спасибо|👍 Палец вверх|🆕 Новое|😄 Радость|🎨 Палитра|😢 Грусть|👋 Привет
    😅 Смущённый смех|🍑 Персик|🔥 Огонь|💯 Сто баллов|👎 Палец вниз|😊 Улыбка|💗 Сердце
    😂 Смех до слёз
  `],
  ['Эмоции', '\uEB6F', `
    😀 Улыбка|😃 Широкая улыбка|😄 Радость|😁 Ухмылка|😆 Хохот|😅 Смущённый смех|😂 Смех до слёз
    😉 Подмигивание|😊 Улыбка|😇 Ангел|😍 Влюблённость|😘 Воздушный поцелуй|😗 Поцелуй|😚 Поцелуй с закрытыми глазами
    😙 Поцелуй с улыбкой|😋 Вкусно|😛 Язык|😜 Подмигивание с языком|😝 Дразнится|😐 Нейтральное лицо|😑 Без выражения
    😶 Молчит|😏 Усмешка|😒 Недовольство|😬 Гримаса|😌 Облегчение|😔 Печаль|😪 Сонливость
    😴 Сон|😷 Маска|😵 Головокружение|😎 В очках|😕 Замешательство|😮 Открытый рот|😯 Изумление
    😲 Удивление|😳 Смущение|😦 Хмурится|😧 Страдание|😨 Страх|😰 Тревога|😥 Разочарование
    😢 Грусть|😭 Плач|😱 Испуг|😖 Мучение|😣 Усилие|😞 Огорчение|😓 Волнение
    😩 Усталость|😫 Изнеможение|😤 Возмущение|😡 Злость|😠 Сердится|😈 Улыбающийся чёрт|👿 Сердитый чёрт
    💀 Череп|💩 Кучка|👹 Огр|👺 Гоблин|👻 Призрак|👽 Пришелец|😺 Улыбающийся кот
    😸 Радостный кот|😹 Смеющийся кот|😻 Влюблённый кот|😼 Ухмыляющийся кот|😽 Целующий кот|🙀 Испуганный кот|😿 Плачущий кот
    😾 Сердитый кот|🙈 Не вижу|🙉 Не слышу|🙊 Не скажу
  `],
  ['Люди', '\uE931', `
    👋 Привет|✋ Поднятая рука|👌 Окей|✌ Победа|👈 Влево|👉 Вправо|👆 Вверх
    👇 Вниз|👍 Палец вверх|👎 Палец вниз|✊ Кулак|👊 Удар кулаком|👏 Аплодисменты|🙌 Поднятые руки
    👐 Открытые ладони|🙏 Спасибо|💅 Маникюр|💪 Мышца|👂 Ухо|👃 Нос|👀 Глаза
    👅 Язык|👄 Губы|👶 Младенец|👦 Мальчик|👧 Девочка|👱 Светловолосый человек|👨 Мужчина
    👩 Женщина|👴 Дедушка|👵 Бабушка|🙍‍♀️ Хмурится|🙎‍♀️ Дуется|🙅‍♀️ Отказ|🙆‍♀️ Согласие
    💁‍♀️ Подсказка|🙋‍♀️ Поднятая рука|🙇‍♂️ Поклон|👨‍🎓 Студент|👩‍🎓 Студентка|👨‍🏫 Учитель|👩‍🏫 Учительница
    👨‍🌾 Фермер|👩‍🌾 Фермерша|👨‍🍳 Повар
  `],
  ['Спорт', '\uEC02', '⚽ Футбол|🏀 Баскетбол|🏐 Волейбол|🎾 Теннис|🏆 Кубок|🥇 Золотая медаль'],
  ['Природа', '\uEC03', '🌸 Цветок|🌻 Подсолнух|🌿 Зелень|🌳 Дерево|🐶 Собака|🐱 Кошка'],
  ['Еда', '\uEC04', '🍔 Бургер|🍕 Пицца|🍎 Яблоко|🍑 Персик|🍰 Торт|☕ Кофе'],
  ['Транспорт', '\uE945', '🚗 Автомобиль|🚌 Автобус|🚲 Велосипед|🚆 Поезд|✈️ Самолёт|🚀 Ракета'],
  ['Предметы', '\uEB7C', '🎁 Подарок|🎉 Хлопушка|🎨 Палитра|💡 Лампочка|📷 Камера|📚 Книги'],
  ['Символы', '\uEA82', '❤️ Красное сердце|💗 Сердце|💯 Сто баллов|🔥 Огонь|✅ Галочка|🆕 Новое']
];

function createEmojiPanel() {
  const panel = document.createElement('div');
  panel.className = 'emoji-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Панель смайлов');
  panel.hidden = true;
  panel.innerHTML = `
    <div class="emoji-panel__header">
      <div class="emoji-panel__search-wrap">
        <input class="emoji-panel__search" type="search" placeholder="Найти" aria-label="Найти эмодзи" autocomplete="off">
        <button class="emoji-panel__search-clear btn btn--link btn--style-label btn--size-m btn--icon" type="button" aria-label="Очистить поиск">
          <span class="btn__icon" aria-hidden="true">&#xE66C;</span>
        </button>
      </div>
      <button class="emoji-panel__close btn btn--ghost btn--style-label btn--size-m btn--icon" type="button" aria-label="Закрыть панель смайлов">
        <span class="btn__icon" aria-hidden="true">&#xE66C;</span>
      </button>
    </div>
    <div class="emoji-panel__body">
      <div class="emoji-panel__list">
        <button class="emoji-panel__reset reaction-picker__emoji" type="button" aria-label="Сбросить эмодзи" hidden>
          <span class="reaction-picker__glyph" aria-hidden="true"><span>&#xE66C;</span></span>
        </button>
      </div>
      <div class="emoji-panel__categories" role="group" aria-label="Категории смайлов"></div>
    </div>
  `;
  const search = panel.querySelector('.emoji-panel__search');
  const searchClear = panel.querySelector('.emoji-panel__search-clear');
  const list = panel.querySelector('.emoji-panel__list');
  const categories = panel.querySelector('.emoji-panel__categories');
  const reset = panel.querySelector('.emoji-panel__reset');
  const closeButton = panel.querySelector('.emoji-panel__close');
  let current = null;
  let selected = null;

  const groups = emojiPanelGroups.map(([name, icon, entries], index) => {
    const section = document.createElement('section');
    section.className = 'emoji-panel__group';
    section.setAttribute('aria-label', name);
    if (index > 0) {
      const heading = document.createElement('h3');
      heading.className = 'emoji-panel__heading';
      heading.textContent = name;
      section.append(heading);
    }

    const grid = document.createElement('div');
    grid.className = 'emoji-panel__grid';
    if (index === 0) grid.append(reset);
    const rows = entries.trim().split(/\s*\|\s*|\s*\n\s*/).map(entry => {
      const separator = entry.indexOf(' ');
      const emoji = entry.slice(0, separator);
      const label = entry.slice(separator + 1);
      const button = createEmojiButton(emoji, label);
      button.addEventListener('click', () => select(selected === emoji ? null : emoji, label));
      grid.append(button);
      return { button, emoji, label: label.toLocaleLowerCase('ru') };
    });
    section.append(grid);
    list.append(section);

    const category = document.createElement('button');
    category.type = 'button';
    category.className = 'emoji-panel__category btn btn--ghost btn--style-default btn--size-l btn--icon';
    category.setAttribute('aria-label', name);
    const glyph = document.createElement('span');
    glyph.className = 'btn__icon';
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = icon;
    category.append(glyph);
    category.addEventListener('click', () => {
      search.value = '';
      // filter();
      markCategory(category);
      list.scrollTop = index === 0 ? 0 : section.offsetTop;
    });
    categories.append(category);
    return { rows, section, category };
  });

  const empty = document.createElement('p');
  empty.className = 'emoji-panel__empty';
  empty.setAttribute('role', 'status');
  empty.textContent = 'Ничего не найдено';
  empty.hidden = true;
  list.append(empty);

  function markCategory(active) {
    groups.forEach(({ category }) => category.setAttribute('aria-pressed', String(category === active)));
  }

  function filter() {
    const query = search.value.trim().toLocaleLowerCase('ru');
    groups.forEach(({ rows, section }) => {
      rows.forEach(({ emoji, label, button }) => {
        button.hidden = !(emoji.includes(query) || label.includes(query));
      });
      section.hidden = rows.every(({ button }) => button.hidden);
    });
    list.scrollTop = 0;
    empty.hidden = groups.some(({ section }) => !section.hidden);
    markCategory(query ? null : groups[0].category);
  }

  function showSelection(emoji) {
    selected = emoji;
    reset.hidden = !selected;
    groups.forEach(({ rows }) => rows.forEach(row => {
      row.button.setAttribute('aria-pressed', String(row.emoji === selected));
    }));
  }

  function select(emoji, label) {
    showSelection(emoji);
    current.onSelect(emoji, label);
  }

  function close(restoreFocus = true) {
    if (!current) return;
    panel.hidden = true;
    current.onClose(restoreFocus);
    current = null;
  }

  // search.addEventListener('input', filter);
  searchClear.addEventListener('click', () => {
    search.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    search.focus({ preventScroll: true });
  });
  reset.addEventListener('click', () => {
    search.focus({ preventScroll: true });
    select(null);
  });
  closeButton.addEventListener('click', () => close());
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });

  function open(referenceEmoji, anchor, callbacks) {
    close(false);
    current = callbacks;
    search.value = '';
    // filter();
    markCategory(groups[0].category);
    showSelection(callbacks.selected);
    anchor.append(panel);
    panel.hidden = false;
    list.scrollTop = 0;

    placeReactionPopup(panel, referenceEmoji.getBoundingClientRect(), groups[0].rows[0].button);
    search.focus({ preventScroll: true });
  }

  return { open, close };
}
