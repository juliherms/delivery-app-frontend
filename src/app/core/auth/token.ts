const PERFIS = {
  CLIENTE: 'Cliente',
  RESTAURANTE: 'Restaurante',
  ENTREGADOR: 'Entregador',
  ADMIN: 'Admin',
} as const;

export interface Usuario {
  email: string;
  perfil: (typeof PERFIS)[keyof typeof PERFIS];
}

/**
 * Lê email e perfil do JWT, sem validar a assinatura: serve só para exibir.
 * Quem protege os dados é a API.
 */
export function lerToken(token: string): Usuario | null {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const { email, groups } = JSON.parse(new TextDecoder().decode(bytes));
    const grupo = (groups as string[]).find((g) => Object.hasOwn(PERFIS, g));
    if (typeof email !== 'string' || !grupo) return null;
    return { email, perfil: PERFIS[grupo as keyof typeof PERFIS] };
  } catch {
    return null;
  }
}
