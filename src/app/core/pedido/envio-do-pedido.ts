import { Injectable, inject, signal } from '@angular/core';
import { AsyncSubject, Observable } from 'rxjs';
import { PedidoApi } from '../api/pedido-api';
import { CriarPedidoRequest, PedidoResponse } from '../api/pedido.models';
import { lembrarDestino } from '../auth/destino';
import { Sessao } from '../auth/sessao';
import { Sacola } from '../sacola/sacola';

/**
 * O pedido sendo enviado. Vive fora da tela: a API não reconhece pedido repetido, então sair e
 * voltar não pode liberar outro envio, e o pedido criado esvazia a sacola mesmo sem ninguém olhando.
 */
@Injectable({ providedIn: 'root' })
export class EnvioDoPedido {
  private readonly api = inject(PedidoApi);
  private readonly sacola = inject(Sacola);
  private readonly sessao = inject(Sessao);
  private readonly atual = signal<Observable<PedidoResponse> | null>(null);

  /** A resposta que se espera; `null` se não há envio em curso. */
  readonly emCurso = this.atual.asReadonly();

  enviar(request: CriarPedidoRequest): Observable<PedidoResponse> {
    const resposta = new AsyncSubject<PedidoResponse>();
    this.atual.set(resposta);
    this.api.criar(request).subscribe({
      next: (pedido) => {
        this.sacola.descartar(request.restauranteCodigo);
        // A sessão acabou durante o envio: o login leva ao pedido que foi criado.
        if (!this.sessao.atual()) lembrarDestino(`/pedidos/${pedido.codigo}`);
        this.atual.set(null);
        resposta.next(pedido);
        resposta.complete();
      },
      error: (erro: unknown) => {
        this.atual.set(null);
        resposta.error(erro);
      },
    });
    return resposta;
  }
}
