# Glossario e revisione dei nomi (F10)

Per ogni concetto il termine scelto (IT/EN), le varianti eliminate e dove comparivano. Le chiavi
citate sono quelle di `src/ui/i18n/it.ts` ed `en.ts`. Il test `tests/unit/glossary.test.ts`
impedisce che le varianti scartate tornino. La scheda "Glossario" dell'app (passo 3, testi `gl.*`
in `src/ui/glossary.ts`) spiega agli studenti gli stessi termini.

## Decisioni (17/12/2026), applicate nel passo 2

- **D1:** `DATA 3` nel registro, nel diagramma e nella guida, con `(#5)` dopo quando serve
  (anche in TCP: `DATA 200 (#3)`); la pastiglia resta col solo numero. Anche `SYN 0` e `FIN 401`
  nel registro, come sulla pastiglia; il SYN-ACK conserva "seq … e ACK …" perché porta due numeri.
- **D2:** `ACK 4` ovunque.
- **D3:** con TCP ogni testo comune visibile ha la sua versione `chiave.tcp` con "segmento"
  (elenco in `TCP_TEXTS`, `src/ui/i18n/index.ts`); l'app la sceglie da sé.
- **D4, D5, D8, D9:** come proposto qui sotto ("Scartati dal router", "deleted" in inglese,
  "riscontrati fuori ordine", apostrofo ’, "Outline" in inglese). Unica differenza: l'ACK che il
  sender ignora si chiama ovunque "ACK n duplicato: ignorato", come nel registro (è un ACK
  duplicato, ripetuto dal receiver).
- **D6:** `rcv_nxt 402` nel diagramma TCP, ottenuto con la variante `dg.win.expected.tcp` invece
  di una chiave nuova `dg.win.rcvNxt`.
- **D7:** nel registro resta `TIMEOUT` in maiuscolo, come segnale d'allarme.
- **Test:** sì, poche regole sicure.

## 1. Definizioni

| Concetto                                            | IT                                              | EN                                                    | Note                                                                |
| --------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------- |
| Unità che viaggia (SaW, GBN, SR)                    | frame                                           | frame                                                 |                                                                     |
| Unità che viaggia (TCP)                             | segmento                                        | segment                                               |                                                                     |
| Dato del livello superiore                          | messaggio                                       | message                                               | `#n` è il suo numero progressivo, non trasmesso                     |
| Riscontro                                           | ACK; verbo _riscontrare_, _riscontrato_         | ACK; _acknowledge_, _acknowledged_, _acknowledgement_ | mai "confermare" come termine tecnico                               |
| Il canale non consegna, a caso                      | **perso** (contatore Persi)                     | **lost**                                              |                                                                     |
| L'utente o l'esempio lo toglie                      | **eliminato** (contatore Eliminati)             | **deleted**                                           |                                                                     |
| Chi riceve lo butta via (receiver, coda del router) | **scartato**                                    | **discarded**                                         |                                                                     |
| Il sender riceve un ACK che non serve               | **ignorato**                                    | **ignored**                                           |                                                                     |
| Nella prosa, il fatto generico                      | perdita, perso                                  | loss, lost                                            | "un frame perso" va bene nei titoli e nelle guide                   |
| Finestre                                            | Ws, Wr                                          | Ws, Wr                                                | mai N (verificato: solo "torna indietro di N", nome del protocollo) |
| Variabili SaW/GBN/SR                                | base, prossimo, atteso                          | base, next, expected                                  |                                                                     |
| Variabili TCP                                       | snd_una, snd_nxt, rcv_nxt, rwnd, cwnd, ssthresh | idem                                                  |                                                                     |
| Etichette di protocollo (non si traducono)          | DATA, ACK, dup, SYN, FIN, RST, SYN-ACK          | idem                                                  |                                                                     |

## 2. Discordanze trovate

### D1. Come si scrive un frame dati

| Dove                                                           | Oggi                           |
| -------------------------------------------------------------- | ------------------------------ |
| Pastiglia                                                      | `3`                            |
| Diagramma (`dg.data`)                                          | `seq 3`                        |
| Registro, eventi del canale (`format.ts` `frameName`)          | `DATA seq 3 perso`             |
| Registro, sender (`trace.sender.send`, `retransmit`)           | `invia DATA #5 (seq 3)`        |
| Registro, receiver (`trace.receiver.accept`, `buffer`, …)      | `DATA seq 3 accettato come #5` |
| Registro TCP (`trace.sender.fastRetransmit`, `sackRetransmit`) | `segmento #3 (seq 200)`        |
| Registro TCP (`trace.receiver.delayAck`)                       | `segmento seq 200`             |
| Guida dei protocolli (`ph.f.data`)                             | `DATA 3`                       |
| Figura della distanza (`distance-help.ts`)                     | `DATA` (senza numero: va bene) |

**Proposta:** `DATA 3` ovunque nel testo (registro, diagramma, guida), in parallelo con `ACK 4`;
`#5` solo fra parentesi dopo: `invia DATA 3 (#5)`, `DATA 3 accettato come #5`. Anche in TCP
`DATA 200 (#3)` al posto di "segmento #3 (seq 200)". La pastiglia resta col solo numero (la forma
dice già che è un dato).

