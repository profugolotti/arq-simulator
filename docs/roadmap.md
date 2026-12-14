# Roadmap

| Fase   | Contenuto                                                                                                                                                                                                                                                                            | Stato                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| **F1** | Motore: scheduler, RNG con seme, canale (ritardo, L/R, perdite, guasti, drop/accelera); Stop-and-Wait, GBN, SR con k bit; test di scenario e di proprietà; CI                                                                                                                        | ✅ completata                |
| **F2** | UI SVG a finestra scorrevole con timer; controlli (play/pausa, passo, velocità ×0.25–×4); click sui frame per eliminare/accelerare; legenda; log eventi; i18n IT/EN; accessibilità (ARIA, riduzione movimento, alto contrasto); smoke test Playwright; pubblicazione su GitHub Pages | ✅ completata                |
| **F3** | Diagramma spazio-tempo esportabile in SVG; pannello metriche (throughput, utilizzo U = 1/(1+2a), ritrasmissioni); scenari salvabili/importabili (JSON con seme e guasti)                                                                                                             | in verifica                  |
| **F4** | Canale avanzato: riordino, duplicazione, jitter                                                                                                                                                                                                                                      | in verifica                  |
| **F5** | TCP minimo: snd_una/snd_nxt, ACK cumulativi, 3 dupACK → fast retransmit, RTO Jacobson/Karels + Karn, rwnd, cwnd Tahoe/Reno con grafico                                                                                                                                               | F5a in verifica, F5b da fare |
| **F6** | Opzionali: SACK, fast recovery completo, modalità lezione con domande "cosa succede adesso?"                                                                                                                                                                                         | da valutare                  |

## Decisioni di F2 (13/12/2026)

Scelte emerse provando il simulatore in vista dell'uso in classe; non si deducono tutte dal codice.

**Ritmo e tempi**

- La sorgente è sempre pronta (`ratePerMinute = Infinity`): la finestra resta piena e i frame
  partono uno dopo l'altro. Niente comandi "Invia un frame", "Invio automatico" o "Ritmo": il
  motore li supporta ancora, l'interfaccia no.
- ~~Ritardo di propagazione e tempo di trasmissione non sono parametri~~: superata in F3a2, vedi
  "Distanza (in frame)" nelle decisioni di F3. La propagazione resta fissa (1,5 s) e il ritmo
  dell'animazione si regola solo con la velocità di simulazione.
- Velocità ×1 = 0,56 ms simulati per ms reale (`TIME_SCALE` in `src/ui/app.ts`).
- Timeout predefinito 4 s (in F3a2 diventa automatico, vedi sotto).
- Il seme non è un parametro visibile: casuale all'apertura e a ogni Ricomincia, letto dal link
  (`s=`) se presente, così uno scenario condiviso si ripete identico.

**Disegno**

- Le code restano ferme; la vista scorre in modo fluido (ease-in-out, 1,4 s) quando la finestra
  supera i 3/4 dell'area visibile.
- Durante L/R il frame esce dalla casella, poi si propaga (in F3a2: modello testa e coda);
  accelerare o rallentare crea un nuovo ancoraggio (`reanchor`), senza salti.
- Etichette temporanee che spiegano gli eventi: al receiver "già ricevuto → ACK n" e
  "fuori ordine: scartato → ACK n", al sender "ACK n già ricevuto: ignorato" (una per lato).
- Gli ACK che ripetono un riscontro già inviato portano `Frame.duplicate` e sono disegnati
  tratteggiati con la scritta "dup". La crocetta di un frame perso resta visibile a lungo.
- In GBN, se si perde il frame #0, il receiver risponde ACK 2^k − 1 ("nessun frame in ordine"):
  è la convenzione standard; l'etichetta compare sotto la prima casella.

**Interfaccia**

