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
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';
import { Subscription, filter, forkJoin } from 'rxjs';
import { CardapioApi } from '../../core/api/cardapio-api';
import { Categoria, Produto } from '../../core/api/cardapio.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { formatarReais } from '../../shared/moeda';
import { MenuRestaurante } from '../../shared/restaurante/menu-restaurante';
import { CategoriaForm } from './categoria-form';
import { ConfirmarExclusao } from './confirmar-exclusao';

@Component({
  selector: 'app-cardapio',
  imports: [CategoriaForm, MenuRestaurante, MatButtonModule],
  templateUrl: './cardapio.html',
  styleUrls: [
    '../../shared/restaurante/layout.scss',
    '../../shared/restaurante/icone.scss',
    './cardapio.scss',
  ],
})
export class Cardapio {
  private readonly api = inject(CardapioApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly dialogos = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly formularioAberto = viewChild(CategoriaForm);
  private busca?: Subscription;
  private confirmacao?: MatDialogRef<ConfirmarExclusao, boolean>;
  private aviso?: MatSnackBarRef<unknown>;
  private readonly apagando = new Set<string>();
  /** Quem abriu o formulário, para receber o foco de volta. */
  private origem?: HTMLElement;

  private readonly cardapio = signal<{ categorias: Categoria[]; produtos: Produto[] } | null>(null);
  protected readonly falhou = signal(false);
  private readonly escolhida = signal<string | null>(null);
  /** Um objeto novo a cada abertura: é o que faz o formulário recomeçar. */
  protected readonly formulario = signal<{ categoria: Categoria | null } | null>(null);

  protected readonly categorias = computed(() => {
    const cardapio = this.cardapio();
    if (!cardapio) return null;
    return cardapio.categorias.map((c) => ({
      dados: c,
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
    // O diálogo e o aviso são globais: sem isto acompanhariam a pessoa para a próxima tela.
    this.destroyRef.onDestroy(() => {
      this.confirmacao?.close();
      this.aviso?.dismiss();
    });
  }

  protected escolher(codigo: string): void {
    this.escolhida.set(codigo);
  }

  protected abrirFormulario(categoria: Categoria | null, origem: EventTarget | null): void {
    const aberto = this.formularioAberto();
    if (aberto?.salvando()) return;
    this.origem = origem as HTMLElement;
    const atual = this.formulario();
    if (atual && atual.categoria?.codigo === categoria?.codigo) return aberto?.focar();
    this.formulario.set({ categoria });
  }

  protected fecharFormulario(): void {
    this.formulario.set(null);
    this.focar(this.origem);
  }

  protected aoSalvar(categoria: Categoria): void {
    this.escolhida.set(categoria.codigo);
    // Já na lista, para um formulário reaberto antes da nova busca não partir de dados antigos.
    this.mudarCategorias((lista) =>
      lista.some((c) => c.codigo === categoria.codigo)
        ? lista.map((c) => (c.codigo === categoria.codigo ? categoria : c))
        : [...lista, categoria],
    );
    this.fecharFormulario();
    this.buscar();
  }

  protected aoSumir(): void {
    this.remover(this.formulario()!.categoria!.codigo);
    this.avisar('Esse item não existe mais.');
    this.buscar();
  }

  protected pedirExclusao(categoria: Categoria, origem: EventTarget | null): void {
    if (this.apagando.has(categoria.codigo)) return;
    this.confirmacao = this.dialogos.open(ConfirmarExclusao, {
      data: { nome: categoria.nome },
      maxWidth: 'min(480px, 100vw - 32px)',
    });
    this.confirmacao
      .afterClosed()
      .pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.apagar(categoria, origem as HTMLElement));
  }

  private apagar({ codigo, nome }: Categoria, origem: HTMLElement): void {
    this.apagando.add(codigo);
    this.aviso?.dismiss();
    this.api
      .apagarCategoria(codigo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.apagando.delete(codigo);
          this.remover(codigo);
          this.buscar();
        },
        error: (erro: HttpErrorResponse) => {
          this.apagando.delete(codigo);
          // No 401 o interceptor já encerra a sessão e leva ao login.
          if (erro.status === 401) return;
          if (erro.status === 422) {
            this.avisar(`Não dá para apagar “${nome}”: a categoria ainda tem produtos.`, origem);
          } else if (erro.status === 404) {
            this.remover(codigo);
            this.avisar('Esse item não existe mais.');
          } else {
            return this.avisar('Não foi possível apagar. Tente novamente.', origem);
          }
          this.buscar();
        },
      });
  }

  /** Tira da tela a categoria que já não existe na API, junto com o formulário que a edita. */
  private remover(codigo: string): void {
    this.reporFoco();
    if (this.formulario()?.categoria?.codigo === codigo) this.formulario.set(null);
    this.mudarCategorias((lista) => lista.filter((c) => c.codigo !== codigo));
  }

  private mudarCategorias(mudar: (lista: Categoria[]) => Categoria[]): void {
    this.cardapio.update((c) => c && { ...c, categorias: mudar(c.categorias) });
  }

  /**
   * Remover ou reordenar elementos pode deixar o foco perdido no `body`. Depois de desenhar,
   * devolve-o a quem o tinha, ou ao título. Quem foi para outro campo não é interrompido.
   */
  private reporFoco(): void {
    const anterior = document.activeElement as HTMLElement;
    afterNextRender(
      () => {
        if (document.activeElement === document.body) this.focar(anterior);
      },
      { injector: this.injector },
    );
  }

  /** Fica na tela até o "OK"; o foco volta a `origem`, pois o botão some com o aviso. */
  private avisar(texto: string, origem?: HTMLElement): void {
    this.aviso = this.snackBar.open(texto, 'OK', { panelClass: 'aviso-escuro' });
    this.aviso
      .onAction()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.focar(origem));
  }

  /** Sem `alvo`, ou com ele já fora da tela, o foco vai para o título. */
  private focar(alvo?: HTMLElement): void {
    (alvo?.isConnected ? alvo : this.tela.querySelector('h1')!).focus();
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.carregar();
  }

  private carregar(): void {
    // Um `role="status"` que já nasce com texto costuma passar em silêncio.
    void this.anunciador.announce('Carregando seu cardápio…', 1000);
    this.buscar();
  }

  /** Mantém o que está na tela até a resposta; se falhar, não a deixa desatualizada. */
  private buscar(): void {
    this.falhou.set(false);
    this.busca?.unsubscribe();
    this.busca = forkJoin({ categorias: this.api.categorias(), produtos: this.api.produtos() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cardapio) => {
          this.reporFoco();
          this.cardapio.set(cardapio);
        },
        error: (erro: HttpErrorResponse) => {
          // No 401 o interceptor já encerra a sessão e leva ao login.
          if (erro.status === 401) return;
          if (this.cardapio()) {
            this.reporFoco();
            // O formulário aberto fica: pode haver um envio em andamento.
            this.cardapio.set(null);
          }
          this.falhou.set(true);
        },
      });
  }
}
