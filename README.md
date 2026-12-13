# Simulatore ARQ

Simulatore didattico interattivo dei protocolli di ritrasmissione automatica (ARQ):
**Stop-and-Wait, Go-Back-N, Selective Repeat** e, nelle fasi successive, **TCP**.

Mostra lo scambio di frame e ACK tra sender e receiver, la finestra scorrevole e i timer.
Si possono cambiare i parametri, eliminare o accelerare i singoli frame e riprodurre gli scenari
in modo deterministico, grazie a un generatore casuale con seme.

> Stato: **fase F1**, motore di simulazione completo e testato. Interfaccia grafica in arrivo (F2).
> Vedi [docs/roadmap.md](docs/roadmap.md).

## Avvio rapido

Requisiti: Node.js ≥ 22.13 (richiesto da Vitest 5 ed ESLint 10).

```bash
npm install
npm run dev          # server di sviluppo su http://localhost:5173
npm test             # test unitari e di proprietà
npm run test:e2e     # test end-to-end (prima volta: npx playwright install chromium)
npm run check        # tipi + lint + formattazione + test (lo stesso controllo della CI)
npm run build        # sito statico in dist/
```

## Struttura

```text
src/core/       motore: scheduler a eventi, orologio virtuale, RNG con seme, protocolli (senza DOM)
src/channel/    canale: ritardo, tempo di trasmissione, perdite, guasti programmati, drop/accelera
src/ui/         interfaccia (fase F2)
tests/unit/     test di unità e scenari didattici
tests/integration/  test di proprietà (fast-check)
tests/e2e/      test end-to-end (Playwright)
docs/           architettura, roadmap, guida per aggiungere protocolli, decisioni (ADR)
```

## Crediti

Ispirato all'animazione _Go-Back-N / Selective Repeat_ di Johannes Kessler (TKN, TU Berlin, 2012)
e alla sua traduzione italiana (2021). Il codice di questo progetto è stato **riscritto da zero** e
non contiene parti di quelle versioni. Vedi [docs/adr/0001-riscrittura-e-licenza.md](docs/adr/0001-riscrittura-e-licenza.md).

## Licenza

- Codice: [GNU GPL v3.0 o successiva](LICENSE).
- Documentazione e materiali didattici (`docs/`, scenari): [CC BY-SA 4.0](LICENSE-docs.md).
