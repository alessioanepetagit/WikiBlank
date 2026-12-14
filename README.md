# WikiBlank

Progetto dell'esame **Tecnologie Web** (A.A. 2025/26) — **Traccia 4.B: WebTech's WikiBlank**.

WikiBlank è un gioco web basato sulle voci di Wikipedia e ispirato all'impiccato. Il sistema estrae una voce, mostra il testo con tutte le parole nascoste e lascia che il giocatore provi una parola alla volta. Se la parola c'è, compare in tutti i punti in cui è presente. In qualsiasi momento si può provare a indovinare il titolo. La partita finisce quando il titolo indovinato è giusto o quando il giocatore rinuncia.

```text
.
├── backend/    REST API (Node.js, Express, Sequelize + SQLite, JWT)
├── frontend/   SPA Angular + test (unit ed End-to-End con Playwright)
└── README.md
```

## Demo Online
Oltre all'avvio in locale descritto più sotto, l'applicazione è distribuita anche su un'istanza AWS EC2, raggiungibile da qualsiasi dispositivo collegato a Internet:

**<http://13.50.144.124>**

## Requisiti e mappatura sul codice

| Requisito | Dove sta nel progetto |
|---|---|
| Voce casuale con testo oscurato | `backend/src/services/wiki/wikipediaProvider.js` usa la MediaWiki Action API (`generator=random`, `rnnamespace=0`, `rnfilterredir=nonredirects`, `rnminsize`/`rnmaxsize`, `prop=extracts`). Se l'estratto è troppo corto o troppo lungo, o se il titolo eccede la lunghezza prevista, scarta la voce e riprova. |
| Parola rivelata in tutte le occorrenze | `backend/src/services/gameEngine.js` (confronto senza distinzione tra maiuscole/minuscole e accenti). |
| Tentativo sul titolo in qualunque fase; chiusura su titolo esatto o abbandono | `POST /games/{id}/title-guesses`, `POST /games/{id}/abandon`. |
| Stato salvato sul server e ripresa da altro dispositivo | Le partite stanno su DB (tabella `Games`), il client non tiene stato di gioco locale. Da *Gioca → Riprendi* si riapre una partita aperta. |
| Partite avviabili da utenti autenticati | Registrazione e login con JWT; `POST /games` richiede un token valido. |
| Partite concluse consultabili anche senza account | Le viste *Partite concluse* e *Dettaglio partita* leggono dati pubblici (`GET /games`, `GET /games/{id}`) con testo scoperto fin dove si è arrivati, titolo, tentativi e durata. |
| Classifica su tempo medio di risoluzione e vittorie | `GET /rankings?sort=average-time\|won-games` e pagina *Classifica*. |
| Back-end REST + front-end SPA responsive | Express + Angular, con media query per il layout e menu compatto su schermi stretti. |
| Almeno 10 test E2E automatici | 40 test web e 41 test API con Playwright. |
| Nessun CMS | — |

Durante una partita in corso, il server invia al client solo la struttura oscurata del testo (lunghezza delle parole nascoste) e non trasmette né il testo in chiaro né il titolo, così non basta guardare il traffico di rete per trovarli.

## Come avviarlo

Serve **Node.js ≥ 20** (provato su Node 22) con npm.

### 1. Back-end

```bash
cd backend
npm install
cp .env.example .env        # opzionale; senza .env in sviluppo viene generato un segreto casuale per i JWT
npm start                   # ascolta su http://localhost:3000
```

Variabili configurabili in `backend/.env.example`:

| Variabile | Uso |
|---|---|
| `JWT_SECRET` | Chiave per firmare i JWT. Obbligatoria in produzione (`NODE_ENV=production`). |
| `DB_STORAGE` | Percorso del file SQLite (predefinito `./data/wikiblank.sqlite`, creato al primo avvio). |
| `FRONTEND_ORIGIN` | Origine ammessa per CORS (predefinito `http://localhost:4200`). |
| `WIKI_SOURCE` | `wikipedia` (predefinito, richiede rete) oppure `fixtures` (6 voci locali per prove offline). |
| `WIKI_LANG` | Codice lingua Wikipedia (predefinito `it`). |

Per girare senza connessione verso Wikipedia: `WIKI_SOURCE=fixtures npm start`.

### 2. Front-end

