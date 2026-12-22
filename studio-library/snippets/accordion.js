/* Плавный аккордеон на <details>: открывается и закрывается анимацией высоты (WAAPI), без библиотек.
   Подключение: <script src="accordion.js" defer></script>. Разметка обычная: <details name="группа"><summary>…</summary><p>…</p></details>.
   Без JS работает штатный <details>, name сохраняется. С JS name снимается и группа ведётся здесь, чтобы закрытие соседа тоже было плавным.
   Во время закрытия на details стоит data-closing: иконку в summary поворачивай по details[open]:not([data-closing]).
   При prefers-reduced-motion переключается мгновенно. Прерывается на середине в обе стороны. */
(function () {
  'use strict';
  var DURATION = 380;
  var EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var items = document.querySelectorAll('details');
  if (!items.length || !('animate' in Element.prototype)) return;

  function closedHeight(details) {
    var cs = getComputedStyle(details);
    var summary = details.querySelector('summary');
    var top = details.getBoundingClientRect().top;
    var bottom = summary.getBoundingClientRect().bottom;
    return bottom - top + parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
  }

  function finish(details, opening) {
    details.open = opening;
    details.removeAttribute('data-closing');
    details.style.overflow = '';
    details._acc = null;
  }

  function run(details, opening) {
    var from = details.offsetHeight;
    if (details._acc) details._acc.cancel();
    if (reduceMotion.matches) { finish(details, opening); return; }

    details.style.overflow = 'hidden';
    if (opening) { details.open = true; details.removeAttribute('data-closing'); }
    else { details.setAttribute('data-closing', ''); }
    var to = opening ? details.scrollHeight + (details.offsetHeight - details.clientHeight) : closedHeight(details);
    if (opening) to = Math.max(to, details.offsetHeight);

    var body = details.querySelectorAll('summary ~ *');
    for (var i = 0; i < body.length; i++) {
      body[i].animate({ opacity: opening ? [0, 1] : [1, 0] }, { duration: DURATION, easing: EASING });
    }
    var anim = details.animate({ height: [from + 'px', to + 'px'] }, { duration: DURATION, easing: EASING });
    details._acc = anim;
    anim.onfinish = function () { finish(details, opening); };
  }

  function closeOthers(details, group) {
    for (var i = 0; i < items.length; i++) {
      var other = items[i];
      if (other !== details && other.dataset.accGroup === group && other.open && !other.hasAttribute('data-closing')) run(other, false);
    }
  }

  Array.prototype.forEach.call(items, function (details) {
    var summary = details.querySelector('summary');
    if (!summary) return;
    var group = details.getAttribute('name');
    if (group) { details.dataset.accGroup = group; details.removeAttribute('name'); }
    summary.addEventListener('click', function (event) {
      event.preventDefault();
      var opening = !details.open || details.hasAttribute('data-closing');
      if (opening && group) closeOthers(details, group);
      run(details, opening);
    });
  });
})();
