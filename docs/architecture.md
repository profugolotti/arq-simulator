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
 │   ritardo · L/R · perdite · jitter · riordino · copie · guasti      │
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
  perdita casuale. Un frame perso sparisce a metà strada, così è visibile.
- La perdita casuale non segue l'ordine degli invii: per ogni frame si ricava un generatore
  dal seme e dalla sua identità (stazione, tipo, colonna, n-esima trasmissione: `Flight.attempt`)
  con `Rng.fork`. Con lo stesso seme Go-Back-N e Selective Repeat perdono gli stessi frame.
- Comandi utente: `drop(id)` elimina, `retime(id, fattore)` accelera o rallenta (può riordinare).

## Canale avanzato (F4)

Tre fenomeni, ognuno con un generatore proprio ricavato dall'identità del frame (`Rng.fork` con
una chiave in più: 1 jitter, 2 riordino, 3 copia, 4 perdita della copia). Con i tre valori a zero
non si estrae nulla di nuovo e i link creati prima di F4 si ripetono identici: lo verificano i
file di riferimento di `tests/integration/replay.test.ts`.

- **Jitter** (`jitter`, al più `JITTER_MAX` = 0,5): il viaggio dura T_prop·(1 ± j). Per ogni
  direzione il canale ricorda l'arrivo dell'ultimo frame "normale" e nessun frame arriva prima:
  l'ordine resta, quindi i protocolli restano corretti con qualunque jitter (test di proprietà).
- **Riordino** (`reorder`): con quella probabilità il frame riceve un ritardo extra di 2–4 T_tx
  (T_tx dei frame dati anche per gli ACK; T_prop/4 se L/R = 0) e viene superato da quelli partiti
  dopo. `Flight.reordered` lo segnala al registro.
- **Copie** (`duplicate`): il canale crea un secondo volo con `copy: true`, stessa identità
  (`attempt` non cambia) e arrivo 0,2–1 T_prop dopo l'arrivo normale dell'originale. La copia non
  occupa la stazione, non conta negli invii né nell'utilizzo, non è soggetta alle regole di guasto;
  un'azione dello scenario la distingue con `copy` (forma compatta con una `c` finale).
- **Statistiche** calcolate sul canale, per colonna, indipendenti dal protocollo:
  `retransmittedArrived` (ritrasmissioni di frame di cui una trasmissione precedente è arrivata,
  anche dopo) e `multipleArrivals`.
- **Avvisi**: `maxRoundTrip` è il tempo massimo fra la fine della trasmissione (quando parte il
  timer) e l'arrivo dell'ACK; un timeout più breve può scadere troppo presto. `isWrapRisk` dice se
  un frame o un ACK in ritardo può arrivare quando i numeri di sequenza hanno fatto il giro: il
  ritardo massimo fuori ordine supera il tempo per trasmettere n = 2^k − W_s − W_r + 1 frame (il
  minimo che il sender deve inviare dopo una ritrasmissione perché il receiver torni ad aspettare
  lo stesso numero). Il test di proprietà verifica la consegna corretta quando `isWrapRisk` è
  falso; un test mostra il fallimento quando è vero.

## Scenari ed esempi (F3c)

Uno scenario è una lista di `ScenarioAction` (`src/core/scenario.ts`): elimina, accelera o
rallenta il frame identificato da tipo, colonna e n-esima trasmissione, quando ha percorso una
certa frazione del suo viaggio (0 = inizio della trasmissione, 1 = arrivo). Non c'è l'istante
virtuale né l'id del volo: così la stessa azione vale anche cambiando protocollo.
`Simulation.setScript` le applica quando il frame parte; più azioni sullo stesso frame si
applicano in ordine, ognuna sul viaggio già modificato dalle precedenti, come quando le ha fatte
l'utente. La UI registra ogni azione dell'utente (`actionOf`) e la mette nel link (`x=`, forma
compatta `xd3.1.500`).

Gli esempi (`src/ui/examples.ts`) sono link con un testo "Cosa osservare"; quelli con una
consegna errata eliminano gli ACK di proposito, così il fenomeno avviene sempre. Gli esempi
del canale avanzato (gruppo a parte nel menu) usano invece un seme scelto perché il fenomeno
compaia presto; i test controllano che avvenga.
`tests/unit/examples.test.ts` verifica che ogni esempio mostri ciò che promette.

## Eventi

`SimEvent` (vedi `src/core/simulation.ts`): `frame-sent`, `frame-arrived`, `frame-lost`,
`frame-dropped`, `frame-retimed`, `timer-started`, `timer-stopped`, `timeout`, `delivered`,
`trace`. Tutti finiscono anche in `sim.log`, il registro strutturato esportabile.

## Diagramma spazio-tempo (F3b)

La vista "Diagramma" non legge lo stato dei protocolli: `DiagramModel` (`src/ui/diagram-model.ts`,
senza DOM) riceve gli stessi `SimEvent` del registro, uno alla volta come `MetricsMeter`, e ne
ricava frame, timer, note del receiver e posizioni delle finestre.

- Frame rigido come nello stage: la testa precede la coda di T_tx; un `frame-retimed` cambia la
  velocità da `max(t, txEnd)`, come `Channel.retime`.
- Con jitter e riordino il viaggio non dura T_prop: all'invio si aggiunge un cambio di velocità a
  `txEnd`, così la linea arriva sulla stazione nell'istante deciso dal canale. Le copie sono a
  puntini e non hanno l'etichetta di invio.
- Nulla oltre `now`: perdita e arrivo sono decisi dal canale all'invio, ma compaiono solo con il
  loro evento; un timer si disegna dal suo avvio vero (`timer.start`, fine di L/R).
- Un nuovo `timer-started` con lo stesso id chiude il precedente (il motore non emette uno stop).
  Si disegnano solo i timer scaduti (in corsie che non si sovrappongono); gli altri compaiono
  passando con il mouse sull'etichetta del loro frame. Il disegno si rifà a ogni fotogramma,
  quindi l'etichetta sotto il mouse è uno stato di `DiagramView` e non un `:hover` del CSS.
- Finestra del sender da `sender.windowSlide`; atteso del receiver = numero di consegne fatte.
  Le etichette le scrivono in numeri di sequenza (modulo 2^k), come le vede il protocollo.

`DiagramView` (`src/ui/diagram.ts`) disegna solo l'intervallo visibile; `exportDiagram` usa le
stesse funzioni su tutto l'intervallo 0…now, con i colori della palette scritti nel file.