```bash
cd frontend
npm install
npm start                   # ascolta su http://localhost:4200
```

L'indirizzo del back-end è impostato in `frontend/src/app/config.ts` (`API_URL`, predefinito `http://localhost:3000`).

Flusso base su <http://localhost:4200>: *Registrati* → *Accedi* → *Gioca → Nuova partita*.

## Suite di test

### End-to-End (Playwright, TypeScript)

Cartella `frontend/e2e/`:

- `e2e/web/` — test sul browser: auth e rotte protette, avvio partita, parole presenti/assenti/duplicati, controlli sui campi, tentativi sul titolo, abbandono, ripresa dopo refresh e in un secondo contesto browser (simulando un altro dispositivo), pagine pubbliche, classifica, vista mobile, 404, campi vuoti e payload XSS.
- `e2e/api/` — test sulle rotte HTTP: codici di risposta e payload per registrazione, login JWT, permessi 401/403, regole di gioco, paginazione, filtri, classifica, campi vuoti e XSS.

```bash
cd frontend
npx playwright install          # scarica i browser richiesti (chromium, firefox)
npm run e2e                     # lancia tutto (avvia in autonomia istanze di test di API e SPA)
npm run e2e:api                 # esegue solo i test API
npm run e2e:web                 # esegue solo i test web
npm run e2e:report              # apre il report HTML
```

Note sui test E2E:

- Ogni test apre un `BrowserContext` pulito e crea utenti con nomi univoci via API, così possono girare in parallelo senza interferirsi.
- In esecuzione di test il back-end usa `WIKI_SOURCE=fixtures`, `WIKI_FIXTURE_MODE=fixed` (titolo fisso «Vesuvio») e un DB in memoria; le asserzioni usano l'attesa automatica di Playwright (`expect(locator)...`) anziché `waitForTimeout`.
- I selettori si basano su ruoli, label e `data-testid` (`getByRole`, `getByLabel`, `getByTestId`).
- La fixture `authedPage` ottiene il token tramite API per non rifare il login da UI in ogni test (il login da form ha i suoi test specifici).
- Il server di test usa la porta `3000`: meglio fermare eventuali processi in ascolto su quella porta prima di avviare la suite.

### Unit test

```bash
cd frontend && npm test         # 31 test Angular (Vitest + TestBed)
cd backend  && npm test         # 13 test su motore e provider Wikipedia con fetch mockato (node:test)
```

Nei test dei componenti Angular il servizio `ApiService` viene sostituito con spy/double per isolare la logica di vista dalla rete.

## Struttura del back-end

```text
backend/src/
├── app.js, server.js, config.js, db.js
├── models/          User, Game (Sequelize)
├── routes/          authRoutes, gameRoutes, rankingRoutes
├── controllers/     authController, gameController, rankingController
├── middleware/      auth (JWT), errors, rateLimit
└── services/        gameEngine (logica pura), wiki/ (provider Wikipedia e fixtures)
```

Contratto OpenAPI 3.1 in `backend/openapi.yaml`.

### Rotte esposte

| Metodo e percorso | Funzione | Visibilità / ruolo |
|---|---|---|
| `POST /users` | Crea un account | pubblico |
| `POST /login` | Autentica e rilascia JWT | pubblico |
| `GET /games?status=&player=&page=&size=` | Lista paginata (di norma le partite terminate) | pubblico (`status=in-progress` limitato al proprietario) |
| `POST /games` | Crea una partita | autenticato |
| `GET /games/{id}` | Dettaglio partita | pubblico se chiusa, altrimenti solo proprietario |
| `POST /games/{id}/word-guesses` | Invia un tentativo su parola | proprietario |
| `POST /games/{id}/title-guesses` | Invia un tentativo sul titolo | proprietario |
| `POST /games/{id}/abandon` | Chiude la partita per abbandono | proprietario |
| `GET /rankings?sort=average-time\|won-games` | Classifica giocatori | pubblico |

### Convenzioni REST adottate

