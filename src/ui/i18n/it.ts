/** Testi in italiano: è il dizionario di riferimento, le altre lingue devono avere le stesse chiavi. */
export const it = {
  'boot.error':
    'Il simulatore non è partito. Ricarica la pagina; se l’errore resta, prova un altro browser.',
  'app.title': 'Simulatore ARQ',
  'protocol.label': 'Protocollo',
  'protocol.saw': 'Stop-and-Wait',
  'protocol.gbn': 'Go-Back-N',
  'protocol.sr': 'Selective Repeat',
  'protocol.tcp': 'TCP',
  'control.play': 'Avvia',
  'control.pause': 'Pausa',
  'control.step': 'Avanza di un evento',
  'control.reset': 'Ricomincia',
  'control.speed': 'Velocità',
  'control.palette': 'Palette',
  'control.language': 'Lingua',
  'palette.rame': 'Ardesia e rame',
  'palette.indaco': 'Indaco e corallo',
  'palette.notte': 'Notte',
  'palette.contrasto': 'Alto contrasto',
  'tip.play': 'Avvia o ferma lo scorrere del tempo della simulazione.\nTasto: barra spaziatrice.',
  'tip.step':
    'Esegue un solo evento (un invio, un arrivo, un timeout) e si ferma.\nTasto: freccia destra.',
  'tip.reset':
    'Ricomincia con gli stessi parametri. Le perdite casuali cambiano; le azioni registrate sui frame si ripetono identiche.',
  'tip.reset.tcp':
    'Ricomincia con gli stessi parametri. Le perdite casuali cambiano; le azioni registrate sui segmenti si ripetono identiche.',
  'scenario.one': 'Scenario: 1 azione registrata',
  'scenario.count': 'Scenario: {n} azioni registrate',
  'scenario.tip':
    'Le tue azioni sui frame (elimina, accelera, rallenta) sono registrate: Ricomincia le ripete sugli stessi frame, anche cambiando protocollo, e il link le contiene.',
  'scenario.tip.tcp':
    'Le tue azioni sui segmenti (elimina, accelera, rallenta) sono registrate: Ricomincia le ripete sugli stessi segmenti, anche cambiando protocollo, e il link le contiene.',
  'scenario.clear': 'Cancella le azioni registrate',
  'tip.speed':
    'Velocità dell’animazione: non cambia i tempi della simulazione, solo quanto in fretta li vedi scorrere.',
  'tip.legend': 'Legenda: colori, simboli e comandi di mouse e tastiera.\nTasto: ?',
  'legend.open': 'Apri la legenda',
  'legend.close': 'Chiudi la legenda',
  'legend.title': 'Legenda',
  'legend.sender': 'Caselle del sender',
  'legend.receiver': 'Caselle del receiver',
  'legend.frames': 'Frame in volo',
  'legend.frames.tcp': 'Segmenti in volo',
  'legend.timers': 'Timer e finestre',
  'legend.interaction': 'Comandi',
  'legend.s.blocked': 'Fuori dalla finestra: non ancora inviabile',
  'legend.s.usable': 'Nella finestra, non ancora inviato',
  'legend.s.sent': 'Inviato, in attesa di ACK',
  'legend.s.confirmed':
    'Riscontrato fuori ordine: resta nella finestra finché non arrivano gli ACK precedenti',
  'legend.s.sacked':
    'Riscontrato con SACK: il receiver l’ha già, ma resta nella finestra finché l’ACK cumulativo non lo copre',
  'legend.f.sack':
    'ACK con SACK: dopo il numero il primo blocco già ricevuto oltre il buco (S500–700 = byte da 500 a 699) e quanti altri blocchi ci sono (+1)',
  'legend.s.acked': 'Riscontrato',
  'legend.r.outside': 'Fuori dalla finestra di ricezione',
  'legend.r.expected': 'Atteso (nella finestra di ricezione)',
  'legend.r.buffered': 'Arrivato fuori ordine, conservato nel buffer',
  'legend.r.delivered': 'Consegnato al livello superiore',
  'legend.r.error': 'Consegna errata: un frame vecchio scambiato per nuovo',
  'legend.r.error.tcp': 'Consegna errata: un segmento vecchio scambiato per nuovo',
  'legend.f.data': 'Frame dati: il numero è il numero di sequenza',
  'legend.f.data.tcp': 'Segmento dati: il numero è quello del suo primo byte',
  'legend.f.ack': 'ACK: il numero è la sequenza riscontrata',
  'legend.f.retx': 'Ritrasmissione',
  'legend.f.lost': 'Perso dal canale (✕) o eliminato',
  'legend.t.window': 'Timer unico della finestra: secondi rimasti',
  'legend.t.frame': 'Un timer per ogni frame in attesa di ACK',
  'legend.w': 'Cornice: finestra di invio (sopra) e di ricezione (sotto)',
  'legend.i.mouse': 'Mouse sul frame: sinistro elimina · destro accelera ×2 · centrale rallenta ÷2',
  'legend.i.mouse.tcp':
    'Mouse sul segmento: sinistro elimina · destro accelera ×2 · centrale rallenta ÷2',
  'legend.i.touch': 'LIM e tablet: un tocco sul frame lo elimina',
  'legend.i.touch.tcp': 'LIM e tablet: un tocco sul segmento lo elimina',
  'legend.i.keys':
    'Tastiera: Tab per scegliere un frame, poi Canc, + o −. Spazio avvia/ferma, → un passo, ? legenda',
  'legend.i.keys.tcp':
    'Tastiera: Tab per scegliere un segmento, poi Canc, + o −. Spazio avvia/ferma, → un passo, ? legenda',
  'stage.label': 'Animazione dello scambio di frame',
  'stage.label.tcp': 'Animazione dello scambio di segmenti',
  'stage.sender': 'SENDER',
  'stage.receiver': 'RECEIVER',
  'stage.senderInfo': 'base {base}\nprossimo {next}',
  'stage.receiverInfo': 'atteso {base}',
  'stage.window.tcp': 'Ws = Wr = {n} segmenti = {bytes} byte (MSS = {mss})',
  'stage.senderInfo.tcp': 'snd_una {una}\nsnd_nxt {nxt}\n\nSRTT {srtt}\nRTTVAR {rttvar}\nRTO {rto}',
  'stage.receiverInfo.tcp': 'rcv_nxt {nxt}',
  'stage.window': 'Ws = {n} · Wr = {wr} · k = {k} (seq 0…{max})',
  'stage.hint':
    'Mouse: sinistro elimina · destro accelera ×2 · centrale rallenta ÷2. LIM: un tocco elimina. Tastiera: Tab sui frame, Canc / + / −.',
  'stage.hint.tcp':
    'Mouse: sinistro elimina · destro accelera ×2 · centrale rallenta ÷2. LIM: un tocco elimina. Tastiera: Tab sui segmenti, Canc / + / −.',
  'stage.time': 't = {t} s',
  'frame.data': 'DATA {seq} (#{abs})',
  'frame.ack': 'ACK {seq}',
  'frame.retx': ', ritrasmissione',
  'stats.theory': 'U teorico',
  'stats.theory.tip':
    'U = Ws / (1 + 2a): la frazione di tempo in cui il sender trasmette, se non si perde nulla (al massimo 100 %). Qui Ws = {n} e a = {a}.',
  'stats.util': 'Utilizzo misurato',
  'stats.util.tip':
    'Frazione del tempo in cui il sender trasmette frame dati, ritrasmissioni comprese: tempo di trasmissione totale / tempo trascorso.',
  'stats.util.tip.tcp':
    'Frazione del tempo in cui il sender trasmette segmenti di dati, ritrasmissioni comprese: tempo di trasmissione totale / tempo trascorso.',
  'stats.eff': 'Efficienza utile',
  'stats.eff.tip':
    'Come l’utilizzo, ma conta solo i frame consegnati al livello superiore: le ritrasmissioni occupano il canale senza portare dati nuovi.',
  'stats.eff.tip.tcp':
    'Come l’utilizzo, ma conta solo i segmenti consegnati al livello superiore: le ritrasmissioni occupano il canale senza portare dati nuovi.',
  'stats.retx.tip':
    'Frame dati trasmessi di nuovo, per timeout o fast retransmit; la percentuale è sul totale dei frame inviati.',
  'stats.retx.tip.tcp':
    'Segmenti di dati trasmessi di nuovo, per timeout o fast retransmit; la percentuale è sul totale dei segmenti inviati.',
  'stats.sent': 'Inviati',
  'stats.retx': 'Ritrasmessi',
  'stats.acks': 'ACK',
  'stats.lost': 'Persi',
  'stats.dropped': 'Eliminati',
  'stats.timeouts': 'Timeout',
  'stats.delivered': 'Consegnati',
  'stats.errors': 'Errori consegna',
  'log.title': 'Registro eventi',
  'log.sender': 'Sender',
  'log.receiver': 'Receiver',
  'log.channel': 'Canale',
  'log.export': 'Esporta JSON',
  'log.empty': 'Nessun evento: premi Avvia.',
  'params.title': 'Parametri',
  'params.seqBits': 'Bit di sequenza k',
  'params.seqBits.help': 'Numeri di sequenza 0…{max}',
  'params.window': 'Finestra del sender Ws',
  'params.window.help': 'Massimo sicuro: {safe}',
  'params.window.tcp': 'Finestra del receiver Wr',
  'params.window.tcp.help': '{n} × {mss} byte = {bytes} byte',
  'params.seqBits.tcp':
    'TCP: numeri a 32 bit che contano i byte. Qui il primo byte è 0; nei TCP reali il numero iniziale (ISN) è casuale.',
  'params.timeout.tcp': 'RTO iniziale',
  'params.timeout.tcp.help': 'Poi RTO = SRTT + 4·RTTVAR; a ogni timeout raddoppia.',
  'params.timeout': 'Timeout',
  'params.timeout.help': 'Indicato dall’anello sul sender',
  'params.distance': 'Distanza (in frame)',
  'params.distance.tcp': 'Distanza (in segmenti)',
  'params.distance.help': 'L/R = {ttx} s · il timeout si adegua',
  'params.distance.tcp.help': 'L/R = {ttx} s · il timeout si adegua · con TCP al massimo {max}',
  'params.distance.info': 'Distanza, tempi e utilizzo: spiegazione',
  'dh.title': 'Distanza, tempi e utilizzo',
  'dh.close': 'Chiudi la spiegazione',
  'dh.intro':
    'Per arrivare dal sender al receiver un frame impiega due tempi diversi: prima deve essere messo sul canale bit dopo bit, poi il segnale deve percorrere la distanza.',
  'dh.fig.label': 'Diagramma spazio-tempo di Stop-and-Wait: un frame dati e il suo ACK',
  'dh.fig.time': 'tempo',
  'dh.fig.caption':
    'Stop-and-Wait nel diagramma spazio-tempo (qui a = 2). Il tempo scorre verso il basso: il frame è una striscia inclinata, l’ACK di lunghezza zero una linea.',
  'dh.times.title': 'I tempi',
  'dh.ttx':
    'T_{tx} = L / R: tempo di trasmissione, per mettere sul canale tutti gli L bit del frame alla velocità di trasmissione R (bit/s).',
  'dh.tprop':
    'T_{prop} = d / v: tempo di propagazione, perché il segnale percorra la distanza d alla velocità v.',
  'dh.rtd': 'RTD ≈ 2·T_{prop}: ritardo di andata e ritorno (round-trip delay) del segnale.',
  'dh.cycle':
    'In Stop-and-Wait il sender trasmette per T_{tx} e poi aspetta l’ACK: un ciclo dura T_{tx} + 2·T_{prop}.',
  'dh.u.title': 'Il parametro a e l’utilizzo',
  'dh.a':
    'a = T_{prop} / T_{tx} = d·R / (v·L): la distanza misurata in frame, cioè quanti frame stanno in fila fra sender e receiver. Cresce con la distanza, ma anche con il bitrate.',
  'dh.u': 'Stop-and-Wait: U = T_{tx} / (T_{tx} + 2·T_{prop}) = 1 / (1 + 2a).',
  'dh.uN':
    'Con una finestra del sender di Ws frame: U = min(1, Ws / (1 + 2a)). Per tenere il canale sempre occupato serve Ws ≥ 1 + 2a.',
  'dh.sim.title': 'Nel simulatore',
  'dh.sim':
    'T_{prop} è fisso (1,5 s), così il ritmo dell’animazione non cambia: cambiando la distanza cambia L/R = T_{prop} / a, cioè la lunghezza dei frame sul canale. Ora a = {a}, L/R = {ttx} s e Ws = {n}: U = {u}. Il timeout si adegua da solo (andata e ritorno + 15 %) e si può poi cambiare a mano.',
  'dh.hyp.title': 'Ipotesi che semplificano la formula',
  'dh.hyp.v':
    'Velocità di propagazione costante: circa 2·10⁸ m/s nel rame e nella fibra, 3·10⁸ m/s nel vuoto.',
  'dh.hyp.l':
    'Frame dati tutti lunghi quanto l’MTU (1500 byte). Un frame più corto ha T_{tx} minore, quindi a maggiore.',
  'dh.hyp.ack':
    'ACK di lunghezza zero, quindi con T_{tx} trascurabile. In TCP l’ACK può viaggiare dentro un segmento di dati (piggybacking) e allora l’ipotesi non vale più.',
  'dh.hyp.proc': 'Tempi di elaborazione e di attesa nelle code trascurabili.',
  'dh.hyp.loss': 'Nessuna perdita: con le perdite le ritrasmissioni abbassano l’efficienza utile.',
  'xr.title': 'Esercizi',
  'xr.intro':
    'Calcola, scrivi il risultato e verifica, con le ipotesi qui sopra. Poi apri il simulatore con gli stessi parametri e confronta con U teorico e Utilizzo misurato.',
  'xr.answer': 'Risposta',
  'xr.answer.aria': 'Risposta dell’esercizio {n}',
  'xr.check': 'Verifica',
  'xr.right': 'Giusto.',
  'xr.wrong': 'Non ancora: riprova, o apri la soluzione.',
  'xr.invalid': 'Scrivi un numero, per esempio 12,5.',
  'xr.solution': 'Soluzione',
  'xr.try': 'Prova nel simulatore',
  'xr.saw-u': 'Stop-and-Wait con a = 2. Quanto vale l’utilizzo U, in percentuale?',
  'xr.saw-u.why':
    'U = 1 / (1 + 2a) = 1 / 5 = 20 %: il sender trasmette per 1 tempo di frame ogni 5.',
  'xr.saw-a':
    'Un frame impiega 2 ms per uscire dal sender (T_{tx}) e il segnale impiega 9 ms per arrivare al receiver (T_{prop}). Quanto vale a?',
  'xr.saw-a.why': 'a = T_{prop} / T_{tx} = 9 / 2 = 4,5. Con Stop-and-Wait U = 1 / (1 + 9) = 10 %.',
  'xr.saw-amax':
    'Stop-and-Wait: qual è la distanza a più grande con cui l’utilizzo U arriva ancora al 25 %?',
  'xr.saw-amax.why':
    '1 / (1 + 2a) = 1/4, quindi 1 + 2a = 4 e a = 1,5. Più lontano, U scende sotto il 25 %.',
  'xr.gbn-u': 'Go-Back-N con Ws = 4 e a = 5,5, senza perdite. Quanto vale U, in percentuale?',
  'xr.gbn-u.why':
    'U = Ws / (1 + 2a) = 4 / 12 ≈ 33,3 %: la finestra si esaurisce prima che torni il primo ACK.',
  'xr.gbn-ws': 'Con a = 3, qual è la finestra Ws più piccola che porta U al 100 %?',
  'xr.gbn-ws.why':
    'Serve Ws ≥ 1 + 2a = 7: il primo ACK torna dopo 7 tempi di frame, proprio quando il sender ha finito di trasmettere il settimo frame.',
  'xr.gbn-k':
    'Con a = 4 servono Ws = 9 frame in volo per U = 100 %. Con Go-Back-N, quanti bit k servono almeno per i numeri di sequenza?',
  'xr.gbn-k.why':
    'Go-Back-N vuole Ws ≤ 2^{k} − 1. Con k = 3 si arriva a 7, troppo poco; con k = 4 a 15. Quindi k = 4.',
  'xr.sr-k': 'Stessa situazione con Selective Repeat, Ws = Wr = 9. Quanti bit k servono almeno?',
  'xr.sr-k.why':
    'Selective Repeat vuole Ws + Wr ≤ 2^{k}, cioè 18 ≤ 2^{k}. 2^{4} = 16 non basta, 2^{5} = 32 sì: k = 5.',
  'dh.cases.title': 'Casi reali (L = 1500 byte)',
  'dh.col.link': 'Collegamento',
  'dh.col.d': 'Distanza',
  'dh.col.r': 'Bitrate',
  'dh.col.tprop': 'T_{prop}',
  'dh.col.ttx': 'T_{tx}',
  'dh.col.a': 'a',
  'dh.col.u': 'U Stop-and-Wait',
  'dh.col.n': 'Ws per U = 100 %',
  'dh.case.lan': 'LAN Ethernet',
  'dh.case.city': 'Fibra cittadina',
  'dh.case.backbone': 'Dorsale in fibra',
  'dh.case.satellite': 'Satellite geostazionario',
  'dh.cases.note':
    'Il simulatore mostra a fra 1 e 12: la fibra cittadina ci sta, gli altri casi sono fuori scala. Sulla LAN anche Stop-and-Wait usa quasi tutto il canale; sulla dorsale e via satellite servono finestre enormi, e quindi molti bit per i numeri di sequenza.',
  'params.lossData': 'Perdita frame dati',
  'params.lossData.tcp': 'Perdita segmenti dati',
  'params.lossAck': 'Perdita ACK',
  'params.fixed': 'Fissato dal protocollo',
  'params.resetNote': 'Protocollo, k, Ws, Wr e distanza fanno ripartire la simulazione.',
  'params.copyLink': 'Copia link scenario',
  'params.linkCopied': 'Link copiato',
  'warn.safe': 'Finestra sicura: con k = {k} il limite è Ws = {safe}.',
  'warn.safeIfOrdered':
    'Finestra entro il limite (con k = {k}, Ws ≤ {safe}): sicura solo senza riordino né copie.',
  'warn.tip.gbn':
    'Con k = {k} bit i numeri sono 0…{max}, poi si ripetono. Se si perdono gli ACK il sender ritrasmette frame vecchi: con Ws ≤ {safe} nessuno ha il numero che il receiver aspetta.',
  'warn.tip.sr':
    'Con k = {k} bit i numeri sono 0…{max}, poi si ripetono. Se si perdono gli ACK il receiver va avanti e il sender ritrasmette frame vecchi: con Ws ≤ {safe} le finestre non hanno numeri comuni.',
  'warn.unsafe':
    'Finestra non sicura: con k = {k} il limite è Ws = {safe}. Il receiver può scambiare frame vecchi per nuovi.',
  'trace.sender.send': 'invia DATA {seq} (#{abs})',
  'trace.sender.retransmit': 'ritrasmette DATA {seq} (#{abs})',
  'trace.sender.ackAccepted': 'ACK {seq} accettato (riscontra #{abs})',
  'trace.sender.ackCumulative': 'ACK {seq} cumulativo: riscontra #{from}…#{abs}',
  'trace.sender.ackIgnored': 'ACK {seq} duplicato: ignorato',
  'trace.sender.windowSlide.tcp': 'snd_una avanza: {from} → {to}',
  'trace.sender.windowSlide': 'la finestra avanza: base {from} → {to}',
  'trace.sender.timeout': 'TIMEOUT sul frame #{abs}',
  'trace.sender.timeout.tcp': 'TIMEOUT sul segmento #{abs}',
  'trace.receiver.accept': 'DATA {seq} accettato come #{abs}',
  'trace.receiver.buffer': 'DATA {seq} fuori ordine: nel buffer come #{abs}',
  'trace.receiver.duplicate': 'DATA {seq} già ricevuto (#{abs}): scartato, ripete l’ACK {seq}',
  'stage.outOfOrder': 'fuori ordine: scartato → ACK {ack}',
  'stage.ackOld': 'ACK {seq} vecchio: ignorato',
  'stage.fastRetransmit': '3 ACK duplicati → fast retransmit',
  'stage.tcpDuplicate': 'già ricevuto → ACK {ack}',
  'stage.ackIgnored': 'ACK {seq} duplicato: ignorato',
  'frame.dup': ', duplicato',
  'legend.f.ack.tcp': 'ACK: il numero è il prossimo byte atteso (riscontra tutti i byte prima)',
  'legend.f.dup.tcp':
    'ACK duplicato: il receiver ripete lo stesso ACK per la n-esima volta; al terzo il sender ritrasmette (fast retransmit)',
  'legend.f.dup': 'ACK duplicato: ripete un riscontro già inviato',
  'stage.duplicate': 'già ricevuto → ACK {seq}',
  'trace.receiver.outOfOrder':
    'DATA {seq} fuori ordine (atteso #{abs}): scartato, ripete l’ACK {ack}',
  'trace.receiver.outOfWindow': 'DATA {seq} fuori finestra: scartato',
  'trace.receiver.deliver': 'consegna al livello superiore #{from}…#{last}',
  'trace.sender.ackOld': 'ACK {seq} vecchio, già superato: ignorato',
  'trace.sender.dupAck': 'ACK {seq} duplicato n. {count}',
  'trace.sender.fastRetransmit': '3 ACK duplicati: fast retransmit di DATA {seq} (#{abs})',
  'trace.sender.fastRetransmitSkipped':
    '3 ACK duplicati, ma il segmento #{abs} è già stato ritrasmesso: nessuna fast retransmit',
  'trace.sender.rttSample':
    'misura RTT sul segmento #{abs}: {rtt} ms → SRTT {srtt} ms, RTTVAR {rttvar} ms, RTO {rto} ms',
  'trace.sender.rttKarn': 'nessuna misura RTT: l’ACK copre il segmento ritrasmesso #{abs} (Karn)',
  'trace.sender.rtoBackoff': 'backoff: l’RTO raddoppia a {rto} ms',
  'trace.receiver.tcpDuplicate': 'DATA {seq} già ricevuto (#{abs}): scartato',
  'trace.receiver.sendAck': 'invia ACK {ack} (prossimo byte atteso) con finestra {win} byte',
  'trace.receiver.sendAck.sack':
    'invia ACK {ack} (prossimo byte atteso) con finestra {win} byte e SACK {blocks} (byte già ricevuti oltre il buco)',
  'trace.sender.slowStart': 'perdita: ssthresh = {ssthresh}, cwnd = {cwnd}, slow start',
  'trace.sender.congestionAvoidance': 'cwnd {cwnd} ≥ ssthresh {ssthresh}: congestion avoidance',
  'trace.sender.fastRecovery': 'ssthresh = {ssthresh}, cwnd = ssthresh + 3 = {cwnd}, fast recovery',
  'trace.sender.fastRecoveryEnd': 'ACK nuovo: fine della fast recovery, cwnd = ssthresh = {cwnd}',
  'trace.sender.partialAck':
    'ACK {seq} parziale: ritrasmette subito il segmento #{abs}, cwnd = {cwnd}, resta in fast recovery',
  'trace.sender.partialAckResent':
    'ACK {seq} parziale: il segmento #{abs} è già stato ritrasmesso (SACK), cwnd = {cwnd}, resta in fast recovery',
  'trace.sender.sackRetransmit':
    'SACK: DATA {seq} (#{abs}) manca sotto i segmenti riscontrati, si ritrasmette',
  'trace.sender.windowUpdate': 'ACK {seq} aggiorna la finestra: rwnd = {rwnd} segmenti',
  'trace.sender.zeroWindow': 'rwnd = 0: il sender si ferma e avvia il persist timer ({rto} ms)',
  'trace.sender.persistProbe': 'persist timer: sonda DATA {seq} (#{abs})',
  'trace.sender.windowOpen': 'la finestra si riapre: rwnd = {rwnd} segmenti',
  'trace.sender.probeAck': 'ACK {seq} con rwnd = 0: la finestra è ancora chiusa',
  'trace.sender.syn': 'apre la connessione: invia SYN 0 (ISN vero {isn})',
  'trace.sender.synRetransmit': 'ritrasmette SYN 0',
  'trace.sender.established': 'SYN-ACK ricevuto: invia ACK {ack}, connessione aperta (ESTABLISHED)',
  'trace.sender.synAckDuplicate': 'SYN-ACK ripetuto: l’ACK {ack} si era perso, lo ripete',
  'trace.sender.fin': 'dati finiti: invia FIN {seq} (FIN_WAIT_1)',
  'trace.sender.finRetransmit': 'ritrasmette FIN {seq}',
  'trace.sender.finAcked': 'ACK {ack} riscontra il FIN: aspetta il FIN del server (FIN_WAIT_2)',
  'trace.sender.peerFin': 'FIN del server: invia ACK {ack} e resta in TIME_WAIT per {duration} ms',
  'trace.sender.peerFinDuplicate':
    'FIN del server ripetuto: l’ultimo ACK si era perso, ripete ACK {ack} e riavvia il TIME_WAIT ({duration} ms)',
  'trace.sender.closed': 'fine del TIME_WAIT: connessione chiusa (CLOSED)',
  'trace.sender.reset': 'FIN arrivato a connessione già chiusa: risponde con RST',
  'trace.receiver.syn': 'SYN ricevuto (ISN del client {isn}): SYN_RCVD',
  'trace.receiver.synDuplicate': 'SYN ripetuto: il SYN-ACK lo ritrasmette il timer del server',
  'trace.receiver.synAckRetransmit': 'timeout: ritrasmette SYN-ACK',
  'trace.receiver.established': 'ACK {ack} ricevuto: connessione aperta (ESTABLISHED)',
  'trace.receiver.fin': 'FIN {seq} ricevuto: il client ha finito (CLOSE_WAIT)',
  'trace.receiver.finOutOfOrder':
    'FIN {seq} prima dei dati mancanti: lo ricorda, ripete l’ACK {ack}',
  'trace.receiver.finDuplicate': 'FIN {seq} già ricevuto: ripete l’ACK {ack}',
  'trace.receiver.close': 'l’applicazione ha letto tutto: invia FIN, ACK {ack} (LAST_ACK)',
  'trace.receiver.finRetransmit': 'timeout: ritrasmette FIN, ACK {ack}',
  'trace.receiver.closed': 'ultimo ACK ricevuto: connessione chiusa (CLOSED)',
  'trace.receiver.reset': 'RST ricevuto: connessione chiusa (CLOSED)',
  'trace.sender.timeout.syn': 'TIMEOUT sul SYN',
  'trace.sender.timeout.fin': 'TIMEOUT sul FIN',
  'trace.sender.rttSample.syn':
    'misura RTT sull’apertura (SYN → SYN-ACK): {rtt} ms → SRTT {srtt} ms, RTTVAR {rttvar} ms, RTO {rto} ms',
  'trace.sender.rttKarn.syn': 'nessuna misura RTT: il SYN è stato ritrasmesso (Karn)',
  'trace.receiver.sendSynAck':
    'invia SYN-ACK: seq 0 (ISN vero {isn}), ACK {ack}, finestra {win} byte',
  'frame.syn': 'SYN {seq} (ISN vero {isn})',
  'frame.synAck': 'SYN-ACK, seq {own} e ACK {seq} (ISN vero del server {isn})',
  'frame.fin': 'FIN {seq} del client',
  'frame.finServer': 'FIN del server, seq {own} e ACK {seq}',
  'frame.rst': 'RST: la connessione è già chiusa',
  'stage.connState': 'stato {state}',
  'stage.isn':
    'Numero iniziale vero (ISN): {isn}. Sul canale e nel disegno i numeri sono relativi, come in Wireshark: SYN = 0, dati da 1.',
  'stage.timeWait': 'TIME_WAIT: il client aspetta 2·MSL prima di chiudere',
  'stats.sent.tip.conn':
    'Segmenti del client che consumano numeri di sequenza: dati, SYN e FIN, ritrasmissioni comprese.',
  'stats.retx.tip.conn':
    'Dati, SYN e FIN del client trasmessi di nuovo; la percentuale è sugli Inviati. SYN-ACK e FIN ritrasmessi dal server si contano fra gli ACK e i Timeout.',
  'stats.acks.tip.conn':
    'Segmenti di riscontro e di controllo: gli ACK (anche quelli del client), il SYN-ACK, il FIN del server e l’RST, ritrasmissioni comprese.',
  'stats.timeouts.tip.conn':
    'Scadenze dei timer di ritrasmissione, del client e del server (SYN-ACK e FIN). La fine del TIME_WAIT non conta.',
  'trace.receiver.full': 'DATA {seq} (#{abs}): buffer pieno, scartato',
  'trace.receiver.delayAck':
    'DATA {seq} in ordine: ACK ritardato, aspetta il prossimo segmento (al più 2·L/R)',
  'trace.receiver.delayedAckTimeout': 'nessun altro segmento in 2·L/R: invia ACK {ack}',
  'trace.receiver.windowUpdate': 'l’applicazione ha letto: invia ACK {ack} con finestra {win} byte',
  'event.lost': '{frame} perso',
  'event.overflow': '{frame} scartato: coda del collo di bottiglia piena',
  'event.dropped': '{frame} eliminato dall’utente',
  'event.faster': '{frame} accelerato',
  'event.slower': '{frame} rallentato',
  'event.wrongDelivery': 'CONSEGNA ERRATA: messaggio {payload} al posto di {expected}',
  'event.reordered': '{frame} ritardato dal canale: può arrivare dopo frame partiti più tardi',
  'event.reordered.tcp':
    '{frame} ritardato dal canale: può arrivare dopo segmenti partiti più tardi',
  'event.copy': 'Il canale duplica {frame}: arriverà una copia',
  'frame.copy': ', copia del canale',
  'legend.f.copy': 'Copia creata dal canale (duplicazione)',
  'params.advanced': 'Canale avanzato',
  'params.advanced.on': 'attivo',
  'params.advanced.what': 'Ritardi variabili, riordino e copie di frame e ACK',
  'params.advanced.what.tcp': 'Ritardi variabili, riordino e copie di segmenti e ACK',
  'params.jitter': 'Jitter',
  'params.jitter.help': 'Da {min} a {max} s per viaggio',
  'params.jitter.off': 'Spento: ogni frame impiega {min} s',
  'params.jitter.off.tcp': 'Spento: ogni segmento impiega {min} s',
  'params.reorder': 'Riordino',
  'params.reorder.help':
    'Frame o ACK ritardato di 2–4 L/R: può arrivare dopo frame partiti più tardi',
  'params.reorder.help.tcp':
    'Segmento o ACK ritardato di 2–4 L/R: può arrivare dopo segmenti partiti più tardi',
  'params.duplicate': 'Duplicazione',
  'warn.timeoutEarly':
    'Con ritardi variabili andata e ritorno può durare fino a {rtt} s: il timeout ({timeout} s) può scadere troppo presto e causare ritrasmissioni inutili.',
  'warn.timeoutEarly.tip':
    'È voluto: un timeout fisso non basta su un canale reale. TCP misura i tempi di andata e ritorno mentre trasmette e adatta il timeout (RTO).',
  'warn.wrap':
    'Attenzione: un frame o un ACK in ritardo può arrivare quando i numeri di sequenza hanno già fatto il giro ed essere scambiato per nuovo, anche con Ws ≤ {safe}. Aumenta k o riduci Ws.',
  'warn.wrap.saw':
    'Attenzione: Stop-and-Wait presuppone un canale che non cambia l’ordine. Con il riordino o le copie un frame o un ACK vecchio può essere scambiato per nuovo.',
  'warn.wrap.tip':
    'I limiti valgono se il canale mantiene l’ordine: un frame in ritardo può arrivare quando il suo numero indica già un frame nuovo. TCP usa numeri a 32 bit e un tempo di vita massimo.',
  'stats.retxArrived': 'Ritrasmessi già arrivati',
  'stats.retxArrived.tip':
    'Ritrasmissioni di frame che il receiver aveva già ricevuto (o che stavano arrivando). In Go-Back-N comprendono i frame arrivati fuori ordine e scartati.',
  'stats.retxArrived.tip.tcp':
    'Ritrasmissioni di segmenti che il receiver aveva già ricevuto (o che stavano arrivando).',
  'stats.multiArrived': 'Arrivati più volte',
  'stats.multiArrived.tip':
    'Frame dati arrivati al receiver più di una volta: ritrasmissioni o copie create dal canale.',
  'stats.multiArrived.tip.tcp':
    'Segmenti di dati arrivati al receiver più di una volta: ritrasmissioni o copie create dal canale.',
  'lang.it': 'Italiano',
  'lang.en': 'English',
  'ph.open': 'Le tecniche ARQ: spiegazione',
  'ph.title': 'Le tecniche ARQ',
  'ph.close': 'Chiudi la spiegazione dei protocolli',
  'ph.tabs': 'Protocolli',
  'ph.how.title': 'Sender e receiver',
  'ph.seq.title': 'Numeri di sequenza e finestra',
  'ph.eff.title': 'Efficienza',
  'ph.pro.title': 'Pro e contro',
  'ph.try.title': 'Prova tu',
  'ph.now': 'Ora nel simulatore: a = {a} e Ws = {n}, quindi U = {u}.',
  'ph.f.data': 'DATA {seq}',
  'ph.f.retx': 'DATA {seq} (rit.)',
  'ph.timer.one': 'timer',
  'ph.timer.frame': 'timer {seq}',
  'ph.timeout': 'timeout',
  'ph.n.ok': '{seq} ✓ → ACK {seq}',
  'ph.n.discard': '{seq} scartato → ACK {ack} dup',
  'ph.n.buffer': '{seq} nel buffer → ACK {seq}',
  'ph.n.deliver': '{seq} ✓ → ACK {seq}, consegna {from}…{to}',
  'ph.saw.idea':
    'Il sender invia un frame e si ferma: aspetta l’ACK prima di inviare il successivo. Se l’ACK non arriva entro il timeout, ritrasmette lo stesso frame.',
  'ph.saw.figLabel':
    'Diagramma spazio-tempo di Stop-and-Wait: il frame 1 si perde e viene ritrasmesso dopo il timeout',
  'ph.saw.fig':
    'Il frame 1 si perde (✕): il receiver non risponde, il timer del sender scade e il frame riparte. Qui a\u00A0=\u00A02.',
  'ph.saw.s':
    'Sender: un solo frame in attesa di ACK e un solo timer, che parte quando l’ultimo bit del frame è uscito.',
  'ph.saw.r':
    'Receiver: accetta il frame con il numero atteso, lo consegna al livello superiore e risponde con l’ACK.',
  'ph.saw.ack':
    'L’ACK porta il numero del frame riscontrato. Se un ACK si perde, il frame arriva di nuovo: il receiver lo riconosce come duplicato, lo scarta e ripete l’ACK.',
  'ph.saw.seq':
    'Basta un bit: i numeri si alternano 0, 1, 0, 1… (per questo si parla anche di protocollo a bit alternato). Servono solo a riconoscere i duplicati.',
  'ph.saw.eff':
    'U = T_{tx} / (T_{tx} + 2·T_{prop}) = 1 / (1 + 2a): in ogni ciclo il canale lavora solo per T_{tx}.',
  'ph.saw.loss': 'Ogni perdita costa un timeout intero di attesa a vuoto.',
  'ph.saw.pro': 'Pro: semplicissimo; al receiver basta ricordare un numero, senza buffer.',
  'ph.saw.con': 'Contro: con a grande il canale resta quasi sempre vuoto (con a = 12, U = 4 %).',
  'ph.saw.try1': 'Porta la distanza da 1 a 12 e guarda l’U teorico: scende da 33 % a 4 %.',
  'ph.saw.try2': 'Elimina un frame dati con un clic: il timer scade e il frame riparte.',
  'ph.saw.try3':
    'Elimina un ACK: il frame arriva di nuovo, il receiver lo scarta come duplicato e ripete l’ACK.',
  'ph.gbn.idea':
    'Il sender può inviare fino a Ws frame senza aspettare gli ACK (finestra scorrevole). Il receiver accetta solo i frame in ordine (Wr = 1): dopo una perdita scarta i successivi, e al timeout il sender ritrasmette tutto da quel frame in poi (“torna indietro di N”, da cui il nome).',
  'ph.gbn.figLabel':
    'Diagramma spazio-tempo di Go-Back-N con Ws = 4: il frame 1 si perde, 2 e 3 vengono scartati e poi ritrasmessi',
  'ph.gbn.fig':
    'Ws = 4. Il frame 1 si perde: il receiver scarta 2 e 3 e ripete l’ACK 0 (dup), che il sender ignora. Allo scadere del timer il sender ritrasmette 1, 2 e 3. Qui a\u00A0=\u00A02.',
  'ph.gbn.s':
    'Sender: una finestra di Ws frame e un solo timer, legato al frame più vecchio non riscontrato (base). Ogni ACK nuovo fa avanzare la finestra e riavvia il timer.',
  'ph.gbn.r':
    'Receiver: aspetta un solo numero. Il frame atteso viene consegnato; ogni altro frame viene scartato e si ripete l’ACK dell’ultimo frame ricevuto in ordine.',
  'ph.gbn.ack':
    'ACK cumulativo: l’ACK n riscontra n e tutti i frame precedenti, quindi un ACK perso viene coperto dal successivo.',
  'ph.gbn.seq':
    'Con k bit i numeri vanno da 0 a 2^{k} − 1 e la finestra deve rispettare Ws ≤ 2^{k} − 1 (con k = 3: Ws ≤ 7). Con Ws = 2^{k} un vecchio frame ritrasmesso può essere scambiato per uno nuovo.',
  'ph.gbn.eff':
    'Senza perdite: U = Ws / (1 + 2a), al massimo 100 %. Con Ws ≥ 1 + 2a il canale è sempre occupato.',
  'ph.gbn.loss':
    'Ogni perdita costa la ritrasmissione di tutta la finestra: con a grande e perdite frequenti il canale si riempie di copie.',
  'ph.gbn.pro': 'Pro: receiver semplice, senza buffer; un solo timer.',
  'ph.gbn.con': 'Contro: dopo una perdita si ritrasmettono anche frame arrivati senza problemi.',
  'ph.gbn.try1':
    'Con distanza 5,5 (1 + 2a = 12) porta Ws da 1 a 7: l’U teorico sale da circa 8 % a 58 %.',
  'ph.gbn.try2':
    'Elimina un frame in mezzo alla finestra: i successivi vengono scartati (ACK “dup”) e al timeout ripartono tutti.',
  'ph.gbn.try3':
    'Porta Ws oltre il massimo sicuro e alza la perdita degli ACK: prima o poi compare una consegna errata (casella rossa).',
  'ph.sr.idea':
    'Come in Go-Back-N il sender invia fino a Ws frame senza aspettare, ma il receiver conserva nel buffer i frame arrivati fuori ordine e riscontra ognuno con il suo ACK. Si ritrasmette solo il frame perso.',
  'ph.sr.figLabel':
    'Diagramma spazio-tempo di Selective Repeat con Ws = 4: il frame 1 si perde, 2 e 3 vanno nel buffer e si ritrasmette solo l’1',
  'ph.sr.fig':
    'Ws = 4. Il frame 1 si perde: 2 e 3 finiscono nel buffer e ricevono il loro ACK. Scade solo il timer del frame 1, che riparte; quando arriva, il receiver consegna 1, 2 e 3 insieme. Qui a\u00A0=\u00A02.',
  'ph.sr.s':
    'Sender: una finestra di Ws frame e un timer per ogni frame in attesa di ACK. La finestra avanza quando il frame più vecchio (base) è riscontrato.',
  'ph.sr.r':
    'Receiver: una finestra di Wr posti, di solito Wr = Ws. Accetta ogni frame che vi cade dentro, lo tiene nel buffer e consegna al livello superiore solo blocchi in ordine. Con Wr = 1 accetta solo il frame atteso, come Go-Back-N.',
  'ph.sr.ack':
    'ACK individuale: l’ACK n riscontra solo il frame n. Un duplicato già ricevuto viene scartato, ma l’ACK si ripete. Con Wr < Ws un frame fuori finestra riceve un ACK cumulativo “≤ n”, l’ultimo frame consegnato in ordine.',
  'ph.sr.seq':
    'La finestra nuova del receiver e quella vecchia del sender non devono mai avere numeri in comune: deve valere Ws + Wr ≤ 2^{k}. Con Wr = Ws diventa Ws ≤ 2^{k−1}, metà dei numeri disponibili (con k = 3: Ws ≤ 4); con Wr = 1 si arriva a Ws = 2^{k} − 1, come in Go-Back-N.',
  'ph.sr.eff': 'Senza perdite è uguale a Go-Back-N: U = Ws / (1 + 2a), al massimo 100 %.',
  'ph.sr.loss':
    'Ogni perdita costa una sola ritrasmissione: con le perdite l’efficienza utile resta più alta che con Go-Back-N.',
  'ph.sr.pro': 'Pro: nessuna ritrasmissione inutile.',
  'ph.sr.con':
    'Contro: il receiver ha bisogno di un buffer di Wr frame (di solito Wr = Ws) e il sender di Ws timer; a parità di k la finestra è la metà.',
  'ph.sr.try1':
    'Elimina un frame: i successivi vanno nel buffer (riga del receiver) e riparte solo quello perso.',
  'ph.sr.try2':
    'Imposta la perdita dei frame dati al 20 %, lascia correre e confronta Ritrasmessi ed Efficienza utile con Go-Back-N.',
  'ph.sr.try3':
    'Con k = 3 prova Ws = 5: la finestra non è sicura e un vecchio frame può essere consegnato come nuovo.',
  'view.tabs': 'Vista',
  'view.windows': 'Finestre',
  'view.diagram': 'Diagramma',
  'dg.label':
    'Diagramma spazio-tempo della simulazione; il registro eventi riporta gli stessi fatti come testo',
  'dg.zoomIn': 'Ingrandisci la scala del tempo',
  'dg.zoomOut': 'Riduci la scala del tempo',
  'dg.toStart': 'Torna all’inizio del diagramma',
  'dg.toEnd': 'Vai alla fine: il diagramma torna a seguire la simulazione',
  'dg.export': 'Esporta SVG',
  'dg.export.tip': 'Salva tutto il diagramma, da t = 0 ad adesso, come immagine SVG',
  'dg.data': 'DATA {seq}',
  'dg.ack': 'ACK {seq}',
  'dg.ackDupN': 'ACK {seq} dup {n}',
  'dg.ackDup': 'ACK {seq} dup',
  'dg.timeout': 'timeout',
  'dg.note.receiver.accept': '{seq} ✓',
  'dg.note.receiver.buffer': '{seq} nel buffer',
  'dg.note.receiver.tcpDuplicate': '{seq} duplicato',
  'dg.note.receiver.duplicate': '{seq} duplicato',
  'dg.note.receiver.outOfOrder': '{seq} scartato',
  'dg.note.receiver.outOfWindow': '{seq} fuori finestra',
  'dg.note.receiver.full': '{seq} buffer pieno',
  'dg.note.receiver.windowUpdate': 'letto: rwnd {rwnd}',
  'dg.note.receiver.syn': 'SYN → SYN_RCVD',
  'dg.note.receiver.synDuplicate': 'SYN ripetuto',
  'dg.note.receiver.synAckRetransmit': 'SYN-ACK ritrasmesso',
  'dg.note.receiver.established': 'ESTABLISHED',
  'dg.note.receiver.fin': 'FIN → CLOSE_WAIT',
  'dg.note.receiver.finOutOfOrder': 'FIN fuori ordine',
  'dg.note.receiver.finDuplicate': 'FIN duplicato',
  'dg.note.receiver.close': 'FIN → LAST_ACK',
  'dg.note.receiver.finRetransmit': 'FIN ritrasmesso',
  'dg.note.receiver.closed': 'CLOSED',
  'dg.note.receiver.reset': 'RST → CLOSED',
  'dg.note.receiver.deliver': 'consegna #{from}…#{last}',
  'dg.wrongShort': 'consegna errata',
  'dg.note.wrongDelivery': 'CONSEGNA ERRATA: {payload} al posto di {expected}',
  'dg.tip.sent': 'partito a t = {t} s',
  'dg.tip.arrived': 'arrivato a t = {t} s',
  'dg.tip.lost': 'perso a t = {t} s',
  'dg.tip.dropped': 'eliminato a t = {t} s',
  'dg.tip.timer': 'Timer del frame #{abs}',
  'dg.tip.timer.tcp': 'Timer del segmento #{abs}',
  'dg.tip.timerRunning': 'Timer: avviato a t = {start} s, ancora in corsa',
  'dg.tip.timerStopped': 'Timer: avviato a t = {start} s, fermato a t = {stop} s dall’ACK',
  'dg.tip.timerRestarted': 'Timer: avviato a t = {start} s, riavviato a t = {stop} s',
  'dg.win.expected': 'atteso {seq}',
  'dg.win.expected.tcp': 'rcv_nxt {seq}',
  'dg.win.zero': '[ ] finestra a zero',
  'dg.head.sWin': 'Finestra',
  'dg.head.rWin': 'Finestra',
  'dg.explain.seq': 'Numero di sequenza del frame dati: va da 0 a {max} e poi ricomincia.',
  'dg.explain.retx': 'Bordo tratteggiato: è una ritrasmissione.',
  'dg.explain.accept': '✓ accettato: era il frame atteso, il receiver lo consegna.',
  'dg.explain.buffer': '▢ nel buffer: fuori ordine ma dentro la finestra, il receiver lo conserva.',
  'dg.explain.discard':
    '✕ scartato: il receiver non lo accetta (fuori ordine, duplicato o fuori finestra).',
  'dg.explain.ack': 'ACK n: il riscontro che il receiver invia al sender.',
  'dg.explain.ackDup':
    'dup: ripete un ACK già inviato, perché il frame arrivato non fa avanzare il receiver.',
  'dg.explain.sWin':
    'Finestra del sender: i numeri di sequenza che può inviare senza aspettare un ACK. Si sposta in avanti a ogni ACK nuovo.',
  'dg.explain.rWin':
    'Finestra del receiver: i numeri di sequenza che accetta, anche fuori ordine. Si sposta in avanti a ogni consegna.',
  'dg.explain.rcvNxt':
    'rcv_nxt: il prossimo byte atteso. Il receiver TCP conserva anche i segmenti fuori ordine e risponde sempre con ACK rcv_nxt.',
  'dg.explain.expected':
    'Il numero di sequenza che il receiver attende: accetta solo quello, gli altri li scarta.',
  'dg.header':
    '{protocol} · k = {k} · Ws = {n} · Wr = {wr} · a = {a} · timeout {to} s · perdita dati {ld} · perdita ACK {la}',
  'dg.headerTime': 'Simulatore ARQ · diagramma spazio-tempo da t = 0 a t = {t} s',
  'info.tabs': 'Statistiche e registro',
  'info.stats': 'Statistiche',
  'ex.menu': 'Esempi',
  'ex.placeholder': 'Esempi…',
  'ex.tip':
    'Scenari pronti, con parametri e azioni già impostati e un riquadro che dice cosa osservare.',
  'path.label': 'Percorso degli esempi',
  'path.prev': '‹ Precedente',
  'path.next': 'Successivo ›',
  'path.position': 'Esempio {n} di {total}',
  'path.prev.aria': 'Esempio precedente: {title}',
  'path.next.aria': 'Esempio successivo: {title}',
  'ex.observe': 'Cosa osservare',
  'ex.close': 'Chiudi la spiegazione dell’esempio',
  'ph.try.open': '▶ Guarda l’esempio',
  'ex.done':
    'Fine dell’esempio: la simulazione è in pausa, così puoi studiarla con calma. Avvia per proseguire.',
  'lesson.toggle': 'Con le domande',
  'lesson.intro':
    'Con le domande: la simulazione si ferma prima dei momenti importanti e ti chiede che cosa succederà. La spiegazione completa compare alla fine dell’esempio.',
  'lesson.number': 'Domanda {n} di {total}',
  'lesson.answers': 'Risposte',
  'lesson.right': 'Giusto.',
  'lesson.wrong': 'Non proprio: la risposta giusta è quella segnata con ✓.',
  'lesson.continue': 'Continua',
  'lesson.mark.right': '(risposta giusta)',
  'lesson.mark.wrong': '(la tua risposta, sbagliata)',
  'lesson.summary': 'Domande: {right} risposte giuste su {total}.',
  'lesson.summary.one': 'Domande: 1 risposta giusta su {total}.',
  'q.saw-frame-perso.1': 'Il frame 1 è stato eliminato prima di arrivare. Che cosa succede adesso?',
  'q.saw-frame-perso.1.a1': 'Il receiver si accorge che manca e chiede di rimandarlo.',
  'q.saw-frame-perso.1.a2': 'Il sender aspetta che scada il timer, poi ritrasmette il frame 1.',
  'q.saw-frame-perso.1.a3': 'Il sender passa al frame 2: il frame 1 è perso per sempre.',
  'q.saw-frame-perso.1.why':
    'Il receiver non ha ricevuto nulla, quindi non può rispondere né chiedere niente. Solo il timer del sender rivela la perdita: quando scade, il frame 1 riparte.',
  'q.gbn-perdita.1':
    'Il frame 2 è stato eliminato. Che cosa farà il receiver con i frame 3, 4 e 5 quando arrivano?',
  'q.gbn-perdita.1.a1': 'Li conserva nel buffer finché arriva il 2.',
  'q.gbn-perdita.1.a2': 'Li consegna subito al livello superiore.',
  'q.gbn-perdita.1.a3': 'Li scarta e ripete l’ACK dell’ultimo frame arrivato in ordine, l’1.',
  'q.gbn-perdita.1.why':
    'In Go-Back-N il receiver accetta solo il frame che aspetta, il 2: scarta tutti gli altri e ripete l’ACK 1 (duplicato).',
  'q.gbn-perdita.2': 'Sta per scadere il timer del frame 2. Che cosa ritrasmetterà il sender?',
  'q.gbn-perdita.2.a1': 'Solo il frame 2.',
  'q.gbn-perdita.2.a2': 'Il frame 2 e tutti quelli inviati dopo: 3, 4 e 5.',
  'q.gbn-perdita.2.a3': 'Niente: aspetta un altro ACK.',
  'q.gbn-perdita.2.why':
    'Il receiver ha scartato 3, 4 e 5, quindi il sender deve rimandarli tutti: torna indietro (Go-Back-N). È il prezzo di un receiver senza buffer.',
  'q.sr-perdita.1':
    'Lo stesso guasto con Selective Repeat: il frame 2 è stato eliminato. Che cosa farà il receiver con i frame 3, 4 e 5?',
  'q.sr-perdita.1.a1': 'Li conserva nel buffer e manda l’ACK di ciascuno.',
  'q.sr-perdita.1.a2': 'Li scarta e ripete l’ACK 1.',
  'q.sr-perdita.1.a3': 'Li consegna subito: il 2 arriverà dopo.',
  'q.sr-perdita.1.why':
    'Il receiver di Selective Repeat ha un buffer: tiene i frame fuori ordine e li riscontra uno per uno. Non li consegna ancora, perché il livello superiore li deve ricevere in ordine.',
  'q.sr-perdita.2': 'Scade il timer del frame 2. Che cosa ritrasmette il sender?',
  'q.sr-perdita.2.a1': 'Il frame 2 e tutti quelli dopo.',
  'q.sr-perdita.2.a2': 'Niente: gli ACK di 3, 4 e 5 bastano.',
  'q.sr-perdita.2.a3': 'Solo il frame 2.',
  'q.sr-perdita.2.why':
    'Ogni frame ha il suo timer e il suo ACK: 3, 4 e 5 sono già riscontrati, quindi riparte solo il 2.',
  'q.sr-perdita.3': 'Il frame 2 ritrasmesso sta per arrivare. Che cosa consegnerà il receiver?',
  'q.sr-perdita.3.a1': 'Solo il frame 2: gli altri sono stati scartati.',
  'q.sr-perdita.3.a2': 'I frame 2, 3, 4 e 5 insieme, in ordine.',
  'q.sr-perdita.3.a3': 'Il frame 2, poi aspetta che il sender rimandi 3, 4 e 5.',
  'q.sr-perdita.3.why':
    'Con il 2 la sequenza è completa: il receiver consegna in un colpo il 2 e i frame che teneva nel buffer.',
  'q.tcp-ack-cumulativo.1':
    'L’ACK 200, che riscontra il segmento 100, è stato eliminato. Che cosa succede al segmento 100?',
  'q.tcp-ack-cumulativo.1.a1': 'Il suo timer scade e il sender lo ritrasmette.',
  'q.tcp-ack-cumulativo.1.a2': 'Il receiver si accorge che l’ACK è perso e lo rimanda.',
  'q.tcp-ack-cumulativo.1.a3': 'Niente: l’ACK 300, che arriva subito dopo, riscontra anche il 100.',
  'q.tcp-ack-cumulativo.1.why':
    'Un ACK TCP dice «ho ricevuto tutto fino a questo byte»: l’ACK 300 vale anche per il segmento 100. Nessun timeout e nessuna ritrasmissione.',
  'q.tcp-rto.1':
    'Il 200 si è perso: sono arrivati 2 ACK 200 duplicati, poi più niente. Che cosa succederà?',
  'q.tcp-rto.1.a1': 'Allo scadere dell’RTO il sender ritrasmette il 200.',
  'q.tcp-rto.1.a2': 'Il sender fa subito una fast retransmit.',
  'q.tcp-rto.1.a3': 'Il sender ritrasmette 200, 300 e 400.',
  'q.tcp-rto.1.why':
    'La finestra è di 3 segmenti: dopo il 200 ne sono partiti solo 2, quindi i duplicati sono 2 e il terzo non arriva. Il sender aspetta il timer e ritrasmette solo il segmento più vecchio non riscontrato. Intanto l’RTO raddoppia (backoff): se si perdesse ancora, aspetterebbe il doppio.',
  'q.tcp-rto.2':
    'Il 200 è ripartito e il receiver ha nel buffer il 300 e il 400. Quale ACK arriverà al sender?',
  'q.tcp-rto.2.a1': 'ACK 300',
  'q.tcp-rto.2.a2': 'ACK 500',
  'q.tcp-rto.2.a3': 'Un altro ACK 200 duplicato',
  'q.tcp-rto.2.why':
    'Con il 200 il buco è colmato e il receiver risponde con il prossimo byte che aspetta: un solo ACK 500 riscontra 200, 300 e 400.',
  'q.tcp-jitter.1':
    'Il segmento 0 è già arrivato (guarda il receiver), ma il suo ACK non è ancora tornato e l’RTO iniziale è di 4 s. Che cosa succede?',
  'q.tcp-jitter.1.a1': 'Niente: il sender sa che il segmento è arrivato.',
  'q.tcp-jitter.1.a2':
    'Il timer scade e il sender ritrasmette il segmento 0, anche se era arrivato.',
  'q.tcp-jitter.1.a3': 'Il receiver manda un secondo ACK.',
  'q.tcp-jitter.1.why':
    'Il sender non vede il receiver: conosce solo gli ACK. Se un ACK tarda più dell’RTO, il timer scade e il segmento riparte inutilmente. Per questo l’RTO deve seguire i tempi misurati.',
  'q.tcp-jitter.2':
    'Ora ogni ACK porta una misura dell’RTT e l’RTO si adatta: SRTT + 4·RTTVAR. Quanti timeout ci saranno nel resto del minuto?',
  'q.tcp-jitter.2.a1': 'Uno ogni volta che un viaggio dura più del solito.',
  'q.tcp-jitter.2.a2': 'Più di prima, perché l’RTO scende.',
  'q.tcp-jitter.2.a3': 'Nessuno: l’RTO resta sopra i tempi misurati.',
  'q.tcp-jitter.2.why':
    'RTTVAR misura quanto variano i tempi e 4·RTTVAR fa da margine: con questo jitter nessun ACK arriva dopo lo scadere dell’RTO.',
  'q.tcp-fast-retransmit.1':
    'Il segmento 200 è andato perso e il sender ha già ricevuto 2 ACK 200 duplicati. Che cosa farà quando arriva il terzo?',
  'q.tcp-fast-retransmit.1.a1': 'Niente di speciale: aspetta che scada l’RTO.',
  'q.tcp-fast-retransmit.1.a2': 'Ritrasmette il 200 e tutti i segmenti successivi.',
  'q.tcp-fast-retransmit.1.a3': 'Ritrasmette subito il 200, senza aspettare il timeout.',
  'q.tcp-fast-retransmit.1.why':
    'Tre ACK duplicati dicono che i segmenti dopo il 200 arrivano, mentre il 200 manca: TCP lo ritrasmette subito (fast retransmit). Solo il 200, perché gli altri sono già nel buffer del receiver.',
  'q.tcp-fast-retransmit.2':
    'Il 200 ritrasmesso sta per arrivare e il receiver ha nel buffer i segmenti dal 300 al 700. Quale ACK manderà?',
  'q.tcp-fast-retransmit.2.a1': 'ACK 800',
  'q.tcp-fast-retransmit.2.a2': 'ACK 300',
  'q.tcp-fast-retransmit.2.a3': 'ACK 200, un altro duplicato',
  'q.tcp-fast-retransmit.2.why':
    'Con il 200 il buco è colmato: il receiver consegna dal 200 al 700 e risponde con il prossimo byte che aspetta, 800. Un solo ACK cumulativo riscontra tutto.',
  'q.tcp-riordino.1':
    'Il segmento 300 è in ritardo: 400, 500 e 600 l’hanno superato e i loro ACK 300 duplicati stanno tornando. Che cosa farà il sender?',
  'q.tcp-riordino.1.a1': 'Ritrasmette il 300: per lui 3 duplicati vogliono dire una perdita.',
  'q.tcp-riordino.1.a2': 'Niente: sa che il 300 è solo in ritardo.',
  'q.tcp-riordino.1.a3': 'Aspetta il timeout, per esserne sicuro.',
  'q.tcp-riordino.1.why':
    'Il sender vede solo gli ACK e non può distinguere un segmento in ritardo da uno perso: al terzo duplicato fa la fast retransmit.',
  'q.tcp-riordino.2':
    'Il 300 originale era già arrivato; ora arriva anche la copia ritrasmessa. Che cosa ne fa il receiver?',
  'q.tcp-riordino.2.a1': 'La consegna di nuovo al livello superiore.',
  'q.tcp-riordino.2.a2': 'La scarta, perché il 300 è già stato ricevuto, e risponde con un ACK.',
  'q.tcp-riordino.2.a3': 'La mette nel buffer al posto dell’originale.',
  'q.tcp-riordino.2.why':
    'Il receiver riconosce la copia dal numero di sequenza, già riscontrato, e la scarta. La ritrasmissione era inutile: è il prezzo di un riordino scambiato per una perdita.',
  'q.tcp-finestra-zero.1':
    'Il sender ha ricevuto rwnd = 0 e si è fermato. L’ACK con cui il receiver annunciava la finestra riaperta è stato eliminato. Che cosa succede?',
  'q.tcp-finestra-zero.1.a1': 'Restano fermi tutti e due, per sempre.',
  'q.tcp-finestra-zero.1.a2': 'Il receiver rimanda l’annuncio allo scadere di un suo timer.',
  'q.tcp-finestra-zero.1.a3': 'Allo scadere del persist timer il sender manda una sonda.',
  'q.tcp-finestra-zero.1.why':
    'Il receiver non ha timer per i suoi ACK. Per questo il sender, con la finestra a zero, avvia il persist timer e alla scadenza manda un segmento di sonda: la risposta annuncia la finestra vera.',
  'q.tcp-slow-start.1':
    'cwnd è cresciuta 1, 2, 4, 8: raddoppia a ogni RTT. Raggiunta ssthresh = 10, come crescerà?',
  'q.tcp-slow-start.1.a1': 'Continua a raddoppiare.',
  'q.tcp-slow-start.1.a2': 'Di circa 1 segmento per RTT (congestion avoidance).',
  'q.tcp-slow-start.1.a3': 'Smette di crescere.',
  'q.tcp-slow-start.1.why':
    'Oltre ssthresh TCP procede con cautela: +1/cwnd per ogni ACK, cioè circa +1 segmento per RTT. È la congestion avoidance.',
  'q.tcp-slow-start.2':
    'La coda del collo di bottiglia ha scartato un segmento e stanno arrivando ACK duplicati. Al terzo, che cosa fa Tahoe?',
  'q.tcp-slow-start.2.a1': 'ssthresh = cwnd/2 e cwnd torna a 1: di nuovo slow start.',
  'q.tcp-slow-start.2.a2': 'cwnd si dimezza e prosegue da lì.',
  'q.tcp-slow-start.2.a3': 'cwnd resta uguale: è solo una fast retransmit.',
  'q.tcp-slow-start.2.why':
    'Tahoe tratta ogni perdita allo stesso modo: ssthresh a metà di cwnd e ripartenza da 1. Lo slow start riporta in fretta cwnd fino a ssthresh, poi la crescita torna lineare.',
  'q.tcp-dente-di-sega.1':
    'Una nuova perdita nel collo di bottiglia: sono arrivati 2 ACK duplicati e sta per arrivare il terzo. Che cosa fa Reno?',
  'q.tcp-dente-di-sega.1.a1': 'Come Tahoe: cwnd = 1 e slow start.',
  'q.tcp-dente-di-sega.1.a2': 'Niente, finché non scade il timer.',
  'q.tcp-dente-di-sega.1.a3':
    'Ritrasmette, dimezza ssthresh e passa in fast recovery con cwnd = ssthresh + 3.',
  'q.tcp-dente-di-sega.1.why':
    'I duplicati dicono che i segmenti continuano ad arrivare: la rete non è ferma. Reno non riparte da 1 ma passa in fast recovery, e gonfia cwnd di 1 per ogni altro duplicato.',
  'q.tcp-dente-di-sega.2':
    'Sta per arrivare il primo ACK nuovo, che riscontra il segmento ritrasmesso. Quanto varrà cwnd?',
  'q.tcp-dente-di-sega.2.a1': '1, come dopo un timeout.',
  'q.tcp-dente-di-sega.2.a2': 'ssthresh, cioè la metà del valore prima della perdita.',
  'q.tcp-dente-di-sega.2.a3': 'Quanto ora: ssthresh + 3, più i duplicati.',
  'q.tcp-dente-di-sega.2.why':
    'Finita la fast recovery cwnd scende a ssthresh e da lì cresce lineare: è il decremento moltiplicativo del dente di sega.',
  'q.tcp-tahoe-reno.1':
    'Il segmento 1200 è stato eliminato; quando il sender se ne accorgerà, cwnd varrà 13. Con Reno, quanto varrà cwnd dopo la fast recovery?',
  'q.tcp-tahoe-reno.1.a1': '1',
  'q.tcp-tahoe-reno.1.a2': 'Circa la metà: ssthresh = 6,5',
  'q.tcp-tahoe-reno.1.a3': '13, come prima',
  'q.tcp-tahoe-reno.1.why':
    'Reno dimezza: ssthresh = cwnd/2 = 6,5 e, alla fine della fast recovery, cwnd = ssthresh. Tahoe invece ripartirebbe da 1: provalo nel menu Controllo di congestione.',
  'q.tcp-tahoe-reno.2':
    'Lo stesso momento, con Tahoe. Che cosa farà cwnd quando arrivano i 3 ACK duplicati?',
  'q.tcp-tahoe-reno.2.a1': 'Torna a 1 e risale in slow start fino a ssthresh = 6,5.',
  'q.tcp-tahoe-reno.2.a2': 'Si dimezza a 6,5.',
  'q.tcp-tahoe-reno.2.a3': 'Resta 13.',
  'q.tcp-tahoe-reno.2.why':
    'Tahoe non ha la fast recovery: dopo la fast retransmit cwnd torna a 1 e lo slow start la riporta a ssthresh = 6,5. Per questo alla pausa ha consegnato meno segmenti.',
  'q.tcp-newreno.1':
    'Il 1300 è stato ritrasmesso, ma si è perso anche il 1600. Sta per arrivare l’ACK 1600, che riscontra 1300, 1400 e 1500. Che cosa fa Reno?',
  'q.tcp-newreno.1.a1': 'Esce dalla fast recovery: per Reno è un ACK nuovo, la perdita è riparata.',
  'q.tcp-newreno.1.a2': 'Ritrasmette subito il 1600.',
  'q.tcp-newreno.1.a3': 'Torna in slow start con cwnd = 1.',
  'q.tcp-newreno.1.why':
    'Reno sa riparare un solo buco: il primo ACK nuovo chiude la fast recovery e cwnd scende a ssthresh. Che manchi anche il 1600 lo scoprirà più tardi.',
  'q.tcp-newreno.2': 'Dopo l’ACK 1600 sono arrivati 2 ACK 1600 duplicati. Come ripartirà il 1600?',
  'q.tcp-newreno.2.a1': 'Con una fast retransmit, al terzo duplicato.',
  'q.tcp-newreno.2.a2': 'Non ripartirà: il prossimo ACK cumulativo lo coprirà.',
  'q.tcp-newreno.2.a3': 'Solo quando scade il timer: un terzo duplicato non arriverà.',
  'q.tcp-newreno.2.why':
    'I duplicati sono solo 2, quindi niente fast retransmit: il 1600 riparte allo scadere del timer, e cwnd torna a 1. NewReno evita proprio questo: provalo nel menu Controllo di congestione.',
  'q.tcp-newreno.3':
    'Lo stesso momento, con NewReno. L’ACK 1600 non copre tutto ciò che era in volo quando si è perso il 1300. Che cosa fa NewReno?',
  'q.tcp-newreno.3.a1': 'Esce dalla fast recovery, come Reno.',
  'q.tcp-newreno.3.a2':
    'Lo tratta come un ACK parziale: ritrasmette subito il 1600 e resta in fast recovery.',
  'q.tcp-newreno.3.a3': 'Aspetta 3 ACK duplicati del 1600.',
  'q.tcp-newreno.3.why':
    'Un ACK che copre solo una parte di ciò che era in volo rivela il buco successivo: NewReno ritrasmette subito il 1600 e resta in fast recovery finché non è riscontrato tutto. Nessun timeout.',
  'q.tcp-sack.1':
    'Il 1300 è appena ripartito con la fast retransmit. Sta arrivando un altro ACK 1300 duplicato, con i blocchi SACK 1700–1900 e 1400–1600. Che cosa fa il sender?',
  'q.tcp-sack.1.a1':
    'Niente di nuovo: aspetta l’ACK della ritrasmissione, come NewReno senza SACK.',
  'q.tcp-sack.1.a2':
    'Ritrasmette subito il 1600: i blocchi dicono che dopo il 1300 manca solo lui.',
  'q.tcp-sack.1.a3': 'Ritrasmette tutti i segmenti dal 1400 in poi.',
  'q.tcp-sack.1.why':
    'Fra i blocchi 1400–1600 e 1700–1900 c’è un buco: il 1600 non è arrivato. Con SACK il sender lo ritrasmette al primo duplicato dopo la fast retransmit, invece di scoprirlo un RTT dopo con l’ACK parziale. I segmenti nei blocchi non si ritrasmettono.',
  'q.tcp-sack.2':
    'Sta arrivando l’ACK 1600: riscontra 1300, 1400 e 1500, non tutto ciò che era in volo. Che cosa fa NewReno con SACK?',
  'q.tcp-sack.2.a1': 'Ritrasmette subito il 1600, come NewReno senza SACK.',
  'q.tcp-sack.2.a2': 'Non ritrasmette niente: il 1600 è già ripartito. Resta in fast recovery.',
  'q.tcp-sack.2.a3': 'Esce dalla fast recovery: per lui è un ACK nuovo.',
  'q.tcp-sack.2.why':
    'L’ACK è parziale, quindi NewReno resta in fast recovery; ma il 1600 è già in viaggio dal quarto duplicato e non serve mandarlo di nuovo. Mezzo secondo dopo arriva l’ACK 2700 e la fast recovery finisce: un RTT prima che senza SACK.',
  'ex.saw-distanza.title': 'Stop-and-Wait: quanto conta la distanza',
  'ex.saw-distanza.text':
    'Con a = 1 il sender trasmette per un terzo del ciclo: U teorico 33 %. Porta la Distanza (in frame) a 12 nel pannello Parametri: il frame occupa una parte sempre più piccola del ciclo e U scende al 4 %.',
  'ex.saw-frame-perso.title': 'Stop-and-Wait: un frame perso',
  'ex.saw-frame-perso.text':
    'Il frame dati 1 viene eliminato a metà strada. Il receiver non riceve nulla e non risponde: il timer del sender scade e il frame 1 riparte (bordo tratteggiato nel diagramma).',
  'ex.saw-ack-perso.title': 'Stop-and-Wait: un ACK perso',
  'ex.saw-ack-perso.text':
    'Il frame 1 arriva, ma il suo ACK viene eliminato. Al timeout il sender ritrasmette il frame 1: il receiver lo riconosce come duplicato, lo scarta e ripete l’ACK.',
  'ex.gbn-finestra.title': 'Go-Back-N: quanto conta la finestra',
  'ex.gbn-finestra.text':
    'Con Ws = 1 Go-Back-N si comporta come Stop-and-Wait: U teorico circa 8 %. Porta la Finestra del sender Ws fino a 7 e guarda crescere U teorico e Utilizzo misurato.',
  'ex.gbn-perdita.title': 'Go-Back-N: un frame perso in mezzo alla finestra',
  'ex.gbn-perdita.text':
    'Il frame 2 viene eliminato. I frame 3, 4 e 5 arrivano fuori ordine: il receiver li scarta e ripete l’ACK 1 (dup). Al timeout il sender ritrasmette il 2 e tutti quelli dopo.',
  'ex.gbn-finestra-errata.title': 'Go-Back-N: finestra troppo grande',
  'ex.gbn-finestra-errata.text':
    'k = 2 (seq 0…3) e Ws = 4, uno oltre il massimo sicuro. Il receiver accetta i frame 0…3, ma i loro ACK vengono eliminati. Il sender ritrasmette i vecchi 0…3: il receiver ora attende il seq 0 del frame nuovo e accetta il vecchio 0 al suo posto. Consegna errata (casella rossa).',
  'ex.sr-perdita.title': 'Selective Repeat: un frame perso',
  'ex.sr-perdita.text':
    'Lo stesso guasto dell’esempio Go-Back-N: il frame 2 viene eliminato. I frame 3, 4 e 5 vanno nel buffer e ricevono il loro ACK; scade solo il timer del 2, che riparte da solo. Quando arriva, il receiver consegna 2…5 insieme.',
  'ex.sr-confronto.title': 'Go-Back-N contro Selective Repeat, con perdite',
  'ex.sr-confronto.text':
    'Parte in Go-Back-N con il 20 % dei frame dati persi e si ferma da sola dopo un minuto: annota Ritrasmessi ed Efficienza utile. Poi scegli Selective Repeat nel menu del protocollo: la simulazione riparte con le stesse perdite (si perdono proprio gli stessi frame) e si ferma di nuovo dopo un minuto, così il confronto è equo.',
  'ex.sr-finestra-errata.title': 'Selective Repeat: finestra troppo grande',
  'ex.sr-finestra-errata.text':
    'k = 3 (seq 0…7) e Ws = 5, oltre il massimo sicuro 4. Il receiver accetta i frame 0…4 e sposta la finestra su 5 6 7 0 1, ma gli ACK vengono eliminati. Il sender ritrasmette il vecchio frame 0: per il receiver il seq 0 è dentro la finestra e lo tiene come se fosse il nuovo frame 8. Consegna errata.',
  'ex.sr-finestra-receiver.title': 'Selective Repeat: finestra del receiver Wr = 1 contro Wr = Ws',
  'ex.sr-finestra-receiver.text':
    'Lo stesso guasto di “Selective Repeat: un frame perso”, ma con la finestra del receiver Wr = 1: il receiver accetta solo il frame che aspetta. Il frame 2 viene eliminato; 3, 4 e 5 arrivano fuori finestra: il receiver li scarta e risponde ACK ≤1 (cumulativo), che il sender ignora perché ha già l’ACK 1. Scadono i timer di 2, 3, 4 e 5, uno dopo l’altro, e i quattro frame ripartono: annota Timeout e Ritrasmessi. Poi porta Wr a 4 (= Ws) nel pannello Parametri: stesso guasto, 3, 4 e 5 vanno nel buffer e riparte solo il 2. In cambio, con Wr = 1 la regola Ws + Wr ≤ 2^k permette Ws fino a 7.',
  'ex.saw-jitter.title': 'Stop-and-Wait: ritardo variabile (jitter)',
  'ex.saw-jitter.text':
    'Nessun frame va perso, ma ogni viaggio dura un po’ di più o di meno (jitter ± 50 %). Il timeout (3,5 s) è poco più del tempo medio di andata e ritorno (3 s): l’ACK del frame 0 arriva tardi, il timer scade e il sender ritrasmette un frame già arrivato. Il receiver scarta il duplicato e ripete l’ACK, che il sender ignora. Guarda “Ritrasmessi già arrivati” e “Arrivati più volte”. TCP evita questo spreco adattando il timeout ai tempi misurati (RTO).',
  'ex.adv-riordino.title': 'Go-Back-N contro Selective Repeat, con riordino',
  'ex.adv-riordino.text':
    'Nessuna perdita, ma il canale ritarda a caso il 30 % dei frame e degli ACK, che arrivano dopo frame partiti più tardi. Go-Back-N scarta i frame fuori ordine e al timeout ritrasmette tutta la finestra. Dopo un minuto annota Ritrasmessi e Consegnati, poi scegli Selective Repeat nel menu del protocollo: stessi ritardi sugli stessi frame, ma quelli fuori ordine vanno nel buffer. Con k = 4 la finestra Ws = 4 è sicura anche con il riordino.',
  'ex.adv-copie.title': 'Selective Repeat: frame e ACK duplicati',
  'ex.adv-copie.text':
    'Il canale a volte consegna anche una copia (bordo a puntini) di un frame o di un ACK. Il receiver riconosce la copia dal numero di sequenza: la scarta e ripete l’ACK. Il sender ignora l’ACK già ricevuto. Nessun dato viene consegnato due volte.',
  'ex.sr-giro.title': 'Selective Repeat: un frame vecchio scambiato per nuovo',
  'ex.sr-giro.text':
    'k = 3 e Ws = 4, il massimo sicuro, nessuna perdita, ma con il riordino. L’ACK 0 è in ritardo: il timer scade e il frame 0 ritrasmesso viene a sua volta ritardato. Intanto i numeri di sequenza fanno il giro: quando arriva, il receiver lo tiene come frame #8, che porta lo stesso numero 0. Consegna errata (casella rossa). Il limite Ws ≤ 2^(k−1) vale solo se il canale non cambia l’ordine; TCP aggiunge un tempo di vita massimo dei segmenti in rete (MSL).',
  'ph.fastRetx': 'fast retransmit',
  'ph.n.tcp.ok': '{seq} ✓ → ACK {ack}',
  'ph.n.tcp.buffer': '{seq} nel buffer → ACK {ack} dup {n}',
  'ph.n.tcp.deliver': '{seq} ✓ → ACK {ack}, consegna {from}…{to}',
  'ph.tcp.idea':
    'Selective Repeat ritrasmette solo ciò che serve, ma vuole un ACK per ogni frame: se un ACK si perde, il frame riparte anche se era arrivato. TCP numera i byte, non i segmenti: un segmento porta il numero del suo primo byte e l’ACK indica il prossimo byte atteso, quindi riscontra anche tutto ciò che precede (ACK cumulativo, come Go-Back-N). Il receiver conserva i segmenti fuori ordine (come Selective Repeat). C’è un solo timer, con un timeout (RTO) che si adatta ai tempi misurati, e una perdita si scopre presto dagli ACK duplicati.',
  'ph.tcp.figLabel':
    'Diagramma spazio-tempo di TCP con Ws = 4 e segmenti da 100 byte: l’ACK 100 si perde ed è coperto dall’ACK 200; il segmento 200 si perde e tre ACK 200 duplicati fanno scattare la fast retransmit',
  'ph.tcp.fig':
    'Ws = 4, segmenti da 100 byte. L’ACK 100 si perde, ma l’ACK 200 che lo segue riscontra sia lo 0 sia il 100: nessuna ritrasmissione. Poi si perde il segmento 200: 300, 400 e 500 vanno nel buffer e il receiver risponde ogni volta ACK 200 (dup). Al terzo duplicato il sender ritrasmette il 200 senza aspettare il timeout; quando arriva, un solo ACK 600 riscontra tutto. Qui a\u00A0=\u00A02.',
  'ph.tcp.s':
    'Sender: snd_una è il primo byte non riscontrato, snd_nxt il prossimo da inviare; in volo al massimo Ws segmenti. Un solo timer, sul segmento più vecchio: al timeout si ritrasmette solo quello e l’RTO raddoppia (backoff). Al terzo ACK duplicato si ritrasmette subito (fast retransmit).',
  'ph.tcp.r':
    'Receiver: rcv_nxt è il prossimo byte atteso. Tiene nel buffer i segmenti fuori ordine e consegna al livello superiore solo byte in ordine.',
  'ph.tcp.ack':
    'ACK cumulativo: ACK n significa “ho tutto fino al byte n − 1, aspetto il byte n”. Il receiver risponde subito a ogni segmento: se rcv_nxt non avanza, l’ACK è uguale al precedente (duplicato).',
  'ph.tcp.seq':
    'Numeri a 32 bit che contano i byte: fanno il giro solo dopo 4 GB, quindi il limite della finestra degli altri protocolli qui non conta. L’RTO si calcola dalle misure dell’RTT: SRTT (media), RTTVAR (variazione) e RTO = SRTT + 4·RTTVAR. Algoritmo di Karn: gli ACK dei segmenti ritrasmessi non danno misure.',
  'ph.tcp.mss':
    'Ogni segmento porta al più MSS byte di dati (qui 100). In Internet la MSS è di solito 1460: la MTU di Ethernet, 1500 byte, meno 40 di header IP e TCP. Così un segmento entra intero in un pacchetto IP e in un frame, e IP non deve frammentarlo: se si perdesse un solo frammento, TCP dovrebbe ritrasmettere l’intero segmento.',
  'ph.tcp.eff':
    'Senza perdite è come Go-Back-N e Selective Repeat: U = Ws / (1 + 2a), al massimo 100 %.',
  'ph.tcp.loss':
    'Una perdita in mezzo alla finestra costa una sola ritrasmissione e nessun timeout (fast retransmit). Se dopo il segmento perso ne partono meno di 3, si aspetta l’RTO.',
  'ph.tcp.pro':
    'Pro: ritrasmette solo ciò che serve, si accorge presto delle perdite e adatta il timeout alla rete.',
  'ph.tcp.con':
    'Contro: sender e receiver più complessi; un forte riordino può causare fast retransmit inutili.',
  'ph.tcp.try1':
    'Elimina un ACK: il successivo, cumulativo, lo copre e non riparte nulla. Con Selective Repeat lo stesso guasto costa un timeout.',
  'ph.tcp.try2':
    'Con Ws = 3 segmenti elimina un segmento: arrivano solo 2 ACK duplicati e si aspetta l’RTO.',
  'ph.tcp.try3':
    'Attiva il jitter nel Canale avanzato e guarda SRTT, RTTVAR e RTO cambiare accanto al sender.',
  'ph.sr.try4':
    'Con Wr = 1 un frame perso fa ripartire anche i successivi; portando Wr a Ws riparte solo quello perso.',
  'ph.tab.tcp': 'TCP affidabile',
  'ph.tab.tcpcc': 'TCP: flusso e congestione',
  'ph.tab.tcpconn': 'TCP: connessione',
  'ph.open.title': 'Apertura',
  'ph.close.title': 'Chiusura e TIME_WAIT',
  'ph.dack.title': 'ACK ritardato',
  'ph.tcpconn.idea':
    'Finora sender e receiver erano già pronti a parlarsi. In TCP invece il client (qui il sender) apre una connessione con il server prima di inviare i dati e la chiude alla fine: le due stazioni si accordano sui numeri di partenza e ciascuna sa quando l’altra ha finito. SYN e FIN sono segmenti di sola intestazione, ma consumano un numero di sequenza, come un byte: per questo vengono riscontrati e, se si perdono, ritrasmessi. Ogni stazione attraversa una serie di stati, scritti a lato.',
  'ph.tcpconn.figLabel':
    'Diagramma spazio-tempo della connessione TCP: apertura con SYN, SYN-ACK e ACK, un segmento di dati, chiusura con FIN e ACK in ciascuna direzione, TIME_WAIT del client; stati del client a sinistra e del server a destra',
  'ph.tcpconn.fig':
    'Apertura in tre segmenti, un segmento di dati (byte 1…100), chiusura in quattro. Il server chiude appena la sua applicazione ha letto tutto, quindi il suo FIN parte poco dopo l’ACK 102. Qui a\u00A0=\u00A02.',
  'ph.tcpconn.open':
    'Il client manda un SYN con il suo numero iniziale e passa in SYN_SENT. Il server, in ascolto (LISTEN), risponde con un SYN-ACK: il suo SYN più il riscontro di quello del client, e passa in SYN_RCVD. Il client riceve il SYN-ACK, risponde con un ACK ed è ESTABLISHED: i dati possono partire subito. Il server diventa ESTABLISHED quando arriva l’ACK, o il primo segmento di dati, che porta anch’esso il riscontro. Se il SYN si perde, se ne accorge solo il timer del client; se si perde il SYN-ACK, il timer del server lo ritrasmette.',
  'ph.tcpconn.seq':
    'Il numero iniziale (ISN) è scelto a caso, perché i segmenti di una vecchia connessione non si confondano con quelli nuovi. Il simulatore, come Wireshark, mostra numeri relativi: il SYN è 0, i dati partono da 1 e il FIN usa il numero dopo l’ultimo byte. L’ISN vero è nel registro e nel suggerimento di SENDER e RECEIVER.',
  'ph.tcpconn.close':
    'Finiti i dati, il client manda un FIN (FIN_WAIT_1). Il server lo riscontra (CLOSE_WAIT) e il client aspetta in FIN_WAIT_2: il server può ancora inviare. Quando la sua applicazione ha finito, il server manda il suo FIN (LAST_ACK) e chiude appena arriva l’ultimo ACK. Se un FIN si perde lo ritrasmette il timer di chi l’ha mandato. Se un segmento arriva a una stazione già chiusa, la risposta è un RST.',
  'ph.tcpconn.timeWait':
    'Dopo l’ultimo ACK il client resta in TIME_WAIT per 2·MSL (due volte la vita massima di un segmento in rete): se quell’ACK si perde, il FIN del server torna e il client può ripeterlo. Intanto i vecchi segmenti ancora in viaggio si esauriscono. Nei sistemi reali 2·MSL vale da 1 a 4 minuti; il simulatore usa quattro volte l’RTO iniziale.',
  'ph.tcpconn.dack':
    'Un receiver TCP di solito non riscontra ogni segmento: dopo un segmento in ordine aspetta il successivo e li riscontra insieme, ma al più per un tempo fissato (40–200 ms nei sistemi veri, al più 500 ms, RFC 1122; qui 2·L/R, perché il tempo è compresso). Gli ACK si dimezzano. Un segmento fuori ordine, quello che riempie un buco o un duplicato hanno invece l’ACK subito, così gli ACK duplicati e la fast retransmit non cambiano. Poiché cwnd cresce di 1 per ACK, con l’ACK ritardato cresce più lentamente: l’RFC 3465 propone di contare i byte riscontrati.',
  'ph.tcpconn.try1':
    'Apertura e chiusura senza perdite: stati, numeri relativi e TIME_WAIT nel diagramma.',
  'ph.tcpconn.try2':
    'Si perdono il SYN e l’ultimo ACK: il SYN riparte, il FIN del server torna e il TIME_WAIT riparte.',
  'ph.tcpconn.try3': 'Lo slow start di TCP 7 con l’ACK ritardato: metà degli ACK e cwnd più lenta.',
  'ph.tcp.ackCovers': 'ACK {ack} cumulativo',
  'ph.tcp.try4':
    'Elimina un segmento con Ws = 6: arrivano tre ACK duplicati e il segmento riparte prima del timeout.',
  'ph.tcp.try5': 'Con il riordino un segmento in ritardo fa scattare una fast retransmit inutile.',
  'ph.flow.title': 'Controllo di flusso',
  'ph.cwnd.title': 'Controllo di congestione',
  'ph.multi.title': 'Più perdite in una finestra',
  'ph.cwnd': 'cwnd {n}',
  'ph.cc.round': '{n} segm.',
  'ph.tcpcc.idea':
    'Finora il sender poteva tenere in volo Ws = Wr segmenti. Ma il receiver può essere più lento del sender, e la rete in mezzo più lenta di entrambi: nel primo caso si riempie il buffer del receiver, nel secondo le code dei router, e i segmenti in più vanno persi. Il sender non vede né l’uno né l’altro: lo deduce da ciò che torna indietro, la finestra annunciata negli ACK (controllo di flusso) e le perdite (controllo di congestione). Invia al più Ws = min(cwnd, rwnd) segmenti.',
  'ph.tcpcc.figLabel':
    'Diagramma spazio-tempo dello slow start: cwnd parte da 1 e cresce di 1 a ogni ACK, così nei primi tre RTT partono 1, 2 e 4 segmenti',
  'ph.tcpcc.fig':
    'Slow start, segmenti da 100 byte, nessuna perdita. cwnd parte da 1: a ogni ACK nuovo cresce di 1 e partono due segmenti, quello che prende il posto del riscontrato e uno in più. A ogni RTT i segmenti in volo raddoppiano: 1, 2, 4 (a sinistra), poi 8. Qui a\u00A0=\u00A02.',
  'ph.tcpcc.flow':
    'In ogni ACK il receiver annuncia quanto posto libero ha nel buffer (rwnd, la finestra di ricezione), così il sender non lo riempie più in fretta di quanto l’applicazione legga. Con rwnd = 0 il sender si ferma; il persist timer manda ogni tanto una sonda, perché l’ACK che riapre la finestra potrebbe perdersi.',
  'ph.tcpcc.cwnd':
    'Il sender tiene anche cwnd, una stima di quanto traffico la rete regge. Slow start: cwnd parte da 1 segmento e cresce di 1 per ogni ACK nuovo, cioè raddoppia a ogni RTT, fino a ssthresh. Congestion avoidance: oltre ssthresh cresce di circa 1 segmento per RTT. Una perdita è il segnale che la rete è congestionata.',
  'ph.tcpcc.tahoeReno':
    'A ogni perdita ssthresh = cwnd/2. Tahoe riparte sempre da cwnd = 1. Reno, con 3 ACK duplicati, ritrasmette e fa fast recovery (cwnd = ssthresh + 3), poi riprende da ssthresh: ne nasce il dente di sega. Al timeout anche Reno torna a 1.',
  'ph.tcpcc.multi':
    'Reno se la cava con una perdita per finestra. Se nella stessa finestra se ne perdono due, il primo ACK nuovo dopo la fast retransmit è “parziale”: riscontra il primo buco ma si ferma al secondo. Reno lo prende per la fine della fast recovery; per il secondo buco arrivano troppo pochi ACK duplicati, serve un timeout e cwnd torna a 1. NewReno capisce dall’ACK parziale dove sta il buco successivo: lo ritrasmette subito e resta in fast recovery finché non è riscontrato tutto ciò che era in volo alla perdita. Ogni buco costa un RTT invece di un timeout. Nel grafico di cwnd l’ACK parziale è il triangolo vuoto.',
  'ph.tcpcc.sack':
    'Con SACK (riscontri selettivi, RFC 2018) l’ACK elenca anche fino a 3 blocchi di byte già ricevuti oltre il buco, il più recente per primo. Il sender segna quei segmenti come riscontrati, come i frame riscontrati fuori ordine di Selective Repeat, e vede dove sono tutti i buchi: a ogni ACK duplicato dopo la fast retransmit ritrasmette il buco successivo non ancora ritrasmesso (RFC 6675, semplificato). Così più buchi ripartono nello stesso RTT. I blocchi non sono una garanzia, perché il receiver potrebbe scartare quei dati: al timeout il sender li dimentica.',
  'ph.tcpcc.eff':
    'La finestra Ws cambia nel tempo, quindi U = Ws / (1 + 2a) non vale più: il simulatore mostra la cwnd media (o la Finestra media, con l’applicazione lenta) e l’Utilizzo misurato. Reno, che dopo 3 ACK duplicati dimezza invece di tornare a 1, resta più vicino al massimo di Tahoe.',
  'ph.tcpcc.try1':
    'L’applicazione legge lentamente: la finestra va a zero e serve il persist timer.',
  'ph.tcpcc.try2':
    'Con Tahoe e un collo di bottiglia guarda cwnd crescere in slow start, poi in congestion avoidance.',
  'ph.tcpcc.try3': 'Con Reno la stessa situazione dura due minuti: il dente di sega.',
  'ph.tcpcc.try4':
    'Stessa perdita programmata con Reno e con Tahoe: confronta i segmenti consegnati.',
  'ph.tcpcc.try5':
    'Due perdite programmate con Reno e con NewReno: confronta timeout e segmenti consegnati.',
  'ph.tcpcc.try6':
    'Le stesse due perdite con NewReno e SACK: entrambi i buchi ripartono nello stesso RTT.',
  'ex.tcp-ack-cumulativo.title': 'TCP 1 · Da Selective Repeat a TCP: l’ACK cumulativo',
  'ex.tcp-ack-cumulativo.text':
    'Novità: si contano i byte, non i frame; l’ACK indica il prossimo byte atteso e riscontra tutto ciò che lo precede.\nGià visto: Selective Repeat (receiver con buffer, finestra del sender Ws).\nSegmenti da 100 byte: il segmento 100 porta i byte 100…199 e la risposta è ACK 200, “aspetto il byte 200”. L’ACK 200 viene eliminato, ma il sender non ne soffre: l’ACK 300, che arriva subito dopo, riscontra anche il segmento 100. Nessun timeout, nessuna ritrasmissione. Poi scegli Selective Repeat nel menu del protocollo: stesso guasto, ma ogni ACK vale per un solo frame, il timer del frame 1 scade e il frame riparte. Timer e ACK duplicati di TCP arrivano nelle tappe 2–4.',
  'ex.tcp-fast-retransmit.title': 'TCP 4 · Tre ACK duplicati: fast retransmit',
  'ex.tcp-fast-retransmit.text':
    'Novità: al terzo ACK duplicato il sender ritrasmette subito, senza aspettare l’RTO.\nGià visto: TCP 2 (ACK duplicati e attesa dell’RTO).\nWs = Wr = 6 segmenti: il 200 viene eliminato. I segmenti 300, 400 e 500 arrivano e vanno nel buffer: a ognuno il receiver risponde ACK 200 (dup 1, 2, 3). Al terzo duplicato il sender ritrasmette il 200 senza aspettare il timeout. Quando arriva, il buco è colmato e un solo ACK 800 riscontra tutto. In TCP 2, con Ws = 3 segmenti, i duplicati erano solo 2 e si doveva aspettare l’RTO; succede lo stesso quando si perde l’ultimo segmento di un trasferimento.',
  'ex.tcp-rto.title': 'TCP 2 · Un segmento perso: si aspetta l’RTO',
  'ex.tcp-rto.text':
    'Novità: un solo timer, sul segmento più vecchio non riscontrato; al timeout si ritrasmette solo quello e l’RTO raddoppia (backoff).\nGià visto: TCP 1 (ACK cumulativo).\nWs = Wr = 3 segmenti: il 200 viene eliminato, il 300 e il 400 arrivano e vanno nel buffer. A ognuno il receiver risponde ACK 200, il byte che ancora aspetta: un ACK uguale al precedente si dice duplicato (dup 1, 2). Il sender aspetta che il timer scada e ritrasmette solo il 200; quando arriva, un solo ACK 500 riscontra tutto. Con 3 duplicati il sender non aspetterebbe il timeout (TCP 4); come si calcola l’RTO lo mostra TCP 3.',
  'ex.tcp-jitter.title': 'TCP 3 · L’RTO si adatta al ritardo variabile',
  'ex.tcp-jitter.text':
    'Novità: l’RTO si calcola dalle misure dell’RTT.\nParametro nuovo: Jitter (Canale avanzato), qui ± 50 %.\nGià visto: TCP 2 (timer e backoff).\nNessuna perdita, ma ogni viaggio dura un po’ di più o di meno. All’inizio vale l’RTO iniziale di 4 s, troppo breve: il timer scade e il sender ritrasmette un segmento già arrivato. Poi ogni ACK porta una misura dell’RTT: accanto al sender SRTT (la media), RTTVAR (quanto varia) e RTO = SRTT + 4·RTTVAR, che resta sopra i tempi misurati. L’ACK di un segmento ritrasmesso non dà misure, perché non si sa a quale invio risponda (algoritmo di Karn). Per il resto del minuto non scade più nessun timer: confronta con l’esempio Stop-and-Wait con jitter, che ha un timeout fisso.',
  'ex.tcp-riordino.title': 'TCP 5 · Il riordino inganna il fast retransmit',
  'ex.tcp-riordino.text':
    'Novità: un ACK duplicato non vuol dire per forza che un segmento è perso.\nParametro nuovo: Riordino (Canale avanzato), qui il 30 % dei segmenti e degli ACK.\nGià visto: TCP 4 (fast retransmit).\nNessuna perdita, ma il segmento 300 è in ritardo: arrivano prima 400, 500 e 600, e i loro 3 ACK 300 duplicati fanno scattare la fast retransmit. Il 300 originale arriva comunque, quindi la ritrasmissione è inutile: il receiver la scarta. Per questo TCP aspetta 3 duplicati e non 1: un piccolo riordino non deve bastare.',
  'dg.header.tcp':
    '{protocol} · MSS = {mss} byte · Wr = {n} · a = {a} · RTO iniziale {to} s · perdita dati {ld} · perdita ACK {la}',
  'view.cwnd': 'Finestra di congestione',
  'view.cwnd.tip':
    'Grafico di cwnd, la finestra di congestione: quanti segmenti il sender si concede in volo secondo la sua stima della rete. Cresce finché va tutto bene, cala a ogni perdita; Ws = min(cwnd, rwnd).',
  'params.cc': 'Controllo di congestione',
  'params.cc.none': 'Nessuno (finestra fissa)',
  'params.cc.tahoe': 'Tahoe',
  'params.cc.reno': 'Reno',
  'params.cc.newreno': 'NewReno',
  'params.cc.withDack': '{cc} + ACK ritardato',
  'params.cc.withSack': '{cc} + SACK',
  'params.cc.help':
    'Nessuno: niente cwnd, Ws = rwnd. Tahoe: a ogni perdita torna a 1. Reno: con 3 ACK duplicati si dimezza. NewReno: Reno con più perdite in una finestra.\ncwnd parte da 1 (oggi da 10, RFC 6928).',
  'params.sack': 'SACK (riscontri selettivi)',
  'params.conn': 'Connessione (apertura e chiusura)',
  'params.conn.help':
    'Il client apre la connessione (SYN, SYN-ACK, ACK) e, inviati i segmenti, la chiude: FIN e ACK in ciascuna direzione, poi TIME_WAIT. Numeri relativi come in Wireshark: SYN = 0, dati da 1.',
  'params.segments': 'Segmenti da inviare',
  'params.segments.tip':
    'Quanti segmenti di dati invia il client prima di chiudere la connessione.',
  'params.dack': 'ACK ritardato',
  'params.dack.help':
    'Il receiver riscontra un segmento in ordine ogni due: il primo aspetta il secondo, al più 2·L/R, poi parte l’ACK da solo. Fuori ordine, buchi riempiti e duplicati hanno l’ACK subito. Nei sistemi veri l’attesa è di 40–200 ms (al più 500 ms, RFC 1122), molte volte L/R. cwnd cresce di 1 per ACK: con metà degli ACK lo slow start è più lento.',
  'params.sack.help':
    'Con SACK ogni ACK elenca anche i blocchi di byte già ricevuti oltre il buco (fino a 3, RFC 2018): il sender ritrasmette un buco per ogni ACK duplicato, invece di uno per RTT.',
  'params.read': 'Lettura dell’applicazione',
  'params.read.now': 'subito',
  'params.read.perSec': '{r} segm./s',
  'params.read.every': '1 ogni {s} s',
  'params.read.help.now': 'Ogni segmento è letto appena arriva: rwnd resta il buffer intero.',
  'params.read.help':
    'rwnd = buffer − segmenti non letti. A rwnd 0 il sender si ferma e parte il persist timer.',
  'params.bottleneck': 'Buffer del router',
  'params.bottleneck.none': 'illimitato',
  'params.bottleneck.help.none': 'Coda illimitata: le perdite sono solo quelle casuali.',
  'params.bottleneck.help': 'Al più {k} segmenti in coda; più buffer vuol dire RTT più lunghi.',
  'phase.slowStart': 'slow start',
  'phase.congestionAvoidance': 'congestion avoidance',
  'phase.fastRecovery': 'fast recovery',
  'stage.window.cc': 'Ws (segmenti) = min(cwnd {cwnd}, rwnd {rwnd}) = {w}',
  'stage.window.rwnd': 'Ws (segmenti) = rwnd = {w} · Wr = {n}',
  'stage.senderInfo.cc': 'cwnd {cwnd}\nssthresh {ssthresh}\nfase {phase}',
  'stage.persist': 'persist timer',
  'stage.receiverInfo.rwnd': 'rcv_nxt {nxt}\nrwnd {rwnd} segm.',
  'stage.overflow': 'coda piena: scartato',
  'frame.rwnd': ', finestra {w} byte',
  'frame.sack': ', SACK {blocks}',
  'frame.probe': ', sonda del persist timer',
  'stats.cwndAvg': 'cwnd media',
  'stats.cwndAvg.unit': 'segmenti',
  'stats.cwndAvg.tip':
    'Media nel tempo della finestra di congestione: con una finestra che cambia Ws / (1 + 2a) non vale più.',
  'stats.overflow': 'Scartati dal router',
  'stats.overflow.tip':
    'Segmenti scartati dalla coda piena del collo di bottiglia (non compresi nei persi).',
  'stats.fastRetx': 'Fast retransmit',
  'stats.fastRetx.tip': 'Ritrasmissioni fatte al terzo ACK duplicato, senza aspettare il timeout.',
  'legend.r.unread': 'Ricevuto in ordine, non ancora letto dall’applicazione',
  'legend.f.overflow': 'Scartato dalla coda piena del collo di bottiglia',
  'legend.f.probe': 'Sonda del persist timer (finestra a zero)',
  'legend.s.synFin':
    'SYN e FIN: caselle prima e dopo i dati, perché consumano un numero di sequenza come un byte',
  'legend.f.ctlClient': 'SYN, FIN e RST del client: solo intestazione, il suo numero',
  'legend.f.ctlServer': 'SYN-ACK e FIN del server: il suo numero e il riscontro (ACK)',
  'legend.t.server':
    'Timer del server: ritrasmette SYN-ACK e FIN; sta sopra le caselle del receiver',
  'legend.t.timeWait': 'TIME_WAIT del client: 2·MSL, traccia a puntini (non è un timeout)',
  'legend.t.dack': 'Attesa dell’ACK ritardato (2·L/R): timer piccolo sopra le caselle del receiver',
  'legend.t.persist': 'Persist timer: con rwnd 0, quando scade parte una sonda',
  'dg.timeWait': 'TIME_WAIT',
  'dg.timeWaitRestarted': 'TIME_WAIT ↻',
  'dg.tip.timeWaitRestarted':
    'TIME_WAIT riavviato: il FIN del server è tornato, il client ripete l’ACK e conta di nuovo 2·MSL',
  'dg.tip.timeWait': 'TIME_WAIT finito: dopo 2·MSL il client chiude la connessione',
  'dg.tip.timerSyn': 'Timer del SYN',
  'dg.tip.timerFin': 'Timer del FIN',
  'dg.tip.serverTimer': 'Timer del server: scaduto, ritrasmette il SYN-ACK o il FIN',
  'dg.explain.serverState': 'Stato della connessione raggiunto dal server in quell’istante.',
  'dg.explain.state': 'Stato della connessione raggiunto dal client in quell’istante.',
  'dg.persist': 'persist',
  'dg.tip.persist': 'Persist timer scaduto: parte una sonda',
  'cw.label': 'Grafico di cwnd, ssthresh e rwnd nel tempo',
  'cw.axisTime': 't (s)',
  'cw.axisSegments': 'segmenti',
  'cw.timeout': 'timeout',
  'cw.fastRetransmit': 'fast retransmit',
  'cw.partialAck': 'ACK parziale',
  'cw.header':
    'TCP {cc} · Wr = {n} segmenti · a = {a} · collo di bottiglia {q} · lettura {read} · cwnd media {avg}',
  'stats.windowAvg': 'Finestra media',
  'stats.windowAvg.tip':
    'Media nel tempo della finestra del sender Ws = rwnd: con l’applicazione lenta Ws / (1 + 2a) non vale più.',
  'ex.tcp-slow-start.title': 'TCP 7 · Congestione: slow start e congestion avoidance',
  'ex.tcp-slow-start.text':
    'Novità: la finestra di congestione cwnd e la soglia ssthresh; la variante Tahoe.\nParametri nuovi: Controllo di congestione (qui Tahoe) e Buffer del router (qui 3 segmenti).\nGià visto: TCP 4 (3 ACK duplicati), TCP 6 (finestra del receiver).\nGuarda la vista Finestra di congestione. All’inizio cwnd = 1 e cresce di 1 a ogni ACK nuovo, quindi raddoppia a ogni RTT: è lo slow start. La prima volta si ferma a Wr (10 segmenti, il valore iniziale di ssthresh). Quando nella coda del collo di bottiglia arrivano troppi segmenti, uno viene scartato (Scartati dal router) e tornano 3 ACK duplicati. Tahoe pone ssthresh = cwnd/2 e riparte da cwnd = 1: slow start fino a ssthresh, poi la crescita diventa lineare, circa 1 segmento per RTT (congestion avoidance), fino alla perdita successiva.',
  'ex.tcp-dente-di-sega.title': 'TCP 8 · Reno e il dente di sega',
  'ex.tcp-dente-di-sega.text':
    'Novità: la fast recovery; dopo 3 ACK duplicati cwnd si dimezza invece di tornare a 1.\nParametro nuovo: Reno nel menu Controllo di congestione; collo di bottiglia di 4 segmenti.\nGià visto: TCP 7 (slow start, congestion avoidance, Tahoe).\nDue minuti con Reno. Ogni volta che la coda si riempie un segmento viene scartato e arrivano 3 ACK duplicati: Reno pone ssthresh = cwnd/2, ritrasmette (fast retransmit) e passa in fast recovery con cwnd = ssthresh + 3; al primo ACK nuovo cwnd scende a ssthresh, senza tornare a 1. Poi cresce di nuovo lineare fino a riempire la coda: è il dente di sega (incremento additivo, decremento moltiplicativo). Nessun timeout. Prova Tahoe nel menu Controllo di congestione e confronta cwnd media e Utilizzo misurato.',
  'ex.tcp-newreno.title': 'TCP 10 · Due perdite nella stessa finestra: Reno contro NewReno',
  'ex.tcp-newreno.text':
    'Novità: NewReno, la fast recovery che ripara più buchi nella stessa finestra.\nParametro nuovo: NewReno nel menu Controllo di congestione.\nGià visto: TCP 8 (Reno), TCP 9 (stessi parametri, una sola perdita).\nSi perdono i segmenti 1300 e 1600, eliminati di proposito. Con Reno: 3 ACK duplicati, fast retransmit di 1300 e fast recovery. L’ACK 1600 che risponde alla ritrasmissione è nuovo, quindi Reno esce dalla fast recovery; ma manca anche 1600 e i duplicati che seguono sono meno di 3: serve un timeout, e cwnd torna a 1. Annota Consegnati alla pausa, poi scegli NewReno nel menu Controllo di congestione. Per NewReno l’ACK 1600 è parziale, perché non copre tutto ciò che era in volo alla perdita: ritrasmette subito 1600 e resta in fast recovery (cwnd scende di quanto riscontrato e sale di 1). Nessun timeout, e alla pausa i segmenti consegnati sono molti di più.',
  'ex.tcp-sack.title': 'TCP 11 · Due perdite con SACK',
  'ex.tcp-sack.text':
    'Novità: SACK, i riscontri selettivi (RFC 2018).\nParametro nuovo: la casella SACK sotto il controllo di congestione.\nGià visto: TCP 10 (stesso guasto, NewReno senza SACK), Selective Repeat (riscontri dei singoli frame).\nSi perdono di nuovo i segmenti 1300 e 1600. Ogni ACK duplicato porta ora anche i blocchi già ricevuti oltre il buco: nella pastiglia «S1700–2200 +1» è il primo blocco (byte da 1700 a 2199) e +1 dice che ce n’è un altro; tutti i blocchi sono nel registro e nel suggerimento del diagramma. Nella finestra del sender i segmenti riscontrati con SACK diventano verdi, come in Selective Repeat, ma restano nella finestra finché l’ACK cumulativo non li copre. Al terzo duplicato parte la fast retransmit del 1300; al quarto il sender vede che manca anche il 1600 e lo ritrasmette subito, senza aspettare l’ACK parziale: la fast recovery finisce un RTT prima che in TCP 10. Annota Consegnati alla pausa, poi togli la spunta da SACK: la simulazione riparte come TCP 10 con NewReno.',
  'ex.tcp-connessione.title': 'TCP 12 · Apertura e chiusura della connessione',
  'ex.tcp-connessione.text':
    'Novità: la connessione. Prima dei dati il client la apre (SYN, SYN-ACK, ACK) e alla fine la chiude in quattro segmenti (FIN e ACK in ciascuna direzione).\nParametro nuovo: la casella Connessione (apertura e chiusura), con i Segmenti da inviare.\nGià visto: TCP 1 (numeri in byte, ACK cumulativo).\nI numeri sono relativi, come in Wireshark: il SYN consuma il numero 0, i dati partono da 1 (1, 101, 201…) e il FIN usa il numero dopo l’ultimo byte (401). Il numero iniziale vero, casuale, è nel registro e nel suggerimento di SENDER e RECEIVER. Il SYN-ACK del server si legge «SYN 0 ACK 1»: il suo numero (0) e il riscontro del SYN del client (1). Con l’ACK 1 partono subito i dati. Finiti i segmenti il client manda il FIN; il server lo riscontra e, quando la sua applicazione ha letto tutto, manda il suo FIN («FIN 1 ACK 402»). Il client risponde con l’ACK 2 e resta in TIME_WAIT per 2·MSL: qui 16 s, nei sistemi reali da 1 a 4 minuti. Nel diagramma gli stati del client sono a sinistra, quelli del server a destra; nella vista Finestre sono nei riquadri delle variabili.',
  'ex.tcp-time-wait.title': 'TCP 13 · SYN perso e ultimo ACK perso: il TIME_WAIT al lavoro',
  'ex.tcp-time-wait.text':
    'Novità: le perdite nell’apertura e nella chiusura, e a che cosa serve il TIME_WAIT.\nGià visto: TCP 12 (apertura e chiusura), TCP 2 (timeout e backoff).\nIl primo SYN viene eliminato: se ne accorge solo il timer del client, che allo scadere dell’RTO iniziale ritrasmette il SYN e raddoppia l’RTO. Per l’algoritmo di Karn la prima misura dell’RTT non viene dall’apertura (il SYN è stato ritrasmesso) ma dal primo segmento di dati. Alla chiusura si elimina l’ultimo ACK del client (ACK 2): il server, in LAST_ACK, non sa se il suo FIN è arrivato e allo scadere del suo timer lo ritrasmette. Il client è ancora in TIME_WAIT proprio per questo: risponde di nuovo con l’ACK 2 e fa ripartire i 2·MSL. Se fosse già chiuso, risponderebbe con un RST.',
  'ex.tcp-ack-ritardato.title': 'TCP 14 · ACK ritardato: metà degli ACK, cwnd più lenta',
  'ex.tcp-ack-ritardato.text':
    'Novità: l’ACK ritardato (RFC 1122 e 5681): il receiver riscontra un segmento in ordine ogni due.\nParametro nuovo: la casella ACK ritardato.\nGià visto: TCP 7 (stessi parametri, un ACK per segmento), TCP 4 (ACK duplicati).\nIl primo segmento arriva da solo (cwnd = 1): il receiver aspetta un secondo segmento, al più 2·L/R (nella vista Finestre è il piccolo timer sopra le sue caselle), poi manda l’ACK. Dopo, con più segmenti in volo, un ACK copre due segmenti. Fuori ordine, invece, l’ACK parte subito: gli ACK duplicati e la fast retransmit restano come in TCP 7. Come nel libro di testo, il sender fa crescere cwnd di 1 per ogni ACK nuovo, non per ogni segmento riscontrato: con metà degli ACK lo slow start e la congestion avoidance sono più lenti. Guarda la vista Finestra di congestione e confronta con TCP 7: alla pausa ACK è circa la metà e la prima perdita arriva molto più tardi. Nei sistemi veri l’attesa è di 40–200 ms, molte volte L/R; qui è 2·L/R perché il tempo è compresso.',
  'q.tcp-ack-ritardato.1':
    'Il primo segmento (seq 0) è arrivato al receiver, che non ha ancora risposto. Che cosa succederà?',
  'q.tcp-ack-ritardato.1.a1':
    'Il receiver aspetta un secondo segmento finché arriva: il sender andrà in timeout.',
  'q.tcp-ack-ritardato.1.a2':
    'Il secondo segmento non arriva (cwnd = 1): dopo 2·L/R il receiver manda l’ACK 100 da solo.',
  'q.tcp-ack-ritardato.1.a3':
    'Il sender, non vedendo l’ACK, manda il secondo segmento per sbloccare il receiver.',
  'q.tcp-ack-ritardato.1.why':
    'L’ACK ritardato aspetta al più un tempo fissato (qui 2·L/R, nei sistemi veri 40–200 ms), poi parte comunque. Il sender non può mandare altro: con cwnd = 1 la finestra è piena finché non arriva l’ACK.',
  'q.tcp-ack-ritardato.2':
    'cwnd = 6 e il sender è in congestion avoidance: cwnd cresce di 1/cwnd a ogni ACK nuovo. In TCP 7 per passare da 6 a 7 servivano circa 5,4 s. E qui?',
  'q.tcp-ack-ritardato.2.a1':
    'Circa lo stesso tempo: in congestion avoidance l’ACK ritardato non conta.',
  'q.tcp-ack-ritardato.2.a2':
    'Circa il doppio: arriva un ACK ogni due segmenti e cwnd cresce per ACK, non per segmento.',
  'q.tcp-ack-ritardato.2.a3': 'Metà del tempo: ogni ACK riscontra due segmenti.',
  'q.tcp-ack-ritardato.2.why':
    'cwnd cresce di 1/cwnd per ogni ACK nuovo, quanti che siano i segmenti che riscontra: con metà degli ACK servono circa due RTT invece di uno. Per questo l’RFC 3465 propone di contare i byte riscontrati invece degli ACK.',
  'q.tcp-connessione.1':
    'Il server ha ricevuto il SYN e ha risposto con il SYN-ACK («SYN 0 ACK 1»). Quando partirà il primo segmento di dati?',
  'q.tcp-connessione.1.a1': 'Subito: il client non aspetta il SYN-ACK.',
  'q.tcp-connessione.1.a2': 'Quando il SYN-ACK arriva al client, insieme all’ACK 1.',
  'q.tcp-connessione.1.a3': 'Solo quando il server avrà ricevuto l’ACK 1.',
  'q.tcp-connessione.1.why':
    'Il SYN-ACK dice al client che il server è pronto: il client passa in ESTABLISHED, manda l’ACK 1 e nello stesso istante i dati della finestra. Il server passa in ESTABLISHED quando arriva l’ACK 1 (o, se l’ACK si perde, il primo segmento di dati, che porta anch’esso ACK 1).',
  'q.tcp-connessione.2':
    'Il client ha risposto al FIN del server con l’ACK 2 ed è in TIME_WAIT. Quando passerà in CLOSED?',
  'q.tcp-connessione.2.a1': 'Appena l’ACK 2 arriva al server.',
  'q.tcp-connessione.2.a2': 'Quando il server gli conferma di aver ricevuto l’ACK 2.',
  'q.tcp-connessione.2.a3': 'Dopo 2·MSL, qui 16 s, anche se non arriva più niente.',
  'q.tcp-connessione.2.why':
    'Nessuno riscontra l’ultimo ACK: il client non può sapere se è arrivato. Resta quindi in TIME_WAIT per 2·MSL, pronto a ripeterlo se il FIN del server tornasse; intanto i vecchi segmenti ancora in rete si esauriscono. Il server invece chiude appena riceve l’ACK 2.',
  'q.tcp-time-wait.1': 'Il SYN è stato eliminato. Che cosa succederà?',
  'q.tcp-time-wait.1.a1': 'Il server se ne accorge e chiede al client di ripeterlo.',
  'q.tcp-time-wait.1.a2':
    'Allo scadere dell’RTO iniziale il client ritrasmette il SYN, e l’RTO raddoppia.',
  'q.tcp-time-wait.1.a3': 'Il client invia comunque i dati: il SYN-ACK arriverà più tardi.',
  'q.tcp-time-wait.1.why':
    'Il server non sa nulla di una connessione che non gli è mai arrivata: solo il timer del client può accorgersi della perdita. Come per i dati, alla scadenza l’RTO raddoppia (backoff). I dati non possono partire prima che la connessione sia aperta.',
  'q.tcp-time-wait.2':
    'L’ultimo ACK del client (ACK 2) è stato eliminato; il client è in TIME_WAIT, il server in LAST_ACK. Che cosa succederà?',
  'q.tcp-time-wait.2.a1': 'Il server resta in LAST_ACK per sempre.',
  'q.tcp-time-wait.2.a2':
    'Il server ritrasmette il FIN; il client, ancora in TIME_WAIT, ripete l’ACK 2 e riavvia il TIME_WAIT.',
  'q.tcp-time-wait.2.a3': 'Allo scadere del TIME_WAIT il client ritrasmette l’ACK 2.',
  'q.tcp-time-wait.2.why':
    'Il FIN del server non è riscontrato, quindi il suo timer scade e il FIN riparte. Il client è ancora lì grazie al TIME_WAIT: risponde con l’ACK 2 e conta di nuovo 2·MSL. Il client non ritrasmette mai da solo l’ultimo ACK: un ACK non ha timer.',
  'q.saw-distanza.1':
    'Il frame 0 sta uscendo dal sender. Con a = 1 il viaggio dura quanto la trasmissione di un frame. Quando partirà il frame 1?',
  'q.saw-distanza.1.a1': 'Appena il frame 0 è uscito tutto, dopo 1 tempo di frame.',
  'q.saw-distanza.1.a2': 'Quando il frame 0 arriva al receiver, dopo 2 tempi di frame.',
  'q.saw-distanza.1.a3': 'Quando arriva l’ACK 0, dopo 3 tempi di frame (1 + 2a).',
  'q.saw-distanza.1.why':
    'Stop-and-Wait aspetta l’ACK prima di inviare il frame successivo: la trasmissione (1) più l’andata e ritorno (2a). Per questo U = 1/(1 + 2a) = 1/3.',
  'q.saw-ack-perso.1':
    'Il frame 1 è arrivato ed è stato consegnato, ma il suo ACK è stato eliminato. Che cosa fa il sender?',
  'q.saw-ack-perso.1.a1': 'Invia il frame 2: il receiver ha già il frame 1.',
  'q.saw-ack-perso.1.a2': 'Aspetta che il receiver ripeta l’ACK di sua iniziativa.',
  'q.saw-ack-perso.1.a3': 'Quando scade il timer, ritrasmette il frame 1.',
  'q.saw-ack-perso.1.why':
    'Il sender non sa che il frame 1 è arrivato: vede solo che l’ACK non torna. Allo scadere del timer lo ritrasmette, come se si fosse perso il frame.',
  'q.saw-ack-perso.2':
    'Il frame 1 ritrasmesso sta per arrivare. Il receiver lo aveva già consegnato. Che cosa fa?',
  'q.saw-ack-perso.2.a1': 'Lo scarta come duplicato e ripete l’ACK 1.',
  'q.saw-ack-perso.2.a2': 'Lo consegna di nuovo al livello superiore.',
  'q.saw-ack-perso.2.a3': 'Lo scarta senza rispondere: l’ACK l’aveva già mandato.',
  'q.saw-ack-perso.2.why':
    'Il receiver riconosce il duplicato dal numero di sequenza (ora aspetta il seq 0) e non lo consegna. Ripete però l’ACK 1, perché il primo si è perso: altrimenti il sender continuerebbe a ritrasmettere.',
  'q.gbn-finestra.1':
    'Ws = 1: il frame 0 è partito e il suo ACK tornerà dopo più di 3 s. Che cosa fa il sender nel frattempo?',
  'q.gbn-finestra.1.a1': 'Invia subito i frame 1, 2, 3…: Go-Back-N non aspetta gli ACK.',
  'q.gbn-finestra.1.a2': 'Ritrasmette il frame 0 finché non arriva l’ACK.',
  'q.gbn-finestra.1.a3':
    'Niente: con Ws = 1 può avere un solo frame non riscontrato, quindi aspetta l’ACK 0.',
  'q.gbn-finestra.1.why':
    'La finestra del sender dice quanti frame possono essere in viaggio senza ACK. Con Ws = 1 Go-Back-N si comporta come Stop-and-Wait e il canale resta quasi sempre vuoto.',
  'q.gbn-finestra-errata.1':
    'k = 2: i numeri sono 0…3. Il receiver ha accettato i frame 0…3 e ora aspetta il seq 0 del frame #4. Al sender non è arrivato nessun ACK e ha ritrasmesso i vecchi 0…3. Che cosa fa il receiver con il vecchio frame 0?',
  'q.gbn-finestra-errata.1.a1': 'Lo accetta come frame #4 e lo consegna: consegna errata.',
  'q.gbn-finestra-errata.1.a2': 'Lo riconosce come duplicato, lo scarta e ripete l’ACK 3.',
  'q.gbn-finestra-errata.1.a3': 'Lo tiene da parte finché non arriva il frame #4.',
  'q.gbn-finestra-errata.1.why':
    'Il receiver vede solo il numero di sequenza: il vecchio frame 0 ha lo stesso numero del frame #4 che aspetta e non c’è modo di distinguerli. Con Go-Back-N deve valere Ws ≤ 2^k − 1 = 3.',
  'q.sr-confronto.1':
    'Go-Back-N: il frame 0 si è perso; 1, 2 e 3 sono in viaggio e arriveranno. Quali frame ripartiranno allo scadere del timer del frame 0?',
  'q.sr-confronto.1.a1': 'Solo il frame 0.',
  'q.sr-confronto.1.a2': 'I frame 0, 1, 2 e 3.',
  'q.sr-confronto.1.a3': 'Nessuno: il receiver chiederà il frame 0.',
  'q.sr-confronto.1.why':
    'Il receiver Go-Back-N scarta 1, 2 e 3 perché fuori ordine, quindi il sender li rimanda tutti insieme al frame 0. Con il 20 % di perdite questo spreco si ripete spesso: lo vedi in Ritrasmessi.',
  'q.sr-confronto.2':
    'Selective Repeat, con le stesse perdite: il frame 0 si è perso; 1, 2 e 3 sono in viaggio e arriveranno. Quali frame ripartiranno allo scadere del timer del frame 0?',
  'q.sr-confronto.2.a1': 'Solo il frame 0.',
  'q.sr-confronto.2.a2': 'I frame 0, 1, 2 e 3.',
  'q.sr-confronto.2.a3': 'Nessuno: il receiver chiederà il frame 0.',
  'q.sr-confronto.2.why':
    'Il receiver Selective Repeat tiene 1, 2 e 3 nel buffer e li riscontra uno per uno: riparte solo il frame 0. Alla fine confronta Ritrasmessi ed Efficienza utile con quelli di Go-Back-N.',
  'q.sr-finestra-errata.1':
    'k = 3: i numeri sono 0…7. Il receiver ha accettato i frame 0…4 e la sua finestra ora è 5 6 7 0 1. Gli ACK sono stati eliminati e il vecchio frame 0 ritrasmesso sta per arrivare. Che cosa fa il receiver?',
  'q.sr-finestra-errata.1.a1': 'Lo scarta come duplicato e ripete l’ACK 0.',
  'q.sr-finestra-errata.1.a2': 'Lo scarta perché è fuori finestra.',
  'q.sr-finestra-errata.1.a3': 'Lo mette nel buffer come se fosse il nuovo frame #8.',
  'q.sr-finestra-errata.1.why':
    'Il seq 0 è dentro la finestra 5 6 7 0 1, al posto del frame #8: il receiver non può sapere che è vecchio. Le due finestre si sovrappongono perché Ws + Wr = 10 supera 2^k = 8.',
  'q.sr-finestra-receiver.1':
    'Con Wr = 1 il receiver accetta solo il frame che aspetta. Il frame 2 è stato eliminato e sta per arrivare il 3. Che cosa fa il receiver con il 3?',
  'q.sr-finestra-receiver.1.a1': 'Lo mette nel buffer e manda l’ACK 3.',
  'q.sr-finestra-receiver.1.a2': 'Lo scarta e risponde ACK ≤1: fino all’1 è arrivato tutto.',
  'q.sr-finestra-receiver.1.a3': 'Lo scarta senza rispondere.',
  'q.sr-finestra-receiver.1.why':
    'Il 3 è fuori dalla finestra del receiver, che contiene solo il 2, quindi non va nel buffer. L’ACK ≤1 non dice niente di nuovo al sender, che ha già l’ACK 1 e lo ignora.',
  'q.sr-finestra-receiver.2':
    'Il sender ha ricevuto solo gli ACK 0 e 1. Sta per scadere il timer del frame 2. Che cosa succede?',
  'q.sr-finestra-receiver.2.a1':
    'Al timeout del 2 ripartono insieme 2, 3, 4 e 5, come in Go-Back-N.',
  'q.sr-finestra-receiver.2.a2': 'Riparte solo il 2: 3, 4 e 5 sono nel buffer del receiver.',
  'q.sr-finestra-receiver.2.a3':
    'I timer di 2, 3, 4 e 5 scadono uno dopo l’altro e ogni frame riparte da solo.',
  'q.sr-finestra-receiver.2.why':
    'In Selective Repeat ogni frame ha il suo timer. Il receiver ha scartato 3, 4 e 5 senza riscontrarli, quindi scadono tutti: quattro timeout e quattro ritrasmissioni. Con Wr = 4 li avrebbe tenuti nel buffer.',
  'q.saw-jitter.1':
    'Il frame 0 è arrivato e il suo ACK è in viaggio, rallentato dal jitter. Il timer del sender (3,5 s) sta per scadere. Che cosa succede?',
  'q.saw-jitter.1.a1':
    'Il timer scade e il sender ritrasmette il frame 0, anche se era già arrivato.',
  'q.saw-jitter.1.a2': 'Il sender si accorge che l’ACK è in viaggio e aspetta.',
  'q.saw-jitter.1.a3': 'Il receiver consegna il frame 0 una seconda volta.',
  'q.saw-jitter.1.why':
    'Il sender non vede che cosa c’è sul canale: sa solo che l’ACK non è ancora arrivato. Un timeout troppo vicino al tempo di andata e ritorno causa ritrasmissioni inutili.',
  'q.saw-jitter.2':
    'Il receiver ha scartato la copia del frame 0 e ha ripetuto l’ACK 0. Il sender ha già avuto l’ACK 0 e ora aspetta l’ACK 1. Che cosa farà quando arriva l’ACK 0 ripetuto?',
  'q.saw-jitter.2.a1': 'Ritrasmette il frame 1.',
  'q.saw-jitter.2.a2': 'Lo ignora: il frame 0 è già riscontrato.',
  'q.saw-jitter.2.a3': 'Ritrasmette ancora il frame 0.',
  'q.saw-jitter.2.why':
    'Un ACK di un frame già riscontrato non porta informazioni nuove e il sender lo ignora. Il danno del timeout prematuro resta: un frame e un ACK in più sul canale.',
  'q.adv-riordino.1':
    'Go-Back-N: il frame 4 è stato ritardato dal canale e il 5 arriverà prima di lui. Che cosa fa il receiver con il 5?',
  'q.adv-riordino.1.a1': 'Lo scarta e ripete l’ACK 3.',
  'q.adv-riordino.1.a2': 'Lo mette nel buffer e manda l’ACK 5.',
  'q.adv-riordino.1.a3': 'Lo consegna subito.',
  'q.adv-riordino.1.why':
    'Il receiver Go-Back-N accetta solo il frame che aspetta, il 4: scarta il 5 anche se non si è perso niente. Il sender dovrà ritrasmetterlo insieme agli altri scartati.',
  'q.adv-riordino.2':
    'Selective Repeat, con gli stessi ritardi: il frame 4 è stato ritardato dal canale e il 5 arriverà prima di lui. Che cosa fa il receiver con il 5?',
  'q.adv-riordino.2.a1': 'Lo scarta e ripete l’ACK 3.',
  'q.adv-riordino.2.a2': 'Lo mette nel buffer e manda l’ACK 5.',
  'q.adv-riordino.2.a3': 'Lo consegna subito.',
  'q.adv-riordino.2.why':
    'Il receiver Selective Repeat tiene il 5 nel buffer e lo riscontra; quando arriva il 4 consegna 4, 5 e 6 insieme. Questa volta il ritardo non costa nessuna ritrasmissione.',
  'q.adv-copie.1':
    'Il frame 0 è già stato consegnato, ma il canale ne ha creato una copia, che sta per arrivare. Che cosa fa il receiver?',
  'q.adv-copie.1.a1': 'La consegna di nuovo.',
  'q.adv-copie.1.a2': 'La scarta e ripete l’ACK 0.',
  'q.adv-copie.1.a3': 'La tiene nel buffer come un frame nuovo.',
  'q.adv-copie.1.why':
    'Il receiver ora aspetta i frame 2…5: il seq 0 è di un frame già ricevuto. Lo scarta e ripete l’ACK 0, nel caso il primo si fosse perso.',
  'q.adv-copie.2':
    'Sta per arrivare al sender un secondo ACK 0, quello ripetuto dal receiver per la copia. Il frame 0 è già riscontrato. Che cosa fa il sender?',
  'q.adv-copie.2.a1': 'Lo ignora.',
  'q.adv-copie.2.a2': 'Ritrasmette il frame 0.',
  'q.adv-copie.2.a3': 'Fa avanzare la finestra di un altro posto.',
  'q.adv-copie.2.why':
    'L’ACK 0 non riscontra niente di nuovo, quindi il sender lo ignora. Le copie costano solo un po’ di banda: nessun dato viene consegnato due volte.',
  'q.sr-giro.1':
    'k = 3, Ws = Wr = 4. Il receiver ha consegnato i frame 0…6 e la sua finestra ora è 7 0 1 2. Il frame 0 ritrasmesso a 4,3 s, molto ritardato dal canale, sta per arrivare. Che cosa fa il receiver?',
  'q.sr-giro.1.a1': 'Lo scarta: è una copia del frame 0 già consegnato.',
  'q.sr-giro.1.a2': 'Lo scarta perché è fuori finestra.',
  'q.sr-giro.1.a3': 'Lo tiene nel buffer come frame #8, che ha lo stesso numero 0.',
  'q.sr-giro.1.why':
    'Il seq 0 è dentro la finestra 7 0 1 2: per il receiver è il frame #8. Quando arriva il 7 li consegna insieme: consegna errata. Il limite Ws ≤ 2^(k−1) non basta se il canale trattiene un frame così a lungo.',
  'ex.tcp-tahoe-reno.title': 'TCP 9 · Tahoe contro Reno, stessa perdita',
  'ex.tcp-tahoe-reno.text':
    'Novità: il confronto diretto fra ripartire da 1 e dimezzare cwnd.\nGià visto: TCP 7 (Tahoe), TCP 8 (Reno).\nNessun collo di bottiglia: si perde solo il segmento 1200, eliminato di proposito. Il sender se ne accorge dai 3 ACK duplicati quando cwnd vale ormai 13. Con Reno: ssthresh = 6,5, fast recovery e, al primo ACK nuovo, congestion avoidance da 6,5. Annota Consegnati alla pausa, poi scegli Tahoe nel menu Controllo di congestione: la simulazione riparte con la stessa perdita, ma cwnd torna a 1 e risale in slow start. Alla pausa Tahoe ha consegnato meno segmenti.',
  'ex.tcp-finestra-zero.title': 'TCP 6 · Controllo di flusso: la finestra zero',
  'ex.tcp-finestra-zero.text':
    'Novità: in ogni ACK il receiver annuncia il posto libero nel buffer (rwnd); con rwnd = 0 il sender si ferma e parte il persist timer.\nParametro nuovo: Lettura dell’applicazione, qui un segmento ogni 2 s.\nGià visto: TCP 1 (ACK cumulativo), TCP 2 (timer).\nFinestra del receiver Wr = 4 segmenti. I segmenti ricevuti e non ancora letti lo riempiono: rwnd scende fino a 0 e l’ACK 400 w0 ferma il sender. Quando l’applicazione legge, il receiver annuncia che la finestra si è riaperta (ACK 400 w100), ma questo ACK viene eliminato: il sender aspetta, e il receiver anche. Il persist timer del sender scade e manda una sonda, il segmento 400: il receiver ora ha posto, lo accetta e l’ACK riapre la finestra. Senza persist timer i due aspetterebbero per sempre.',
  'dg.header.flow': 'controllo di congestione {cc} · collo di bottiglia {q} · lettura {read}',
  'params.receiverWindow': 'Finestra del receiver Wr',
  'params.receiverWindow.help': 'Sicura se Ws + Wr ≤ {m}: qui Wr ≤ {safe}',
  'warn.safe.wr': 'Finestre sicure: con k = {k} deve valere Ws + Wr ≤ {m}, qui {n} + {wr}.',
  'warn.safeIfOrdered.wr':
    'Finestre entro il limite (con k = {k}, Ws + Wr ≤ {m}, qui {n} + {wr}): sicure solo senza riordino né copie.',
  'warn.unsafe.wr':
    'Finestre non sicure: con k = {k} deve valere Ws + Wr ≤ {m}, qui {n} + {wr}. Il receiver può scambiare frame vecchi per nuovi.',
  'warn.tip.wr':
    'Con k = {k} bit i numeri sono 0…{max}. Il sender ritrasmette fino a Ws = {n} frame vecchi, il receiver ne accetta Wr = {wr}: con Ws + Wr ≤ {m} non si confondono. Fuori finestra: ACK «≤ n».',
  'stage.cumulativeAck': 'fuori finestra → ACK ≤{ack}',
  'frame.ackCum': 'ACK cumulativo ≤ {seq}',
  'dg.ackCum': 'ACK ≤{seq}',
  'trace.receiver.cumulativeAck':
    'DATA {seq} fuori dalla finestra (atteso #{abs}): scartato, ACK cumulativo ≤ {ack}',
  'dg.note.receiver.cumulativeAck': '{seq} fuori finestra',
  'protocol.tip':
    'Il protocollo ARQ da simulare. Cambiarlo fa ripartire la simulazione con gli stessi parametri.',
  'ph.open.tip':
    'Spiegazione dei protocolli: il problema che ognuno risolve, come funziona, esempi da guardare.',
  'lang.tip': 'Lingua dell’interfaccia e del registro eventi.',
  'stage.sender.tip':
    'Le caselle sono i messaggi da inviare; la cornice è la finestra del sender.\nbase = primo non riscontrato · prossimo = prossimo da inviare.',
  'stage.receiver.tip':
    'Caselle piene: frame consegnati in ordine. La cornice è la finestra del receiver, i numeri che accetta.\natteso = prossimo frame in ordine.',
  'stage.sender.tip.tcp':
    'Caselle = segmenti, numeri in byte.\nsnd_una = primo byte non riscontrato · snd_nxt = prossimo da inviare · SRTT, RTTVAR = stima dell’RTT, da cui l’RTO.',
  'stage.receiver.tip.tcp':
    'Receiver TCP: rcv_nxt è il prossimo byte atteso, cioè il numero di ogni ACK. Con la lettura lenta, rwnd è lo spazio libero nel buffer, annunciato negli ACK.',
  'params.seqBits.tip':
    'Bit del campo «numero di sequenza» nell’intestazione: i numeri vanno da 0 a 2^k − 1 e poi ricominciano da 0.',
  'params.window.tip':
    'Ws: quanti frame il sender può avere in viaggio senza aspettare un ACK. Più sono, più il canale resta pieno.',
  'params.window.tcp.tip':
    'Wr: posti nel buffer del receiver per i segmenti arrivati e non ancora letti. Il posto libero è rwnd, annunciato negli ACK; il sender tiene in volo al più Ws = rwnd segmenti (con il controllo di congestione Ws = min(cwnd, rwnd)).',
  'params.receiverWindow.tip':
    'Wr: quanti frame il receiver accetta, anche fuori ordine, tenendoli nel buffer. Con Wr = 1 accetta solo il frame atteso, come Go-Back-N.',
  'params.receiverWindow.tip.saw':
    'Wr: quanti frame il receiver accetta. In Stop-and-Wait Wr = 1, come Ws: il receiver aspetta un solo frame, quello con il numero atteso (0 o 1), e scarta le copie.',
  'params.receiverWindow.tip.gbn':
    'Wr: quanti frame il receiver accetta. In Go-Back-N Wr = 1: accetta solo il frame atteso e scarta quelli fuori ordine, che il sender dovrà ritrasmettere. Con Wr > 1 si passa a Selective Repeat.',
  'params.distance.tip':
    'a = propagazione / trasmissione (L/R): quanti frame stanno sul canale uno dietro l’altro.',
  'params.distance.tip.tcp':
    'a = propagazione / trasmissione (L/R): quanti segmenti stanno sul canale uno dietro l’altro.',
  'params.timeout.tip':
    'Quanto il sender aspetta l’ACK prima di ritrasmettere. Troppo breve: ritrasmissioni inutili; troppo lungo: tempo perso.',
  'params.timeout.tcp.tip': 'Timeout di TCP finché non c’è una misura dell’andata e ritorno (RTT).',
  'params.lossData.tip':
    'Probabilità che il canale perda un frame dati. Ogni frame si perde a caso, indipendentemente dagli altri.',
  'params.lossData.tip.tcp':
    'Probabilità che il canale perda un segmento di dati. Ogni segmento si perde a caso, indipendentemente dagli altri.',
  'params.lossAck.tip':
    'Probabilità che il canale perda un ACK: il frame è arrivato, ma il sender non lo sa e prima o poi lo ritrasmette.',
  'params.jitter.tip':
    'Ogni viaggio dura un po’ più o un po’ meno del tempo di propagazione, ma i frame non si sorpassano.',
  'params.jitter.tip.tcp':
    'Ogni viaggio dura un po’ più o un po’ meno del tempo di propagazione, ma i segmenti non si sorpassano.',
  'params.reorder.tip':
    'Probabilità che un frame o un ACK resti indietro e arrivi dopo altri partiti più tardi.',
  'params.reorder.tip.tcp':
    'Probabilità che un segmento o un ACK resti indietro e arrivi dopo altri partiti più tardi.',
  'params.duplicate.tip':
    'Probabilità che il canale consegni anche una copia del frame o dell’ACK, poco dopo l’originale.',
  'params.duplicate.tip.tcp':
    'Probabilità che il canale consegni anche una copia del segmento o dell’ACK, poco dopo l’originale.',
  'params.read.tip': 'Segmenti al secondo che l’applicazione del receiver legge dal buffer.',
  'params.bottleneck.tip':
    'Coda del router collo di bottiglia: quando è piena scarta i segmenti in più (tail drop).',
  'params.copyLink.tip':
    'Copia un link che riapre questa simulazione: parametri, azioni registrate, vista e lingua.',
  'params.distance.info.tip': 'Apre la spiegazione di distanza, tempi e utilizzo, con le formule.',
  'param.tipButton': '{name}: spiegazione',
  'stats.sent.tip': 'Frame dati trasmessi dal sender, ritrasmissioni comprese.',
  'stats.sent.tip.tcp': 'Segmenti di dati trasmessi dal sender, ritrasmissioni comprese.',
  'stats.acks.tip': 'ACK inviati dal receiver, ripetuti e cumulativi compresi.',
  'stats.lost.tip': 'Frame dati e ACK persi a caso dal canale, secondo le probabilità di perdita.',
  'stats.lost.tip.tcp':
    'Segmenti di dati e ACK persi a caso dal canale, secondo le probabilità di perdita.',
  'stats.dropped.tip':
    'Frame e ACK eliminati con il mouse o la tastiera, o dalle azioni registrate dell’esempio.',
  'stats.dropped.tip.tcp':
    'Segmenti e ACK eliminati con il mouse o la tastiera, o dalle azioni registrate dell’esempio.',
  'stats.timeouts.tip': 'Volte in cui un timer è scaduto prima che arrivasse l’ACK.',
  'stats.delivered.tip': 'Messaggi consegnati in ordine al livello superiore del receiver.',
  'stats.errors.tip':
    'Messaggi consegnati sbagliati: un frame vecchio scambiato per uno nuovo. Succede con una finestra oltre il limite sicuro, o se i numeri fanno il giro con riordino e copie.',
  'stats.errors.tip.tcp':
    'Messaggi consegnati sbagliati: un segmento vecchio scambiato per uno nuovo. Con i numeri a 32 bit di TCP servirebbe un giro completo di 4 GB, quindi qui non succede.',
  'legend.f.cum': 'ACK cumulativo (Wr < Ws): riscontra tutti i frame fino al numero indicato',
  // ---- glossario (F10): gruppi, termini e definizioni, nell’ordine di glossary.ts ----
  'ph.tab.glossary': 'Glossario',
  'gl.intro':
    'I termini usati dal simulatore, nella guida e nel registro. Con TCP “frame” diventa “segmento”.',
  'gl.group.basic': 'Frame, ACK e numeri di sequenza',
  'gl.frame': 'Frame',
  'gl.frame.def':
    'Unità di dati che il sender trasmette in Stop-and-Wait, Go-Back-N e Selective Repeat: porta un numero di sequenza e un messaggio. Nel registro DATA 3 (#5) è il frame con numero di sequenza 3 che porta il messaggio #5.',
  'gl.segment': 'Segmento',
  'gl.segment.def':
    'In TCP l’unità che viaggia si chiama segmento. Il suo numero di sequenza è quello del suo primo byte: con segmenti da 100 byte, DATA 300 è il quarto segmento.',
  'gl.message': 'Messaggio (#n)',
  'gl.message.def':
    'Il dato che il livello superiore affida al sender. #n è il suo numero progressivo: serve al simulatore per controllare le consegne, ma non viaggia nel frame.',
  'gl.seq': 'Numero di sequenza (k bit)',
  'gl.seq.def':
    'Numero scritto nel frame per riconoscerlo. Con k bit va da 0 a 2^{k} − 1 e poi ricomincia da 0, quindi frame diversi portano lo stesso numero. TCP numera i byte, con 32 bit.',
  'gl.ack': 'ACK, riscontrare',
  'gl.ack.def':
    'Risposta del receiver che dice al sender che un frame è arrivato. Riscontrare un frame significa mandarne l’ACK; un frame riscontrato non va più ritrasmesso.',
  'gl.cumulative': 'ACK cumulativo',
  'gl.cumulative.def':
    'ACK che riscontra anche tutti i frame precedenti. In Go-Back-N ACK 4 vuol dire “arrivati tutti fino al 4”; in TCP ACK 400 vuol dire “arrivati tutti i byte prima del 400, aspetto il 400”.',
  'gl.dup': 'ACK duplicato (dup)',
  'gl.dup.def':
    'ACK uguale a uno già inviato: il receiver lo ripete quando arriva un frame fuori ordine o un duplicato. In TCP tre ACK duplicati fanno scattare la fast retransmit.',
  'gl.timer': 'Timer, timeout',
  'gl.timer.def':
    'Il sender avvia un timer quando trasmette. Se l’ACK non arriva prima che scada (timeout), ritrasmette. Go-Back-N e TCP hanno un solo timer, Selective Repeat uno per frame.',
  'gl.retx': 'Ritrasmissione',
  'gl.retx.def':
    'Nuovo invio di un frame già inviato, dopo un timeout o una fast retransmit. Nel diagramma ha il bordo tratteggiato.',
  'gl.delivery': 'Consegna',
  'gl.delivery.def':
    'Il receiver passa i messaggi al livello superiore, in ordine e una sola volta. Una consegna errata (casella rossa) è un messaggio consegnato al posto di un altro: un frame vecchio scambiato per uno nuovo.',
  'gl.group.fate': 'Che fine fa un frame',
  'gl.lost': 'Perso',
  'gl.lost.def':
    'Il canale non lo consegna, a caso, secondo la probabilità di perdita. Contatore Persi.',
  'gl.deleted': 'Eliminato',
  'gl.deleted.def':
    'Tolto di proposito, con un clic o un tocco, o dalle azioni registrate di un esempio. Contatore Eliminati.',
  'gl.discarded': 'Scartato',
  'gl.discarded.def':
    'Arrivato, ma buttato via da chi lo riceve: dal receiver se è fuori ordine (Go-Back-N), duplicato o fuori finestra, dalla coda del router se è piena (Scartati dal router).',
  'gl.ignored': 'Ignorato',
  'gl.ignored.def':
    'ACK arrivato al sender che non riscontra niente di nuovo: il sender non ne tiene conto.',
  'gl.copy': 'Copia (duplicazione)',
  'gl.copy.def':
    'Con il canale avanzato lo stesso frame o ACK può arrivare due volte. La copia ha il bordo a puntini.',
  'gl.reorder': 'Riordino',
  'gl.reorder.def':
    'Con il canale avanzato un frame può essere ritardato e arrivare dopo frame partiti più tardi.',
  'gl.jitter': 'Jitter',
  'gl.jitter.def':
    'Variazione casuale del tempo di viaggio: ogni frame impiega un po’ di più o di meno.',
  'gl.group.window': 'Finestre, tempi ed efficienza',
  'gl.ws': 'Finestra del sender (Ws)',
  'gl.ws.def':
    'Quanti frame il sender può avere inviato senza averne ancora l’ACK. È la cornice sopra la fila delle caselle del sender.',
  'gl.wr': 'Finestra del receiver (Wr)',
  'gl.wr.def':
    'Quali numeri di sequenza il receiver accetta. In Go-Back-N accetta solo il frame atteso; in Selective Repeat i frame dentro la finestra ma fuori ordine vanno nel buffer.',
  'gl.vars': 'base, prossimo, atteso',
  'gl.vars.def':
    'Variabili dei protocolli: base è il frame più vecchio non riscontrato, prossimo il primo da inviare, atteso il frame che il receiver aspetta.',
  'gl.buffer': 'Buffer',
  'gl.buffer.def':
    'Memoria del receiver per i frame arrivati fuori ordine, in attesa di quelli mancanti. Go-Back-N non ce l’ha.',
  'gl.limit': 'Finestra massima sicura',
  'gl.limit.def':
    'Con k bit: Ws ≤ 2^{k} − 1 in Go-Back-N, Ws + Wr ≤ 2^{k} in Selective Repeat. Oltre, un frame vecchio può essere scambiato per uno nuovo con lo stesso numero. Il limite vale se il canale non cambia l’ordine.',
  'gl.ttx': 'Tempo di trasmissione (T_{tx})',
  'gl.ttx.def':
    'Tempo per far uscire tutto il frame dal sender: dimensione del frame diviso velocità di trasmissione. Il simulatore lo usa come unità di misura.',
  'gl.a': 'Distanza a',
  'gl.a.def':
    'Tempo di propagazione diviso tempo di trasmissione, a = T_{prop} / T_{tx}: quanti frame stanno in fila sul canale. Parametro Distanza.',
  'gl.u': 'Utilizzo (U)',
  'gl.u.def':
    'Frazione del tempo in cui il sender trasmette. Senza perdite U = Ws / (1 + 2a), al massimo 100 %; per Stop-and-Wait, Ws = 1.',
  'gl.eff': 'Efficienza utile',
  'gl.eff.def':
    'Come l’utilizzo, ma conta solo i frame consegnati: le ritrasmissioni occupano il canale senza portare dati nuovi.',
  'gl.group.tcp': 'TCP affidabile',
  'gl.mss': 'MSS',
  'gl.mss.def':
    'Maximum Segment Size: quanti byte di dati porta al più un segmento (qui 100, in Internet di solito 1460).',
  'gl.tcpvars': 'snd_una, snd_nxt, rcv_nxt',
  'gl.tcpvars.def':
    'snd_una è il primo byte non riscontrato, snd_nxt il prossimo da inviare; rcv_nxt è il prossimo byte che il receiver aspetta, cioè il numero dell’ACK.',
  'gl.rtt': 'RTT',
  'gl.rtt.def':
    'Round-Trip Time: tempo fra l’invio di un segmento e l’arrivo del suo ACK. TCP lo misura di continuo.',
  'gl.rto': 'RTO',
  'gl.rto.def':
    'Retransmission TimeOut: il timeout di TCP, calcolato dalle misure dell’RTT (RTO = SRTT + 4·RTTVAR). A ogni timeout raddoppia (backoff). Algoritmo di Karn: i segmenti ritrasmessi non danno misure.',
  'gl.fastRetx': 'Fast retransmit',
  'gl.fastRetx.def':
    'Al terzo ACK duplicato il sender ritrasmette subito il segmento mancante, senza aspettare il timeout.',
  'gl.sack': 'SACK',
  'gl.sack.def':
    'Riscontri selettivi (RFC 2018): l’ACK elenca anche fino a 3 blocchi di byte già ricevuti oltre il buco, così il sender vede tutti i buchi.',
  'gl.dack': 'ACK ritardato',
  'gl.dack.def':
    'Il receiver aspetta un secondo segmento in ordine e li riscontra insieme, ma al più per un tempo fissato: gli ACK si dimezzano.',
  'gl.group.tcpcc': 'TCP: flusso e congestione',
  'gl.rwnd': 'rwnd, finestra zero',
  'gl.rwnd.def':
    'Finestra di ricezione: il posto libero nel buffer del receiver, annunciato in ogni ACK (controllo di flusso). Con rwnd = 0 il sender si ferma.',
  'gl.persist': 'Persist timer, sonda',
  'gl.persist.def':
    'Con rwnd = 0 il sender manda ogni tanto una sonda, perché l’ACK che riapre la finestra potrebbe perdersi.',
  'gl.cwnd': 'cwnd',
  'gl.cwnd.def':
    'Finestra di congestione: la stima del sender di quanto traffico la rete regge (controllo di congestione). Il sender invia al più Ws = min(cwnd, rwnd) segmenti.',
  'gl.slowStart': 'Slow start, ssthresh',
  'gl.slowStart.def':
    'cwnd parte da 1 segmento e cresce di 1 per ogni ACK nuovo, cioè raddoppia a ogni RTT, fino alla soglia ssthresh. A ogni perdita ssthresh = cwnd/2.',
  'gl.ca': 'Congestion avoidance',
  'gl.ca.def': 'Oltre ssthresh cwnd cresce di circa 1 segmento per RTT.',
  'gl.fastRecovery': 'Fast recovery',
  'gl.fastRecovery.def':
    'Reno, dopo la fast retransmit, porta cwnd a ssthresh + 3 e la fa crescere di 1 per ogni altro ACK duplicato; al primo ACK nuovo riprende da ssthresh.',
  'gl.variants': 'Tahoe, Reno, NewReno',
  'gl.variants.def':
    'Algoritmi di congestione. Tahoe a ogni perdita riparte da cwnd = 1; Reno con 3 ACK duplicati fa fast recovery; NewReno resta in fast recovery anche con più perdite nella stessa finestra.',
  'gl.router': 'Buffer del router',
  'gl.router.def':
    'La coda del collo di bottiglia fra sender e receiver: accetta un numero limitato di segmenti, gli altri sono scartati. Così la congestione nasce dal traffico stesso.',
  'gl.group.tcpconn': 'TCP: connessione',
  'gl.syn': 'SYN, SYN-ACK',
  'gl.syn.def':
    'Apertura della connessione in tre passi: il client manda un SYN, il server risponde con un SYN-ACK, il client lo riscontra con un ACK.',
  'gl.isn': 'ISN, numeri relativi',
  'gl.isn.def':
    'Initial Sequence Number: il numero iniziale, scelto a caso. Il simulatore mostra numeri relativi, come Wireshark: il SYN è 0 e i dati partono da 1.',
  'gl.fin': 'FIN',
  'gl.fin.def':
    'Segmento con cui una stazione dice di aver finito di inviare. Ogni lato manda il suo FIN e aspetta che sia riscontrato.',
  'gl.timeWait': 'TIME_WAIT, MSL',
  'gl.timeWait.def':
    'Dopo l’ultimo ACK il client aspetta 2·MSL (due volte la vita massima di un segmento in rete): se quell’ACK si perde, può ripeterlo.',
  'gl.rst': 'RST',
  'gl.rst.def':
    'Risposta di una stazione a un segmento che arriva quando la connessione è già chiusa.',
};

export type MessageKey = keyof typeof it;
export type Messages = Record<MessageKey, string>;
