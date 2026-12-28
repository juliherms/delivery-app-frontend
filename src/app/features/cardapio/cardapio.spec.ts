import { LiveAnnouncer } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSelectHarness } from '@angular/material/select/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { provideApi } from '../../core/api/provide-api';
import { Sessao } from '../../core/auth/sessao';

function token(grupo: string): string {
  const corpo = btoa(JSON.stringify({ email: 'carlos@exemplo.com', groups: [grupo] })).replace(
    /=+$/,
    '',
  );
  return `cabecalho.${corpo}.assinatura`;
}

const DONO = token('RESTAURANTE');
const CATEGORIAS_URL = '/api/v1/restaurantes/me/categorias';
const PRODUTOS_URL = '/api/v1/restaurantes/me/produtos';

const CATEGORIAS = [
  { codigo: 'c1', nome: 'Massas', ordemExibicao: 0 },
  { codigo: 'c2', nome: 'Bebidas', ordemExibicao: 1 },
  { codigo: 'c3', nome: 'Sobremesas', ordemExibicao: null },
];

function produto(codigo: string, categoriaCodigo: string, nome: string, disponivel = true) {
  return { codigo, categoriaCodigo, nome, descricao: null, preco: 42, disponivel };
}

const PRODUTOS = [
  produto('p1', 'c1', 'Lasanha'),
  produto('p2', 'c1', 'Nhoque', false),
  produto('p3', 'c1', 'Talharim'),
  produto('p4', 'c2', 'Suco'),
];

