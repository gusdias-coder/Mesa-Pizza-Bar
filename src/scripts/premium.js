import {closeDialog} from './site.js';
const $ = s => document.querySelector(s);
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const bag = $('#bag'), count = $('.bag-count');

// Barra de pedido (celular)
const bar = document.createElement('button');
bar.type = 'button'; bar.className = 'order-bar';
bar.innerHTML = '<span></span><strong></strong>';
document.body.append(bar);
bar.addEventListener('click', () => $('.bag-trigger').click());
let last = 0;
function updateBar() {
  const n = Number(count.textContent);
  bar.classList.toggle('show', n > 0);
  document.body.classList.toggle('has-bar', n > 0);
  bar.firstChild.textContent = `Ver sacola · ${n} ${n === 1 ? 'item' : 'itens'}`;
  bar.lastChild.textContent = $('.bag-sum').textContent;
  const bump = n !== last; last = n;
  if (bump && n && !reduced.matches) bar.animate({scale:[1, 1.04, 1]}, 260);
}
new MutationObserver(updateBar).observe($('.bag-sum'), {childList:true, subtree:true, characterData:true});
updateBar();
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => bar.classList.toggle('away', e.isIntersecting)).observe($('.site-footer'));
}

// Arrastar para fechar
function dragClose(handle, dialog, enabled) {
  let y = null, d = 0;
  handle.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || e.target.closest('button,video') || !enabled()) return;
    y = e.clientY; d = 0; handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove', e => {
    if (y === null) return;
    d = Math.max(0, e.clientY - y); dialog.style.translate = `0 ${d}px`;
  });
  const end = e => {
    if (y === null) return;
    y = null; dialog.style.translate = '';
    if (e.type === 'pointerup' && d > 110) closeDialog();
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}
dragClose(bag.querySelector('header'), bag, () => innerWidth <= 600);
if ($('.lightbox')) dragClose($('.viewer'), $('.lightbox'), () => true);

const lite = navigator.connection?.saveData || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
root.classList.toggle('lite', lite);
bag.querySelector('[data-whatsapp]').addEventListener('click', () => {
  bag.querySelectorAll('.steps li').forEach((li, i) => { li.classList.add('done'); if (i === 3) li.setAttribute('aria-current','step'); else li.removeAttribute('aria-current'); });
});
const details = $('#details');
dragClose(details.querySelector('.product-photo'), details, () => innerWidth <= 600);

// Galeria: ampliação da origem, progresso e transições
const lightbox = $('.lightbox');
if (lightbox) {
  const viewer = $('.viewer'), caption = lightbox.querySelector('p');
  const {gallery} = JSON.parse($('#photos').textContent);
  const meter = document.createElement('i'); meter.className = 'meter'; meter.setAttribute('aria-hidden', 'true');
  viewer.after(meter);
  let origin, dir = 1;
  document.addEventListener('click', e => { origin = e.target.closest('[data-index],.video-card') || origin; }, true);
  lightbox.addEventListener('click', e => { const b = e.target.closest('[data-dir]'); if (b) dir = Number(b.dataset.dir); }, true);
  lightbox.addEventListener('close', () => { origin = null; });
  new MutationObserver(async () => {
    const media = viewer.firstElementChild;
    if (!media) return;
    const i = gallery.findIndex(([, text]) => text === caption.textContent);
    meter.hidden = i < 0;
    meter.style.setProperty('--p', (i + 1) / gallery.length);
    const from = origin?.getBoundingClientRect(); origin = null;
    if (reduced.matches) return;
    if (media.decode) await media.decode().catch(() => {});
    const to = media.getBoundingClientRect();
    if (from?.width && to.width) media.animate([{transformOrigin:'0 0', transform:`translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`}, {transformOrigin:'0 0', transform:'none'}], {duration:350, easing:'ease-out'});
    else media.animate([{opacity:0, translate:`${dir * 30}px 0`}, {opacity:1, translate:'0'}], {duration:300, easing:'ease-out'});
  }).observe(viewer, {childList:true});
}

// Ingredientes e destaques: a animação em si respeita a preferência no CSS.
document.querySelectorAll('.product[data-product]:not([data-product=""]) [data-description]').forEach(el => {
  if (el.closest('#details')) return;
  el.replaceChildren(...el.textContent.split(/(?<=,) /).flatMap((text, i) => {
    const s = document.createElement('span'); s.className = 'word'; s.style.setProperty('--i', i); s.textContent = text;
    return [s, ' '];
  }));
});
if ('IntersectionObserver' in window) {
  const seen = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.replace('pre', 'in'); seen.unobserve(e.target);
  }), {threshold:.15});
  document.querySelectorAll('.card').forEach(c => { c.classList.add('pre'); seen.observe(c); });
}

