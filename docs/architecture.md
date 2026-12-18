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
limite (GBN: Ws ≤ 2^k − 1, SR: Ws + Wr ≤ 2^k) il receiver può confondere un frame vecchio con uno
nuovo. Il livello applicativo se ne accorge confrontando il payload con quello atteso e genera
un evento `delivered` con `correct: false`.

**Nomi delle finestre (F7).** Nei testi per l'utente e nella documentazione la finestra del
sender è **Ws** e quella del receiver **Wr**, in tutti i protocolli; cwnd e rwnd restano i nomi
di TCP. Nel codice i nomi non cambiano: `config.window` è Ws per Stop-and-Wait (fisso a 1),
Go-Back-N e Selective Repeat, ed è Wr per TCP (il buffer del receiver; il sender usa
Ws = rwnd, o min(cwnd, rwnd) con il controllo di congestione); `config.receiverWindow` è Wr di SR
(assente = uguale a Ws). `fixedReceiverWindow` nel descrittore (1 per Stop-and-Wait e Go-Back-N)
serve solo al pannello dei parametri, che mostra Wr fisso. Le chiavi dei link restano `n=` e
`wr=`.

**Frame o segmento (F10).** I termini sono fissati in `docs/glossario.md`. Con TCP i testi comuni
a tutti i protocolli (etichette, suggerimenti, registro, diagramma) dicono "segmento": per ogni
chiave dell'elenco `TCP_TEXTS` (`src/ui/i18n/index.ts`) esiste `chiave.tcp`, e `variantKey` la
sceglie da sé in `app.ts` (`t`) e nel registro (`formatEvent`). Le altre chiavi `.tcp` si scelgono
a mano. `tests/unit/glossary.test.ts` controlla le varianti e vieta i termini scartati.

## TCP (F5a)

`src/core/protocols/tcp.ts` segue le stesse regole degli altri protocolli, con i numeri in byte.

- **Numeri**: segmenti di misura fissa (`MSS` = 100 byte), `fixedSeqBits` = 32, primo byte 0.
  Un segmento porta `seq` = primo byte mod 2^32, l'ACK il prossimo byte atteso. Il protocollo
  interpreta i numeri con la distanza con segno modulo 2^32 (come i confronti di TCP), non con
  `findAbs`; la `column` resta l'indice del segmento, solo per il disegno. 2^32 non è multiplo di
  100: per questo la distanza va presa con segno prima di dividere per la MSS.
- **Finestra**: `config.window` = Wr segmenti fissi (il buffer del receiver), al più 64 (`maxWindow` del descrittore). `isWrapRisk` è sempre
  falso per TCP: con 32 bit i numeri fanno il giro solo dopo 4 GB.
- **Receiver**: buffer dei segmenti fuori ordine entro Wr; a ogni segmento risponde subito con
  l'ACK di rcv_nxt. Se è uguale al precedente l'ACK è duplicato e porta `dupCount` (1, 2, 3…),
  le ripetizioni consecutive contate dal receiver: è il "dup n" disegnato sulla pastiglia. La
  colonna dell'ACK è quella del segmento che l'ha provocato.
- **Timer e RTO** (RFC 6298): un solo timer, sul segmento più vecchio non riscontrato.
  RTO = SRTT + max(G, 4·RTTVAR) con G = 1 ms; prima misura SRTT = R, RTTVAR = R/2; poi RTTVAR
  con la SRTT vecchia, quindi SRTT. Prima della prima misura vale `cfg.timeout` ("RTO iniziale",
  letto a ogni uso). L'RTT si misura dalla chiamata a `send()`, quindi comprende l'attesa in coda
  di trasmissione. G serve perché su un canale regolare RTTVAR tende a 0: senza, l'RTO coincide con
  l'RTT e il timer scade nell'istante in cui arriva l'ACK.
- **Karn**: nessuna misura se l'ACK copre un segmento ritrasmesso, anche non l'ultimo.
- **Backoff**: a ogni timeout l'RTO raddoppia fino a `RTO_MAX` = 60 s; torna quello calcolato
  quando un ACK fa avanzare snd_una.
