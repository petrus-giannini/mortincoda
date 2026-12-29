/**
 * Mortincoda — avvio su Deno Deploy (in chiusura ad aprile 2027), versione di riserva.
 * Quella principale è worker.ts, su Cloudflare Workers.
 *
 * Copyright (C) 2026 Pietro Giannini
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { gestisci, leggiOrigini } from "./gestione.ts";
import { aggiorna, crea, emetti, leggi, pulisci } from "./store.ts";

// Origini ammesse, separate da virgola. Es: ORIGINI=https://petrus-giannini.github.io
const ambiente = {
  archivio: { crea, leggi, emetti, aggiorna },
  origini: leggiOrigini(Deno.env.get("ORIGINI")),
};

// Raccoglie i contatori orfani. Se Deno.cron non è disponibile si può
// togliere: la memoria che recupera è trascurabile.
try {
  Deno.cron("pulizia contatori", "17 4 * * *", async () => {
    console.log("contatori orfani rimossi:", await pulisci());
  });
} catch { /* cron non disponibile in questo ambiente */ }

Deno.serve((req) => gestisci(req, ambiente));
