# Architettura

```text
 ┌──────────────────────────── UI (F2) ─────────────────────────────┐
 │ rendering SVG · controlli · log · i18n         (requestAnimationFrame) │
 └───────▲ snapshot() / bus.subscribe()        comandi ▼──────────────┘
 ┌──────────────────────────── Simulation ──────────────────────────┐
 │ livello applicativo (offer, emissione automatica, verifica consegne)  │
 │ timer · statistiche · registro eventi                                 │
 │   ┌──────────┐   EndpointContext   ┌──────────┐                      │
 │   │  Sender  │◄──────────────────►│ Receiver │   protocolli (plugin)  │
 │   └────┬─────┘                     └────▲─────┘                      │
 │        ▼             Channel            │                            │
 │   ritardo · tempo di trasmissione · perdite · guasti · drop/accelera │
 │                          Scheduler (orologio virtuale)               │
 └──────────────────────────────────────────────────────────────────────┘
```

## Tempo virtuale

Lo `Scheduler` è una coda di priorità di eventi `(tempo, ordine, azione)`. Nessun `setTimeout`:
la simulazione avanza solo con `advanceTo(t)`, `advanceBy(dt)` o `step()`. La UI chiama
`advanceBy(dtReale × velocità)` a ogni frame di animazione. Pausa, rallentatore,
passo-passo e test deterministici vengono di conseguenza.

## Numeri di sequenza

Il sender numera i messaggi con un indice assoluto (0, 1, 2, …) ma trasmette `seq = abs mod 2^k`.
Il receiver interpreta `seq` rispetto alla propria finestra (`findAbs`). Con finestre oltre il
limite (GBN: N ≤ 2^k − 1, SR: N ≤ 2^(k−1)) il receiver può confondere un frame vecchio con uno
nuovo. Il livello applicativo se ne accorge confrontando il payload con quello atteso e genera
un evento `delivered` con `correct: false`.

## Canale

- Ogni direzione è un collegamento FIFO: un frame inizia a trasmettere quando il precedente è
  uscito (`transmissionTime` = L/R; per gli ACK `ackTransmissionTime`, 0 nell'interfaccia), poi
  viaggia per `propagationDelay`.
- I timer dei protocolli partono quando il frame della stessa colonna è uscito dalla stazione
  (`Channel.lastTxEnd`), non quando entra in coda: come nel libro, "il timer parte quando il frame
  è stato trasmesso".
- La sorte di un frame si decide all'invio: regole di guasto programmate (`addFault`), poi la
  perdita casuale con l'RNG con seme. Un frame perso sparisce a metà strada, così è visibile.
- Comandi utente: `drop(id)` elimina, `retime(id, fattore)` accelera o rallenta (può riordinare).

## Eventi

`SimEvent` (vedi `src/core/simulation.ts`): `frame-sent`, `frame-arrived`, `frame-lost`,
`frame-dropped`, `frame-retimed`, `timer-started`, `timer-stopped`, `timeout`, `delivered`,
`trace`. Tutti finiscono anche in `sim.log`, il registro strutturato esportabile.
