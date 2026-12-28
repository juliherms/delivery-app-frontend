import { DestroyRef, Injectable, inject, signal } from '@angular/core';

const CHAVE = 'fominha.sacola';

/** Os limites de `POST /pedidos`. */
export const MAXIMO_POR_PRODUTO = 20;
export const MAXIMO_DE_PRODUTOS = 30;
export const MAXIMO_DA_OBSERVACAO = 200;

export interface ItemDaSacola {
  codigo: string;
  nome: string;
  preco: number;
  quantidade: number;
  observacao: string;
}

export interface RestauranteDaSacola {
  codigo: string;
  nome: string;
  taxaEntrega: number;
}

export interface SacolaAtual {
  restaurante: RestauranteDaSacola;
  itens: ItemDaSacola[];
}

type Produto = Pick<ItemDaSacola, 'codigo' | 'nome' | 'preco'>;

export type Adicao = 'adicionado' | 'outro' | 'cheia' | 'limite';

const centavos = (valor: number) => Math.round(valor * 100);

export function subtotalDoItem(item: ItemDaSacola): number {
  return (centavos(item.preco) * item.quantidade) / 100;
}

/** Só para mostrar: o preço que vale no pedido é o do servidor. */
export function totais({ restaurante, itens }: SacolaAtual): { subtotal: number; total: number } {
  const subtotal = itens.reduce((soma, i) => soma + centavos(i.preco) * i.quantidade, 0);
  return {
    subtotal: subtotal / 100,
    total: (subtotal + centavos(restaurante.taxaEntrega)) / 100,
  };
}

/** A sacola de um restaurante, guardada em `localStorage`. `null` é a sacola vazia. */
@Injectable({ providedIn: 'root' })
export class Sacola {
  private readonly estado = signal(ler());
  readonly atual = this.estado.asReadonly();

  constructor() {
    // Mudança feita em outra aba.
    const aoMudar = (evento: StorageEvent) => {
      if (evento.key === CHAVE || evento.key === null) this.estado.set(ler());
    };
    // Uma página que volta do cache do navegador não recebeu o evento acima.
    const aoVoltar = (evento: PageTransitionEvent) => {
      if (evento.persisted) this.estado.set(ler());
    };
    window.addEventListener('storage', aoMudar);
    window.addEventListener('pageshow', aoVoltar);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('storage', aoMudar);
      window.removeEventListener('pageshow', aoVoltar);
    });
  }

  adicionar(restaurante: RestauranteDaSacola, produto: Produto): Adicao {
    const sacola = this.estado();
    if (sacola && sacola.restaurante.codigo !== restaurante.codigo) return 'outro';
    const itens = sacola?.itens ?? [];
    const item = itens.find((i) => i.codigo === produto.codigo);
    if (item && item.quantidade >= MAXIMO_POR_PRODUTO) return 'limite';
    if (!item && itens.length >= MAXIMO_DE_PRODUTOS) return 'cheia';

    const { codigo, nome, preco } = produto;
    // O nome e a taxa guardados podem ser mais novos que os do cardápio desta aba.
    this.guardar(
      sacola?.restaurante ?? restaurante,
      item
        ? itens.map((i) => (i === item ? { ...i, quantidade: i.quantidade + 1 } : i))
        : [...itens, { codigo, nome, preco, quantidade: 1, observacao: '' }],
    );
    return 'adicionado';
  }

  /** Descarta a sacola atual e começa outra com este produto. */
  substituir(restaurante: RestauranteDaSacola, produto: Produto): void {
    this.estado.set(null);
    this.adicionar(restaurante, produto);
  }

  /** Na última unidade, o item sai. */
  diminuir(codigo: string): void {
    this.mudarItens((itens) =>
      itens
        .map((i) => (i.codigo === codigo ? { ...i, quantidade: i.quantidade - 1 } : i))
        .filter((i) => i.quantidade > 0),
    );
  }

  observar(codigo: string, texto: string): void {
    const observacao = texto.slice(0, MAXIMO_DA_OBSERVACAO);
    this.mudarItens((itens) => itens.map((i) => (i.codigo === codigo ? { ...i, observacao } : i)));
  }

  /**
   * Traz nome, preço e taxa do cardápio recém-consultado, se a sacola for desse restaurante.
   * Devolve os nomes dos produtos que não vieram e saíram dela.
   */
  atualizar(restaurante: RestauranteDaSacola, produtos: Produto[]): string[] {
    const sacola = this.estado();
    if (sacola?.restaurante.codigo !== restaurante.codigo) return [];
    const porCodigo = new Map(produtos.map((p) => [p.codigo, p]));
    const retirados = sacola.itens.filter((i) => !porCodigo.has(i.codigo)).map((i) => i.nome);
    this.guardar(
      restaurante,
      sacola.itens.flatMap((item) => {
        const produto = porCodigo.get(item.codigo);
        return produto ? [{ ...item, nome: produto.nome, preco: produto.preco }] : [];
      }),
    );
    return retirados;
  }

  /** Para um restaurante que deixou de existir. Diz se a sacola era dele. */
  descartar(codigoDoRestaurante: string): boolean {
    if (this.estado()?.restaurante.codigo !== codigoDoRestaurante) return false;
    this.esvaziar();
    return true;
  }

  esvaziar(): void {
    this.estado.set(null);
    try {
      localStorage.removeItem(CHAVE);
    } catch {
      // Sem armazenamento, a sacola só existe em memória.
    }
  }

  private mudarItens(mudar: (itens: ItemDaSacola[]) => ItemDaSacola[]): void {
    const sacola = this.estado();
    if (sacola) this.guardar(sacola.restaurante, mudar(sacola.itens));
  }

  private guardar({ codigo, nome, taxaEntrega }: RestauranteDaSacola, itens: ItemDaSacola[]): void {
    if (!itens.length) {
      this.esvaziar();
      return;
    }
    const sacola = { restaurante: { codigo, nome, taxaEntrega }, itens };
    this.estado.set(sacola);
    try {
      localStorage.setItem(CHAVE, JSON.stringify(sacola));
    } catch {
      // Vale enquanto a página estiver aberta; a versão anterior não pode voltar depois.
      try {
        localStorage.removeItem(CHAVE);
      } catch {
        // Sem armazenamento nenhum.
      }
    }
  }
}

/** Conteúdo ilegível ou fora dos limites vale como sacola vazia. */
function ler(): SacolaAtual | null {
  try {
    const sacola: SacolaAtual = JSON.parse(localStorage.getItem(CHAVE)!);
    const { restaurante, itens } = sacola;
    const texto = (v: unknown) => typeof v === 'string';
    const valor = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
    const valida =
      texto(restaurante.codigo) &&
      texto(restaurante.nome) &&
      valor(restaurante.taxaEntrega) &&
      itens.length >= 1 &&
      itens.length <= MAXIMO_DE_PRODUTOS &&
      new Set(itens.map((i) => i.codigo)).size === itens.length &&
      itens.every(
        (i) =>
          texto(i.codigo) &&
          texto(i.nome) &&
          valor(i.preco) &&
          Number.isInteger(i.quantidade) &&
          i.quantidade >= 1 &&
          i.quantidade <= MAXIMO_POR_PRODUTO &&
          texto(i.observacao) &&
          i.observacao.length <= MAXIMO_DA_OBSERVACAO,
      );
    return valida ? sacola : null;
  } catch {
    return null;
  }
}
