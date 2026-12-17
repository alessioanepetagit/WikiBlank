import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './services/auth.service';
import { NotificationService } from './services/notification.service';

// le route protette sono accessibili solo agli utenti autenticati
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const notifications = inject(NotificationService);
  const router = inject(Router);

  if (auth.isUserAuthenticated()) {
    return true; //utente loggato: via libera alla pagina
  }
  notifications.info('Accedi per usare questa funzione.');
  return router.parseUrl('/login'); //utente non loggato: lo reindirizzo al login invece di bloccare e basta
};
