import { registerSW } from 'virtual:pwa-register';

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 hora
const VISIBILITY_UPDATE_COOLDOWN_MS = 20 * 60 * 1000; // 20 minutos
const SW_IDLE_TIMEOUT_MS = 2500;
const SW_FALLBACK_DELAY_MS = 1500;

function ensureToastStyles() {
  if (document.getElementById('pwa-toast-styles')) return;
  const style = document.createElement('style');
  style.id = 'pwa-toast-styles';
  style.textContent = `
    .pwa-toast {
      position: fixed;
      right: 1.25rem;
      bottom: 1.25rem;
      z-index: 9999;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      max-width: min(24rem, calc(100vw - 2rem));
      padding: 0.75rem 0.95rem;
      border-radius: 16px;
      background: rgba(29, 29, 31, 0.96);
      color: #f5f5f7;
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.28);
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', system-ui, sans-serif;
      font-size: 0.86rem;
      line-height: 1.35;
      letter-spacing: -0.01em;
    }
    .pwa-toast__text {
      flex: 1;
    }
    .pwa-toast__btn {
      flex: none;
      border: 0;
      border-radius: 980px;
      padding: 0.42rem 0.9rem;
      background: #0071e3;
      color: #ffffff;
      font-family: inherit;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .pwa-toast__btn:hover {
      background: #0077ed;
    }
    .pwa-toast__close {
      flex: none;
      border: 0;
      background: transparent;
      color: rgba(245, 245, 247, 0.65);
      font-size: 1.05rem;
      line-height: 1;
      padding: 0.2rem;
      cursor: pointer;
    }
    .pwa-toast__close:hover {
      color: #ffffff;
    }
  `;
  document.head.appendChild(style);
}

function showToast({ message, actionLabel, onAction, autoDismissMs = 0 }) {
  ensureToastStyles();
  document.getElementById('pwa-toast')?.remove();

  const toast = document.createElement('div');
  toast.id = 'pwa-toast';
  toast.className = 'pwa-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const text = document.createElement('span');
  text.className = 'pwa-toast__text';
  text.textContent = message;
  toast.appendChild(text);

  if (actionLabel && onAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pwa-toast__btn';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      btn.disabled = true;
      btn.textContent = 'Atualizando…';
      onAction();
    });
    toast.appendChild(btn);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'pwa-toast__close';
  close.setAttribute('aria-label', 'Fechar aviso');
  close.textContent = '×';
  close.addEventListener('click', () => toast.remove());
  toast.appendChild(close);

  document.body.appendChild(toast);

  if (autoDismissMs > 0) {
    window.setTimeout(() => toast.remove(), autoDismissMs);
  }
}

/**
 * Registra o Service Worker do PWA com:
 * - Cache completo offline das simulações
 * - Notificação de nova versão com atualização em 1 clique
 * - Instalação opcional com instruções quando o navegador não oferece um prompt
 */
export function initPwa({ installButton = null, installHelp = null } = {}) {
  const isDesktopApp =
    Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__ || window.prismaDesktop?.isDesktop) ||
    window.location.protocol === 'tauri:' ||
    window.location.hostname === 'tauri.localhost' ||
    window.location.protocol === 'app:';
  if (isDesktopApp) {
    if (installButton) installButton.hidden = true;
    if (installHelp) installHelp.hidden = true;
    return;
  }

  if (installButton && !window.matchMedia('(display-mode: standalone)').matches && !navigator.standalone) {
    let deferredInstallPrompt = null;

    function setInstallHelpVisible(visible) {
      if (!installHelp) return;
      installHelp.hidden = !visible;
      installButton.setAttribute('aria-expanded', String(visible));
    }

    function hideInstallButton() {
      deferredInstallPrompt = null;
      setInstallHelpVisible(false);
      installButton.hidden = true;
    }

    if (installHelp) {
      installButton.hidden = false;
      installButton.setAttribute('aria-controls', installHelp.id);
      setInstallHelpVisible(false);
    }

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      setInstallHelpVisible(false);
      installButton.hidden = false;
    });

    installButton.addEventListener('click', async () => {
      const prompt = deferredInstallPrompt;
      deferredInstallPrompt = null;

      try {
        if (prompt) {
          await prompt.prompt();
          const { outcome } = await prompt.userChoice;
          if (outcome === 'accepted' || !installHelp) hideInstallButton();
          return;
        }

        if (typeof navigator.install === 'function') {
          await navigator.install();
          hideInstallButton();
          return;
        }
      } catch (error) {
        if (error.name === 'AbortError') return;
      }

      if (installHelp) setInstallHelpVisible(installHelp.hidden);
    });

    window.addEventListener('appinstalled', hideInstallButton);
  }

  const registerDeferredSW = () => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        showToast({
          message: 'Nova versão das simulações disponível.',
          actionLabel: 'Atualizar',
          onAction: () => updateSW(true),
        });
      },
      onOfflineReady() {
        showToast({
          message: 'Pronto para uso offline neste dispositivo.',
          autoDismissMs: 4200,
        });
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;

        let lastUpdateCheckAt = Date.now();
        const checkForUpdate = (respectCooldown = false) => {
          if (!navigator.onLine) return;
          const now = Date.now();
          if (respectCooldown && now - lastUpdateCheckAt < VISIBILITY_UPDATE_COOLDOWN_MS) {
            return;
          }
          lastUpdateCheckAt = now;
          registration.update().catch(() => {});
        };

        window.setInterval(() => checkForUpdate(false), UPDATE_CHECK_INTERVAL_MS);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForUpdate(true);
        });
      },
    });
  };

  const scheduleRegistration = () => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(registerDeferredSW, { timeout: SW_IDLE_TIMEOUT_MS });
    } else {
      window.setTimeout(registerDeferredSW, SW_FALLBACK_DELAY_MS);
    }
  };

  if (document.readyState === 'complete') {
    scheduleRegistration();
  } else {
    window.addEventListener('load', scheduleRegistration, { once: true });
  }
}
