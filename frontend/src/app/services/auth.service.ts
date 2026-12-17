//servizio che gestisce l'autenticazione dell'utente all'interno dell'applicazione frontend.


import { Injectable, computed, signal } from '@angular/core';

const TOKEN_KEY = 'wikiblank.token'; //identifica dove viene salvato il JWT.
const USER_KEY = 'wikiblank.user'; //identifica dove viene salvato lo username.

//stato autenticazione 
interface AuthState {
  token: string | null; //contiene il JWT dell'utente oppure null se non è autenticato.
  username: string | null; //: contiene il nome dell'utente oppure null se non è autenticato.
}

// gestisce la sessione dell'utente lato client. La REST API è stateless: l'identità è
// dimostrata da un JWT che inviamo nell'header Authorization (vedi auth.interceptor.ts)
@Injectable({ providedIn: 'root' })
export class AuthService {
  //Creiamo state, un signal che conserva lo stato dell'autenticazione. Valore iniziale dato da this.restore()
  private readonly state = signal<AuthState>(this.restore()); 

  readonly token = computed(() => this.state().token); //recupera token presente nello stato
  readonly username = computed(() => this.state().username);
  readonly isAuthenticated = computed(() => this.state().token !== null); //true se esiste un token

  // verifica struttura e scadenza di un JWT (la firma può verificarla solo il server)
  verifyToken(token: string | null): boolean {
    if (!token) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/'); //decodifico contenuto base64
      const payload = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))); //trasformo il dato decodiciato in un oggetto js
      return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now(); //se scadenza jwt>data attuale restituiamo true, false altrimenti
    } catch {
      return false;
    }
  }

  // come isAuthenticated(), ma controlla anche la scadenza e, se serve, chiude la sessione
  isUserAuthenticated(): boolean {
    if (this.verifyToken(this.state().token)) return true;
    if (this.state().token !== null) this.logout();
    return false;
  }

  //utilizzato quando l'utente effettua correttamente il login
  //riceve il jwt restituito dal server e l'username dell'utente
  setSession(token: string, username: string): void {
    this.state.set({ token, username }); //aggiorna stato interno
    this.write(TOKEN_KEY, token); //salva il token nel localstorage
    this.write(USER_KEY, username); //salva username nel localstorage
  }

  logout(): void {
    this.state.set({ token: null, username: null });
    this.remove(TOKEN_KEY);
    this.remove(USER_KEY);
  }

  private restore(): AuthState {
    const token = this.read(TOKEN_KEY); //recupera token e username dal local storage
    const username = this.read(USER_KEY);
    if (token && username && this.verifyToken(token)) { //controlla che entrambi esistano e che jwt non sia scaduto
      return { token, username };
    }
    this.remove(TOKEN_KEY);
    this.remove(USER_KEY);
    return { token: null, username: null };
  }

  // localStorage può non essere disponibile (es. modalità privata restrittiva): non deve rompere l'app.
  private read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignorato
    }
  }
  private remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignorato
    }
  }
}
