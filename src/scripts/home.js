import {base, photoURL} from '../data/catalog.js';
import {showDialog} from './site.js';

const {slides, gallery} = JSON.parse(document.querySelector('#photos').textContent);
const frame = document.querySelector('.hero-frame');
const lightbox = document.querySelector('.lightbox');
const viewer = document.querySelector('.viewer');
const progress = frame.querySelector('.progress');
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)');

function bindControls(container, surface, move) {
  container.querySelectorAll('[data-dir]').forEach(button =>
    button.addEventListener('click', () => move(Number(button.dataset.dir))));
  let start;
  surface.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  surface.addEventListener('touchend', event => {
    if (!start || event.target.closest('video')) return;
    const delta = event.changedTouches[0].clientX - start.clientX;
    const vertical = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(delta) > 45 && Math.abs(delta) > Math.abs(vertical) * 1.4) move(delta < 0 ? 1 : -1);
  }, {passive:true});
  container.addEventListener('keydown', event => {
    if (container.querySelector('video')) return;
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === 'ArrowRight') move(1);
  });
}

function newImage([name, alt], compact) {
  const image = new Image();
  image.alt = alt;
  image.src = photoURL(compact ? name+'-600' : name);
  return image;
}
let heroIndex = 0;
let pendingImage;
const rotation = frame.querySelector('.rotation');
let paused = false;
let visible = false;
let interacting = false;
let pointerMoving = false;
let idleTimer;
let timer;
function schedule() {
  clearTimeout(timer);
  timer = null;
  rotation.hidden = prefersReduced.matches;
  rotation.classList.toggle('paused',paused);
  rotation.setAttribute('aria-label', paused ? 'Reproduzir carrossel' : 'Pausar carrossel');
  if (paused || !visible || interacting || pointerMoving || document.hidden ||
      prefersReduced.matches || frame.querySelector(':focus-visible') || document.querySelector('dialog[open]')) return;
  timer = setTimeout(()=>moveSlide(1,true),6000);
}
rotation.onclick = () => { paused = !paused; schedule(); };
// Suspend while the mouse moves, then resume even if it rests on the image.
function resumePointer() {
  clearTimeout(idleTimer);
  pointerMoving = false;
  interacting = false;
  schedule();
}
frame.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || event.buttons) return;
  if (!pointerMoving) {
    pointerMoving = true;
    schedule();
  }
  clearTimeout(idleTimer);
  idleTimer = setTimeout(resumePointer, 650);
});
frame.addEventListener('pointerleave', resumePointer);
frame.addEventListener('pointerdown',()=>{ interacting=true; schedule(); });
for (const event of ['pointerup','pointercancel']) frame.addEventListener(event,()=>{ interacting=false; schedule(); });
frame.addEventListener('focusin',schedule);
frame.addEventListener('focusout',()=>queueMicrotask(schedule));
document.addEventListener('visibilitychange',schedule);
prefersReduced.addEventListener('change',schedule);
for (const dialog of document.querySelectorAll('dialog')) {
  new MutationObserver(schedule).observe(dialog,{attributes:true,attributeFilter:['open']});
}
if ('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{
  visible = entry.isIntersecting;
  schedule();
}).observe(frame);
schedule();
bindControls(frame,frame,moveSlide);
async function moveSlide(direction, automatic=false) {
  schedule();
  heroIndex = (heroIndex + direction + slides.length) % slides.length;
  const image = newImage(slides[heroIndex], frame.clientWidth * devicePixelRatio <= 600);
  pendingImage = image;
  try {
    await image.decode();
  } catch {
    if (pendingImage !== image) return;
    frame.querySelector('.slide-error').hidden = false;
    return;
  }
  if (pendingImage !== image) return;
  if (automatic && !timer) {
    heroIndex = Number(progress.querySelector('span').textContent) - 1;
    return;
  }
  frame.querySelector('.slide-error').hidden = true;
  image.classList.add('replaced');
  frame.querySelector('img[aria-hidden]')?.remove();
  const old = frame.querySelector('img');
  (old.closest('picture') || old).replaceWith(image);
  if (!prefersReduced.matches && image.naturalWidth && old.naturalWidth) {
    old.setAttribute('aria-hidden', 'true');
    image.after(old);
    image.animate([{transform:`translateX(${direction*5}%)`},{transform:'none'}], {duration:450,easing:'ease-out'});
    const fade = old.animate([{opacity:1,transform:'none'},{opacity:0,transform:`translateX(${direction*-5}%)`}], {duration:450,easing:'ease-out',fill:'forwards'});
    fade.oncancel = fade.onfinish = () => old.remove();
  }
  if (!prefersReduced.matches && !navigator.connection?.saveData) newImage(slides[(heroIndex + 1) % slides.length], frame.clientWidth * devicePixelRatio <= 600);
  progress.querySelector('span').textContent = String(heroIndex+1).padStart(2,'0');
  progress.style.setProperty('--progress', (heroIndex+1)/slides.length);
}

const shelf = document.querySelector('.shelf');
const highlights = document.querySelector('.highlights');
const shelfButtons = highlights.querySelectorAll('button[data-dir]');
function updateShelf() {
  shelfButtons[0].disabled = shelf.scrollLeft < 2;
  shelfButtons[1].disabled = shelf.scrollWidth - shelf.clientWidth - shelf.scrollLeft < 2;
}
shelfButtons.forEach(button => button.addEventListener('click', () => {
  const step = shelf.children[1].offsetLeft - shelf.children[0].offsetLeft;
  shelf.scrollBy({left:step * Number(button.dataset.dir),behavior:prefersReduced.matches?'instant':'smooth'});
}));
shelf.addEventListener('scroll',updateShelf,{passive:true});
window.addEventListener('resize', updateShelf);
updateShelf();

let position = 0;
function displayPhoto(index) {
  position = (index + gallery.length) % gallery.length;
  const image = newImage(gallery[position], false);
  viewer.querySelector('video')?.pause();
  viewer.replaceChildren(image);
  lightbox.querySelector('p').textContent = gallery[position][1];
  lightbox.querySelectorAll('[data-dir]').forEach(button=> button.hidden=false);
}
bindControls(lightbox,viewer,delta => {
  if (!viewer.querySelector('video')) displayPhoto(position + delta);
});
document.querySelectorAll('[data-index]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  displayPhoto(Number(link.dataset.index));
  showDialog(lightbox);
}));
document.querySelector('.video-card').addEventListener('click', () => {
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.muted = true;
  video.poster = photoURL('amigos-600');
  video.src = base+'videos/mesa.mp4';
  video.setAttribute('aria-label','Clientes brindam e dividem pizzas no salão da Mesa');
  viewer.replaceChildren(video);
  const caption = lightbox.querySelector('p');
  caption.textContent = 'A mesa em movimento';
  lightbox.querySelectorAll('[data-dir]').forEach(button => button.hidden=true);
  video.addEventListener('error', () => {
    if (!video.isConnected) return;
    caption.textContent = 'O vídeo não carregou. Veja as fotos da casa na galeria.';
    viewer.replaceChildren(newImage(['amigos', 'Uma fatia de pizza da Mesa'],true));
  });
  showDialog(lightbox);
  video.play().catch(()=>{ /* Os controles continuam disponíveis se a reprodução for bloqueada. */ });
});
lightbox.addEventListener('close', () => {
  if (lightbox.open) return;
  viewer.querySelector('video')?.pause();
  viewer.replaceChildren();
});

if ('IntersectionObserver' in window && !prefersReduced.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('seen');
        observer.unobserve(entry.target);
      }
    }
  }, {threshold:.08});
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}
