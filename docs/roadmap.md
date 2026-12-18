# Roadmap

| Fase    | Contenuto                                                                                                                                                                                                                                                                            | Stato         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| **F1**  | Motore: scheduler, RNG con seme, canale (ritardo, L/R, perdite, guasti, drop/accelera); Stop-and-Wait, GBN, SR con k bit; test di scenario e di proprietà; CI                                                                                                                        | ✅ completata |
| **F2**  | UI SVG a finestra scorrevole con timer; controlli (play/pausa, passo, velocità ×0.25–×4); click sui frame per eliminare/accelerare; legenda; log eventi; i18n IT/EN; accessibilità (ARIA, riduzione movimento, alto contrasto); smoke test Playwright; pubblicazione su GitHub Pages | ✅ completata |
| **F3**  | Diagramma spazio-tempo esportabile in SVG; pannello metriche (throughput, utilizzo U = 1/(1+2a), ritrasmissioni); scenari salvabili/importabili (JSON con seme e guasti)                                                                                                             | ✅ completata |
| **F4**  | Canale avanzato: riordino, duplicazione, jitter                                                                                                                                                                                                                                      | ✅ completata |
| **F5**  | TCP minimo: snd_una/snd_nxt, ACK cumulativi, 3 dupACK → fast retransmit, RTO Jacobson/Karels + Karn, rwnd, cwnd Tahoe/Reno con grafico                                                                                                                                               | ✅ completata |
| **F6**  | Didattica: percorso a tappe verso TCP (9 esempi numerati), finestra del receiver per SR, spiegazioni in riquadro, guida TCP in due schede                                                                                                                                            | ✅ completata |
| **F7**  | NewReno (fast recovery completa) e modalità lezione con domande "cosa succede adesso?"; SACK rinviato                                                                                                                                                                                | ✅ completata |
| **F8**  | SACK (RFC 2018, recupero semplificato dall'RFC 6675) ed esempio TCP 11                                                                                                                                                                                                               | ✅ completata |
| **F9**  | Connessione TCP: apertura e chiusura (SYN, FIN, TIME_WAIT), numeri relativi, ACK ritardato; esempi TCP 12–14                                                                                                                                                                         | ✅ completata |
| **F10** | Rifinitura: glossario e coerenza dei nomi (IT/EN), prova in Firefox, apparato didattico                                                                                                                                                                                              | ✅ completata |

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

## F5b: proposta (approvata il 14/12/2026)

Controllo di flusso (rwnd) e di congestione (cwnd) sopra il TCP affidabile di F5a. Proposta, con la
raccomandazione per ogni punto; le decisioni si prendono una domanda alla volta.

1. **Da dove viene la congestione.** Oggi le perdite sono solo casuali o fatte dall'utente: cwnd
   reagirebbe, ma la congestione non nascerebbe dal traffico. A: solo perdite casuali e manuali.
   B: un **collo di bottiglia** con buffer limitato: la coda di trasmissione del sender (che il
   canale ha già) accetta al più K segmenti in attesa, gli altri vengono scartati (tail drop).
   Quando cwnd supera "capacità del tubo + K" si perde un segmento: il dente di sega nasce da solo
   e si vede che più buffer significa RTT più lunghi. Raccomandato: B, con K regolabile (cursore
   "Buffer del collo di bottiglia", solo per TCP); le perdite casuali restano. **Deciso (14/12):
   B, collo di bottiglia con buffer limitato.**
2. **Come si sceglie l'algoritmo.** A: un menu "Controllo di congestione" nei parametri di TCP con
   Nessuno (la finestra fissa di F5a), Tahoe, Reno. B: tre voci nel menu dei protocolli (TCP, TCP
   Tahoe, TCP Reno). Raccomandato: A; i link senza il nuovo parametro valgono "Nessuno", così gli
   esempi e i link di F5a restano identici. Il confronto Tahoe/Reno con le stesse perdite si fa
   cambiando il menu, come Go-Back-N/Selective Repeat. **Deciso (14/12): A, menu "Controllo di congestione" nei
   parametri di TCP; senza il parametro nel link vale "Nessuno".**
3. **Unità di cwnd e ssthresh.** In segmenti (MSS), con frazioni in congestion avoidance
   (+1/cwnd per ACK, si inviano i segmenti interi), come Kurose; i byte nel suggerimento.
   cwnd iniziale 1 MSS (i TCP di oggi partono da 10, RFC 6928: lo si dice nel suggerimento),
   ssthresh iniziale = buffer del receiver. Raccomandato: sì. **Deciso (14/12): A, in segmenti con frazioni, cwnd
   iniziale 1 MSS, ssthresh iniziale = buffer del receiver.**
4. **Tahoe e Reno secondo la macchina a stati di Kurose.** Tahoe: a ogni perdita (timeout o
   3 duplicati) ssthresh = cwnd/2, cwnd = 1, slow start. Reno: al timeout come Tahoe; ai
   3 duplicati ssthresh = cwnd/2, cwnd = ssthresh + 3 e **fast recovery** (+1 per ogni altro
   duplicato, cwnd = ssthresh al primo ACK nuovo). NewReno (ACK parziali) e SACK restano in F6.
   Raccomandato: sì; la regola di F5a "dopo una ritrasmissione di snd_una i duplicati non
   ritrasmettono più" resta. **Deciso (14/12): A, macchina a stati del Kurose con fast recovery
   di Reno; NewReno e SACK in F6.** **Deciso (14/12, dopo il passo 2): al timeout si ritrasmette solo
   snd_una, come nella macchina del Kurose. Con il collo di bottiglia lo slow start può perdere
   più segmenti di fila e ogni buco dopo il primo costa un timeout: l'esempio del dente di sega
   usa parametri misurati (per esempio a = 1,5, buffer 8, K = 3: 4 fast retransmit, nessun
   timeout); la soluzione vera (NewReno, SACK) resta in F6.**
5. **rwnd e lettura dell'applicazione.** Oggi il receiver consegna subito, quindi rwnd sarebbe
   sempre il buffer intero e il controllo di flusso non si vedrebbe. Proposta: il cursore N
   diventa "Buffer del receiver (segmenti)" (come deciso in F5a) e un nuovo cursore "Lettura
   dell'applicazione" (segmenti al secondo, oppure "subito"). rwnd = buffer − byte ricevuti e non
   ancora letti; ogni ACK la porta. Raccomandato: sì, con "subito" come valore iniziale. **Deciso (14/12): A, cursori "Buffer del receiver
   (segmenti)" e "Lettura dell'applicazione" (iniziale: subito).**
6. **Finestra zero e persist timer.** Con rwnd = 0 il sender si ferma; se l'ACK che riapre la
   finestra si perde, i due aspettano per sempre. A: persist timer che invia una sonda (il
   segmento successivo; il receiver lo scarta se non c'è posto e risponde con la rwnd attuale).
   B: niente persist timer, ma niente perdita degli ACK di aggiornamento. Raccomandato: A, è un
   classico da verifica. **Deciso (14/12): A, persist timer con sonda di un segmento,
   intervallo che raddoppia.**
7. **Finestra del sender = min(cwnd, rwnd).** Il riquadro della finestra mostra la finestra
   effettiva con l'etichetta "min(cwnd 4, rwnd 8) = 4"; accanto al sender cwnd, ssthresh e lo
   stato (slow start, congestion avoidance, fast recovery). Al receiver un nuovo stato delle
   caselle: "ricevuto, non ancora letto dall'applicazione". Raccomandato: sì. **Deciso (14/12):
   A, riquadro unico con "min(cwnd, rwnd)", cwnd, ssthresh e fase accanto al sender, rwnd
   accanto al receiver, nuovo stato "ricevuto, non letto" nelle caselle.**

8. **rwnd nell'ACK.** A: sulla pastiglia ("400 w300"), più larga. B: solo nel suggerimento, nel
   registro e nel diagramma. Raccomandato: B quando la lettura è "subito" (rwnd sempre piena),
   A quando l'applicazione legge più lentamente. **Deciso (14/12): rwnd sulla pastiglia solo con
   lettura più lenta di "subito"; sempre nel suggerimento, nel registro e nel diagramma.**
9. **Grafico di cwnd.** Una terza vista "cwnd" accanto a Finestre e Diagramma: cwnd e ssthresh
   nel tempo, rwnd tratteggiata, i timeout e le fast retransmit segnati, le fasi colorate.
   Esportabile in SVG come il diagramma. Raccomandato: sì, attiva solo con Tahoe o Reno. **Deciso
   (14/12): A, terza vista "cwnd" con il tempo in secondi, esportabile in SVG.**
10. **Statistiche.** L'U teorico N / (1 + 2a) non vale più con una finestra che cambia. A: al suo
    posto "cwnd media" e "Throughput" (segmenti al secondo, contro la capacità 1/T_tx). B: lasciare
    U teorico calcolato con la finestra massima. Raccomandato: A, solo con Tahoe o Reno. **Deciso
    (14/12): con Tahoe o Reno "U teorico" diventa "cwnd media" (media nel tempo); "Utilizzo
    misurato" resta (è già il throughput sulla capacità); due contatori nuovi: "Scartati dal
    buffer" (collo di bottiglia, separati dai "Persi" casuali) e "Fast retransmit". Senza
    controllo di congestione le statistiche restano quelle di F5a.** **Deciso (14/12, alla
    revisione del passo 3): anche con "Nessuno", "Scartati dal buffer" compare quando la coda
    del collo di bottiglia è limitata, e con la lettura lenta "U teorico" diventa "finestra
    media" (media nel tempo di min(N, rwnd)). I link di F5a non hanno questi parametri: per loro
    non cambia nulla.**
11. **Esempi** (gruppo TCP): slow start e congestion avoidance fino alla prima perdita; dente di
    sega con il collo di bottiglia; Tahoe contro Reno con la stessa perdita; applicazione lenta
    e finestra zero, con la sonda del persist timer. **Deciso (14/12): questi quattro; niente esempio sul buffer
    grande (bufferbloat). Tahoe contro Reno: stessa perdita programmata, il testo invita a
    cambiare il menu. Finestra zero: l'ACK che riapre la finestra è eliminato con un guasto
    programmato.**
12. **Test e ordine di lavoro** come in F5a: 1) protocollo e test (scenari con cwnd e ssthresh
    calcolati a mano, Tahoe e Reno, finestra zero e sonda; proprietà: consegna completa,
    segmenti in volo ≤ min(cwnd, rwnd), cwnd ≥ 1; link di F5a e golden invariati; mutation
    check); 2) interfaccia e grafico, poi pausa per la revisione; 3) esempi, scheda e
    documentazione, giro completo di palette, inglese ed e2e. **Deciso (14/12): quattro passi. 1) canale: collo di
    bottiglia con tail drop e test (link e golden invariati); 2) protocollo: cwnd Tahoe/Reno,
    rwnd con lettura dell'applicazione, persist timer, test, proprietà e mutation check; breve
    resoconto senza fermarsi; 3) interfaccia e grafico, poi pausa per la revisione; 4) esempi,
    scheda, documentazione e giro completo.**

