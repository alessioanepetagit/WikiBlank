import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import { HttpError } from './errors.js';

//Configura i limiti delle richieste

//windowMs: tempo in millisecondi per il quale il limite è valido
//limit: numero massimo di richieste consentite nel periodo di tempo specificato
//description: messaggio di errore da restituire quando il limite viene superato
function limiter(windowMs, limit, description) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => !config.rateLimitEnabled,
    handler: (req, res, next) => next(new HttpError(429, description)),
  });
}

// mitiga il brute-force delle credenziali: 15*60*1000=15 minuti, 30 tentativi massimi
export const loginLimiter = limiter(15 * 60 * 1000, 30, 'Troppi tentativi di accesso, riprova più tardi');
// ogni nuova partita genera una richiesta verso Wikipedia: ne limitiamo il ritmo
export const gameCreationLimiter = limiter(60 * 1000, 20, 'Stai creando troppe partite, riprova tra poco');
