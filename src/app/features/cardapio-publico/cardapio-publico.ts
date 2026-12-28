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
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { CardapioPublico } from '../../core/api/restaurante.models';
import { corDe, inicialDe } from '../../shared/inicial';
import { formatarReais } from '../../shared/moeda';
import { sessaoNoTopo } from '../../shared/topo/sessao-no-topo';
import { Topo } from '../../shared/topo/topo';
import { UltimaBusca } from '../restaurantes/ultima-busca';

/** O cardápio de um restaurante, como o visitante o vê. */
@Component({
  selector: 'app-cardapio-publico',
  imports: [MatButtonModule, RouterLink, Topo],
  templateUrl: './cardapio-publico.html',
  styleUrl: './cardapio-publico.scss',
})
export class CardapioPublicoTela {
  private readonly api = inject(RestauranteApi);
  private readonly titulo = inject(Title);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly topo = sessaoNoTopo();
  protected readonly voltar = inject(UltimaBusca).parametros;

  private readonly cardapio = signal<CardapioPublico | null>(null);
  protected readonly falha = signal<'inexistente' | 'outra' | null>(null);
  private codigo = '';
  private consulta?: Subscription;

  protected readonly restaurante = computed(() => {
    const r = this.cardapio()?.restaurante;
    return (
      r && {
        nome: r.nome,
        inicial: inicialDe(r.nome),
        cor: corDe(r.nome),
        resumo: `${r.cidade}/${r.uf} · Taxa de entrega ${formatarReais(r.taxaEntrega)}`,
        aberto: r.aberto,
      }
    );
  });

  protected readonly categorias = computed(() =>
    this.cardapio()?.categorias.map((c) => ({
      ...c,
      produtos: c.produtos.map((p) => ({ ...p, preco: formatarReais(p.preco) })),
    })),
  );

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((parametros) => {
        this.codigo = parametros.get('codigo')!;
        this.buscar();
      });
  }

  protected irPara(secoes: HTMLElement, indice: number): void {
    secoes.children[indice].scrollIntoView({ block: 'start', behavior: 'smooth' });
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

  private focarTitulo(): void {
    this.tela.querySelector('h1')!.focus();
  }

  private buscar(): void {
    this.falha.set(null);
    this.cardapio.set(null);
    // A resposta de outro restaurante não pode substituir a do atual.
    this.consulta?.unsubscribe();
    this.consulta = this.api
      .cardapioPublico(this.codigo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cardapio) => {
          this.cardapio.set(cardapio);
          this.titulo.setTitle(cardapio.restaurante.nome);
        },
        error: (erro: HttpErrorResponse) =>
          this.falha.set(erro.status === 404 ? 'inexistente' : 'outra'),
      });
  }
}
