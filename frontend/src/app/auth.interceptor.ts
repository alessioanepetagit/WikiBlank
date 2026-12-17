import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_URL } from './config';
import { AuthService } from './services/auth.service';
import { NotificationService } from './services/notification.service';

// aggiunge l'header "Authorization: Bearer <token>" alle richieste verso il backend
// se il server risponde 401 a una richiesta autenticata (token scaduto/invalido) chiude la sessione
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const notifications = inject(NotificationService);

  const token = auth.token();
  if (!token || !request.url.startsWith(API_URL)) {
    //cioè se non c'è un token salvato (utente non loggato) o se la richiesta non è diretta al backend
    //(es. una richiesta a un dominio esterno), lascia passare la richiesta cosi com'è
    return next(request);
  }
  //altrimenti clona la richiesta e aggiunge l'header authorization con il jwt
  const authorized = request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  return next(authorized).pipe(
    //intercetta la risposta del server: se è 401 (token scaduto/server riavviato), rimanda al login
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.logout(); //pulisco la sessione locale
        notifications.error('Sessione scaduta: effettua nuovamente l\'accesso.');
        router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
