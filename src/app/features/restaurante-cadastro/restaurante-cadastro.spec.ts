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

  async function preencherEEnviar(complemento = '') {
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
    expect(botao.disabled).toBe(true);

    http.expectOne('/api/v1/restaurantes').flush(null, { status: 500, statusText: 'Erro' });
    await fixture.whenStable();

    expect(botao.disabled).toBe(false);
  });
});
