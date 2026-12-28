import { LiveAnnouncer } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { provideApi } from '../../core/api/provide-api';
import { Sessao } from '../../core/auth/sessao';

function token(grupo: string): string {
  const corpo = btoa(JSON.stringify({ email: 'admin@exemplo.com', groups: [grupo] })).replace(
    /=+$/,
    '',
  );
  return `cabecalho.${corpo}.assinatura`;
}

const ADMIN = token('ADMIN');
const URL_API = '/api/v1/admin/restaurantes';
type Status = 'PENDENTE_APROVACAO' | 'ATIVO' | 'BLOQUEADO';

function restaurante(codigo: string, nome: string, status: Status, aberto = false) {
  return {
    codigo,
    nome,
    cnpj: '12345678000190',
    endereco: {
      logradouro: 'Avenida Dom Luís',
      numero: '500',
      complemento: null,
      bairro: 'Meireles',
      cidade: 'Fortaleza',
      uf: 'CE',
      cep: '60115170',
    },
    taxaEntrega: 7.9,
    status,
    aberto,
    emailResponsavel: 'carlos@exemplo.com',
  };
}

const PENDENTES = [
  restaurante('r1', 'Cantina do Carlos', 'PENDENTE_APROVACAO'),
  restaurante('r2', 'Tapioca da Praia', 'PENDENTE_APROVACAO'),
];