describe('Cardápio', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideApi(),
        provideHttpClientTesting(),
        // Sem animação, o diálogo termina de fechar sem esperar o navegador.
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    http.verify({ ignoreCancelled: true });
    vi.useRealTimers();
  });

  const url = () => TestBed.inject(Router).url;
  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const limpo = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
  const categorias = () => [...tela().querySelectorAll<HTMLButtonElement>('button.escolher')];
  const linhas = () =>
    [...tela().querySelectorAll('tbody tr')].map((tr) => [...tr.children].map(limpo));
  const botao = (nome: string) =>
    [...tela().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(nome),
    )!;

  async function abrir(jwt = DONO) {
    TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    await harness.navigateByUrl('/meu-restaurante/cardapio');
    await estabilizar();
  }

  const pedidoDeCategorias = () => http.expectOne({ method: 'GET', url: CATEGORIAS_URL });
  const pedidoDeProdutos = (pagina = 0) =>
    http.expectOne((r) => r.url === PRODUTOS_URL && r.params.get('page') === `${pagina}`);

  const pagina = (content: object[], page = 0, total = content.length) => ({
    content,
    page,
    size: 100,
    totalElements: total,
  });

  async function carregar(cats: object[] = CATEGORIAS, produtos: object[] = PRODUTOS) {
    pedidoDeCategorias().flush(cats);
    pedidoDeProdutos().flush(pagina(produtos));
    await estabilizar();
  }

  it('busca categorias e produtos com o token e anuncia o carregamento', async () => {
    const anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    await abrir();

    const cats = pedidoDeCategorias();
    const prods = pedidoDeProdutos();
    expect(cats.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
    expect(prods.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
    expect(prods.request.params.get('size')).toBe('100');
    expect(texto()).toContain('Carregando seu cardápio…');
    expect(anunciar).toHaveBeenCalledWith('Carregando seu cardápio…', 1000);
    cats.flush([]);
    prods.flush(pagina([]));
  });

  it('lista as categorias na ordem recebida, com "—" sem ordem e a contagem', async () => {
    await abrir();
    await carregar();

    expect(categorias().map(limpo)).toEqual(['0 Massas (3)', '1 Bebidas (1)', '— Sobremesas (0)']);
  });

  it('seleciona a primeira categoria e lista seus produtos', async () => {
    await abrir();
    await carregar();

    expect(categorias()[0].getAttribute('aria-current')).toBe('true');
    expect(categorias()[1].getAttribute('aria-current')).toBeNull();
    expect(tela().querySelector('.produtos h2')!.textContent!.trim()).toBe('Massas');
    expect(linhas().map((l) => l.slice(0, 3))).toEqual([
      ['Lasanha', 'R$ 42,00', 'Sim'],
      ['Nhoque', 'R$ 42,00', 'Não · oculto'],
      ['Talharim', 'R$ 42,00', 'Sim'],
    ]);
  });

  it('troca de categoria sem buscar de novo', async () => {
    await abrir();
    await carregar();

    categorias()[1].click();
    await estabilizar();

    expect(categorias()[1].getAttribute('aria-current')).toBe('true');
    expect(tela().querySelector('.produtos h2')!.textContent!.trim()).toBe('Bebidas');
    expect(linhas().map((l) => l.slice(0, 3))).toEqual([['Suco', 'R$ 42,00', 'Sim']]);
  });

  it('avisa quando a categoria não tem produtos', async () => {
    await abrir();
    await carregar();

    categorias()[2].click();
    await estabilizar();

    expect(texto()).toContain('Nenhum produto nesta categoria.');
    expect(tela().querySelector('table')).toBeNull();
  });

  it('avisa quando não há categorias', async () => {
    await abrir();
    await carregar([], []);

    expect(texto()).toContain('Nenhuma categoria ainda.');
    expect(tela().querySelector('.produtos')).toBeNull();
  });

  it('busca todas as páginas de produtos', async () => {
    const cem = Array.from({ length: 100 }, (_, i) => produto(`p${i}`, 'c1', `Prato ${i}`));
    await abrir();
    pedidoDeCategorias().flush(CATEGORIAS);
    pedidoDeProdutos(0).flush(pagina(cem, 0, 101));
    pedidoDeProdutos(1).flush(pagina([produto('u', 'c2', 'Suco')], 1, 101));
    await estabilizar();

    expect(categorias().map(limpo)).toEqual([
      '0 Massas (100)',
      '1 Bebidas (1)',
      '— Sobremesas (0)',
    ]);
  });

  it('não mostra contagens incompletas se uma página falhar, e deixa tentar de novo', async () => {
    await abrir();
    pedidoDeCategorias().flush(CATEGORIAS);
    pedidoDeProdutos(0).flush(pagina([produto('p1', 'c1', 'Lasanha')], 0, 101));
    pedidoDeProdutos(1).flush({}, { status: 500, statusText: 'x' });
    await estabilizar();

    expect(tela().querySelector('[role=alert]')!.textContent).toContain(
      'Não foi possível carregar seu cardápio.',
    );
    expect(categorias()).toEqual([]);

    const titulo = tela().querySelector('h1')!;
    botao('Tentar novamente').click();
    await estabilizar();
    expect(document.activeElement).toBe(titulo);

    await carregar();
    expect(tela().querySelector('h1')).toBe(titulo);
    expect(categorias().length).toBe(3);
  });

  it('com 401 encerra a sessão sem mostrar falha de carregamento', async () => {
    await abrir();
    const prods = pedidoDeProdutos();
    pedidoDeCategorias().flush({}, { status: 401, statusText: 'x' });
    await estabilizar();

    expect(prods.cancelled).toBe(true);
    expect(url()).toBe('/entrar');
    expect(TestBed.inject(Sessao).atual()).toBeNull();
  });

  it('marca "Cardápio" no menu e leva a "Meu restaurante"', async () => {
    await abrir();
    await carregar();

    const links = [...tela().querySelectorAll<HTMLAnchorElement>('nav a')];
    expect(links.map(limpo)).toEqual(['Meu restaurante', 'Cardápio']);
    expect(links.map((a) => a.getAttribute('aria-current'))).toEqual([null, 'page']);
    expect(links[0].getAttribute('href')).toBe('/meu-restaurante');
  });

  it('sai pelo menu', async () => {
    await abrir();
    await carregar();

    botao('Sair').click();
    await estabilizar();

    expect(url()).toBe('/entrar');
    expect(TestBed.inject(Sessao).atual()).toBeNull();
  });

  it('quando a sessão vence com a tela aberta, volta ao login', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await abrir();
    await carregar();
    await vi.advanceTimersByTimeAsync(3_601_000);
    await estabilizar();

    expect(url()).toBe('/entrar');
    expect(texto()).toContain('Sua sessão expirou.');
  });

  it('manda o visitante para o login', async () => {
    await harness.navigateByUrl('/meu-restaurante/cardapio');
    await estabilizar();

    expect(url()).toBe('/entrar');
  });

  it('manda o cliente para a área dele', async () => {
    await abrir(token('CLIENTE'));

    expect(url()).toBe('/minha-conta');
    http.expectNone(CATEGORIAS_URL);
    http.expectNone((r) => r.url === PRODUTOS_URL);
    // Os pedidos da tela do cliente não interessam aqui.
    http.match(() => true);
  });

  async function abrirCarregado() {
    await abrir();
    await carregar();
  }
  // O diálogo e o aviso nascem fora da tela.
  const noDocumento = () => document.body.textContent!.replace(/\s+/g, ' ');
  const dialogo = () => document.querySelector<HTMLElement>('mat-dialog-container');
  const doDialogo = (nome: string) =>
    [...dialogo()!.querySelectorAll('button')].find((b) => limpo(b) === nome)!;
  const icone = (rotulo: string) =>
    tela().querySelector<HTMLButtonElement>(`button[aria-label="${rotulo}"]`)!;
  const formulario = () => tela().querySelector<HTMLFormElement>('form')!;
  const formularios = () => tela().querySelectorAll('form').length;
  const campo = (nome: string) =>
    formulario().querySelector<HTMLInputElement>(`[formcontrolname=${nome}]`)!;
  const errosDoFormulario = () => [...formulario().querySelectorAll('mat-error')].map(limpo);

  async function clicar(elemento: HTMLElement) {
    elemento.click();
    await estabilizar();
  }
  async function digitar(nome: string, valor: string) {
    campo(nome).value = valor;
    campo(nome).dispatchEvent(new Event('input'));
    await estabilizar();
  }
  const salvar = () => clicar(botao('Salvar categoria'));

  afterEach(() => TestBed.inject(OverlayContainer).ngOnDestroy());

  describe('categorias', () => {
    const CONFLITO = 'Já existe uma categoria com esse nome.';

    it('"Nova categoria" abre o formulário com o foco no nome', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));

      expect(formulario().querySelector('h2')!.textContent!.trim()).toBe('Nova categoria');
      expect(campo('nome').value).toBe('');
      expect(campo('ordem').value).toBe('');
      expect(document.activeElement).toBe(campo('nome'));
    });

    it('cria sem ordem, busca de novo e seleciona a categoria criada', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));
      await digitar('nome', '  Vinhos ');
      await salvar();

      const envio = http.expectOne({ method: 'POST', url: CATEGORIAS_URL });
      expect(envio.request.body).toEqual({ nome: 'Vinhos' });
      expect(envio.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
      const nova = { codigo: 'c4', nome: 'Vinhos', ordemExibicao: null };
      envio.flush(nova, { status: 201, statusText: 'Created' });
      await estabilizar();
      expect(formularios()).toBe(0);
      await carregar([...CATEGORIAS, nova]);

      expect(categorias()[3].getAttribute('aria-current')).toBe('true');
      expect(tela().querySelector('.produtos h2')!.textContent!.trim()).toBe('Vinhos');
    });

    it('edita com os dados atuais, e ordem apagada não é enviada', async () => {
      await abrirCarregado();
      await clicar(icone('Editar categoria Bebidas'));

      expect(formulario().querySelector('h2')!.textContent!.trim()).toBe('Editar categoria');
      expect(campo('nome').value).toBe('Bebidas');
      expect(campo('ordem').value).toBe('1');

      await digitar('ordem', '');
      await salvar();

      const envio = http.expectOne({ method: 'PUT', url: `${CATEGORIAS_URL}/c2` });
      expect(envio.request.body).toEqual({ nome: 'Bebidas' });
      envio.flush({ codigo: 'c2', nome: 'Bebidas', ordemExibicao: null });
      await estabilizar();
      await carregar();
    });

    it('envia a ordem como número, inclusive zero', async () => {
      await abrirCarregado();
      await clicar(icone('Editar categoria Massas'));
      await salvar();

      const envio = http.expectOne({ method: 'PUT', url: `${CATEGORIAS_URL}/c1` });
      expect(envio.request.body).toEqual({ nome: 'Massas', ordemExibicao: 0 });
      envio.flush(CATEGORIAS[0]);
      await estabilizar();
      await carregar();
    });

    it('não envia sem nome ou com ordem que não é inteiro a partir de 0', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));

      await digitar('nome', '   ');
      await digitar('ordem', '-1');
      await salvar();
      expect(errosDoFormulario()).toEqual([
        'Campo obrigatório.',
        'Informe um número inteiro a partir de 0.',
      ]);
      expect(document.activeElement).toBe(campo('nome'));

      for (const invalida of ['1,5', 'abc', '2147483648']) {
        await digitar('ordem', invalida);
        expect(errosDoFormulario()).toContain('Informe um número inteiro a partir de 0.');
      }
      expect(campo('nome').maxLength).toBe(100);
    });

    it('não envia duas vezes, e não troca de formulário durante o envio', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));
      await digitar('nome', 'Vinhos');
      await salvar();
      await salvar();
      await clicar(icone('Editar categoria Massas'));
      await clicar(botao('Cancelar'));

      expect(campo('nome').value).toBe('Vinhos');
      const envio = http.expectOne({ method: 'POST', url: CATEGORIAS_URL });
      envio.flush({ codigo: 'c4', nome: 'Vinhos', ordemExibicao: null });
      await estabilizar();
      await carregar();
    });

    it('mostra o 409 no nome e mantém o formulário', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));
      await digitar('nome', 'bebidas');
      await salvar();
      http
        .expectOne({ method: 'POST', url: CATEGORIAS_URL })
        .flush({ detail: CONFLITO }, { status: 409, statusText: 'x' });
      await estabilizar();

      expect(errosDoFormulario()).toEqual([CONFLITO]);
      expect(campo('nome').value).toBe('bebidas');
      expect(document.activeElement).toBe(campo('nome'));
    });

    it('põe os erros do 400 nos campos', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));
      await digitar('nome', 'Vinhos');
      await salvar();
      http
        .expectOne({ method: 'POST', url: CATEGORIAS_URL })
        .flush(
          { errors: [{ campo: 'ordemExibicao', mensagem: 'deve ser positivo' }] },
          { status: 400, statusText: 'x' },
        );
      await estabilizar();

      expect(errosDoFormulario()).toEqual(['deve ser positivo']);
    });

    it('em outra falha avisa e preserva o que foi digitado', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));
      await digitar('nome', 'Vinhos');
      await salvar();
      http
        .expectOne({ method: 'POST', url: CATEGORIAS_URL })
        .flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(formulario().querySelector('[role=alert]')!.textContent).toContain(
        'Não foi possível salvar. Tente novamente.',
      );
      expect(campo('nome').value).toBe('Vinhos');
    });

    it('com 404 ao salvar avisa, fecha o formulário e busca de novo', async () => {
      await abrirCarregado();
      await clicar(icone('Editar categoria Bebidas'));
      await salvar();
      http
        .expectOne({ method: 'PUT', url: `${CATEGORIAS_URL}/c2` })
        .flush({}, { status: 404, statusText: 'x' });
      await estabilizar();
      await carregar([CATEGORIAS[0]]);

      expect(noDocumento()).toContain('Esse item não existe mais.');
      expect(formularios()).toBe(0);
      expect(categorias().length).toBe(1);
    });

    it('com 404 ao criar trata como outra falha', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));
      await digitar('nome', 'Vinhos');
      await salvar();
      http
        .expectOne({ method: 'POST', url: CATEGORIAS_URL })
        .flush({}, { status: 404, statusText: 'x' });
      await estabilizar();

      expect(formulario().querySelector('[role=alert]')!.textContent).toContain(
        'Não foi possível salvar. Tente novamente.',
      );
      expect(campo('nome').value).toBe('Vinhos');
    });

    it('cancelar e fechar descartam o formulário e devolvem o foco a quem abriu', async () => {
      await abrirCarregado();
      for (const fechar of [() => botao('Cancelar'), () => icone('Fechar')]) {
        await clicar(icone('Editar categoria Bebidas'));
        await clicar(fechar());

        expect(formularios()).toBe(0);
        expect(document.activeElement).toBe(icone('Editar categoria Bebidas'));
      }
    });

    it('abrir um formulário com outro aberto deixa só o novo', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));
      await digitar('nome', 'Rascunho');
      await clicar(icone('Editar categoria Massas'));

      expect(formularios()).toBe(1);
      expect(campo('nome').value).toBe('Massas');
      expect(document.activeElement).toBe(campo('nome'));
    });

    it('reabrir o mesmo formulário preserva o que foi digitado', async () => {
      await abrirCarregado();
      await clicar(icone('Editar categoria Massas'));
      await digitar('nome', 'Massas frescas');
      await clicar(icone('Editar categoria Massas'));

      expect(campo('nome').value).toBe('Massas frescas');
      expect(document.activeElement).toBe(campo('nome'));
    });

    it('pede confirmação antes de apagar, e cancelar não envia nada', async () => {
      await abrirCarregado();
      await clicar(icone('Apagar categoria Sobremesas'));

      expect(limpo(dialogo()!.querySelector('h2')!)).toBe('Apagar “Sobremesas”?');
      expect(dialogo()!.textContent).toContain('Essa ação não pode ser desfeita.');

      await clicar(doDialogo('Cancelar'));
      http.expectNone({ method: 'DELETE' });
    });

    it('apaga a categoria selecionada e seleciona a primeira', async () => {
      await abrirCarregado();
      await clicar(categorias()[2]);
      await clicar(icone('Apagar categoria Sobremesas'));
      await clicar(doDialogo('Apagar'));

      http.expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c3` }).flush(null);
      await estabilizar();
      await carregar(CATEGORIAS.slice(0, 2));

      expect(categorias().length).toBe(2);
      expect(categorias()[0].getAttribute('aria-current')).toBe('true');
    });

    it('apagar a categoria em edição fecha o formulário', async () => {
      await abrirCarregado();
      await clicar(icone('Editar categoria Sobremesas'));
      await clicar(icone('Apagar categoria Sobremesas'));
      await clicar(doDialogo('Apagar'));
      http.expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c3` }).flush(null);
      await estabilizar();
      await carregar(CATEGORIAS.slice(0, 2));

      expect(formularios()).toBe(0);
    });

    for (const [status, mensagem] of [
      [422, 'Não dá para apagar “Massas”: a categoria ainda tem produtos.'],
      [404, 'Esse item não existe mais.'],
    ] as const) {
      it(`com ${status} ao apagar avisa e busca de novo`, async () => {
        await abrirCarregado();
        await clicar(icone('Apagar categoria Massas'));
        await clicar(doDialogo('Apagar'));
        http
          .expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c1` })
          .flush({}, { status, statusText: 'x' });
        await estabilizar();
        await carregar();

        expect(noDocumento()).toContain(mensagem);
        expect(categorias().length).toBe(3);
      });
    }

    it('em outra falha ao apagar avisa sem buscar de novo', async () => {
      await abrirCarregado();
      await clicar(icone('Apagar categoria Massas'));
      await clicar(doDialogo('Apagar'));
      http
        .expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c1` })
        .flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(noDocumento()).toContain('Não foi possível apagar. Tente novamente.');
    });

    it('se a nova busca falhar, não deixa a tela desatualizada', async () => {
      await abrirCarregado();
      await clicar(botao('Nova categoria'));
      await digitar('nome', 'Vinhos');
      await salvar();
      http
        .expectOne({ method: 'POST', url: CATEGORIAS_URL })
        .flush({ codigo: 'c4', nome: 'Vinhos', ordemExibicao: null });
      await estabilizar();
      const produtos = pedidoDeProdutos();
      pedidoDeCategorias().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(produtos.cancelled).toBe(true);
      expect(texto()).toContain('Não foi possível carregar seu cardápio.');
      expect(categorias()).toEqual([]);
      expect(document.activeElement).toBe(tela().querySelector('h1'));
    });

    async function salvarEdicao(codigo: string, resposta: object) {
      await salvar();
      http.expectOne({ method: 'PUT', url: `${CATEGORIAS_URL}/${codigo}` }).flush(resposta);
      await estabilizar();
    }

    it('reabrir antes da nova busca já traz o que foi salvo', async () => {
      await abrirCarregado();
      await clicar(icone('Editar categoria Bebidas'));
      await digitar('ordem', '7');
      await salvarEdicao('c2', { codigo: 'c2', nome: 'Bebidas', ordemExibicao: 7 });
      await clicar(icone('Editar categoria Bebidas'));

      expect(campo('ordem').value).toBe('7');
      await carregar();
    });

    it('mantém o foco no lápis quando a nova busca reordena a lista', async () => {
      await abrirCarregado();
      await clicar(icone('Editar categoria Bebidas'));
      await digitar('ordem', '0');
      const bebidas = { codigo: 'c2', nome: 'Bebidas', ordemExibicao: 0 };
      await salvarEdicao('c2', bebidas);
      await carregar([bebidas, CATEGORIAS[0], CATEGORIAS[2]]);

      expect(document.activeElement).toBe(icone('Editar categoria Bebidas'));
    });

    it('o fim de uma exclusão não tira o foco de quem está digitando', async () => {
      await abrirCarregado();
      await clicar(icone('Apagar categoria Sobremesas'));
      await clicar(doDialogo('Apagar'));
      await clicar(botao('Nova categoria'));
      http.expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c3` }).flush(null);
      await estabilizar();

      // A categoria já saiu da lista, sem esperar a nova busca.
      expect(categorias().length).toBe(2);
      await carregar(CATEGORIAS.slice(0, 2));
      expect(document.activeElement).toBe(campo('nome'));
    });

    it('a falha da nova busca não descarta um formulário aberto', async () => {
      await abrirCarregado();
      await clicar(icone('Apagar categoria Sobremesas'));
      await clicar(doDialogo('Apagar'));
      http.expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c3` }).flush(null);
      await estabilizar();
      await clicar(botao('Nova categoria'));
      await digitar('nome', 'Vinhos');
      await salvar();
      pedidoDeProdutos();
      pedidoDeCategorias().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(campo('nome').value).toBe('Vinhos');
      http
        .expectOne({ method: 'POST', url: CATEGORIAS_URL })
        .flush({ detail: CONFLITO }, { status: 409, statusText: 'x' });
      await estabilizar();
      expect(errosDoFormulario()).toEqual([CONFLITO]);
    });

    it('não envia um segundo DELETE enquanto o primeiro não responde', async () => {
      await abrirCarregado();
      await clicar(icone('Apagar categoria Massas'));
      await clicar(doDialogo('Apagar'));
      await clicar(icone('Apagar categoria Massas'));

      expect(dialogo()).toBeNull();
      http.expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c1` }).flush(null);
      await estabilizar();
      await carregar(CATEGORIAS.slice(1));
    });

    it('o aviso fica até o "OK", que devolve o foco à lixeira', async () => {
      await abrirCarregado();
      await clicar(icone('Apagar categoria Massas'));
      await clicar(doDialogo('Apagar'));
      http
        .expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c1` })
        .flush({}, { status: 422, statusText: 'x' });
      await estabilizar();
      await carregar();

      const ok = [...document.querySelectorAll('button')].find((b) => limpo(b) === 'OK')!;
      await clicar(ok);
      expect(document.activeElement).toBe(icone('Apagar categoria Massas'));
    });

    it('com 401 ao salvar encerra a sessão', async () => {
      await abrirCarregado();
      await clicar(icone('Editar categoria Massas'));
      await salvar();
      http
        .expectOne({ method: 'PUT', url: `${CATEGORIAS_URL}/c1` })
        .flush({}, { status: 401, statusText: 'x' });
      await estabilizar();

      expect(url()).toBe('/entrar');
    });

    it('fecha a confirmação quando a sessão vence', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      await abrirCarregado();
      await clicar(icone('Apagar categoria Massas'));
      await vi.advanceTimersByTimeAsync(3_601_000);
      await estabilizar();

      expect(url()).toBe('/entrar');
      expect(dialogo()).toBeNull();
    });
  });

  describe('produtos', () => {
    const PRODUTO_REPETIDO = 'Já existe um produto com esse nome na categoria.';
    const novo = { codigo: 'p9', categoriaCodigo: 'c1', nome: 'Canelone', preco: 44 };
    const resposta = { ...novo, descricao: null, disponivel: true };

    const marcado = () => formulario().querySelector<HTMLInputElement>('input[type=checkbox]')!;
    const lista = () =>
      TestbedHarnessEnvironment.loader(harness.fixture).getHarness(MatSelectHarness);
    const categoriaEscolhida = async () => (await lista()).getValueText();
    async function escolherCategoria(nome: string) {
      await (await lista()).clickOptions({ text: nome });
      await estabilizar();
    }
    const salvarProduto = () => clicar(botao('Salvar produto'));
    const envioDeCriacao = () => http.expectOne({ method: 'POST', url: PRODUTOS_URL });
    const envioDeAlteracao = (codigo: string) =>
      http.expectOne({ method: 'PUT', url: `${PRODUTOS_URL}/${codigo}` });

    async function abrirNovo(nome = 'Canelone', preco = '44,00') {
      await abrirCarregado();
      await clicar(botao('Novo produto'));
      await digitar('nome', nome);
      await digitar('preco', preco);
    }

    afterEach(() => TestBed.inject(OverlayContainer).ngOnDestroy());

    it('abre com a categoria selecionada, disponível marcado e o foco no nome', async () => {
      await abrirCarregado();
      await clicar(categorias()[1]);
      await clicar(botao('Novo produto'));

      expect(formulario().querySelector('h2')!.textContent!.trim()).toBe('Novo produto');
      expect(await categoriaEscolhida()).toBe('Bebidas');
      expect(marcado().checked).toBe(true);
      expect(document.activeElement).toBe(campo('nome'));
      expect(texto()).toContain('Maior que zero.');
      expect(texto()).toContain('0 / 500');
      expect(campo('nome').maxLength).toBe(120);
      expect(campo('descricao').maxLength).toBe(500);
    });

    it('cria com o preço brasileiro como número e sem descrição vazia', async () => {
      await abrirNovo('  Canelone ', '44,00');
      await digitar('descricao', '   ');
      await salvarProduto();

      const envio = envioDeCriacao();
      expect(envio.request.body).toEqual({
        nome: 'Canelone',
        preco: 44,
        categoriaCodigo: 'c1',
        disponivel: true,
      });
      expect(envio.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
      envio.flush(resposta, { status: 201, statusText: 'Created' });
      await estabilizar();
      expect(formularios()).toBe(0);
      await carregar(CATEGORIAS, [...PRODUTOS, { ...resposta }]);

      expect(linhas().at(-1)!.slice(0, 2)).toEqual(['Canelone', 'R$ 44,00']);
      expect(document.activeElement).toBe(botao('Novo produto'));
    });

    it('envia a descrição e o indisponível, e conta os caracteres', async () => {
      await abrirNovo('Canelone', '1.234,56');
      await digitar('descricao', 'Serve dois.');
      await clicar(marcado());
      expect(texto()).toContain('11 / 500');
      await salvarProduto();

      const envio = envioDeCriacao();
      expect(envio.request.body).toEqual({
        nome: 'Canelone',
        descricao: 'Serve dois.',
        preco: 1234.56,
        categoriaCodigo: 'c1',
        disponivel: false,
      });
      envio.flush(resposta);
      await estabilizar();
      await carregar();
    });

    it('não envia preço inválido ou fora dos limites', async () => {
      await abrirNovo();
      for (const invalido of ['0', '0,00', '1.000', 'abc', '-1', '100000000', '1,234']) {
        await digitar('preco', invalido);
        await salvarProduto();
        expect(errosDoFormulario(), invalido).toEqual([
          'Informe um valor maior que zero, como 44,00.',
        ]);
      }
      expect(document.activeElement).toBe(campo('preco'));
      http.expectNone({ method: 'POST' });
    });

    for (const [digitado, enviado] of [
      ['0,01', 0.01],
      ['99999999,99', 99999999.99],
    ] as const) {
      it(`aceita o preço no limite ${digitado}`, async () => {
        await abrirNovo('Canelone', digitado);
        await salvarProduto();

        const envio = envioDeCriacao();
        expect(envio.request.body.preco).toBe(enviado);
        envio.flush(resposta);
        await estabilizar();
        await carregar();
      });
    }

    it('editar só o preço de um indisponível o mantém indisponível', async () => {
      await abrirCarregado();
      await clicar(icone('Editar Nhoque'));

      expect(formulario().querySelector('h2')!.textContent!.trim()).toBe('Editar produto');
      expect(campo('nome').value).toBe('Nhoque');
      expect(campo('preco').value).toBe('42,00');
      expect(marcado().checked).toBe(false);

      await digitar('preco', '45');
      await salvarProduto();

      const envio = envioDeAlteracao('p2');
      expect(envio.request.body).toEqual({
        nome: 'Nhoque',
        preco: 45,
        categoriaCodigo: 'c1',
        disponivel: false,
      });
      envio.flush({ ...PRODUTOS[1], preco: 45 });
      await estabilizar();
      await carregar();
    });

    it('mover de categoria atualiza as contagens e mostra a de destino', async () => {
      await abrirCarregado();
      await clicar(icone('Editar Lasanha'));
      await escolherCategoria('Sobremesas');
      await salvarProduto();

      const movido = { ...PRODUTOS[0], categoriaCodigo: 'c3' };
      envioDeAlteracao('p1').flush(movido);
      await estabilizar();
      expect(categorias().map(limpo)).toEqual([
        '0 Massas (2)',
        '1 Bebidas (1)',
        '— Sobremesas (1)',
      ]);
      expect(tela().querySelector('.produtos h2')!.textContent!.trim()).toBe('Sobremesas');
      expect(document.activeElement).toBe(icone('Editar Lasanha'));
      await carregar(CATEGORIAS, [movido, ...PRODUTOS.slice(1)]);
    });

    it('mostra o 409 no nome, com a categoria escolhida', async () => {
      await abrirNovo('Suco');
      await escolherCategoria('Bebidas');
      await salvarProduto();
      envioDeCriacao().flush({ detail: PRODUTO_REPETIDO }, { status: 409, statusText: 'x' });
      await estabilizar();

      expect(errosDoFormulario()).toEqual(['Já existe um produto com esse nome em Bebidas.']);
      expect(document.activeElement).toBe(campo('nome'));
    });

    it('depois do 409, trocar de categoria libera o mesmo nome', async () => {
      await abrirNovo('Suco');
      await escolherCategoria('Bebidas');
      await salvarProduto();
      envioDeCriacao().flush({ detail: PRODUTO_REPETIDO }, { status: 409, statusText: 'x' });
      await estabilizar();

      await escolherCategoria('Sobremesas');
      expect(errosDoFormulario()).toEqual([]);
      await salvarProduto();

      const envio = envioDeCriacao();
      expect(envio.request.body.categoriaCodigo).toBe('c3');
      envio.flush({ ...resposta, categoriaCodigo: 'c3' });
      await estabilizar();
      await carregar();
    });

    it('põe os erros do 400 nos campos', async () => {
      await abrirNovo();
      await salvarProduto();
      envioDeCriacao().flush(
        { errors: [{ campo: 'preco', mensagem: 'muito alto' }] },
        { status: 400, statusText: 'x' },
      );
      await estabilizar();

      expect(errosDoFormulario()).toEqual(['muito alto']);
    });

    it('não envia duas vezes, e em outra falha preserva o digitado', async () => {
      await abrirNovo();
      await salvarProduto();
      await salvarProduto();
      await clicar(botao('Nova categoria'));
      envioDeCriacao().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(formulario().querySelector('[role=alert]')!.textContent).toContain(
        'Não foi possível salvar. Tente novamente.',
      );
      expect(campo('preco').value).toBe('44,00');
    });

    it('com 404 ao editar avisa, fecha o formulário e busca de novo', async () => {
      await abrirCarregado();
      await clicar(icone('Editar Lasanha'));
      await salvarProduto();
      envioDeAlteracao('p1').flush({}, { status: 404, statusText: 'x' });
      await estabilizar();
      await carregar(CATEGORIAS, PRODUTOS.slice(1));

      expect(noDocumento()).toContain('Esse item não existe mais.');
      expect(formularios()).toBe(0);
    });

    it('com 404 ao criar avisa, preserva o digitado e pede outra categoria', async () => {
      await abrirNovo();
      await escolherCategoria('Sobremesas');
      await salvarProduto();
      envioDeCriacao().flush({}, { status: 404, statusText: 'x' });
      await estabilizar();
      await carregar(CATEGORIAS.slice(0, 2));

      expect(noDocumento()).toContain('Esse item não existe mais.');
      expect(campo('nome').value).toBe('Canelone');
      await salvarProduto();
      expect(errosDoFormulario()).toEqual(['Campo obrigatório.']);
    });

    it('mover para uma categoria já apagada mantém a edição e pede outra', async () => {
      await abrirCarregado();
      await clicar(icone('Editar Lasanha'));
      await escolherCategoria('Sobremesas');
      await digitar('descricao', 'Nova descrição');
      await salvarProduto();
      envioDeAlteracao('p1').flush({}, { status: 404, statusText: 'x' });
      await estabilizar();
      expect(linhas().length).toBe(3);
      await carregar(CATEGORIAS.slice(0, 2));

      expect(noDocumento()).toContain('Esse item não existe mais.');
      expect(campo('descricao').value).toBe('Nova descrição');
      await salvarProduto();
      expect(errosDoFormulario()).toEqual(['Campo obrigatório.']);
    });

    it('409 que chega depois de trocar a categoria não trava o novo envio', async () => {
      await abrirNovo('Suco');
      await escolherCategoria('Bebidas');
      await salvarProduto();
      await escolherCategoria('Sobremesas');
      envioDeCriacao().flush({ detail: PRODUTO_REPETIDO }, { status: 409, statusText: 'x' });
      await estabilizar();

      expect(errosDoFormulario()).toEqual([]);
      await salvarProduto();
      envioDeCriacao().flush(resposta);
      await estabilizar();
      await carregar();
    });

    it('se a nova busca falhar, o formulário continua mostrando as categorias', async () => {
      await abrirCarregado();
      await clicar(icone('Apagar Nhoque'));
      await clicar(doDialogo('Apagar'));
      http.expectOne({ method: 'DELETE', url: `${PRODUTOS_URL}/p2` }).flush(null);
      await estabilizar();
      await clicar(botao('Novo produto'));
      pedidoDeProdutos();
      pedidoDeCategorias().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(await categoriaEscolhida()).toBe('Massas');
      await digitar('nome', 'Lasanha');
      await digitar('preco', '10');
      await salvarProduto();
      envioDeCriacao().flush({ detail: PRODUTO_REPETIDO }, { status: 409, statusText: 'x' });
      await estabilizar();
      expect(errosDoFormulario()).toEqual(['Já existe um produto com esse nome em Massas.']);
    });

    it('um formulário por vez, entre produto e categoria', async () => {
      await abrirCarregado();
      await clicar(botao('Novo produto'));
      await clicar(icone('Editar categoria Massas'));
      expect(formularios()).toBe(1);
      expect(formulario().querySelector('h2')!.textContent!.trim()).toBe('Editar categoria');

      await clicar(icone('Editar Lasanha'));
      expect(formularios()).toBe(1);
      await digitar('nome', 'Rascunho');
      await clicar(icone('Editar Lasanha'));
      expect(campo('nome').value).toBe('Rascunho');
      await clicar(icone('Editar Talharim'));
      expect(campo('nome').value).toBe('Talharim');

      await clicar(botao('Cancelar'));
      expect(document.activeElement).toBe(icone('Editar Talharim'));
    });

    it('pede confirmação, e cancelar não envia DELETE', async () => {
      await abrirCarregado();
      await clicar(icone('Apagar Nhoque'));
      expect(limpo(dialogo()!.querySelector('h2')!)).toBe('Apagar “Nhoque”?');

      await clicar(doDialogo('Cancelar'));
      http.expectNone({ method: 'DELETE' });
    });

    for (const status of [204, 404]) {
      it(`apaga o produto e fecha o formulário dele (${status})`, async () => {
        await abrirCarregado();
        await clicar(icone('Editar Nhoque'));
        await clicar(icone('Apagar Nhoque'));
        await clicar(doDialogo('Apagar'));
        const envio = http.expectOne({ method: 'DELETE', url: `${PRODUTOS_URL}/p2` });
        if (status === 204) envio.flush(null, { status, statusText: 'No Content' });
        else envio.flush({}, { status, statusText: 'x' });
        await estabilizar();

        expect(linhas().length).toBe(2);
        expect(formularios()).toBe(0);
        await carregar(CATEGORIAS, [PRODUTOS[0], ...PRODUTOS.slice(2)]);
        expect(noDocumento().includes('Esse item não existe mais.')).toBe(status === 404);
      });
    }

    it('sem categorias, "Novo produto" fica desativado e diz por quê', async () => {
      await abrir();
      await carregar([], []);
      const novoProduto = botao('Novo produto');

      expect(novoProduto.getAttribute('aria-disabled')).toBe('true');
      const motivo = document.getElementById(novoProduto.getAttribute('aria-describedby')!)!;
      expect(limpo(motivo)).toBe('Crie uma categoria antes de cadastrar produtos.');
      await clicar(novoProduto);
      expect(formularios()).toBe(0);
    });
  });

  describe('anúncios', () => {
    const anuncios = () => vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');

    afterEach(() => TestBed.inject(OverlayContainer).ngOnDestroy());

    it('anuncia a categoria escolhida e quantos produtos tem', async () => {
      await abrirCarregado();
      const anunciar = anuncios();

      for (const i of [1, 2, 0]) await clicar(categorias()[i]);

      expect(anunciar.mock.calls.map(([frase]) => frase)).toEqual([
        'Bebidas: 1 produto.',
        'Sobremesas: nenhum produto.',
        'Massas: 3 produtos.',
      ]);
    });

    it('anuncia a categoria e o produto salvos', async () => {
      await abrirCarregado();
      const anunciar = anuncios();
      await clicar(icone('Editar categoria Massas'));
      await salvar();
      http.expectOne({ method: 'PUT', url: `${CATEGORIAS_URL}/c1` }).flush(CATEGORIAS[0]);
      await estabilizar();
      expect(anunciar).toHaveBeenLastCalledWith('Categoria salva.', 1000);
      await carregar();

      await clicar(icone('Editar Lasanha'));
      await clicar(botao('Salvar produto'));
      http.expectOne({ method: 'PUT', url: `${PRODUTOS_URL}/p1` }).flush(PRODUTOS[0]);
      await estabilizar();
      expect(anunciar).toHaveBeenLastCalledWith('Produto salvo.', 1000);
      await carregar();
    });

    for (const [rotulo, url, frase] of [
      ['Apagar categoria Sobremesas', `${CATEGORIAS_URL}/c3`, 'Categoria “Sobremesas” apagada.'],
      ['Apagar Nhoque', `${PRODUTOS_URL}/p2`, 'Produto “Nhoque” apagado.'],
    ]) {
      it(`anuncia: ${frase}`, async () => {
        await abrirCarregado();
        const anunciar = anuncios();
        await clicar(icone(rotulo));
        await clicar(doDialogo('Apagar'));
        http.expectOne({ method: 'DELETE', url }).flush(null);
        await estabilizar();

        expect(anunciar).toHaveBeenLastCalledWith(frase, 1000);
        await carregar();
      });
    }

    it('mantém o foco no lápis de um produto do meio da lista que muda de categoria', async () => {
      await abrirCarregado();
      for (const [nome, destino] of [
        ['Nhoque', 'Bebidas'],
        ['Talharim', 'Sobremesas'],
      ]) {
        await clicar(categorias()[0]);
        const lapis = icone(`Editar ${nome}`);
        lapis.focus();
        await clicar(lapis);
        await (
          await TestbedHarnessEnvironment.loader(harness.fixture).getHarness(MatSelectHarness)
        ).clickOptions({ text: destino });
        await clicar(botao('Salvar produto'));
        const original = PRODUTOS.find((p) => p.nome === nome)!;
        const movido = { ...original, categoriaCodigo: destino === 'Bebidas' ? 'c2' : 'c3' };
        http.expectOne({ method: 'PUT', url: `${PRODUTOS_URL}/${original.codigo}` }).flush(movido);
        await estabilizar();

        expect(document.activeElement, nome).toBe(icone(`Editar ${nome}`));
        await carregar();
      }
    });

    it('anuncia junto a categoria que passa a ser mostrada', async () => {
      await abrirCarregado();
      const anunciar = anuncios();
      await clicar(icone('Editar categoria Bebidas'));
      await salvar();
      http.expectOne({ method: 'PUT', url: `${CATEGORIAS_URL}/c2` }).flush(CATEGORIAS[1]);
      await estabilizar();
      expect(anunciar).toHaveBeenLastCalledWith('Categoria salva. Mostrando Bebidas.', 1000);
      await carregar();

      await clicar(categorias()[2]);
      await clicar(icone('Apagar categoria Sobremesas'));
      await clicar(doDialogo('Apagar'));
      http.expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c3` }).flush(null);
      await estabilizar();
      expect(anunciar).toHaveBeenLastCalledWith(
        'Categoria “Sobremesas” apagada. Mostrando Massas.',
        1000,
      );
      await carregar(CATEGORIAS.slice(0, 2));
    });

    it('com 404 ao apagar a categoria mostrada, anuncia a que aparece no lugar', async () => {
      await abrirCarregado();
      const anunciar = anuncios();
      await clicar(icone('Apagar categoria Massas'));
      await clicar(doDialogo('Apagar'));
      http
        .expectOne({ method: 'DELETE', url: `${CATEGORIAS_URL}/c1` })
        .flush({}, { status: 404, statusText: 'x' });
      await estabilizar();

      expect(anunciar).toHaveBeenLastCalledWith('Mostrando Bebidas.', 1000);
      await carregar(CATEGORIAS.slice(1));
    });
  });
});
