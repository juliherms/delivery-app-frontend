import { TestBed } from '@angular/core/testing';
import { Sessao } from '../auth/sessao';
import { Sacola, totais } from './sacola';

const CHAVE = 'fominha.sacola';
const CANTINA = { codigo: 'r1', nome: 'Cantina', taxaEntrega: 7.9 };
const PIZZA = { codigo: 'r2', nome: 'Pizza', taxaEntrega: 5 };
const LASANHA = { codigo: 'p1', nome: 'Lasanha', preco: 42 };
const SUCO = { codigo: 'p2', nome: 'Suco', preco: 6.5 };

describe('Sacola', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => localStorage.clear());

  const criar = () => TestBed.inject(Sacola);
  const itens = (s: Sacola) => s.atual()?.itens.map((i) => [i.nome, i.quantidade]);

  it('soma unidades e calcula os totais em centavos', () => {
    const sacola = criar();
    sacola.adicionar(CANTINA, LASANHA);
    sacola.adicionar(CANTINA, SUCO);
    sacola.adicionar(CANTINA, SUCO);

    expect(itens(sacola)).toEqual([
      ['Lasanha', 1],
      ['Suco', 2],
    ]);
    expect(totais(sacola.atual()!)).toEqual({ subtotal: 55, total: 62.9 });
  });

  it('para em 20 unidades e em 30 produtos', () => {
    const sacola = criar();
    for (let i = 0; i < 20; i++) sacola.adicionar(CANTINA, LASANHA);
    expect(sacola.adicionar(CANTINA, LASANHA)).toBe('limite');
    expect(sacola.atual()!.itens[0].quantidade).toBe(20);

    for (let i = 2; i <= 30; i++) sacola.adicionar(CANTINA, { ...SUCO, codigo: `x${i}` });
    expect(sacola.adicionar(CANTINA, { ...SUCO, codigo: 'x31' })).toBe('cheia');
    expect(sacola.atual()!.itens).toHaveLength(30);
  });

  it('não mistura restaurantes sem que se peça', () => {
    const sacola = criar();
    sacola.adicionar(CANTINA, LASANHA);

    expect(sacola.adicionar(PIZZA, SUCO)).toBe('outro');
    expect(itens(sacola)).toEqual([['Lasanha', 1]]);

    sacola.substituir(PIZZA, SUCO);
    expect(sacola.atual()!.restaurante.codigo).toBe('r2');
    expect(itens(sacola)).toEqual([['Suco', 1]]);
  });

  it('remove o item ao diminuir a última unidade', () => {
    const sacola = criar();
    sacola.adicionar(CANTINA, LASANHA);
    sacola.diminuir('p1');

    expect(sacola.atual()).toBeNull();
    expect(localStorage.getItem(CHAVE)).toBeNull();
  });

  it('é encontrada depois de recarregar, com a observação de até 200', () => {
    criar().adicionar(CANTINA, LASANHA);
    TestBed.inject(Sacola).observar('p1', 'a'.repeat(250));
    TestBed.resetTestingModule();

    expect(criar().atual()!.itens[0].observacao).toHaveLength(200);
  });

  it.each([
    'não é json',
    '{}',
    'null',
    '{"restaurante":{"codigo":"r1","nome":"C","taxaEntrega":1},"itens":[]}',
    '{"restaurante":{"codigo":"r1","nome":"C","taxaEntrega":1},"itens":[{"codigo":"p","nome":"P","preco":1,"quantidade":21,"observacao":""}]}',
  ])('trata %s como sacola vazia', (conteudo) => {
    localStorage.setItem(CHAVE, conteudo);

    expect(criar().atual()).toBeNull();
  });

  it('vale em memória quando o armazenamento recusa', () => {
    const recusar = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cheio');
    });
    try {
      const sacola = criar();
      sacola.adicionar(CANTINA, LASANHA);
      expect(itens(sacola)).toEqual([['Lasanha', 1]]);
    } finally {
      recusar.mockRestore();
    }
  });

  it('acompanha a mudança feita em outra aba', () => {
    const sacola = criar();
    sacola.adicionar(CANTINA, LASANHA);

    localStorage.removeItem(CHAVE);
    window.dispatchEvent(new StorageEvent('storage', { key: CHAVE }));

    expect(sacola.atual()).toBeNull();
  });

  it('é apagada ao sair, mas não quando a sessão vence', () => {
    const sacola = criar();
    const sessao = TestBed.inject(Sessao);
    sacola.adicionar(CANTINA, LASANHA);

    sessao.expirar();
    expect(sacola.atual()).not.toBeNull();

    sessao.encerrar();
    expect(sacola.atual()).toBeNull();
    expect(localStorage.getItem(CHAVE)).toBeNull();
  });

  it('não desfaz o nome e a taxa que outra aba atualizou', () => {
    const sacola = criar();
    sacola.adicionar({ ...CANTINA, taxaEntrega: 9.9 }, LASANHA);
    sacola.adicionar(CANTINA, LASANHA);

    expect(sacola.atual()!.restaurante.taxaEntrega).toBe(9.9);
  });

  it('relê ao voltar pelo cache do navegador', () => {
    const sacola = criar();
    sacola.adicionar(CANTINA, LASANHA);

    localStorage.removeItem(CHAVE);
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));

    expect(sacola.atual()).toBeNull();
  });

  it('não deixa a sacola antiga voltar quando a gravação falha', () => {
    const sacola = criar();
    sacola.adicionar(CANTINA, LASANHA);
    const recusar = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cheio');
    });
    try {
      sacola.substituir(PIZZA, SUCO);

      expect(sacola.atual()!.restaurante.codigo).toBe('r2');
      expect(localStorage.getItem(CHAVE)).toBeNull();
    } finally {
      recusar.mockRestore();
    }
  });
});
