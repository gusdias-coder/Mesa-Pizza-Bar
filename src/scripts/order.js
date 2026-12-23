import {bySlug, photoURL, price, channels, productURL} from '../data/catalog.js';
import {showDialog, closeDialog} from './site.js';

const bag = document.querySelector('#bag');
const details = document.querySelector('#details');
const items = bag.querySelector('#bag-items');
const toast = document.querySelector('.toast');
const warning = bag.querySelector('.warning');
const storageKey = 'mesa:demo:sacola:v1';
const quantityLimit = 99;
let cart = new Map();
let storageAvailable = true;
let reviewing = false;
let timeout;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let thumbnail;

function highlight(element) {
  if (reduceMotion.matches || !element.getClientRects().length) return;
  element.animate([{backgroundColor:'#e1e6c1'}, {backgroundColor:'transparent'}], {duration:160});
}

function animateAddition(panel) {
  thumbnail?.remove();
  if (reduceMotion.matches) return;
  const button = document.querySelector('.bag-trigger');
  const image = panel.querySelector('.product-photo img');
  const start = image?.getBoundingClientRect();
  if (innerWidth < 960 || !image?.naturalWidth || start.top < 0 || start.bottom > innerHeight) {
    button.animate([{backgroundColor:'#66884b'}, {backgroundColor:'#3b602e'}], {duration:220});
    return;
  }
  const end = button.getBoundingClientRect();
  const x = start.left + start.width / 2;
  const y = start.top + start.height / 2;
  const clone = new Image();
  thumbnail = clone;
  clone.alt = '';
  clone.src = image.currentSrc;
  clone.className = 'flying-photo';
  clone.style.left = (x-27)+'px';
  clone.style.top = (y-27)+'px';
  document.body.append(clone);
  const dx = end.left + end.width / 2 - x;
  const dy = end.top + end.height / 2 - y;
  const movement = clone.animate([
    {transform:'translate(0,0)',opacity:1},
    {transform:'translate('+dx+'px,'+dy+'px) scale(.32)',opacity:.25}
  ],{duration:250,easing:'ease-in'});
  movement.oncancel = movement.onfinish = () => clone.remove();
}

function warn(message) {
  warning.textContent = message;
  warning.hidden = false;
}
function memoryOnly() {
  storageAvailable = false;
  warn('Não foi possível salvar a sacola neste navegador. Os itens ficam disponíveis somente nesta página.');
}
function readCart() {
  if (!storageAvailable) return;
  let saved;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    memoryOnly();
    return;
  }
  const next = new Map();
  let changed = false;
  if (saved) {
    try {
      const rows = JSON.parse(saved);
      if (!Array.isArray(rows)) throw new Error('Formato de sacola inválido');
      for (const row of rows) {
        const product = bySlug.get(row?.slug);
        if (product?.cents == null || !Number.isSafeInteger(row.quantity)
          || row.quantity < 1 || row.quantity > quantityLimit || next.has(row.slug)) {
          changed = true;
          continue;
        }
        if (row.lastPrice !== product.cents) changed = true;
        next.set(row.slug, row.quantity);
      }
    } catch {
      changed = true;
    }
  }
  cart = next;
  if (changed) warn('Alguns itens ou preços mudaram. Confira o resumo da sacola.');
}
function writeCart() {
  if (!storageAvailable) return;
  const rows = Array.from(cart, ([slug, quantity]) => ({
    slug, quantity, lastPrice: bySlug.get(slug).cents
  }));
  try {
    localStorage.setItem(storageKey, JSON.stringify(rows));
  } catch {
    memoryOnly();
  }
}

function changeQuantity(slug, delta) {
  const apply = () => {
    readCart();
    const before = cart.get(slug) || 0;
    const after = delta === 0 ? 0 : Math.max(0,Math.min(before + delta,quantityLimit));
    if (after === 0) cart.delete(slug);
    else cart.set(slug,after);
    writeCart();
    renderBag();
    return after - before;
  };
  // A leitura dentro do bloqueio preserva a edição feita por outra aba.
  return navigator.locks ? navigator.locks.request(storageKey,apply) : Promise.resolve(apply());
}

