# Roadmap

| Fase   | Contenuto                                                                                                                                                                                                                                                                            | Stato         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| **F1** | Motore: scheduler, RNG con seme, canale (ritardo, L/R, perdite, guasti, drop/accelera); Stop-and-Wait, GBN, SR con k bit; test di scenario e di proprietà; CI                                                                                                                        | ✅ completata |
| **F2** | UI SVG a finestra scorrevole con timer; controlli (play/pausa, passo, velocità ×0.25–×4); click sui frame per eliminare/accelerare; legenda; log eventi; i18n IT/EN; accessibilità (ARIA, riduzione movimento, alto contrasto); smoke test Playwright; pubblicazione su GitHub Pages | ✅ completata |
| **F3** | Diagramma spazio-tempo esportabile in SVG; pannello metriche (throughput, utilizzo U = 1/(1+2a), ritrasmissioni); scenari salvabili/importabili (JSON con seme e guasti)                                                                                                             | in corso      |
| **F4** | Canale avanzato: riordino, duplicazione, jitter                                                                                                                                                                                                                                      | da fare       |
| **F5** | TCP minimo: snd_una/snd_nxt, ACK cumulativi, 3 dupACK → fast retransmit, RTO Jacobson/Karels + Karn, rwnd, cwnd Tahoe/Reno con grafico                                                                                                                                               | da fare       |
| **F6** | Opzionali: SACK, fast recovery completo, modalità lezione con domande "cosa succede adesso?"                                                                                                                                                                                         | da valutare   |

## Decisioni di F2 (13/12/2026)

Scelte emerse provando il simulatore in vista dell'uso in classe; non si deducono tutte dal codice.

**Ritmo e tempi**

- La sorgente è sempre pronta (`ratePerMinute = Infinity`): la finestra resta piena e i frame
  partono uno dopo l'altro. Niente comandi "Invia un frame", "Invio automatico" o "Ritmo": il
  motore li supporta ancora, l'interfaccia no.
- Ritardo di propagazione e tempo di trasmissione **non sono parametri**: la propagazione è fissa
  (`PROPAGATION_DELAY` = 1,5 s) e L/R è ricavato dal disegno (`TRANSMISSION_TIME` in
  `src/ui/geometry.ts`) in modo che ogni frame parta appena il precedente è uscito dalla casella.
  Il ritmo dell'animazione si regola solo con la velocità di simulazione.
- Velocità ×1 = 0,56 ms simulati per ms reale (`TIME_SCALE` in `src/ui/app.ts`).
- Timeout predefinito 4 s (RTT circa 3,5 s).
- Il seme non è un parametro visibile: casuale all'apertura e a ogni Ricomincia, letto dal link
  (`s=`) se presente, così uno scenario condiviso si ripete identico.

**Disegno**

- Le code restano ferme; la vista scorre in modo fluido (ease-in-out, 1,4 s) quando la finestra
  supera i 3/4 dell'area visibile.
- Durante L/R il frame esce dalla casella, poi si propaga; accelerare o rallentare crea un nuovo
  ancoraggio (`reanchor`), senza salti.
- Etichette temporanee che spiegano gli eventi: al receiver "già ricevuto → ACK n" e
  "fuori ordine: scartato → ACK n", al sender "ACK n già ricevuto: ignorato" (una per lato).
- Gli ACK che ripetono un riscontro già inviato portano `Frame.duplicate` e sono disegnati
  tratteggiati con la scritta "dup". La crocetta di un frame perso resta visibile a lungo.
- In GBN, se si perde il frame #0, il receiver risponde ACK 2^k − 1 ("nessun frame in ordine"):
  è la convenzione standard; l'etichetta compare sotto la prima casella.

**Interfaccia**

- Barra: protocollo e palette in menu a discesa, play/passo/ricomincia, velocità, modalità
  lezione (LIM), lingua, pulsante "?" (anche tasto ?) che apre la legenda del protocollo in uso.
- Suggerimenti (title) su tutti i comandi; l'avviso "Finestra sicura / non sicura" spiega al
  passaggio del mouse perché esiste il limite di finestra (testo diverso per GBN e SR, cenno a TCP).
- Mouse sul frame: sinistro elimina, destro accelera ×2, centrale rallenta ÷2; su LIM un tocco
  elimina.

## Decisioni di F3 (13/12/2026)

F3 si divide in tre passi, ciascuno con i suoi test: **F3a** metriche, **F3b** diagramma
spazio-tempo, **F3c** scenari salvabili.

- **a resta fisso** (≈ 5,6 con L/R ≈ 269 ms e propagazione 1,5 s): nessun nuovo controllo sui tempi.
- **U teorico con la formula del libro**, U = min(1, N/(1+2a)), accanto all'**utilizzo misurato**
  (tempo in cui il sender trasmette / tempo trascorso, ritrasmissioni comprese) e all'**efficienza
  utile** (solo i frame consegnati correttamente). Il misurato è un po' più basso del teorico perché
  il simulatore conta anche il tempo di trasmissione dell'ACK (Stop-and-Wait: 7,6 % contro 8,2 %).
- **Diagramma spazio-tempo** come seconda vista dell'area centrale, con un selettore
  "Finestre | Diagramma"; tempo verso il basso; finestre di sender e receiver attivabili a parte;
  esportazione in SVG autonomo (colori risolti, font generico).
- **Scenari**: file JSON separato dal registro eventi; azioni dell'utente registrate con istante
  virtuale e frame identificato da tipo + indice + n-esima trasmissione, così lo stesso scenario
  gira in GBN e in SR; "Ricomincia" invariato, nuovo comando "Ripeti scenario". Menu **Esempi**
  con scenari pronti. Azioni anche nel link: da decidere in F3c.
- CSP: tolto `data:` da `img-src`, non usato da nessuna risorsa.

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