Alternativa: diagramma col solo numero, come la pastiglia, se `DATA 3` risulta troppo largo.

### D2. Come si scrive un ACK

`ACK seq 4` negli eventi del canale (`frameName`: "ACK seq 4 perso") contro `ACK 4` nel resto del
registro, nel diagramma e nella legenda. Il numero dell'ACK non è un numero di sequenza.
**Proposta:** `ACK 4` ovunque.

### D3. Frame o segmento nei testi comuni a tutti i protocolli

Testi che compaiono anche con TCP e dicono "frame":

- etichette: `params.lossData` "Perdita frame dati", `legend.f.data` "Frame dati…",
  `legend.frames` "Frame in volo", `legend.t.frame`, `stage.label`;
- registro: `trace.sender.timeout` "TIMEOUT sul frame #n", `dg.tip.timer` "Timer del frame #n";
- suggerimenti: `stats.sent.tip`, `stats.retx.tip`, `stats.lost.tip`, `stats.dropped.tip`,
  `params.lossData.tip`, `params.jitter.tip`, `params.reorder.tip`, `params.duplicate.tip`,
  `legend.i.mouse`, `legend.i.touch`, `legend.i.keys`, `stage.hint`.

**Proposta:** varianti `.tcp` per le etichette e per i testi del registro e del diagramma (si
leggono di continuo); per i suggerimenti e i comandi un termine che vale per tutti
("pacchetto"? oppure "frame o segmento"), oppure varianti `.tcp` anche lì. Da scegliere.

Alternativa minima: "frame" come termine generico nei controlli comuni, con una nota nella guida.

### D4. Perso, eliminato, scartato, ignorato

Già coerenti: contatori Persi/Eliminati, `event.lost`, `event.dropped`, la legenda "Perso dal canale
(✕) o eliminato". Da sistemare:

- `trace.receiver.outOfWindow` "fuori finestra: **ignorato**", mentre la legenda del diagramma
  (`dg.explain.discard`) lo chiama scartato. **Proposta:** "scartato".
- `stats.overflow` "**Scartati dal buffer**": si confonde con il buffer del receiver
  (`trace.receiver.full` "buffer pieno, scartato"). **Proposta:** "Scartati dal router".
- Lo stesso fatto con due testi: `trace.sender.ackIgnored` "ACK n duplicato: ignorato" e
  `stage.ackIgnored` "ACK n già ricevuto: ignorato". **Proposta:** uno solo, "già ricevuto".
- **EN:** l'utente che elimina è "deleted" in legenda, eventi e contatore, ma "dropped" negli
  esempi (7 testi `ex.*`) e in `stats.dropped.tip`. "Dropped" in rete vuol dire di solito scartato
  dal router (tail drop). **Proposta:** "deleted" per l'utente, "discarded" per router e receiver.

### D5. Riscontro e conferma

- `ph.tcpcc.sack` "come i frame **confermati** di Selective Repeat": la legenda dice
  "Riscontrato fuori ordine". **Proposta:** "riscontrati fuori ordine".
- Il nome interno dello stato (`confirmed` in `geometry.ts`) resta: è codice.
- EN: "acknowledgement" (grafia britannica, come la formattazione en-GB dei numeri), già uniforme.

### D6. Variabili

- TCP: il riquadro scrive `rcv_nxt 402`, il diagramma `atteso 402` (`dg.win.expected` usato anche
  per TCP). **Proposta:** chiave `dg.win.rcvNxt` = "rcv_nxt 402" per TCP.
- SaW/GBN/SR: "base / prossimo / atteso" coerenti fra riquadro, diagramma, registro e
  suggerimenti.

### D7. Timeout e maiuscole

Tre forme: "TIMEOUT sul frame #n" (registro), "Timeout" (contatore e parametro), "timeout" (prosa,
diagramma). **Proposta:** maiuscolo solo a inizio etichetta; nel registro "timeout sul frame #n"
in minuscolo, oppure tenere TIMEOUT come segnale d'allarme, come "CONSEGNA ERRATA". Da scegliere.

Nomi dei protocolli: nei testi sempre per intero (GBN e SR non compaiono mai): va bene così.

### D8. Nomi dei parametri citati nei testi

- `ex.tcp-slow-start.text` cita "Buffer del **collo di bottiglia**", ma il controllo si chiama
  "Buffer del **router**" (`params.bottleneck`). **Proposta:** citare "Buffer del router"; nella
  prosa "la coda del router (il collo di bottiglia)".
- Nel passo 2 si ricontrolla ogni citazione di un controllo negli esempi e nelle guide.

### D9. Tipografia

- Apostrofo diritto in `params.read` "Lettura dell'applicazione" e `legend.r.unread`
  "dall'applicazione"; altrove sempre ’. **Proposta:** ’ ovunque (correzione diretta).
- **EN** `legend.w` "**Frame**: send window (top)…": "frame" vuol dire anche il frame del
  protocollo. **Proposta:** "Outline: send window…".

## 3. Test contro le varianti vietate (proposta)

Un test in `tests/unit/` con, per lingua, un elenco di espressioni vietate (per esempio
`/ACK seq/`, `/confermat/`, `/\bdropped\b/` in EN) che fallisce se ricompaiono in `it.ts` o
`en.ts`. Poche regole sicure, nessun controllo linguistico generico.
