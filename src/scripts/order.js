import {variants, bySlug, photoURL, price, channels, productURL} from '../data/catalog.js';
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
let shown = 0;
let counting;
let selection = 0;
let named;
function nameImage(image) {
  if (named) named.style.viewTransitionName = '';
  named = image;
  if (image) image.style.viewTransitionName = 'pizza';
}
function transitionPizza(update) {
  const transition = document.startViewTransition(update);
  // Transições puladas rejeitam estas promessas; o conteúdo já foi tratado no callback.
  transition.ready.catch(()=>{});
  transition.updateCallbackDone.catch(error => console.error(error));
  return transition.finished.catch(()=>{});
}
// Fechar, voltar ou abrir a sacola invalida uma abertura pendente.
window.addEventListener('popstate', () => selection++);
document.addEventListener('click', event => {
  if (event.target.closest('[data-bag],[data-service],[data-close]')) selection++;
}, true);

function highlight(element) {
  if (reduceMotion.matches || !element.getClientRects().length) return;
  element.animate([{backgroundColor:'#e1e6c1'}, {backgroundColor:'transparent'}], {duration:160});
}

function animateAddition(panel) {
  thumbnail?.remove();
  if (reduceMotion.matches) return;
  const bar = document.querySelector('.order-bar');
  const button = innerWidth <= 830 && bar && !bar.classList.contains('away') ? bar : document.querySelector('.bag-trigger');
  const image = panel.querySelector('.product-photo img');
  const start = image?.getBoundingClientRect();
  if (!image?.naturalWidth || start.bottom < 0 || start.top > innerHeight) return;
  const x = start.left + start.width / 2;
  const y = Math.max(40, Math.min(start.top + start.height / 2, innerHeight - 40));
  const clone = new Image();
  thumbnail = clone;
  clone.alt = '';
  clone.src = image.currentSrc;
  clone.className = 'flying-photo';
  clone.style.left = (x-27)+'px';
  clone.style.top = (y-27)+'px';
  document.body.append(clone);
  // A barra pode ainda estar subindo: usa a posição final dela.
  const end = button.getBoundingClientRect();
  const dx = end.left + end.width / 2 - x;
  const dy = (button === bar ? innerHeight - 40 : end.top + end.height / 2) - y;
  const movement = clone.animate([
    {transform:'translate(0,0) scale(1.3)'},
    {transform:`translate(${dx*.5}px,${Math.min(dy,0)*.5-110}px) scale(1)`, offset:.5},
    {transform:`translate(${dx}px,${dy}px) scale(.3)`,opacity:.3}
  ],{duration:innerWidth < 600 ? 450 : 650,easing:'ease-in-out'});
  movement.oncancel = () => clone.remove();
  movement.onfinish = () => {
    clone.remove();
    button.animate({scale:[1,1.12,.96,1]},300);
  };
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
        const product = variants.get(row?.slug);
        if (!product && bySlug.has(row?.slug)) {
          warn('Escolha novamente o tamanho de '+bySlug.get(row.slug).name+' no cardápio.');
          continue;
        }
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
    slug, quantity, lastPrice: variants.get(slug).cents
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
  for (const [slug, quantity] of cart) subtotal += variants.get(slug).cents * quantity;
  return subtotal;
}