**Revisione del passo 3 (14/12):** ACK di TCP in verticale e più piccoli; caselle del sender in
attesa di ACK gialle e riscontrate dentro la finestra verdi (solo Selective Repeat), "ricevuto,
non letto" di TCP rosa; con un esempio aperto Ricomincia ripete lo stesso seme, e chiudere il
riquadro toglie anche le azioni dell'esempio; nel diagramma le etichette lunghe finiscono con
"…" (testo intero nel suggerimento) e "w" solo con la lettura lenta; con TCP un riquadro con le
variabili di sender e receiver, che toglie alle code 4 caselle.

**Passo 4 (14/12):** quattro esempi con parametri misurati: Tahoe con n = 10, a = 2,5, K = 3
(slow start, congestion avoidance, due perdite, nessun timeout); Reno con n = 10, a = 2, K = 4
(tre denti in due minuti); Tahoe contro Reno con il segmento 1200 eliminato (n = 16, a = 3);
finestra zero con n = 4, a = 3, lettura 1 ogni 2 s e l'aggiornamento eliminato (`xa3.2.500`).
Nella scheda TCP della spiegazione la sezione "Controllo di flusso e di congestione" con i suoi
quattro "Prova tu".

## F6: proposta (approvata il 15/12/2026)

Nata dalla revisione di F5b: arrivare a TCP per gradi e spiegare meglio controlli e meccanismi.
Le decisioni sono state prese una domanda alla volta; piano approvato il 15/12/2026.

1. **Percorso verso TCP.** Nessun controllo nuovo (né menu "Livello di TCP" né interruttori per
   funzione): esempi in successione, numerati, ciascuno introduce un meccanismo o un parametro
   tenendo fermi gli altri. RTO adattivo e fast retransmit restano sempre attivi: dove non sono
   ancora spiegati lo scenario li neutralizza (ritardo costante, nessuna perdita o finestra
   piccola) e il testo rimanda all'esempio che li tratta. **Deciso (15/12): C, esempi numerati.**
2. **Dove sta il percorso.** Sostituisce il gruppo TCP degli esempi: titoli "TCP 1 · …" … "TCP 9 · …",
   gli identificativi restano (i link salvati funzionano). Tappe: 1 da SR a TCP, byte e ACK
   cumulativo che copre un ACK perso (**nuovo**); 2 pochi ACK duplicati, si aspetta l'RTO (tcp-rto);
   3 RTO adattivo (tcp-jitter); 4 fast retransmit (tcp-fast-retransmit); 5 il riordino inganna il
   fast retransmit (tcp-riordino); 6 controllo di flusso e finestra zero (tcp-finestra-zero);
   7 collo di bottiglia, slow start e congestion avoidance (tcp-slow-start); 8 Reno e il dente di
   sega (tcp-dente-di-sega); 9 Tahoe contro Reno (tcp-tahoe-reno). Ogni riquadro apre con
   "Novità: …", "Parametro nuovo: …" e, dove serve, "Già visto: …". **Deciso (15/12): A,
   sostituisce il gruppo TCP.**
3. **Finestra del receiver per Selective Repeat.** Cursore "Finestra del receiver" da 1 a N,
   iniziale = N (nulla cambia per i link esistenti), solo per SR. Il massimo sicuro diventa
   N + finestra del receiver ≤ 2^k e l'avviso di consegna errata segue la nuova regola. Un esempio
   guidato confronta finestra del receiver N e 1. Go-Back-N e Stop-and-Wait non cambiano.
   Verifiche: proprietà di consegna completa, ordinata e senza duplicati per ogni finestra del
   receiver 1…N con perdite, riordino e duplicazione; consegna errata possibile solo oltre la
   regola; golden e link di SW, GBN, TCP identici; mutation check (receiver che ignora la finestra).
   **Deciso (15/12): A, solo SR.**
   **Aggiunta (15/12, passo 1): ACK cumulativo fuori finestra.** Con ACK solo individuali e
   W_r < N la regola non basta: il sender può trasmettere frame oltre la finestra del receiver, e
   se 2N > 2^k un frame "avanti" ha lo stesso numero di uno vecchio già consegnato (es. k = 3,
   N = 7, W_r = 1: il numero 0 può essere il frame 0 ritrasmesso o l'8). Riscontrarlo blocca il
   sender, ignorarlo lo fa ritrasmettere all'infinito. Deciso (A): con W_r < N il receiver risponde
   a ogni frame fuori finestra con un ACK cumulativo "≤ n" dell'ultimo frame consegnato in ordine
   (come Go-Back-N, vedi Tanenbaum e Bertsekas-Gallager); con W_r = N tutto resta come prima,
   golden di SR compresi. Link: chiave `wr`, solo se W_r < N.
4. **Spiegazioni in riquadro.** Al posto delle etichette native del browser un riquadro (circa
   320 px, fino a 4 righe) al passaggio del mouse e con il tasto Tab, su quasi ogni controllo,
   etichetta e statistica: cos'è; se c'è una formula, i parametri in breve; se il concetto è
   difficile, cosa rappresenta. Dove c'è posto un piccolo pulsante "?" apre lo stesso riquadro
   (la LIM si usa dal PC con il mouse). Testi riscritti in IT ed EN. **Deciso (15/12): B, con "?"
   dove c'è posto.**
5. **Guida dei protocolli.** Niente elenco dei parametri: la guida racconta i meccanismi partendo
   dal problema che risolvono, gli esempi lo fanno vedere. Le schede di Stop-and-Wait, Go-Back-N e
   Selective Repeat restano come sono: si integra solo ciò che manca (finestra del receiver e
   regola N + finestra del receiver ≤ 2^k in SR). TCP passa a due schede, "TCP affidabile" (tappe
   1–5) e "TCP: flusso e congestione" (tappe 6–9), ciascuna con un diagramma spazio-tempo: nella
   prima un ACK perso coperto dall'ACK cumulativo e un segmento perso recuperato con 3 ACK
   duplicati e fast retransmit; nella seconda lo slow start (1, 2, 4 segmenti per RTT, cwnd a
   fianco del sender). **Deciso (15/12): B, due schede; figura della seconda: A, slow start.**
6. **Dettagli da fissare durante il lavoro (raccomandazioni).** Chiave del link per la finestra
   del receiver: `wr`, omessa quando vale N. La guida aperta con TCP mostra la seconda scheda se
   sono attivi controllo di congestione o lettura lenta, altrimenti la prima.

**Piano (4 passi).** 1) Finestra del receiver SR: protocollo, parametro, link, avviso, test e
mutation check; breve resoconto, senza pausa. 2) Riquadro delle spiegazioni e pulsanti "?", testi
riscritti IT/EN; pausa per la revisione. 3) Percorso TCP: esempio 1 nuovo, testi degli altri 8
riscritti e numerati, esempio SR con la finestra del receiver, test degli scenari. 4) Guida: due
schede TCP con le figure, integrazione di SR, documentazione, giro completo (4 palette, EN, e2e);
pausa per la revisione.

