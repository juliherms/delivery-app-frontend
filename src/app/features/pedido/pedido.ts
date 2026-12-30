import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  afterNextRender,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { PedidoApi } from '../../core/api/pedido-api';
import { FormaPagamento, PedidoResponse } from '../../core/api/pedido.models';
import { lembrarDestino } from '../../core/auth/destino';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { ItensDoPedido } from '../../shared/compra/itens-do-pedido';
import { formatarReais } from '../../shared/moeda';
import { SITUACOES, UltimaConsultaDePedidos, numeroDoPedido } from '../../shared/pedidos/pedidos';
import { sessaoNoTopo } from '../../shared/topo/sessao-no-topo';
import { Cabecalho } from '../../shared/cabecalho/cabecalho';

const FORMAS: Record<FormaPagamento, string> = {
  DINHEIRO: 'Dinheiro na entrega',
  PIX: 'PIX',
  CARTAO_CREDITO: 'Cartão de crédito',
};

/** De quanto em quanto se pergunta se o PIX já foi pago. */
const INTERVALO = 5_000;
/** Uma consulta presa não pode parar as seguintes. */
const PRAZO = 15_000;
const FALHAS_ATE_AVISAR = 3;

const HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Como terminou a espera pelo PIX; vazio se o pedido não é PIX ou ainda espera. */
function desfechoDoPix({ formaPagamento, pagamento }: PedidoResponse): string {
  if (formaPagamento !== 'PIX') return '';
  if (pagamento?.status === 'APROVADO') return 'Pagamento aprovado.';
  return pagamento?.status === 'EXPIRADO' ? 'O PIX venceu e o pedido foi cancelado.' : '';
}

/** A forma de pagamento, com o troco ou o cartão usado. */
function descreverPagamento({ formaPagamento, pagamento }: PedidoResponse): string {
  const forma = FORMAS[formaPagamento];
  if (formaPagamento === 'DINHEIRO') {
    const troco = pagamento?.trocoPara;
    return `${forma} · ${troco ? `troco para ${formatarReais(troco)}` : 'sem troco'}`;
  }
  const { bandeira, ultimos4Digitos } = pagamento ?? {};
  const nome = bandeira && bandeira !== 'OUTRA' ? bandeira : 'cartão';
  return ultimos4Digitos ? `${forma} · ${nome} final ${ultimos4Digitos}` : forma;
}

