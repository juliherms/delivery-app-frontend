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
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';
import { Subscription, filter, forkJoin } from 'rxjs';
import { AdminApi, POR_PAGINA, StatusDoRestaurante } from '../../core/api/admin-api';
import { Pagina } from '../../core/api/pagina.models';
import { RestauranteResponse } from '../../core/api/restaurante.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { formatarCnpj } from '../../shared/mascara';
import { Confirmar, Pergunta } from '../../shared/painel/confirmar';
import { MenuAdmin } from '../../shared/painel/menu-admin';

/** `status` nulo é "Todos". */
const FILTROS: { status: StatusDoRestaurante | null; nome: string; vazio: string }[] = [
  { status: 'PENDENTE_APROVACAO', nome: 'Pendentes', vazio: 'Nenhum restaurante pendente.' },
  { status: 'ATIVO', nome: 'Ativos', vazio: 'Nenhum restaurante ativo.' },
  { status: 'BLOQUEADO', nome: 'Bloqueados', vazio: 'Nenhum restaurante bloqueado.' },
  { status: null, nome: 'Todos', vazio: 'Nenhum restaurante cadastrado.' },
];

const BLOQUEAR = {
  acao: 'Bloquear',
  feito: 'bloqueado',
  texto:
    'O restaurante sai da lista pública e é fechado na hora. Pedidos já recebidos continuam e podem ser preparados; só pedidos novos ficam impedidos.',
};
const REPROVAR = {
  acao: 'Reprovar',
  feito: 'reprovado',
  texto:
    'O restaurante fica bloqueado e não aparece para os clientes. Ele não volta para pendente.',
};

