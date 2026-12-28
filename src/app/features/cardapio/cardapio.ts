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
import { Observable, Subscription, filter, forkJoin } from 'rxjs';
import { CardapioApi } from '../../core/api/cardapio-api';
import { Categoria, Produto } from '../../core/api/cardapio.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { formatarReais } from '../../shared/moeda';
import { Confirmar, Pergunta } from '../../shared/painel/confirmar';
import { MenuRestaurante } from '../../shared/painel/menu-restaurante';
import { CategoriaForm } from './categoria-form';
import { ProdutoForm } from './produto-form';

/** O formulário aberto: só há um por vez. */
type Formulario =
  | { tipo: 'categoria'; categoria: Categoria | null }
  | { tipo: 'produto'; produto: Produto | null; categoriaInicial: string };

interface Dados {
  categorias: Categoria[];
  produtos: Produto[];
}

/** O que identifica o item em edição; um item novo não tem código. */
function alvo(f: Formulario): string {
  return `${f.tipo} ${(f.tipo === 'categoria' ? f.categoria : f.produto)?.codigo}`;
}

/** Troca o item de mesmo código, ou o acrescenta ao fim. */
function comItem<T extends { codigo: string }>(lista: T[], item: T): T[] {
  return lista.some((i) => i.codigo === item.codigo)
    ? lista.map((i) => (i.codigo === item.codigo ? item : i))
    : [...lista, item];
}

interface Exclusao {
  chamada: () => Observable<void>;
  remover: () => void;
  /** O que o leitor de tela ouve quando dá certo. */
  feito: string;
  /** O que dizer no 422; só categorias são recusadas. */
  recusa?: string;
}