- **Fast retransmit** al terzo ACK duplicato (`DUP_ACK_THRESHOLD`); la fast recovery c'è solo
  con Reno e NewReno (F5b, F7).
  Dopo una ritrasmissione di snd_una (fast retransmit o timeout) i duplicati non ritrasmettono più
  finché un ACK nuovo non fa avanzare snd_una (una forma ridotta della "recover" di NewReno, vedi
  sotto). Il conteggio dei duplicati
  non si azzera al timeout, così coincide con il "dup n" del receiver.
- **Interfaccia**: `formatEvent` e `DiagramContext` ricevono la MSS e scrivono finestre e
  snd_una in byte; i numeri nelle caselle e nei frame dati sono verticali; con TCP la distanza
  arriva al massimo a `TCP_MAX_DISTANCE` (= 6, ricavata dalla geometria: oltre, il numero di
  5 cifre non sta nel segmento in volo).

## TCP: controllo di flusso e di congestione (F5b)

Senza i parametri nuovi (`congestion`, `readRate`, `bottleneckBuffer`) TCP si comporta come in
F5a: i link e i file di riferimento di `replay.test.ts` si ripetono identici.

- **cwnd** (`congestion`: `'tahoe' | 'reno' | 'newreno'`), in segmenti con frazioni, come nel Kurose:
  parte da 1, ssthresh iniziale = buffer del receiver. Slow start +1 per ACK nuovo, congestion
  avoidance +1/cwnd. A ogni perdita ssthresh = max(cwnd/2, `SSTHRESH_MIN` = 2). Tahoe: cwnd = 1 e
  slow start. Reno: al terzo duplicato cwnd = ssthresh + 3 e fast recovery (+1 per duplicato, a
  ssthresh al primo ACK nuovo); al timeout come Tahoe. Al timeout si ritrasmette solo snd_una:
  con il collo di bottiglia lo slow start può perdere più segmenti di fila, e ogni buco dopo il
  primo costa un timeout con Reno (senza SACK, vedi sotto).
- **NewReno** (F7, RFC 6582): alla fast retransmit `recover` = snd_nxt (indice esclusivo). In
  fast recovery un ACK nuovo che non arriva a `recover` è parziale (`sender.partialAck`): cwnd scende di quanto
  riscontrato e sale di 1, il nuovo snd_una si ritrasmette subito, il timer riparte
  ("Slow-but-Steady") e si resta in fast recovery; l'ACK che copre `recover` la chiude come in
  Reno. Dopo un timeout `recover` non si aggiorna. Con una sola perdita NewReno e Reno inviano gli
  stessi segmenti negli stessi istanti (un test lo controlla).
- **rwnd**: il receiver conserva anche i segmenti in ordine non ancora letti; rwnd = readPtr + Wr −
  rcv_nxt (il bordo destro non arretra mai) e viaggia in `Frame.window`, in byte. Un ACK con lo
  stesso numero ma un'altra finestra non è un duplicato. La lettura dell'applicazione è un orologio
  della `Simulation` (`readRate`, segmenti al secondo; `setReadRate`), che chiama
  `ReceiverProtocol.read()`: con la finestra passata da 0 a più di 0 il receiver invia un ACK di
  aggiornamento (`windowUpdate`).
- **Finestra effettiva** = min(⌊cwnd⌋, rwnd), oppure rwnd (al più Wr) senza controllo di congestione.
  `SenderView.flow` (`FlowView`) la espone con cwnd, ssthresh, fase e persist; la `Simulation`
  emette un evento `flow` quando cambia.
- **Persist timer** (`TimerKind` `'persist'`): con rwnd = 0 e nulla in volo parte con l'RTO e
  raddoppia fino a 60 s. Alla scadenza il sender manda una sonda (`probe`), il segmento successivo
  intero o snd_una; se il receiver non ha posto risponde con un ACK non duplicato con rwnd 0
  (`receiver.full`). Una scadenza del persist timer non conta fra i timeout.