- Barra: protocollo e palette in menu a discesa, play/passo/ricomincia, velocità, modalità
  lezione (LIM), lingua, pulsante "?" (anche tasto ?) che apre la legenda del protocollo in uso.
  ~~Etichette di palette e lingua, modalità lezione~~: superato in F3, vedi sotto.
- Suggerimenti (title) su tutti i comandi; l'avviso "Finestra sicura / non sicura" spiega al
  passaggio del mouse perché esiste il limite di finestra (testo diverso per GBN e SR, cenno a TCP).
- Mouse sul frame: sinistro elimina, destro accelera ×2, centrale rallenta ÷2; su LIM un tocco
  elimina.

## Decisioni di F3 (13/12/2026)

F3 si divide in quattro passi, ciascuno con i suoi test: **F3a** metriche, **F3a2** distanza in
frame, **F3b** diagramma spazio-tempo, **F3c** scenari salvabili.

- **U teorico con la formula del libro**, U = min(1, N/(1+2a)), accanto all'**utilizzo misurato**
  (tempo in cui il sender trasmette / tempo trascorso, ritrasmissioni comprese) e all'**efficienza
  utile** (solo i frame consegnati correttamente). Con ACK di lunghezza zero e senza perdite il
  misurato coincide con il teorico.
- **Distanza (in frame)** (F3a2, al posto di "a resta fisso" deciso all'inizio di F3): il controllo
  è il parametro a = T_prop / T_tx, fra 1 e 12 a passi di 0,5 (iniziale 5,5; `a=` nel link).
  T_prop resta 1,5 s e cambia L/R = T_prop / a, così l'RTT e il ritmo dell'animazione restano
  quasi uguali. Ipotesi: v costante, frame dati lunghi un MTU, **ACK di lunghezza zero** (niente
  piggybacking; da rivedere in F5 per TCP). Il pulsante tondo "?" apre una finestra con il
  diagramma spazio-tempo di Stop-and-Wait, i tempi (T_tx, T_prop, RTD, ciclo), a e U, le ipotesi
  e la tabella dei casi reali (LAN, fibra cittadina, dorsale, satellite).
- **Timeout automatico**: cambiando la distanza diventa (T_tx + 2·T_prop) · 1,15, arrotondato per
  eccesso al mezzo secondo; poi si può cambiare a mano. Un link con `to=` mantiene il suo valore.
- **Il timer parte quando l'ultimo bit del frame è uscito** (fine di L/R), non quando il frame
  entra in coda di trasmissione (`Simulation.startTimer`, `Channel.lastTxEnd`). Prima, con la
  sorgente satura, SR faceva ritrasmissioni spurie anche senza perdite.
- **Disegno "testa e coda"**: il frame esce dalla casella allungandosi durante L/R, viaggia lungo
  canale / a (quindi a frame stanno in fila fra sender e receiver) e all'arrivo rientra nella
  casella del receiver accorciandosi. L'ACK è una pastiglia di misura fissa.
- Conseguenze sul canale e su GBN: in GBN, dopo un timeout, il timer riparte dopo aver rimesso in
  coda le ritrasmissioni; accelerare o rallentare un frame agisce solo sul viaggio (non arriva mai
  prima che il suo ultimo bit sia uscito); un frame perso sparisce durante la propagazione, dopo
  essere uscito tutto. Un link senza `to=` ma con `a=` usa il timeout automatico.
- Per F3b: `timer-started.t` è l'istante della richiesta, l'avvio vero è `timer.start`.
- I link condivisi prima di F3a2 non si ripetono identici (L/R 272,7 ms invece di 269, ACK
  istantaneo, timer e perdite con i nuovi tempi).
- **Diagramma spazio-tempo** come seconda vista dell'area centrale, con un selettore
  "Finestre | Diagramma"; tempo verso il basso; esportazione in SVG autonomo (colori risolti, font generico).
  Dettagli decisi per F3b: solo lettura (le azioni sui frame restano nella vista Finestre, nel
  diagramma un suggerimento al passaggio del mouse), scala del tempo fissa con zoom −/+ (20…200
  px/s, iniziale 60), la vista segue l'istante corrente finché l'utente non scorre da sé
  (poi in F3c: frecce in sovrimpressione, vedi sotto), esportazione solo SVG (tutto da t = 0,
  intestazione con protocollo e parametri). Etichette che si sovrapporrebbero vengono omesse (restano nel suggerimento).
  Revisione dopo la prima prova: comandi (−/+, esporta) sulla riga delle schede, niente caselle
  per le finestre; etichette in numeri di sequenza ("seq 6", finestra "[6 7 0 1]", "atteso 7"),
  l'indice assoluto solo nel suggerimento; esito al receiver come simbolo sull'asse (✓ ✕ ▢);
  di più spostamenti di finestra ravvicinati resta l'ultimo; colonne "Finestra" nell'intestazione
  e una breve spiegazione al passaggio del mouse su ogni etichetta, al posto di una legenda.
  Timer: si disegnano solo quelli scaduti; gli altri passando con il mouse sull'etichetta "seq n"
  (in Selective Repeat quattro o più timer insieme erano illeggibili).
  Vista "Entrambe" sulla LIM: rimandata. F3b completata il 13/12/2026.
- **Velocità** fino a ×16 (aggiunti ×8 e ×16; `v=` nel link fino a 16): con a grande e molti frame
  serve per arrivare in fretta al punto interessante.
- **Scenari**: file JSON separato dal registro eventi; azioni dell'utente registrate con istante
  virtuale e frame identificato da tipo + indice + n-esima trasmissione, così lo stesso scenario
  gira in GBN e in SR; "Ricomincia" invariato, nuovo comando "Ripeti scenario". Menu **Esempi**
  con scenari pronti. Azioni anche nel link: da decidere in F3c. _Superata dalle decisioni di
  F3c più sotto: niente file, azioni nel link, "Ricomincia" ripete lo scenario._
- CSP: tolto `data:` da `img-src`, non usato da nessuna risorsa.
- **Spiegazione delle tecniche ARQ** (prima di F3b): pulsante tondo "?" accanto al menu del
  protocollo, finestra con una scheda per tecnica (Stop-and-Wait, Go-Back-N, Selective Repeat;
  TCP in F5), aperta su quella in uso. Ogni scheda: idea, diagramma spazio-tempo con una perdita
  (stesse convenzioni del simulatore: a = 2, ACK di lunghezza zero con il numero del frame
  riscontrato, timer avviato a fine trasmissione, ACK "dup" tratteggiati), sender e receiver,
  numeri di sequenza e finestra massima, efficienza (formula del libro; valori correnti solo nella
  scheda in uso), pro e contro, "Prova tu" (diventerà cliccabile con gli Esempi di F3c).
- **Palette e lingua in menu a discesa senza etichetta**: le palette sono un menu a discesa di
  strisce con i loro colori principali (un `<select>` nativo mostra solo testo, quindi è un
  elenco ARIA "listbox" aperto da un pulsante; il nome è nell'etichetta accessibile e nel
  suggerimento); la lingua resta un `<select>` IT / EN.
- **Modalità lezione tolta**: lo zoom del browser (Ctrl +) ingrandisce testi e animazione allo
  stesso modo; `lez=1` nei link vecchi viene ignorato. Il nome resta libero per le domande
  "cosa succede adesso?" di F6. Con una finestra aperta le scorciatoie da tastiera non agiscono.

## F3c: scenari ed Esempi (decisioni del 13/12/2026)

- **Scenario solo nel link** (`x=`), niente file JSON: si condivide con un clic e gli Esempi sono
  link. Il file si potrà aggiungere se servirà.
- **Azioni legate al frame, non all'istante**: tipo + colonna + n-esima trasmissione e punto del
  viaggio, così lo stesso guasto si ripete anche cambiando protocollo.
- **Perdite casuali legate all'identità del frame** (cambia il canale): con lo stesso seme
  Go-Back-N e Selective Repeat perdono gli stessi frame. I link con perdite creati prima di F3c
  non si ripetono identici.
- **Registrazione sempre attiva**, nessun pulsante "Registra": "Scenario: n azioni registrate"
  nel pannello Parametri, con la ✕ per cancellarle. **Ricomincia** ripete le azioni e, se ce ne
  sono, tiene il seme (tutto identico); senza azioni sceglie un seme nuovo come prima. Cambiare
  protocollo o parametri mantiene le azioni.
- **Menu Esempi** (nove esempi, tre per tecnica) e riquadro **"Cosa osservare"** sopra l'area
  centrale, che resta finché non lo si chiude (`es=` nel link); i "Prova tu" hanno il pulsante
  "▶ Guarda l'esempio". Un esempio tiene palette, lingua e velocità in uso e parte subito.
- **Vista nel link** (`vista=d`).
- **Gli esempi si fermano da soli** a fenomeno concluso (`stopAt`, istante virtuale verificato dai
  test), con "Fine dell'esempio" nel riquadro; a ogni ripartenza con l'esempio aperto si fermano
  di nuovo lì. Quelli in cui si cambiano i parametri (distanza, finestra) non si fermano.
- **Diagramma: frecce in sovrimpressione** al posto di "Torna ad adesso", che non si capiva:
  in basso "vai alla fine" quando la vista non segue la simulazione, in alto "torna all'inizio"
  quando si è più di una schermata dopo l'inizio.
- **Il seme non compare nell'interfaccia**: tolto dalla nota dei parametri, dall'intestazione
  dell'SVG esportato e dai nomi dei file (`arq-gbn-diagramma.svg`, `arq-gbn-registro.json`); i
  testi parlano di "stesse perdite". Resta nel link e nel registro JSON esportato.
- **Statistiche e registro eventi nello stesso riquadro, a schede** (il registro non stava nella
  finestra ed è meno usato); filtri ed esportazione JSON sulla riga delle schede. Per fare spazio
  agli Esempi la scritta "Protocollo" nella barra è solo per i lettori di schermo.
- Revisione (13/12/2026), confermate: "Protocollo" solo per i lettori di schermo, contatore
  delle azioni nel pannello Parametri, "consegna errata" breve nel diagramma, riquadro "Cosa
  osservare" che resta anche se si cancellano le azioni, confronto Go-Back-N / Selective Repeat
  nel gruppo Selective Repeat. Le statistiche stanno su una riga quando il riquadro è largo almeno
  880 px (contatori più stretti delle tre metriche); più stretto, vanno su due righe.

## F4: canale avanzato (decisioni del 13/12/2026)

- **Jitter** _j_ (0–50%): ogni frame impiega un tempo casuale tra T_prop·(1−j) e T_prop·(1+j),
  **senza scambiare l'ordine** (un frame non arriva prima di quello partito subito prima). Il
  riordino ha un controllo a parte, così i due fenomeni si mostrano separatamente.
- **Riordino** _r_ (0–50%): con probabilità _r_ un frame subisce un ritardo extra casuale di
  2–4 T_tx e viene superato dai successivi (modello netem). Vale per dati e ACK.
- **Duplicazione** _d_ (0–50%): un solo controllo per dati e ACK; la copia arriva 0,2–1 T_prop
  dopo l'arrivo normale dell'originale (se il riordino ha ritardato l'originale, la copia può
  arrivare prima) ed è disegnata tratteggiata. Il receiver risponde anche alle copie.
- **Sezione "Canale avanzato"** richiudibile in fondo al pannello Parametri, chiusa all'inizio;
  il titolo segnala "attivo" se un valore è diverso da zero; si apre da sola se il link o un
  esempio porta valori non nulli.
- **Timeout automatico invariato**: i timeout prematuri sono la lezione (aggancio per l'RTO di
  TCP in F5); con il canale avanzato attivo un avviso spiega che può scadere troppo presto.
- **Ritardi extra limitati** e avviso quando i frame vecchi possono essere scambiati per nuovi
  (giro dei numeri di sequenza, il problema che TCP risolve con l'MSL). Il test di proprietà si
  estende al canale avanzato con parametri sicuri; un test apposito mostra il fallimento.
  L'avviso (`isWrapRisk`) segnala ogni caso possibile, anche raro: con i parametri
  dell'interfaccia il jitter non dà mai problemi e Go-Back-N con N = 4 regge il riordino, mentre
  Stop-and-Wait e Selective Repeat con la finestra massima sbagliano spesso (fino al 65% delle
  prove con riordino 0,3).
- **Statistiche su una riga** (passo 2): con il canale avanzato i riquadri sono 13 e stanno su
  una riga solo da 1100 px di riquadro; fra 880 e 1100 px vanno su due righe pari (7 + 6). Con il
  canale normale resta la regola degli 880 px.
- **Avviso della finestra** (revisione del passo 2): con il rischio di giro il riquadro giallo non
  dice più "Finestra sicura" ma "Finestra entro il limite (N ≤ …): sicura solo senza riordino né
  copie", sopra l'avviso rosso.
- **Statistiche** "Ritrasmessi già arrivati" e "Arrivati più volte", visibili solo con il canale
  avanzato attivo. Si contano sul canale, per colonna, indipendentemente dal protocollo: in
  Go-Back-N comprendono i frame arrivati e scartati fuori ordine (una perdita con N = 4 dà 3
  ritrasmissioni, di cui 2 già arrivate). Così si vede che Go-Back-N rimanda frame già arrivati e
  Selective Repeat no. (Decisione del 13/12/2026, dopo il passo 1: i nomi iniziali "Ritrasmessi
  inutili" e "Duplicati al receiver" non erano esatti per Go-Back-N.)
- **Link**: `j=`, `r=`, `d=` solo se diversi da zero. Le nuove estrazioni casuali usano chiavi
  separate (`Rng.fork`), così i link esistenti si ripetono identici; la copia duplicata è distinta
  nell'identità delle azioni registrate. Quattro nuovi esempi: Stop-and-Wait con jitter (timeout
  prematuro), Go-Back-N contro Selective Repeat con riordino (k = 4, N = 4: entrambi sicuri),
  duplicazione, Selective Repeat con riordino e k = 3, N = 4 (frame vecchio scambiato per nuovo).
- **Timeout automatico e jitter** (scoperto nel passo 4): il timer parte a fine trasmissione,
  quindi il margine del timeout automatico (T_tx più il 15 %, arrotondato) assorbe il jitter.
  Alla distanza iniziale il solo jitter fa scadere il timer solo oltre ± 33 %; l'esempio
  "Stop-and-Wait: jitter" usa un timeout di 3,5 s, poco più del tempo medio di andata e ritorno.
- **Esempi** in un gruppo "Canale avanzato" del menu: Stop-and-Wait con jitter, Go-Back-N contro
  Selective Repeat con riordino, copie in Selective Repeat, frame vecchio scambiato per nuovo.
  Semi scelti perché il fenomeno compaia presto; ognuno si ferma da solo.
- **Ordine di lavoro**: canale e test → interfaccia (pausa per la revisione) → link e scenari →
  esempi e documentazione.

## F5: proposta (approvata il 14/12/2026)

Il TCP della roadmap è molto: affidabilità (numeri in byte, ACK cumulativi, fast retransmit, RTO
adattivo) e controllo di flusso e di congestione (rwnd, cwnd, Tahoe/Reno). Proposta, con la
raccomandazione indicata per ogni punto; le decisioni si prendono una domanda alla volta.

1. **Dividere F5 in due parti.** F5a: TCP affidabile (numerazione, ACK, buffer, fast retransmit,
   RTO adattivo). F5b: rwnd e cwnd (slow start, congestion avoidance, Tahoe e Reno) con il
   grafico di cwnd. Raccomandato: sì, F5a si può usare in classe da sola. **Deciso (14/12): sì,
   due parti, ciascuna con proposta, revisione e commit propri.**
2. **Numeri in byte con segmenti di misura fissa** (MSS = 100 byte): seq 0, 100, 200…, ACK = prossimo
   byte atteso ("ACK 400"). Alternativa: numerare i segmenti 0, 1, 2 come negli altri protocolli.
   Raccomandato: byte, è la differenza principale da far vedere; 100 perché i numeri restano corti. **Deciso (14/12): byte, MSS = 100.**
3. **Numeri a 32 bit**: k fissato dal protocollo (come Stop-and-Wait), nessun giro dei numeri nelle
   durate simulate. La colonna resta l'indice del segmento, solo per il disegno. **Deciso (14/12): 32 bit
   fissati, si parte da 0 (il suggerimento spiega che nei TCP reali il primo numero è casuale).**
4. **Receiver come nei TCP reali**: conserva i segmenti fuori ordine (come Selective Repeat) e
   risponde subito con l'ACK cumulativo del prossimo byte atteso, quindi ACK duplicati. Niente ACK
   ritardato (eventualmente F6). **Deciso (14/12): sì, risposta
   immediata a ogni segmento, niente ACK ritardato.**
5. **Un solo timer** sul segmento più vecchio non riscontrato (RFC 6298); al timeout si ritrasmette
   solo quel segmento e l'RTO raddoppia (backoff). **Deciso (14/12): sì; l'RTO raddoppia
   fino a un tetto e torna al valore calcolato quando un ACK fa avanzare snd_una.**
6. **RTO adattivo** (Jacobson/Karels: SRTT, RTTVAR, RTO = SRTT + 4·RTTVAR) con l'algoritmo di Karn
   (nessun campione dai segmenti ritrasmessi). Il cursore Timeout diventa "RTO iniziale". I valori
   SRTT, RTTVAR e RTO si vedono accanto al sender e nel registro. Con il jitter di F4 si vede l'RTO
   che si adatta. **Deciso (14/12): sì; "RTO iniziale" vale fino alla prima misura, ogni
   misura nel registro, niente minimo di 1 s.**
7. **Fast retransmit** al terzo ACK duplicato, senza fast recovery (che riguarda cwnd: F5b). Nel
   disegno gli ACK duplicati sono numerati (dup 1, 2, 3). **Deciso (14/12): soglia fissa 3; si ritrasmette snd_una e il timer
   riparte; i duplicati successivi non fanno nulla finché un ACK nuovo non fa avanzare snd_una.**
   **Deciso (14/12, passo 1): lo stesso vale dopo un timeout (la "recover" di
   NewReno), altrimenti i duplicati dei segmenti già in volo ritrasmettono di nuovo lo stesso segmento.**
8. **Finestra fissa in segmenti** in F5a (il cursore N, limite sicuro irrilevante con 32 bit);
   in F5b diventa min(rwnd, cwnd). **Deciso (14/12): cursore "Finestra N (segmenti)" con i byte nel
   suggerimento; per TCP niente riquadro sul limite della finestra; in F5b diventa la rwnd.**
9. **Interfaccia**: TCP come quarta voce del menu del protocollo; etichette snd_una, snd_nxt,
   rcv_nxt al posto di base e prossimo; una scheda TCP nella spiegazione delle tecniche. **Deciso (14/12): come proposto, più SRTT, RTTVAR e RTO accanto al
   sender. Numeri in byte ovunque: nelle caselle e nei segmenti in volo scritti in verticale
   (5 cifre in 56 px), pastiglie degli ACK larghe quanto serve, numero del segmento sotto le
   caselle come l'indice di oggi.**
   **Deciso (14/12, revisione del passo 2): "dup n" sulla pastiglia è il conteggio del receiver
   (ripetizioni consecutive dello stesso ACK); con TCP la distanza a arriva al massimo a 6, perché
   il numero in byte (5 cifre) stia in verticale nel segmento in volo.**
10. **Esempi** (gruppo TCP): fast retransmit contro timeout; RTO che si adatta al jitter; riordino
    che provoca una fast retransmit inutile (perché si aspettano 3 duplicati e non 1). **Deciso (14/12): quattro esempi nel gruppo TCP: fast retransmit;
    ultimo segmento perso, si aspetta l'RTO; RTO che si adatta al jitter; riordino e fast
    retransmit inutile.**
11. **Test**: scenari in `tests/unit/tcp.test.ts`, TCP nel test di proprietà (anche con jitter,
    riordino e copie, dove con 32 bit deve sempre consegnare tutto), mutation check. **Deciso (14/12): scenari (perdita in mezzo, ultimo segmento perso, ACK
    perso, raddoppio dell'RTO, Karn), RTO confrontato con valori calcolati a mano, proprietà anche
    con canale avanzato, golden invariati, mutation check. Ordine: 1) protocollo e test; 2) interfaccia, poi pausa per la revisione (screenshot solo rame e italiano); 3) esempi, scheda
    TCP, documentazione e giro completo di palette, inglese ed e2e.**

