# Simulatore ARQ

Simulatore didattico interattivo dei protocolli di ritrasmissione automatica (ARQ):
**Stop-and-Wait, Go-Back-N, Selective Repeat** e **TCP** (numeri in byte, ACK cumulativi, fast
retransmit, RTO adattivo, controllo di flusso con rwnd e persist timer, controllo di congestione
Tahoe, Reno e NewReno, riscontri selettivi SACK, apertura e chiusura della connessione, ACK
ritardato), con una modalità lezione a domande "cosa succede adesso?".

Mostra lo scambio di frame e ACK tra sender e receiver, la finestra scorrevole e i timer.
Si possono cambiare i parametri, eliminare o accelerare i singoli frame e riprodurre gli scenari
in modo deterministico, grazie a un generatore casuale con seme.

> Stato: **fase F9 completata**: connessione TCP (SYN, FIN, TIME_WAIT, RST, numeri relativi) e
> ACK ritardato.
> Vedi [docs/roadmap.md](docs/roadmap.md).

**Provalo online:** <https://profugolotti.github.io/arq-simulator/>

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

## Uso in classe

- **Avvia / Pausa** (o barra spaziatrice), **Avanza di un evento** (o freccia destra), velocità da ×0.25 a ×16.
- Sui frame in volo: clic **sinistro** elimina, **destro** accelera ×2, **centrale** rallenta ÷2.
  Sulla LIM un tocco elimina. Da tastiera: Tab sul frame, poi Canc, + o −.
- Il **"?" accanto al protocollo** spiega le quattro tecniche, con un diagramma spazio-tempo e
  qualcosa da provare; quello accanto alla **distanza** spiega tempi, utilizzo e casi reali.
- Per LIM e proiettore basta lo zoom del browser (Ctrl +). Le quattro palette, scelte dal menu
  di strisce colorate in alto a destra, comprendono una scura e una ad alto contrasto.
- Le azioni sui frame vengono **registrate** ("Scenario: 3 azioni registrate" nel pannello
  Parametri): **Ricomincia** le ripete sugli stessi frame, anche dopo aver cambiato protocollo,
  così lo stesso guasto si confronta in Go-Back-N e in Selective Repeat. La ✕ le cancella.
- Il menu **Esempi** apre scenari pronti con un riquadro "Cosa osservare"; gli stessi esempi
  partono dai "Prova tu" della spiegazione delle tecniche.
- **Copia link scenario**: il link contiene protocollo, parametri, seme, azioni registrate, vista,
  palette e lingua. Chi lo apre ritrova lo stesso esperimento.
- La sezione **Canale avanzato** (in fondo ai Parametri) aggiunge jitter, riordino e copie dei
  frame e degli ACK: si vedono timeout prematuri, frame fuori ordine e, con finestre al limite,
  numeri di sequenza che fanno il giro. Gli esempi relativi stanno nel gruppo "Canale avanzato".
- Con **TCP** le caselle e i segmenti portano il numero del primo byte (segmenti da 100 byte,
  scritto in verticale); accanto al sender si leggono snd_una, snd_nxt, SRTT, RTTVAR e RTO, accanto
  al receiver rcv_nxt. Gli ACK duplicati sono numerati (dup 1, 2, 3): al terzo parte la fast
  retransmit. Il cursore del timeout diventa "RTO iniziale" e la distanza arriva al massimo a 6.
- Solo con TCP ci sono anche:
  - **Controllo di congestione** (Nessuno, Tahoe, Reno, NewReno): con uno dei tre compare la
    vista **cwnd**, il grafico di cwnd, ssthresh e rwnd nel tempo, con le fasi, i timeout, le fast
    retransmit e gli ACK parziali di NewReno; si esporta in SVG come il diagramma. NewReno
    (RFC 6582) ritrasmette subito il buco rivelato da un ACK parziale e resta in fast recovery:
    con più perdite nella stessa finestra evita i timeout di Reno.
  - **SACK** (riscontri selettivi), indipendente dal controllo di congestione: l'ACK elenca fino
    a 3 blocchi di byte già ricevuti oltre il buco ("S1700–2200 +1" sulla pastiglia), il sender
    segna quei segmenti come riscontrati e ritrasmette un buco a ogni ACK duplicato, così più buchi
    ripartono nello stesso RTT.
  - **Connessione** (apertura e chiusura): SYN, SYN-ACK e ACK prima dei dati, FIN e ACK in
    ciascuna direzione alla fine, poi TIME_WAIT; stati del client e del server, numeri relativi
    come in Wireshark (SYN = 0, dati da 1), caselle SYN e FIN, RST a una stazione chiusa.
  - **ACK ritardato**: il receiver riscontra un segmento in ordine ogni due, o dopo 2·L/R;
    fuori ordine l'ACK parte subito. Con metà degli ACK cwnd cresce più lentamente.
  - **Buffer del router** (collo di bottiglia): la coda del sender tiene al più K segmenti in attesa, gli
    altri vengono scartati (contatore "Scartati dal router"). È ciò che fa nascere il dente di sega.
  - **Lettura dell'applicazione**: con una lettura lenta il buffer del receiver si riempie (caselle
    "ricevuto, non letto"), rwnd scende fino a zero e il sender si ferma; il persist timer invia
    una sonda.
  - Le variabili di sender e receiver stanno in un riquadro accanto alle code.
