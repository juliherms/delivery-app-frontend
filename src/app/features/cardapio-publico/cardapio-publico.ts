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
import { MatSnackBar } from '@angular/material/snack-bar';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { CardapioPublico, ProdutoDoCardapio } from '../../core/api/restaurante.models';
import { frasesDosRetirados } from '../../core/sacola/retirados';
import { MAXIMO_DE_PRODUTOS, MAXIMO_POR_PRODUTO, Sacola } from '../../core/sacola/sacola';
import { corDe, inicialDe } from '../../shared/inicial';
import { formatarReais } from '../../shared/moeda';
import { Confirmar, Pergunta } from '../../shared/painel/confirmar';
import { sessaoNoTopo } from '../../shared/topo/sessao-no-topo';
import { Cabecalho } from '../../shared/cabecalho/cabecalho';
import { UltimaBusca } from '../restaurantes/ultima-busca';
import { anuncioDoItem, anuncioDoLimite } from './anuncios';
import { PainelDaSacola } from './painel-da-sacola';

/** O cardápio de um restaurante, como o visitante o vê. */
@Component({
  selector: 'app-cardapio-publico',
  imports: [MatButtonModule, PainelDaSacola, RouterLink, Cabecalho],
  templateUrl: './cardapio-publico.html',
  styleUrl: './cardapio-publico.scss',
})
export class CardapioPublicoTela {
  private readonly api = inject(RestauranteApi);
  private readonly titulo = inject(Title);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly sacola = inject(Sacola);
  private readonly dialogos = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly anunciador = inject(LiveAnnouncer);
  private pergunta?: MatDialogRef<Confirmar, boolean>;

  protected readonly topo = sessaoNoTopo();
  protected readonly voltar = inject(UltimaBusca).parametros;

  private readonly cardapio = signal<CardapioPublico | null>(null);
  protected readonly falha = signal<'inexistente' | 'outra' | null>(null);
  /** O aviso dos produtos da sacola que o cardápio não trouxe mais. */
  protected readonly retirados = signal('');
  protected readonly sacolaDescartada = signal(false);
  private codigo = '';
  private consulta?: Subscription;

  protected readonly restaurante = computed(() => {
    const r = this.cardapio()?.restaurante;
    return (
      r && {
        codigo: r.codigo,
        nome: r.nome,
        inicial: inicialDe(r.nome),
        cor: corDe(r.nome),
        resumo: `${r.cidade}/${r.uf} · Taxa de entrega ${formatarReais(r.taxaEntrega)}`,
        aberto: r.aberto,
      }
    );
  });

  protected readonly categorias = computed(() => {
    const noLimite = new Set(
      this.sacola
        .atual()
        ?.itens.filter((i) => i.quantidade >= MAXIMO_POR_PRODUTO)
        .map((i) => i.codigo),
    );
    return this.cardapio()?.categorias.map((c) => ({
      ...c,
      produtos: c.produtos.map((p) => ({
        ...p,
        precoEmReais: formatarReais(p.preco),
        noLimite: noLimite.has(p.codigo),
        dados: p,
      })),
    }));
  });

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((parametros) => {
        // De um cardápio para outro ("Ver sacola"), o link acionado some com o foco.
        if (this.codigo) this.focarTitulo();
        this.codigo = parametros.get('codigo')!;
        this.pergunta?.close();
        this.buscar();
      });
  }

  protected irPara(secoes: HTMLElement, indice: number): void {
    const secao = secoes.children[indice];
    // Sem rolar no foco: quem rola, suavemente, é a linha seguinte.
    secao.querySelector('h2')!.focus({ preventScroll: true });
    secao.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  protected adicionar(produto: ProdutoDoCardapio, origem?: EventTarget | null): void {
    const restaurante = this.cardapio()!.restaurante;
    switch (this.sacola.adicionar(restaurante, produto)) {
      case 'adicionado':
        this.anunciar(anuncioDoItem(this.sacola.atual(), produto));
        break;
      case 'limite':
        this.anunciar(anuncioDoLimite(produto.nome));
        break;
      case 'cheia':
        this.avisarSacolaCheia(origem as HTMLElement | undefined);
        break;
      case 'outro':
        this.perguntarPelaTroca(produto);
    }
  }

  private avisarSacolaCheia(origem?: HTMLElement): void {
    this.avisos
      .open(`A sacola aceita até ${MAXIMO_DE_PRODUTOS} produtos diferentes.`, 'OK')
      .onAction()
      .pipe(takeUntilDestroyed(this.destroyRef))
      // O "OK" some junto com o aviso, levando o foco.
      .subscribe(() => (origem?.isConnected ? origem.focus() : this.focarTitulo()));
  }

  private perguntarPelaTroca(produto: ProdutoDoCardapio): void {
    const { codigo, nome } = this.sacola.atual()!.restaurante;
    const data: Pergunta = {
      titulo: 'Começar outra sacola?',
      texto: `Esvaziar a sacola de ${nome} e começar outra?`,
      acao: 'Esvaziar',
    };
    this.pergunta = this.dialogos.open(Confirmar, { data, maxWidth: 'min(480px, 100vw - 32px)' });
    this.pergunta
      .afterClosed()
      .pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        // Outra aba pode ter mudado a sacola: só se descarta a que foi perguntada.
        if (this.sacola.atual()?.restaurante.codigo === codigo) {
          this.sacola.substituir(this.cardapio()!.restaurante, produto);
          this.anunciar(anuncioDoItem(this.sacola.atual(), produto));
        } else {
          this.adicionar(produto);
        }
      });
  }

  protected sair(): void {
    this.topo.sair();
    // O menu some com a sessão, levando o foco.
    afterNextRender(
      () => {
        if (document.activeElement === document.body) this.focarTitulo();
      },
      { injector: this.injector },
    );
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.focarTitulo();
    this.buscar();
  }

  private anunciar(frase: string): void {
    void this.anunciador.announce(frase);
  }

  private focarTitulo(): void {
    this.tela.querySelector('h1')!.focus();
  }

  private buscar(): void {
    this.falha.set(null);
    this.cardapio.set(null);
    this.retirados.set('');
    this.sacolaDescartada.set(false);
    this.anunciar('Carregando cardápio…');
    // A resposta de outro restaurante não pode substituir a do atual.
    this.consulta?.unsubscribe();
    this.consulta = this.api
      .cardapioPublico(this.codigo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cardapio) => {
          this.cardapio.set(cardapio);
          this.titulo.setTitle(cardapio.restaurante.nome);
          const produtos = cardapio.categorias.flatMap((c) => c.produtos);
          const nomes = this.sacola.atualizar(cardapio.restaurante, produtos);
          this.retirados.set(frasesDosRetirados(nomes));
          // Vazio, só cancela o "Carregando" que ainda não tenha sido dito.
          const fechado = cardapio.restaurante.aberto ? '' : 'O restaurante está fechado agora.';
          this.anunciar([this.retirados(), fechado].filter(Boolean).join(' '));
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 404) this.sacolaDescartada.set(this.sacola.descartar(this.codigo));
          this.falha.set(erro.status === 404 ? 'inexistente' : 'outra');
          // A falha comum já é um alerta na tela: aqui só se cancela o "Carregando".
          const inexistente = ['Restaurante não encontrado.'];
          if (this.sacolaDescartada()) {
            inexistente.push('A sacola que era deste restaurante foi descartada.');
          }
          this.anunciar(erro.status === 404 ? inexistente.join(' ') : '');
        },
      });
  }
}
