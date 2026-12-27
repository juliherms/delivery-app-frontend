import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { RestauranteResponse } from '../../core/api/restaurante.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { linhasDoEndereco } from '../../shared/endereco/endereco';
import { formatarCnpj } from '../../shared/mascara';

const SITUACOES: Record<RestauranteResponse['status'], { selo: string; aviso: string }> = {
  PENDENTE_APROVACAO: {
    selo: 'Pendente de aprovação',
    aviso:
      'O Admin ainda não aprovou seu restaurante. Monte categorias e produtos à vontade; ele aparece para os clientes depois da aprovação.',
  },
  ATIVO: {
    selo: 'Ativo',
    aviso:
      'Seu restaurante aparece na lista pública. Abra quando estiver pronto para receber pedidos.',
  },
  BLOQUEADO: {
    selo: 'Bloqueado',
    aviso:
      'O Admin bloqueou seu restaurante e ele foi fechado. Pedidos já recebidos continuam: você pode aceitar, preparar e marcar como pronto.',
  },
};

const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

@Component({
  selector: 'app-meu-restaurante',
  imports: [RouterLink, MatButtonModule],
  templateUrl: './meu-restaurante.html',
  styleUrl: './meu-restaurante.scss',
})
export class MeuRestaurante {
  private readonly api = inject(RestauranteApi);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anunciador = inject(LiveAnnouncer);

  protected readonly restaurante = signal<RestauranteResponse | null>(null);
  protected readonly falhou = signal(false);

  protected readonly dados = computed(() => {
    const r = this.restaurante();
    if (!r) return null;
    const { rua, local } = linhasDoEndereco(r.endereco);
    return {
      nome: r.nome,
      situacao: r.status,
      ...SITUACOES[r.status],
      cnpj: formatarCnpj(r.cnpj),
      taxaEntrega: REAIS.format(r.taxaEntrega),
      endereco: `${rua} · ${local}`,
      responsavel: r.emailResponsavel,
    };
  });

  constructor() {
    const usuario = this.sessao.atual();
    if (usuario) vigiarVencimento(usuario.venceEm);
    this.carregar();
  }

  protected carregar(): void {
    this.falhou.set(false);
    void this.anunciador.announce('Carregando seu restaurante…', 1000);
    this.api
      .meuRestaurante()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (restaurante) => this.restaurante.set(restaurante),
        // No 401 o interceptor já encerra a sessão e leva ao login.
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 401) this.falhou.set(true);
        },
      });
  }

  protected sair(): void {
    this.sessao.encerrar();
    void this.router.navigate(['/entrar']);
  }
}
