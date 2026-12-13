# Aggiungere un protocollo

1. Crea `src/core/protocols/<nome>.ts` con una classe sender (`SenderProtocol`) e una receiver
   (`ReceiverProtocol`). Usa solo `EndpointContext`: `send`, `startTimer`/`stopTimer`,
   `deliver`, `trace`.
2. Trasmetti sempre `seq = toSeq(abs, cfg.seqBits)` e interpreta i numeri ricevuti con `findAbs`
   rispetto alla finestra.
3. Leggi `cfg.timeout` a ogni avvio di timer: può cambiare durante la simulazione.
4. Esporta un `ProtocolDescriptor` (con `safeWindow(k)`) e registralo in `protocols/index.ts`
   (aggiungi l'id a `ProtocolId`).
5. Test:
   - scenari in `tests/unit/<nome>.test.ts` (perdita dati, perdita ACK, timeout prematuro, wraparound);
   - aggiungi l'id a `describe.each` in `tests/integration/properties.test.ts`;
   - mutation check: rompi di proposito il protocollo e verifica che qualche test fallisca.
6. Aggiungi le traduzioni dei nuovi `TraceCode` (fase F2: `src/i18n`).
