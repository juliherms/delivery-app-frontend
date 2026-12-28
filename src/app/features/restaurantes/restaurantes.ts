import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ClienteApi } from '../../core/api/cliente-api';
import { Pagina } from '../../core/api/pagina.models';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { RestauranteResumo } from '../../core/api/restaurante.models';
import { Sessao } from '../../core/auth/sessao';
import { formatarReais } from '../../shared/moeda';
import { Topo } from '../../shared/topo/topo';

const POR_PAGINA = 20;
/** Teto para um `pagina` absurdo no endereço não estourar o inteiro do backend. */
const MAIOR_PAGINA = 1_000_000;

/** As cores de fundo da inicial, no estilo por `data-cor`. */
const CORES = 6;

/** A mesma para o mesmo nome, em qualquer busca ou página. */
function corDe(nome: string): number {
  return [...nome].reduce((soma, letra) => soma + letra.codePointAt(0)!, 0) % CORES;
}

interface Busca {
  nome: string;
  cidade: string;
  /** A partir de 1, como no endereço. */
  pagina: number;
}

function lerBusca(parametros: ParamMap): Busca {
  const texto = parametros.get('pagina') ?? '';
  const pagina = /^\d+$/.test(texto) ? Number(texto) : 1;
  return {
    nome: parametros.get('nome')?.trim() ?? '',
    cidade: parametros.get('cidade')?.trim() ?? '',
    pagina: Math.min(Math.max(pagina, 1), MAIOR_PAGINA),
  };
}

/** Fora do endereço o que é o padrão, para `/` continuar sendo a lista toda. */
function noEndereco({ nome, cidade, pagina }: Busca) {
  return { nome: nome || null, cidade: cidade || null, pagina: pagina > 1 ? pagina : null };
}

/** A página inicial: os restaurantes, sem exigir conta. */
@Component({
  selector: 'app-restaurantes',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule, Topo],
  templateUrl: './restaurantes.html',
  styleUrl: './restaurantes.scss',
})
export class Restaurantes {
  private readonly api = inject(RestauranteApi);
  private readonly sessao = inject(Sessao);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  // Sessão vencida vale como visitante: a lista é pública e não manda ninguém para o login.
  protected readonly perfil = signal(this.sessao.atual()?.perfil ?? null);
  protected readonly nome = signal('Cliente');

  protected readonly form = inject(NonNullableFormBuilder).group({ nome: '', cidade: '' });
  protected readonly porPagina = POR_PAGINA;

  private readonly pagina = signal<Pagina<RestauranteResumo> | null>(null);
  protected readonly carregando = signal(false);
  protected readonly falhou = signal(false);
  private busca: Busca = { nome: '', cidade: '', pagina: 1 };
  private consulta?: Subscription;
  /** A próxima mudança de endereço é só de página. */
  private soPagina = false;
  /** A próxima consulta só corrige a página: o carregamento já foi anunciado. */
  private corrigindo = false;
  private consultaDoNome?: Subscription;

  protected readonly cartoes = computed(() =>
    this.pagina()?.content.map((r) => ({
      codigo: r.codigo,
      nome: r.nome,
      inicial: r.nome.trim().charAt(0).toUpperCase(),
      cor: corDe(r.nome),
      local: `${r.cidade}/${r.uf} · Entrega ${formatarReais(r.taxaEntrega)}`,
      aberto: r.aberto,
    })),
  );

  protected readonly total = computed(() => {
    const total = this.pagina()?.totalElements ?? 0;
    return total === 1 ? '1 restaurante encontrado' : `${total} restaurantes encontrados`;
  });

  /** A busca que trouxe o que está na tela. */
  private readonly mostrada = signal<Busca>(this.busca);

  protected readonly vazio = computed(() =>
    this.mostrada().nome || this.mostrada().cidade
      ? 'Nenhum restaurante encontrado.'
      : 'Nenhum restaurante disponível no momento.',
  );

  protected readonly rodape = computed(() => {
    const p = this.pagina();
    if (!p?.content.length) return null;
    const inicio = p.page * p.size + 1;
    const fim = inicio + p.content.length - 1;
    return {
      intervalo: `${inicio}–${fim} de ${p.totalElements}`,
      temAnterior: p.page > 0,
      temProxima: fim < p.totalElements,
    };
  });