describe('Admin · Restaurantes', () => {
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
  const limpo = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
  const texto = () => limpo(tela());
  const botao = (nome: string) =>
    [...tela().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      limpo(b).startsWith(nome),
    )!;
  const filtros = () => [...tela().querySelectorAll<HTMLButtonElement>('[role=group] button')];
  const linhas = () =>
    [...tela().querySelectorAll('tbody tr')].map((tr) => [...tr.children].map(limpo));

  async function clicar(nome: string) {
    botao(nome).click();
    await estabilizar();
  }

  async function abrir(jwt = ADMIN) {
    TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    await harness.navigateByUrl('/admin/restaurantes');
    await estabilizar();
  }

  interface Pedidos {
    lista: TestRequest;
    contagens: TestRequest[];
  }

  /** A consulta da lista (size=20) e as três contagens (size=1). */
  function pedidos(): Pedidos {
    const todos = http.match((r) => r.url === URL_API);
    const lista = todos.filter((r) => r.request.params.get('size') === '20');
    expect(lista.length).toBe(1);
    return { lista: lista[0], contagens: todos.filter((r) => r !== lista[0]) };
  }

  function pagina(content: object[], total = content.length, page = 0, size = 20) {
    return { content, page, size, totalElements: total };
  }

  async function responder(
    { lista, contagens }: Pedidos,
    content: object[] = PENDENTES,
    total = content.length,
    numeros: Record<Status, number> = { PENDENTE_APROVACAO: 2, ATIVO: 14, BLOQUEADO: 1 },
  ) {
    for (const c of contagens) {
      const status = c.request.params.get('status') as Status;
      c.flush(pagina([], numeros[status], 0, 1));
    }
    lista.flush(pagina(content, total, Number(lista.request.params.get('page'))));
    await estabilizar();
  }

  async function abrirCarregado(content: object[] = PENDENTES, total = content.length) {
    await abrir();
    await responder(pedidos(), content, total);
  }

  it('busca os pendentes e as três contagens, com o token', async () => {
    await abrir();
    const { lista, contagens } = pedidos();

    expect(lista.request.params.get('status')).toBe('PENDENTE_APROVACAO');
    expect(lista.request.params.get('page')).toBe('0');
    expect(contagens.map((c) => c.request.params.get('status')).sort()).toEqual([
      'ATIVO',
      'BLOQUEADO',
      'PENDENTE_APROVACAO',
    ]);
    for (const r of [lista, ...contagens]) {
      expect(r.request.method).toBe('GET');
      expect(r.request.headers.get('Authorization')).toBe(`Bearer ${ADMIN}`);
    }
    await responder({ lista, contagens });
  });

  it('mostra os filtros com as contagens e "Pendentes" escolhido', async () => {
    await abrirCarregado();

    expect(filtros().map(limpo)).toEqual([
      'Pendentes · 2',
      'Ativos · 14',
      'Bloqueados · 1',
      'Todos',
    ]);
    expect(filtros().map((f) => f.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
      'false',
    ]);
  });

  it('mostra nome, CNPJ formatado, cidade e situação', async () => {
    await abrirCarregado([
      PENDENTES[0],
      restaurante('r3', 'Aberto', 'ATIVO', true),
      restaurante('r4', 'Fechado', 'ATIVO'),
      restaurante('r5', 'Fora', 'BLOQUEADO'),
    ]);

    expect(linhas()[0].slice(0, 4)).toEqual([
      'Cantina do Carlos',
      '12.345.678/0001-90',
      'Fortaleza/CE',
      'Pendente',
    ]);
    expect(linhas().map((l) => l[3])).toEqual([
      'Pendente',
      'Ativo · aberto',
      'Ativo · fechado',
      'Bloqueado',
    ]);
  });

  it('troca de filtro, e "Todos" não envia status', async () => {
    await abrirCarregado();
    await clicar('Todos');

    const busca = pedidos();
    expect(busca.lista.request.params.has('status')).toBe(false);
    expect(tela().querySelector('table')).toBeNull();
    await responder(busca);
    expect(botao('Todos').getAttribute('aria-pressed')).toBe('true');
  });

  it('não busca de novo ao clicar no filtro já escolhido', async () => {
    await abrirCarregado();
    await clicar('Pendentes');

    http.expectNone((r) => r.url === URL_API);
  });

  it('a resposta atrasada de um filtro não substitui a do atual', async () => {
    await abrirCarregado();
    await clicar('Ativos');
    const ativos = pedidos();
    await clicar('Bloqueados');
    await responder(pedidos(), [restaurante('r5', 'Burguer do Bairro', 'BLOQUEADO')]);

    expect(ativos.lista.cancelled).toBe(true);
    expect(linhas().map((l) => l[0])).toEqual(['Burguer do Bairro']);
  });

  it('pagina de 20 em 20 e volta à primeira ao trocar de filtro', async () => {
    const vinte = Array.from({ length: 20 }, (_, i) => restaurante(`a${i}`, `R ${i}`, 'ATIVO'));
    await abrirCarregado();
    await clicar('Ativos');
    await responder(pedidos(), vinte, 21);

    expect(texto()).toContain('Itens por página: 20');
    expect(texto()).toContain('1–20 de 21');
    expect(botao('Anterior').getAttribute('aria-disabled')).toBe('true');
    await clicar('Anterior');
    http.expectNone((r) => r.url === URL_API);

    botao('Próxima').focus();
    await clicar('Próxima');
    const segunda = pedidos();
    expect(segunda.lista.request.params.get('page')).toBe('1');
    expect(segunda.lista.request.params.get('status')).toBe('ATIVO');
    // Os botões continuam na tela durante a busca: o foco não se perde.
    expect(document.activeElement).toBe(botao('Próxima'));
    await responder(segunda, [restaurante('z', 'Vinte e um', 'ATIVO')], 21);

    expect(texto()).toContain('21–21 de 21');
    expect(botao('Próxima').getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(botao('Próxima'));

    await clicar('Pendentes');
    const pendentes = pedidos();
    expect(pendentes.lista.request.params.get('page')).toBe('0');
    await responder(pendentes);
  });

  const muitos = (n: number) =>
    Array.from({ length: n }, (_, i) => restaurante(`m${i}`, `M ${i}`, 'PENDENTE_APROVACAO'));

  it('volta para a primeira página sem perder o foco', async () => {
    await abrirCarregado(muitos(20), 21);
    await clicar('Próxima');
    await responder(pedidos(), muitos(1), 21);

    botao('Anterior').focus();
    await clicar('Anterior');
    const primeira = pedidos();
    expect(primeira.lista.request.params.get('page')).toBe('0');
    expect(document.activeElement).toBe(botao('Anterior'));
    await responder(primeira, muitos(20), 21);

    expect(texto()).toContain('1–20 de 21');
    expect(document.activeElement).toBe(botao('Anterior'));
  });

  it('se a página ficou fora do intervalo, mostra a última que existe', async () => {
    await abrirCarregado(muitos(20), 21);
    await clicar('Próxima');
    await responder(pedidos(), [], 20);

    const ultima = pedidos();
    expect(ultima.lista.request.params.get('page')).toBe('0');
    expect(texto()).not.toContain('Nenhum restaurante pendente.');
    await responder(ultima, muitos(20), 20);
    expect(texto()).toContain('1–20 de 20');
  });

  it('se a troca de página falhar, o foco vai para o título', async () => {
    await abrirCarregado(muitos(20), 21);
    botao('Próxima').focus();
    await clicar('Próxima');
    pedidos().lista.flush({}, { status: 500, statusText: 'x' });
    await estabilizar();

    expect(document.activeElement).toBe(tela().querySelector('h1'));
  });

  for (const [filtro, frase] of [
    ['Pendentes', 'Nenhum restaurante pendente.'],
    ['Ativos', 'Nenhum restaurante ativo.'],
    ['Bloqueados', 'Nenhum restaurante bloqueado.'],
    ['Todos', 'Nenhum restaurante cadastrado.'],
  ]) {
    it(`avisa quando "${filtro}" está vazio`, async () => {
      await abrirCarregado();
      if (filtro !== 'Pendentes') {
        await clicar(filtro);
      } else {
        await clicar('Todos');
        await responder(pedidos());
        await clicar(filtro);
      }
      await responder(pedidos(), []);

      expect(texto()).toContain(frase);
      expect(tela().querySelector('table')).toBeNull();
      expect(texto()).not.toContain('Itens por página');
    });
  }

  for (const [nome, qual] of [
    ['a lista', (p: Pedidos) => p.lista],
    ['uma contagem', (p: Pedidos) => p.contagens[1]],
  ] as const) {
    it(`se ${nome} falhar, mostra o erro e deixa tentar de novo`, async () => {
      const anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
      await abrir();
      expect(anunciar).toHaveBeenCalledWith('Carregando restaurantes…', 1000);
      expect(texto()).toContain('Carregando restaurantes…');
      qual(pedidos()).flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(tela().querySelector('[role=alert]')!.textContent).toContain(
        'Não foi possível carregar os restaurantes.',
      );
      expect(filtros()).toEqual([]);
      expect(tela().querySelector('table')).toBeNull();

      await clicar('Tentar novamente');
      expect(document.activeElement).toBe(tela().querySelector('h1'));
      await responder(pedidos());
      expect(linhas().length).toBe(2);
    });
  }

  it('com 401 encerra a sessão', async () => {
    await abrir();
    pedidos().lista.flush({}, { status: 401, statusText: 'x' });
    await estabilizar();

    expect(url()).toBe('/entrar');
    expect(TestBed.inject(Sessao).atual()).toBeNull();
  });

  it('tem o menu do Admin, com "Sair"', async () => {
    await abrirCarregado();

    expect(limpo(tela().querySelector('nav .marca')!)).toBe('Fominha Admin');
    const links = [...tela().querySelectorAll('nav a')];
    expect(links.map(limpo)).toEqual(['Restaurantes']);
    expect(links[0].getAttribute('aria-current')).toBe('page');

    await clicar('Sair');
    expect(url()).toBe('/entrar');
    expect(TestBed.inject(Sessao).atual()).toBeNull();
  });

  it('quando a sessão vence com a tela aberta, volta ao login', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await abrirCarregado();
    await vi.advanceTimersByTimeAsync(3_601_000);
    await estabilizar();

    expect(url()).toBe('/entrar');
  });

  it('manda o visitante para o login', async () => {
    await harness.navigateByUrl('/admin/restaurantes');
    await estabilizar();

    expect(url()).toBe('/entrar');
  });

  for (const [grupo, destino] of [
    ['CLIENTE', '/minha-conta'],
    ['RESTAURANTE', '/meu-restaurante'],
    ['ENTREGADOR', '/inicio'],
  ]) {
    it(`manda ${grupo} para ${destino}`, async () => {
      await abrir(token(grupo));

      expect(url()).toBe(destino);
      http.expectNone((r) => r.url === URL_API);
      // Os pedidos das telas dos outros perfis não interessam aqui.
      http.match(() => true);
    });
  }

  describe('ações', () => {
    const ATIVO = restaurante('r3', 'Bella Pizza', 'ATIVO', true);
    const BLOQUEADO = restaurante('r5', 'Burguer do Bairro', 'BLOQUEADO');

    const botoesDa = (linha: number) =>
      [...tela().querySelectorAll('tbody tr')[linha].querySelectorAll('button')].map(limpo);
    const acao = (rotulo: string) =>
      tela().querySelector<HTMLButtonElement>(`button[aria-label="${rotulo}"]`)!;
    const dialogo = () => document.querySelector<HTMLElement>('mat-dialog-container');
    const doDialogo = (nome: string) =>
      [...dialogo()!.querySelectorAll('button')].find((b) => limpo(b) === nome)!;
    const noDocumento = () => limpo(document.body);
    const patch = (codigo: string) =>
      http.expectOne({ method: 'PATCH', url: `${URL_API}/${codigo}/status` });

    async function acionar(elemento: HTMLElement) {
      elemento.focus();
      elemento.click();
      await estabilizar();
    }

    afterEach(() => TestBed.inject(OverlayContainer).ngOnDestroy());

    it('mostra os botões de cada situação e a nota', async () => {
      await abrirCarregado([PENDENTES[0], ATIVO, BLOQUEADO]);

      expect([0, 1, 2].map(botoesDa)).toEqual([
        ['Reprovar', 'Aprovar'],
        ['Bloquear'],
        ['Reativar'],
      ]);
      expect(acao('Aprovar Cantina do Carlos')).not.toBeNull();
      expect(texto()).toContain(
        'Reprovar deixa o restaurante bloqueado. Nenhum restaurante volta para pendente. Reativar não reabre: o dono abre de novo.',
      );
    });

    it('aprova sem perguntar, busca de novo e leva o foco ao título', async () => {
      await abrirCarregado();
      await acionar(acao('Aprovar Cantina do Carlos'));

      expect(dialogo()).toBeNull();
      const envio = patch('r1');
      expect(envio.request.body).toEqual({ status: 'ATIVO' });
      expect(envio.request.headers.get('Authorization')).toBe(`Bearer ${ADMIN}`);
      envio.flush({ ...PENDENTES[0], status: 'ATIVO' });
      await estabilizar();

      // A tabela continua na tela enquanto a lista nova não chega.
      expect(linhas().length).toBe(2);
      await responder(pedidos(), [PENDENTES[1]], 1, {
        PENDENTE_APROVACAO: 1,
        ATIVO: 15,
        BLOQUEADO: 1,
      });
      expect(linhas().map((l) => l[0])).toEqual(['Tapioca da Praia']);
      expect(filtros().map(limpo).slice(0, 2)).toEqual(['Pendentes · 1', 'Ativos · 15']);
      expect(document.activeElement).toBe(tela().querySelector('h1'));
    });

    it('reativa sem perguntar e leva o foco ao novo botão da linha', async () => {
      await abrirCarregado([BLOQUEADO]);
      await acionar(acao('Reativar Burguer do Bairro'));
      const envio = patch('r5');
      expect(envio.request.body).toEqual({ status: 'ATIVO' });
      envio.flush({ ...BLOQUEADO, status: 'ATIVO' });
      await estabilizar();
      await responder(pedidos(), [{ ...BLOQUEADO, status: 'ATIVO' }]);

      expect(linhas()[0][3]).toBe('Ativo · fechado');
      expect(document.activeElement).toBe(acao('Bloquear Burguer do Bairro'));
    });

    for (const [rotulo, restauranteDaLinha, titulo, explicacao, confirmar] of [
      [
        'Bloquear Bella Pizza',
        ATIVO,
        'Bloquear Bella Pizza?',
        'O restaurante sai da lista pública e é fechado na hora. Pedidos já recebidos continuam e podem ser preparados; só pedidos novos ficam impedidos.',
        'Bloquear',
      ],
      [
        'Reprovar Cantina do Carlos',
        PENDENTES[0],
        'Reprovar Cantina do Carlos?',
        'O restaurante fica bloqueado e não aparece para os clientes. Ele não volta para pendente.',
        'Reprovar',
      ],
    ] as const) {
      it(`${confirmar}: só envia depois da confirmação`, async () => {
        await abrirCarregado([restauranteDaLinha]);
        await acionar(acao(rotulo));

        expect(limpo(dialogo()!.querySelector('h2')!)).toBe(titulo);
        expect(dialogo()!.textContent).toContain(explicacao);
        await acionar(doDialogo('Cancelar'));
        http.expectNone({ method: 'PATCH' });
        expect(document.activeElement).toBe(acao(rotulo));

        await acionar(acao(rotulo));
        await acionar(doDialogo(confirmar));
        const envio = patch(restauranteDaLinha.codigo);
        expect(envio.request.body).toEqual({ status: 'BLOQUEADO' });
        envio.flush({ ...restauranteDaLinha, status: 'BLOQUEADO' });
        await estabilizar();
        await responder(pedidos(), []);
      });
    }

    it('não envia de novo o mesmo restaurante, mas os outros continuam livres', async () => {
      await abrirCarregado();
      await acionar(acao('Aprovar Cantina do Carlos'));
      await acionar(acao('Aprovar Cantina do Carlos'));
      await acionar(acao('Reprovar Cantina do Carlos'));

      expect(dialogo()).toBeNull();
      expect(acao('Aprovar Cantina do Carlos').getAttribute('aria-disabled')).toBe('true');
      expect(acao('Aprovar Tapioca da Praia').getAttribute('aria-disabled')).toBeNull();
      const primeiro = patch('r1');
      await acionar(acao('Aprovar Tapioca da Praia'));
      const segundo = patch('r2');

      primeiro.flush({});
      await estabilizar();
      const antiga = pedidos();
      // Até a lista nova chegar, a linha antiga não aceita outra ação.
      await acionar(acao('Aprovar Cantina do Carlos'));
      http.expectNone({ method: 'PATCH' });
      segundo.flush({});
      await estabilizar();
      expect(antiga.lista.cancelled).toBe(true);
      await responder(pedidos(), []);
    });

    it('volta uma página quando a ação esvazia a atual', async () => {
      const vinte = Array.from({ length: 20 }, (_, i) =>
        restaurante(`m${i}`, `M ${i}`, 'PENDENTE_APROVACAO'),
      );
      await abrirCarregado(vinte, 21);
      await clicar('Próxima');
      await responder(pedidos(), [PENDENTES[0]], 21);
      await acionar(acao('Aprovar Cantina do Carlos'));
      patch('r1').flush({});
      await estabilizar();
      await responder(pedidos(), [], 20);

      const primeira = pedidos();
      expect(primeira.lista.request.params.get('page')).toBe('0');
      await responder(primeira, vinte, 20);
      expect(texto()).toContain('1–20 de 20');
      expect(document.activeElement).toBe(tela().querySelector('h1'));
    });

    for (const [status, mensagem] of [
      [409, 'Esse restaurante já mudou de situação.'],
      [404, 'Esse restaurante não existe mais.'],
    ] as const) {
      it(`com ${status} avisa e atualiza a lista`, async () => {
        await abrirCarregado();
        await acionar(acao('Aprovar Cantina do Carlos'));
        patch('r1').flush({}, { status, statusText: 'x' });
        await estabilizar();
        await responder(pedidos(), [PENDENTES[1]]);

        expect(noDocumento()).toContain(mensagem);
        expect(linhas().length).toBe(1);
      });
    }

    it('em outra falha avisa, libera o botão e o "OK" devolve o foco', async () => {
      await abrirCarregado();
      await acionar(acao('Aprovar Cantina do Carlos'));
      patch('r1').flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(noDocumento()).toContain('Não foi possível alterar. Tente novamente.');
      expect(acao('Aprovar Cantina do Carlos').getAttribute('aria-disabled')).toBeNull();
      const ok = [...document.querySelectorAll('button')].find((b) => limpo(b) === 'OK')!;
      await acionar(ok);
      expect(document.activeElement).toBe(acao('Aprovar Cantina do Carlos'));
    });

    it('não mostra a tabela antiga depois de uma atualização que falhou', async () => {
      await abrirCarregado();
      await acionar(acao('Aprovar Cantina do Carlos'));
      await acionar(acao('Aprovar Tapioca da Praia'));
      const segundo = patch('r2');
      patch('r1').flush({});
      await estabilizar();
      pedidos().lista.flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      segundo.flush({});
      await estabilizar();

      expect(tela().querySelector('table')).toBeNull();
      await responder(pedidos(), []);
    });

    it('mantém o aviso até o "OK", mesmo com outra ação', async () => {
      await abrirCarregado();
      await acionar(acao('Aprovar Cantina do Carlos'));
      patch('r1').flush({}, { status: 500, statusText: 'x' });
      await estabilizar();
      await acionar(acao('Aprovar Tapioca da Praia'));

      expect(noDocumento()).toContain('Não foi possível alterar. Tente novamente.');
      patch('r2').flush({});
      await estabilizar();
      await responder(pedidos(), [PENDENTES[0]]);
    });

    it('o "OK" leva ao botão novo quando a linha continua na tela', async () => {
      await abrirCarregado();
      await acionar(acao('Aprovar Cantina do Carlos'));
      patch('r1').flush({}, { status: 409, statusText: 'x' });
      await estabilizar();
      await responder(pedidos(), [{ ...PENDENTES[0], status: 'ATIVO' }]);
      await acionar([...document.querySelectorAll('button')].find((b) => limpo(b) === 'OK')!);

      expect(document.activeElement).toBe(acao('Bloquear Cantina do Carlos'));
    });

    it('não puxa o foco de quem saiu da linha', async () => {
      await abrirCarregado();
      await acionar(acao('Aprovar Cantina do Carlos'));
      (document.activeElement as HTMLElement).blur();
      patch('r1').flush({});
      await estabilizar();
      await responder(pedidos(), [PENDENTES[1]]);

      expect(document.activeElement).toBe(document.body);
    });

    it('abre uma só confirmação', async () => {
      await abrirCarregado([ATIVO]);
      acao('Bloquear Bella Pizza').click();
      acao('Bloquear Bella Pizza').click();
      await estabilizar();

      expect(document.querySelectorAll('mat-dialog-container').length).toBe(1);
    });

    it('com 401 encerra a sessão', async () => {
      await abrirCarregado();
      await acionar(acao('Aprovar Cantina do Carlos'));
      patch('r1').flush({}, { status: 401, statusText: 'x' });
      await estabilizar();

      expect(url()).toBe('/entrar');
    });

    it('fecha a confirmação quando a sessão vence', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      await abrirCarregado([ATIVO]);
      await acionar(acao('Bloquear Bella Pizza'));
      await vi.advanceTimersByTimeAsync(3_601_000);
      await estabilizar();

      expect(url()).toBe('/entrar');
      expect(dialogo()).toBeNull();
    });
  });

  describe('acessibilidade', () => {
    const espiar = () => vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    const ditos = (anunciar: ReturnType<typeof espiar>) => anunciar.mock.calls.map((c) => c[0]);
    const patch = (codigo: string) =>
      http.expectOne({ method: 'PATCH', url: `${URL_API}/${codigo}/status` });
    const acao = (rotulo: string) =>
      tela().querySelector<HTMLButtonElement>(`button[aria-label="${rotulo}"]`)!;

    const rolagemOriginal = HTMLElement.prototype.scrollIntoView;
    afterEach(() => {
      HTMLElement.prototype.scrollIntoView = rolagemOriginal;
      TestBed.inject(OverlayContainer).ngOnDestroy();
    });

    it('ao trocar de filtro durante a atualização, diz o resultado junto com o carregamento', async () => {
      await abrirCarregado();
      const anunciar = espiar();
      acao('Aprovar Cantina do Carlos').click();
      await estabilizar();
      patch('r1').flush({});
      await estabilizar();
      const antiga = pedidos();
      await clicar('Ativos');

      expect(antiga.lista.cancelled).toBe(true);
      expect(ditos(anunciar)).toEqual(['Cantina do Carlos aprovado. Carregando restaurantes…']);
      await responder(pedidos(), muitos(1), 1);
      // Repetido de propósito: uma resposta rápida cancelaria a frase anterior.
      expect(ditos(anunciar).at(-1)).toBe('Cantina do Carlos aprovado. Ativos: 1 restaurante.');
    });

    for (const [rotulo, status, confirmar, frase] of [
      ['Reativar Cantina do Carlos', 'BLOQUEADO', null, 'reativado'],
      ['Bloquear Cantina do Carlos', 'ATIVO', 'Bloquear', 'bloqueado'],
      ['Reprovar Cantina do Carlos', 'PENDENTE_APROVACAO', 'Reprovar', 'reprovado'],
    ] as const) {
      it(`anuncia "${frase}"`, async () => {
        await abrirCarregado([{ ...PENDENTES[0], status }]);
        const anunciar = espiar();
        acao(rotulo).click();
        await estabilizar();
        if (confirmar) {
          [...document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')]
            .find((b) => limpo(b) === confirmar)!
            .click();
          await estabilizar();
        }
        patch('r1').flush({});
        await estabilizar();
        await responder(pedidos(), []);

        expect(ditos(anunciar).at(-1)).toContain(`Cantina do Carlos ${frase}.`);
      });
    }

    it('anuncia a quantidade ao carregar, filtrar e mudar de página', async () => {
      const anunciar = espiar();
      await abrirCarregado(PENDENTES);
      expect(ditos(anunciar).at(-1)).toBe('Pendentes: 2 restaurantes.');

      await clicar('Ativos');
      await responder(pedidos(), muitos(20), 41);
      expect(ditos(anunciar).at(-1)).toBe('Ativos: 1 a 20 de 41 restaurantes.');

      await clicar('Próxima');
      await responder(pedidos(), muitos(20), 41);
      expect(ditos(anunciar).at(-1)).toBe('Ativos: 21 a 40 de 41 restaurantes.');

      await clicar('Bloqueados');
      await responder(pedidos(), [], 0);
      expect(ditos(anunciar).at(-1)).toBe('Nenhum restaurante bloqueado.');
    });

    it('anuncia o resultado da ação junto com a nova quantidade, uma vez só', async () => {
      await abrirCarregado();
      const anunciar = espiar();
      acao('Aprovar Cantina do Carlos').click();
      await estabilizar();
      patch('r1').flush({});
      await estabilizar();
      await responder(pedidos(), [PENDENTES[1]]);

      expect(ditos(anunciar)).toEqual(['Cantina do Carlos aprovado. Pendentes: 1 restaurante.']);
    });

    it('anuncia o resultado mesmo se a atualização falhar', async () => {
      await abrirCarregado();
      const anunciar = espiar();
      acao('Aprovar Cantina do Carlos').click();
      await estabilizar();
      patch('r1').flush({});
      await estabilizar();
      pedidos().lista.flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(ditos(anunciar)).toEqual(['Cantina do Carlos aprovado.']);
    });

    it('deixa a tabela alcançável pelo teclado', async () => {
      await abrirCarregado();
      const regiao = tela().querySelector('.rolagem')!;

      expect(regiao.getAttribute('tabindex')).toBe('0');
      expect(regiao.getAttribute('role')).toBe('region');
      expect(regiao.getAttribute('aria-label')).toBe('Tabela de restaurantes');
    });

    it('rola o controle focado para fora de trás do aviso', async () => {
      const rolar = vi.fn();
      HTMLElement.prototype.scrollIntoView = rolar;
      await abrirCarregado();
      acao('Aprovar Cantina do Carlos').focus();
      acao('Aprovar Cantina do Carlos').click();
      await estabilizar();
      patch('r1').flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(document.querySelector('.aviso-do-painel')).not.toBeNull();
      expect(rolar).toHaveBeenCalledWith({ block: 'nearest' });
      expect(rolar.mock.contexts[0]).toBe(acao('Aprovar Cantina do Carlos'));
    });
  });
});
