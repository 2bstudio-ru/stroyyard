(() => {
  'use strict';

  // Пока группа находится в template, браузер не загружает её фотографии.
  const groups = Array.from(document.querySelectorAll('[data-photos]'));
  if (!groups.length) return;
  const galleries = groups.map(group => {
    const links = Array.from(group.querySelectorAll('a.work-photo'));
    const batches = Array.from(group.querySelectorAll('template[data-work-batch]'), node => ({
      node,
      photos: Array.from(node.content.querySelectorAll('a.work-photo'))
    }));
    if (!batches.length) return { links, items: links };

    const controls = group.nextElementSibling;
    const button = controls.querySelector('button');
    const status = controls.querySelector('[role="status"]');
    const items = links.concat(...batches.map(batch => batch.photos));
    controls.hidden = false;
    button.addEventListener('click', () => {
      if (!batches.length) return;
      const { node, photos } = batches.shift();
      node.replaceWith(node.content);
      links.push(...photos);
      button.hidden = !batches.length;
      status.textContent = 'Показано фотографий — ' + links.length + ' из ' + items.length;

      // Продолжить просмотр с первой добавленной работы, не пропуская новый ряд.
      const first = photos[0];
      first.focus({ preventScroll: true });
      const top = first.getBoundingClientRect().top;
      if (top < 64 || top > window.innerHeight - 100) {
        first.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    return { links, items };
  });

  // Без dialog остаются доступными кнопка и прямые ссылки на полные фотографии.
  if (typeof HTMLDialogElement === 'undefined'
      || typeof HTMLDialogElement.prototype.showModal !== 'function') return;

  const viewer = document.createElement('dialog');
  viewer.className = 'photo-viewer';
  viewer.setAttribute('aria-label', 'Просмотр фотографий');
  viewer.innerHTML = `
    <span data-count></span>
    <button type="button" data-close aria-label="Закрыть" autofocus>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19"/></svg>
    </button>
    <button type="button" data-prev aria-label="Предыдущее фото">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M15 4L7 12L15 20"/></svg>
    </button>
    <img alt="" draggable="false">
    <button type="button" data-next aria-label="Следующее фото">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 4L17 12L9 20"/></svg>
    </button>
    <p data-caption aria-live="polite" aria-atomic="true"></p>`;
  document.body.append(viewer);

  const image = viewer.querySelector('img');
  const caption = viewer.querySelector('[data-caption]');
  const count = viewer.querySelector('[data-count]');
  let list, index, opener, touchStart;
  let lastSwipe = -Infinity;

  function show(position) {
    index = (position + list.length) % list.length;
    const current = list[index];
    const text = current.querySelector('img').alt;
    image.alt = text;
    const inset = current.getAttribute('data-inset');
    image.style.objectViewBox = inset ? 'inset(' + inset + ')' : 'none';
    image.src = current.href;
    caption.textContent = text;
    count.textContent = (index + 1) + ' / ' + list.length;
  }

  // Обработчики получают и будущие кадры, но листать можно только раскрытые.
  for (const { links, items } of galleries) {
    items.forEach((link, position) => {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        list = links;
        opener = link;
        show(position);
        viewer.showModal();
        document.documentElement.classList.add('photos-open');
      });
    });
  }

  viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
  viewer.querySelector('[data-prev]').addEventListener('click', () => show(index - 1));
  viewer.querySelector('[data-next]').addEventListener('click', () => show(index + 1));
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(index + (event.key === 'ArrowRight' ? 1 : -1));
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer || (event.target === image && performance.now() - lastSwipe > 400)) {
      viewer.close();
    }
  });
  viewer.addEventListener('close', () => {
    document.documentElement.classList.remove('photos-open');
    image.removeAttribute('src');
    touchStart = null;
    opener?.focus({preventScroll: true});
  });
  image.addEventListener('touchstart', event => {
    touchStart = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  image.addEventListener('touchcancel', () => { touchStart = null; }, {passive: true});
  image.addEventListener('touchend', event => {
    if (!touchStart || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - touchStart.clientX;
    const dy = event.changedTouches[0].clientY - touchStart.clientY;
    touchStart = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < 1.4 * Math.abs(dy)) return;
    lastSwipe = performance.now();
    show(index + (dx > 0 ? -1 : 1));
  }, {passive: true});
})();
