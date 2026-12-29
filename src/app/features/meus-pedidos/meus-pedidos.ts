import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, ParamMap, Params, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Pagina } from '../../core/api/pagina.models';
import { POR_PAGINA, PedidoApi } from '../../core/api/pedido-api';
import { PedidoResumo, StatusPedido } from '../../core/api/pedido.models';
import { lembrarDestino } from '../../core/auth/destino';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { formatarReais } from '../../shared/moeda';
import { SITUACOES, UltimaConsultaDePedidos, numeroDoPedido } from '../../shared/pedidos/pedidos';
import { sessaoNoTopo } from '../../shared/topo/sessao-no-topo';
import { Cabecalho } from '../../shared/cabecalho/cabecalho';

/** Um por status da API, na ordem do andamento; `status` nulo é "Todos". */
const FILTROS: { status: StatusPedido | null; nome: string; vazio: string }[] = [
  { status: null, nome: 'Todos', vazio: 'Você ainda não fez pedidos.' },
  {
    status: 'AGUARDANDO_PAGAMENTO',
    nome: 'Aguardando pagamento',
    vazio: 'Nenhum pedido aguardando pagamento.',
  },
  { status: 'CONFIRMADO', nome: 'Confirmados', vazio: 'Nenhum pedido confirmado.' },
  { status: 'EM_PREPARO', nome: 'Em preparo', vazio: 'Nenhum pedido em preparo.' },
  {
    status: 'PRONTO_PARA_RETIRADA',
    nome: 'Prontos para retirada',
    vazio: 'Nenhum pedido pronto para retirada.',
  },
  {
    status: 'ENTREGADOR_ATRIBUIDO',
    nome: 'Entregador a caminho',
    vazio: 'Nenhum pedido com entregador atribuído.',
  },
  {
    status: 'SAIU_PARA_ENTREGA',
    nome: 'Saiu para entrega',
    vazio: 'Nenhum pedido saiu para entrega.',
  },
  { status: 'ENTREGUE', nome: 'Entregues', vazio: 'Nenhum pedido entregue.' },
  { status: 'CANCELADO', nome: 'Cancelados', vazio: 'Nenhum pedido cancelado.' },
];

const DIA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const DIA_E_ANO = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** "20/12 · 19:42"; o ano só aparece quando não é o atual. */
function quando(criadoEm: string): string {
  const data = new Date(criadoEm);
  const dia = data.getFullYear() === new Date().getFullYear() ? DIA : DIA_E_ANO;
  return `${dia.format(data)} · ${HORA.format(data)}`;
}

interface Consulta {
  status: StatusPedido | null;
  /** A partir de 0; no endereço, a partir de 1. */
  pagina: number;
}

/** O que o endereço pede; o que não for válido é ignorado. */
function lerConsulta(parametros: ParamMap): Consulta {
  const status = parametros.get('status');
  const pagina = Number(parametros.get('pagina'));
  return {
    status: FILTROS.find((f) => f.status === status)?.status ?? null,
    pagina: Number.isInteger(pagina) && pagina > 1 ? pagina - 1 : 0,
  };
}

function parametrosDe({ status, pagina }: Consulta): Params {
  return { ...(status && { status }), ...(pagina > 0 && { pagina: pagina + 1 }) };
}

/** Os pedidos do cliente. */
@Component({
  selector: 'app-meus-pedidos',
  imports: [MatButtonModule, RouterLink, Cabecalho],
  templateUrl: './meus-pedidos.html',
  styleUrl: './meus-pedidos.scss',
})
export class MeusPedidos {
  private readonly api = inject(PedidoApi);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly ultima = inject(UltimaConsultaDePedidos);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private busca?: Subscription;
  private saiu = false;

  protected readonly porPagina = POR_PAGINA;
  protected readonly topo = sessaoNoTopo();
  private readonly consulta = signal<Consulta>({ status: null, pagina: 0 });
  /** `null` enquanto a página pedida não chega. */
  private readonly lista = signal<Pagina<PedidoResumo> | null>(null);
  /** Trocando de página do mesmo filtro, e não de filtro. */
  private readonly paginando = signal(false);
  protected readonly falhou = signal(false);

  protected readonly filtros = computed(() =>
    FILTROS.map((f) => ({ ...f, escolhido: f.status === this.consulta().status })),
  );
  protected readonly semFiltro = computed(() => this.consulta().status === null);
  protected readonly vazio = computed(() => this.filtros().find((f) => f.escolhido)!.vazio);

