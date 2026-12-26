import { CadastrarClienteRequest } from '../../core/api/cliente.models';
import { EnderecoForm, montarEndereco } from '../../shared/endereco/endereco';

export interface CadastroForm extends EnderecoForm {
  nome: string;
  email: string;
  telefone: string;
  cpf: string;
  senha: string;
}

export function montarRequest(form: CadastroForm): CadastrarClienteRequest {
  return {
    nome: form.nome.trim(),
    email: form.email.trim(),
    senha: form.senha,
    cpf: form.cpf.trim(),
    telefone: form.telefone.trim(),
    endereco: montarEndereco(form),
  };
}
