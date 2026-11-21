// Botão "Verificar atualizações" do app desktop. Fora do Electron não faz nada.

const TOAST_ID = 'update-toast';

function ensureStyles() {
  if (document.getElementById('update-toast-styles')) return;
  const style = document.createElement('style');
  style.id = 'update-toast-styles';
  style.textContent = `
    .update-btn.is-busy svg { animation: update-spin 0.9s linear infinite; }
    .update-btn.has-update { position: relative; }
    .update-btn.has-update::after {
      content: '';
      position: absolute;
      top: 5px;
      right: 5px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #0071e3;
    }
    @keyframes update-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) {
      .update-btn.is-busy svg { animation: none; }
    }
    .update-toast {
      position: fixed;
      right: 1.25rem;
      bottom: 1.25rem;
      z-index: 9999;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      max-width: min(26rem, calc(100vw - 2rem));
      padding: 0.75rem 0.95rem;
      border-radius: 16px;
      background: rgba(29, 29, 31, 0.94);
      color: #f5f5f7;
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.28);
      font-size: 0.86rem;
      line-height: 1.35;
    }
    .update-toast[hidden] { display: none; }
    .update-toast__text { flex: 1; }
    .update-toast__btn {
      flex: none;
      border: 0;
      border-radius: 980px;
      padding: 0.42rem 0.9rem;
      background: #0071e3;
      color: #fff;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .update-toast__btn[hidden] { display: none; }
    .update-toast__close {
      flex: none;
      border: 0;
      background: transparent;
      color: inherit;
      opacity: 0.7;
      font-size: 1.1rem;
      line-height: 1;
      cursor: pointer;
      padding: 0.2rem;
    }
    .update-toast__close:hover { opacity: 1; }
  `;
  document.head.append(style);
}

function createToast() {
  const toast = document.createElement('div');
  toast.id = TOAST_ID;
  toast.className = 'update-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.hidden = true;
  toast.innerHTML = `
    <span class="update-toast__text"></span>
    <button class="update-toast__btn" type="button" hidden></button>
    <button class="update-toast__close" type="button" aria-label="Fechar">×</button>
  `;
  document.body.append(toast);
  return toast;
}

export function initDesktopUpdates() {
  const updates = window.prismaDesktop?.updates;
  const button = document.getElementById('btn-update');
  if (!updates || !button) return;

  ensureStyles();
  button.hidden = false;

  const toast = createToast();
  const text = toast.querySelector('.update-toast__text');
  const action = toast.querySelector('.update-toast__btn');
  const close = toast.querySelector('.update-toast__close');
  let state = null;
  let manual = false; // o usuário clicou no botão: mostrar também "já está atualizado" e erros
  let dismissedFor = '';
  let hideTimer = 0;

  function showToast(message, actionLabel = '', autoHideMs = 0) {
    clearTimeout(hideTimer);
    text.textContent = message;
    action.textContent = actionLabel;
    action.hidden = !actionLabel;
    toast.hidden = false;
    if (autoHideMs) hideTimer = setTimeout(() => (toast.hidden = true), autoHideMs);
  }

  function hideToast() {
    clearTimeout(hideTimer);
    toast.hidden = true;
  }

  function render(next) {
    state = next;
    const busy = state.status === 'checking' || state.status === 'downloading';
    button.classList.toggle('is-busy', busy);
    button.classList.toggle('has-update', state.status === 'available' || state.status === 'downloaded');
    button.disabled = state.status === 'checking';

    const key = `${state.status}:${state.version}:${state.error}`;
    const fresh = manual || dismissedFor !== key;
    switch (state.status) {
      case 'checking':
        if (manual) showToast('Verificando atualizações…');
        else action.hidden = true; // verificação em segundo plano: a ação do aviso anterior fica inválida
        break;
      case 'up-to-date':
        if (manual) showToast(`Você já tem a versão mais recente (${state.currentVersion}).`, '', 4000);
        else hideToast();
        break;
      case 'error':
        if (manual) showToast(state.error, '', 6000);
        else hideToast();
        break;
      case 'available':
        if (state.error) {
          // Falha ao baixar ou ao abrir o navegador: sempre veio de uma ação do usuário.
          if (fresh) showToast(state.error, 'Tentar de novo');
        } else if (fresh) {
          showToast(`Nova versão disponível: ${state.version}.`, state.canAutoInstall ? 'Atualizar' : 'Baixar');
        }
        break;
      case 'downloading':
        dismissedFor = ''; // nova tentativa: um erro igual ao anterior volta a aparecer
        showToast(`Baixando atualização… ${state.percent}%`);
        break;
      case 'downloaded':
        if (fresh) showToast(`O Prisma ${state.version} está pronto para instalar.`, 'Reiniciar e atualizar');
        break;
      case 'install-error':
        if (fresh) showToast(state.error, 'Baixar');
        break;
      case 'unsupported':
        if (manual || state.error) {
          showToast(state.error || 'Esta instalação do Prisma não pode ser atualizada pelo app.', 'Baixar', 8000);
        }
        break;
      default:
        break;
    }
    if (state.status !== 'checking') manual = false;
  }

  button.addEventListener('click', () => {
    manual = true;
    if (state && ['available', 'downloading', 'downloaded', 'install-error', 'unsupported'].includes(state.status)) {
      render(state);
      return;
    }
    updates.check();
  });

  action.addEventListener('click', async () => {
    const status = state?.status;
    if (status === 'available') {
      const next = await updates.download();
      if (!next.canAutoInstall && !next.error) hideToast();
    } else if (status === 'downloaded') {
      updates.install();
    } else if (status === 'install-error' || status === 'unsupported') {
      if (await updates.openReleases()) hideToast();
    }
  });

  close.addEventListener('click', () => {
    hideToast();
    if (state) dismissedFor = `${state.status}:${state.version}:${state.error}`;
  });

  updates.onState(render);
  updates.getState().then(render);
}