**Passo 3 (15/12/2026): percorso TCP ed esempio della finestra del receiver.**

- Gruppo TCP del menu Esempi nell'ordine delle tappe, titoli "TCP 1 · …" … "TCP 9 · …" (IT ed EN);
  identificativi invariati. Il riquadro "Cosa osservare" va a capo dopo "Novità", "Parametro
  nuovo" e "Già visto" (`white-space: pre-line`); un test controlla che "Già visto" citi solo
  tappe precedenti.
- **TCP 1** (`tcp-ack-cumulativo`, nuovo): N = 4, nessuna perdita casuale, eliminato l'ACK 200;
  l'ACK 300 lo copre (3,8 s), nessun timeout. Il testo invita a scegliere Selective Repeat: stesso
  guasto, timeout del frame 1 e ritrasmissione; la pausa (8 s) copre anche quel caso.
- Testi riscritti perché ogni tappa usi solo ciò che è già stato spiegato: TCP 2 (RTO) introduce
  gli ACK duplicati senza fast retransmit e rimanda a TCP 3 e 4; l'algoritmo di Karn passa a TCP 3.
- **Selective Repeat: finestra del receiver Wr = 1 contro Wr = N** (`sr-finestra-receiver`,
  ultimo del gruppo SR): k = 3, N = 4, Wr = 1, frame 2 eliminato. I frame 3…5 fuori finestra
  ricevono ACK ≤1, ignorati; quattro timeout e ritrasmissione di 2…5. Portando Wr a 4 lo stesso
  guasto costa un solo timeout. Pausa a 11,5 s, che copre entrambi i casi.

**Passo 4 (15/12/2026): guida.**

- La spiegazione delle tecniche ha cinque schede: Stop-and-Wait, Go-Back-N, Selective Repeat,
  "TCP affidabile" e "TCP: flusso e congestione". Con TCP si apre la seconda se sono attivi il
  controllo di congestione o la lettura lenta, altrimenti la prima. I "Prova tu" delle due schede
  TCP sono le tappe 1–5 e 6–9, nell'ordine del percorso.
- Figura di "TCP affidabile": N = 4, l'ACK 100 si perde ed è coperto dall'ACK 200 cumulativo; poi
  si perde il segmento 200 e tre ACK 200 duplicati fanno scattare la fast retransmit (ACK 600).
  Figura della seconda scheda: slow start con 1, 2 e 4 segmenti per RTT, cwnd accanto al sender.
- La seconda scheda parte dal problema (receiver lento, rete lenta) e non ha le sezioni dei
  protocolli (sender e receiver, numeri di sequenza, pro e contro): controllo di flusso, controllo
  di congestione, efficienza (cwnd media, utilizzo misurato).
- Selective Repeat: receiver con finestra Wr, ACK cumulativo "≤ n" fuori finestra, regola
  N + Wr ≤ 2^k nella sezione dei numeri di sequenza, quarto "Prova tu" con Wr = 1 contro N.
- Diagramma spazio-tempo: i `<title>` nativi diventano il riquadro delle spiegazioni (revisione
  del passo 2); il riquadro resta agganciato anche se il disegno si rifà a ogni fotogramma.

## F7: proposta approvata (15/12/2026)

Problema di partenza (da F5b): Reno se la cava con **una** perdita per finestra; con più perdite
nella stessa finestra ogni buco dopo il primo costa un timeout (al timeout si ritrasmette solo
snd_una). Per questo l'esempio del dente di sega usa parametri scelti apposta.

**Deciso (15/12): C, ambito ridotto.** F7 comprende NewReno e la modalità lezione; **SACK resta
per dopo** (è la parte più costosa, soprattutto nel disegno). Le altre domande sono state poste
una alla volta e decise lo stesso giorno.

1. **NewReno: fast recovery completa.** In fast recovery un ACK "parziale" (copre solo una parte di
   ciò che era in volo alla perdita) rivela il buco successivo: si ritrasmette subito e si resta in
   fast recovery finché non è riscontrato tutto fino a `recover` (RFC 6582). Quarta voce del menu
   "Controllo di congestione": Nessuno, Tahoe, Reno, NewReno; link `cc=n`. Link ed esempi
   esistenti invariati. cwnd agli ACK parziali: A) regola completa dell'RFC 6582 (cwnd scende di
   quanto riscontrato e sale di 1 MSS); B) semplificata (cwnd resta ssthresh + 3 fino all'uscita).
   **Deciso (15/12): A.** Nota: in `src/core/protocols/tcp.ts` esiste già una regola "recover" che
   sopprime le ritrasmissioni ripetute; NewReno la estende.
   _Scelte nell'implementazione (passo 1):_ il timer riparte a ogni ACK parziale (variante
   "Slow-but-Steady"; l'RFC suggerisce solo al primo, con due perdite non cambia nulla); dopo un
   timeout `recover` non si aggiorna, perché la regola dell'RFC non è mai scattata in centinaia di
   simulazioni casuali: i duplicati dopo un timeout restano gestiti come in Reno. Codice di
   traccia nuovo `sender.partialAck`; il testo di `sender.fastRecovery` perde il prefisso "Reno:".
   Esempio TCP 10 (`tcp-newreno`): parametri di TCP 9, perdite 1300 e 1600, parte con Reno; alla
   pausa (34 s) Reno ha 1 timeout e 29 consegnati, NewReno nessun timeout e 42.
2. **Modalità lezione "cosa succede adesso?".** Domande scritte a mano negli **esempi**, 1–3 per
   esempio, ciascuna legata a un istante virtuale verificato dai test (come `stopAt`): la
   simulazione si ferma, nel riquadro "Cosa osservare" compaiono la domanda e 3–4 risposte; dopo la
   risposta un breve commento (giusto/sbagliato e perché), poi la simulazione riparte e mostra cosa
   succede davvero. Alternativa scartata per la prima versione: domande automatiche su eventi
   (testi generici). Scelte:
   - attivazione: interruttore "Con le domande" nel riquadro dell'esempio, chiave del link nuova
     `dom=1` (**deciso 15/12**; **non** `lez=1`, che i link vecchi contengono ancora e oggi è
     ignorata);
   - nessun punteggio salvato (niente `localStorage`); a fine esempio una riga "2 risposte giuste
     su 3", azzerata da riavvio o cambio d'esempio (**deciso 15/12**);
   - esempi iniziali (**deciso 15/12**, 13): `saw-frame-perso`, `gbn-perdita`, `sr-perdita`, le 9
     tappe TCP e il nuovo TCP 10; 1–3 domande ciascuno (25–35 in tutto, IT/EN). Negli altri
     esempi l'interruttore non compare e `dom=1` è ignorata; si aggiungeranno dopo la prova in
     classe.
3. **Esempio TCP 10 · Due perdite nella stessa finestra: Reno contro NewReno.** Stesso guasto, si
   cambia il menu e si confrontano timeout e cwnd. Parametri da misurare. Nella guida, scheda "TCP:
   flusso e congestione", sezione "Più perdite in una finestra" con il suo "Prova tu"; nessuna
   figura nuova salvo richiesta.
4. **Verifiche.** Scenari in `tcp.test.ts` per gli ACK parziali e i buchi multipli; proprietà di
   consegna (completa, ordinata, senza duplicati, senza timer residui) anche con NewReno e canale
   avanzato; golden e link esistenti identici; mutation check di NewReno; test che ogni domanda
   cada prima del fenomeno e che la risposta giusta sia ciò che poi succede.

**Piano approvato (15/12, 3 passi; TCP 10 approvato).** 1) NewReno: protocollo, test, menu, link, esempio TCP 10; breve
resoconto, senza pausa. 2) Modalità lezione: meccanismo, domande IT/EN sugli esempi scelti, test;
pausa per la revisione. 3) Guida, documentazione, giro completo (4 palette, EN, e2e); pausa per la
revisione.