### F5a: attuazione (14/12/2026)

- Passi 1 e 2: protocollo, test e interfaccia (vedi docs/architecture.md, "TCP (F5a)").
- Passo 3: quattro esempi nel gruppo TCP. "Ultimo segmento perso" è reso con una finestra di
  3 segmenti: la sorgente è sempre satura, quindi un ultimo segmento non c'è, ma dopo il segmento
  perso ne partono solo 2 e i duplicati non bastano (come per l'ultimo di un trasferimento). Gli
  esempi con jitter e riordino stanno nel gruppo TCP, non in quello del canale avanzato.
- Scheda TCP nella spiegazione delle tecniche, con il diagramma di una fast retransmit; legenda
  con gli ACK in byte e "dup n"; intestazione dell'SVG esportato con MSS e RTO iniziale.

## Spunti per F3 (discussi il 13/12/2026, vedi sopra)

- **Utilizzo U = 1/(1+2a)**: con propagazione e L/R fissi il rapporto a è costante. Va deciso se
  mostrarlo come valore fisso, se reintrodurre un parametro "a" solo nel pannello metriche, o
  sostituirlo con l'utilizzo misurato (tempo in cui il canale trasmette / tempo totale).
- **Diagramma spazio-tempo**: il caso tipico da mostrare è la perdita in GBN (ACK duplicati,
  ritrasmissione dell'intera finestra) confrontata con SR (solo il frame perso).
- **SR, finestre sfasate**: quando si perde un ACK la finestra del receiver può essere avanti di
  una finestra intera rispetto a quella del sender; è il cuore della spiegazione di N ≤ 2^(k−1).
  Il diagramma o un'evidenziazione dovrebbe renderlo visibile.
- **Scenari salvabili**: il link contiene già protocollo, k, N, timeout, perdite, seme, palette,
  lingua; i guasti programmati (elimina/accelera) non sono ancora registrati.
- **Verso TCP (F5)**: gli ACK duplicati sono l'aggancio per la fast retransmit (3 dupACK); in TCP
  l'ACK indica il prossimo byte atteso, non l'ultimo ricevuto.

Origine: unione del piano di refactoring precedente (documento locale, non nel repository) con le decisioni del
13/12/2026. Rispetto al piano precedente sono state tolte le fasi di irrobustimento del codice
originale (M1–M2), vedi ADR 0001.
