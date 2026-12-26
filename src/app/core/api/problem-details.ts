/** Erro da API (RFC 7807). */
export interface ProblemDetails {
  title?: string;
  status?: number;
  detail?: string;
  errors?: { campo: string; mensagem: string }[];
}