/** A confirmação de um pedido do cliente. */
@Component({
  selector: 'app-pedido',
  imports: [ItensDoPedido, MatButtonModule, RouterLink, Cabecalho],
  templateUrl: './pedido.html',
  styleUrl: './pedido.scss',
})
export class Pedido {
  private readonly api = inject(PedidoApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly codigo = inject(ActivatedRoute).snapshot.paramMap.get('codigo')!;
  private saiu = false;
  protected readonly consultaAnterior = inject(UltimaConsultaDePedidos).parametros;
  private relogio?: ReturnType<typeof setTimeout>;
  private falhasSeguidas = 0;
  /** O status na tela pode estar velho. */
  protected readonly semAtualizar = signal(false);

  protected readonly topo = sessaoNoTopo();
  protected readonly falha = signal<'inexistente' | 'outra' | null>(null);
  private readonly resposta = signal<PedidoResponse | null>(null);
  /** O que houve com a última tentativa de copiar o código. */
  protected readonly copia = signal('');

  protected readonly pedido = computed(() => {
    const p = this.resposta();
    if (!p) return null;
    const e = p.enderecoEntrega;
    const { codigoPix, expiraEm } = p.pagamento ?? {};
    return {
      // Só enquanto se espera o pagamento há o que copiar.
      pix:
        p.status === 'AGUARDANDO_PAGAMENTO' && codigoPix
          ? { codigo: codigoPix, vence: expiraEm ? HORA.format(new Date(expiraEm)) : '' }
          : null,
      desfecho: desfechoDoPix(p),
      numero: numeroDoPedido(p.codigo),
      restaurante: p.restaurante.nome,
      situacao: SITUACOES[p.status],
      itens: p.itens.map((i) => ({
        quantidade: i.quantidade,
        nome: i.nomeProduto,
        observacao: i.observacao,
        valor: formatarReais(i.subtotal),
      })),
      rua: [e.logradouro, e.numero, e.complemento].filter(Boolean).join(', '),
      local: `${e.bairro} · ${e.cidade}/${e.uf}`,
      subtotal: formatarReais(p.subtotal),
      taxa: formatarReais(p.taxaEntrega),
      total: formatarReais(p.total),
      pagamento: descreverPagamento(p),
    };
  });

  constructor() {
    // O que foi acionado para chegar aqui já não existe: o foco começa no título. Na página
    // recém-aberta nada se perdeu, e o contorno no título sobraria.
    if (inject(Router).navigated) {
      afterNextRender(() => this.tela.querySelector('h1')!.focus());
    }
    const sessao = inject(Sessao);
    const usuario = sessao.atual();
    if (usuario) vigiarVencimento(usuario.venceEm);
    // Se a sessão acabar aqui (e não por um "Sair"), o login devolve a pessoa a este pedido.
    this.destroyRef.onDestroy(() => {
      if (!this.saiu && !sessao.atual()) lembrarDestino(`/pedidos/${this.codigo}`);
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.relogio));
    this.carregar();
  }

  protected sair(): void {
    this.saiu = true;
    this.topo.sair();
    void this.router.navigate(['/']);
  }

  protected tentarNovamente(): void {
    // O botão some ao ser acionado.
    this.tela.querySelector('h1')!.focus();
    this.carregar();
  }

  protected async copiar(codigo: string): Promise<void> {
    this.copia.set('');
    try {
      await navigator.clipboard.writeText(codigo);
      this.copia.set('Código copiado.');
    } catch {
      this.copia.set('Não foi possível copiar. Selecione o código e copie.');
    }
    void this.anunciador.announce(this.copia());
  }

  private carregar(): void {
    this.falha.set(null);
    void this.anunciador.announce('Carregando o pedido…');
    this.consultar();
  }

  /** A primeira consulta e, enquanto se espera o pagamento, as seguintes. */
  private consultar(): void {
    this.api
      .buscar(this.codigo)
      .pipe(timeout(PRAZO), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (pedido) => this.receber(pedido),
        // No 401 o interceptor já encerra a sessão e leva ao login.
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 401) return;
          // Numa consulta seguinte, o pedido continua na tela e se pergunta de novo.
          if (this.resposta()) return this.tentarMaisTarde();
          this.falha.set(erro.status === 404 ? 'inexistente' : 'outra');
          void this.anunciador.announce(erro.status === 404 ? 'Pedido não encontrado.' : '');
        },
      });
  }

  private receber(pedido: PedidoResponse): void {
    const antes = this.resposta()?.status;
    this.resposta.set(pedido);
    this.falhasSeguidas = 0;
    this.semAtualizar.set(false);
    if (antes !== pedido.status) {
      // O código some junto com o botão "Copiar": sem isto o foco se perderia.
      if (antes && this.tela.querySelector('.pix')?.contains(document.activeElement)) {
        this.tela.querySelector('h1')!.focus();
      }
      void this.anunciador.announce(
        desfechoDoPix(pedido) || `Pedido ${SITUACOES[pedido.status].toLowerCase()}.`,
      );
    }
    if (pedido.status === 'AGUARDANDO_PAGAMENTO') this.agendar();
  }

  private tentarMaisTarde(): void {
    if (++this.falhasSeguidas === FALHAS_ATE_AVISAR) {
      this.semAtualizar.set(true);
      void this.anunciador.announce('Não foi possível atualizar o status. Continuamos tentando.');
    }
    this.agendar();
  }

  private agendar(): void {
    this.relogio = setTimeout(() => this.consultar(), INTERVALO);
  }
}
