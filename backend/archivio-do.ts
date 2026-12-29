/**
 * Mortincoda — archivio di una singola coda dentro un Durable Object di Cloudflare.
 *
 * Ogni coda ha il suo oggetto, che esiste in una sola copia al mondo e lavora su un
 * solo thread. Le letture e scritture qui sotto sono sincrone: fra una e l'altra non
 * può inserirsi nessun'altra richiesta, quindi due persone non ricevono mai lo stesso
 * numero e non servono né controlli di versione né nuovi tentativi.
 *
 * Copyright (C) 2026 Pietro Giannini
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import type { Archivio, Coda, Vista } from "./gestione.ts";

/** La parte di ctx.storage che serve qui: così nei test si può simulare. */
export interface Memoria {
  kv: {
    get(chiave: string): unknown;
    put(chiave: string, valore: unknown): void;
  };
  setAlarm(quando: number): Promise<void>;
}

/** Una coda vive 24 ore dall'ultima attività: ogni scrittura sposta la sveglia. */
export const TTL_MS = 24 * 60 * 60 * 1000;

export class ArchivioDO implements Archivio {
  #memoria: Memoria;

  constructor(memoria: Memoria) {
    this.#memoria = memoria;
  }

  #vista(): Vista | null {
    const coda = this.#memoria.kv.get("coda") as Coda | undefined;
    if (!coda) return null;
    return { coda, emessi: (this.#memoria.kv.get("emessi") as number | undefined) ?? 0 };
  }

  #rinvia(): Promise<void> {
    return this.#memoria.setAlarm(Date.now() + TTL_MS);
  }

  async crea(_codice: string, coda: Coda): Promise<boolean> {
    if (this.#vista()) return false;
    this.#memoria.kv.put("coda", coda);
    this.#memoria.kv.put("emessi", 0);
    await this.#rinvia();
    return true;
  }

  // deno-lint-ignore require-await
  async leggi(_codice: string): Promise<Vista | null> {
    return this.#vista();
  }

  async emetti(_codice: string): Promise<number | null> {
    const v = this.#vista();
    if (!v) return null;
    if (!v.coda.aperta) return -1;
    const n = v.emessi + 1;
    this.#memoria.kv.put("emessi", n);
    await this.#rinvia();
    return n;
  }

  async aggiorna(
    _codice: string,
    muta: (v: Vista) => Coda | null,
  ): Promise<Vista | null> {
    const v = this.#vista();
    if (!v) return null;
    const nuova = muta({ coda: structuredClone(v.coda), emessi: v.emessi });
    if (!nuova) return v;
    nuova.ver = v.coda.ver + 1;
    this.#memoria.kv.put("coda", nuova);
    await this.#rinvia();
    return { coda: nuova, emessi: v.emessi };
  }
}