function buildRow(product, quantity) {
  const {slug, name, photo, cents} = product;
  const row = document.querySelector('#bag-row').content.firstElementChild.cloneNode(true);
  row.dataset.key = slug;
  if (photo) {
    const image = new Image();
    image.alt = '';
    image.src = photoURL(photo === 'carbonara' ? 'carbonara-600' : photo);
    row.querySelector('.bag-thumb').replaceChildren(image);
    row.classList.toggle('drink',product.category === 'Bebidas');
  }
  row.querySelector('h3').textContent = name;
  row.querySelector('strong').textContent = price(cents * quantity);
  row.querySelector('output').textContent = quantity;
  const minus = row.querySelector('[data-minus]');
  const plus = row.querySelector('[data-plus]');
  minus.disabled = quantity <= 1;
  plus.disabled = quantity >= quantityLimit;
  minus.setAttribute('aria-label','Diminuir quantidade de '+name);
  plus.setAttribute('aria-label','Aumentar quantidade de '+name);
  row.querySelector('[data-remove]').setAttribute('aria-label','Remover '+name);
  return row;
}
function total() {
  let subtotal = 0;
  for (const [slug, quantity] of cart) subtotal += bySlug.get(slug).cents * quantity;
  return subtotal;
}

function renderBag() {
  const count = [...cart.values()].reduce((sum, quantity)=>sum+quantity,0);
  const counter = document.querySelector('.bag-count');
  if (Number(counter.textContent) !== count && !reduceMotion.matches) {
    counter.animate([{transform:'scale(1)'},{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:160});
  }
  counter.textContent = count;
  bag.querySelector('.bag-empty').hidden = !!count;
  bag.querySelector('.drawer-bottom').hidden = !count;
  const rows = Array.from(cart, ([slug, quantity])=>buildRow(bySlug.get(slug),quantity));
  items.replaceChildren(...rows);
  const subtotal = bag.querySelector('.subtotal span:last-child');
  const nextPrice = price(total());
  if (subtotal.textContent !== nextPrice) highlight(subtotal);
  subtotal.textContent = nextPrice;
  showReview(false);
}
function selectService() {
  const pickup = bag.querySelector('input:checked').value === 'pickup';
  const note = bag.querySelector('.service-note');
  note.textContent = pickup
    ? 'Retirada na Rua Dinarte Ribeiro, 17. A casa confirma o pedido pelo WhatsApp.'
    : 'Prazo, taxa e disponibilidade são consultados no Goomer. A sacola não é transferida automaticamente.';
  return pickup;
}

function showReview(open) {
  reviewing = open;
  bag.querySelector('#bag-title').textContent = open ? 'Resumo do pedido' : 'Sua sacola';
  bag.querySelector('fieldset').hidden = !cart.size || open;
  bag.querySelector('.service-note').hidden = !cart.size;
  bag.querySelector('.review').hidden = !open;
  bag.querySelector('[data-edit]').hidden = !open;
  bag.querySelector('[data-review]').hidden = open;
  items.hidden = open;
  const pickup = selectService();
  if (!open) return;
  const lines = Array.from(cart, ([slug, quantity]) => {
    const {name,cents} = bySlug.get(slug);
    return quantity + ' × ' + name + ' — ' + price(quantity * cents);
  });
  const message = [
    pickup ? 'Olá! Gostaria de consultar a retirada destes itens:' : 'Entrega pelo Goomer',
    ...lines,
    'Subtotal de referência: '+price(total()),
    pickup ? 'Podem confirmar a disponibilidade e o valor?' : 'Taxa de entrega a consultar.'
  ].join('\n');
  bag.querySelector('#review-label').textContent = pickup ? 'Prévia do WhatsApp' : 'Lista para o delivery';
  // Mantém a prévia local. A URL nunca é usada para navegar na demonstração.
  const url = new URL(pickup ? channels.pickup : channels.delivery);
  if (pickup) url.searchParams.set('text', message);
  bag.querySelector('.message').textContent = pickup ? url.searchParams.get('text') : message;
  bag.querySelector('.copy-note').textContent = '';
}
bag.querySelector('fieldset').addEventListener('change',selectService);
bag.querySelector('[data-review]').addEventListener('click', () => {
  showReview(true);
  bag.querySelector('.drawer-body').scrollTop = 0;
  bag.scrollTop = 0;
  bag.querySelector('[data-edit]').focus();
});
bag.querySelector('[data-edit]').addEventListener('click', () => {
  showReview(false);
  bag.querySelector('[data-review]').focus();
});
bag.querySelector('[data-copy]').addEventListener('click', async () => {
  const note = bag.querySelector('.copy-note');
  try {
    await navigator.clipboard.writeText(bag.querySelector('.message').textContent);
    note.textContent = 'Resumo copiado.';
  } catch {
    note.textContent = 'Selecione o texto acima para copiar o resumo.';
  }
});
items.addEventListener('click', async event => {
  const control = event.target.closest('button');
  if (!control) return;
  const slug = control.closest('[data-key]').dataset.key;
  const delta = control.hasAttribute('data-minus') ? -1 : control.hasAttribute('data-plus') ? 1 : 0;
  await changeQuantity(slug,delta);
  const row = items.querySelector('[data-key="'+slug+'"]');
  const next = row?.querySelector(delta===1 ? '[data-plus]:enabled' : '[data-minus]:enabled')
    || row?.querySelector('button:enabled') || items.querySelector('button:enabled') || bag.querySelector('[data-close]');
  next.focus({preventScroll:true});
});
function openBag(service) {
  toast.hidden = true;
  readCart();
  if (service) bag.querySelector('[value="'+service+'"]').checked = true;
  renderBag();
  showDialog(bag);
  bag.querySelector('.drawer-body').scrollTop = 0;
}
document.querySelectorAll('[data-bag]').forEach(button => button.addEventListener('click', () => openBag()));
document.querySelectorAll('[data-service]').forEach(button => button.addEventListener('click', () => {
  const service = button.dataset.service;
  if (cart.size) return openBag(service);
  const delivery = service === 'delivery';
  const info = document.querySelector('#info');
  const title = delivery ? 'Entrega pelo Goomer' : 'Retirada na Mesa';
  const description = delivery ? 'No delivery, o Goomer informa a taxa e o prazo para seu endereço.' : 'A retirada na Dinarte Ribeiro, 17, é combinada com a casa pelo WhatsApp.';
  info.querySelector('h2').textContent = title;
  info.querySelector('p').textContent = description+' Monte sua sacola para ver como fica o resumo, sem enviar um pedido.';
  showDialog(info);
}));

function updateProduct(panel, quantity) {
  const product = bySlug.get(panel.dataset.product);
  if (Number(panel.querySelector('output').textContent) !== quantity) highlight(panel.querySelector('.stepper'));
  panel.querySelector('output').textContent = quantity;
  panel.querySelector('[data-minus]').disabled = quantity <= 1;
  panel.querySelector('[data-plus]').disabled = quantity >= quantityLimit;
  panel.querySelector('[data-price]').textContent = product.cents == null ? price(null) : price(product.cents * quantity);
  panel.querySelector('.purchase').hidden = product.cents == null;
}
document.querySelectorAll('a[data-slug]').forEach(link => {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    const product = bySlug.get(link.dataset.slug);
    const panel = details.querySelector('.product');
    const container = panel.querySelector('.product-photo');
    container.querySelector('img')?.remove();
    container.querySelector('.empty-photo').hidden = !!product.photo;
    panel.dataset.product = product.slug;
    panel.classList.toggle('drink',product.category === 'Bebidas');
    if (product.photo) {
      const photo = new Image();
      photo.src = photoURL(product.photo);
      photo.alt = product.name;
      container.append(photo);
    }
    panel.querySelector('h2').textContent = product.name;
    panel.querySelector('[data-category]').textContent = product.category;
    panel.querySelector('[data-description]').textContent = product.description || '';
    updateProduct(panel,1);
    showDialog(details,productURL(product.slug));
  });
});
document.querySelectorAll('.product').forEach(panel => {
  if (panel.dataset.product) updateProduct(panel,1);
  panel.addEventListener('click', async event => {
    const control = event.target.closest('button');
    if (!control) return;
    const quantity = Number(panel.querySelector('output').textContent);
    if (control.hasAttribute('data-minus')) return updateProduct(panel,quantity-1);
    if (control.hasAttribute('data-plus')) return updateProduct(panel,quantity+1);
    const slug = panel.dataset.product;
    if (!control.hasAttribute('data-add') || bySlug.get(slug).cents == null) return;
    control.disabled = true;
    const added = await changeQuantity(slug,quantity);
    control.disabled = false;
    if (added > 0) animateAddition(panel);
    if (details.open) closeDialog();
    updateProduct(panel,1);
    clearTimeout(timeout);
    toast.querySelector('span').textContent = added < quantity
      ? 'Limite de 99 unidades atingido.' : 'Adicionado à sacola';
    toast.hidden = false;
    timeout = setTimeout(() => { if (!toast.matches(':focus-within')) toast.hidden = true; },3600);
  });
});
function sync() {
  readCart();
  if (reviewing) warn('A sacola mudou. Revise os itens antes de continuar.');
  renderBag();
}
window.addEventListener('storage', event => {
  if (!event.key || event.key === storageKey) sync();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) sync();
});
sync();
