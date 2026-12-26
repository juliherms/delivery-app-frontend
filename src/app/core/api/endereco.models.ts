export interface Endereco {
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
}

/** Na resposta, o complemento ausente vem como null. */
export interface EnderecoResponse extends Omit<Endereco, 'complemento'> {
  complemento: string | null;
}
