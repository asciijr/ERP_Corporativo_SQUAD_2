export const SESSION_EXPIRED_EVENT = 'ascii:session-expired';

// Avisa o AuthProvider que o token não vale mais (expirou ou o membro foi desativado)
export function notifySessionExpired(): void {
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}
