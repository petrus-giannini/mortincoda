# Mortincoda
Yet another queue killer

Coda web senza registrazione. Chi gestisce apre una coda e mostra un QR; chi aspetta lo inquadra, stacca un numero e viene avvisato quando è il suo turno. Una coda sparisce dopo 24 ore senza attività. Delle persone in attesa non viene salvato nulla.

## Struttura

| Percorso | Contenuto |
|---|---|
| `docs/` | le tre pagine, pubblicate su GitHub Pages: apertura (`index`), gestione (`m`), attesa (`q`) |
| `docs/comune.js` | funzioni condivise; la costante `API` è l'indirizzo del backend |
| `backend/gestione.ts` | logica del servizio, comune alle piattaforme |
| `backend/worker.ts`, `archivio-do.ts`, `wrangler.jsonc` | Cloudflare Workers, con un Durable Object per ogni coda |
| `backend/main.ts`, `store.ts`, `deno.json` | versione di riserva per Deno Deploy (Deno KV) |
| `backend/test.ts`, `smoke.sh` | test |

## Pubblicazione del backend su Cloudflare Workers

1. Dashboard Cloudflare → **Workers & Pages** → **Create application** → **GitHub** → repo `mortincoda`.
2. Nome del progetto `mortincoda`, ramo `main`, comando di build vuoto, comando di deploy `npx wrangler deploy`, **root directory `backend`**.
3. **Save and Deploy**. Da qui in poi ogni push su `main` pubblica.

I siti che possono chiamare il backend sono in `backend/wrangler.jsonc`, variabile `ORIGINI`.

Limite del piano gratuito: 100.000 richieste al giorno. Chi aspetta ne fa una ogni 10 secondi (ogni 3 quando manca poco), chi gestisce una ogni 5.

## Test

```sh
cd backend
node --test                                                    # Node 22.18 o successivo
sh smoke.sh https://mortincoda.petrus-giannini.workers.dev     # contro il servizio pubblicato
```

## Licenza

GPL-3.0-or-later, vedi `LICENSE`.
