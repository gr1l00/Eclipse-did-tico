// Botão "Verificar atualizações" do app desktop (Tauri). No navegador/PWA não faz nada.

const TOAST_ID = 'update-toast';

function resolveDesktopUpdates() {
  const invoke = window.__TAURI__?.core?.invoke;
  const listen = window.__TAURI__?.event?.listen;
  if (typeof invoke !== 'function' || typeof listen !== 'function') return null;

  return {
    getState: () => invoke('updater_get_state'),
    check: () => invoke('updater_check'),
    download: () => invoke('updater_download'),
    install: () => invoke('updater_install'),
    openReleases: () => invoke('updater_open_releases'),
    onState: (callback) => {
      let active = true;
      let unlistenFn = null;
      Promise.resolve(
        listen('updater:state', (event) => {
          if (active) callback(event.payload);
        })
      )
        .then((fn) => {
          if (active) unlistenFn = fn;
          else if (typeof fn === 'function') fn();
        })
        .catch(() => {});
      return () => {
        active = false;
        if (typeof unlistenFn === 'function') unlistenFn();
      };
    },
  };
}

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
    .update-pop {
      position: fixed;
      z-index: 9998;
      width: min(22rem, calc(100vw - 2rem));
      max-height: min(36rem, calc(100vh - 5.5rem));
      overflow-y: auto;
      padding: 0.95rem 1.05rem 0.85rem;
      border-radius: 14px;
      background: var(--bg, #fff);
      color: var(--ink, #1d1d1f);
      border: 1px solid var(--hairline-strong, rgba(0, 0, 0, 0.14));
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.18);
      font-size: 0.84rem;
      line-height: 1.4;
      opacity: 0;
      transform: translateY(-4px);
      transition: opacity 0.15s, transform 0.15s;
      pointer-events: none;
    }
    .update-pop.is-open { opacity: 1; transform: none; pointer-events: auto; }
    .update-pop[hidden] { display: none; }
    .update-pop__title { margin: 0; font-size: 0.98rem; font-weight: 600; }
    .update-pop__meta { margin: 0.15rem 0 0; color: var(--ink-secondary, #6e6e73); }
    .update-pop__section { margin: 0.75rem 0 0.25rem; font-size: 0.72rem; font-weight: 600;
      letter-spacing: 0.04em; text-transform: uppercase; color: var(--ink-muted, #86868b); }
    .update-pop__list { margin: 0; padding-left: 1.1rem; }
    .update-pop__list li + li { margin-top: 0.35rem; }
    .update-pop__more {
      display: inline-flex; align-items: center; gap: 0.3rem; margin-top: 0.85rem; padding: 0;
      border: 0; background: none; color: var(--link, #0071e3); font: inherit; cursor: pointer;
    }
    .update-pop__more:hover { text-decoration: underline; }
    @media (prefers-reduced-motion: reduce) {
      .update-pop { transition: none; }
    }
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
    <button class="update-toast__close" type="button" aria-label="Fechar aviso">×</button>
  `;
  document.body.append(toast);
  return toast;
}

function createPopover() {
  const pop = document.createElement('div');
  pop.id = 'update-pop';
  pop.className = 'update-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Novidades da atualização');
  pop.hidden = true;
  document.body.append(pop);
  return pop;
}

/** Monta o conteúdo só com textContent: as notas nunca entram como HTML. */
function fillPopover(pop, state, onMore) {
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const titles = {
    downloading: 'Baixando atualização…',
    downloaded: 'Atualização pronta para instalar',
    installing: 'Instalando atualização…',
  };
  const title = titles[state.status] || 'Atualização disponível';
  const nodes = [
    el('p', 'update-pop__title', title),
    el('p', 'update-pop__meta', `Prisma ${state.version} · você usa a versão ${state.currentVersion}`),
  ];
  for (const { section, items } of state.notes) {
    if (section) nodes.push(el('p', 'update-pop__section', section));
    const list = el('ul', 'update-pop__list');
    for (const item of items) list.append(el('li', '', item));
    nodes.push(list);
  }
  const more = el('button', 'update-pop__more', 'Ver todas as mudanças no GitHub ↗');
  more.type = 'button';
  more.addEventListener('click', onMore);
  nodes.push(more);
  pop.replaceChildren(...nodes);
}

export function initDesktopUpdates() {
  const updates = resolveDesktopUpdates();
  const button = document.getElementById('btn-update');
  if (!updates || !button) return;

  ensureStyles();
  button.hidden = false;

  const toast = createToast();
  const pop = createPopover();
  const defaultTitle = button.title;
  let popTimer = 0;

  function hasNotes() {
    return (
      Boolean(state?.notes?.length) &&
      ['available', 'downloading', 'downloaded', 'installing'].includes(state.status)
    );
  }

  let popKey = '';
  const popoverKey = () => `${state.status}:${state.version}:${JSON.stringify(state.notes)}`;

  function showAllChanges() {
    closePopover(true);
    updates.openReleases();
  }

  function placePopover() {
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = button.getBoundingClientRect();

    pop.style.right = 'auto';
    pop.style.bottom = 'auto';

    const popRect = pop.getBoundingClientRect();
    const popW = popRect.width || Math.min(352, Math.max(0, vw - margin * 2));
    const popH = popRect.height || 0;

    // Alinha à direita do botão, mas mantém esquerda e direita dentro da viewport.
    let left = rect.right - popW;
    const maxLeft = Math.max(margin, vw - margin - popW);
    left = Math.min(Math.max(margin, left), maxLeft);

    // Prefere abrir abaixo do botão; se estourar o limite inferior, tenta acima e depois limita à viewport.
    let top = rect.bottom + 8;
    if (popH > 0 && top + popH > vh - margin) {
      const aboveTop = rect.top - 8 - popH;
      if (aboveTop >= margin) {
        top = aboveTop;
      } else {
        top = vh - margin - popH;
      }
    }
    const maxTop = Math.max(margin, vh - margin - popH);
    top = Math.min(Math.max(margin, top), maxTop);

    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function openPopover() {
    clearTimeout(popTimer);
    if (!hasNotes()) return;
    fillPopover(pop, state, showAllChanges);
    popKey = popoverKey();
    pop.hidden = false;
    placePopover();
    pop.scrollTop = 0;
    requestAnimationFrame(() => pop.classList.add('is-open'));
    button.setAttribute('aria-describedby', pop.id);
  }

  function closePopover(now = false) {
    clearTimeout(popTimer);
    const hide = () => {
      pop.classList.remove('is-open');
      pop.hidden = true;
      button.removeAttribute('aria-describedby');
    };
    if (now) hide();
    else popTimer = setTimeout(hide, 180); // dá tempo de levar o mouse do botão até o popover
  }

  const canHover =
    typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover)').matches;
  if (canHover) {
    button.addEventListener('mouseenter', openPopover);
    button.addEventListener('mouseleave', () => closePopover());
    pop.addEventListener('mouseenter', () => clearTimeout(popTimer));
    pop.addEventListener('mouseleave', () => closePopover());
  }

  let ignoreNextFocus = false; // Esc devolve o foco ao botão sem reabrir o popover
  button.addEventListener('focus', () => {
    if (ignoreNextFocus) ignoreNextFocus = false;
    else openPopover();
  });
  button.addEventListener('blur', (event) => {
    if (!pop.contains(event.relatedTarget)) closePopover();
  });
  pop.addEventListener('focusin', () => clearTimeout(popTimer));
  pop.addEventListener('focusout', (event) => {
    if (!pop.contains(event.relatedTarget) && event.relatedTarget !== button) closePopover();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !pop.hidden) {
      closePopover(true);
      if (pop.contains(document.activeElement)) {
        ignoreNextFocus = true;
        button.focus();
      }
    }
  });
  window.addEventListener('resize', () => {
    if (!pop.hidden) placePopover();
  });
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
    const busy =
      state.status === 'checking' || state.status === 'downloading' || state.status === 'installing';
    button.classList.toggle('is-busy', busy);
    button.classList.toggle('has-update', state.status === 'available' || state.status === 'downloaded');
    // Com novidades, o popover substitui a dica nativa "Verificar atualizações".
    button.title = hasNotes() ? '' : defaultTitle;
    if (!hasNotes()) closePopover(true);
    else if (!pop.hidden && popoverKey() !== popKey) {
      // O progresso do download não aparece no popover: só redesenha quando o conteúdo
      // muda, para não perder foco, rolagem ou um clique no link a cada tique.
      fillPopover(pop, state, showAllChanges);
      popKey = popoverKey();
      placePopover();
    }
    button.disabled = state.status === 'checking' || state.status === 'installing';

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
      case 'installing':
        dismissedFor = '';
        showToast('Instalando atualização…');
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
    if (
      state &&
      ['available', 'downloading', 'downloaded', 'installing', 'install-error', 'unsupported'].includes(
        state.status
      )
    ) {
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

  let unlisten = updates.onState(render);
  const stopListening = () => {
    if (typeof unlisten === 'function') {
      unlisten();
      unlisten = null;
    }
  };
  const onPageShow = (event) => {
    if (!event.persisted) return;
    if (!unlisten) {
      unlisten = updates.onState(render);
    }
    Promise.resolve(updates.getState())
      .then(render)
      .catch(() => {});
  };
  const onPageHide = (event) => {
    stopListening();
    if (!event.persisted) {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    }
  };
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
  Promise.resolve(updates.getState())
    .then(render)
    .catch(() => {});
}
