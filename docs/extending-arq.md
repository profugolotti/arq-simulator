# Aggiungere un protocollo

1. Crea `src/core/protocols/<nome>.ts` con una classe sender (`SenderProtocol`) e una receiver
   (`ReceiverProtocol`). Usa solo `EndpointContext`: `send`, `startTimer`/`stopTimer`,
   `deliver`, `trace`.
2. Trasmetti sempre `seq = toSeq(abs, cfg.seqBits)` e interpreta i numeri ricevuti con `findAbs`
   rispetto alla finestra. Un protocollo che numera i byte (TCP) usa la distanza con segno modulo
   2^k e divide per la dimensione del segmento (vedi `tcp.ts`).
3. Leggi `cfg.timeout` a ogni avvio di timer: può cambiare durante la simulazione. Un timer che
   non è di ritrasmissione (come il persist timer di TCP) va avviato con il suo `TimerKind`, così
   non conta fra i timeout.
4. Esporta un `ProtocolDescriptor` (con `safeWindow(k)`, ed eventualmente `fixedSeqBits`,
   `fixedWindow`, `maxWindow`) e registralo in `protocols/index.ts` (aggiungi l'id a `ProtocolId`).
5. Test:
   - scenari in `tests/unit/<nome>.test.ts` (perdita dati, perdita ACK, timeout prematuro, wraparound);
   - aggiungi l'id a `describe.each` in `tests/integration/properties.test.ts`;
   - mutation check: rompi di proposito il protocollo e verifica che qualche test fallisca.
6. Aggiungi le traduzioni dei nuovi `TraceCode` in `src/ui/i18n/it.ts` ed `en.ts`, e l'id al
   menu (`index.html`), al link (`url-state.ts`), agli esempi (`TRY_EXAMPLES`, un elenco per
   scheda) e alla scheda della spiegazione (`protocol-help.ts`, `HelpTab`).
