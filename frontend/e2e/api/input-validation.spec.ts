import { expect, test } from '@playwright/test';
import { API, bearer, createPlayer, newUser, startGameViaApi } from '../support/helpers';
import { XSS_PAYLOADS } from '../support/security';

test.describe('REST API - input vuoti', () => {
  test('login e registrazione con stringhe vuote o di soli spazi rispondono 400', async ({ request }) => {
    const bodies = [
      { username: '', password: '' }, //entrambi vuoti
      { username: '   ', password: 'password-lunga-1' }, //username di soli spazi, password ok
      { username: newUser().username, password: '' }, //username ok, password vuota
      { username: newUser().username, password: '        ' }, //username ok, password di soli spazi
    ];
    for (const data of bodies) {
      expect((await request.post(`${API}/login`, { data })).status(), JSON.stringify(data)).toBe(400);
      expect((await request.post(`${API}/users`, { data })).status(), JSON.stringify(data)).toBe(400);
    }
  });

  test('parola e titolo vuoti o di soli spazi rispondono 400 e non contano come tentativi', async ({ request }) => {
    const player = await createPlayer(request);
    const game = await startGameViaApi(request, player);
    for (const body of [{}, { word: '' }, { word: '   ' }]) {
      const response = await request.post(`${API}/games/${game.id}/word-guesses`, { headers: bearer(player.token), data: body });
      expect(response.status(), JSON.stringify(body)).toBe(400);
    }
    for (const body of [{}, { title: '' }, { title: '    ' }]) {
      const response = await request.post(`${API}/games/${game.id}/title-guesses`, { headers: bearer(player.token), data: body });
      expect(response.status(), JSON.stringify(body)).toBe(400);
    }
    const state = await (await request.get(`${API}/games/${game.id}`, { headers: bearer(player.token) })).json();
    expect(state.attempts).toBe(0);
  });
});

test.describe('REST API - payload XSS', () => {
  test('uno username con codice HTML/JS è rifiutato in registrazione e mai riflesso nelle risposte', async ({ request }) => {
    for (const payload of XSS_PAYLOADS) { //array di stringhe che contengono payload XSS comuni, come <script>alert('xss')</script>
      const register = await request.post(`${API}/users`, { data: { username: payload, password: 'password-lunga-1' } });
      expect(register.status()).toBe(400); //bad request, qui il server sta validando il formato di un dato che deve essere creato
      expect(await register.text()).not.toContain('<'); //verifica che la risposta non contenga tag HTML, per evitare riflessioni di codice malevolo

      const login = await request.post(`${API}/login`, { data: { username: payload, password: payload } });
      expect(login.status()).toBe(401); //non trova corrispondenza , per non rivelare se un certo username esiste o no
      expect(await login.text()).not.toContain('<');
    }
  });

  //400 perchè il payload non rispetta: ogni parola è una parola singola, lettere,cifre
  test('parole con codice HTML/JS sono rifiutate (400) e non vengono salvate', async ({ request }) => {
    const player = await createPlayer(request);
    const game = await startGameViaApi(request, player);
    for (const payload of XSS_PAYLOADS) {
      const response = await request.post(`${API}/games/${game.id}/word-guesses`, {
        headers: bearer(player.token),
        data: { word: payload },
      });
      expect(response.status()).toBe(400);
      expect(await response.text()).not.toContain('<');
    }
    const state = await (await request.get(`${API}/games/${game.id}`, { headers: bearer(player.token) })).json();
    expect(state.guessedWords).toEqual([]);
  });

  //201 perchè il titolo è una stringa libera, ma non è corretto, quindi viene contato come tentativo
  test('un titolo con codice HTML/JS è semplicemente un titolo errato, viene contato come tentativo ma none non viene riflesso', async ({ request }) => {
    const player = await createPlayer(request);
    const game = await startGameViaApi(request, player);
    for (const payload of XSS_PAYLOADS) {
      const response = await request.post(`${API}/games/${game.id}/title-guesses`, {
        headers: bearer(player.token),
        data: { title: payload },
      });
      expect(response.status()).toBe(201); //la richiesta è valida, ma il titolo è errato
      const body = await response.json();
      expect(body.correct).toBe(false);
      expect(JSON.stringify(body)).not.toContain('<script'); //verifica che la risposta non contenga tag HTML, per evitare riflessioni di codice malevolo
      expect(JSON.stringify(body)).not.toContain('onerror');
    }
  });

  test('payload XSS nei parametri di query non vengono riflessi', async ({ request }) => {
    const payload = encodeURIComponent('<script>alert("xss")</script>'); //codifica il payload per l'uso in un URL

  //verifica che il parametro di query status con un payload XSS non venga riflesso nella risposta
    const invalidStatus = await request.get(`${API}/games?status=${payload}`); 
    expect(invalidStatus.status()).toBe(400); //400 bad request perchè status accetta solo un insieme di valori ammessi (won/abandoned/in-progress) e non il payload XSS
    expect(await invalidStatus.text()).not.toContain('<script');

  //verifica che il parametro di query player con un payload XSS non venga riflesso nella risposta
    const byPlayer = await request.get(`${API}/games?player=${payload}`);
    expect(byPlayer.status()).toBe(200); //200 ok perchè il parametro player accetta qualsiasi stringa, ma non trova corrispondenza con un username valido
    expect((await byPlayer.json()).items).toEqual([]);

    const invalidSort = await request.get(`${API}/rankings?sort=${payload}`);
    expect(invalidSort.status()).toBe(400); //400 bad request perchè sort accetta solo un insieme di valori ammessi(average-time/won-games) e non il payload XSS
    expect(await invalidSort.text()).not.toContain('<script');
  });

  test('le risposte sono JSON con intestazioni di sicurezza (nosniff)', async ({ request }) => {
    //cioè che il server imposta l'header X-Content-Type-Options: nosniff per evitare che il browser 
    // interpreti il contenuto come un tipo diverso da quello dichiarato
    const response = await request.get(`${API}/games`);
    expect(response.headers()['content-type']).toContain('application/json');
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
  });
});