type Novo = 'ATIVO' | 'BLOQUEADO';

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
  private readonly dialogos = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private confirmacao?: MatDialogRef<Confirmar, boolean>;
  private aviso?: MatSnackBarRef<unknown>;
  /** Restaurantes com ação em curso, ou já feita e ainda não refletida na lista. */
  protected readonly agindo = signal<ReadonlySet<string>>(new Set());
  private readonly respondidos = new Set<string>();
  /** Resultados de ações a anunciar junto com a próxima lista. */
  private novidades: string[] = [];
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
    // O diálogo e o aviso são globais: sem isto acompanhariam a pessoa para a próxima tela.
    this.destroyRef.onDestroy(() => {
      this.confirmacao?.close();
      this.aviso?.dismiss();
    });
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

  private irPara(pagina: number, { automatica = false } = {}): void {
    this.paginando.set(true);
    this.pagina.set(pagina);
    this.buscar({ automatica });
  }

  protected aprovar(codigo: string, nome: string, origem: EventTarget | null): void {
    this.alterar(codigo, 'ATIVO', `${nome} aprovado.`, origem as HTMLElement);
  }

  protected reativar(codigo: string, nome: string, origem: EventTarget | null): void {
    this.alterar(codigo, 'ATIVO', `${nome} reativado.`, origem as HTMLElement);
  }

  protected bloquear(codigo: string, nome: string, origem: EventTarget | null): void {
    this.confirmar(codigo, nome, BLOQUEAR, origem as HTMLElement);
  }

  protected reprovar(codigo: string, nome: string, origem: EventTarget | null): void {
    this.confirmar(codigo, nome, REPROVAR, origem as HTMLElement);
  }

  private confirmar(
    codigo: string,
    nome: string,
    { acao, feito, texto }: { acao: string; feito: string; texto: string },
    origem: HTMLElement,
  ): void {
    // Enter repetido antes de o foco entrar no diálogo abriria um segundo.
    if (this.agindo().has(codigo) || this.dialogos.openDialogs.length) return;
    const pergunta: Pergunta = { titulo: `${acao} ${nome}?`, texto, acao, perigo: true };
    this.confirmacao = this.dialogos.open(Confirmar, {
      data: pergunta,
      maxWidth: 'min(480px, 100vw - 32px)',
    });
    this.confirmacao
      .afterClosed()
      .pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.alterar(codigo, 'BLOQUEADO', `${nome} ${feito}.`, origem));
  }

  private alterar(codigo: string, status: Novo, resultado: string, origem: HTMLElement): void {
    if (this.agindo().has(codigo)) return;
    this.agindo.update((atual) => new Set(atual).add(codigo));
    this.api
      .alterarStatus(codigo, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.respondidos.add(codigo);
          this.novidades.push(resultado);
          this.buscar({ manter: true });
        },
        error: (erro: HttpErrorResponse) => {
          // No 401 o interceptor já encerra a sessão e leva ao login.
          if (erro.status === 401) return;
          if (erro.status === 409 || erro.status === 404) {
            this.avisar(
              erro.status === 409
                ? 'Esse restaurante já mudou de situação.'
                : 'Esse restaurante não existe mais.',
              origem,
              codigo,
            );
            this.respondidos.add(codigo);
            this.buscar({ manter: true });
          } else {
            this.liberar([codigo]);
            this.avisar('Não foi possível alterar. Tente novamente.', origem, codigo);
          }
        },
      });
  }

  private liberar(codigos: Iterable<string>): void {
    this.agindo.update((atual) => {
      const novo = new Set(atual);
      for (const codigo of codigos) novo.delete(codigo);
      return novo;
    });
  }

  /** Fica na tela até o "OK"; o foco volta a `origem`, pois o botão some com o aviso. */
  private avisar(texto: string, origem: HTMLElement, codigo: string): void {
    this.aviso = this.snackBar.open(texto, 'OK', {
      panelClass: ['aviso-escuro', 'aviso-do-painel'],
      horizontalPosition: 'end',
    });
    // O aviso pode nascer em cima do botão focado; a folga de rolagem (estilo global) o tira de trás.
    afterNextRender(
      () => {
        const focado = document.activeElement as HTMLElement;
        const { top, bottom } = focado.getBoundingClientRect();
        // Quem rolou para longe do botão não é puxado de volta.
        if (bottom >= 0 && top <= innerHeight) focado.scrollIntoView?.({ block: 'nearest' });
      },
      { injector: this.injector },
    );
    this.aviso
      .onAction()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        (origem.isConnected ? origem : this.alvoDe(codigo)).focus();
      });
  }

  /** Uma frase só: dois anúncios seguidos se cancelam. */
  private anunciar(...frases: string[]): void {
    void this.anunciador.announce(frases.join(' '), 1000);
  }

  private resumo(): string {
    const { content, totalElements: total } = this.lista()!;
    if (!content.length) return this.vazio();
    const filtro = FILTROS.find((f) => f.status === this.status())!.nome;
    const inicio = this.pagina() * POR_PAGINA + 1;
    const trecho =
      total > POR_PAGINA ? `${inicio} a ${inicio + content.length - 1} de ${total}` : `${total}`;
    return `${filtro}: ${trecho} ${total === 1 ? 'restaurante' : 'restaurantes'}.`;
  }

  /** O botão da linha do restaurante ou, se ela saiu, o título. */
  private alvoDe(codigo: string | undefined): HTMLElement {
    const botao = codigo
      ? this.tela.querySelector<HTMLElement>(`tr[data-codigo="${codigo}"] button`)
      : null;
    return botao ?? this.tela.querySelector('h1')!;
  }

  /**
   * A lista nova pode tirar o botão focado. Depois de desenhar, o foco volta à mesma linha, ou vai
   * para o título se ela saiu. Quem foi para outro lugar não é interrompido.
   */
  private reporFoco(): void {
    const focado = document.activeElement;
    if (focado === document.body) return;
    const linha = focado?.closest('tr')?.dataset['codigo'];
    afterNextRender(
      () => {
        if (document.activeElement === document.body) this.alvoDe(linha).focus();
      },
      { injector: this.injector },
    );
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.buscar();
  }

  /** Com `manter`, a tabela fica na tela até a resposta: é a atualização depois de uma ação. */
  private buscar({ manter = false, automatica = false } = {}): void {
    this.falhou.set(false);
    // A resposta de um filtro ou página anterior não pode substituir a do atual.
    this.busca?.unsubscribe();
    if (!manter) {
      this.lista.set(null);
      // Na troca pedida pela pessoa, um resultado pendente vai junto e é repetido com a lista, pois
      // uma resposta rápida cortaria esta frase. Na automática, basta a frase final.
      if (!automatica || !this.novidades.length) {
        this.anunciar(...this.novidades, 'Carregando restaurantes…');
      }
    }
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
          this.reporFoco();
          this.liberar(this.respondidos);
          this.respondidos.clear();
          // A lista encolheu desde a última busca: a página pedida já não existe.
          if (!lista.content.length && this.pagina() > 0) {
            const ultima = Math.max(0, Math.ceil(lista.totalElements / POR_PAGINA) - 1);
            return this.irPara(Math.min(ultima, this.pagina() - 1), { automatica: true });
          }
          // Depois de uma ação, a tabela continua na tela: só o resultado é novidade.
          const esperava = this.lista() === null;
          this.lista.set(lista);
          const novidades = this.novidades.splice(0);
          if (esperava || novidades.length) this.anunciar(...novidades, this.resumo());
        },
        // No 401 o interceptor já encerra a sessão e leva ao login.
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 401) return;
          // Os botões somem junto com a tabela, levando o foco.
          this.reporFoco();
          this.liberar(this.respondidos);
          this.respondidos.clear();
          // Sem isto, uma atualização posterior mostraria a tabela velha, com botões ativos.
          this.lista.set(null);
          this.falhou.set(true);
          // A falha em si é dita pelo `role="alert"` da tela.
          const novidades = this.novidades.splice(0);
          if (novidades.length) this.anunciar(...novidades);
        },
      });
  }
}
