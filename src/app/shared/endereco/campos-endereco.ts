import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ControlContainer, FormGroupDirective, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { mensagemDeErro } from '../cadastro/formulario';
import { Mascara } from '../mascara';
import { EnderecoForm } from './endereco';

const UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
];

/**
 * Os campos de endereço. A tela os põe dentro do seu formulário, que precisa ter os controles de
 * `controlesDeEndereco`, e esconde o asterisco com `hideRequiredMarker`.
 */
@Component({
  selector: 'app-campos-endereco',
  imports: [ReactiveFormsModule, Mascara, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './campos-endereco.html',
  styleUrl: '../cadastro/cadastro.scss',
  styles: ':host { display: block; }',
  // Os campos entram no formulário da tela: assim o "enviado" dele também vale para os erros daqui.
  viewProviders: [{ provide: ControlContainer, useExisting: FormGroupDirective }],
  // No envio inválido só o "enviado" do formulário muda, e isso não marca este componente.
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class CamposEndereco {
  private readonly formulario = inject(FormGroupDirective);

  protected readonly ufs = UFS;

  protected erro(campo: keyof EnderecoForm): string {
    return mensagemDeErro(this.formulario.form.get(campo)!);
  }
}
