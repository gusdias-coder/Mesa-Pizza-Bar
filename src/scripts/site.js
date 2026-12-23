const toggle = document.querySelector('.toggle');
const navigation = document.querySelector('#navigation');

function toggleMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  navigation.classList.toggle('open', open);
}
toggle.addEventListener('click', () => {
  const open = !navigation.classList.contains('open');
  toggleMenu(open);
  if (open) navigation.querySelector('a').focus();
});
document.addEventListener('click', event => {
  if (!event.target.closest('.toggle')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    toggleMenu(false);
    toggle.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.navigation')) toggleMenu(false);
});
matchMedia('(min-width:831px)').addEventListener('change', () => toggleMenu(false));

function markSection() {
  const active = location.hash.slice(1);
  const current = navigation.querySelector('[data-section-link="' + CSS.escape(active) + '"]')
    || navigation.querySelector('[data-section-link="' + document.body.dataset.section + '"]');
  navigation.querySelectorAll('a').forEach(link => {
    if (link === current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
markSection();
window.addEventListener('hashchange', markSection);

function handleMissing(image) {
  if (!(image instanceof HTMLImageElement)) return;
  image.classList.add('missing');
  if (image.closest('.logo')) image.closest('.logo').textContent = 'Mesa Pizza';
  if (image.closest('.stamp')) image.closest('.stamp').hidden = true;
}
document.addEventListener('error', event => handleMissing(event.target), true);
document.querySelectorAll('img').forEach(image => {
  if (image.complete && !image.naturalWidth) handleMissing(image);
});

// O diálogo usa uma entrada temporária no histórico para que Voltar o feche.
let activeDialog;
let returnTo;
export function showDialog(dialog, url) {
  if (activeDialog === dialog) return;
  if (!activeDialog) {
    returnTo = document.activeElement;
    history.pushState({mesaDialog: true}, '', url || location.href);
  } else {
    activeDialog.close();
    if (url) history.replaceState({mesaDialog:true}, '', url);
  }
  activeDialog = dialog;
  dialog.showModal();
  dialog.scrollTop = 0;
}
function dismiss() {
  activeDialog?.close();
  activeDialog = undefined;
  returnTo?.focus({preventScroll:true});
  returnTo = null;
}
export function closeDialog() {
  if (!activeDialog) return;
  dismiss();
  if (history.state?.mesaDialog) history.back();
}
window.addEventListener('popstate', () => {
  dismiss();
  if (history.state?.mesaDialog && location.pathname !== originalPath) location.reload();
});
const originalPath = location.pathname;
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeDialog();
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-close]')) closeDialog();
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    const inside = event.clientX >= bounds.left && event.clientX <= bounds.right &&
      event.clientY >= bounds.top && event.clientY <= bounds.bottom;
    if (!inside) closeDialog();
  });
});
document.body.classList.add('ready');