**Passo 1 fatto** (commit 69341cc). **Passo 2 approvato** (commit 941dc2e). **Passo 3, aggiunta
decisa il 15/12:** nel grafico di cwnd un segno per l'ACK parziale di NewReno, con la sua voce in
legenda. **Passo 3 approvato (15/12).** Scelte nell'implementazione:

- Grafico di cwnd: l'ACK parziale è un triangolo **vuoto** (stessa forma e bordo della fast
  retransmit, riempito col colore di fondo), sulla curva prima che cwnd scenda; nessun colore
  nuovo. La voce "ACK parziale" compare in legenda, prima riga, solo con NewReno (anche nel file
  SVG esportato).
- Guida, scheda "TCP: flusso e congestione": sezione "Più perdite in una finestra" fra
  "Controllo di congestione" ed "Efficienza"; il suo "Prova tu" è la voce già aggiunta al passo 1
  (TCP 10). Nessuna figura nuova.
- Documentazione: README (NewReno, TCP 10, modalità lezione, stato), architecture.md (NewReno nella
  sezione F5b, modalità lezione fra gli esempi).
- Giro completo: `npm run check` (426 test), e2e (35), vista cwnd di TCP 10 con NewReno nelle 4
  palette e in inglese, sezione della guida in italiano e inglese.
- Legenda del grafico di cwnd: le etichette si misurano (canvas, carattere della pagina; nel file
  esportato sans-serif) invece di stimarle dal numero di lettere, che faceva sovrapporre
  "congestion avoidance" e "fast recovery"; si ridisegna quando il carattere è caricato.
- **Nomi delle finestre (deciso 15/12).** Un solo nome con pedice: **Ws** la finestra del sender,
  **Wr** quella del receiver, in tutti i testi IT/EN (parametri, avvisi, guida, figure, esempi,
  domande, intestazioni dei file esportati) e nella documentazione; cwnd e rwnd restano. Stop-and-Wait
  e Go-Back-N mostrano nei parametri "Finestra del receiver Wr" fissa a 1, disattivata, con la sua
  spiegazione al passaggio del mouse (`fixedReceiverWindow` nel descrittore). In TCP il parametro
  si chiama "Finestra del receiver Wr" (era "Buffer del receiver (segmenti)") e accanto al sender
  si legge Ws = Wr, Ws = rwnd o Ws = min(cwnd, rwnd). U teorico = Ws / (1 + 2a). Chiavi dei link
  (`n=`, `wr=`) e nomi nel codice invariati.

**Passo 2: scelte nell'implementazione:**

- 25 domande sui 13 esempi, 3 risposte ciascuna; la giusta in posizione variabile (1, 2 o 3).
  Dati in `examples.ts` (`questions`: istante, numero di risposte, giusta, variante `when`),
  testi `q.<esempio>.<n>`, `.a1`…, `.why`; logica pura in `src/ui/lesson.ts`.
- **Varianti.** Una domanda vale solo per la corsa per cui è scritta: l'esempio così com'è
  oppure con le chiavi di `when` cambiate (TCP 9 con Tahoe, TCP 10 con NewReno hanno la loro).
  Un altro parametro cambiato (anche dal vivo: perdite, RTO, lettura, collo di bottiglia) o un
  frame eliminato/rallentato a mano sospendono le domande che restano.
- **Testo dell'esempio nascosto.** Con le domande il riquadro "Cosa osservare" mostra
  un'introduzione al posto del testo, che racconterebbe le risposte; il testo torna alla fine,
  con il riepilogo "x risposte giuste su n".
- **Tempo fermo.** Finché non si risponde, Avvia, barra spaziatrice e passo singolo non fanno
  avanzare il tempo; il passo singolo non scavalca più né le domande né la fine dell'esempio.
  Dopo la risposta: ✓ sulla giusta, ✗ sulla scelta sbagliata, spiegazione e "Continua".
- **Interruttore** "Con le domande" accanto alla chiusura del riquadro, solo negli esempi con
  domande; accenderlo fa ripartire l'esempio da capo.
- **Verifiche.** Per ogni domanda un test esegue la sua corsa e controlla che la domanda non cada
  sull'istante di un evento e che ciò che dice la risposta giusta accada dopo, entro la pausa
  finale e prima della domanda successiva della stessa corsa; le premesse del testo ("sono
  arrivati 2 ACK duplicati") sono controllate anch'esse. E2e: giro completo su TCP 10 (con axe
  sul riquadro), link con `dom=1` per ognuno dei 13 esempi, TCP 9 con Tahoe, sospensione.

**Dopo il passo 3 (16/12).** Parametro TCP "Buffer del collo di bottiglia" rinominato "Buffer del
router" (la spiegazione al passaggio del mouse parla ancora del collo di bottiglia). Vista delle
finestre, per tutti i protocolli: le caselle riscontrate dall'ACK cumulativo si colorano una dopo
l'altra (70 ms ciascuna, al più 350 ms) prima che il bordo sinistro della finestra scorra; il bordo
destro segue subito. **F7 completata il 16/12/2026.**

**SACK (rinviato, poi ripreso in F8).** Casella "SACK" nei parametri TCP indipendente dal controllo di congestione
(`sack=1`); receiver con fino a 3 blocchi per ACK, il più recente per primo (RFC 2018); sender
che ritrasmette i buchi non coperti, uno per ACK duplicato entro cwnd (RFC 6675 semplificato, senza
"pipe"); disegno: caselle riscontrate con segno proprio, blocchi nella pastiglia dell'ACK, per
intero nel suggerimento del diagramma. Esempio previsto: TCP 11, stesso guasto di TCP 10.

## F8: proposta approvata (16/12/2026)

Problema di partenza: anche con NewReno il sender scopre **un buco per RTT** (ogni ACK parziale ne
rivela uno solo) e non sa quali segmenti dopo il buco sono già arrivati; nella vista delle finestre
restano tutti gialli. Con SACK il receiver elenca nell'ACK i blocchi già ricevuti oltre il buco.

1. **Attivazione.** Casella "SACK" nei parametri TCP, indipendente dal controllo di congestione
   (anche con "Nessuno": la fast retransmit c'è sempre), chiave del link `sack=1`; link ed esempi
   esistenti invariati.
2. **Receiver (RFC 2018).** Ogni ACK porta fino a 3 blocchi [inizio, fine) dei dati fuori ordine,
   il più recente per primo; nessun blocco se non ci sono buchi.
3. **Sender (RFC 6675 semplificato).** Tabella dei segmenti riscontrati con SACK. Alla terza dupACK
   ritrasmette il primo buco, come oggi; a ogni dupACK successiva ritrasmette il buco seguente non
   ancora ritrasmesso. Da decidere: A) "pipe" dell'RFC 6675 (segmenti fra snd_una e snd_nxt non
   riscontrati con SACK, meno i buchi considerati persi, più quelli già ritrasmessi; si
   ritrasmette solo se pipe < cwnd); B) più semplice, come annotato in F7: un buco per dupACK,
   senza pipe. Fast recovery e cwnd come NewReno; al timeout la tabella SACK si azzera (RFC 2018:
   i blocchi non sono una garanzia, il receiver può scartarli).