  constructor() {
    // O endereço manda: abrir um link, voltar e avançar passam todos por aqui.
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      this.busca = lerBusca(parametros);
      const { nome, cidade } = this.busca;
      // Trocar de página não apaga o que está sendo digitado.
      if (!this.soPagina) this.form.setValue({ nome, cidade });
      this.soPagina = false;
      this.buscar();
    });
    if (this.perfil() === 'Cliente') {
      // Só o nome do menu: se falhar, fica o genérico (o 401 o interceptor trata).
      this.consultaDoNome = inject(ClienteApi)
        .meusDados()
        .pipe(takeUntilDestroyed())
        .subscribe({ next: (cliente) => this.nome.set(cliente.nome), error: () => undefined });
    }
  }

  protected enviar(): void {
    const { nome, cidade } = this.form.getRawValue();
    const nova = { nome: nome.trim(), cidade: cidade.trim(), pagina: 1 };
    this.form.setValue({ nome: nova.nome, cidade: nova.cidade });
    const atual = this.busca;
    // O endereço não mudaria, e nada seria consultado.
    if (nova.nome === atual.nome && nova.cidade === atual.cidade && atual.pagina === 1) {
      this.buscar();
    } else {
      void this.irPara(nova);
    }
  }

  protected mudarDePagina(passo: -1 | 1): void {
    const rodape = this.rodape();
    if (this.carregando() || !rodape) return;
    if (passo < 0 ? rodape.temAnterior : rodape.temProxima) {
      this.soPagina = true;
      void this.irPara({ ...this.busca, pagina: this.busca.pagina + passo });
    }
  }

  private irPara(busca: Busca, { replaceUrl = false } = {}): Promise<boolean> {
    return this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: noEndereco(busca),
      replaceUrl,
    });
  }

  protected sair(): void {
    // Um 401 atrasado dessa consulta levaria ao login quem acabou de sair.
    this.consultaDoNome?.unsubscribe();
    this.sessao.encerrar();
    this.perfil.set(null);
    // O botão (ou o menu) some com a sessão, levando o foco.
    this.reporFoco({ mesmoForaDaTela: true });
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.buscar();
  }

  private buscar(): void {
    const busca = this.busca;
    this.falhou.set(false);
    this.carregando.set(true);
    // A resposta de uma busca anterior não pode substituir a da atual.
    this.consulta?.unsubscribe();
    if (!this.corrigindo) this.anunciar('Carregando restaurantes…');
    this.corrigindo = false;
    this.consulta = this.api
      .publicos(busca, busca.pagina - 1, POR_PAGINA)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (pagina) => {
          // Um link antigo pode pedir uma página que já não existe.
          if (!pagina.content.length && busca.pagina > 1) {
            // Quem já está indo para outra tela não pode ser trazido de volta.
            if (this.router.currentNavigation()) return;
            this.soPagina = true;
            this.corrigindo = true;
            const ultima = Math.max(1, Math.ceil(pagina.totalElements / POR_PAGINA));
            void this.irPara(
              { ...busca, pagina: Math.min(ultima, busca.pagina - 1) },
              { replaceUrl: true },
            );
            return;
          }
          this.reporFoco();
          this.mostrada.set(busca);
          this.pagina.set(pagina);
          this.carregando.set(false);
          this.anunciar(this.resumo());
        },
        error: () => {
          // A falha em si é dita pelo `role="alert"`. O texto vazio cancela um "Carregando"
          // ainda na fila, que sairia depois dela.
          this.anunciar('');
          this.reporFoco();
          this.pagina.set(null);
          this.carregando.set(false);
          this.falhou.set(true);
        },
      });
  }

  private anunciar(texto: string): void {
    void this.anunciador.announce(texto, 1000);
  }

  private resumo(): string {
    const rodape = this.rodape();
    if (!rodape) return this.vazio();
    const { page, size, content, totalElements } = this.pagina()!;
    const inicio = page * size + 1;
    const trecho =
      totalElements > size ? `, mostrando ${inicio} a ${inicio + content.length - 1}` : '';
    return `${this.total()}${trecho}.`;
  }

  /**
   * Chamar antes de redesenhar: se o elemento focado sumir, o foco vai para o título. Quem não
   * estava em nada da tela não é puxado.
   */
  private reporFoco({ mesmoForaDaTela = false } = {}): void {
    if (!mesmoForaDaTela && !this.tela.contains(document.activeElement)) return;
    afterNextRender(
      () => {
        if (document.activeElement === document.body) this.tela.querySelector('h1')!.focus();
      },
      { injector: this.injector },
    );
  }
}
