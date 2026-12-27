import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { forkJoin } from 'rxjs';
import { CardapioApi } from '../../core/api/cardapio-api';
import { Categoria, Produto } from '../../core/api/cardapio.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { formatarReais } from '../../shared/moeda';
import { MenuRestaurante } from '../../shared/restaurante/menu-restaurante';

@Component({
  selector: 'app-cardapio',
  imports: [MenuRestaurante, MatButtonModule],
  templateUrl: './cardapio.html',
  styleUrls: ['../../shared/restaurante/layout.scss', './cardapio.scss'],
})
export class Cardapio {
  private readonly api = inject(CardapioApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly cardapio = signal<{ categorias: Categoria[]; produtos: Produto[] } | null>(null);
  protected readonly falhou = signal(false);
  private readonly escolhida = signal<string | null>(null);

  protected readonly categorias = computed(() => {
    const cardapio = this.cardapio();
    if (!cardapio) return null;
    return cardapio.categorias.map((c) => ({
      codigo: c.codigo,
      nome: c.nome,
      ordem: c.ordemExibicao ?? '—',
      produtos: cardapio.produtos
        .filter((p) => p.categoriaCodigo === c.codigo)
        .map((p) => ({ ...p, preco: formatarReais(p.preco) })),
    }));
  });

  /** A categoria escolhida; sem escolha, a primeira. */
  protected readonly selecionada = computed(() => {
    const categorias = this.categorias();
    return categorias?.find((c) => c.codigo === this.escolhida()) ?? categorias?.[0] ?? null;
  });

  constructor() {
    const usuario = inject(Sessao).atual();
    if (usuario) vigiarVencimento(usuario.venceEm);
    this.carregar();
  }

  protected escolher(codigo: string): void {
    this.escolhida.set(codigo);
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.carregar();
  }

  private carregar(): void {
    this.falhou.set(false);
    void this.anunciador.announce('Carregando seu cardápio…', 1000);
    forkJoin({ categorias: this.api.categorias(), produtos: this.api.produtos() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cardapio) => this.cardapio.set(cardapio),
        // No 401 o interceptor já encerra a sessão e leva ao login.
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 401) this.falhou.set(true);
        },
      });
  }
}
