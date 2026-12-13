# ADR 0001 — Riscrittura da zero e licenza

- Data: 2026-12-13
- Stato: accettata

## Contesto

L'app di partenza (`SlidingWindow.zip`, "Liutcanov Igor 2021") è una traduzione italiana con
grafica rifatta dell'animazione GBN/SR di Johannes Kessler (TKN, TU Berlin, 2012):
<https://www.tkn.tu-berlin.de/teaching/rn/animations/gbn_sr/>. Il commento in `simulation.js` lo
dichiara, `global.js` coincide salvo spazi, struttura e controlli corrispondono. Nessuna delle
due versioni riporta una licenza, quindi valgono i diritti riservati. Inoltre il codice ha la
logica legata alle animazioni jQuery, la pausa non funzionante e dipendenze da CDN non sicure.

## Decisione

- Riscrittura completa in TypeScript, senza copiare codice. L'originale resta in `reference/`
  (ignorata da git) come riferimento funzionale, citato nei crediti.
- Stack: Vite + TypeScript + SVG, senza framework UI. Vitest, fast-check, Playwright.
- Licenze: codice GPL-3.0-or-later, documentazione CC BY-SA 4.0.

## Conseguenze

Il piano precedente (M1–M2: irrobustimento dell'originale) è superato. Si parte dal motore (F1).
