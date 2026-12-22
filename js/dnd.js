const THRESHOLD = 6;
const EASING = 'cubic-bezier(.2,.8,.2,1)';
const DURATION = 200;
const SCROLL_EDGE = 36;
const SCROLL_STEP = 10;

export function enableDrag({ scrollerEl, innerEl, onRowMove, onBlockMove, onCommit }) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const columns = () => [...innerEl.querySelectorAll(':scope > .board__col')];
  const blocksOf = (column) => [...column.querySelectorAll(':scope > .block')];
  const rowsOf = (block) => [...block.querySelectorAll(':scope > .block__list > .row')];

  let drag = null;
  let lastEvent = null;
  let frame = null;
  let suppressClick = false;

  innerEl.addEventListener('pointerdown', (event) => {
    suppressClick = false;
    if (event.button !== 0 || !event.isPrimary) return;

    const row = event.target.closest('.row');
    if (row && innerEl.contains(row) && !event.target.closest('.row__menu')) {
      drag = { type: 'row', el: row, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false };
      return;
    }

    const block = event.target.closest('.block');
    if (block && innerEl.contains(block) && !event.target.closest('.block__list, .block__resize, button, input')) {
      drag = {
        type: 'block',
        el: block,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
      };
    }
  });

  window.addEventListener(
    'pointermove',
    (event) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      lastEvent = event;
      if (!drag.active) {
        if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < THRESHOLD) return;
        start(event);
      }
      if (!frame) frame = requestAnimationFrame(update);
    },
    { passive: true },
  );

  window.addEventListener('pointerup', (event) => {
    if (drag && event.pointerId === drag.pointerId) finish();
  });
  window.addEventListener('pointercancel', (event) => {
    if (drag && event.pointerId === drag.pointerId) finish();
  });

  innerEl.addEventListener(
    'click',
    (event) => {
      if (suppressClick) {
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );
  innerEl.addEventListener('dragstart', (event) => event.preventDefault());

  function start(event) {
    const rect = drag.el.getBoundingClientRect();
    drag.grabX = event.clientX - rect.left;
    drag.grabY = event.clientY - rect.top;
    drag.active = true;
    document.documentElement.setPointerCapture(drag.pointerId);

    drag.clone = drag.el.cloneNode(true);
    drag.clone.classList.remove('is-placeholder');
    drag.clone.classList.add('is-dragging');
    drag.clone.style.width = `${rect.width}px`;
    drag.clone.style.height = `${rect.height}px`;
    drag.clone.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
    drag.el.classList.add('is-placeholder');
    if (drag.type === 'block') innerEl.classList.add('is-dragging-block');
    document.body.append(drag.clone);
  }

  function update() {
    frame = null;
    if (!drag?.active) return;
    const event = lastEvent;
    drag.clone.style.transform = `translate3d(${event.clientX - drag.grabX}px, ${event.clientY - drag.grabY}px, 0)`;
    if (drag.type === 'row') updateRow(event);
    else updateBlock(event);
  }

  function indexInParent(el) {
    let i = 0;
    for (let node = el.previousElementSibling; node; node = node.previousElementSibling) i++;
    return i;
  }

  function insertIndex(elements, y) {
    let index = elements.length;
    for (let i = 0; i < elements.length; i++) {
      const rect = elements[i].getBoundingClientRect();
      if (y < rect.top + rect.height / 2) {
        index = i;
        break;
      }
    }
    return index;
  }

  function updateRow(event) {
    autoScroll(event);
    const block = blockAt(event.clientX, event.clientY);
    if (!block) return;

    const list = block.querySelector('.block__list');
    const rows = rowsOf(block).filter((el) => el !== drag.el);
    const index = insertIndex(rows, event.clientY);
    if (list === drag.el.parentElement && indexInParent(drag.el) === index) return;

    const before = snapshot('.row');
    list.insertBefore(drag.el, rows[index] ?? null);
    animate(before);
    onRowMove(drag.el.dataset.id, block.dataset.id, index);
  }

  function updateBlock(event) {
    autoScroll(event);
    const column = columnAt(event.clientX);
    if (!column) return;

    const blocks = blocksOf(column).filter((el) => el !== drag.el);
    const index = insertIndex(blocks, event.clientY);
    if (column === drag.el.parentElement && blocksOf(column).indexOf(drag.el) === index) return;

    const before = snapshot('.block');
    column.insertBefore(drag.el, blocks[index] ?? column.querySelector('.board__empty'));
    for (const col of columns()) {
      const empty = col.querySelector('.board__empty');
      if (empty) empty.hidden = blocksOf(col).length > 0;
    }
    animate(before);
    onBlockMove(drag.el.dataset.id, columns().indexOf(column), index);
  }

  function columnAt(x) {
    let best = null;
    let bestDistance = Infinity;
    for (const col of columns()) {
      const rect = col.getBoundingClientRect();
      if (!rect.width) continue;
      if (x >= rect.left && x <= rect.right) return col;
      const distance = Math.abs(x - (rect.left + rect.width / 2));
      if (distance < bestDistance) {
        bestDistance = distance;
        best = col;
      }
    }
    return best;
  }

  function blockAt(x, y) {
    let best = null;
    let bestDistance = Infinity;
    for (const el of innerEl.querySelectorAll('.board__col > .block')) {
      const rect = el.getBoundingClientRect();
      if (!rect.width) continue;
      const dx = x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
      const dy = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0;
      const distance = Math.hypot(dx, dy);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = el;
      }
    }
    return best;
  }

  function autoScroll(event) {
    if (scrollerEl.scrollHeight <= scrollerEl.clientHeight + 1) return;
    const rect = scrollerEl.getBoundingClientRect();
    if (event.clientY > rect.bottom - SCROLL_EDGE) scrollerEl.scrollTop += SCROLL_STEP;
    else if (event.clientY < rect.top + SCROLL_EDGE) scrollerEl.scrollTop -= SCROLL_STEP;
  }

  function snapshot(selector) {
    return new Map([...innerEl.querySelectorAll(selector)].map((el) => [el, el.getBoundingClientRect()]));
  }

  function animate(before) {
    if (reduceMotion) return;
    for (const [el, prev] of before) {
      if (el === drag.el) continue;
      const next = el.getBoundingClientRect();
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (dx || dy) {
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
          { duration: DURATION, easing: EASING },
        );
      }
    }
  }

  function finish() {
    const current = drag;
    drag = null;
    lastEvent = null;
    if (frame) {
      cancelAnimationFrame(frame);
      frame = null;
    }
    if (!current?.active) return;
    suppressClick = true;
    innerEl.classList.remove('is-dragging-block');

    const from = current.clone.getBoundingClientRect();
    current.clone.remove();
    current.el.classList.remove('is-placeholder');
    if (!reduceMotion) {
      const to = current.el.getBoundingClientRect();
      current.el.animate(
        [
          { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` },
          { transform: 'translate(0, 0)' },
        ],
        { duration: DURATION, easing: EASING },
      );
    }
    onCommit();
  }

  return { isDragging: () => !!drag?.active };
}
