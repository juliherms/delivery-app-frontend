import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MAT_SELECT_CONFIG } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { ClienteApi } from '../../core/api/cliente-api';
import { EnderecoResponse } from '../../core/api/endereco.models';
import { CriarPedidoRequest, FormaPagamento } from '../../core/api/pedido.models';
import { ProblemDetails } from '../../core/api/problem-details';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { lembrarDestino } from '../../core/auth/destino';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { EnvioDoPedido, FalhaNoEnvio } from '../../core/pedido/envio-do-pedido';
import { frasesDosRetirados } from '../../core/sacola/retirados';
import { Sacola, subtotalDoItem, totais } from '../../core/sacola/sacola';
import { ItensDoPedido } from '../../shared/compra/itens-do-pedido';
import { focarPrimeiroErro, mensagemDeErro } from '../../shared/cadastro/formulario';
import { CamposEndereco } from '../../shared/endereco/campos-endereco';
import {
  CAMPOS_DE_ENDERECO,
  controlesDeEndereco,
  montarEndereco,
} from '../../shared/endereco/endereco';
import { Mascara } from '../../shared/mascara';
import { formatarReais, lerValor } from '../../shared/moeda';
import { sessaoNoTopo } from '../../shared/topo/sessao-no-topo';
import { Cabecalho } from '../../shared/cabecalho/cabecalho';
import * as v from '../../shared/validadores';

/** O que a API alegou, sem os códigos internos que não dizem nada ao cliente. */
function motivoDaRecusa({ error }: HttpErrorResponse): string {
  const corpo = error as ProblemDetails | null;
  const frases = corpo?.errors?.map((e) => e.mensagem) ?? (corpo?.detail ? [corpo.detail] : []);
  const temCodigo = frases.some((f) => /\b[0-9a-f]{8}-[0-9a-f-]{27}\b|\bproduto\b/i.test(f));
  if (temCodigo) return 'Confira a sacola e tente de novo.';
  return frases.map((f) => f.replace(/\.?$/, '.')).join(' ');
}

/** Caminho do campo na API → campo da tela. */
const CAMPOS: Record<string, string> = {
  trocoPara: 'troco',
  'cartao.numero': 'numeroDoCartao',
  'cartao.validade': 'validade',
  'cartao.cvv': 'cvv',
  'cartao.titular': 'titular',
  ...Object.fromEntries(
    Object.entries(CAMPOS_DE_ENDERECO).map(([naApi, naTela]) => [
      naApi.replace('endereco.', 'enderecoEntrega.'),
      naTela,
    ]),
  ),
};

/** Onde o cliente escolhe como pagar e confirma o pedido. */
@Component({
  selector: 'app-pagamento',
  imports: [
    CamposEndereco,
    ItensDoPedido,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    Mascara,
    ReactiveFormsModule,
    RouterLink,
    Cabecalho,
  ],
  templateUrl: './pagamento.html',
  styleUrl: './pagamento.scss',
  providers: [
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: { hideRequiredMarker: true, subscriptSizing: 'dynamic' },
    },
    // A lista de UF abre fora da tela: a classe leva a identidade até lá.
    { provide: MAT_SELECT_CONFIG, useValue: { overlayPanelClass: 'painel-marca' } },
  ],
})
export class Pagamento {
  private readonly api = inject(RestauranteApi);
  private readonly sacola = inject(Sacola);
  private readonly clienteApi = inject(ClienteApi);
  private readonly envio = inject(EnvioDoPedido);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly topo = sessaoNoTopo();

  /** `null` enquanto o cardápio não respondeu. */
  protected readonly aberto = signal<boolean | null>(null);
  protected readonly falhou = signal(false);
  protected readonly retirados = signal('');
  protected readonly descartada = signal(false);
  private consulta?: Subscription;
  private consultado?: string;
  private saiu = false;
  private esvaziadaPelaConsulta = false;

  /** `undefined` enquanto o cadastro não respondeu; `null` se ele falhou. */
  protected readonly endereco = signal<EnderecoResponse | null | undefined>(undefined);
  protected readonly enviando = computed(() => !!this.envio.emCurso());
  private pedidoCriado = false;
  private readonly falhaNoEnvio = signal<FalhaNoEnvio | null>(null);

