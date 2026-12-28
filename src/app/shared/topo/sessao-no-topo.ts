import { inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClienteApi } from '../../core/api/cliente-api';
import { Sessao } from '../../core/auth/sessao';

/**
 * O estado do cabeçalho nas telas públicas. Chamar no construtor (ou num campo) da tela.
 * Sessão vencida vale como visitante: a tela é pública e não manda ninguém para o login.
 */
export function sessaoNoTopo() {
  const sessao = inject(Sessao);
  const perfil = signal(sessao.atual()?.perfil ?? null);
  const nome = signal('Cliente');
  const consulta =
    perfil() === 'Cliente'
      ? // Só o nome do menu: se falhar, fica o genérico (o 401 o interceptor trata).
        inject(ClienteApi)
          .meusDados()
          .pipe(takeUntilDestroyed())
          .subscribe({ next: (cliente) => nome.set(cliente.nome), error: () => undefined })
      : undefined;

  return {
    perfil: perfil.asReadonly(),
    nome: nome.asReadonly(),
    sair(): void {
      // Um 401 atrasado dessa consulta levaria ao login quem acabou de sair.
      consulta?.unsubscribe();
      sessao.encerrar();
      perfil.set(null);
    },
  };
}
