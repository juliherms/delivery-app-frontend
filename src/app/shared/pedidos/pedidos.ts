import { Injectable, inject } from '@angular/core';
import { Params } from '@angular/router';
import { StatusPedido } from '../../core/api/pedido.models';
import { Sessao } from '../../core/auth/sessao';

export const SITUACOES: Record<StatusPedido, string> = {
  AGUARDANDO_PAGAMENTO: 'Aguardando pagamento',
  CONFIRMADO: 'Confirmado',
  EM_PREPARO: 'Em preparo',
  PRONTO_PARA_RETIRADA: 'Pronto para retirada',
  ENTREGADOR_ATRIBUIDO: 'Entregador a caminho do restaurante',
  SAIU_PARA_ENTREGA: 'Saiu para entrega',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
};

/** O número que a pessoa vê: o começo do código, como no mockup. */
export function numeroDoPedido(codigo: string): string {
  return `#${codigo.slice(0, 6).toUpperCase()}`;
}

/** O filtro e a página em que a pessoa estava, para o pedido devolvê-la a eles. */
@Injectable({ providedIn: 'root' })
export class UltimaConsultaDePedidos {
  private readonly sessao = inject(Sessao);
  private guardada: { email?: string; parametros: Params } = { parametros: {} };

  /** Vale só para a conta que consultou. */
  get parametros(): Params {
    return this.guardada.email === this.sessao.atual()?.email ? this.guardada.parametros : {};
  }

  guardar(parametros: Params): void {
    this.guardada = { email: this.sessao.atual()?.email, parametros };
  }
}
