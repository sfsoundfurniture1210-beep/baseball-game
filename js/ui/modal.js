import { sound } from '../core/audio.js';

let activeCleanup = null;

export function openModal({ title = '', content = null, onClose = null, wide = false }) {
  closeModal(true);

  const root = document.getElementById('modal-root');
  if (!root) return;

  root.innerHTML = '';
  root.classList.add('is-open');
  root.setAttribute('aria-hidden', 'false');

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const card = document.createElement('div');
  card.className = `modal-card${wide ? ' modal-card--wide' : ''}`;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');

  const header = document.createElement('div');
  header.className = 'modal-header';

  const titleEl = document.createElement('h2');
  titleEl.className = 'modal-title';
  titleEl.textContent = title;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'modal-close';
  closeBtn.setAttribute('aria-label', 'とじる');
  closeBtn.textContent = '×';

  header.appendChild(titleEl);
  header.appendChild(closeBtn);

  const body = document.createElement('div');
  body.className = 'modal-body';
  if (typeof content === 'string') {
    body.innerHTML = content;
  } else if (content instanceof HTMLElement) {
    body.appendChild(content);
  }

  card.appendChild(header);
  card.appendChild(body);
  root.appendChild(backdrop);
  root.appendChild(card);

  const handleClose = () => {
    sound.back();
    closeModal();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      handleClose();
    }
  };

  backdrop.addEventListener('click', handleClose);
  closeBtn.addEventListener('click', handleClose);
  window.addEventListener('keydown', onKeyDown);

  activeCleanup = () => {
    window.removeEventListener('keydown', onKeyDown);
    if (typeof onClose === 'function') {
      onClose();
    }
  };

  return { card, body };
}

export function closeModal(silent = false) {
  const root = document.getElementById('modal-root');
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
  if (!root) return;
  root.classList.remove('is-open');
  root.setAttribute('aria-hidden', 'true');
  if (!silent || root.innerHTML) {
    root.innerHTML = '';
  }
}

export function showToast(message, { type = 'info', duration = 2600 } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const toast = document.createElement('div');
  toast.className = `toast${type === 'badge' ? ' toast--badge' : type === 'success' ? ' toast--success' : ''}`;
  toast.textContent = message;
  root.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, duration);
}
