import { Component, input } from '@angular/core';
import { BLANK_LETTER_PX, TextSegment } from '../../models';

// mostra il testo di una partita: le parole rivelate in chiaro, le altre come segnaposto
// della stessa lunghezza. Il componente non conosce (e non può mostrare) le parole nascoste
@Component({
  selector: 'app-game-board',
  template: `
    <p class="board" data-testid="game-text">  
      @for (segment of segments(); track $index) {   <!-- scorro tutti i segmenti di testo, uno per uno -->
        @if (segment.type === 'text') {         <!-- separatore (spazi, punteggiatura): lo mostro sempre così com'è -->
          <span>{{ segment.text }}</span>
        } @else if (segment.revealed) {      <!-- parola già indovinata: la mostro evidenziata, col testo vero -->
          <mark class="word revealed">{{ segment.text }}</mark>
        } @else {     <!-- parola non ancora indovinata: span vuoto, largo quanto le sue lettere -->
          <span
            class="word blank"
            [style.width.px]="segment.length! * blankLetterPx"
            role="img"
            [attr.aria-label]="'parola nascosta di ' + segment.length + ' lettere'"
          ></span>
        }
      }
    </p>
  `,
})
export class GameBoardComponent {
  readonly segments = input.required<TextSegment[]>();  //il genitore deve passarmi i segmenti, obbligatorio
  readonly blankLetterPx = BLANK_LETTER_PX; //costante condivisa: px per ogni lettera nascosta
}