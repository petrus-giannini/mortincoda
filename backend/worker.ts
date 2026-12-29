/**
 * Mortincoda — avvio su Cloudflare Workers, con un Durable Object per ogni coda.
 *
 * Copyright (C) 2026 Pietro Giannini
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { DurableObject } from "cloudflare:workers";
import { ArchivioDO } from "./archivio-do.ts";
import { type Archivio, type Coda, gestisci, leggiOrigini } from "./gestione.ts";

interface Env {
  ORIGINI?: string;
  // deno-lint-ignore no-explicit-any
  CODE: any; // DurableObjectNamespace<CodaDO>
}

/** Stesso alfabeto con cui gestione.ts genera i codici. */
const CODICE = /^[2-9A-HJKMNP-Z]{8}$/;

/** Una coda. Le richieste che la riguardano sono gestite qui dentro, una alla volta. */
export class CodaDO extends DurableObject<Env> {
  #archivio = new ArchivioDO(this.ctx.storage);

  crea(coda: Coda): Promise<boolean> {
    return this.#archivio.crea("", coda);
  }

  override fetch(req: Request): Promise<Response> {
    return gestisci(req, {
      archivio: this.#archivio,
      origini: leggiOrigini(this.env.ORIGINI),
    });
  }

  /** 24 ore senza attività: la coda sparisce. */
  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const coda = (codice: string) => env.CODE.get(env.CODE.idFromName(codice));

    // Fuori dagli oggetti si può solo creare: ogni altro codice risulta inesistente.
    const archivio: Archivio = {
      crea: (codice, dati) => coda(codice).crea(dati),
      leggi: () => Promise.resolve(null),
      emetti: () => Promise.resolve(null),
      aggiorna: () => Promise.resolve(null),
    };
    const ambiente = { archivio, origini: leggiOrigini(env.ORIGINI) };

    const [api, q, codice] = new URL(req.url).pathname.split("/").filter(Boolean);
    const maiuscolo = (codice ?? "").toUpperCase();
    // I codici malformati si fermano qui, senza svegliare un oggetto per niente.
    if (req.method === "OPTIONS" || api !== "api" || q !== "q" || !CODICE.test(maiuscolo)) {
      return gestisci(req, ambiente);
    }

    try {
      return await coda(maiuscolo).fetch(req);
    } catch (e) {
      // es. limite giornaliero del piano gratuito: la risposta deve comunque avere
      // le intestazioni CORS, altrimenti il browser mostra un errore di rete generico
      console.error(e);
      const guasto = () => Promise.reject(e);
      return gestisci(req, {
        ...ambiente,
        archivio: { crea: guasto, leggi: guasto, emetti: guasto, aggiorna: guasto },
      });
    }
  },
};