- Il gruppo TCP degli Esempi è un **percorso a tappe**, da "TCP 1 · Da Selective Repeat a TCP"
  a "TCP 14 · ACK ritardato": ogni tappa introduce un
  meccanismo o un parametro e dice che cosa è già stato visto. La spiegazione delle tecniche ha tre
  schede TCP: "TCP affidabile" (tappe 1–5), "TCP: flusso e congestione" (tappe 6–11) e
  "TCP: connessione" (tappe 12–14).
- **Modalità lezione**: in tutti i 28 esempi l'interruttore **Con le domande** del riquadro "Cosa
  osservare" ferma la simulazione nei momenti chiave e chiede che cosa succederà, con tre risposte
  e una spiegazione; poi la simulazione mostra che cosa succede davvero. A fine esempio compare il
  numero di risposte giuste (non salvato). Il link dello scenario lo ricorda (`dom=1`). Negli
  esempi di confronto (Go-Back-N contro Selective Repeat) c'è una domanda per ciascun protocollo.
- **Percorso guidato**: i pulsanti "Precedente" e "Successivo" del riquadro "Cosa osservare"
  portano da un esempio all'altro, nell'ordine Stop-and-Wait, Go-Back-N, Selective Repeat, canale
  avanzato, tappe TCP ("Esempio 5 di 28").
- **Glossario**: l'ultima scheda della spiegazione delle tecniche definisce i termini del
  simulatore (frame e segmento, perso, eliminato e scartato, Ws e Wr, cwnd…), in IT e in EN.
- **Esercizi** con soluzione numerica sull'utilizzo e sui bit di sequenza, in fondo alla
  spiegazione della distanza: si verifica la risposta, si apre la soluzione e con "Prova nel
  simulatore" si controlla il risultato con U teorico e Utilizzo misurato.
- Le finestre hanno lo stesso nome in tutti i protocolli: **Ws** quella del sender, **Wr** quella
  del receiver. In Stop-and-Wait e Go-Back-N Wr = 1 è fisso; con **Selective Repeat** si sceglie
  (da 1 a Ws) e la regola diventa Ws + Wr ≤ 2^k, mentre un frame fuori finestra riceve un ACK
  cumulativo "≤ n". In TCP il parametro è Wr (i posti nel buffer del receiver) e il sender usa
  Ws = rwnd, oppure min(cwnd, rwnd) con il controllo di congestione.
- Quasi ogni controllo, etichetta e statistica ha una **spiegazione** in un riquadro, al passaggio
  del mouse, con il tasto Tab o con il piccolo pulsante "?".
- Statistiche e **registro eventi** stanno nello stesso riquadro, a schede.

## Struttura

```text
src/core/       motore: scheduler a eventi, orologio virtuale, RNG con seme, protocolli (senza DOM)
src/channel/    canale: ritardo, tempo di trasmissione, perdite, jitter, riordino, copie, guasti, drop/accelera
src/ui/         interfaccia: area SVG, controller, palette, i18n IT/EN, stato nell'URL
tests/unit/     test di unità e scenari didattici
tests/integration/  test di proprietà (fast-check)
tests/e2e/      test end-to-end (Playwright)
docs/           architettura, roadmap, guida per aggiungere protocolli, decisioni (ADR)
```

## Crediti

Ispirato all'animazione _Go-Back-N / Selective Repeat_ di Johannes Kessler (TKN, TU Berlin, 2012)
e alla sua traduzione italiana (2021). Il codice di questo progetto è stato **riscritto da zero** e
non contiene parti di quelle versioni. Vedi [docs/adr/0001-riscrittura-e-licenza.md](docs/adr/0001-riscrittura-e-licenza.md).

Font inclusi: Inter e JetBrains Mono, entrambi con licenza SIL Open Font License 1.1
(pacchetti @fontsource).

## Licenza

- Codice: [GNU GPL v3.0 o successiva](LICENSE).
- Documentazione e materiali didattici (`docs/`, scenari): [CC BY-SA 4.0](LICENSE-docs.md).
