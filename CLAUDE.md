# CLAUDE.md — Simulatore ARQ

Simulatore didattico di protocolli ARQ (Stop-and-Wait, Go-Back-N, Selective Repeat, poi TCP),
pensato per la scuola. Lingua di lavoro: **italiano** (codice e identificatori in inglese,
commenti e documentazione in italiano). Interfaccia bilingue IT/EN.

## Regola di lavoro

**Prima si discute, poi si implementa.** All'inizio di ogni fase o per modifiche rilevanti
(architettura, dipendenze, comportamento dei protocolli) presentare proposta e domande e
attendere l'approvazione. Le correzioni piccole e locali si possono fare direttamente.

## Comandi

- `npm run dev`: server di sviluppo
- `npm test`: Vitest (unità + proprietà); `npm run test:e2e`: Playwright
- `npm run check`: tipi + lint + formattazione + test, da far passare prima di ogni commit
- `npm run build`: sito statico in `dist/` (base relativa, pubblicato su GitHub Pages)

## Architettura (vedi docs/architecture.md)

- `src/core` e `src/channel` **non usano il DOM né i timer reali**: niente `window`, `document`,
  `setTimeout`, regola che ESLint fa rispettare. Tutto il tempo è virtuale (`Scheduler`).
- I protocolli vedono solo numeri di sequenza **modulo 2^k**, mai l'indice assoluto: è ciò che
  permette di mostrare gli errori con finestre troppo grandi. `column` serve solo al disegno.
- I protocolli interagiscono col mondo solo tramite `EndpointContext` (send, timer, deliver, trace).
- La UI legge `snapshot()` e ascolta `bus`, invia comandi (`offer`, `dropFlight`, `retimeFlight`,
  `setTimeout`...). Nessuna logica protocollare nella UI.
- Testi del log: i protocolli emettono `TraceCode`, che la UI traduce.

## Interfaccia (src/ui)

- `app.ts` è il controller: possiede la `Simulation`, il ciclo `requestAnimationFrame` e il DOM.
  `stage.ts` disegna in SVG ed è privo di logica: riceve lo snapshot e restituisce le azioni.
- I colori sono variabili CSS generate dalla palette (`palettes.ts`). Non scrivere colori fissi
  in CSS o SVG; aggiungere eventuali nuovi token a tutte e quattro le palette, e il test di contrasto
  deve continuare a passare.
- Ogni testo visibile passa da `i18n/it.ts` ed `en.ts`. Il test verifica chiavi e segnaposto uguali.
- CSP restrittiva in `index.html`: niente script inline, niente risorse esterne, niente `data:`
  (per questo `assetsInlineLimit: 0`). I font sono locali (@fontsource).
- Per verifiche visive: `npm run build`, `vite preview`, screenshot con Playwright, e poi fermare
  il server avviato.

## Test

- Ogni comportamento di protocollo ha uno **scenario** in `tests/unit/<protocollo>.test.ts`
  costruito con i guasti programmati (`dropData`, `dropAck` in `tests/helpers.ts`).
- La proprietà in `tests/integration/properties.test.ts` deve valere per ogni nuovo protocollo:
  consegna completa, ordinata, senza duplicati e senza timer residui.
- Dopo una modifica a un protocollo, verificare che i test falliscano se si introduce di
  proposito un errore (mutation check manuale).

## Licenze

Codice GPL-3.0-or-later, documentazione CC BY-SA 4.0. **Non copiare codice** dall'originale
in `reference/` (Kessler 2012, senza licenza; cartella ignorata da git): solo riferimento funzionale.
