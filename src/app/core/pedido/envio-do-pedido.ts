import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { AsyncSubject, Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { Endereco } from '../api/endereco.models';
import { PedidoApi } from '../api/pedido-api';
import { CriarPedidoRequest, PedidoResumo } from '../api/pedido.models';
import { lembrarDestino } from '../auth/destino';
import { Sessao } from '../auth/sessao';
import { Sacola } from '../sacola/sacola';

/**
 * `recusado`: a API disse não, e nada foi registrado. `nao-criado`: ficou sem resposta, e o pedido
 * não está entre os do cliente. `incerto`: nem isso deu para conferir. `cartao-recusado`: o pedido
 * foi registrado já cancelado, e a sacola continua.
 */
export type FalhaNoEnvio =
  | { tipo: 'recusado'; erro: HttpErrorResponse }
  | { tipo: 'nao-criado' }
  | { tipo: 'incerto' }
  | { tipo: 'cartao-recusado' };

type Criado = Pick<PedidoResumo, 'codigo'>;

/** O que se guarda de um envio. Do corpo, só o que serve à conferência: o cartão fica de fora. */
interface Tentativa {
  request: Pick<CriarPedidoRequest, 'restauranteCodigo' | 'formaPagamento'>;
  total: number;
  desde: number;
  email?: string;
}

const CHAVE = 'fominha.pedido-sem-resposta';
const CHAVE_RECUSADOS = 'fominha.pedidos-recusados';

/** Folga para o relógio do navegador adiantado em relação ao do servidor. */
const FOLGA_DO_RELOGIO = 60_000;

/**
 * O pedido sendo enviado. Vive fora da tela: a API não reconhece pedido repetido, então sair e
 * voltar não pode liberar outro envio, e o pedido criado esvazia a sacola mesmo sem ninguém olhando.
 */
@Injectable({ providedIn: 'root' })
export class EnvioDoPedido {
  private readonly api = inject(PedidoApi);
  private readonly sacola = inject(Sacola);
  private readonly sessao = inject(Sessao);
  /** Pedidos de cartão recusado: não podem ser tomados como o de um novo envio. */
  private readonly recusados = new Set<string>(lerRecusados());
  private readonly atual = signal<Observable<Criado> | null>(null);
  /** Recarregar a página com o resultado desconhecido não pode liberar o reenvio. */
  private readonly semConferencia = signal(lerTentativa());

  private entrega?: { endereco?: Endereco; restauranteCodigo: string; email?: string };

  /** A resposta que se espera; `null` se não há envio nem conferência em curso. */
  readonly emCurso = this.atual.asReadonly();

  /** Há um pedido deste restaurante que talvez exista: enviar outro pode duplicá-lo. */
  incerto(restauranteCodigo: string): boolean {
    const tentativa = this.semConferencia();
    return (
      tentativa?.request.restauranteCodigo === restauranteCodigo &&
      tentativa.email === this.sessao.atual()?.email
    );
  }

  /**
   * O outro endereço de um envio ainda sem desfecho, em curso ou por conferir, para a tela que
   * voltar. Só em memória.
   */
  enderecoPendente(restauranteCodigo: string): Endereco | undefined {
    const entrega = this.entrega;
    const pendente = this.emCurso() || this.semConferencia();
    return pendente &&
      entrega?.restauranteCodigo === restauranteCodigo &&
      entrega.email === this.sessao.atual()?.email
      ? entrega.endereco
      : undefined;
  }

  /** `total` é o que a pessoa viu: serve para reconhecer o pedido se a resposta se perder. */
  enviar(request: CriarPedidoRequest, total: number): Observable<Criado> {
    const { restauranteCodigo, formaPagamento } = request;
    const tentativa = {
      request: { restauranteCodigo, formaPagamento },
      total,
      desde: Date.now(),
      email: this.sessao.atual()?.email,
    };
    this.entrega = {
      endereco: request.enderecoEntrega,
      restauranteCodigo,
      email: this.sessao.atual()?.email,
    };
    // Guardada antes do envio: a página pode ser recarregada com o `POST` no ar.
    guardarTentativa(tentativa);
    return this.acompanhar(
      tentativa,
      this.api.criar(request).pipe(
        catchError((erro: HttpErrorResponse) => {
          // Só um 4xx diz que nada foi registrado. Sem resposta, com 5xx ou com um sucesso
          // ilegível, o pedido pode ter sido criado.
          if (erro.status < 400 || erro.status >= 500) return this.procurar(tentativa);
          this.concluir();
          return throwError((): FalhaNoEnvio => ({ tipo: 'recusado', erro }));
        }),
        map((pedido) => {
          // O cartão recusado também é um `201`. O que veio da conferência não traz `pagamento`.
          if ('pagamento' in pedido && pedido.pagamento?.status === 'RECUSADO') {
            throw this.cartaoRecusado(pedido.codigo);
          }
          return pedido;
        }),
      ),
    );
  }

  /** Tenta de novo a conferência que falhou. */
  conferir(): Observable<Criado> {
    const tentativa = this.semConferencia()!;
    return this.acompanhar(tentativa, this.procurar(tentativa));
  }

  private cartaoRecusado(codigo: string): FalhaNoEnvio {
    this.concluir();
    this.recusados.add(codigo);
    guardar(CHAVE_RECUSADOS, [...this.recusados]);
    return { tipo: 'cartao-recusado' };
  }

  private procurar(tentativa: Tentativa): Observable<Criado> {
    const { request, total, desde } = tentativa;
    const centavos = (valor: number) => Math.round(valor * 100);
    const incerto = () => {
      this.semConferencia.set(tentativa);
      return throwError((): FalhaNoEnvio => ({ tipo: 'incerto' }));
    };
    // Os pedidos de outra conta não dizem nada sobre este.
    if (this.sessao.atual()?.email !== tentativa.email) return incerto();
    return this.api.listar().pipe(
      catchError(incerto),
      switchMap(({ content }) => {
        const pedido = content.find(
          (p) =>
            !this.recusados.has(p.codigo) &&
            p.restaurante.codigo === request.restauranteCodigo &&
            p.formaPagamento === request.formaPagamento &&
            centavos(p.total) === centavos(total) &&
            Date.parse(p.criadoEm) >= desde - FOLGA_DO_RELOGIO,
        );
        if (!pedido) {
          this.concluir();
          return throwError((): FalhaNoEnvio => ({ tipo: 'nao-criado' }));
        }
        if (pedido.formaPagamento !== 'CARTAO_CREDITO' || pedido.status !== 'CANCELADO') {
          return of(pedido);
        }
        // Cancelado não diz se foi recusado: só o pagamento, que vem no detalhe.
        return this.api.buscar(pedido.codigo).pipe(
          catchError(incerto),
          map((detalhe) => {
            if (detalhe.pagamento?.status === 'RECUSADO') throw this.cartaoRecusado(detalhe.codigo);
            return detalhe;
          }),
        );
      }),
    );
  }

  /** O destino do envio é conhecido: nada mais a conferir. */
  private concluir(): void {
    this.semConferencia.set(null);
    guardarTentativa(null);
  }

  private acompanhar({ request }: Tentativa, envio: Observable<Criado>): Observable<Criado> {
    const resposta = new AsyncSubject<Criado>();
    this.atual.set(resposta);
    envio.subscribe({
      next: (pedido) => {
        this.concluir();
        this.sacola.descartar(request.restauranteCodigo);
        // A sessão acabou durante o envio: o login leva ao pedido que foi criado.
        if (!this.sessao.atual()) lembrarDestino(`/pedidos/${pedido.codigo}`);
        this.atual.set(null);
        resposta.next(pedido);
        resposta.complete();
      },
      error: (falha: FalhaNoEnvio) => {
        this.atual.set(null);
        resposta.error(falha);
      },
    });
    return resposta;
  }
}

function guardarTentativa(tentativa: Tentativa | null): void {
  guardar(CHAVE, tentativa);
}

function guardar(chave: string, valor: object | null): void {
  try {
    if (valor) sessionStorage.setItem(chave, JSON.stringify(valor));
    else sessionStorage.removeItem(chave);
  } catch {
    // Sem armazenamento, o que se guarda vale enquanto a página estiver aberta.
  }
}

function lerRecusados(): string[] {
  try {
    const codigos: unknown = JSON.parse(sessionStorage.getItem(CHAVE_RECUSADOS)!);
    return Array.isArray(codigos) ? codigos : [];
  } catch {
    return [];
  }
}

function lerTentativa(): Tentativa | null {
  try {
    const tentativa: Tentativa | null = JSON.parse(sessionStorage.getItem(CHAVE)!);
    return tentativa?.request?.restauranteCodigo ? tentativa : null;
  } catch {
    return null;
  }
}