  /** O pedido talvez exista, e a conferência falhou: só conferindo de novo se libera o envio. */
  protected readonly incerto = computed(() => {
    const codigo = this.sacola.atual()?.restaurante.codigo;
    return !!codigo && this.envio.incerto(codigo);
  });

  /** O aviso do topo sobre o envio. */
  protected readonly avisoDoEnvio = computed(() => {
    if (this.incerto()) return 'Não sabemos se o pedido foi registrado.';
    const falha = this.falhaNoEnvio();
    if (falha?.tipo === 'nao-criado') return 'Não foi possível enviar o pedido. Tente de novo.';
    if (falha?.tipo === 'cartao-recusado') {
      return 'Pagamento recusado. Tente outro cartão ou outra forma de pagamento.';
    }
    if (falha?.tipo !== 'recusado') return null;
    const motivo = this.retirados() || motivoDaRecusa(falha.erro);
    return ['Não foi possível enviar o pedido.', motivo, 'Nada foi cobrado nem registrado.']
      .filter(Boolean)
      .join(' ');
  });

  /** Numa recusa, os retirados já vão no aviso do topo. */
  protected readonly retiradosNoAviso = computed(() => this.falhaNoEnvio()?.tipo === 'recusado');

  protected readonly form = inject(NonNullableFormBuilder).group({
    troco: ['', (controle: AbstractControl<string>) => this.validarTroco(controle.value)],
    semTroco: false,
    forma: 'DINHEIRO' as FormaPagamento,
    numeroDoCartao: [{ value: '', disabled: true }, v.numeroDoCartao],
    validade: [{ value: '', disabled: true }, v.validadeDoCartao],
    cvv: [{ value: '', disabled: true }, v.cvv],
    titular: [{ value: '', disabled: true }, v.obrigatorio],
    destino: 'CADASTRO' as 'CADASTRO' | 'OUTRO',
    ...controlesDeEndereco(),
  });

  private readonly codigo = computed(() => this.sacola.atual()?.restaurante.codigo);

  protected readonly resumo = computed(() => {
    const sacola = this.sacola.atual();
    if (!sacola) return null;
    const { subtotal, total } = totais(sacola);
    return {
      restaurante: sacola.restaurante,
      itens: sacola.itens.map((i) => ({ ...i, valor: formatarReais(subtotalDoItem(i)) })),
      subtotal: formatarReais(subtotal),
      taxa: formatarReais(sacola.restaurante.taxaEntrega),
      total: formatarReais(total),
    };
  });