@Component({
  selector: 'app-cardapio',
  imports: [CategoriaForm, ProdutoForm, MenuRestaurante, MatButtonModule],
  templateUrl: './cardapio.html',
  styleUrls: [
    '../../shared/painel/layout.scss',
    '../../shared/painel/icone.scss',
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
  private readonly formularioDeCategoria = viewChild(CategoriaForm);
  private readonly formularioDeProduto = viewChild(ProdutoForm);
  private busca?: Subscription;
  private confirmacao?: MatDialogRef<Confirmar, boolean>;
  private aviso?: MatSnackBarRef<unknown>;
  private readonly apagando = new Set<string>();
  /** Quem abriu o formulário, para receber o foco de volta. */
  private origem?: HTMLElement;

  private readonly cardapio = signal<Dados | null>(null);
  protected readonly falhou = signal(false);
  private readonly escolhida = signal<string | null>(null);
  /** Um objeto novo a cada abertura: é o que faz o formulário recomeçar. */
  protected readonly formulario = signal<Formulario | null>(null);
  protected readonly listaDeCategorias = computed(() => this.cardapio()?.categorias ?? null);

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
        .map((p) => ({ ...p, dados: p, preco: formatarReais(p.preco) })),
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
    const { nome, produtos } = this.selecionada()!;
    const total = produtos.length;
    const quantos = total ? `${total} ${total === 1 ? 'produto' : 'produtos'}` : 'nenhum produto';
    this.anunciar(`${nome}: ${quantos}.`);
  }

  protected editarCategoria(categoria: Categoria | null, origem: EventTarget | null): void {
    this.abrirFormulario({ tipo: 'categoria', categoria }, origem);
  }

  protected editarProduto(produto: Produto | null, origem: EventTarget | null): void {
    const categoria = this.selecionada();
    // Sem categorias o botão fica desativado, mas continua clicável.
    if (!categoria) return;
    this.abrirFormulario({ tipo: 'produto', produto, categoriaInicial: categoria.codigo }, origem);
  }

  private abrirFormulario(novo: Formulario, origem: EventTarget | null): void {
    const aberto = this.formularioDeCategoria() ?? this.formularioDeProduto();
    if (aberto?.salvando()) return;
    this.origem = origem as HTMLElement;
    const atual = this.formulario();
    if (atual && alvo(atual) === alvo(novo)) return aberto?.focar();
    this.formulario.set(novo);
  }

  protected fecharFormulario(): void {
    this.formulario.set(null);
    this.focar(this.origem);
    // O redesenho pode mover a linha que acabou de receber o foco.
    this.reporFoco();
  }

  protected aoSalvarCategoria(categoria: Categoria): void {
    this.aoSalvar('Categoria salva.', categoria.codigo, (c) => ({
      ...c,
      categorias: comItem(c.categorias, categoria),
    }));
  }

  protected aoSalvarProduto(produto: Produto): void {
    this.aoSalvar('Produto salvo.', produto.categoriaCodigo, (c) => ({
      ...c,
      produtos: comItem(c.produtos, produto),
    }));
  }

  private aoSalvar(feito: string, categoria: string, mudar: (dados: Dados) => Dados): void {
    const antes = this.selecionada()?.codigo;
    this.escolhida.set(categoria);
    // Já na lista, para um formulário reaberto antes da nova busca não partir de dados antigos.
    this.mudar(mudar);
    this.anunciar(feito + this.trocaDeCategoria(antes));
    this.fecharFormulario();
    this.buscar();
  }

  protected aoSumir(): void {
    const atual = this.formulario()!;
    // De um produto, pode ter sumido ele ou a categoria escolhida: só a nova busca diz qual.
    if (atual.tipo === 'categoria') this.removerCategoria(atual.categoria!.codigo);
    this.avisar('Esse item não existe mais.');
    this.buscar();
  }

  protected excluirCategoria(categoria: Categoria, origem: EventTarget | null): void {
    this.confirmarExclusao(categoria, origem as HTMLElement, {
      chamada: () => this.api.apagarCategoria(categoria.codigo),
      remover: () => this.removerCategoria(categoria.codigo),
      feito: `Categoria “${categoria.nome}” apagada.`,
      recusa: `Não dá para apagar “${categoria.nome}”: a categoria ainda tem produtos.`,
    });
  }

  protected excluirProduto(produto: Produto, origem: EventTarget | null): void {
    this.confirmarExclusao(produto, origem as HTMLElement, {
      chamada: () => this.api.apagarProduto(produto.codigo),
      remover: () => this.removerProduto(produto.codigo),
      feito: `Produto “${produto.nome}” apagado.`,
    });
  }

  private confirmarExclusao(
    { codigo, nome }: { codigo: string; nome: string },
    origem: HTMLElement,
    exclusao: Exclusao,
  ): void {
    if (this.apagando.has(codigo)) return;
    const pergunta: Pergunta = {
      titulo: `Apagar “${nome}”?`,
      texto: 'Essa ação não pode ser desfeita.',
      acao: 'Apagar',
    };
    this.confirmacao = this.dialogos.open(Confirmar, {
      data: pergunta,
      maxWidth: 'min(480px, 100vw - 32px)',
    });
    this.confirmacao
      .afterClosed()
      .pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.apagar(codigo, origem, exclusao));
  }

  private apagar(codigo: string, origem: HTMLElement, exclusao: Exclusao): void {
    this.apagando.add(codigo);
    this.aviso?.dismiss();
    exclusao
      .chamada()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.apagando.delete(codigo);
          const antes = this.selecionada()?.codigo;
          exclusao.remover();
          this.anunciar(exclusao.feito + this.trocaDeCategoria(antes));
          this.buscar();
        },
        error: (erro: HttpErrorResponse) => {
          this.apagando.delete(codigo);
          // No 401 o interceptor já encerra a sessão e leva ao login.
          if (erro.status === 401) return;
          if (erro.status === 422 && exclusao.recusa) {
            this.avisar(exclusao.recusa, origem);
          } else if (erro.status === 404) {
            const antes = this.selecionada()?.codigo;
            exclusao.remover();
            const troca = this.trocaDeCategoria(antes);
            if (troca) this.anunciar(troca.trim());
            this.avisar('Esse item não existe mais.');
          } else {
            return this.avisar('Não foi possível apagar. Tente novamente.', origem);
          }
          this.buscar();
        },
      });
  }

  private fecharSeSumiu({ produtos }: Dados): void {
    const atual = this.formulario();
    if (atual?.tipo !== 'produto' || !atual.produto) return;
    const { codigo } = atual.produto;
    if (!produtos.some((p) => p.codigo === codigo)) this.formulario.set(null);
  }

  /** Tira da tela o que já não existe na API, junto com o formulário que o edita. */
  private removerCategoria(codigo: string): void {
    this.remover(`categoria ${codigo}`, (c) => ({
      ...c,
      categorias: c.categorias.filter((i) => i.codigo !== codigo),
    }));
  }

  private removerProduto(codigo: string): void {
    this.remover(`produto ${codigo}`, (c) => ({
      ...c,
      produtos: c.produtos.filter((i) => i.codigo !== codigo),
    }));
  }

  private remover(chave: string, mudar: (dados: Dados) => Dados): void {
    this.reporFoco();
    const atual = this.formulario();
    if (atual && alvo(atual) === chave) this.formulario.set(null);
    this.mudar(mudar);
  }

  private mudar(mudar: (dados: Dados) => Dados): void {
    this.cardapio.update((c) => c && mudar(c));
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

  /** Vai na mesma frase: dois anúncios seguidos se atropelam. */
  private trocaDeCategoria(antes: string | undefined): string {
    const agora = this.selecionada();
    return agora && agora.codigo !== antes ? ` Mostrando ${agora.nome}.` : '';
  }

  private anunciar(frase: string): void {
    void this.anunciador.announce(frase, 1000);
  }

  /** Fica na tela até o "OK"; o foco volta a `origem`, pois o botão some com o aviso. */
  private avisar(texto: string, origem?: HTMLElement): void {
    this.aviso = this.snackBar.open(texto, 'OK', {
      panelClass: ['aviso-escuro', 'aviso-do-cardapio'],
      horizontalPosition: 'end',
    });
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
    this.anunciar('Carregando seu cardápio…');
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
          this.fecharSeSumiu(cardapio);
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
