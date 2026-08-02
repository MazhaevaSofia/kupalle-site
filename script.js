/* ==========================================================================
   «НИТИ ПАМЯТИ. ОБРАЗЫ ТРАДИЦИИ»
   Интерактивный плакат — белорусские куклы-берегини
   Без внешних зависимостей. Безопасно работает внутри iframe.
   ========================================================================== */

(function () {
  'use strict';

  /* ----------------------------------------------------------------------
     1. РАСКЛАДКА ПЛАКАТА

     Куклы визуально похожи между собой, поэтому порядок ячеек подобран так,
     чтобы ни одна пара «двойников» не оказалась рядом — ни по горизонтали,
     ни по вертикали, ни по диагонали. Группы схожести:

       • орнамент-«аист» (красная птица):  Гаспадыня, Яніна, Ганка, Купава
       • красные цветы на веточке:         Алеся, Заслава
       • оранжево-чёрные ромбы:            Жніўка, Пакроўка
       • холодная сине-голубая гамма:      Паўлінка, Ярына

     Одна универсальная перестановка не может удовлетворить это условие сразу
     для всех ширин сетки, поэтому для каждой раскладки хранится свой порядок.
     Нейтральные куклы (Спасена, Купалінка, Дажынка, Вербніца) разбивают пары.
     ---------------------------------------------------------------------- */

  var LAYOUTS = {
    7: ['hanka', 'zaslava', 'gaspadynya', 'verbnitsa', 'alesya', 'yaryna', 'kupava',
        'kupalinka', 'paulinka', 'zhniuka', 'dazhynka', 'yanina', 'pakrouka', 'spasena'],

    5: ['hanka', 'zhniuka', 'spasena', 'zaslava', 'yanina',
        'paulinka', 'dazhynka', 'verbnitsa', 'yaryna', 'pakrouka',
        'kupava', 'kupalinka', 'alesya', 'gaspadynya'],

    4: ['yanina', 'paulinka', 'kupalinka', 'kupava',
        'zhniuka', 'dazhynka', 'alesya', 'pakrouka',
        'zaslava', 'yaryna', 'verbnitsa', 'hanka',
        'gaspadynya', 'spasena'],

    3: ['hanka', 'zaslava', 'kupava',
        'paulinka', 'pakrouka', 'kupalinka',
        'spasena', 'dazhynka', 'verbnitsa',
        'alesya', 'zhniuka', 'yanina',
        'gaspadynya', 'yaryna'],

    2: ['kupava', 'spasena', 'pakrouka', 'paulinka', 'yanina', 'alesya', 'dazhynka',
        'verbnitsa', 'zaslava', 'gaspadynya', 'yaryna', 'zhniuka', 'hanka', 'kupalinka'],

    1: ['kupava', 'zaslava', 'hanka', 'paulinka', 'pakrouka', 'kupalinka', 'verbnitsa',
        'dazhynka', 'spasena', 'alesya', 'zhniuka', 'gaspadynya', 'yaryna', 'yanina']
  };

  var grid = document.getElementById('grid');
  var modal = document.getElementById('modal');
  if (!grid || !modal) return;

  var dialog = modal.querySelector('.modal__dialog');
  var modalImg = document.getElementById('modal-img');
  var modalTitle = document.getElementById('modal-title');
  var modalText = document.getElementById('modal-text');
  var modalCounter = document.getElementById('modal-counter');
  var btnPrev = modal.querySelector('[data-prev]');
  var btnNext = modal.querySelector('[data-next]');

  var dolls = Array.prototype.slice.call(grid.querySelectorAll('.doll'));
  var bySlug = {};
  dolls.forEach(function (el) { bySlug[el.dataset.slug] = el; });

  /* ----------------------------------------------------------------------
     2. ПЕРЕСТАНОВКА ПОД ТЕКУЩУЮ ШИРИНУ

     Число колонок задаётся в CSS (--cols) — это единственный источник правды.
     Переставляются реальные узлы DOM, поэтому порядок обхода по Tab всегда
     совпадает с тем, что человек видит на экране.
     ---------------------------------------------------------------------- */

  var currentCols = null;

  function readCols() {
    var raw = getComputedStyle(grid).getPropertyValue('--cols');
    var n = parseInt(raw, 10);
    return LAYOUTS[n] ? n : 4;
  }

  function applyLayout() {
    var cols = readCols();
    if (cols === currentCols) return;
    currentCols = cols;

    var active = document.activeElement;
    var order = LAYOUTS[cols];
    var fragment = document.createDocumentFragment();

    order.forEach(function (slug) {
      if (bySlug[slug]) fragment.appendChild(bySlug[slug]);
    });
    // страховка: если какой-то слаг не нашёлся, куклы всё равно не потеряются
    dolls.forEach(function (el) {
      if (!el.parentNode || el.parentNode !== fragment) fragment.appendChild(el);
    });

    grid.appendChild(fragment);

    // перенос узла может сбросить фокус — возвращаем его на место
    if (active && active !== document.body && document.contains(active)) {
      try { active.focus({ preventScroll: true }); } catch (e) { active.focus(); }
    }
    notifyHeight();
  }

  applyLayout();

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(applyLayout, 120);
  });

  /* ----------------------------------------------------------------------
     3. МОДАЛЬНАЯ КАРТОЧКА
     ---------------------------------------------------------------------- */

  var visualOrder = function () { return Array.prototype.slice.call(grid.children); };
  var currentIndex = -1;
  var lastFocused = null;
  var closeTimer = null;
  var pageRegions = [
    document.querySelector('.header'),
    document.querySelector('main'),
    document.querySelector('.footer')
  ].filter(Boolean);

  /* Пока карточка открыта, остальная страница скрыта от скринридеров */
  function hidePage(hide) {
    pageRegions.forEach(function (el) {
      if (hide) el.setAttribute('aria-hidden', 'true');
      else el.removeAttribute('aria-hidden');
    });
  }

  function fillCard(dollEl, index, total) {
    var slug = dollEl.dataset.slug;
    var name = dollEl.querySelector('.doll__name').textContent.trim();
    var thumb = dollEl.querySelector('img');

    modalImg.src = 'images/' + slug + '.jpg';
    modalImg.alt = thumb ? thumb.alt : 'Кукла-берегиня «' + name + '»';
    modalTitle.textContent = name;
    modalText.textContent = dollEl.querySelector('.doll__text').textContent.trim();
    modalCounter.textContent = (index + 1) + ' / ' + total;
    dialog.scrollTop = 0;
  }

  function preloadNeighbours(index) {
    var list = visualOrder();
    [-1, 1].forEach(function (step) {
      var el = list[(index + step + list.length) % list.length];
      if (!el) return;
      var img = new Image();
      img.src = 'images/' + el.dataset.slug + '.jpg';
    });
  }

  function show(index) {
    var list = visualOrder();
    currentIndex = (index + list.length) % list.length;
    fillCard(list[currentIndex], currentIndex, list.length);
    preloadNeighbours(currentIndex);
  }

  function openModal(dollEl) {
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    lastFocused = document.activeElement;

    show(visualOrder().indexOf(dollEl));

    modal.hidden = false;
    document.body.classList.add('is-locked');
    hidePage(true);
    // даём браузеру кадр, чтобы transition действительно проиграл
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { modal.classList.add('is-open'); });
    });
    dialog.focus();
  }

  function closeModal() {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    hidePage(false);

    closeTimer = setTimeout(function () {
      modal.hidden = true;
      modalImg.removeAttribute('src');
      closeTimer = null;
    }, 260);

    /* Возвращаем фокус на ту куклу, которую человек видел последней:
       если он листал карточки, это уже не та, с которой он начинал. */
    var list = visualOrder();
    var shown = list[currentIndex] ? list[currentIndex].querySelector('.doll__btn') : null;
    var target = shown || (document.contains(lastFocused) ? lastFocused : null);
    if (target) {
      try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
    }
    lastFocused = null;
  }

  grid.addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest('.doll__btn') : null;
    if (!btn) return;
    var dollEl = btn.closest('.doll');
    if (dollEl) openModal(dollEl);
  });

  modal.addEventListener('click', function (event) {
    if (event.target.closest('[data-close]')) { closeModal(); return; }
    if (event.target.closest('[data-prev]')) { show(currentIndex - 1); return; }
    if (event.target.closest('[data-next]')) { show(currentIndex + 1); }
  });

  /* Клавиатура: Esc — закрыть, стрелки — листать, Tab — не выходит за карточку */
  document.addEventListener('keydown', function (event) {
    if (modal.hidden) return;

    if (event.key === 'Escape') { event.preventDefault(); closeModal(); return; }
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(currentIndex - 1); return; }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(currentIndex + 1); return; }

    if (event.key === 'Tab') {
      var focusable = Array.prototype.filter.call(
        dialog.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])'),
        function (el) { return el.offsetParent !== null || el === dialog; }
      );
      if (!focusable.length) return;

      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      var active = document.activeElement;

      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* Свайп по карточке на телефоне — листает кукол */
  (function () {
    var startX = 0, startY = 0, tracking = false;

    dialog.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { tracking = false; return; }
      tracking = true;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });

    dialog.addEventListener('touchend', function (e) {
      if (!tracking) return;
      tracking = false;
      var touch = e.changedTouches[0];
      var dx = touch.clientX - startX;
      var dy = touch.clientY - startY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        show(currentIndex + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });
  })();

  /* ----------------------------------------------------------------------
     4. ВСТРАИВАНИЕ ЧЕРЕЗ IFRAME

     Сообщаем родительской странице свою высоту, чтобы школьный сайт мог
     подогнать размер фрейма. Если страница открыта напрямую — ничего не
     происходит.
     ---------------------------------------------------------------------- */

  function notifyHeight() {
    if (window.parent === window) return;
    try {
      window.parent.postMessage({
        type: 'niti-pamyati:height',
        height: Math.ceil(document.documentElement.scrollHeight)
      }, '*');
    } catch (e) { /* родитель на другом домене и не слушает — не страшно */ }
  }

  window.addEventListener('load', notifyHeight);
  window.addEventListener('resize', notifyHeight);
  if ('ResizeObserver' in window) {
    new ResizeObserver(notifyHeight).observe(document.documentElement);
  }
})();