- **Collo di bottiglia** (`ChannelConfig.bottleneckBuffer` = K): conta solo i segmenti del sender
  in attesa nella coda di trasmissione. Un segmento che trova la linea occupata e K segmenti già in
  coda è scartato subito (`Flight.overflow`): non occupa la linea, non usa il generatore casuale né
  le regole di guasto, e nelle statistiche conta in `overflow`, non in `lost`.
- **Interfaccia**: `CwndModel` (`src/ui/cwnd-chart.ts`, senza DOM) ricava dagli eventi `flow` e
  `trace` la storia di cwnd, ssthresh e rwnd, le fasi e i segni di timeout, fast retransmit e ACK
  parziale (quest'ultimo in legenda solo con NewReno, `CwndContext.partialAck`);
  `CwndView` la disegna nella vista "cwnd" e `exportCwnd` la scrive in SVG. Le statistiche
  sostituiscono "U teorico" con la media nel tempo di cwnd (Tahoe, Reno, NewReno) o di rwnd
  (lettura lenta). Nella vista Finestre gli ACK di TCP sono pastiglie verticali (`ackLayoutOf`,
  `markerHeight`) e le variabili delle stazioni stanno in un riquadro (`TCP_GUTTER`).

## TCP: SACK (F8)

Opzione `sack` di `SimConfig` e `ProtocolConfig` (casella "SACK", chiave del link `sack=1`),
indipendente dal controllo di congestione: c'è anche con "Nessuno", perché la fast retransmit c'è
sempre. Senza l'opzione i link e i file di riferimento restano identici.

- **Receiver** (RFC 2018): se ci sono segmenti fuori ordine ogni ACK porta `Frame.sack`, fino a
  `SACK_MAX_BLOCKS` = 3 blocchi `[inizio, fine)` in byte di segmenti contigui. Il primo è quello che
  contiene il segmento arrivato per ultimo, anche se duplicato; senza buchi l'opzione manca. La
  traccia `receiver.sendAck` porta gli stessi blocchi in `TraceParams.sack`.
- **Sender** (RFC 6675 semplificato, senza "pipe"): la tabella `sacked` raccoglie i segmenti oltre
  snd_una riscontrati dai blocchi; i blocchi non allineati alla MSS, sotto snd_una od oltre snd_nxt
  si scartano. Il recupero SACK va dalla fast retransmit finché snd_una non arriva a `recover`, con
  qualunque controllo di congestione: a ogni ACK duplicato dopo il terzo, e a ogni ACK nuovo che
  non arriva a `recover`, si ritrasmette il primo buco non ancora ritrasmesso sotto il segmento più
  alto riscontrato (`sender.sackRetransmit`). Queste ritrasmissioni, come la fast retransmit, non
  occupano la finestra; cwnd segue il controllo scelto.
- Un ACK parziale di NewReno con il buco già ritrasmesso non lo ritrasmette di nuovo
  (`sender.partialAckResent`, nessun segno nel grafico di cwnd).
- Al timeout la tabella si azzera: i blocchi non sono una garanzia, il receiver può scartare quei
  dati.
- **Interfaccia**: i segmenti della tabella sono nello stato "Riscontrato fuori ordine" della vista Finestre
  (`SenderView.acked`, come i frame riscontrati fuori ordine di Selective Repeat). La pastiglia dell'ACK aggiunge
  dopo numero e "dup n" il primo blocco e quanti altri ("S1700–2200 +1", `sackLabel`); tutti i
  blocchi (`sackBlocks`) sono nel registro e nel suggerimento del diagramma, non nell'etichetta,
  che sarebbe tagliata. Le intestazioni degli SVG esportati scrivono "NewReno + SACK".

## TCP: connessione e ACK ritardato (F9)

Opzione `connection` di `SimConfig` (casella "Connessione", chiavi del link `conn=1` e `seg=n`,
i segmenti da inviare). La `Simulation` sceglie dal seme i numeri iniziali veri (ISN) e li passa
in `ProtocolConfig.connection`; senza l'opzione nulla cambia (sempre ESTABLISHED, primo byte 0).

- **Numeri relativi**, come Wireshark: SYN = 0, dati da 1, FIN = 1 + n·MSS. SYN e FIN consumano un
  numero e hanno una colonna: il SYN la −1 (`SYN_COLUMN`), il FIN quella dopo l'ultimo segmento.
  `ClientConnView` (snd_una, snd_nxt) e `ServerConnView` (rcv_nxt, assente in LISTEN) danno i
  numeri già spostati: la UI non calcola nulla.
- **Stati** (`TcpState`) del client e del server; le tracce che li cambiano portano
  `params.state`, che registro e diagramma mostrano.
- **Timer del receiver**: `EndpointContext.startTimer` vale anche per il server, i timer hanno
  `side: 'receiver'` e la scadenza torna al receiver (`onTimeout`). Il timer del server
  (`tcp-server`) ritrasmette SYN-ACK e FIN con backoff; `timeWait` (2·MSL = 4 × l'RTO iniziale) e
  `delayedAck` non contano fra i timeout.
- **ACK ritardato** (`delayedAck`, casella "ACK ritardato", chiave `dack=1`, indipendente dalla
  connessione): `ProtocolConfig.delayedAck.wait` = 2·L/R, fisso (con L/R = 0 non c'è attesa). Un
  segmento nuovo, in ordine e senza fuori ordine nel buffer aspetta il secondo
  (`receiver.delayAck`); il secondo, o la scadenza (`receiver.delayedAckTimeout`), fa partire un
  ACK solo. Fuori ordine, buchi riempiti, duplicati, sonda, FIN hanno l'ACK subito; ogni segmento
  che porta un riscontro (ACK, aggiornamento della finestra, FIN del server) annulla l'attesa. Il
  sender non cambia: cwnd cresce di 1 per ACK, quindi più lentamente.
- **Interfaccia**: `src/ui/connection.ts` (funzioni pure) dà colonne, testi e stati delle caselle
  SYN e FIN; SYN, FIN e RST sono pastiglie del colore di chi le manda (`controlLabel`), il timer del
  server sta sopra le caselle del receiver, una colonna a destra; quello dell'ACK ritardato è più
  piccolo. Nel diagramma SYN, FIN e RST sono linee con la freccia, gli stati sono nelle colonne
  delle finestre, l'attesa dell'ACK ritardato non si disegna. Contatori: regola A (vedi la
  roadmap, F9 passo 2).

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

Il gruppo TCP è un percorso a tappe (F6): titoli "TCP 1 · …" … "TCP 11 · …" nell'ordine del menu,
testi che si aprono con "Novità", "Parametro nuovo" e "Già visto" (solo tappe precedenti; un test
lo controlla). `TRY_EXAMPLES` dà i "Prova tu" di ogni scheda della spiegazione (`HelpTab`): TCP
ha due schede, `tcp` con le tappe 1–5 e `tcpcc` con le 6–11; la guida si apre sulla seconda se
sono attivi il controllo di congestione o la lettura lenta (`initialTab`).

**Modalità lezione (F7).** Un esempio può avere `questions`: per ciascuna l'istante virtuale, il
numero di risposte, quella giusta e l'eventuale variante `when` (chiavi del link sostituite, per
esempio `cc=n` in TCP 10). Testi in `q.<esempio>.<n>`, `.a1`…, `.why`. `src/ui/lesson.ts`, senza
DOM, sceglie le domande che valgono per la corsa confrontando la firma di parametri e azioni
(`signature`): ogni cambiamento le sospende. `app.ts` ferma il tempo all'istante della domanda e
non lo fa avanzare (Avvia, spazio, passo) finché non si risponde. Il link porta `dom=1`; gli
esempi senza domande la ignorano. `tests/unit/lesson.test.ts` esegue ogni corsa e controlla che la
domanda non cada su un evento e che la risposta giusta accada dopo, prima della domanda successiva.
Dal passo 3 di F10 tutti gli esempi hanno domande. In quelli senza `stopAt` (si cambiano i
parametri) la spiegazione completa torna alla chiusura dell'ultima domanda, e il test guarda i
primi 20 s. Una variante `when: { p: 'sr' }` vale dopo la scelta nel menu del protocollo, che
cambia solo `config.protocol`: un test lo controlla.

**Caricamento (F10).** `<html class="booting">` tiene l'app invisibile, ma già impaginata, finché
`src/main.ts` non l'ha costruita e i font non sono pronti (al più 1 s); poi compare con una
dissolvenza di 150 ms. Se il codice tarda più di 300 ms compare la schermata `#boot`, solo HTML e
CSS: un frame dati va e torna un ACK. Non ha testo da tradurre, perché la lingua si legge dal link
solo dopo. Le sue regole e i colori della palette predefinita stanno in uno `<style>` nell'head di
`index.html`, non in `styles.css`. Così valgono dal primo istante anche con `npm run dev`, dove
`styles.css` arriva dopo il codice e i rettangoli SVG senza stile sarebbero neri. Un test confronta
quei colori con `palettes.ts`. Se l'avvio fallisce, la schermata mostra `boot.error`.

**Percorso, glossario ed esercizi (F10).** `PATH` (`examples.ts`) mette in fila gli esempi per i
pulsanti "Precedente" e "Successivo" del riquadro: i tre protocolli, il canale avanzato, le tappe
TCP. La scheda "Glossario" della spiegazione delle tecniche nasce da `GLOSSARY`
(`src/ui/glossary.ts`, testi `gl.*`). Gli esercizi della finestra della distanza sono in
`src/ui/exercises.ts` (testi `xr.*`): risposta, tolleranza e link del caso. `checkAnswer`
accetta virgola o punto, e "Prova nel simulatore" apre il link con `loadLink`, come un esempio ma
senza riquadro. Un test ricalcola ogni risposta dai parametri del link.

## Eventi

`SimEvent` (vedi `src/core/simulation.ts`): `frame-sent`, `frame-arrived`, `frame-lost`,
`frame-dropped`, `frame-retimed`, `timer-started`, `timer-stopped`, `timeout`, `delivered`,
`trace` e, con TCP, `flow` (finestra effettiva, cwnd, ssthresh, fase). Tutti finiscono anche in `sim.log`, il registro strutturato esportabile.

## Vista delle finestre: ACK cumulativo

Quando la base del sender avanza, le caselle appena riscontrate passano a "Riscontrato" una dopo
l'altra (70 ms ciascuna, al più 350 ms in tutto) e solo dopo il bordo sinistro della finestra le
lascia; il bordo destro segue subito, così i segmenti inviati dopo l'ACK restano dentro la
finestra. Le caselle già riscontrate (Selective Repeat) non hanno passo; un nuovo avanzamento
completa all'istante l'animazione in corso; con "riduci animazioni" tutto cambia subito. È solo
disegno, a tempo reale (`AckSweep` in `src/ui/geometry.ts`): la simulazione non aspetta.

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
- Finestra del sender da `sender.windowSlide` (con TCP F5b la dimensione dagli eventi `flow`);
  atteso del receiver = numero di consegne fatte, con TCP il numero dell'ACK inviato (solo quando
  cambia, non a ogni duplicato).
  Le etichette le scrivono in numeri di sequenza (modulo 2^k), come le vede il protocollo; con
  TCP in byte (finestra del sender [primo…ultimo segmento], receiver "atteso rcv_nxt").

Fra gli assi resta l'85% dello spazio (`SPAN_CUT`): il resto va alle etichette dei frame e a
quelle delle finestre e degli stati, scritte un po' più piccole (`WIN_FONT`).

Le etichette a destra del receiver si troncano con "…" prima della colonna delle finestre
(`ellipsize`); il testo intero sta nel suggerimento. I suggerimenti usano il riquadro delle
spiegazioni (`src/ui/tip.ts`), non `<title>`: ogni gruppo ha `data-tip` e una chiave stabile
`data-tip-key` (`setSvgTip`), e dopo ogni ridisegno `reattachTips` sposta il riquadro aperto
sull'elemento nuovo con la stessa chiave. L'SVG esportato non ha suggerimenti. `DiagramView` (`src/ui/diagram.ts`) disegna
solo l'intervallo visibile; `exportDiagram` usa le
stesse funzioni su tutto l'intervallo 0…now, con i colori della palette scritti nel file.
