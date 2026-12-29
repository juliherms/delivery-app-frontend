import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { map } from 'rxjs';
import { Sacola, totais } from '../../core/sacola/sacola';
import { formatarReais } from '../../shared/moeda';
import { contagemDeItens } from './anuncios';
import { BarraDaSacola } from './barra-da-sacola';
import { PainelDaSacola } from './painel-da-sacola';
import { SacolaDaJanela, SacolaNaJanela } from './sacola-na-janela';

/** Abaixo de 58rem; o mesmo corte está nos estilos do cardápio e do painel. */
const ESTREITA = '(max-width: 57.99rem)';

/**
 * A sacola ao lado do cardápio; na tela estreita, com itens deste restaurante, uma barra que a
 * abre por cima.
 */
@Component({
  selector: 'app-sacola-do-cardapio',
  imports: [BarraDaSacola, PainelDaSacola],
  templateUrl: './sacola-do-cardapio.html',
  styleUrl: './sacola-do-cardapio.scss',
})
export class SacolaDoCardapio {
  readonly codigo = input.required<string>();
  readonly aberto = input.required<boolean>();
  /** A sacola deixou de ter itens com a janela aberta: a tela decide onde fica o foco. */
  readonly esvaziada = output<void>();

  private readonly sacola = inject(Sacola);
  private readonly dialogos = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private janela?: MatDialogRef<SacolaNaJanela>;
  private readonly painel = viewChild(PainelDaSacola);
  private comBarra = false;

  private readonly estreita = toSignal(
    inject(BreakpointObserver)
      .observe(ESTREITA)
      .pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );

  private readonly minha = computed(() => {
    const sacola = this.sacola.atual();
    return sacola?.restaurante.codigo === this.codigo() ? sacola : null;
  });

  protected readonly barra = computed(() => {
    const sacola = this.minha();
    if (!sacola || !this.estreita()) return null;
    const unidades = sacola.itens.reduce((soma, i) => soma + i.quantidade, 0);
    return {
      unidades,
      contagem: contagemDeItens(unidades),
      total: formatarReais(totais(sacola).total),
    };
  });

  constructor() {
    effect(() => {
      const comBarra = !!this.barra();
      if (!comBarra) this.janela?.close();
      if (comBarra === this.comBarra) return;
      this.comBarra = comBarra;
      // Girar o aparelho ou dar zoom troca painel e barra: o foco não pode sumir junto.
      if (untracked(() => this.temOFoco()))
        this.focar(comBarra ? 'app-barra-da-sacola button' : 'h2');
    });
    this.destroyRef.onDestroy(() => this.janela?.close());
  }

  protected abrir(): void {
    const data: SacolaDaJanela = { codigo: this.codigo(), aberto: this.aberto() };
    this.janela = this.dialogos.open(SacolaNaJanela, {
      data,
      ariaLabel: 'Sua sacola',
      autoFocus: '.fechar',
      width: '100vw',
      maxWidth: '100vw',
      maxHeight: '92dvh',
      position: { bottom: '0' },
      panelClass: 'janela-sacola',
    });
    this.janela
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.janela = undefined;
        if (!this.minha()) this.esvaziada.emit();
        // Alargada a tela, a barra que receberia o foco de volta não existe mais.
        else if (!this.estreita()) this.focar('h2');
      });
  }

  /** O foco está no que vai ser trocado, ou na pergunta que o painel abriu. */
  private temOFoco(): boolean {
    return this.tela.contains(document.activeElement) || !!this.painel()?.perguntando();
  }

  private focar(alvo: string): void {
    afterNextRender(() => this.tela.querySelector<HTMLElement>(alvo)?.focus(), {
      injector: this.injector,
    });
  }
}