// Efeitos ligados a rolagem e ponteiro: montados e desmontados conforme a preferência.
const hero = $('.hero-frame'), stamp = $('.hero .stamp'), story = $('.process');
let running, observer, frame;
function stop() {
  running?.abort(); observer?.disconnect(); cancelAnimationFrame(frame);
  running = frame = null;
  if (stamp) stamp.style.rotate = '';
  $('.checks')?.style.removeProperty('background-position-x');
  hero?.style.removeProperty('--px'); hero?.style.removeProperty('--py');
  story?.classList.remove('scrolly');
  story?.querySelectorAll('figure').forEach(f => f.classList.remove('on'));
}
function start() {
  stop();
  if (reduced.matches) return;
  running = new AbortController();
  const options = {signal:running.signal, passive:true};
  const wide = matchMedia('(min-width:841px) and (min-height:560px)');
  const paint = () => {
    frame = null;
    const y = scrollY;
    if (hero) {
      if (stamp) stamp.style.rotate = y * .18 + 'deg';
      $('.checks').style.backgroundPositionX = y * .25 + 'px';
      if (innerWidth <= 740) hero.style.setProperty('--py', Math.min(y * .02, 6) + 'px');
    }
    if (!story) return;
    story.classList.toggle('scrolly', wide.matches);
    const r = story.getBoundingClientRect();
    const i = Math.max(0, Math.min(2, Math.floor(-r.top / (r.height - innerHeight) * 3)));
    story.querySelectorAll('figure').forEach((f, n) => f.classList.toggle('on', n === i));
  };
  const schedule = () => { frame ||= requestAnimationFrame(paint); };
  addEventListener('scroll', schedule, options);
  addEventListener('resize', schedule, options);
  paint();
  if (!hero) return;
  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5) * -8 + 'px');
    hero.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5) * -8 + 'px');
  }, options);
  const react = () => stamp?.animate({scale:[1, 1.14, .95, 1]}, {duration:520, easing:'ease-out'});
  stamp?.addEventListener('pointerdown', react, options);
  observer = new MutationObserver(react);
  observer.observe(hero.querySelector('.progress span'), {childList:true, characterData:true, subtree:true});
}
reduced.addEventListener('change', () => {
  // Só na mudança de preferência: encerra o que já estava em movimento.
  if (reduced.matches) document.getAnimations().forEach(a => { try { a.finish(); } catch { a.cancel(); } });
  start();
});
start();

const visit = $('#visita');
const invite = $('.invite');
if (visit && invite && 'IntersectionObserver' in window) {
  const key = 'mesa:review-asked';
  let seen = false;
  let timer;
  let previous;
  try { seen = Boolean(sessionStorage.getItem(key)); } catch {}
  function hide() {
    const restore = invite.contains(document.activeElement);
    invite.hidden = true;
    if (restore && !document.querySelector('dialog[open]')) previous?.focus({preventScroll:true});
  }
  function remember() {
    seen = true;
    try { sessionStorage.setItem(key,'1'); } catch {}
  }
  new IntersectionObserver(([entry])=>{
    clearTimeout(timer);
    if (!entry.isIntersecting) return hide();
    timer = setTimeout(()=>{
      if (seen || document.hidden || document.querySelector('dialog[open],nav.open') ||
          document.activeElement.matches('input,textarea,select')) return;
      remember();
      previous = document.activeElement === document.body ? visit.querySelector('a') : document.activeElement;
      invite.hidden = false;
    },3500);
  },{rootMargin:'-10% 0px -15%'}).observe(visit.querySelector('.visit-info'));
  invite.querySelectorAll('button').forEach(button=>button.onclick=hide);
  document.querySelectorAll('.rating').forEach(link=>link.addEventListener('click',()=>{remember();hide();}));
  document.addEventListener('keydown',event=>{ if(event.key==='Escape' && !invite.hidden) hide(); });
  for (const dialog of document.querySelectorAll('dialog')) {
    new MutationObserver(()=>{if(dialog.open) hide();}).observe(dialog,{attributes:true,attributeFilter:['open']});
  }
}
