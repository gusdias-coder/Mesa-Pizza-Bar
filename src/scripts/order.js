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
const customer = bag.querySelector('#customer');
const serviceKey = storageKey + ':service';
const nextButton = bag.querySelector('[data-review]');
const whatsapp = bag.querySelector('[data-whatsapp]');
const back = bag.querySelector('[data-edit]');
let service = 'pickup';
let step = 0;
function restoreService() {
  if (!storageAvailable) return;
  try { service = localStorage.getItem(serviceKey) === 'delivery' ? 'delivery' : 'pickup'; }
  catch { memoryOnly(); }
}
function chooseService(value) {
  service = value === 'delivery' ? 'delivery' : 'pickup';
  try { localStorage.setItem(serviceKey,service); } catch { memoryOnly(); }
}
function field(name) {
  return customer.elements.namedItem(name).value.trim().replace(/\s+/g,' ');
}
function makeMessage() {
  const delivery = service === 'delivery';
  const lines = Array.from(cart, ([slug,n]) => {
    const item = bySlug.get(slug);
    return n+' × '+item.name+' — '+price(n*item.cents);
  });
  return [
    'Olá, Mesa! Gostaria de fazer um pedido para '+(delivery?'entrega':'retirada')+'.',
    'Nome: '+field('customerName'), '', ...lines,
    'Subtotal: '+price(total()), '',
    ...(delivery ? [
      'Endereço: '+field('street')+', '+field('number'),
      ...(field('extra') ? ['Complemento: '+field('extra')] : []),
      'Bairro: '+field('district')+' • Cidade: '+field('city'),
      ...(field('zip') ? ['CEP: '+field('zip')] : [])
    ] : ['Retirada na Rua Dinarte Ribeiro, 17.']),
    ...(field('notes') ? ['Observações: '+field('notes')] : []),
    '', delivery ? 'Podem confirmar a entrega neste endereço, o frete, o total e o prazo?'
      : 'Podem confirmar a disponibilidade, o total e o horário de retirada?'
  ].join('\n');
}
function showReview(stage) {
  step = Number(stage);
  reviewing = step > 0;
  const delivery = service === 'delivery';
  bag.querySelector('[value="'+service+'"]').checked = true;
  bag.querySelector('#bag-title').textContent = ['Sua sacola','Seus dados','Resumo do pedido'][step];
  bag.querySelector('fieldset').hidden = !cart.size || reviewing;
  items.hidden = reviewing;
  back.hidden = !reviewing;
  back.setAttribute('aria-label',step===2?'Editar dados':'Voltar à sacola');
  customer.hidden = step!==1;
  customer.querySelector('.address').hidden = !delivery;
  customer.querySelectorAll('.address input').forEach(el=>el.disabled=!delivery);
  bag.querySelector('.review').hidden = step!==2;
  bag.querySelector('.goomer').hidden = !cart.size || !delivery || step===1;
  const note = bag.querySelector('.service-note');
  note.hidden = !cart.size;
  note.textContent = delivery
    ? 'Consulte a área de entrega, o frete e o prazo pelo WhatsApp. Se preferir o Goomer, monte o pedido novamente por lá.'
    : 'Retirada na Rua Dinarte Ribeiro, 17. Combine o horário com a Mesa.';
  nextButton.hidden = step===2;
  nextButton.firstChild.textContent = step===1?'Revisar pedido ':'Continuar ';
  whatsapp.hidden = step!==2;
  whatsapp.removeAttribute('href');
  bag.querySelector('.message').textContent='';
  if (step!==2) return;
  const message = makeMessage();
  const url = new URL(channels.pickup);
  url.searchParams.set('text',message);
  whatsapp.href = url.href;
  bag.querySelector('#review-label').textContent = 'Confira antes de enviar';
  bag.querySelector('.message').textContent = message;
  bag.querySelector('.copy-note').textContent = 'No WhatsApp, toque em Enviar para falar com a Mesa.';
}
function advance(stage) {
  showReview(stage);
  bag.querySelector('.drawer-body').scrollTop = 0;
  bag.scrollTop = 0;
  (reviewing ? back : nextButton).focus({preventScroll:true});
}
bag.querySelector('fieldset').addEventListener('change',e=>{
  chooseService(e.target.value);
  showReview(0);
});
customer.addEventListener('input',e=>e.target.setCustomValidity(''));
function reviewDetails() {
  for (const input of customer.querySelectorAll('input:enabled[required]')) {
    input.setCustomValidity(input.value.trim() ? '' : 'Preencha este campo.');
  }
  if (customer.reportValidity()) advance(2);
}
customer.addEventListener('submit',e=>{ e.preventDefault(); reviewDetails(); });
nextButton.addEventListener('click',()=>step===0 ? advance(1) : reviewDetails());
back.addEventListener('click',()=>advance(Math.max(0,step-1)));
bag.addEventListener('close',()=>{if(!bag.open) showReview(0);});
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
  if (service) chooseService(service);
  else restoreService();
  renderBag();
  showDialog(bag);
  bag.querySelector('.drawer-body').scrollTop = 0;
}
document.querySelectorAll('[data-bag]').forEach(button => button.addEventListener('click', () => openBag()));
document.querySelectorAll('[data-service]').forEach(button => button.addEventListener('click', () => {
  const service = button.dataset.service;
  if (cart.size) return openBag(service);
  chooseService(service);
  const delivery = service === 'delivery';
  const info = document.querySelector('#info');
  const title = delivery ? 'Entrega em casa' : 'Retirada na Mesa';
  const description = delivery ? 'Informe seu endereço para consultar o frete e o prazo com a Mesa.' : 'A retirada na Dinarte Ribeiro, 17, é combinada com a casa pelo WhatsApp.';
  info.querySelector('h2').textContent = title;
  info.querySelector('p').textContent = description+' Escolha os itens e revise o pedido antes de abrir o WhatsApp.';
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
  restoreService();
  readCart();
  if (reviewing) warn('A sacola mudou. Revise os itens antes de continuar.');
  renderBag();
}
window.addEventListener('storage', event => {
  if (!event.key || event.key === storageKey || event.key === serviceKey) sync();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) sync();
});
sync();