  protected readonly linhas = computed(
    () =>
      this.lista()?.content.map((p) => ({
        codigo: p.codigo,
        numero: numeroDoPedido(p.codigo),
        restaurante: p.restaurante.nome,
        feitoEm: quando(p.criadoEm),
        total: formatarReais(p.total),
        status: p.status,
        situacao: SITUACOES[p.status],
      })) ?? null,
  );

  /**
   * Fica na tela enquanto outra página é buscada, para os botões não sumirem com o foco.
   * `null` quando não há o que paginar.
   */
  protected readonly rodape = computed(() => {
    const lista = this.lista();
    if (lista ? !lista.content.length : !this.paginando()) return null;
    const { pagina } = this.consulta();
    const antes = pagina * POR_PAGINA;
    return {
      intervalo: lista
        ? `${antes + 1}–${antes + lista.content.length} de ${lista.totalElements}`
        : '',
      // Com uma página só não há aonde ir, e o mockup não mostra os botões.
      temOutras: !lista || lista.totalElements > POR_PAGINA,
      temAnterior: !!lista && pagina > 0,
      temProxima: !!lista && antes + lista.content.length < lista.totalElements,
    };
  });

  constructor() {
    // O que foi acionado para chegar aqui já não existe: o foco começa no título. Na página
    // recém-aberta nada se perdeu, e o contorno no título sobraria.
    if (this.router.navigated) {
      afterNextRender(() => this.tela.querySelector('h1')!.focus());
    }
    const sessao = inject(Sessao);
    const usuario = sessao.atual();
    if (usuario) vigiarVencimento(usuario.venceEm);
    // Se a sessão acabar aqui (e não por um "Sair"), o login devolve a pessoa a esta lista.
    this.destroyRef.onDestroy(() => {
      if (this.saiu || sessao.atual()) return;
      const arvore = this.router.createUrlTree(['/pedidos'], {
        queryParams: parametrosDe(this.consulta()),
      });
      lembrarDestino(this.router.serializeUrl(arvore));
    });
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      const nova = lerConsulta(parametros);
      // Com a página anterior ainda por chegar (um "Voltar" rápido), continua paginando.
      this.paginando.set(
        (!!this.lista() || this.paginando()) && nova.status === this.consulta().status,
      );
      this.consulta.set(nova);
      this.ultima.guardar(parametrosDe(nova));
      this.buscar();
    });
  }

  protected filtrar(status: StatusPedido | null): void {
    if (status !== this.consulta().status) this.irPara({ status, pagina: 0 });
  }

  protected anterior(): void {
    const { status, pagina } = this.consulta();
    if (this.rodape()?.temAnterior) this.irPara({ status, pagina: pagina - 1 });
  }

  protected proxima(): void {
    const { status, pagina } = this.consulta();
    if (this.rodape()?.temProxima) this.irPara({ status, pagina: pagina + 1 });
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.buscar();
  }

  protected sair(): void {
    this.saiu = true;
    this.topo.sair();
    void this.router.navigate(['/']);
  }

  private irPara(consulta: Consulta, substituir = false): void {
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: parametrosDe(consulta),
      replaceUrl: substituir,
    });
  }

  private buscar(): void {
    const { status, pagina } = this.consulta();
    this.falhou.set(false);
    this.lista.set(null);
    // A resposta de um filtro ou página anterior não pode substituir a do atual.
    this.busca?.unsubscribe();
    this.anunciar('Carregando pedidos…');
    this.busca = this.api
      .listar({ status, pagina })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          // Um endereço com página além do fim.
          if (!lista.content.length && pagina > 0) {
            const ultima = Math.max(0, Math.ceil(lista.totalElements / POR_PAGINA) - 1);
            return this.irPara({ status, pagina: Math.min(ultima, pagina - 1) }, true);
          }
          this.lista.set(lista);
          this.anunciar(this.resumo(lista));
        },
        // No 401 o interceptor já encerra a sessão e leva ao login; a falha é dita pelo
        // `role="alert"` da tela.
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 401) return;
          // O rodapé sai da tela: sem isto o foco em "Próxima" se perderia.
          if (this.tela.querySelector('.rodape')?.contains(document.activeElement)) {
            this.tela.querySelector('h1')!.focus();
          }
          this.falhou.set(true);
        },
      });
  }

  private resumo({ content, totalElements: total }: Pagina<PedidoResumo>): string {
    if (!content.length) return this.vazio();
    const inicio = this.consulta().pagina * POR_PAGINA + 1;
    const trecho =
      total > POR_PAGINA ? `${inicio} a ${inicio + content.length - 1} de ${total}` : `${total}`;
    return `${trecho} ${total === 1 ? 'pedido' : 'pedidos'}.`;
  }

  private anunciar(frase: string): void {
    void this.anunciador.announce(frase);
  }
}
