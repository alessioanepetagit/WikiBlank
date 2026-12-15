// logica pura del gioco (nessun accesso a database o rete): facilmente testabile in isolamento

//\p{L}=lettere di qualsiasi alfabeto e accentate, \p{N{}=Qualsiasi cifra/anno
//il + significa che la parola deve contenere almeno un carattere/cifra
//la u è obbligatorio in js per abilitare il supporto alle unicode property escapes
//g:global significa che cerca tutte le occcorrenze delle parole nell'intero  testo dell'articolo
const WORD_REGEX = /[\p{L}\p{N}]+/gu; 

// spezza un testo in segmenti alternati: parole ({word: true}) e separatori ({word: false})
export function segment(text) {
  const segments = [];
  let last = 0; //indice dell'ultimo carattere già segmentato
  for (const match of text.matchAll(WORD_REGEX)) { //per ogni parola trovata da matchAll
    if (match.index > last) { //
      segments.push({ word: false, text: text.slice(last, match.index) });
    }
    segments.push({ word: true, text: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    segments.push({ word: false, text: text.slice(last) });
  }
  return segments;
}

// minuscolo e senza accenti: "Università" e "universita" sono la stessa parola
export function normalizeWord(word) {
  return word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

// normalizza un titolo ignorando maiuscole, accenti, punteggiatura e spazi multipli
export function normalizeTitle(title) {
  return normalizeWord(title)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// un tentativo valido è una singola parola (lettere/cifre), lunga da 1 a 40 caratteri
export function isValidWordGuess(value) {
  return typeof value === 'string' && /^[\p{L}\p{N}]{1,40}$/u.test(value.trim());
}

//un tentativo valido di titolo è una stringa non vuota, lunga al massimo 200 caratteri
export function isValidTitleGuess(value) {
  return typeof value === 'string' && value.trim().length >= 1 && value.length <= 200;
}

// quante volte la parola (già normalizzata) compare nel testo
export function countOccurrences(text, normalizedWord) {
  return segment(text).filter((s) => s.word && normalizeWord(s.text) === normalizedWord).length;
}

//confronta il titolo corretto con quello proposto, normalizzandoli entrambi (ignora maiuscole, accenti, punteggiatura e spazi multipli)
export function isTitleCorrect(title, guess) {
  return normalizeTitle(title) === normalizeTitle(guess);
}

// costruisce il testo oscurato da inviare al client. 
// Le parole non ancora indovinate non vengono trasmesse: solo la loro lunghezza (per disegnare il segnaposto)
export function buildMaskedText(text, guessedWords) {
  const guessed = new Set(guessedWords);
  return segment(text).map((s) => {
    if (!s.word) { //se il segmento non è una parola, lo restituisco cosi com'è : spazio,punteggiatura ecc
      return { type: 'text', text: s.text };
    }
    if (guessed.has(normalizeWord(s.text))) { //se la parola è stata indovinata, la restituisco cosi com'è (s.text) e con revealed:true
      return { type: 'word', revealed: true, text: s.text };
    }
    return { type: 'word', revealed: false, length: s.text.length }; //se non è stata indovinata, restituisco solo la lunghezza della parola e revealed:false
  });
}

//restituisce un array con le lunghezze delle parole del titolo (per disegnare i segnaposto)
export function titleWordLengths(title) {
  return segment(title)
    .filter((s) => s.word)
    .map((s) => s.text.length);
}

// vista completa di una partita (con testo oscurato)
//prende la partita, il nome del giocatore e la data attuale (per calcolare i secondi trascorsi dall'inizio)
export function toGameView(game, username, now = new Date()) { 
  const concluded = game.status !== 'in-progress'; //true se la partita è finita (vinta o abbandonata)
  return {
    ...toGameSummary(game, username, now), //prendo tutti i campi restituiti da toGameSummary
    guessedWords: game.guessedWords, //parole già indovinate
    text: buildMaskedText(game.text, game.guessedWords), //costruisco testo oscurato da inviare
    titleWordLengths: concluded ? null : titleWordLengths(game.title), //
  };
}

// vista sintetica, usata negli elenchi (niente testo)
export function toGameSummary(game, username, now = new Date()) {
  const concluded = game.status !== 'in-progress'; //true se la partita è finita (vinta o abbandonata)
  const started = new Date(game.startedAt).getTime(); //timestamp in ms della data di inizio partita
  const end = game.endedAt ? new Date(game.endedAt).getTime() : now.getTime(); //timestamp in ms della data di fine partita (o adesso se è ancora in corso=)
  const elapsedSeconds = Math.max(0, Math.round((end - started) / 1000)); //secondi trascorsi dall'inizio della partita (o durata totale se partita conclusa)
  return {
    id: game.id,
    player: username,
    status: game.status,
    startedAt: new Date(game.startedAt).toISOString(),
    endedAt: game.endedAt ? new Date(game.endedAt).toISOString() : null,
    elapsedSeconds,
    durationSeconds: concluded ? elapsedSeconds : null,
    attempts: game.wordAttempts + game.titleAttempts,
    wordAttempts: game.wordAttempts,
    titleAttempts: game.titleAttempts,
    title: concluded ? game.title : null,
  };
}