  constructor() {
    // O que foi acionado para chegar aqui já não existe: o foco começa no título. Na página
    // recém-aberta nada se perdeu, e o contorno no título sobraria.
    if (inject(Router).navigated) {
      afterNextRender(() => this.tela.querySelector('h1')!.focus());
    }
    const sessao = inject(Sessao);
    const usuario = sessao.atual();
    if (usuario) vigiarVencimento(usuario.venceEm);
    // Se a sessão acabar aqui (e não por um "Sair"), o login devolve a pessoa a esta tela.
    this.destroyRef.onDestroy(() => {
      // Com o pedido já criado, o destino é ele, e não esta tela.
      if (!this.saiu && !this.pedidoCriado && !sessao.atual()) lembrarDestino('/pagamento');
    });

    effect(() => {
      const codigo = this.codigo();
      // Lido fora do `untracked`: se o envio falhar com a sacola já vazia, isto roda de novo.
      const enviando = this.enviando();
      untracked(() => {
        if (codigo) {
          if (codigo !== this.consultado) this.consultar(codigo);
        } else if (
          !this.esvaziadaPelaConsulta &&
          !this.descartada() &&
          !enviando &&
          !this.pedidoCriado
        ) {
          // Esvaziada por fora (outra aba): não há o que pagar.
          void this.router.navigate(['/']);
        }
      });
    });

    // Quem voltou durante um envio acompanha a resposta dele.
    const emCurso = this.envio.emCurso();
    if (emCurso) this.acompanhar(emCurso);

    // Com o total novo, o troco que servia pode não servir mais.
    effect(() => {
      this.resumo();
      untracked(() => this.form.controls.troco.updateValueAndValidity());
    });
    // Os campos de outro endereço só valem quando ele é o escolhido.
    const camposDoEndereco = Object.keys(controlesDeEndereco()).map((campo) =>
      this.form.get(campo)!,
    );
    for (const campo of camposDoEndereco) campo.disable();
    // Cada forma tem os seus campos: os das outras não bloqueiam o envio.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const { forma, semTroco, destino } = this.form.getRawValue();
      const { troco, numeroDoCartao, validade, cvv, titular } = this.form.controls;
      const habilitar = (controle: AbstractControl, sim: boolean) => {
        if (sim === controle.enabled) return;
        if (sim) controle.enable();
        else controle.disable();
      };
      habilitar(troco, forma === 'DINHEIRO' && !semTroco);
      for (const campo of [numeroDoCartao, validade, cvv, titular]) {
        habilitar(campo, forma === 'CARTAO_CREDITO');
      }
      for (const campo of camposDoEndereco) habilitar(campo, destino === 'OUTRO');
    });

    // Sem isto, um reenvio depois de voltar iria para o endereço do cadastro.
    const codigo = this.sacola.atual()?.restaurante.codigo;
    const entrega = codigo && this.envio.enderecoPendente(codigo);
    if (entrega) this.form.patchValue({ destino: 'OUTRO', ...entrega });

    if (this.topo.perfil() === 'Cliente') this.carregarEndereco();
  }

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo]);
  }

  protected tentarEndereco(): void {
    this.tela.querySelector('h1')!.focus();
    this.carregarEndereco();
  }

  protected conferirDeNovo(): void {
    if (this.enviando()) return;
    this.anunciar('Conferindo se o pedido foi registrado…');
    this.acompanhar(this.envio.conferir());
  }

  protected confirmar(): void {
    const sacola = this.sacola.atual();
    if (this.enviando() || this.incerto()) return;
    if (!sacola || !this.aberto() || !this.endereco()) return;
    this.falhaNoEnvio.set(null);
    // Um aviso antigo de retirada não pode se passar pelo motivo de uma nova recusa.
    this.retirados.set('');
    if (this.form.invalid) return focarPrimeiroErro(this.tela, this.form);
    this.anunciar('Enviando o pedido…');

    const valores = this.form.getRawValue();
    const { troco, semTroco, forma, numeroDoCartao, validade, cvv, titular, destino } = valores;
    const request: CriarPedidoRequest = {
      restauranteCodigo: sacola.restaurante.codigo,
      formaPagamento: forma,
      itens: sacola.itens.map(({ codigo, quantidade, observacao }) => ({
        produtoCodigo: codigo,
        quantidade,
        ...(observacao.trim() && { observacao: observacao.trim() }),
      })),
      ...(forma === 'DINHEIRO' && !semTroco && { trocoPara: lerValor(troco)! }),
      ...(destino === 'OUTRO' && { enderecoEntrega: montarEndereco(valores) }),
      ...(forma === 'CARTAO_CREDITO' && {
        cartao: {
          numero: numeroDoCartao.replace(/ /g, ''),
          validade: validade.trim(),
          cvv: cvv.trim(),
          titular: titular.trim(),
        },
      }),
    };
    this.acompanhar(this.envio.enviar(request, totais(sacola).total));
  }

  private acompanhar(envio: Observable<{ codigo: string }>): void {
    envio.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (pedido) => {
        this.pedidoCriado = true;
        void this.router.navigate(['/pedidos', pedido.codigo]);
      },
      error: (falha: FalhaNoEnvio) => this.aoFalhar(falha),
    });
  }

  private aoFalhar(falha: FalhaNoEnvio): void {
    if (falha.tipo !== 'recusado') return this.avisar(falha);
    const { status, error } = falha.erro;
    // No 401 o interceptor já encerra a sessão e leva ao login.
    if (status === 401) return;
    const erros = (error as ProblemDetails | null)?.errors ?? [];
    // Campo que não está na tela (de outra forma ou endereço): o aviso vai para o topo.
    const nosCampos = erros.flatMap(({ campo, mensagem }) => {
      const controle = this.form.get(CAMPOS[campo] ?? '');
      return controle?.enabled ? [{ controle, mensagem }] : [];
    });
    if (status === 400 && nosCampos.length) {
      for (const { controle, mensagem } of nosCampos) {
        controle.setErrors({ mensagem });
        controle.markAsTouched();
      }
      return focarPrimeiroErro(this.tela, this.form);
    }
    const codigo = this.sacola.atual()?.restaurante.codigo;
    // Recusa sobre o que está na tela (produto, restaurante, preço): o cardápio diz o que mudou.
    if ((status === 404 || status === 422) && codigo) {
      return this.consultar(codigo, () => {
        // Com o total novo, o troco pode ter ficado menor.
        this.form.controls.troco.markAsTouched();
        this.avisar(falha);
      });
    }
    this.avisar(falha);
  }

  /** O aviso fica no topo, e o botão acionado, no fim: sem o foco ele passa despercebido. */
  private avisar(falha: FalhaNoEnvio): void {
    this.falhaNoEnvio.set(falha);
    afterNextRender(() => this.tela.querySelector<HTMLElement>('.erro-geral')?.focus(), {
      injector: this.injector,
    });
  }

  private validarTroco(texto: string) {
    const total = this.sacola.atual() && totais(this.sacola.atual()!).total;
    if (!texto.trim()) return { mensagem: 'Informe o valor ou marque "Não preciso de troco".' };
    const valor = lerValor(texto);
    if (valor === null) return { mensagem: 'Informe um valor como 100,00.' };
    return total && valor < total
      ? { mensagem: `Precisa ser igual ou maior que o total (${formatarReais(total)}).` }
      : null;
  }

  private carregarEndereco(): void {
    this.endereco.set(undefined);
    this.clienteApi
      .meusDados()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cliente) => this.endereco.set(cliente.enderecos[0] ?? null),
        error: () => this.endereco.set(null),
      });
  }

  protected sair(): void {
    this.saiu = true;
    this.topo.sair();
    void this.router.navigate(['/']);
  }

  protected tentarNovamente(): void {
    // O botão some ao ser acionado.
    this.tela.querySelector('h1')!.focus();
    this.consultar(this.codigo()!);
  }

  /** `depois`, se dado, é quem conta o que mudou: a consulta então não anuncia nada. */
  private consultar(codigo: string, depois?: () => void): void {
    this.consultado = codigo;
    this.aberto.set(null);
    this.falhou.set(false);
    this.retirados.set('');
    this.descartada.set(false);
    this.esvaziadaPelaConsulta = false;
    this.consulta?.unsubscribe();
    // Ao entregador só se diz que falta uma conta de cliente.
    if (this.topo.perfil() !== 'Cliente') return;
    this.anunciar(depois ? '' : 'Carregando…');
    this.consulta = this.api
      .cardapioPublico(codigo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ restaurante, categorias }) => {
          const produtos = categorias.flatMap((c) => c.produtos);
          this.retirados.set(frasesDosRetirados(this.sacola.atualizar(restaurante, produtos)));
          this.esvaziadaPelaConsulta = !this.sacola.atual();
          this.aberto.set(restaurante.aberto);
          // Sem sacola, a tela não mostra o aviso de fechado: não há o que pedir.
          const fechado =
            restaurante.aberto || !this.sacola.atual()
              ? ''
              : 'O restaurante está fechado agora. Não é possível pedir.';
          // Vazio, só cancela o "Carregando" que ainda não tenha sido dito.
          if (depois) depois();
          else this.anunciar([this.retirados(), fechado].filter(Boolean).join(' '));
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 404) {
            this.falhou.set(true);
            if (depois) return depois();
            return this.anunciar('');
          }
          this.descartada.set(true);
          this.sacola.descartar(codigo);
          depois?.();
          // O aviso do topo não fala da sacola: isto é dito mesmo na reconsulta.
          this.anunciar('A sacola que era deste restaurante foi descartada.');
        },
      });
  }

  private anunciar(frase: string): void {
    void this.anunciador.announce(frase);
  }
}
