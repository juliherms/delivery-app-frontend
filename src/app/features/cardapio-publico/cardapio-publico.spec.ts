import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';
import { routes } from '../../app.routes';
import { provideApi } from '../../core/api/provide-api';
import { Sessao } from '../../core/auth/sessao';

function token(grupo: string): string {
  const corpo = btoa(JSON.stringify({ email: 'ana@exemplo.com', groups: [grupo] })).replace(
    /=+$/,
    '',
  );
  return `cabecalho.${corpo}.assinatura`;
}

const URL_CARDAPIO = '/api/v1/restaurantes/r1/cardapio';
const RESTAURANTE = {
  codigo: 'r1',
  nome: 'Cantina do Carlos',
  cidade: 'Fortaleza',
  uf: 'CE',
  taxaEntrega: 7.9,
  aberto: true,
};
const CARDAPIO = {
  restaurante: RESTAURANTE,
  categorias: [
    {
      codigo: 'c1',
      nome: 'Massas',
      ordemExibicao: 1,
      produtos: [
        { codigo: 'p1', nome: 'Lasanha', descricao: 'Molho de carne.', preco: 42 },
        { codigo: 'p2', nome: 'Talharim', descricao: null, preco: 38.5 },
      ],
    },
    {
      codigo: 'c2',
      nome: 'Bebidas',
      ordemExibicao: 2,
      produtos: [{ codigo: 'p3', nome: 'Suco', descricao: null, preco: 9 }],
    },
  ],
};

