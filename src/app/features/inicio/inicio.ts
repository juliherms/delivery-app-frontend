import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';

/** Página provisória: as áreas de cada perfil têm planos próprios. */
@Component({
  selector: 'app-inicio',
  imports: [MatButtonModule],
  template: `
    <main>
      @if (usuario; as u) {
        <section class="cartao">
          <h1>Você entrou</h1>
          <dl>
            <dt>Email</dt>
            <dd>{{ u.email }}</dd>
            <dt>Perfil</dt>
            <dd>{{ u.perfil }}</dd>
          </dl>
          <button mat-stroked-button type="button" (click)="sair()">Sair</button>
        </section>
      }
    </main>
  `,
  styleUrls: ['../../shared/cadastro/cadastro.scss'],
  styles: `
    main {
      max-width: 488px;
    }
    dl {
      margin: 16px 0 24px;
    }
    dt {
      font-size: 14px;
      color: #53433f;
    }
    dd {
      margin: 0 0 12px;
      overflow-wrap: anywhere;
    }
  `,
})
export class Inicio {
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);

  protected readonly usuario = this.sessao.atual();

  constructor() {
    if (this.usuario) vigiarVencimento(this.usuario.venceEm);
  }

  protected sair(): void {
    this.sessao.encerrar();
    void this.router.navigate(['/entrar']);
  }
}
