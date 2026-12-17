//Serve a definire delle funzioni di validazione personalizzate per i campi dei form Angular.

import { AbstractControl, ValidationErrors } from '@angular/forms';

// rifiuta i valori composti solo da spazi (Validators.required li accetterebbe)
//prende in input un form AbstractControl che è la classe con cui angular rappresenta un campo di testo
export function notBlank(control: AbstractControl): ValidationErrors | null {
  return typeof control.value === 'string' && control.value.length > 0 && control.value.trim().length === 0
    ? { blank: true } //ndica che il campo contiene esclusivamente spazi vuoti e quindi la validazione fallisce.
    : null; //indica che il campo supera questa validazione e non presenta errori.
}

//per un campo nel login faccio entrambi i controlli di validazioni
//Validators.required controlla che il campo non sia vuoto (validatore di default di angular)
//notBlank controlla che non contenga esclusivamente spazi