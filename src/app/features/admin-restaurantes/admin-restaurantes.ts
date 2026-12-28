import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Subscription, forkJoin } from 'rxjs';
import { AdminApi, POR_PAGINA, StatusDoRestaurante } from '../../core/api/admin-api';
import { Pagina } from '../../core/api/pagina.models';
import { RestauranteResponse } from '../../core/api/restaurante.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { formatarCnpj } from '../../shared/mascara';
import { MenuAdmin } from '../../shared/painel/menu-admin';

/** `status` nulo é "Todos". */
const FILTROS: { status: StatusDoRestaurante | null; nome: string; vazio: string }[] = [
  { status: 'PENDENTE_APROVACAO', nome: 'Pendentes', vazio: 'Nenhum restaurante pendente.' },
  { status: 'ATIVO', nome: 'Ativos', vazio: 'Nenhum restaurante ativo.' },
  { status: 'BLOQUEADO', nome: 'Bloqueados', vazio: 'Nenhum restaurante bloqueado.' },
  { status: null, nome: 'Todos', vazio: 'Nenhum restaurante cadastrado.' },
];

function situacao({ status, aberto }: RestauranteResponse): string {
  if (status === 'PENDENTE_APROVACAO') return 'Pendente';
  if (status === 'BLOQUEADO') return 'Bloqueado';
  return aberto ? 'Ativo · aberto' : 'Ativo · fechado';
}

@Component({
  selector: 'app-admin-restaurantes',
  imports: [MenuAdmin, MatButtonModule],
  templateUrl: './admin-restaurantes.html',
  styleUrls: ['../../shared/painel/layout.scss', './admin-restaurantes.scss'],
})
export class AdminRestaurantes {
  private readonly api = inject(AdminApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private busca?: Subscription;

  protected readonly porPagina = POR_PAGINA;
  private readonly status = signal<StatusDoRestaurante | null>('PENDENTE_APROVACAO');
  private readonly pagina = signal(0);
  /** Trocando de página do mesmo filtro, e não de filtro. */
  private readonly paginando = signal(false);
  /** `null` enquanto a página do filtro atual não chega. */
  private readonly lista = signal<Pagina<RestauranteResponse> | null>(null);
  private readonly contagens = signal<Record<StatusDoRestaurante, number> | null>(null);
  protected readonly falhou = signal(false);

  protected readonly filtros = computed(() =>
    FILTROS.map((f) => {
      const total = f.status && this.contagens()?.[f.status];
      return {
        ...f,
        rotulo: typeof total === 'number' ? `${f.nome} · ${total}` : f.nome,
        escolhido: f.status === this.status(),
      };
    }),
  );
  protected readonly vazio = computed(() => this.filtros().find((f) => f.escolhido)!.vazio);

  protected readonly linhas = computed(
    () =>
      this.lista()?.content.map((r) => ({
        codigo: r.codigo,
        nome: r.nome,
        cnpj: formatarCnpj(r.cnpj),
        cidade: `${r.endereco.cidade}/${r.endereco.uf}`,
        status: r.status,
        situacao: situacao(r),
      })) ?? null,
  );

  /**
   * Fica na tela enquanto outra página é buscada, para os botões não sumirem com o foco.
   * `null` quando o filtro não tem o que paginar.
   */
  protected readonly rodape = computed(() => {
    const lista = this.lista();
    if (lista && !lista.content.length) return null;
    if (!lista && !this.paginando()) return null;
    const inicio = this.pagina() * POR_PAGINA;
    return {
      intervalo: lista
        ? `${inicio + 1}–${inicio + lista.content.length} de ${lista.totalElements}`
        : '',
      temAnterior: !!lista && this.pagina() > 0,
      temProxima: !!lista && inicio + lista.content.length < lista.totalElements,
    };
  });

  constructor() {
    const usuario = inject(Sessao).atual();
    if (usuario) vigiarVencimento(usuario.venceEm);
    this.buscar();
  }

  protected filtrar(status: StatusDoRestaurante | null): void {
    if (status === this.status()) return;
    this.status.set(status);
    this.pagina.set(0);
    this.paginando.set(false);
    this.buscar();
  }

  protected anterior(): void {
    if (this.rodape()?.temAnterior) this.irPara(this.pagina() - 1);
  }

  protected proxima(): void {
    if (this.rodape()?.temProxima) this.irPara(this.pagina() + 1);
  }

  private irPara(pagina: number): void {
    this.paginando.set(true);
    this.pagina.set(pagina);
    this.buscar();
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.buscar();
  }

  private buscar(): void {
    this.falhou.set(false);
    this.lista.set(null);
    // A resposta de um filtro ou página anterior não pode substituir a do atual.
    this.busca?.unsubscribe();
    void this.anunciador.announce('Carregando restaurantes…', 1000);
    this.busca = forkJoin({
      lista: this.api.restaurantes(this.status(), this.pagina()),
      PENDENTE_APROVACAO: this.api.totalDeRestaurantes('PENDENTE_APROVACAO'),
      ATIVO: this.api.totalDeRestaurantes('ATIVO'),
      BLOQUEADO: this.api.totalDeRestaurantes('BLOQUEADO'),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ lista, ...contagens }) => {
          this.contagens.set(contagens);
          // A lista encolheu desde a última busca: a página pedida já não existe.
          if (!lista.content.length && this.pagina() > 0) {
            const ultima = Math.max(0, Math.ceil(lista.totalElements / POR_PAGINA) - 1);
            return this.irPara(Math.min(ultima, this.pagina() - 1));
          }
          this.lista.set(lista);
        },
        // No 401 o interceptor já encerra a sessão e leva ao login.
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 401) return;
          this.falhou.set(true);
          // Os botões de página somem junto com a tabela, levando o foco.
          afterNextRender(
            () => {
              if (document.activeElement === document.body) this.tela.querySelector('h1')!.focus();
            },
            { injector: this.injector },
          );
        },
      });
  }
}
