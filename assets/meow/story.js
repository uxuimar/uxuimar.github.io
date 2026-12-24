(() => {
  const scope = document.getElementById('meow');
  if (!scope) return;
  const find = selector => scope.querySelector(selector);
  const rail = find('.rail'), dialog = find('dialog'), image = find('dialog img');
  const slides = [...scope.querySelectorAll('[data-view] img')];
  const translations = [];
  for (const [attr, key] of [['data-meow-es', null], ['data-es-alt','alt'], ['data-es-aria-label','aria-label']]) {
    for (const node of scope.querySelectorAll('['+attr+']')) {
      const en = key ? node.getAttribute(key) : node.textContent;
      const es = node.getAttribute(attr);
      translations.push(spanish => {
        const value = spanish ? es : en;
        if (key) node.setAttribute(key,value);
        else node.textContent = value;
      });
    }
  }
  function translate(lang) {
    translations.forEach(update => update(/^es/i.test(lang)));
  }
  translate(new URLSearchParams(location.search).get('lang') || document.documentElement.lang);
  document.addEventListener('portfolio:languagechange', event => translate(event.detail.language));
  function select(value) {
    scope.querySelectorAll('[data-test]').forEach(button => button.setAttribute('aria-pressed', button.dataset.test === value));
    scope.querySelectorAll('[data-result]').forEach(panel => panel.hidden = panel.dataset.result !== value);
  }
  select('0');
  let current = 0;
  function show(index) {
    if (!dialog || !slides.length) return;
    current = (index + slides.length) % slides.length;
    image.src = slides[current].src;
    image.alt = slides[current].alt;
    image.className = current ? 'phone' : 'fit';
    dialog.setAttribute('aria-label', image.alt);
    find('[data-act=zoom]').textContent = 'Zoom +';
    if (!dialog.open) dialog.showModal();
    image.parentElement.scrollTo(0,0);
  }
  function activeIndex() {
    return Math.round(rail.scrollLeft / (rail.clientWidth || 1));
  }
  function move(step) {
    if (!rail) return;
    const target = Math.min(rail.children.length - 1, Math.max(0, activeIndex() + step));
    rail.scrollTo({left:target * rail.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function count() {
    const index = activeIndex();
    const total = rail.children.length;
    const output = find('output');
    const label = (index + 1) + ' / ' + total;
    if (output.textContent !== label) output.textContent = label;
    find('[data-step="-1"]').disabled = index === 0;
    find('[data-step="1"]').disabled = index === total - 1;
    Array.from(rail.children).forEach((slide,i) => slide.inert = i !== index);
  }
  if (rail) {
    rail.addEventListener('scroll',count);
    new ResizeObserver(count).observe(rail);
  }
  scope.addEventListener('click',event => {
    const button = event.target.closest('button');
    if (!button) return;
    const {view,step,test,act} = button.dataset;
    if (view != null) show(slides.indexOf(button.querySelector('img')));
    if (step) move(+step);
    if (test != null) select(test);
    if (act === 'close') dialog.close();
    if (act === 'prev') show(current-1);
    if (act === 'next') show(current+1);
    if (act === 'zoom') button.textContent = image.classList.toggle('big')?'Zoom −':'Zoom +';
  });
  scope.addEventListener('keydown',event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    const step = event.key === 'ArrowLeft' ? -1 : 1;
    if (dialog?.open) show(current+step);
    else if (rail?.contains(event.target)) move(step);
    else return;
    event.preventDefault();
  });
})();