describe('Cardápio público', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideApi(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.inject(OverlayContainer).ngOnDestroy();
    http.verify({ ignoreCancelled: true });
  });

  const url = () => TestBed.inject(Router).url;
  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const limpo = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
  const texto = () => limpo(tela());
  const titulo = () => limpo(tela().querySelector('h1')!);
  const cabecalho = () => [...tela().querySelectorAll('header a, header button')].map(limpo);
  const consulta = () => http.expectOne({ method: 'GET', url: URL_CARDAPIO });
  const lista = () => http.expectOne((r) => r.url === '/api/v1/restaurantes');
  const link = (nome: string) =>
    [...tela().querySelectorAll('a')].find((a) => limpo(a).includes(nome))!;

  async function abrir(jwt?: string, caminho = '/restaurantes/r1') {
    if (jwt) TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    await harness.navigateByUrl(caminho);
    await estabilizar();
  }

  async function responder(corpo: object = CARDAPIO) {
    consulta().flush(corpo);
    await estabilizar();
  }

  async function clicar(nome: string) {
    [...document.querySelectorAll<HTMLElement>('button, a')]
      .find((e) => limpo(e).includes(nome))!
      .click();
    await estabilizar();
  }

  it('mostra o restaurante e o cardápio ao visitante, sem token', async () => {
    await abrir();
    const pedido = consulta();
    expect(pedido.request.headers.has('Authorization')).toBe(false);
    expect(texto()).toContain('Carregando cardápio…');
    pedido.flush(CARDAPIO);
    await estabilizar();

    expect(titulo()).toBe('Cantina do Carlos');
    expect(TestBed.inject(Title).getTitle()).toBe('Cantina do Carlos');
    expect(texto()).toContain('Fortaleza/CE');
    expect(texto()).toContain('Taxa de entrega R$ 7,90');
    expect(texto()).toContain('Aberto');
    expect(texto()).not.toContain('está fechado agora');
    expect([...tela().querySelectorAll('section h2')].map(limpo)).toEqual(['Massas', 'Bebidas']);
    const produtos = [...tela().querySelectorAll('article')].map((a) =>
      [...a.querySelector('div')!.children].map(limpo),
    );
    expect(produtos[0]).toEqual(['Lasanha', 'Molho de carne.', 'R$ 42,00']);
    expect(produtos[1]).toEqual(['Talharim', 'R$ 38,50']);
    expect(tela().querySelector('header a[aria-current]')!.textContent!.trim()).toBe(
      'Restaurantes',
    );
  });

  it('dá a cada produto a imagem padrão, decorativa', async () => {
    await abrir();
    await responder();

    const imagens = [...tela().querySelectorAll('article img')];
    expect(imagens.map((i) => [i.getAttribute('src'), i.getAttribute('alt')])).toEqual(
      Array(3).fill(['restaurante-padrao.webp', '']),
    );
  });

  it('diz "Entrega grátis" quando a taxa é zero', async () => {
    await abrir();
    await responder({ ...CARDAPIO, restaurante: { ...RESTAURANTE, taxaEntrega: 0 } });

    const banner = limpo(tela().querySelector('app-banner-do-restaurante')!);
    expect(banner).toContain('Entrega grátis');
    expect(banner).not.toContain('R$');
  });

  it('destaca a primeira categoria, e depois a escolhida', async () => {
    const original = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = vi.fn();
    try {
      await abrir();
      await responder();
      const atual = () =>
        [...tela().querySelectorAll('nav[aria-label=Categorias] [aria-current]')].map(limpo);
      expect(atual()).toEqual(['Massas']);
      await clicar('Bebidas');
      expect(atual()).toEqual(['Bebidas']);
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });

  it('mostra por um instante que o produto foi adicionado', async () => {
    await abrir();
    await responder();
    const botao = tela().querySelector<HTMLButtonElement>('article button')!;
    const icone = () => botao.querySelector('path')!.getAttribute('d');
    const mais = icone();
    botao.click();
    await estabilizar();
    expect(botao.classList).toContain('adicionado');
    expect(icone()).not.toBe(mais);

    await new Promise((ok) => setTimeout(ok, 1100));
    await estabilizar();
    expect(botao.classList).not.toContain('adicionado');
    expect(icone()).toBe(mais);
  });

  it('não mostra o "✓" quando o produto já está no limite', async () => {
    await abrir();
    await responder();
    const botao = tela().querySelector<HTMLButtonElement>('article button')!;
    for (let i = 0; i < 20; i++) botao.click();
    await new Promise((ok) => setTimeout(ok, 1100));
    botao.click();
    await estabilizar();

    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.classList).not.toContain('adicionado');
  });

  it('rola até a categoria do atalho sem mudar de rota', async () => {
    const original = HTMLElement.prototype.scrollIntoView;
    const rolar = vi.fn();
    HTMLElement.prototype.scrollIntoView = rolar;
    try {
      await abrir();
      await responder();
      expect([...tela().querySelectorAll('nav[aria-label=Categorias] button')].map(limpo)).toEqual([
        'Massas',
        'Bebidas',
      ]);
      await clicar('Bebidas');

      expect(limpo((rolar.mock.contexts[0] as HTMLElement).querySelector('h2')!)).toBe('Bebidas');
      // O foco vai junto, para o teclado e o leitor de tela continuarem dali.
      expect(document.activeElement).toBe(
        [...tela().querySelectorAll('h2')].find((h) => limpo(h) === 'Bebidas'),
      );
      expect(url()).toBe('/restaurantes/r1');
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });

  it('avisa que o restaurante está fechado', async () => {
    await abrir();
    await responder({ ...CARDAPIO, restaurante: { ...RESTAURANTE, aberto: false } });

    expect(texto()).toContain('Fechado agora');
    expect(tela().querySelectorAll('article')).toHaveLength(3);
    expect(texto()).toContain(
      'O restaurante está fechado agora. Você pode ver o cardápio, mas não consegue pedir.',
    );
  });

  it('avisa quando não há produtos', async () => {
    await abrir();
    await responder({ restaurante: RESTAURANTE, categorias: [] });

    expect(texto()).toContain('Este restaurante ainda não tem produtos disponíveis.');
    expect(tela().querySelector('nav[aria-label=Categorias]')).toBeNull();
  });

  it('distingue restaurante inexistente de falha', async () => {
    await abrir();
    consulta().flush({}, { status: 404, statusText: 'x' });
    await estabilizar();

    expect(texto()).toContain('Restaurante não encontrado.');
    expect(texto()).not.toContain('Não foi possível');
    expect(link('Ver restaurantes').getAttribute('href')).toBe('/');
  });

  it('mostra a falha e tenta de novo, com o foco no título', async () => {
    await abrir();
    consulta().flush({}, { status: 500, statusText: 'x' });
    await estabilizar();
    expect(limpo(tela().querySelector('[role=alert]')!)).toBe(
      'Não foi possível carregar o cardápio.',
    );

    await clicar('Tentar novamente');
    expect(document.activeElement).toBe(tela().querySelector('h1'));
    await responder();
    expect(titulo()).toBe('Cantina do Carlos');
  });

  it('é aberto pelo cartão da lista, e o "← Restaurantes" volta à mesma busca', async () => {
    await abrir(undefined, '/?nome=cant&pagina=2');
    lista().flush({ content: [RESTAURANTE], page: 1, size: 20, totalElements: 21 });
    await estabilizar();
    await clicar('Cantina do Carlos');
    expect(url()).toBe('/restaurantes/r1');
    await responder();

    await clicar('← Restaurantes');
    expect(url()).toBe('/?nome=cant&pagina=2');
    lista().flush({ content: [RESTAURANTE], page: 1, size: 20, totalElements: 21 });
  });

  it('por link direto, o "← Restaurantes" leva à lista toda', async () => {
    await abrir();
    await responder();

    expect(link('← Restaurantes').getAttribute('href')).toBe('/');
  });

  it('mostra ao cliente o menu com o nome, e o "Sair" fica no cardápio', async () => {
    await abrir(token('CLIENTE'));
    http.expectOne('/api/v1/clientes/me').flush({ nome: 'Ana Souza' });
    await responder();
    expect(cabecalho()).toEqual(['Restaurantes', 'Meus pedidos', 'Minha conta', 'AAna Souza']);

    await clicar('AAna Souza');
    await clicar('Sair');
    expect(url()).toBe('/restaurantes/r1');
    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar', 'Criar conta']);
    expect(document.activeElement).toBe(tela().querySelector('h1'));
  });

  it('leva o visitante de "Criar conta" para o cadastro de cliente', async () => {
    await abrir();
    await responder();
    await clicar('Criar conta');

    expect(url()).toBe('/clientes/cadastro');
  });

  it('deixa o entregador ver', async () => {
    await abrir(token('ENTREGADOR'));
    await responder();

    expect(cabecalho()).toEqual(['Restaurantes', 'Sair']);
  });

  it.each([
    ['RESTAURANTE', '/meu-restaurante'],
    ['ADMIN', '/admin/restaurantes'],
  ])('leva o perfil %s para a própria área', async (grupo, area) => {
    await abrir(token(grupo));

    expect(url()).toBe(area);
    http.match(() => true);
  });

  it('não confunde o cadastro de restaurante com um cardápio', async () => {
    await abrir(undefined, '/restaurantes/cadastro');

    expect(titulo()).not.toBe('Cardápio');
    http.expectNone((r) => r.url.endsWith('/cardapio'));
  });

  describe('sacola', () => {
    const painel = () => limpo(tela().querySelector('aside')!);
    const botao = (nome: string) =>
      document.querySelector<HTMLButtonElement>(`button[aria-label="${nome}"]`)!;
    const adicionar = async (produto: string, vezes = 1) => {
      for (let i = 0; i < vezes; i++) botao(`Adicionar ${produto} à sacola`).click();
      await estabilizar();
    };
    const guardada = () => JSON.parse(localStorage.getItem('fominha.sacola')!);
    const semear = (codigo: string, nome: string, itens: object[]) =>
      localStorage.setItem(
        'fominha.sacola',
        JSON.stringify({ restaurante: { codigo, nome, taxaEntrega: 5 }, itens }),
      );
    const item = (codigo: string, nome: string, preco = 10) => ({
      codigo,
      nome,
      preco,
      quantidade: 1,
      observacao: '',
    });

    it('começa vazia, soma unidades e mostra os totais, sem pedir login', async () => {
      await abrir();
      await responder();
      expect(painel()).toContain('Sua sacola está vazia.');
      expect(painel()).not.toContain('Total');

      await adicionar('Lasanha');
      await adicionar('Suco', 2);

      expect(painel()).toContain('Itens de um restaurante por pedido.');
      expect(painel()).toContain('SucoR$ 18,00');
      expect(painel()).toContain('R$ 9,00 cada');
      expect([...tela().querySelectorAll('dd')].map(limpo)).toEqual([
        'R$ 60,00',
        'R$ 7,90',
        'R$ 67,90',
      ]);
      expect(url()).toBe('/restaurantes/r1');
    });

    it('guarda a observação', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha');
      const campo = tela().querySelector<HTMLTextAreaElement>('aside textarea')!;
      expect(campo.maxLength).toBe(200);
      campo.value = 'Sem cebola';
      campo.dispatchEvent(new Event('input'));
      await estabilizar();

      expect(guardada().itens[0].observacao).toBe('Sem cebola');
    });

    const campoDaObservacao = () => tela().querySelector<HTMLTextAreaElement>('aside textarea')!;
    const escrever = async (texto: string) => {
      campoDaObservacao().value = texto;
      campoDaObservacao().dispatchEvent(new Event('input'));
      await estabilizar();
    };
    const limpar = () =>
      [...tela().querySelectorAll<HTMLButtonElement>('aside button')].find(
        (b) => limpo(b) === 'Limpar',
      );
    const naJanela = (nome: string) =>
      [...document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')].find(
        (b) => limpo(b) === nome,
      )!;

    it('conta as unidades, no singular e no plural', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha');
      expect(painel()).toContain('1 item');
      expect(painel()).not.toContain('1 itens');

      await adicionar('Talharim');
      await adicionar('Suco', 2);
      expect(painel()).toContain('4 itens');
    });

    it('conta os caracteres da observação e descreve o campo com a contagem', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha');
      expect(painel()).toContain('0/200');
      await escrever('Sem cebola, por favor.');

      expect(painel()).toContain('22/200');
      const contador = tela().querySelector(
        '#' + campoDaObservacao().getAttribute('aria-describedby'),
      )!;
      expect(limpo(contador)).toBe('22/200');
    });

    it('não aceita quebra de linha na observação', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha');
      const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
      campoDaObservacao().dispatchEvent(enter);
      expect(enter.defaultPrevented).toBe(true);

      await escrever('Sem cebola\r\ne sem alho');
      expect(guardada().itens[0].observacao).toBe('Sem cebola e sem alho');
      expect(campoDaObservacao().value).toBe('Sem cebola e sem alho');
    });

    it('pergunta antes de limpar, com o foco em "Cancelar", e cancelar mantém a sacola', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha', 2);
      await escrever('Sem cebola');
      const antes = guardada();
      limpar()!.click();
      await estabilizar();

      const janela = limpo(document.querySelector('mat-dialog-container')!);
      expect(janela).toContain('Limpar sacola?');
      expect(janela).toContain('Todos os itens e suas observações serão removidos.');
      await vi.waitFor(() => expect(document.activeElement).toBe(naJanela('Cancelar')));

      naJanela('Cancelar').click();
      await estabilizar();
      expect(guardada()).toEqual(antes);
    });

    it('limpa a sacola e leva o foco ao título dela', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha', 2);
      limpar()!.click();
      await estabilizar();
      naJanela('Limpar sacola').click();
      await estabilizar();

      await vi.waitFor(() => expect(localStorage.getItem('fominha.sacola')).toBeNull());
      await estabilizar();
      expect(painel()).toContain('Sua sacola está vazia.');
      expect(limpar()).toBeUndefined();
      await vi.waitFor(() => expect(limpo(document.activeElement!)).toBe('Sua sacola'));
    });

    it('fecha a pergunta e leva o foco ao título se outra aba esvaziar a sacola', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha');
      limpar()!.click();
      await estabilizar();

      localStorage.removeItem('fominha.sacola');
      window.dispatchEvent(new StorageEvent('storage', { key: 'fominha.sacola' }));
      await estabilizar();

      await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
      await vi.waitFor(() => expect(limpo(document.activeElement!)).toBe('Sua sacola'));
    });

    it('cola texto com quebra de linha no meio, sem tirar o cursor do lugar', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha');
      await escrever('Sem cebola e alho');
      const campo = campoDaObservacao();
      campo.setSelectionRange(4, 4);
      const colar = new Event('paste', { cancelable: true });
      Object.assign(colar, { clipboardData: { getData: () => 'a\nb ' } });
      campo.dispatchEvent(colar);
      await estabilizar();

      expect(colar.defaultPrevented).toBe(true);
      expect(guardada().itens[0].observacao).toBe('Sem a b cebola e alho');
      expect(campo.selectionStart).toBe(8);
    });

    it('não oferece "Limpar" na sacola de outro restaurante', async () => {
      semear('r9', 'Outro', [item('x', 'Pastel')]);
      await abrir();
      await responder();
      expect(painel()).toContain('Você tem uma sacola em Outro.');
      expect(limpar()).toBeUndefined();
    });

    it('para em 20 unidades e remove o item na última', async () => {
      await abrir();
      await responder();
      await adicionar('Lasanha', 21);
      expect(guardada().itens[0].quantidade).toBe(20);
      expect(botao('Adicionar Lasanha à sacola').getAttribute('aria-disabled')).toBe('true');
      expect(botao('Aumentar quantidade de Lasanha').getAttribute('aria-disabled')).toBe('true');

      await adicionar('Suco');
      botao('Diminuir quantidade de Suco').click();
      await estabilizar();
      expect(painel()).not.toContain('Suco');
      expect(document.activeElement).toBe(tela().querySelector('aside h2'));
    });

    it('avisa do limite de 30 produtos', async () => {
      semear(
        'r1',
        'Cantina do Carlos',
        Array.from({ length: 30 }, (_, i) => item(i ? `x${i}` : 'p3', `P${i}`)),
      );
      await abrir();
      consulta().flush({
        restaurante: RESTAURANTE,
        categorias: [
          {
            ...CARDAPIO.categorias[1],
            produtos: [
              { codigo: 'p3', nome: 'Suco', descricao: null, preco: 9 },
              ...Array.from({ length: 29 }, (_, i) => ({
                codigo: `x${i + 1}`,
                nome: `P${i + 1}`,
                descricao: null,
                preco: 10,
              })),
              { codigo: 'novo', nome: 'Pudim', descricao: null, preco: 12 },
            ],
          },
        ],
      });
      await estabilizar();
      await adicionar('Pudim');

      expect(document.body.textContent).toContain('A sacola aceita até 30 produtos diferentes.');
      expect(guardada().itens).toHaveLength(30);

      // O "OK" some com o aviso: o foco volta ao botão que o abriu.
      await clicar('OK');
      expect(document.activeElement).toBe(botao('Adicionar Pudim à sacola'));
    });

    it('pergunta antes de trocar de restaurante', async () => {
      semear('r2', 'Pizza da Praça', [item('z', 'Calabresa')]);
      await abrir();
      await responder();
      expect(painel()).toContain('Você tem uma sacola em Pizza da Praça.');
      expect(painel()).not.toContain('Calabresa');
      expect(link('Ver sacola').getAttribute('href')).toBe('/restaurantes/r2');

      // Como no teclado: o diálogo devolve o foco a quem o tinha.
      botao('Adicionar Lasanha à sacola').focus();
      await adicionar('Lasanha');
      expect(document.querySelector('mat-dialog-container')!.textContent).toContain(
        'Esvaziar a sacola de Pizza da Praça e começar outra?',
      );
      await clicar('Cancelar');
      expect(guardada().restaurante.codigo).toBe('r2');
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(botao('Adicionar Lasanha à sacola')),
      );

      await adicionar('Lasanha');
      await clicar('Esvaziar');
      await vi.waitFor(() => expect(guardada().restaurante.codigo).toBe('r1'));
      await estabilizar();
      expect(painel()).toContain('Lasanha');
    });

    it('pergunta de novo se a sacola mudou em outra aba com o diálogo aberto', async () => {
      semear('r2', 'Pizza da Praça', [item('z', 'Calabresa')]);
      await abrir();
      await responder();
      await adicionar('Lasanha');

      semear('r3', 'Sushi', [item('s', 'Temaki')]);
      window.dispatchEvent(new StorageEvent('storage', { key: 'fominha.sacola' }));
      await clicar('Esvaziar');

      await vi.waitFor(() =>
        expect(document.body.textContent).toContain('Esvaziar a sacola de Sushi e começar outra?'),
      );
      expect(guardada().restaurante.codigo).toBe('r3');
    });

    it('leva ao cardápio da sacola, com o foco no título', async () => {
      semear('r2', 'Pizza da Praça', [item('z', 'Calabresa')]);
      await abrir();
      await responder();
      await clicar('Ver sacola');

      expect(url()).toBe('/restaurantes/r2');
      expect(document.activeElement).toBe(tela().querySelector('h1'));
      http.expectOne('/api/v1/restaurantes/r2/cardapio').flush({
        restaurante: { ...RESTAURANTE, codigo: 'r2', nome: 'Pizza da Praça' },
        categorias: [
          {
            ...CARDAPIO.categorias[0],
            produtos: [{ codigo: 'z', nome: 'Calabresa', descricao: null, preco: 10 }],
          },
        ],
      });
      await estabilizar();
      expect(titulo()).toBe('Pizza da Praça');
      expect(painel()).toContain('Calabresa');
    });

    it('atualiza preço e taxa e retira o que não está mais disponível', async () => {
      semear('r1', 'Cantina', [item('p1', 'Lasanha', 30), item('fora', 'Nhoque')]);
      await abrir();
      await responder();

      expect(texto()).toContain('Nhoque não está mais disponível e saiu da sacola.');
      expect(painel()).not.toContain('NhoqueR$');
      expect([...tela().querySelectorAll('dd')].map(limpo)).toEqual([
        'R$ 42,00',
        'R$ 7,90',
        'R$ 49,90',
      ]);
    });

    it('não mexe na sacola quando a consulta falha', async () => {
      semear('r1', 'Cantina', [item('p1', 'Lasanha')]);
      await abrir();
      consulta().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(guardada().itens).toHaveLength(1);
    });

    it('descarta a sacola do restaurante que deixou de existir', async () => {
      semear('r1', 'Cantina', [item('p1', 'Lasanha')]);
      await abrir();
      consulta().flush({}, { status: 404, statusText: 'x' });
      await estabilizar();

      expect(texto()).toContain('A sacola que era deste restaurante foi descartada.');
      expect(localStorage.getItem('fominha.sacola')).toBeNull();
    });

    it('fechado, não deixa somar, mas deixa diminuir', async () => {
      semear('r1', 'Cantina', [item('p1', 'Lasanha')]);
      await abrir();
      await responder({ ...CARDAPIO, restaurante: { ...RESTAURANTE, aberto: false } });

      expect(botao('Adicionar Lasanha à sacola').disabled).toBe(true);
      expect(botao('Aumentar quantidade de Lasanha').disabled).toBe(true);
      expect(botao('Diminuir quantidade de Lasanha').disabled).toBe(false);
    });

    it('é apagada pelo "Sair"', async () => {
      semear('r1', 'Cantina', [item('p1', 'Lasanha')]);
      await abrir(token('ENTREGADOR'));
      await responder();
      await clicar('Sair');

      expect(painel()).toContain('Sua sacola está vazia.');
      expect(localStorage.getItem('fominha.sacola')).toBeNull();
    });

    const falado = () =>
      vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce').mockResolvedValue(undefined);
    const frases = (espiao: ReturnType<typeof falado>) =>
      espiao.mock.calls.map(([texto]) => String(texto).replace(/\s/g, ' ')).filter(Boolean);

    it('anuncia o carregamento, e cada ação da sacola numa frase só, com o total', async () => {
      const espiao = falado();
      await abrir();
      expect(frases(espiao)).toEqual(['Carregando cardápio…']);
      await responder();
      espiao.mockClear();

      await adicionar('Lasanha', 2);
      botao('Diminuir quantidade de Lasanha').click();
      await estabilizar();
      botao('Diminuir quantidade de Lasanha').click();
      await estabilizar();

      expect(frases(espiao)).toEqual([
        'Lasanha: 1 na sacola. Total R$ 49,90.',
        'Lasanha: 2 na sacola. Total R$ 91,90.',
        'Lasanha: 1 na sacola. Total R$ 49,90.',
        'Lasanha saiu da sacola. A sacola está vazia.',
      ]);
    });

    it('anuncia o limite e os produtos retirados', async () => {
      const espiao = falado();
      semear('r1', 'Cantina', [
        { ...item('p1', 'Lasanha'), quantidade: 20 },
        item('a', 'Nhoque'),
        item('b', 'Pudim'),
      ]);
      await abrir();
      await responder();
      expect(frases(espiao)).toContain(
        'Nhoque e Pudim não estão mais disponíveis e saíram da sacola.',
      );
      espiao.mockClear();

      await adicionar('Lasanha');
      expect(frases(espiao)).toEqual(['Lasanha: a sacola já tem o máximo de 20.']);
    });

    it('anuncia o restaurante que não existe', async () => {
      const espiao = falado();
      await abrir();
      consulta().flush({}, { status: 404, statusText: 'x' });
      await estabilizar();

      expect(frases(espiao).at(-1)).toBe('Restaurante não encontrado.');
    });

    it('ao remover um item, leva o foco ao seguinte, ou ao título no último', async () => {
      semear('r1', 'Cantina', [item('p1', 'Lasanha'), item('p3', 'Suco')]);
      await abrir();
      await responder();

      botao('Diminuir quantidade de Lasanha').focus();
      botao('Diminuir quantidade de Lasanha').click();
      await estabilizar();
      expect(document.activeElement).toBe(botao('Diminuir quantidade de Suco'));

      botao('Diminuir quantidade de Suco').click();
      await estabilizar();
      expect(document.activeElement).toBe(tela().querySelector('aside h2'));
    });

    it('o que se diz por último não é apagado por um anúncio vazio', async () => {
      const espiao = falado();
      await abrir();
      consulta().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      // A falha é um alerta na tela: o "Carregando" pendente é só cancelado.
      expect(espiao.mock.calls.map(([t]) => t)).toEqual(['Carregando cardápio…', '']);
    });

    it('anuncia o "+" da sacola e a troca confirmada', async () => {
      semear('r2', 'Pizza da Praça', [item('z', 'Calabresa')]);
      const espiao = falado();
      await abrir();
      await responder();
      await adicionar('Lasanha');
      espiao.mockClear();
      await clicar('Esvaziar');
      await vi.waitFor(() => expect(guardada().restaurante.codigo).toBe('r1'));
      await estabilizar();
      botao('Aumentar quantidade de Lasanha').click();
      await estabilizar();

      expect(frases(espiao)).toEqual([
        'Lasanha: 1 na sacola. Total R$ 49,90.',
        'Lasanha: 2 na sacola. Total R$ 91,90.',
      ]);
    });

    it('anuncia que o restaurante está fechado, e a sacola descartada no 404', async () => {
      const espiao = falado();
      await abrir();
      await responder({ ...CARDAPIO, restaurante: { ...RESTAURANTE, aberto: false } });
      expect(frases(espiao).at(-1)).toBe('O restaurante está fechado agora.');

      semear('r2', 'Sumido', [item('z', 'Calabresa')]);
      window.dispatchEvent(new StorageEvent('storage', { key: 'fominha.sacola' }));
      await estabilizar();
      await clicar('Ver sacola');
      http
        .expectOne('/api/v1/restaurantes/r2/cardapio')
        .flush({}, { status: 404, statusText: 'x' });
      await estabilizar();
      expect(frases(espiao).at(-1)).toBe(
        'Restaurante não encontrado. A sacola que era deste restaurante foi descartada.',
      );
    });

    it('segurar Enter no "−" não remove um item atrás do outro', async () => {
      semear('r1', 'Cantina', [item('p1', 'Lasanha'), item('p3', 'Suco')]);
      await abrir();
      await responder();

      const tecla = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, cancelable: true });
      botao('Diminuir quantidade de Lasanha').dispatchEvent(tecla);
      expect(tecla.defaultPrevented).toBe(true);
    });
  });

  describe('busca no cardápio', () => {
    const BEBIDAS = {
      ...CARDAPIO,
      categorias: [
        CARDAPIO.categorias[0],
        {
          codigo: 'c2',
          nome: 'Bebidas',
          ordemExibicao: 2,
          produtos: [
            { codigo: 'p3', nome: 'Água Mineral', descricao: null, preco: 3 },
            { codigo: 'p4', nome: 'Coca-Cola', descricao: null, preco: 10 },
          ],
        },
      ],
    };
    const campo = () => tela().querySelector<HTMLInputElement>('input[type=search]')!;
    const produtos = () => [...tela().querySelectorAll('article h3')].map(limpo);
    const categorias = () => [...tela().querySelectorAll('section h2')].map(limpo);
    const TODOS = ['Lasanha', 'Talharim', 'Água Mineral', 'Coca-Cola'];
    let anunciar: ReturnType<typeof vi.spyOn>;

    beforeEach(async () => {
      anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce').mockResolvedValue(undefined);
      await abrir();
      await responder(BEBIDAS);
    });

    async function buscar(termo: string) {
      campo().value = termo;
      campo().dispatchEvent(new Event('input'));
      await estabilizar();
    }

    it('filtra por nome, sem acentos nem maiúsculas, sem chamar a API', async () => {
      await buscar('AGUA');
      expect(produtos()).toEqual(['Água Mineral']);
      expect(categorias()).toEqual(['Bebidas']);
      expect(anunciar).toHaveBeenLastCalledWith('1 item encontrado.');
      expect(url()).toBe('/restaurantes/r1');
      expect(localStorage.getItem('fominha.sacola')).toBeNull();
      http.expectNone(URL_CARDAPIO);
    });

    it('mostra a categoria inteira quando o termo é o nome dela', async () => {
      await buscar('bebidas');
      expect(produtos()).toEqual(['Água Mineral', 'Coca-Cola']);
      expect(anunciar).toHaveBeenLastCalledWith('2 itens encontrados.');
    });

    it('exige todas as palavras, no produto ou na categoria', async () => {
      await buscar('bebidas coca cola');
      expect(produtos()).toEqual(['Coca-Cola']);
      await buscar('massas agua');
      expect(produtos()).toEqual([]);
    });

    it('sem resultado, avisa e volta ao cardápio completo com o foco no campo', async () => {
      await buscar('xyz');
      expect(texto()).toContain('Nenhum item encontrado');
      expect(texto()).toContain('Tente outro nome ou veja o cardápio completo.');
      expect(anunciar).toHaveBeenLastCalledWith('0 itens encontrados.');

      await clicar('Ver cardápio completo');
      expect(produtos()).toEqual(TODOS);
      expect(campo().value).toBe('');
      expect(document.activeElement).toBe(campo());
      expect(anunciar).toHaveBeenLastCalledWith('4 itens encontrados.');
    });

    it('só oferece "Limpar busca" com texto, e limpar devolve o foco ao campo', async () => {
      const limpar = () => tela().querySelector<HTMLButtonElement>('[aria-label="Limpar busca"]');
      expect(limpar()).toBeNull();
      await buscar('agua');
      limpar()!.click();
      await estabilizar();
      expect(produtos()).toEqual(TODOS);
      expect(campo().value).toBe('');
      expect(document.activeElement).toBe(campo());
      expect(limpar()).toBeNull();
    });

    it('escolher uma categoria limpa a busca e leva à seção', async () => {
      const original = HTMLElement.prototype.scrollIntoView;
      HTMLElement.prototype.scrollIntoView = vi.fn();
      try {
        await buscar('lasanha');
        await clicar('Bebidas');
        expect(campo().value).toBe('');
        expect(produtos()).toEqual(TODOS);
        expect(limpo(document.activeElement!)).toBe('Bebidas');
        expect(anunciar).toHaveBeenLastCalledWith('4 itens encontrados.');
        expect(limpo(tela().querySelector('nav[aria-label=Categorias] [aria-current]')!)).toBe(
          'Bebidas',
        );
      } finally {
        HTMLElement.prototype.scrollIntoView = original;
      }
    });

    it('começa sem busca no cardápio de outro restaurante', async () => {
      await buscar('agua');
      await harness.navigateByUrl('/restaurantes/r2');
      await estabilizar();
      http.expectOne('/api/v1/restaurantes/r2/cardapio').flush({
        ...BEBIDAS,
        restaurante: { ...RESTAURANTE, codigo: 'r2' },
      });
      await estabilizar();

      expect(campo().value).toBe('');
      expect(produtos()).toEqual(TODOS);
    });

    it('destaca, durante a busca, a primeira categoria com resultado', async () => {
      await buscar('agua');
      expect(limpo(tela().querySelector('nav[aria-label=Categorias] [aria-current]')!)).toBe(
        'Bebidas',
      );
      await buscar('');
      expect(limpo(tela().querySelector('nav[aria-label=Categorias] [aria-current]')!)).toBe(
        'Massas',
      );
    });
  });

  describe('sacola no celular', () => {
    let largura: BehaviorSubject<BreakpointState>;
    const estreitar = (estreita: boolean) => largura.next({ matches: estreita, breakpoints: {} });
    const barra = () => tela().querySelector<HTMLButtonElement>('app-barra-da-sacola button');
    const janela = () => document.querySelector('mat-dialog-container');
    const naJanela = (nome: string) =>
      janela()!.querySelector<HTMLButtonElement>(`button[aria-label="${nome}"]`)!;
    const semear = (codigo: string, quantidade: number) =>
      localStorage.setItem(
        'fominha.sacola',
        JSON.stringify({
          restaurante: { codigo, nome: 'Cantina', taxaEntrega: 7.9 },
          itens: [{ codigo: 'p1', nome: 'Lasanha', preco: 42, quantidade, observacao: '' }],
        }),
      );

    async function abrirEstreita() {
      largura = new BehaviorSubject<BreakpointState>({ matches: true, breakpoints: {} });
      vi.spyOn(TestBed.inject(BreakpointObserver), 'observe').mockReturnValue(largura);
      await abrir();
      await responder();
    }

    async function verSacola() {
      barra()!.focus();
      barra()!.click();
      await estabilizar();
    }

    const fechou = () => vi.waitFor(() => expect(janela()).toBeNull());

    it('troca o painel por uma barra com a quantidade e o total', async () => {
      semear('r1', 2);
      await abrirEstreita();

      expect(limpo(barra()!)).toContain('Ver sacola');
      expect(barra()!.getAttribute('aria-label')!.replace(/\s/g, ' ')).toBe(
        'Ver sacola com 2 itens, total de R$ 91,90',
      );
      expect(tela().querySelector('aside')).toBeNull();
    });

    it('não tem barra com a sacola vazia, e ela aparece no primeiro item', async () => {
      await abrirEstreita();
      expect(barra()).toBeNull();

      tela().querySelector<HTMLButtonElement>('article button')!.click();
      await estabilizar();
      expect(barra()!.getAttribute('aria-label')).toContain('1 item,');
    });

    it('não tem barra para a sacola de outro restaurante, que segue avisada na página', async () => {
      semear('r9', 1);
      await abrirEstreita();

      expect(barra()).toBeNull();
      expect(texto()).toContain('Você tem uma sacola em Cantina.');
    });

    it('não tem barra em tela larga', async () => {
      semear('r1', 1);
      await abrirEstreita();
      estreitar(false);
      await estabilizar();

      expect(barra()).toBeNull();
      expect(tela().querySelector('aside')).not.toBeNull();
    });

    it.each([
      ['o X', () => naJanela('Fechar sacola').click()],
      [
        'Esc',
        () =>
          document.body.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
          ),
      ],
      [
        'um toque fora',
        () => document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click(),
      ],
    ])('abre a sacola por cima e fecha com %s, devolvendo o foco', async (_, fechar) => {
      semear('r1', 2);
      await abrirEstreita();
      await verSacola();
      expect(limpo(janela()!)).toContain('Lasanha');

      fechar();
      await fechou();
      await vi.waitFor(() => expect(document.activeElement).toBe(barra()));
    });

    it('some com a janela e a barra quando a sacola esvazia lá dentro', async () => {
      semear('r1', 1);
      await abrirEstreita();
      await verSacola();

      naJanela('Diminuir quantidade de Lasanha').click();
      await estabilizar();
      await fechou();
      expect(barra()).toBeNull();
      await vi.waitFor(() => expect(document.activeElement).toBe(tela().querySelector('h1')));
    });

    const focado = () =>
      document.activeElement!.getAttribute('aria-label') ?? limpo(document.activeElement!);

    it('com o foco na barra, alargar a tela leva o foco à sacola ao lado', async () => {
      semear('r1', 1);
      await abrirEstreita();
      barra()!.focus();

      estreitar(false);
      await estabilizar();
      await vi.waitFor(() => expect(focado()).toBe('Sua sacola'));
    });

    it('com o foco na sacola ao lado, estreitar a tela leva o foco à barra', async () => {
      semear('r1', 1);
      await abrirEstreita();
      estreitar(false);
      await estabilizar();
      tela().querySelector<HTMLElement>('aside textarea')!.focus();

      estreitar(true);
      await estabilizar();
      await vi.waitFor(() => expect(focado()).toContain('Ver sacola'));
    });

    it('estreitar com a pergunta de "Limpar" aberta a fecha e leva o foco à barra', async () => {
      semear('r1', 1);
      await abrirEstreita();
      estreitar(false);
      await estabilizar();
      tela().querySelector<HTMLButtonElement>('aside .limpar')!.click();
      await estabilizar();

      estreitar(true);
      await estabilizar();
      await fechou();
      await vi.waitFor(() => expect(focado()).toContain('Ver sacola'));
    });

    it('fecha a janela quando a tela alarga, e o foco vai para a sacola ao lado', async () => {
      semear('r1', 1);
      await abrirEstreita();
      await verSacola();

      estreitar(false);
      await estabilizar();
      await fechou();
      await vi.waitFor(() => expect(limpo(document.activeElement!)).toBe('Sua sacola'));
    });
  });
});
