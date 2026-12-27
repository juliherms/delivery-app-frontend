import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleChange, MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { Observable, Subject, takeUntil } from 'rxjs';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { RestauranteResponse } from '../../core/api/restaurante.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { linhasDoEndereco } from '../../shared/endereco/endereco';
import { formatarCnpj } from '../../shared/mascara';

const SITUACOES: Record<
  RestauranteResponse['status'],
  { selo: string; aviso: string; abertura: string }
> = {
  PENDENTE_APROVACAO: {
    selo: 'Pendente de aprovação',
    aviso:
      'O Admin ainda não aprovou seu restaurante. Monte categorias e produtos à vontade; ele aparece para os clientes depois da aprovação.',
    abertura: 'Só é possível abrir depois da aprovação.',
  },
  ATIVO: {
    selo: 'Ativo',
    aviso:
      'Seu restaurante aparece na lista pública. Abra quando estiver pronto para receber pedidos.',
    abertura:
      'Aberto: clientes podem pedir. Fechado: o cardápio continua visível, mas sem pedidos novos.',
  },
  BLOQUEADO: {
    selo: 'Bloqueado',
    aviso:
      'O Admin bloqueou seu restaurante e ele foi fechado. Pedidos já recebidos continuam: você pode aceitar, preparar e marcar como pronto.',
    abertura: 'Restaurante bloqueado não pode abrir. Quando reativado, ele volta fechado.',
  },
};

const FALHA_AO_ALTERAR = 'Não foi possível alterar. Tente novamente.';

const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

@Component({
  selector: 'app-meu-restaurante',
  imports: [RouterLink, MatButtonModule, MatSlideToggleModule],
  templateUrl: './meu-restaurante.html',
  styleUrl: './meu-restaurante.scss',
})
export class MeuRestaurante {
  private readonly api = inject(RestauranteApi);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly restaurante = signal<RestauranteResponse | null>(null);
  protected readonly falhou = signal(false);
  /** A posição que a pessoa escolheu, enquanto a API não responde. */
  private readonly pedida = signal<boolean | null>(null);
  private readonly enviando = computed(() => this.pedida() !== null);
  protected readonly avisoDaAbertura = signal<string | null>(null);
  protected readonly aberto = computed(() => this.restaurante()?.aberto ?? false);
  protected readonly chave = computed(() => this.pedida() ?? this.aberto());

  /** `null` enquanto a contagem não chega, ou se ela falhar. */
  private readonly pedidos = signal<number | null>(null);
  private readonly categorias = signal<number | null>(null);
  private readonly produtos = signal<number | null>(null);
  /** Encerra as contagens da tentativa anterior, que chegariam atrasadas. */
  private readonly novaContagem = new Subject<void>();

  protected readonly numeros = computed(() => {
    const [pedidos, categorias, produtos] = [this.pedidos(), this.categorias(), this.produtos()];
    return [
      {
        valor: `${pedidos ?? '–'}`,
        legenda: `${pedidos === 1 ? 'pedido' : 'pedidos'} aguardando aceite`,
      },
      {
        valor: `${categorias ?? '–'} · ${produtos ?? '–'}`,
        legenda: `${categorias === 1 ? 'categoria' : 'categorias'} · ${produtos === 1 ? 'produto' : 'produtos'} no cardápio`,
      },
    ];
  });

  protected readonly dados = computed(() => {
    const r = this.restaurante();
    if (!r) return null;
    const { rua, local } = linhasDoEndereco(r.endereco);
    return {
      nome: r.nome,
      situacao: r.status,
      ...SITUACOES[r.status],
      cnpj: formatarCnpj(r.cnpj),
      taxaEntrega: REAIS.format(r.taxaEntrega),
      endereco: `${rua} · ${local}`,
      responsavel: r.emailResponsavel,
    };
  });

  constructor() {
    const usuario = this.sessao.atual();
    if (usuario) vigiarVencimento(usuario.venceEm);
    this.carregar();
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.carregar();
  }

  private carregar(): void {
    this.falhou.set(false);
    void this.anunciador.announce('Carregando seu restaurante…', 1000);
    this.api
      .meuRestaurante()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (restaurante) => this.restaurante.set(restaurante),
        // No 401 o interceptor já encerra a sessão e leva ao login.
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 401) this.falhou.set(true);
        },
      });
    this.novaContagem.next();
    this.contar(this.api.pedidosAguardandoAceite(), this.pedidos);
    this.contar(this.api.totalDeCategorias(), this.categorias);
    this.contar(this.api.totalDeProdutos(), this.produtos);
  }

  /** Cada contagem vem por conta própria: a falha de uma não derruba o resto da tela. */
  private contar(total: Observable<number>, destino: WritableSignal<number | null>): void {
    total.pipe(takeUntil(this.novaContagem), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (valor) => destino.set(valor),
      // Fica o traço; o 401 é do interceptor.
      error: () => destino.set(null),
    });
  }

  protected alterarAbertura({ checked, source }: MatSlideToggleChange): void {
    // Com um envio em curso, a chave continua mostrando o que já foi pedido.
    if (this.enviando()) {
      source.checked = this.chave();
      return;
    }
    this.pedida.set(checked);
    this.avisoDaAbertura.set(null);
    this.api
      .alterarAbertura(checked)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (restaurante) => {
          this.concluirAbertura(restaurante);
          // O rótulo ao lado da chave muda sozinho, e o leitor de tela não o acompanha.
          void this.anunciador.announce(
            restaurante.aberto ? 'Restaurante aberto.' : 'Restaurante fechado.',
            1000,
          );
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 422) return this.recarregarDepoisDeRecusa();
          // No 401 o interceptor já encerra a sessão e leva ao login.
          if (erro.status !== 401) this.concluirAbertura(null, FALHA_AO_ALTERAR);
        },
      });
  }

  /** A API recusou porque a situação mudou no servidor: a tela precisa mostrar a atual. */
  private recarregarDepoisDeRecusa(): void {
    this.api
      .meuRestaurante()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (restaurante) =>
          this.concluirAbertura(restaurante, 'Seu restaurante não pode abrir agora.'),
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 401) this.concluirAbertura(null, FALHA_AO_ALTERAR);
        },
      });
  }

  private concluirAbertura(
    restaurante: RestauranteResponse | null,
    aviso: string | null = null,
  ): void {
    if (restaurante) this.restaurante.set(restaurante);
    this.pedida.set(null);
    this.avisoDaAbertura.set(aviso);
  }

  protected sair(): void {
    this.sessao.encerrar();
    void this.router.navigate(['/entrar']);
  }
}
