import { Component, input } from '@angular/core';

/** Erro que não pertence a um campo. Aparece já com o texto, o que o leitor de tela anuncia. */
@Component({
  selector: 'app-alerta',
  template: `
    <div role="alert">
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16.5v.01" />
      </svg>
      <span>{{ texto() }}</span>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    div {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 8px;
      background: #ffdad6;
      color: #410002;
      font-size: 14px;
      line-height: 20px;
    }

    svg {
      flex: none;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
    }
  `,
})
export class Alerta {
  readonly texto = input.required<string>();
}