| Criterio | Come è applicato |
|---|---|
| `401` vs `403` | Credenziali errate o token mancante/scaduto/invalido restituiscono `401`; accesso a risorse non proprie o non consentite a un utente autenticato restituiscono `403`. |
| Risorse e ID | Collezioni/store al plurale (`/users`, `/games`, `/rankings`, `/games/{id}/word-guesses`, `/games/{id}/title-guesses`), singolo elemento tramite `{id}`. |
| Azioni su risorsa | Percorsi con verbo dove ha senso (`POST /login`, `POST /games/{id}/abandon`). |
| Nessuno slash finale | Tutti i percorsi sono senza `/` finale. |
| Niente verbi CRUD negli URI | Le operazioni seguono i metodi HTTP (es. registrazione con `POST /users`). |
| Gerarchia nei percorsi | I tentativi dipendono dalla partita (`/games/{id}/word-guesses`). |
| `GET` di sola lettura | Le mutazioni di stato passano da `POST`. |
| Minuscolo e trattini | Nomi in minuscolo con trattini (`word-guesses`, `title-guesses`, `average-time`, `won-games`, `in-progress`). |
| Filtri e pagine in query string | Esempio: `GET /games?status=won&player=mario&page=2&size=10`. |
| Stateless | Nessuna sessione in memoria sul server; il token viaggia in `Authorization: Bearer <token>`. |
| Corpo errori | Oggetto JSON `{ "code": 404, "description": "..." }`. |

Codici HTTP gestiti: `200`, `201` (con `Location` per la nuova partita), `400`, `401`, `403`, `404`, `409` (username già registrato, parola già tentata, partita già conclusa), `413`, `429`, `502` (errore da Wikipedia).

## Sicurezza

- **Auth e permessi**: JWT firmati con HS256 (durata 24 ore) e algoritmo esplicito in verifica; password salvate con hash **bcrypt**; controllo sull'owner per ogni partita (`403` se appartiene ad altri). Sul login, utente non trovato e password sbagliata producono la stessa risposta e il confronto bcrypt viene comunque eseguito per non esporre informazioni tramite i tempi di risposta. Il JWT viene inviato nell'header `Authorization` (niente cookie), quindi non c'è esposizione a CSRF; resta in `localStorage` lato client, con scadenza a 24 ore e protezione contro XSS.
- **Campi vuoti**: stringhe vuote o solo spazi vengono bloccate lato client prima dell'invio e scartate dal server con `400`.
- **Verifica XSS nei test**: i test inviano payload come `<script>alert("xss")</script>`, `<img onerror=...>` e `<svg onload=...>` su auth, parole, titolo, filtro `player`, path e query parameter, controllando l'assenza di `alert`, di nodi iniettati e di riflessione del payload.
- **Validazione server-side**: ogni parametro in ingresso (credenziali, parole, titolo, pagina, dimensione, filtri) viene validato sul back-end; i controlli sul front-end servono solo all'UX.
- **SQL injection**: query gestite tramite ORM Sequelize con parametrizzazione.
- **XSS lato client**: l'interpolazione standard di Angular fa escaping del testo; non vengono usati `bypassSecurityTrust*`, `innerHTML` o `eval`.
- **CORS e header**: CORS ristretto a `FRONTEND_ORIGIN` (no wildcard `*`) e header HTTP gestiti con **helmet**.
- **Rate limit e payload**: limiti di richieste su login e creazione partita (che chiama Wikipedia); tetto di 10 kB sul body.
- **Segreti di partita**: titolo e testo completo restano sul back-end finché la partita è aperta.
- **Errori interni**: i dettagli degli errori `5xx` restano nei log del server; al client arriva un messaggio generico.

## Regole di gioco

- **Parole**: ogni tentativo è una parola singola (lettere o cifre); il confronto ignora maiuscole e segni diacritici («Università» equivale a «universita»). Tutte le parole dell'estratto vengono oscurate, inclusi i numeri.
- **Conteggio tentativi**: ogni parola nuova e ogni proposta di titolo incrementano il contatore; le parole già provate vengono rifiutate senza aumentare i tentativi.
- **Durata**: tempo trascorso dall'inizio alla fine della partita.
- **Classifica**: considera solo le partite vinte. Ordinando per `sort=average-time` vince il tempo medio minore (a parità, più vittorie); con `sort=won-games` vince il numero più alto di vittorie (a parità, tempo medio inferiore).
- **Selezione voci**: estratto in plain text lungo tra 600 e 4000 caratteri, titolo entro 5 parole e 40 caratteri, escluse le pagine di disambiguazione. Le chiamate a Wikipedia partono solo dal back-end.