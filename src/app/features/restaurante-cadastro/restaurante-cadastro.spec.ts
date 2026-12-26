import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter } from '@angular/router';
import { RestauranteCadastro } from './restaurante-cadastro';

describe('Cadastro de restaurante', () => {
  let fixture: ComponentFixture<RestauranteCadastro>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(RestauranteCadastro);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function digitar(rotulo: string, valor: string) {
    const label = [...tela.querySelectorAll('mat-label')].find(
      (l) => l.textContent?.trim() === rotulo,
    );
    if (!label) throw new Error(`Campo não encontrado: ${rotulo}`);
    const input = label.closest('mat-form-field')!.querySelector('input')!;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
  }

  async function preencherEEnviar(complemento = '', trocas: Record<string, string> = {}) {
    digitar('Nome do responsável', '  Carlos Menezes ');
    digitar('Email', 'carlos@cantina.com.br');
    digitar('Senha', 'senhaforte1');
    digitar('Nome do restaurante', 'Cantina do Carlos');
    digitar('CNPJ', '11.222.333/0001-81');
    digitar('Taxa de entrega (R$)', '7,90');
    digitar('CEP', '60115-170');
    digitar('Logradouro', 'Avenida Dom Luís');
    digitar('Número', '500');
    digitar('Complemento (opcional)', complemento);
    digitar('Bairro', 'Meireles');
    digitar('Cidade', 'Fortaleza');
    for (const [rotulo, valor] of Object.entries(trocas)) digitar(rotulo, valor);
    const uf = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness);
    await uf.clickOptions({ text: 'CE' });
    tela.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();
  }

  const endereco = {
    logradouro: 'Avenida Dom Luís',
    numero: '500',
    bairro: 'Meireles',
    cidade: 'Fortaleza',
    uf: 'CE',
    cep: '60115-170',
  };

  it('envia o cadastro no formato do contrato, sem complemento vazio', async () => {
    await preencherEEnviar();

    const req = http.expectOne({ method: 'POST', url: '/api/v1/restaurantes' });
    expect(req.request.body).toStrictEqual({
      nomeResponsavel: 'Carlos Menezes',
      email: 'carlos@cantina.com.br',
      senha: 'senhaforte1',
      nomeRestaurante: 'Cantina do Carlos',
      cnpj: '11.222.333/0001-81',
      taxaEntrega: 7.9,
      endereco,
    });
  });

  it('envia o complemento quando preenchido', async () => {
    await preencherEEnviar(' Loja 2 ');

    const req = http.expectOne('/api/v1/restaurantes');
    expect(req.request.body.endereco).toStrictEqual({ ...endereco, complemento: 'Loja 2' });
  });

  it('troca o formulário pelo aviso de cadastro recebido após o 201', async () => {
    await preencherEEnviar();

    http
      .expectOne('/api/v1/restaurantes')
      .flush({ nome: 'Cantina do Carlos' }, { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    expect(tela.querySelector('form')).toBeNull();
    expect(tela.textContent).toContain('Cadastro recebido');
    expect(tela.textContent).toContain('Pendente de aprovação');
    expect(tela.textContent).toContain('A Cantina do Carlos foi cadastrada');
  });

  it('desabilita o botão durante o envio e o reabilita se a API falhar', async () => {
    await preencherEEnviar();
    const botao = tela.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(botao.getAttribute('aria-disabled')).toBe('true');

    http.expectOne('/api/v1/restaurantes').flush(null, { status: 500, statusText: 'Erro' });
    await fixture.whenStable();

    expect(botao.getAttribute('aria-disabled')).not.toBe('true');
  });

  function erroDe(rotulo: string): string | undefined {
    const label = [...tela.querySelectorAll('mat-label')].find(
      (l) => l.textContent?.trim() === rotulo,
    );
    return label!.closest('mat-form-field')!.querySelector('mat-error')?.textContent?.trim();
  }

  async function enviarSemPreencher() {
    tela.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();
  }

  async function corrigirEEnviar(rotulo: string, valor: string) {
    await preencherEEnviar('', { [rotulo]: valor });
  }

  it('marca os obrigatórios e não envia o formulário vazio', async () => {
    await enviarSemPreencher();

    http.expectNone('/api/v1/restaurantes');
    for (const rotulo of [
      'Nome do responsável',
      'Email',
      'Senha',
      'Nome do restaurante',
      'CNPJ',
      'Taxa de entrega (R$)',
      'CEP',
      'Logradouro',
      'Número',
      'Bairro',
      'Cidade',
    ]) {
      expect(erroDe(rotulo), rotulo).toBe('Campo obrigatório.');
    }
    expect(erroDe('UF')).toBe('Selecione a UF.');
    expect(erroDe('Complemento (opcional)')).toBeUndefined();
  });

  it.each([
    ['Nome do responsável', '   ', 'Campo obrigatório.'],
    ['Email', 'carlos@', 'Informe um email válido.'],
    ['Senha', '1234567', 'A senha deve ter de 8 a 72 caracteres.'],
    ['Senha', 'a'.repeat(73), 'A senha deve ter de 8 a 72 caracteres.'],
    ['CNPJ', '12.345.678/0001-90', 'CNPJ inválido.'],
    ['CNPJ', '11.111.111/1111-11', 'CNPJ inválido.'],
    ['CEP', '6011517', 'CEP inválido.'],
    ['Taxa de entrega (R$)', '-1', 'Informe um valor como 7,90.'],
    ['Taxa de entrega (R$)', '7,999', 'Informe um valor como 7,90.'],
    ['Taxa de entrega (R$)', '1.000', 'Informe um valor como 7,90.'],
    ['Taxa de entrega (R$)', '1.234', 'Informe um valor como 7,90.'],
    ['Taxa de entrega (R$)', 'abc', 'Informe um valor como 7,90.'],
    ['Taxa de entrega (R$)', '123456789', 'Informe um valor como 7,90.'],
  ])('%s = "%s" mostra o erro e não envia', async (rotulo, valor, mensagem) => {
    await corrigirEEnviar(rotulo, valor);

    http.expectNone('/api/v1/restaurantes');
    expect(erroDe(rotulo)).toBe(mensagem);
  });

  it.each([
    ['0', 0],
    ['7', 7],
    ['7,9', 7.9],
    ['7,90', 7.9],
    ['7.90', 7.9],
    ['1.234,56', 1234.56],
  ])('envia a taxa "%s" como %s', async (texto, valor) => {
    await corrigirEEnviar('Taxa de entrega (R$)', texto);

    expect(http.expectOne('/api/v1/restaurantes').request.body.taxaEntrega).toBe(valor);
  });

  function input(campo: string): HTMLInputElement {
    return tela.querySelector<HTMLInputElement>(`input[formcontrolname=${campo}]`)!;
  }

  it.each([
    ['cnpj', '11222333000181', '11.222.333/0001-81'],
    ['cnpj', ' 11.222.333/0001-81 ', '11.222.333/0001-81'],
    ['cnpj', '112223', '11.222.3'],
    ['cep', '60115170', '60115-170'],
    ['cep', '60115', '60115'],
  ])('formata %s "%s" como "%s"', async (campo, digitado, formatado) => {
    const alvo = input(campo);
    alvo.value = digitado;
    alvo.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(alvo.value).toBe(formatado);
  });

  it('mantém o cursor no lugar ao editar no meio do CNPJ', async () => {
    const alvo = input('cnpj');
    // "11.222.333/0001-81" depois de digitar um 9 logo após o "11"
    alvo.value = '119.222.333/0001-81';
    alvo.setSelectionRange(3, 3);
    alvo.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(alvo.value).toBe('11.922.233/3000-18');
    expect(alvo.selectionStart).toBe(4);
  });

  it('envia CNPJ e CEP já formatados', async () => {
    await preencherEEnviar('', { CNPJ: '11222333000181', CEP: '60115170' });

    const { body } = http.expectOne('/api/v1/restaurantes').request;
    expect(body.cnpj).toBe('11.222.333/0001-81');
    expect(body.endereco.cep).toBe('60115-170');
  });

  it.each([
    ['cnpj', '11.222.333/0001-81', 2, 3],
    ['cep', '60115-170', 5, 6],
  ])(
    'no %s, Delete pula o separador para apagar o próximo dígito',
    (campo, valor, antes, depois) => {
      const alvo = input(campo);
      alvo.value = valor;
      alvo.setSelectionRange(antes, antes);
      alvo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));

      expect(alvo.selectionStart).toBe(depois);
    },
  );

  describe('erros da API', () => {
    const GERAL = 'Não foi possível concluir o cadastro. Tente novamente.';

    async function responder(status: number, corpo: object | null) {
      await preencherEEnviar();
      http.expectOne('/api/v1/restaurantes').flush(corpo, { status, statusText: 'Erro' });
      await fixture.whenStable();
    }

    const aviso = () => tela.querySelector('[role=alert].erro-geral')?.textContent?.trim();
    const marcados = () =>
      [...tela.querySelectorAll('mat-error')].map((e) => e.textContent?.trim());

    it.each([
      ['CNPJ já cadastrado.', 'CNPJ', 'Este CNPJ já está cadastrado.'],
      ['Email já cadastrado.', 'Email', 'Este email já está cadastrado.'],
    ])('409 "%s" marca só o campo %s', async (detail, rotulo, mensagem) => {
      await responder(409, { detail });

      expect(erroDe(rotulo)).toBe(mensagem);
      expect(marcados()).toEqual([mensagem]);
      expect(aviso()).toBeUndefined();
    });

    it('400 com errors[] marca cada campo, inclusive os do endereço', async () => {
      await responder(400, {
        errors: [
          { campo: 'endereco.cep', mensagem: 'CEP não existe' },
          { campo: 'nomeResponsavel', mensagem: 'Nome recusado' },
          { campo: 'endereco.uf', mensagem: 'UF recusada' },
        ],
      });

      expect(erroDe('CEP')).toBe('CEP não existe');
      expect(erroDe('Nome do responsável')).toBe('Nome recusado');
      expect(erroDe('UF')).toBe('UF recusada');
      expect(aviso()).toBeUndefined();
    });

    it.each([
      [400, { errors: [{ campo: 'corpo', mensagem: 'Corpo ausente' }] }, 'Corpo ausente'],
      [400, { detail: 'O corpo não é um JSON válido.' }, 'O corpo não é um JSON válido.'],
      [400, null, GERAL],
      [409, { detail: 'Outro conflito.' }, GERAL],
      [500, { detail: 'stack interno' }, GERAL],
      [503, null, GERAL],
    ])('%s %j mostra o aviso geral sem marcar campos', async (status, corpo, texto) => {
      await responder(status, corpo);

      expect(aviso()).toBe(texto);
      expect(marcados()).toEqual([]);
    });

    it('avisa na falha de rede e mantém o que foi digitado', async () => {
      await preencherEEnviar();
      http.expectOne('/api/v1/restaurantes').error(new ProgressEvent('error'));
      await fixture.whenStable();

      expect(aviso()).toBe(GERAL);
      expect(input('senha').value).toBe('senhaforte1');
      expect(input('cnpj').value).toBe('11.222.333/0001-81');
    });

    it('não reenvia com o campo recusado; ao editar, o erro some e o envio volta', async () => {
      await responder(409, { detail: 'CNPJ já cadastrado.' });
      await enviarSemPreencher();
      http.expectNone('/api/v1/restaurantes');

      digitar('CNPJ', '45.723.174/0001-10');
      await enviarSemPreencher();

      expect(marcados()).toEqual([]);
      http.expectOne('/api/v1/restaurantes');
    });

    it('limpa o aviso geral ao reenviar', async () => {
      await responder(500, null);
      await enviarSemPreencher();

      expect(aviso()).toBeUndefined();
      http.expectOne('/api/v1/restaurantes');
    });

    it('não marca o campo que foi editado enquanto o envio estava em andamento', async () => {
      await preencherEEnviar();
      digitar('CNPJ', '45.723.174/0001-10');
      http
        .expectOne('/api/v1/restaurantes')
        .flush({ detail: 'CNPJ já cadastrado.' }, { status: 409, statusText: 'Conflito' });
      await fixture.whenStable();

      expect(marcados()).toEqual([]);
    });

    it.each([
      ['nomeResponsavel', 'Nome do responsável'],
      ['email', 'Email'],
      ['senha', 'Senha'],
      ['nomeRestaurante', 'Nome do restaurante'],
      ['cnpj', 'CNPJ'],
      ['taxaEntrega', 'Taxa de entrega (R$)'],
      ['endereco.cep', 'CEP'],
      ['endereco.logradouro', 'Logradouro'],
      ['endereco.numero', 'Número'],
      ['endereco.complemento', 'Complemento (opcional)'],
      ['endereco.bairro', 'Bairro'],
      ['endereco.cidade', 'Cidade'],
      ['endereco.uf', 'UF'],
    ])('400 em %s marca o campo %s', async (campo, rotulo) => {
      await responder(400, { errors: [{ campo, mensagem: 'Recusado' }] });

      expect(erroDe(rotulo)).toBe('Recusado');
      expect(aviso()).toBeUndefined();
    });
  });

  describe('foco', () => {
    const focado = () => document.activeElement?.getAttribute('formcontrolname');

    it('vai para o primeiro campo no envio vazio', async () => {
      await enviarSemPreencher();

      expect(focado()).toBe('nomeResponsavel');
    });

    it.each([
      ['CEP', '1', 'cep'],
      ['Cidade', '', 'cidade'],
    ])('vai para o campo %s quando só ele está inválido', async (rotulo, valor, campo) => {
      await preencherEEnviar('', { [rotulo]: valor });

      expect(focado()).toBe(campo);
    });

    it('vai para o campo recusado pela API', async () => {
      await preencherEEnviar();
      http
        .expectOne('/api/v1/restaurantes')
        .flush({ detail: 'CNPJ já cadastrado.' }, { status: 409, statusText: 'Conflito' });
      await fixture.whenStable();

      expect(focado()).toBe('cnpj');
    });

    it('vai para o título do cartão de sucesso, para ser anunciado', async () => {
      await preencherEEnviar();
      http
        .expectOne('/api/v1/restaurantes')
        .flush({ nome: 'Cantina' }, { status: 201, statusText: 'Created' });
      await fixture.whenStable();

      expect(document.activeElement?.textContent?.trim()).toBe('Cadastro recebido');
    });
  });

  describe('leitor de tela e teclado', () => {
    const botao = () => tela.querySelector<HTMLButtonElement>('button[type=submit]')!;

    it('mantém o botão focável durante o envio e após falha geral, sem enviar duas vezes', async () => {
      await preencherEEnviar();
      expect(botao().disabled).toBe(false);
      botao().click();

      http.expectOne('/api/v1/restaurantes').flush(null, { status: 500, statusText: 'Erro' });
      await fixture.whenStable();

      expect(botao().disabled).toBe(false);
    });

    it('anuncia como obrigatórios todos os campos, menos o complemento', () => {
      const campos = [...tela.querySelectorAll('[formcontrolname]')];
      const opcionais = campos
        .filter((c) => c.getAttribute('aria-required') !== 'true' && !c.hasAttribute('required'))
        .map((c) => c.getAttribute('formcontrolname'));

      expect(opcionais).toEqual(['complemento']);
      expect(tela.querySelector('.mat-mdc-form-field-required-marker')).toBeNull();
    });

    it('não tem no cabeçalho um segundo link que descarte o preenchimento', () => {
      expect(tela.querySelectorAll('header a')).toHaveLength(1);
    });

    it('descreve o título de sucesso com a situação e a explicação', async () => {
      await preencherEEnviar();
      http
        .expectOne('/api/v1/restaurantes')
        .flush({ nome: 'Cantina' }, { status: 201, statusText: 'Created' });
      await fixture.whenStable();

      const descricao = document
        .activeElement!.getAttribute('aria-describedby')!
        .split(' ')
        .map((id) => tela.querySelector('#' + id)!.textContent)
        .join(' ');
      expect(descricao).toContain('Pendente de aprovação');
      expect(descricao).toContain('A Cantina foi cadastrada');
    });
  });
});
