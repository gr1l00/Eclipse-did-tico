// Marca, na sessão da aba, qual simulação a página inicial acabou de abrir.
// O botão Voltar só usa history.back() quando essa marca confirma que a entrada
// anterior do histórico é a página inicial; caso contrário, navega pelo link.
const HUB_HANDOFF_KEY = 'prisma-hub-handoff';

export function markHubHandoff(simId) {
  try {
    sessionStorage.setItem(HUB_HANDOFF_KEY, simId);
  } catch {
    // Sem sessionStorage, o Voltar usa o link para a página inicial.
  }
}

export function takeHubHandoff() {
  try {
    const simId = sessionStorage.getItem(HUB_HANDOFF_KEY);
    sessionStorage.removeItem(HUB_HANDOFF_KEY);
    return simId;
  } catch {
    return null;
  }
}
