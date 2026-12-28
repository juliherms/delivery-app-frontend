import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { lembrarDestino } from '../../core/auth/destino';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { frasesDosRetirados } from '../../core/sacola/retirados';
import { Sacola, subtotalDoItem, totais } from '../../core/sacola/sacola';
import { formatarReais } from '../../shared/moeda';
import { sessaoNoTopo } from '../../shared/topo/sessao-no-topo';
import { Topo } from '../../shared/topo/topo';

/** Provisória: o resumo do que se vai pedir. O checkout tem plano próprio. */
@Component({
  selector: 'app-pagamento',
  imports: [MatButtonModule, RouterLink, Topo],
  templateUrl: './pagamento.html',
  styleUrl: './pagamento.scss',
})
export class Pagamento {
  private readonly api = inject(RestauranteApi);
  private readonly sacola = inject(Sacola);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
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
    const sessao = inject(Sessao);
    const usuario = sessao.atual();
    if (usuario) vigiarVencimento(usuario.venceEm);
    // Se a sessão acabar aqui (e não por um "Sair"), o login devolve a pessoa a esta tela.
    this.destroyRef.onDestroy(() => {
      if (!this.saiu && !sessao.atual()) lembrarDestino('/pagamento');
    });

    effect(() => {
      const codigo = this.codigo();
      untracked(() => {
        if (codigo) {
          if (codigo !== this.consultado) this.consultar(codigo);
        } else if (!this.esvaziadaPelaConsulta && !this.descartada()) {
          // Esvaziada por fora (outra aba): não há o que pagar.
          void this.router.navigate(['/']);
        }
      });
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

  private consultar(codigo: string): void {
    this.consultado = codigo;
    this.aberto.set(null);
    this.falhou.set(false);
    this.retirados.set('');
    this.descartada.set(false);
    this.esvaziadaPelaConsulta = false;
    this.consulta?.unsubscribe();
    // Ao entregador só se diz que falta uma conta de cliente.
    if (this.topo.perfil() !== 'Cliente') return;
    this.anunciar('Carregando…');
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
          this.anunciar([this.retirados(), fechado].filter(Boolean).join(' '));
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 404) {
            this.anunciar('');
            return this.falhou.set(true);
          }
          this.anunciar('A sacola que era deste restaurante foi descartada.');
          this.descartada.set(true);
          this.sacola.descartar(codigo);
        },
      });
  }

  private anunciar(frase: string): void {
    void this.anunciador.announce(frase);
  }
}
