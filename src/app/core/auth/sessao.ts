import { Injectable, inject } from '@angular/core';
import { TokenResponse } from '../api/auth.models';
import { Sacola } from '../sacola/sacola';
import { esquecerDestino } from './destino';
import { Usuario, lerToken } from './token';

const CHAVE = 'fominha.sessao';

interface Guardada {
  token: string;
  venceEm: number;
}

export interface SessaoAtual extends Usuario {
  venceEm: number;
}

/** Sessão em `sessionStorage` (ver `docs/adr/0001-sessao-no-sessionstorage.md`). */
@Injectable({ providedIn: 'root' })
export class Sessao {
  private readonly sacola = inject(Sacola);
  private expirou = false;

  /** Devolve `false` se o token não puder ser lido ou guardado. */
  iniciar({ token, expiresIn }: TokenResponse): boolean {
    if (!lerToken(token)) return false;
    try {
      const guardada: Guardada = { token, venceEm: Date.now() + expiresIn * 1000 };
      sessionStorage.setItem(CHAVE, JSON.stringify(guardada));
      this.expirou = false;
      return true;
    } catch {
      return false;
    }
  }

  atual(): SessaoAtual | null {
    try {
      const guardada: Guardada = JSON.parse(sessionStorage.getItem(CHAVE)!);
      const usuario = lerToken(guardada.token);
      if (!usuario || typeof guardada.venceEm !== 'number') return null;
      if (Date.now() >= guardada.venceEm) {
        this.expirar();
        return null;
      }
      return { ...usuario, venceEm: guardada.venceEm };
    } catch {
      return null;
    }
  }

  /** O token de uma sessão válida, para as chamadas à API. */
  token(): string | null {
    return this.atual() && (JSON.parse(sessionStorage.getItem(CHAVE)!) as Guardada).token;
  }

  /** A saída pedida pela pessoa ("Sair"): leva a sacola junto. */
  encerrar(): void {
    this.apagarToken();
    this.sacola.esvaziar();
    esquecerDestino();
  }

  /** A sessão que acabou sozinha mantém a sacola. */
  expirar(): void {
    this.apagarToken();
    this.expirou = true;
  }

  private apagarToken(): void {
    sessionStorage.removeItem(CHAVE);
  }

  /** Diz uma única vez se a última sessão acabou por vencimento. */
  consumirExpiracao(): boolean {
    const expirou = this.expirou;
    this.expirou = false;
    return expirou;
  }
}
