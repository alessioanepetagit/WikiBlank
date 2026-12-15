// errore HTTP con codice di stato: gestito dall'error handler centrale
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

//middleware finale per le rotte che non esistono, chiama next passandogli errore 404
export function notFoundHandler(req, res, next) {
  next(new HttpError(404, 'Risorsa non trovata'));
}

// Formato uniforme degli errori: { code, description }
// next non viene usato ma deve restare come quarto parametro altrimenti Express non lo 
//riconosce come middleware di gestione degli errori
export function errorHandler(err, req, res, next) {
  //prendo lo status dall'errore, se non c'è lo imposto a 500
  let status = err.status || err.statusCode || 500;
  let description = err.message;
  //gestisco casi specifici  di express.json (json malformato e corpo troppo grande)
  if (err.type === 'entity.parse.failed') {
    status = 400;
    description = 'Corpo della richiesta non valido (JSON malformato)';
  }
  if (err.type === 'entity.too.large') {
    status = 413;
    description = 'Corpo della richiesta troppo grande';
  }
  if (status >= 500) {
    console.error(err);
    //se l'errore è lato server, non restituisco il messaggio dell'errore al client per non esporre informazioni sensibili
    //ma un errore generico
    description = 'Errore interno del server';
  }
  //risposta uniforme: {code, description}
  res.status(status).json({ code: status, description });
}
