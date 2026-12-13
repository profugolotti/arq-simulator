# Roadmap

| Fase   | Contenuto                                                                                                                                                                                                                                                                            | Stato         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| **F1** | Motore: scheduler, RNG con seme, canale (ritardo, L/R, perdite, guasti, drop/accelera); Stop-and-Wait, GBN, SR con k bit; test di scenario e di proprietà; CI                                                                                                                        | ✅ completata |
| **F2** | UI SVG a finestra scorrevole con timer; controlli (play/pausa, passo, velocità ×0.25–×4); click sui frame per eliminare/accelerare; legenda; log eventi; i18n IT/EN; accessibilità (ARIA, riduzione movimento, alto contrasto); smoke test Playwright; pubblicazione su GitHub Pages | da fare       |
| **F3** | Diagramma spazio-tempo esportabile in SVG; pannello metriche (throughput, utilizzo U = 1/(1+2a), ritrasmissioni); scenari salvabili/importabili (JSON con seme e guasti)                                                                                                             | da fare       |
| **F4** | Canale avanzato: riordino, duplicazione, jitter                                                                                                                                                                                                                                      | da fare       |
| **F5** | TCP minimo: snd_una/snd_nxt, ACK cumulativi, 3 dupACK → fast retransmit, RTO Jacobson/Karels + Karn, rwnd, cwnd Tahoe/Reno con grafico                                                                                                                                               | da fare       |
| **F6** | Opzionali: SACK, fast recovery completo, modalità lezione con domande "cosa succede adesso?"                                                                                                                                                                                         | da valutare   |

Note su F2:

- Accelerare o rallentare un frame crea un nuovo punto di ancoraggio (`reanchor` in
  `src/ui/geometry.ts`), così il frame riparte dalla posizione corrente senza saltare.
- Il frame viene disegnato come un punto che va da `txStart` ad `arriveAt`. La durata di
  trasmissione L/R si vedrà bene nel diagramma spazio-tempo (F3).

Origine: unione del piano di refactoring precedente (documento locale, non nel repository) con le decisioni del
13/12/2026. Rispetto al piano precedente sono state tolte le fasi di irrobustimento del codice
originale (M1–M2), vedi ADR 0001.
