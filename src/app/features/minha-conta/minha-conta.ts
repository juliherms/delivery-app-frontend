import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink } from '@angular/router';
import { ClienteApi } from '../../core/api/cliente-api';
import { ClienteResponse } from '../../core/api/cliente.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { formatarTelefone } from '../../shared/mascara';

/** `***.456.789-**`: o bastante para a pessoa reconhecer o próprio CPF. */
function mascararCpf(cpf: string): string {
  const d = cpf.replace(/\D/g, '');
  return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : '***';
}

@Component({
  selector: 'app-minha-conta',
  imports: [RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, MatMenuModule],
  templateUrl: './minha-conta.html',
  styleUrl: './minha-conta.scss',
})
export class MinhaConta {
  private readonly api = inject(ClienteApi);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly usuario = this.sessao.atual();

  protected readonly cliente = signal<ClienteResponse | null>(null);
  protected readonly falhou = signal(false);

  /** Até os dados chegarem, o cabeçalho mostra o email da sessão. */
  protected readonly nome = computed(() => this.cliente()?.nome ?? this.usuario?.email ?? '');
  protected readonly inicial = computed(() => this.nome().trim().charAt(0).toUpperCase());

  protected readonly dados = computed(() => {
    const cliente = this.cliente();
    if (!cliente) return null;
    return {
      ...cliente,
      telefone: formatarTelefone(cliente.telefone),
      cpf: mascararCpf(cliente.cpf),
    };
  });

  protected readonly endereco = computed(() => {
    const e = this.cliente()?.enderecos[0];
    if (!e) return null;
    const cep = e.cep.replace(/^(\d{5})(\d{3})$/, '$1-$2');
    return {
      rua: [e.logradouro, e.numero, e.complemento].filter(Boolean).join(', '),
      local: `${e.bairro} · ${e.cidade}/${e.uf} · ${cep}`,
    };
  });

  constructor() {
    if (this.usuario) vigiarVencimento(this.usuario.venceEm);
    this.carregar();
  }

  protected carregar(): void {
    this.falhou.set(false);
    this.api
      .meusDados()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cliente) => this.cliente.set(cliente),
        // No 401 o interceptor já encerra a sessão e leva ao login.
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 401) this.falhou.set(true);
        },
      });
  }

  protected sair(): void {
    this.sessao.encerrar();
    void this.router.navigate(['/entrar']);
  }
}
