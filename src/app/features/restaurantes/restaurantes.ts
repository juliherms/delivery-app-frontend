import { Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Subscription } from 'rxjs';
import { ClienteApi } from '../../core/api/cliente-api';
import { Pagina } from '../../core/api/pagina.models';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { RestauranteResumo } from '../../core/api/restaurante.models';
import { Sessao } from '../../core/auth/sessao';
import { formatarReais } from '../../shared/moeda';
import { Topo } from '../../shared/topo/topo';

const POR_PAGINA = 20;

/** A página inicial: os restaurantes, sem exigir conta. */
@Component({
  selector: 'app-restaurantes',
  imports: [MatButtonModule, Topo],
  templateUrl: './restaurantes.html',
  styleUrl: './restaurantes.scss',
})
export class Restaurantes {
  private readonly api = inject(RestauranteApi);
  private readonly sessao = inject(Sessao);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  // Sessão vencida vale como visitante: a lista é pública e não manda ninguém para o login.
  protected readonly perfil = signal(this.sessao.atual()?.perfil ?? null);
  protected readonly nome = signal('Cliente');

  private readonly pagina = signal<Pagina<RestauranteResumo> | null>(null);
  protected readonly falhou = signal(false);
  private consultaDoNome?: Subscription;

  protected readonly cartoes = computed(() =>
    this.pagina()?.content.map((r) => ({
      codigo: r.codigo,
      nome: r.nome,
      inicial: r.nome.trim().charAt(0).toUpperCase(),
      local: `${r.cidade}/${r.uf} · Entrega ${formatarReais(r.taxaEntrega)}`,
      aberto: r.aberto,
    })),
  );

  protected readonly total = computed(() => {
    const total = this.pagina()?.totalElements ?? 0;
    return total === 1 ? '1 restaurante encontrado' : `${total} restaurantes encontrados`;
  });

  constructor() {
    this.buscar();
    if (this.perfil() === 'Cliente') {
      // Só o nome do menu: se falhar, fica o genérico (o 401 o interceptor trata).
      this.consultaDoNome = inject(ClienteApi)
        .meusDados()
        .pipe(takeUntilDestroyed())
        .subscribe({ next: (cliente) => this.nome.set(cliente.nome), error: () => undefined });
    }
  }

  protected sair(): void {
    // Um 401 atrasado dessa consulta levaria ao login quem acabou de sair.
    this.consultaDoNome?.unsubscribe();
    this.sessao.encerrar();
    this.perfil.set(null);
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.buscar();
  }

  private buscar(): void {
    this.falhou.set(false);
    this.api
      .publicos(0, POR_PAGINA)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (pagina) => this.pagina.set(pagina),
        error: () => this.falhou.set(true),
      });
  }
}