4. **Disegno.** Le caselle del sender riscontrate con SACK usano lo stato **"Confermato"** già
   esistente (verde, come in Selective Repeat): nessun colore nuovo, e si vede il legame fra i due
   protocolli. Pastiglia dell'ACK: il numero e, se ci sono blocchi, "S1500–1800" del primo blocco
   più "+1"/"+2" per gli altri; tutti i blocchi nel registro e nel suggerimento del diagramma.
5. **Esempio TCP 11 · Due perdite con SACK.** Stesso guasto di TCP 10 con NewReno e SACK: entrambi
   i buchi ritrasmessi nello stesso RTT; 1–2 domande della modalità lezione. Nella guida, scheda
   "TCP: flusso e congestione", un paragrafo in "Più perdite in una finestra" e il suo "Prova tu".
6. **Verifiche.** Scenari in `tcp.test.ts` (blocchi del receiver, ordine e limite a 3; ritrasmissione
   di più buchi; blocchi persi con l'ACK; timeout con SACK); proprietà di consegna con SACK e canale
   avanzato; golden e link esistenti identici; mutation check; test delle domande di TCP 11.

**Deciso (16/12):** sender **B** (un buco per dupACK, senza pipe); pastiglia dell'ACK
"S1500–1800 +1" da provare a vista; piano in 3 passi approvato. F3–F6 segnate completate.

**Piano approvato (3 passi).** 1) Protocollo e test, casella e link; breve resoconto. 2) Disegno,
registro, diagramma, TCP 11 con domande; pausa per la revisione. 3) Guida, documentazione, giro
completo (4 palette, EN, e2e); pausa per la revisione.

**Passo 1 fatto (16/12).** Opzione `sack` nella configurazione, casella "SACK (riscontri
selettivi)" sotto il controllo di congestione, chiave del link `sack=1`. Receiver: blocchi contigui
dei segmenti fuori ordine, per primo quello del segmento arrivato per ultimo (anche se duplicato),
al più 3; l'opzione c'è solo con dei buchi. Sender: tabella dei segmenti riscontrati con SACK
(blocchi non allineati, sotto snd_una o oltre snd_nxt scartati), mostrata come "Confermato" nella
vista delle finestre; azzerata al timeout. Scelte da confermare:

- il **recupero SACK** va dalla fast retransmit fino a `recover` con **qualunque** controllo di
  congestione (anche Nessuno, Tahoe e Reno, che esce dalla fast recovery al primo ACK nuovo): a ogni
  ACK duplicato dopo il terzo, e a ogni ACK nuovo che non arriva a `recover`, si ritrasmette il primo
  buco non ancora ritrasmesso sotto il segmento più alto riscontrato con SACK. cwnd segue il
  controllo scelto; le ritrasmissioni dei buchi, come la fast retransmit, non occupano la finestra.
- NewReno, ACK parziale con il buco già ritrasmesso: nessuna seconda ritrasmissione, nuova traccia
  `sender.partialAckResent` (nessun segno nel grafico di cwnd); il buco ritrasmesso col duplicato ha
  la traccia `sender.sackRetransmit`. Testi provvisori, da rivedere nel passo 2.
  Risultato con il guasto di TCP 10: 7 e 9 ritrasmessi insieme a 8 s, fast recovery finita a 10 s
  invece che a 12 s; Reno con SACK non ha più il timeout.

**Passo 2 fatto (16/12).** Pastiglia dell'ACK in verticale: numero, "dup n" e poi il primo blocco
con quanti altri ("1300 dup 4 S1700–2200 +1"); la pastiglia si allunga (circa metà del canale nel
caso più lungo di TCP 11). Registro: "invia ACK … e SACK 1700–1800, 1400–1600 (byte già ricevuti
oltre il buco)"; la ritrasmissione di un buco è annunciata anche agli screen reader, come la fast
retransmit. Diagramma: i blocchi solo nel suggerimento dell'ACK, perché nell'etichetta la colonna
è stretta e tagliava anche il "dup n" (scelta mia, da confermare). Etichetta accessibile dell'ACK
con i blocchi. Legenda TCP con SACK: "Riscontrato con SACK" (stato Confermato) e l'ACK con SACK.
Intestazioni degli SVG esportati: "NewReno + SACK"; file del grafico `arq-tcp-newreno-sack-cwnd.svg`.
Esempio **TCP 11 · Due perdite con SACK** (`tcp-sack`), vista Finestre, pausa a 34 s: il 1600
riparte a 19,5 s (quarto duplicato) invece che a 24 s, fine della fast recovery a 24,5 s invece
che a 27,5 s, 46 consegnati alla pausa contro 42; togliendo SACK è la corsa di TCP 10 con NewReno.
Due domande (19,3 s: che cosa fa il quarto duplicato con i blocchi; 23,8 s: l'ACK parziale con il
1600 già ripartito). "Prova tu" 6 della scheda TCP: flusso e congestione già aggiunto (serve al test
del percorso); il paragrafo della guida resta per il passo 3.

**Revisione del passo 2 (16/12).** Confermate le scelte del passo 1 (recupero SACK con ogni
controllo di congestione, nessuna seconda ritrasmissione con l'ACK parziale, `sack=1` nel link
anche con altri protocolli); etichetta del diagramma senza SACK e ordine "numero, dup, SACK"
accettati così. Correzioni: la legenda del grafico misura il testo SVG disegnato (il canvas poteva
misurare con un altro carattere e "congestion avoidance" si sovrapponeva alla voce successiva) e si
ridisegna quando si apre la scheda; la scheda "cwnd" si chiama "Finestra di congestione"
("Congestion window") e al passaggio del mouse spiega cwnd.

**Passo 3: da fare.**

1. Guida, scheda "TCP: flusso e congestione", sezione "Più perdite in una finestra": paragrafo su
   SACK (blocchi dell'RFC 2018 nell'ACK, il più recente per primo, al più 3; un buco ritrasmesso
   per ACK duplicato, RFC 6675 semplificato senza pipe; segmenti riscontrati con SACK come i frame
   confermati di Selective Repeat; al timeout la tabella si azzera). Il "Prova tu" n. 6 (TCP 11)
   c'è già: verificare che compaia.
2. Documentazione: `docs/architecture.md` (opzione `sack`, `Frame.sack`, `TraceParams.sack`,
   tracce `sender.sackRetransmit` e `sender.partialAckResent`), README se elenca le funzioni,
   tabella delle fasi con F8 "in verifica". La modifica locale di `docs/architecture.md` è solo nei
   fine riga: ripristinarla o includerla con le modifiche vere.
3. Un e2e per SACK: il link con `sack=1` spunta la casella, la pastiglia mostra "S…", togliere la
   spunta toglie la chiave dal link.
4. Giro completo: `npm run check`, e2e, TCP 11 nelle 4 palette (pastiglie, caselle verdi, legenda)
   e in inglese (testi, legenda, suggerimento della scheda Finestra di congestione), legenda del
   grafico senza sovrapposizioni in italiano e in inglese.
5. Problema già presente, non di F8: la proprietà "jitter senza perdite" di Go-Back-N fallisce
   circa una volta su 3000 corse (seme 950258135, controesempio seed 33877, a ≈ 10,39, k = 2,
   jitter ≈ 0,42). Da proporre a parte.