function renderBag() {
  const count = [...cart.values()].reduce((sum, quantity)=>sum+quantity,0);
  const counter = document.querySelector('.bag-count');
  if (Number(counter.textContent) !== count && !reduceMotion.matches) {
    counter.animate([{transform:'scale(1)'},{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:160});
  }
  counter.textContent = count;
  document.querySelector('.bag-sum').textContent = count ? price(total()) : '';
  bag.querySelector('.bag-empty').hidden = !!count;
  bag.querySelector('.drawer-bottom').hidden = !count;
  const rows = Array.from(cart, ([slug, quantity])=>buildRow(variants.get(slug),quantity));
  items.replaceChildren(...rows);
  const subtotal = bag.querySelector('.subtotal span:last-child');
  const nextPrice = price(total());
  if (subtotal.textContent !== nextPrice) highlight(subtotal);
  cancelAnimationFrame(counting);
  const to = total(), from = shown;
  shown = to;
  if (reduceMotion.matches || !bag.open || from === to) subtotal.textContent = nextPrice;
  else {
    const t0 = performance.now();
    const tick = now => {
      const k = Math.max(0, Math.min((now - t0) / 300, 1));
      subtotal.textContent = price(Math.round(from + (to - from) * k));
      if (k < 1) counting = requestAnimationFrame(tick);
    };
    counting = requestAnimationFrame(tick);
  }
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
    const item = variants.get(slug);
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
  const steps = bag.querySelector('.steps');
  steps.hidden = !cart.size;
  [...steps.children].forEach((li,i) => {
    li.classList.toggle('done', i <= step);
    if (i === step) li.setAttribute('aria-current','step');
    else li.removeAttribute('aria-current');
  });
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
  if (delta === 0 && !reduceMotion.matches) {
    const line = control.closest('[data-key]');
    line.style.overflow = 'hidden';
    await line.animate([{height:line.offsetHeight+'px',opacity:1},{height:0,opacity:0,paddingBlock:0}],{duration:220,fill:'forwards'}).finished.catch(()=>{});
  }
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
  if (!bag.open) items.querySelectorAll('.bag-row').forEach((row,i) => {
    row.classList.add('entering');
    row.style.animationDelay = i*50+'ms';
    row.addEventListener('animationend', () => row.classList.remove('entering'), {once:true});
  });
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

function configure(panel, product) {
  panel.dataset.product = product.slug;
  const options = panel.querySelector('.options');
  options.hidden = !product.sizes;
  if (!product.sizes) return;
  const selector = options.querySelector('[data-size]');
  const people = options.querySelector('[data-people]');
  people.value = '';
  selector.disabled = product.sizes.length === 1;
  selector.replaceChildren(...product.sizes.map(size => new Option(
    [size.label, size.cm && size.cm+' cm', size.slices && size.slices+' fatias',
      size.serves && 'até '+size.serves+' pessoas',price(size.cents)].filter(Boolean).join(' · '),size.key)));
  selector.value = (product.sizes.find(size=>size.cents!=null) || product.sizes[0]).key;
  const guide = options.querySelector('[data-guide]');
  const ask = options.querySelector('[data-ask]');
  function refresh(suggest) {
    const n = Number(people.value);
    const choices = product.sizes.filter(size=>size.serves>0 && size.cents!=null);
    const best = choices.sort((a,b)=>Math.ceil(n/a.serves)*a.cents - Math.ceil(n/b.serves)*b.cents)[0];
    if (suggest && n && best) selector.value = best.key;
    const selected = product.sizes.find(size=>size.key===selector.value);
    panel.dataset.product = selected.key;
    guide.textContent = n && selected.serves
      ? 'Sugestão aproximada para o grupo: '+Math.ceil(n/selected.serves)+' un. Ajuste a quantidade abaixo.'
      : 'Consulte a casa sobre medidas e rendimento.';
    ask.href = channels.pickup+'?text='+encodeURIComponent('Olá, Mesa! Quais são os tamanhos, valores e rendimento da pizza '+product.name+'?'+(n?' Somos '+n+' pessoa(s).':''));
    updateProduct(panel,Number(panel.querySelector('output').textContent));
  }
  people.onchange = () => refresh(true);
  selector.onchange = () => refresh(false);
  refresh(false);
}
function updateProduct(panel, quantity) {
  const product = variants.get(panel.dataset.product);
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
    const note = container.querySelector('.photo-note');
    note.hidden = !product.photoNote;
    note.textContent = product.photoNote || '';
    configure(panel,product);
    panel.classList.toggle('drink',product.category === 'Bebidas');
    if (product.photo) {
      const photo = new Image();
      photo.src = photoURL(product.photo);
      photo.alt = product.photoAlt || product.name;
      container.append(photo);
    }
    panel.querySelector('h2').textContent = product.name;
    panel.querySelector('[data-category]').textContent = product.category;
    panel.querySelector('[data-description]').replaceChildren(...(product.description || '').split(/(?<=,) /).flatMap((part,i) => {
      const word = document.createElement('span');
      word.className = 'word';
      word.style.setProperty('--i',i);
      word.textContent = part;
      return [word,' '];
    }));
    updateProduct(panel,1);
    details.morph = null;
    const id = ++selection;
    const open = () => showDialog(details,productURL(product.slug));
    const source = link.querySelector('.card-media img');
    const target = container.querySelector('img');
    nameImage(null);
    if (!source || !target || !document.startViewTransition || reduceMotion.matches || details.open) return open();
    nameImage(source);
    transitionPizza(async () => {
      if (id !== selection) return;
      nameImage(target);
      open();
      details.morph = finish => {
        if (reduceMotion.matches) return finish();
        nameImage(target);
        transitionPizza(() => { nameImage(source); finish(); })
          .finally(() => { if (named === source) nameImage(null); });
      };
      await Promise.race([target.decode().catch(()=>{}), new Promise(done => setTimeout(done,250))]);
    }).finally(() => { if (id === selection && named === target) nameImage(null); });
  });
});
document.querySelectorAll('.product').forEach(panel => {
  if (panel.dataset.product) {
    configure(panel,bySlug.get(panel.dataset.product));
    updateProduct(panel,1);
  }
  panel.addEventListener('click', async event => {
    const control = event.target.closest('button');
    if (!control) return;
    const quantity = Number(panel.querySelector('output').textContent);
    if (control.hasAttribute('data-minus')) return updateProduct(panel,quantity-1);
    if (control.hasAttribute('data-plus')) return updateProduct(panel,quantity+1);
    const slug = panel.dataset.product;
    if (!control.hasAttribute('data-add') || variants.get(slug).cents == null) return;
    control.disabled = true;
    const added = await changeQuantity(slug,quantity);
    control.disabled = false;
    if (added > 0) animateAddition(panel);
    details.morph = null;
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
