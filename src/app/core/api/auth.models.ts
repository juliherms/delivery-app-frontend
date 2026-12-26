export interface LoginRequest {
  email: string;
  senha: string;
}

export interface TokenResponse {
  token: string;
  expiresIn: number;
}

/** O cliente recebe um desafio no lugar do token e confirma um código enviado por email. */
export interface DesafioResponse {
  desafio: string;
  expiraEm: string;
}

export interface VerificarCodigoRequest {
  desafio: string;
  codigo: string;
}

export interface ReenviarCodigoRequest {
  desafio: string;
}

export type LoginResponse = TokenResponse | DesafioResponse;