**Passo 3 fatto (16/12).** Guida: paragrafo su SACK in "Più perdite in una finestra" (scheda TCP:
flusso e congestione); il "Prova tu" n. 6 compare. Nella scheda "TCP affidabile", sezione "Numeri
di sequenza e finestra", una nota su MSS, MTU e frammentazione IP (richiesta durante il passo).
Documentazione: sezione "TCP: SACK (F8)" in `docs/architecture.md`, README, F8 "in verifica".
E2e: il link con `sack=1` spunta la casella, alla prima domanda di TCP 11 la pastiglia mostra
"S…" e il registro i blocchi, togliere la spunta toglie la chiave, la guida mostra il paragrafo e
il "Prova tu". Giro completo: `npm run check` e 36 e2e verdi; TCP 11 nelle 4 palette e in inglese,
grafico di cwnd senza sovrapposizioni in italiano e in inglese. Correzioni emerse dal giro:

- la domanda 1 di TCP 11 citava i blocchi 1700–2200 e 1400–1600, ma il quarto duplicato porta
  1700–1900 e 1400–1600 (pastiglia "S1700–1900 +1"): testo e spiegazione corretti;
- in inglese "SACK (selective acknowledgements)" usciva dal pannello Parametri: ora "SACK
  (selective ACKs)".

Da valutare in revisione: la pastiglia più lunga (quarto duplicato) passa sotto la scritta
"3 ACK duplicati → fast retransmit" sopra il canale. Resta il punto 5 (flake di GBN), da proporre a
parte.

**Revisione del passo 3 (17/12):** approvato così com'è, sovrapposizione della pastiglia compresa.
F8 completata.

**Flake di Go-Back-N risolto (17/12).** Causa nel canale, non nel protocollo: con il jitter un
frame che arriverebbe prima del precedente viene agganciato al suo istante, ma l'arrivo si
calcolava come (floor − txEnd) + txEnd, che per arrotondamento poteva valere 2·10⁻¹³ ms meno di
floor. Il frame veniva elaborato prima del precedente, Go-Back-N lo scartava come fuori ordine e il
timer scadeva (seme 33877, k = 2, Ws = 2, a = 10,33, jitter 0,41). Ora `Channel.transmit` calcola
l'istante con `max(floor, txEnd + viaggio)` e ne ricava il viaggio: a pari istante decide l'ordine
di invio. Test di regressione in `channel.test.ts` e `go-back-n.test.ts` (falliscono senza la
correzione); la proprietà è passata con 20 000 corse per Stop-and-Wait, Go-Back-N e Selective
Repeat. Esempi, link e file di riferimento invariati.

## F9: proposta approvata (17/12/2026)

Problema di partenza: il TCP del simulatore è sempre "già connesso" (primo segmento al byte 0,
sorgente infinita). Mancano l'apertura (SYN), la chiusura (FIN, TIME_WAIT) e l'ACK ritardato,
rinviato in F5.

1. **Attivazione.** Casella "Connessione (apertura e chiusura)" nei parametri TCP, chiave del link
   `conn=1`. Senza la casella nulla cambia: link, esempi TCP 1–11 e file di riferimento identici.
2. **Numeri relativi, come Wireshark.** Il SYN consuma un numero: SYN = 0, dati da 1 (1, 101,
   201…), il FIN consuma il numero dopo l'ultimo byte. Il primo numero vero (casuale) compare nel
   registro e nel suggerimento. Lo spostamento di 1 byte nel disegno e nel registro vale solo con
   `conn=1`.
3. **Dati finiti.** Con `conn=1` il parametro "Segmenti da inviare" (per esempio 12, da 1 a 64);
   esauriti i dati il client chiude. Senza `conn=1` la sorgente resta infinita.
4. **Apertura.** SYN → SYN-ACK → ACK, poi i dati. Opzioni nel SYN e nel SYN-ACK: MSS = 100,
   finestra annunciata, "SACK permesso" se SACK è attivo. SYN o SYN-ACK persi: alla scadenza
   dell'RTO iniziale si ritrasmettono, con backoff. Prima misura dell'RTT dall'handshake
   (RFC 6298), con Karn se il SYN è stato ritrasmesso. ACK finale perso: il primo segmento di dati
   porta l'ACK e completa l'apertura.
5. **Chiusura in 4 segmenti.** Chiude il client: FIN → ACK, poi il FIN del server → ACK. Il server
   manda il FIN quando la sua applicazione ha letto tutto (legame con la "Lettura
   dell'applicazione"). Il client resta in TIME_WAIT per 2·MSL, con un timer disegnato come gli
   altri; MSL compresso a una durata simulata fissa (MSL = 2 × RTO iniziale), il suggerimento dice
   che nei sistemi reali vale 30 s–2 min. Ultimo ACK perso: il server ritrasmette il FIN, il client
   in TIME_WAIT risponde di nuovo e fa ripartire il timer. Niente chiusura in 3 (FIN e ACK del
   server insieme).
6. **Disegno.** SYN, SYN-ACK e FIN come pastiglie con scritta e numero, in colonne proprie (SYN
   prima della colonna 0, FIN dopo l'ultima). Stato di ogni stazione nel riquadro delle variabili
   (CLOSED, SYN_SENT, SYN_RCVD, ESTABLISHED, FIN_WAIT_1/2, TIME_WAIT, CLOSE_WAIT, LAST_ACK).
   Diagramma: frecce con l'etichetta e stati a lato. Prima si prova senza colori nuovi; un
   eventuale token va in tutte e quattro le palette.
7. **ACK ritardato** (RFC 1122/5681), dentro F9. Casella "ACK ritardato", chiave `dack=1`,
   indipendente da `conn`. Un ACK ogni 2 segmenti o alla scadenza di un timer (200 ms simulati,
   regolabile); ACK immediato per i segmenti fuori ordine e per quelli che riempiono un buco, così
   la fast retransmit non cambia. cwnd cresce di 1 per ACK, come nel Kurose (non per byte
   riscontrati, RFC 3465): metà degli ACK e slow start più lento; il suggerimento lo spiega.
8. **Esempi e domande.** TCP 12 · Apertura e chiusura (nessuna perdita, stati e numeri relativi);
   TCP 13 · L'ultimo ACK perso (TIME_WAIT al lavoro, più un SYN perso all'inizio); TCP 14 · ACK
   ritardato (stesso scenario di TCP 7, metà degli ACK, cwnd più lenta). 1–2 domande della
   modalità lezione per esempio. Guida: terza scheda TCP "Connessione".

**Piano approvato (3 passi).**

1. Protocollo e test: stati, SYN/FIN, numeri relativi, segmenti da inviare, TIME_WAIT, casella e
   link. Scenari in `tcp.test.ts` (SYN perso, SYN-ACK perso, ACK finale dell'apertura perso, FIN
   perso, ultimo ACK perso); proprietà estesa (consegna completa, entrambe le stazioni in CLOSED,
   nessun timer residuo); mutation check. Breve resoconto.
2. Disegno, registro, diagramma; TCP 12–13 con domande. Pausa per la revisione.
3. ACK ritardato (protocollo, test, TCP 14); guida, documentazione, e2e, giro completo (4 palette,
   EN). Pausa per la revisione.

**Passo 1 (17/12/2026): decisioni prese durante l'implementazione.**

- **RST** (scelta del 17/12): finito il TIME_WAIT, il client in CLOSED risponde a un FIN tardivo
  del server con un RST e il server passa a CLOSED. Senza, con l'ultimo ACK perso più volte, il
  backoff del server supera 2·MSL e il server ritrasmetterebbe il FIN per sempre.
- **Tipi e perdite.** SYN e FIN del client sono segmenti 'data' (cursore "Perdita frame dati"),
  SYN-ACK, FIN del server, ACK del client e RST sono 'ack' ("Perdita ACK"). SYN, FIN e RST sono
  solo intestazione: lunghi come un ACK.
- **Numeri.** Sul canale viaggiano i numeri relativi; l'ISN vero (dal seme, con un generatore a
  parte: la sorte dei frame non cambia) è nel SYN, nel SYN-ACK, nel registro e negli stati.
- **Server.** Parte da LISTEN. Il SYN ripetuto in SYN_RCVD non riceve risposta: il SYN-ACK lo
  ritrasmette il timer del server, che con lo stesso RTO iniziale scade proprio all'arrivo del SYN
  (due risposte farebbero due SYN-ACK). Il timer del server usa l'RTO iniziale con backoff (il
  server non misura l'RTT). Un FIN arrivato prima dei dati mancanti si ricorda.
- **Client.** Il FIN parte subito dopo l'ultimo segmento (l'applicazione ha consegnato tutto),
  sorvegliato dal timer unico quando tutti i dati sono riscontrati; il suo timeout porta in slow
  start come quello dei dati, quello del SYN no (RFC 5681). Il FIN del server riscontra anche i
  dati e il FIN del client ancora senza ACK.
- **Link.** Le azioni registrate segnano con una "r" finale il frame inviato dalla stazione
  insolita per il suo tipo (`xa3.1.0r`, l'ultimo ACK del client); colonne negative ammesse.
- **Da rivedere nel passo 2:** "Inviati" e "Ritrasmessi" contano SYN e FIN del client ma non le
  ritrasmissioni del server, che contano solo fra i "Timeout"; nel registro "segmento #-1"; numeri
  nelle caselle e in "snd_una avanza" senza lo spostamento di 1.

**Passo 2 (17/12/2026): fatto, in attesa di revisione.** Decisioni prese durante il lavoro:

- **Contatori, regola A** (scelta del 17/12): "Inviati" = segmenti del client che consumano
  numeri (dati, SYN, FIN), "Ritrasmessi" solo fra questi (la percentuale resta sugli Inviati),
  "ACK" = riscontri e controlli di entrambe le stazioni (ACK anche del client, SYN-ACK, FIN del
  server, RST), "Timeout" = timer di ritrasmissione di entrambe (TIME_WAIT escluso). Il motore non
  cambia; con `conn=1` cambiano i suggerimenti dei quattro contatori.
- **Numeri relativi dal protocollo.** `ClientConnView` (snd_una, snd_nxt) e `ServerConnView`
  (rcv_nxt, assente in LISTEN) danno i numeri relativi con SYN e FIN; la UI non calcola lo
  spostamento di 1 (test in `tcp.test.ts`, mutation check fatto). Riquadri: "stato …" in testa,
  "rcv_nxt —" in LISTEN; l'ISN vero nel suggerimento di SENDER e RECEIVER.
- **Vista Finestre** (`connection.ts`): colonne dalla −1 (casella "SYN") alla colonna del FIN
  (casella "FIN"), niente caselle oltre; finestre tagliate all'ultima casella; sotto SYN e FIN
  nessun indice. SYN, FIN e RST sono pastiglie anche dal client (`isMarker`), colore di chi le
  manda, scritta più piccola (`f-ctl`). **Scritte**: il client scrive il suo numero ("SYN 0",
  "FIN 401"), il server tutti e due ("SYN 0 ACK 1", "FIN 1 ACK 402"), poi "RST". Timer del
  server sopra le caselle del receiver, una colonna a destra (non copre le pastiglie che partono
  dalla sua colonna); TIME_WAIT con la traccia a puntini. Nessun colore nuovo.
- **Registro**: i segmenti persi, eliminati, accelerati… si chiamano come la pastiglia (i testi
  `event.*` hanno `{frame}` al posto di `{kind} seq {seq}`, uguali per gli altri protocolli);
  "TIMEOUT sul SYN / sul FIN", misura RTT "sull'apertura", Karn "il SYN è stato ritrasmesso",
  "snd_una avanza: 1 → 101", SYN-ACK con un testo suo (`trace.receiver.sendSynAck`).
- **Diagramma**: SYN, FIN e RST come linee con la freccia (colore di chi li manda), etichetta
  come la pastiglia; stati del client a sinistra e del server a destra, in corsivo, nelle colonne
  delle finestre; nella riga di un arrivo i segmenti di controllo del server vengono prima (non
  finiscono tagliati); timer del server scaduti appena a destra dell'asse del receiver,
  "TIME_WAIT" come etichetta della scadenza del client e "TIME_WAIT ↻" per quello riavviato dal
  FIN ripetuto (si disegnano tutti e due); finestra del sender tagliata al FIN ("[401…FIN]");
  rcv_nxt in byte (anche il FIN); niente "atteso" iniziale in LISTEN; senza la connessione le
  etichette del receiver restano quelle di prima (test).
- **Esempi**: TCP 12 `tcp-connessione` (nessuna perdita, pausa a 23,5 s) e TCP 13 `tcp-time-wait`
  (SYN eliminato `xd-1.1.500`, ultimo ACK eliminato `xa4.1.500r`, pausa a 31,5 s), due domande
  ciascuno. Durano molto per il TIME_WAIT di 16 s (con l'RTO iniziale di 4 s). Non sono ancora fra
  i "Prova tu": la scheda "Connessione" della guida è nel passo 3 (il test lo dice).
- e2e: casella e link, caselle SYN/FIN, pastiglie, riquadri; TCP 13 nel registro e nel
  diagramma. Suite completa verde (38).

**Passo 3: decisioni (17/12/2026).**

- **Attesa dell'ACK ritardato = 2·L/R, fissa** (al posto dei 200 ms simulati della proposta):
  con il tempo compresso del simulatore un segmento dura 273 ms (distanza 5,5) o 600 ms (TCP 7),
  e con 200 ms il secondo segmento non arriverebbe mai in tempo. Con 2·L/R due segmenti di
  seguito hanno un solo ACK; uno isolato aspetta 2·L/R. Il suggerimento dice che nei sistemi
  veri il timer è di 40–200 ms (al più 500 ms, RFC 1122), molte volte L/R. Nessun cursore.
- ACK subito per i segmenti fuori ordine, per quelli che riempiono un buco, per i duplicati, per
  la sonda del persist timer e per il FIN; SYN-ACK e aggiornamento della finestra come prima.
  Il timer del receiver (tipo `delayedAck`) non conta fra i Timeout.
- **Legenda "?"**: si aggiungono le voci della connessione (caselle SYN e FIN, pastiglie
  SYN/FIN/RST, timer del server, TIME_WAIT, timer dell'ACK ritardato), mancanti nel passo 2.
- **Diagramma più largo per le etichette**, per tutti i protocolli (stessa impaginazione
  ovunque): lo spazio fra gli assi si riduce del 15% (40% del guadagno alle etichette dei frame
  del sender, 60% a quelle del receiver), le etichette di finestra e di stato passano a 10 px, la
  colonna delle finestre del receiver con la connessione è più larga (stati come CLOSE_WAIT non
  coprono più "FIN 1 ACK 402").

**Passo 3 (17/12/2026): fatto, in attesa di revisione.**

- Protocollo: `delayedAck` nel receiver TCP, timer `tcp-dack` di tipo `delayedAck`; scenari in
  `tcp.test.ts` (coppie, attesa scaduta, fuori ordine e buco riempito, duplicato, cwnd per ACK,
  connessione, sonda, L/R = 0); proprietà F5b e F9 con `dack`; mutation check (5 mutanti, tutti
  presi).
- TCP 14 · ACK ritardato (stesso link di TCP 7 con `dack=1`, pausa a 60 s): 62 ACK contro 114,
  prima perdita a 22,8 s invece di 12,6 s, congestion avoidance da 6 a 7 in 9,6 s invece di
  5,4 s. Due domande.
- Vista Finestre: timer piccolo sopra la casella del segmento che aspetta (non una colonna a
  destra come quello del server: lì arriva il segmento che chiude l'attesa).
- Guida: terza scheda "TCP: connessione" con la figura di apertura, dati, chiusura e TIME_WAIT;
  "Prova tu" TCP 12–14 (il percorso nei "Prova tu" è di nuovo completo). La guida si apre su
  questa scheda con la connessione o l'ACK ritardato.
- Legenda: caselle SYN e FIN, pastiglie del client e del server, timer del server, TIME_WAIT,
  attesa dell'ACK ritardato. Intestazione degli SVG: "+ ACK ritardato".
- Documentazione: sezione F9 in `docs/architecture.md`, README.
- e2e: casella `dack=1`, timer piccolo, registro, legenda, guida e "Prova tu" di TCP 14;
  legenda della connessione. Suite completa verde (40). Giro completo: 4 palette in italiano,
  rame e notte in inglese.

**Revisione del passo 3 (17/12):** approvato così com'è. F9 completata.

**Dopo il push (17/12).** Nella pagina il diagramma e il grafico della cwnd scrivevano
`font-size: 10` senza unità: Chrome lo accetta, Firefox no (testo a 16 px, etichette
accavallate). Ora `Draw` aggiunge `px` (c1e8892). Gli e2e girano solo in Chrome, quindi l'errore
non era coperto.

## F10: proposta (da discutere, 17/12/2026)

Niente protocolli nuovi: rifinitura, coerenza dei nomi e, se serve, più apparato didattico.
Come sempre si discute ogni passo prima di implementarlo.

**Passo 1: glossario e revisione dei nomi (solo analisi, poi pausa).** Un file
`docs/glossario.md` (IT ed EN) con il termine scelto per ogni concetto, le varianti da eliminare
e dove compare (registro, pastiglie, diagramma, legenda, guide, esempi, domande, suggerimenti,
SVG esportato, README e docs). L'utente decide caso per caso prima di toccare i testi. Discordanze
già viste il 17/12, da completare con il controllo sistematico di `it.ts`, `en.ts`, `format.ts`,
`geometry.ts`, `diagram.ts`, `protocol-help.ts`, `distance-help.ts`:

- **Frame dati:** "DATA seq 3" nel registro, "DATA {seq}" nelle figure della guida e "DATA"
  nella figura della distanza, "seq 3" nel diagramma, solo "3" nella pastiglia.
- **ACK:** "ACK seq 4" nel registro (`format.ts`: il numero dell'ACK non è un numero di sequenza)
  contro "ACK 4" nel diagramma e nella legenda.
- **Frame o segmento:** "frame" per Stop-and-Wait, Go-Back-N e Selective Repeat, "segmento"
  per TCP; verificare i testi comuni (per esempio "Perdita frame dati" anche con TCP).
- **Perso, eliminato, scartato, ignorato:** definirli (canale, clic dell'utente, receiver che
  butta via, stazione che non ne tiene conto) e controllare che ogni testo usi quello giusto.
- **Riscontro e ACK, riscontrato e confermato** nella legenda e nelle guide.
- **Variabili:** "base / prossimo / atteso" per i protocolli base, `snd_una / snd_nxt / rcv_nxt`
  per TCP: stesso nome nel riquadro, nel diagramma ("atteso 402"), nei suggerimenti e nella guida.
- **Contatori e maiuscole:** "Timeout" (contatore) e "timeout" (evento), "Inviati",
  "Ritrasmessi"; nomi dei protocolli per intero o sigle (GBN, SR) secondo il contesto.
- **Finestre:** sempre Ws e Wr, mai N (controllo di conferma).
- **Inglese:** stessa revisione (frame/segment, lost/dropped/discarded, ACK/acknowledgment).

Proposta da valutare: un test che cerca in `it.ts` ed `en.ts` le varianti vietate dal glossario,
perché le discordanze non tornino.

**Passo 2: applicazione e rifinitura.** Applicare il glossario a testi, disegno, registro,
diagramma, legenda, guide, esempi e domande, docs e README. Rifiniture già note:

- Firefox: aggiungere un progetto Firefox a Playwright (almeno per un sottoinsieme di e2e)
  oppure una prova manuale a ogni fine fase; Firefox per Playwright è già installato.
- Diagramma: due stati in righe vicine distano 13 px con carattere a 10 px (si leggono ma sono
  stretti); in cima allo scorrimento "atteso 1" sotto "SYN_RCVD" esce tagliato.
- Giro completo alla fine (4 palette, IT ed EN, Chrome e Firefox).

**Passi 1 e 2: fatti (17/12/2026).** Decisioni e definizioni in `docs/glossario.md`. In sintesi:
`DATA 3`, `ACK 4`, `SYN 0`, `FIN 401` in registro, diagramma e guida; con TCP i testi comuni
hanno una versione `.tcp` con "segmento" (`TCP_TEXTS`); "scartato" per receiver e router
("Scartati dal router"), "deleted" in inglese per l'utente; `rcv_nxt` nel diagramma TCP; test
`tests/unit/glossary.test.ts`. Playwright gira anche in Firefox (80 prove, 40 per browser): i
fallimenti in Firefox erano solo testi cambiati, più un font interrotto dal ricaricamento della
pagina (NS_BINDING_ABORTED) che ora il controllo degli errori ignora. Diagramma: righe di
finestre e stati a 14 px; il taglio di "atteso 1" sotto SYN_RCVD (ora "rcv_nxt 1") non si è visto negli screenshot,
ma non è stato riprodotto nella condizione originale (etichetta sul bordo alto dopo lo
scorrimento). Il giro completo (4 palette × IT/EN × Chrome/Firefox) resta per la fine di F10;
fatti solo alcuni controlli a campione. La CI ora installa anche Firefox.

**Passo 3: apparato didattico (scelta dell'utente fra le opzioni).** Oggi ci sono 28 esempi,
17 con domande della modalità lezione.

- Domande anche negli 11 esempi che non le hanno.
- Glossario consultabile nell'app (scheda della guida), generato dagli stessi testi del passo 1.
- Schede di lavoro stampabili per gli studenti, collegate agli esempi (consegna, cosa osservare,
  domande), oppure un percorso guidato che concatena gli esempi.
- Altro su indicazione dell'utente (per esempio esercizi con soluzione numerica su U = 1/(1+2a)).

**Passo 3: fatto (18/12/2026).** Scelte dell'utente: domande, glossario, percorso guidato ed
esercizi; niente schede stampabili.

- **Domande negli 11 esempi** che non le avevano (17 domande): ora tutti i 28 esempi hanno la
  modalità lezione. Ogni domanda ha la sua verifica in `tests/unit/lesson.test.ts` (provata
  introducendo errori: tempi spostati dopo il fenomeno, finestra o timeout cambiati). Nei due
  confronti Go-Back-N/Selective Repeat (`sr-confronto`, `adv-riordino`) c'è una domanda per
  protocollo, con `when: { p: 'sr' }`; un test controlla che dopo la scelta nel menu la corsa
  abbia la firma della variante. Negli esempi senza pausa finale (`saw-distanza`,
  `gbn-finestra`, dove si cambiano i parametri) la spiegazione completa e il riepilogo compaiono
  alla chiusura dell'ultima domanda.
- **Glossario nell'app**: scheda "Glossario" della spiegazione delle tecniche, 46 voci in sei
  gruppi (`src/ui/glossary.ts`, testi `gl.*`); il test del glossario controlla voci e chiavi. Le
  schede vanno a capo su due righe invece di spezzare i nomi.
- **Percorso guidato**: "‹ Precedente", "Esempio n di 28", "Successivo ›" nel riquadro "Cosa
  osservare" (`PATH` in `examples.ts`): i tre protocolli, poi il canale avanzato, che prepara a
  TCP, poi le tappe TCP. Nel menu il canale avanzato resta l'ultimo gruppo. Non si salva quali
  esempi sono stati visti.
- **Esercizi** in fondo alla finestra "Distanza, tempi e utilizzo" (`src/ui/exercises.ts`, testi
  `xr.*`): sette calcoli (U di Stop-and-Wait e Go-Back-N, a dai tempi, a massima, Ws per
  U = 100 %, k minimo per Go-Back-N e Selective Repeat), casella con virgola o punto, verifica,
  soluzione a scomparsa e "Prova nel simulatore" con i parametri del caso. Un test ricalcola ogni
  risposta dai parametri del suo link.

**Caricamento (18/12/2026, su richiesta dell'utente).** Prima l'HTML grezzo compariva per circa
mezzo secondo: sfondo bianco, valori iniziali sbagliati, pannelli vuoti. Ora l'app resta nascosta
finché non è pronta e compare in dissolvenza. Con un caricamento lento (oltre 300 ms) si vede una
schermata animata, solo CSS: un frame DATA va dal sender al receiver e torna l'ACK; con "riduci
animazioni" resta ferma. La schermata ha sempre i colori della palette predefinita. Dividere il
JavaScript (389 KB) resta un'idea per dopo.

**F10 completata (18/12/2026).** Giro visivo finale (4 palette × IT/EN × Chrome/Firefox) fatto
dall'utente.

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
