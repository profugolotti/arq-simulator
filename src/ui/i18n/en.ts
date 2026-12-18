import type { Messages } from './it';

export const en: Messages = {
  'boot.error':
    'The simulator did not start. Reload the page; if the error persists, try another browser.',
  'app.title': 'ARQ Simulator',
  'protocol.label': 'Protocol',
  'protocol.saw': 'Stop-and-Wait',
  'protocol.gbn': 'Go-Back-N',
  'protocol.sr': 'Selective Repeat',
  'protocol.tcp': 'TCP',
  'control.play': 'Play',
  'control.pause': 'Pause',
  'control.step': 'Step one event',
  'control.reset': 'Restart',
  'control.speed': 'Speed',
  'control.palette': 'Palette',
  'control.language': 'Language',
  'palette.rame': 'Slate & copper',
  'palette.indaco': 'Indigo & coral',
  'palette.notte': 'Night',
  'palette.contrasto': 'High contrast',
  'tip.play': 'Starts or stops the simulation clock.\nKey: space bar.',
  'tip.step': 'Runs a single event (a send, an arrival, a timeout) and stops.\nKey: right arrow.',
  'tip.reset':
    'Starts again with the same parameters. Random losses change; the actions recorded on frames are repeated exactly.',
  'tip.reset.tcp':
    'Starts again with the same parameters. Random losses change; the actions recorded on segments are repeated exactly.',
  'scenario.one': 'Scenario: 1 recorded action',
  'scenario.count': 'Scenario: {n} recorded actions',
  'scenario.tip':
    'Your actions on frames (delete, speed up, slow down) are recorded: Restart repeats them on the same frames, even with another protocol, and the link contains them.',
  'scenario.tip.tcp':
    'Your actions on segments (delete, speed up, slow down) are recorded: Restart repeats them on the same segments, even with another protocol, and the link contains them.',
  'scenario.clear': 'Clear the recorded actions',
  'tip.speed':
    'Animation speed: it does not change the simulated times, only how fast you watch them go by.',
  'tip.legend': 'Legend: colours, symbols, mouse and keyboard commands.\nKey: ?',
  'legend.open': 'Open the legend',
  'legend.close': 'Close the legend',
  'legend.title': 'Legend',
  'legend.sender': 'Sender slots',
  'legend.receiver': 'Receiver slots',
  'legend.frames': 'Frames in flight',
  'legend.frames.tcp': 'Segments in flight',
  'legend.timers': 'Timers and windows',
  'legend.interaction': 'Commands',
  'legend.s.blocked': 'Outside the window: not sendable yet',
  'legend.s.usable': 'In the window, not sent yet',
  'legend.s.sent': 'Sent, waiting for the ACK',
  'legend.s.confirmed':
    'Acknowledged out of order: stays in the window until the earlier ACKs arrive',
  'legend.s.sacked':
    'SACKed: the receiver already has it, but it stays in the window until the cumulative ACK covers it',
  'legend.f.sack':
    'ACK with SACK: after the number, the first block already received past the hole (S500–700 = bytes 500 to 699) and how many other blocks there are (+1)',
  'legend.s.acked': 'Acknowledged',
  'legend.r.outside': 'Outside the receive window',
  'legend.r.expected': 'Expected (in the receive window)',
  'legend.r.buffered': 'Arrived out of order, kept in the buffer',
  'legend.r.delivered': 'Delivered to the upper layer',
  'legend.r.error': 'Wrong delivery: an old frame mistaken for a new one',
  'legend.r.error.tcp': 'Wrong delivery: an old segment mistaken for a new one',
  'legend.f.data': 'Data frame: the number is the sequence number',
  'legend.f.data.tcp': 'Data segment: the number is that of its first byte',
  'legend.f.ack': 'ACK: the number is the acknowledged sequence',
  'legend.f.retx': 'Retransmission',
  'legend.f.lost': 'Lost by the channel (✕) or deleted',
  'legend.t.window': 'Single window timer: seconds left',
  'legend.t.frame': 'One timer per frame waiting for an ACK',
  'legend.w': 'Outline: send window (top) and receive window (bottom)',
  'legend.i.mouse': 'Mouse on a frame: left deletes · right speeds up ×2 · middle slows down ÷2',
  'legend.i.mouse.tcp':
    'Mouse on a segment: left deletes · right speeds up ×2 · middle slows down ÷2',
  'legend.i.touch': 'Whiteboard and tablet: tapping a frame deletes it',
  'legend.i.touch.tcp': 'Whiteboard and tablet: tapping a segment deletes it',
  'legend.i.keys':
    'Keyboard: Tab to pick a frame, then Del, + or −. Space starts/stops, → one step, ? legend',
  'legend.i.keys.tcp':
    'Keyboard: Tab to pick a segment, then Del, + or −. Space starts/stops, → one step, ? legend',
  'stage.label': 'Animation of the frame exchange',
  'stage.label.tcp': 'Animation of the segment exchange',
  'stage.sender': 'SENDER',
  'stage.receiver': 'RECEIVER',
  'stage.senderInfo': 'base {base}\nnext {next}',
  'stage.receiverInfo': 'expected {base}',
  'stage.window.tcp': 'Ws = Wr = {n} segments = {bytes} bytes (MSS = {mss})',
  'stage.senderInfo.tcp': 'snd_una {una}\nsnd_nxt {nxt}\n\nSRTT {srtt}\nRTTVAR {rttvar}\nRTO {rto}',
  'stage.receiverInfo.tcp': 'rcv_nxt {nxt}',
  'stage.window': 'Ws = {n} · Wr = {wr} · k = {k} (seq 0…{max})',
  'stage.hint':
    'Mouse: left deletes · right speeds up ×2 · middle slows down ÷2. Whiteboard: a tap deletes. Keyboard: Tab to frames, Del / + / −.',
  'stage.hint.tcp':
    'Mouse: left deletes · right speeds up ×2 · middle slows down ÷2. Whiteboard: a tap deletes. Keyboard: Tab to segments, Del / + / −.',
  'stage.time': 't = {t} s',
  'frame.data': 'DATA {seq} (#{abs})',
  'frame.ack': 'ACK {seq}',
  'frame.retx': ', retransmission',
  'stats.theory': 'Theoretical U',
  'stats.theory.tip':
    'U = Ws / (1 + 2a): the fraction of time the sender transmits if nothing is lost (at most 100 %). Here Ws = {n} and a = {a}.',
  'stats.util': 'Measured utilization',
  'stats.util.tip':
    'Fraction of time the sender spends transmitting data frames, retransmissions included: total transmission time / elapsed time.',
  'stats.util.tip.tcp':
    'Fraction of time the sender spends transmitting data segments, retransmissions included: total transmission time / elapsed time.',
  'stats.eff': 'Useful efficiency',
  'stats.eff.tip':
    'Like utilization, but it counts only frames delivered to the upper layer: retransmissions occupy the channel without carrying new data.',
  'stats.eff.tip.tcp':
    'Like utilization, but it counts only segments delivered to the upper layer: retransmissions occupy the channel without carrying new data.',
  'stats.retx.tip':
    'Data frames transmitted again, after a timeout or a fast retransmit; the percentage is of all frames sent.',
  'stats.retx.tip.tcp':
    'Data segments transmitted again, after a timeout or a fast retransmit; the percentage is of all segments sent.',
  'stats.sent': 'Sent',
  'stats.retx': 'Retrans\u00ADmitted',
  'stats.acks': 'ACKs',
  'stats.lost': 'Lost',
  'stats.dropped': 'Deleted',
  'stats.timeouts': 'Timeouts',
  'stats.delivered': 'Delivered',
  'stats.errors': 'Delivery errors',
  'log.title': 'Event log',
  'log.sender': 'Sender',
  'log.receiver': 'Receiver',
  'log.channel': 'Channel',
  'log.export': 'Export JSON',
  'log.empty': 'No events yet: press Play.',
  'params.title': 'Parameters',
  'params.seqBits': 'Sequence bits k',
  'params.seqBits.help': 'Sequence numbers 0…{max}',
  'params.window': 'Sender window Ws',
  'params.window.help': 'Safe maximum: {safe}',
  'params.window.tcp': 'Receiver window Wr',
  'params.window.tcp.help': '{n} × {mss} bytes = {bytes} bytes',
  'params.seqBits.tcp':
    'TCP: 32-bit numbers that count bytes. Here the first byte is 0; in real TCP the initial number (ISN) is random.',
  'params.timeout.tcp': 'Initial RTO',
  'params.timeout.tcp.help': 'Then RTO = SRTT + 4·RTTVAR; it doubles at every timeout.',
  'params.timeout': 'Timeout',
  'params.timeout.help': 'Shown by the ring on the sender',
  'params.distance': 'Distance (in frames)',
  'params.distance.tcp': 'Distance (in segments)',
  'params.distance.help': 'L/R = {ttx} s · the timeout adapts',
  'params.distance.tcp.help': 'L/R = {ttx} s · the timeout adapts · with TCP at most {max}',
  'params.distance.info': 'Distance, times and utilization: explanation',
  'dh.title': 'Distance, times and utilization',
  'dh.close': 'Close the explanation',
  'dh.intro':
    'To get from sender to receiver a frame needs two different times: first it must be put on the channel bit by bit, then the signal must travel the distance.',
  'dh.fig.label': 'Stop-and-Wait space-time diagram: a data frame and its ACK',
  'dh.fig.time': 'time',
  'dh.fig.caption':
    'Stop-and-Wait in a space-time diagram (here a = 2). Time flows downwards: the frame is a slanted band, the zero-length ACK a line.',
  'dh.times.title': 'The times',
  'dh.ttx':
    'T_{tx} = L / R: transmission time, to put all L bits of the frame on the channel at bit rate R (bit/s).',
  'dh.tprop': 'T_{prop} = d / v: propagation time, for the signal to travel distance d at speed v.',
  'dh.rtd': 'RTD ≈ 2·T_{prop}: round-trip delay of the signal.',
  'dh.cycle':
    'In Stop-and-Wait the sender transmits for T_{tx} and then waits for the ACK: a cycle lasts T_{tx} + 2·T_{prop}.',
  'dh.u.title': 'The parameter a and utilization',
  'dh.a':
    'a = T_{prop} / T_{tx} = d·R / (v·L): the distance measured in frames, i.e. how many frames fit in a row between sender and receiver. It grows with distance, but also with bit rate.',
  'dh.u': 'Stop-and-Wait: U = T_{tx} / (T_{tx} + 2·T_{prop}) = 1 / (1 + 2a).',
  'dh.uN':
    'With a sender window of Ws frames: U = min(1, Ws / (1 + 2a)). To keep the channel always busy you need Ws ≥ 1 + 2a.',
  'dh.sim.title': 'In the simulator',
  'dh.sim':
    'T_{prop} is fixed (1.5 s), so the pace of the animation does not change: changing the distance changes L/R = T_{prop} / a, i.e. the length of frames on the channel. Now a = {a}, L/R = {ttx} s and Ws = {n}: U = {u}. The timeout adapts automatically (round trip + 15 %) and can then be changed by hand.',
  'dh.hyp.title': 'Assumptions that simplify the formula',
  'dh.hyp.v':
    'Constant propagation speed: about 2·10⁸ m/s in copper and fibre, 3·10⁸ m/s in vacuum.',
  'dh.hyp.l':
    'All data frames as long as the MTU (1500 bytes). A shorter frame has a smaller T_{tx}, hence a larger a.',
  'dh.hyp.ack':
    'Zero-length ACKs, so their T_{tx} is negligible. In TCP the ACK can ride inside a data segment (piggybacking), and then the assumption no longer holds.',
  'dh.hyp.proc': 'Negligible processing and queueing times.',
  'dh.hyp.loss': 'No losses: with losses, retransmissions lower the useful efficiency.',
  'xr.title': 'Exercises',
  'xr.intro':
    'Compute, write the result and check it, with the assumptions above. Then open the simulator with the same parameters and compare with Theoretical U and Measured utilization.',
  'xr.answer': 'Answer',
  'xr.answer.aria': 'Answer to exercise {n}',
  'xr.check': 'Check',
  'xr.right': 'Right.',
  'xr.wrong': 'Not yet: try again, or open the solution.',
  'xr.invalid': 'Write a number, for example 12.5.',
  'xr.solution': 'Solution',
  'xr.try': 'Try it in the simulator',
  'xr.saw-u': 'Stop-and-Wait with a = 2. What is the utilization U, as a percentage?',
  'xr.saw-u.why':
    'U = 1 / (1 + 2a) = 1 / 5 = 20 %: the sender transmits for 1 frame time out of every 5.',
  'xr.saw-a':
    'A frame takes 2 ms to leave the sender (T_{tx}) and the signal takes 9 ms to reach the receiver (T_{prop}). What is a?',
  'xr.saw-a.why': 'a = T_{prop} / T_{tx} = 9 / 2 = 4.5. With Stop-and-Wait U = 1 / (1 + 9) = 10 %.',
  'xr.saw-amax':
    'Stop-and-Wait: what is the largest distance a at which the utilization U still reaches 25 %?',
  'xr.saw-amax.why':
    '1 / (1 + 2a) = 1/4, so 1 + 2a = 4 and a = 1.5. Any farther, U drops below 25 %.',
  'xr.gbn-u': 'Go-Back-N with Ws = 4 and a = 5.5, without losses. What is U, as a percentage?',
  'xr.gbn-u.why':
    'U = Ws / (1 + 2a) = 4 / 12 ≈ 33.3 %: the window runs out before the first ACK comes back.',
  'xr.gbn-ws': 'With a = 3, what is the smallest window Ws that brings U to 100 %?',
  'xr.gbn-ws.why':
    'It takes Ws ≥ 1 + 2a = 7: the first ACK comes back after 7 frame times, just when the sender has finished transmitting the seventh frame.',
  'xr.gbn-k':
    'With a = 4 it takes Ws = 9 frames in flight for U = 100 %. With Go-Back-N, how many bits k are needed at least for the sequence numbers?',
  'xr.gbn-k.why':
    'Go-Back-N needs Ws ≤ 2^{k} − 1. With k = 3 it reaches 7, too few; with k = 4, 15. So k = 4.',
  'xr.sr-k':
    'Same situation with Selective Repeat, Ws = Wr = 9. How many bits k are needed at least?',
  'xr.sr-k.why':
    'Selective Repeat needs Ws + Wr ≤ 2^{k}, that is 18 ≤ 2^{k}. 2^{4} = 16 is not enough, 2^{5} = 32 is: k = 5.',
  'dh.cases.title': 'Real cases (L = 1500 bytes)',
  'dh.col.link': 'Link',
  'dh.col.d': 'Distance',
  'dh.col.r': 'Bit rate',
  'dh.col.tprop': 'T_{prop}',
  'dh.col.ttx': 'T_{tx}',
  'dh.col.a': 'a',
  'dh.col.u': 'Stop-and-Wait U',
  'dh.col.n': 'Ws for U = 100 %',
  'dh.case.lan': 'Ethernet LAN',
  'dh.case.city': 'City fibre',
  'dh.case.backbone': 'Fibre backbone',
  'dh.case.satellite': 'Geostationary satellite',
  'dh.cases.note':
    'The simulator shows a between 1 and 12: city fibre fits, the other cases are off the scale. On a LAN even Stop-and-Wait uses almost all of the channel; on a backbone or via satellite you need huge windows, and therefore many sequence-number bits.',
  'params.lossData': 'Data frame loss',
  'params.lossData.tcp': 'Data segment loss',
  'params.lossAck': 'ACK loss',
  'params.fixed': 'Fixed by the protocol',
  'params.resetNote': 'Protocol, k, Ws, Wr and distance restart the simulation.',
  'params.copyLink': 'Copy scenario link',
  'params.linkCopied': 'Link copied',
  'warn.safe': 'Safe window: with k = {k} the limit is Ws = {safe}.',
  'warn.safeIfOrdered':
    'Window within the limit (with k = {k}, Ws ≤ {safe}): safe only without reordering or copies.',
  'warn.tip.gbn':
    'With k = {k} bits the numbers are 0…{max}, then they repeat. If ACKs are lost the sender retransmits old frames: with Ws ≤ {safe} none has the number the receiver awaits.',
  'warn.tip.sr':
    'With k = {k} bits the numbers are 0…{max}, then they repeat. If ACKs are lost the receiver moves on while the sender retransmits old frames: with Ws ≤ {safe} the windows share no number.',
  'warn.unsafe':
    'Unsafe window: with k = {k} the limit is Ws = {safe}. The receiver may mistake old frames for new ones.',
  'trace.sender.send': 'sends DATA {seq} (#{abs})',
  'trace.sender.retransmit': 'retransmits DATA {seq} (#{abs})',
  'trace.sender.ackAccepted': 'ACK {seq} accepted (acknowledges #{abs})',
  'trace.sender.ackCumulative': 'ACK {seq} cumulative: acknowledges #{from}…#{abs}',
  'trace.sender.ackIgnored': 'ACK {seq} duplicate: ignored',
  'trace.sender.windowSlide.tcp': 'snd_una advances: {from} → {to}',
  'trace.sender.windowSlide': 'window slides: base {from} → {to}',
  'trace.sender.timeout': 'TIMEOUT on frame #{abs}',
  'trace.sender.timeout.tcp': 'TIMEOUT on segment #{abs}',
  'trace.receiver.accept': 'DATA {seq} accepted as #{abs}',
  'trace.receiver.buffer': 'DATA {seq} out of order: buffered as #{abs}',
  'trace.receiver.duplicate': 'DATA {seq} already received (#{abs}): discarded, repeats ACK {seq}',
  'stage.outOfOrder': 'out of order: discarded → ACK {ack}',
  'stage.ackOld': 'old ACK {seq}: ignored',
  'stage.fastRetransmit': '3 duplicate ACKs → fast retransmit',
  'stage.tcpDuplicate': 'already received → ACK {ack}',
  'stage.ackIgnored': 'ACK {seq} duplicate: ignored',
  'frame.dup': ', duplicate',
  'legend.f.ack.tcp':
    'ACK: the number is the next expected byte (it acknowledges all the bytes before)',
  'legend.f.dup.tcp':
    'Duplicate ACK: the receiver repeats the same ACK for the n-th time; at the third the sender resends (fast retransmit)',
  'legend.f.dup': 'Duplicate ACK: repeats an acknowledgement already sent',
  'stage.duplicate': 'already received → ACK {seq}',
  'trace.receiver.outOfOrder':
    'DATA {seq} out of order (expected #{abs}): discarded, repeats ACK {ack}',
  'trace.receiver.outOfWindow': 'DATA {seq} outside the window: discarded',
  'trace.receiver.deliver': 'delivers to the upper layer #{from}…#{last}',
  'trace.sender.ackOld': 'ACK {seq} is old, already superseded: ignored',
  'trace.sender.dupAck': 'ACK {seq} duplicate no. {count}',
  'trace.sender.fastRetransmit': '3 duplicate ACKs: fast retransmit of DATA {seq} (#{abs})',
  'trace.sender.fastRetransmitSkipped':
    '3 duplicate ACKs, but segment #{abs} has already been retransmitted: no fast retransmit',
  'trace.sender.rttSample':
    'RTT sample on segment #{abs}: {rtt} ms → SRTT {srtt} ms, RTTVAR {rttvar} ms, RTO {rto} ms',
  'trace.sender.rttKarn': 'no RTT sample: the ACK covers retransmitted segment #{abs} (Karn)',
  'trace.sender.rtoBackoff': 'backoff: RTO doubles to {rto} ms',
  'trace.receiver.tcpDuplicate': 'DATA {seq} already received (#{abs}): discarded',
  'trace.receiver.sendAck': 'sends ACK {ack} (next expected byte) with window {win} bytes',
  'trace.receiver.sendAck.sack':
    'sends ACK {ack} (next expected byte) with window {win} bytes and SACK {blocks} (bytes already received past the hole)',
  'trace.sender.slowStart': 'loss: ssthresh = {ssthresh}, cwnd = {cwnd}, slow start',
  'trace.sender.congestionAvoidance': 'cwnd {cwnd} ≥ ssthresh {ssthresh}: congestion avoidance',
  'trace.sender.fastRecovery': 'ssthresh = {ssthresh}, cwnd = ssthresh + 3 = {cwnd}, fast recovery',
  'trace.sender.fastRecoveryEnd': 'new ACK: fast recovery ends, cwnd = ssthresh = {cwnd}',
  'trace.sender.partialAck':
    'partial ACK {seq}: segment #{abs} retransmitted at once, cwnd = {cwnd}, still in fast recovery',
  'trace.sender.partialAckResent':
    'partial ACK {seq}: segment #{abs} already retransmitted (SACK), cwnd = {cwnd}, still in fast recovery',
  'trace.sender.sackRetransmit':
    'SACK: DATA {seq} (#{abs}) is missing below the SACKed segments, retransmitted',
  'trace.sender.windowUpdate': 'ACK {seq} updates the window: rwnd = {rwnd} segments',
  'trace.sender.zeroWindow': 'rwnd = 0: the sender stops and starts the persist timer ({rto} ms)',
  'trace.sender.persistProbe': 'persist timer: probe DATA {seq} (#{abs})',
  'trace.sender.windowOpen': 'the window reopens: rwnd = {rwnd} segments',
  'trace.sender.probeAck': 'ACK {seq} with rwnd = 0: the window is still closed',
  'trace.sender.syn': 'opens the connection: sends SYN 0 (real ISN {isn})',
  'trace.sender.synRetransmit': 'retransmits SYN 0',
  'trace.sender.established': 'SYN-ACK received: sends ACK {ack}, connection open (ESTABLISHED)',
  'trace.sender.synAckDuplicate': 'repeated SYN-ACK: ACK {ack} was lost, sends it again',
  'trace.sender.fin': 'no more data: sends FIN {seq} (FIN_WAIT_1)',
  'trace.sender.finRetransmit': 'retransmits FIN {seq}',
  'trace.sender.finAcked':
    'ACK {ack} acknowledges the FIN: waits for the server’s FIN (FIN_WAIT_2)',
  'trace.sender.peerFin': 'server FIN: sends ACK {ack} and waits in TIME_WAIT for {duration} ms',
  'trace.sender.peerFinDuplicate':
    'repeated server FIN: the last ACK was lost, sends ACK {ack} again and restarts TIME_WAIT ({duration} ms)',
  'trace.sender.closed': 'TIME_WAIT over: connection closed (CLOSED)',
  'trace.sender.reset': 'FIN arrived after the connection closed: replies with RST',
  'trace.receiver.syn': 'SYN received (client ISN {isn}): SYN_RCVD',
  'trace.receiver.synDuplicate': 'repeated SYN: the server’s timer retransmits the SYN-ACK',
  'trace.receiver.synAckRetransmit': 'timeout: retransmits SYN-ACK',
  'trace.receiver.established': 'ACK {ack} received: connection open (ESTABLISHED)',
  'trace.receiver.fin': 'FIN {seq} received: the client is done (CLOSE_WAIT)',
  'trace.receiver.finOutOfOrder':
    'FIN {seq} before the missing data: remembered, repeats ACK {ack}',
  'trace.receiver.finDuplicate': 'FIN {seq} already received: repeats ACK {ack}',
  'trace.receiver.close': 'the application has read everything: sends FIN, ACK {ack} (LAST_ACK)',
  'trace.receiver.finRetransmit': 'timeout: retransmits FIN, ACK {ack}',
  'trace.receiver.closed': 'last ACK received: connection closed (CLOSED)',
  'trace.receiver.reset': 'RST received: connection closed (CLOSED)',
  'trace.sender.timeout.syn': 'TIMEOUT on the SYN',
  'trace.sender.timeout.fin': 'TIMEOUT on the FIN',
  'trace.sender.rttSample.syn':
    'RTT sample from the opening (SYN → SYN-ACK): {rtt} ms → SRTT {srtt} ms, RTTVAR {rttvar} ms, RTO {rto} ms',
  'trace.sender.rttKarn.syn': 'no RTT sample: the SYN was retransmitted (Karn)',
  'trace.receiver.sendSynAck':
    'sends SYN-ACK: seq 0 (real ISN {isn}), ACK {ack}, window {win} bytes',
  'frame.syn': 'SYN {seq} (real ISN {isn})',
  'frame.synAck': 'SYN-ACK, seq {own} and ACK {seq} (server’s real ISN {isn})',
  'frame.fin': 'client FIN {seq}',
  'frame.finServer': 'server FIN, seq {own} and ACK {seq}',
  'frame.rst': 'RST: the connection is already closed',
  'stage.connState': 'state {state}',
  'stage.isn':
    'Real initial sequence number (ISN): {isn}. On the channel and in the drawing the numbers are relative, as in Wireshark: SYN = 0, data from 1.',
  'stage.timeWait': 'TIME_WAIT: the client waits 2·MSL before closing',
  'stats.sent.tip.conn':
    'Client segments that use up sequence numbers: data, SYN and FIN, retransmissions included.',
  'stats.retx.tip.conn':
    'Client data, SYN and FIN transmitted again; the percentage is of the segments sent. SYN-ACK and FIN retransmitted by the server are counted among the ACKs and the timeouts.',
  'stats.acks.tip.conn':
    'Acknowledgement and control segments: the ACKs (the client’s too), the SYN-ACK, the server FIN and the RST, retransmissions included.',
  'stats.timeouts.tip.conn':
    'Expiries of the retransmission timers, of both the client and the server (SYN-ACK and FIN). The end of TIME_WAIT does not count.',
  'trace.receiver.full': 'DATA {seq} (#{abs}): buffer full, discarded',
  'trace.receiver.delayAck':
    'DATA {seq} in order: delayed ACK, waits for the next segment (at most 2·L/R)',
  'trace.receiver.delayedAckTimeout': 'no other segment within 2·L/R: sends ACK {ack}',
  'trace.receiver.windowUpdate':
    'the application has read: sends ACK {ack} with window {win} bytes',
  'event.lost': '{frame} lost',
  'event.overflow': '{frame} discarded: bottleneck queue full',
  'event.dropped': '{frame} deleted by the user',
  'event.faster': '{frame} sped up',
  'event.slower': '{frame} slowed down',
  'event.wrongDelivery': 'WRONG DELIVERY: message {payload} instead of {expected}',
  'event.reordered': '{frame} delayed by the channel: it can arrive after frames sent later',
  'event.reordered.tcp': '{frame} delayed by the channel: it can arrive after segments sent later',
  'event.copy': 'The channel duplicates {frame}: a copy will arrive',
  'frame.copy': ', channel copy',
  'legend.f.copy': 'Copy created by the channel (duplication)',
  'params.advanced': 'Advanced channel',
  'params.advanced.on': 'on',
  'params.advanced.what': 'Variable delays, reordering and copies of frames and ACKs',
  'params.advanced.what.tcp': 'Variable delays, reordering and copies of segments and ACKs',
  'params.jitter': 'Jitter',
  'params.jitter.help': '{min} to {max} s per trip',
  'params.jitter.off': 'Off: every frame takes {min} s',
  'params.jitter.off.tcp': 'Off: every segment takes {min} s',
  'params.reorder': 'Reordering',
  'params.reorder.help': 'Frame or ACK delayed by 2–4 L/R: it can arrive after frames sent later',
  'params.reorder.help.tcp':
    'Segment or ACK delayed by 2–4 L/R: it can arrive after segments sent later',
  'params.duplicate': 'Duplication',
  'warn.timeoutEarly':
    'With variable delays a round trip can take up to {rtt} s: the timeout ({timeout} s) may expire too early and cause needless retransmissions.',
  'warn.timeoutEarly.tip':
    'This is intended: a fixed timeout is not enough on a real channel. TCP measures round-trip times while it transmits and adapts the timeout (RTO).',
  'warn.wrap':
    'Warning: a late frame or ACK can arrive after the sequence numbers have wrapped around and be taken for a new one, even with Ws ≤ {safe}. Increase k or reduce Ws.',
  'warn.wrap.saw':
    'Warning: Stop-and-Wait assumes a channel that keeps the order. With reordering or copies an old frame or ACK can be taken for a new one.',
  'warn.wrap.tip':
    'The limits hold if the channel keeps the order: a late frame can arrive when its number already means a new frame. TCP uses 32-bit numbers and a maximum lifetime.',
  'stats.retxArrived': 'Resent, already arrived',
  'stats.retxArrived.tip':
    'Retransmissions of frames the receiver had already received (or that were on their way). In Go-Back-N they include frames that arrived out of order and were discarded.',
  'stats.retxArrived.tip.tcp':
    'Retransmissions of segments the receiver had already received (or that were on their way).',
  'stats.multiArrived': 'Arrived more than once',
  'stats.multiArrived.tip':
    'Data frames that reached the receiver more than once: retransmissions or channel copies.',
  'stats.multiArrived.tip.tcp':
    'Data segments that reached the receiver more than once: retransmissions or channel copies.',
  'lang.it': 'Italiano',
  'lang.en': 'English',
  'ph.open': 'ARQ techniques: explanation',
  'ph.title': 'ARQ techniques',
  'ph.close': 'Close the protocol explanation',
  'ph.tabs': 'Protocols',
  'ph.how.title': 'Sender and receiver',
  'ph.seq.title': 'Sequence numbers and window',
  'ph.eff.title': 'Efficiency',
  'ph.pro.title': 'Pros and cons',
  'ph.try.title': 'Try it',
  'ph.now': 'Now in the simulator: a = {a} and Ws = {n}, so U = {u}.',
  'ph.f.data': 'DATA {seq}',
  'ph.f.retx': 'DATA {seq} (retx)',
  'ph.timer.one': 'timer',
  'ph.timer.frame': 'timer {seq}',
  'ph.timeout': 'timeout',
  'ph.n.ok': '{seq} ✓ → ACK {seq}',
  'ph.n.discard': '{seq} discarded → ACK {ack} dup',
  'ph.n.buffer': '{seq} buffered → ACK {seq}',
  'ph.n.deliver': '{seq} ✓ → ACK {seq}, delivers {from}…{to}',
  'ph.saw.idea':
    'The sender sends one frame and stops: it waits for the ACK before sending the next one. If the ACK does not arrive before the timeout, it retransmits the same frame.',
  'ph.saw.figLabel':
    'Stop-and-Wait space-time diagram: frame 1 is lost and retransmitted after the timeout',
  'ph.saw.fig':
    'Frame 1 is lost (✕): the receiver does not answer, the sender’s timer expires and the frame is sent again. Here a\u00A0=\u00A02.',
  'ph.saw.s':
    'Sender: a single frame waiting for its ACK and a single timer, started when the last bit of the frame has left.',
  'ph.saw.r':
    'Receiver: accepts the frame with the expected number, delivers it to the upper layer and answers with the ACK.',
  'ph.saw.ack':
    'The ACK carries the number of the acknowledged frame. If an ACK is lost, the frame arrives again: the receiver recognises the duplicate, discards it and repeats the ACK.',
  'ph.saw.seq':
    'One bit is enough: numbers alternate 0, 1, 0, 1… (hence the name alternating-bit protocol). They are only needed to recognise duplicates.',
  'ph.saw.eff':
    'U = T_{tx} / (T_{tx} + 2·T_{prop}) = 1 / (1 + 2a): in each cycle the channel works only for T_{tx}.',
  'ph.saw.loss': 'Every loss costs a whole timeout of idle waiting.',
  'ph.saw.pro': 'Pros: very simple; the receiver only remembers one number, no buffer.',
  'ph.saw.con': 'Cons: with a large a the channel is almost always idle (with a = 12, U = 4 %).',
  'ph.saw.try1':
    'Move the distance from 1 to 12 and watch the theoretical U: it drops from 33 % to 4 %.',
  'ph.saw.try2': 'Delete a data frame with a click: the timer expires and the frame is sent again.',
  'ph.saw.try3':
    'Delete an ACK: the frame arrives again, the receiver discards it as a duplicate and repeats the ACK.',
  'ph.gbn.idea':
    'The sender may send up to Ws frames without waiting for ACKs (sliding window). The receiver accepts frames only in order (Wr = 1): after a loss it discards the following ones, and on timeout the sender retransmits everything from that frame on (“go back N”, hence the name).',
  'ph.gbn.figLabel':
    'Go-Back-N space-time diagram with Ws = 4: frame 1 is lost, 2 and 3 are discarded and then retransmitted',
  'ph.gbn.fig':
    'Ws = 4. Frame 1 is lost: the receiver discards 2 and 3 and repeats ACK 0 (dup), which the sender ignores. When the timer expires the sender retransmits 1, 2 and 3. Here a\u00A0=\u00A02.',
  'ph.gbn.s':
    'Sender: a window of Ws frames and a single timer, tied to the oldest unacknowledged frame (base). Every new ACK slides the window and restarts the timer.',
  'ph.gbn.r':
    'Receiver: waits for one number only. The expected frame is delivered; any other frame is discarded and the ACK of the last in-order frame is repeated.',
  'ph.gbn.ack':
    'Cumulative ACK: ACK n acknowledges n and all previous frames, so a lost ACK is covered by the next one.',
  'ph.gbn.seq':
    'With k bits numbers go from 0 to 2^{k} − 1 and the window must satisfy Ws ≤ 2^{k} − 1 (with k = 3: Ws ≤ 7). With Ws = 2^{k} an old retransmitted frame can be mistaken for a new one.',
  'ph.gbn.eff':
    'Without losses: U = Ws / (1 + 2a), at most 100 %. With Ws ≥ 1 + 2a the channel is always busy.',
  'ph.gbn.loss':
    'Every loss costs the retransmission of the whole window: with a large a and frequent losses the channel fills up with copies.',
  'ph.gbn.pro': 'Pros: simple receiver with no buffer; a single timer.',
  'ph.gbn.con': 'Cons: after a loss, frames that arrived fine are retransmitted too.',
  'ph.gbn.try1':
    'With distance 5.5 (1 + 2a = 12) raise Ws from 1 to 7: the theoretical U grows from about 8 % to 58 %.',
  'ph.gbn.try2':
    'Delete a frame in the middle of the window: the following ones are discarded (“dup” ACKs) and on timeout they are all sent again.',
  'ph.gbn.try3':
    'Push Ws beyond the safe maximum and raise the ACK loss: sooner or later a wrong delivery shows up (red box).',
  'ph.sr.idea':
    'As in Go-Back-N the sender sends up to Ws frames without waiting, but the receiver keeps out-of-order frames in a buffer and acknowledges each one with its own ACK. Only the lost frame is retransmitted.',
  'ph.sr.figLabel':
    'Selective Repeat space-time diagram with Ws = 4: frame 1 is lost, 2 and 3 are buffered and only 1 is retransmitted',
  'ph.sr.fig':
    'Ws = 4. Frame 1 is lost: 2 and 3 go into the buffer and get their ACK. Only frame 1’s timer expires and the frame is sent again; when it arrives, the receiver delivers 1, 2 and 3 together. Here a\u00A0=\u00A02.',
  'ph.sr.s':
    'Sender: a window of Ws frames and one timer for each frame waiting for its ACK. The window slides when the oldest frame (base) is acknowledged.',
  'ph.sr.r':
    'Receiver: a window of Wr slots, usually Wr = Ws. It accepts every frame that falls inside, keeps it in the buffer and delivers to the upper layer only in-order blocks. With Wr = 1 it accepts only the expected frame, like Go-Back-N.',
  'ph.sr.ack':
    'Individual ACK: ACK n acknowledges frame n only. A duplicate already received is discarded, but the ACK is repeated. With Wr < Ws a frame outside the window gets a cumulative ACK “≤ n”, the last frame delivered in order.',
  'ph.sr.seq':
    'The receiver’s new window and the sender’s old one must never share a number: Ws + Wr ≤ 2^{k} must hold. With Wr = Ws this becomes Ws ≤ 2^{k−1}, half of the available numbers (with k = 3: Ws ≤ 4); with Wr = 1 Ws can reach 2^{k} − 1, as in Go-Back-N.',
  'ph.sr.eff': 'Without losses it equals Go-Back-N: U = Ws / (1 + 2a), at most 100 %.',
  'ph.sr.loss':
    'Every loss costs a single retransmission: with losses the useful efficiency stays higher than with Go-Back-N.',
  'ph.sr.pro': 'Pros: no useless retransmissions.',
  'ph.sr.con':
    'Cons: the receiver needs a buffer of Wr frames (usually Wr = Ws) and the sender Ws timers; for the same k the window is half as large.',
  'ph.sr.try1':
    'Delete a frame: the following ones go into the buffer (receiver row) and only the lost one is sent again.',
  'ph.sr.try2':
    'Set data frame loss to 20 %, let it run and compare Retransmitted and Useful efficiency with Go-Back-N.',
  'ph.sr.try3':
    'With k = 3 try Ws = 5: the window is not safe and an old frame can be delivered as new.',
  'view.tabs': 'View',
  'view.windows': 'Windows',
  'view.diagram': 'Diagram',
  'dg.label': 'Space-time diagram of the simulation; the event log reports the same facts as text',
  'dg.zoomIn': 'Enlarge the time scale',
  'dg.zoomOut': 'Shrink the time scale',
  'dg.toStart': 'Back to the start of the diagram',
  'dg.toEnd': 'Go to the end: the diagram follows the simulation again',
  'dg.export': 'Export SVG',
  'dg.export.tip': 'Save the whole diagram, from t = 0 to now, as an SVG image',
  'dg.data': 'DATA {seq}',
  'dg.ack': 'ACK {seq}',
  'dg.ackDupN': 'ACK {seq} dup {n}',
  'dg.ackDup': 'ACK {seq} dup',
  'dg.timeout': 'timeout',
  'dg.note.receiver.accept': '{seq} ✓',
  'dg.note.receiver.buffer': '{seq} buffered',
  'dg.note.receiver.tcpDuplicate': '{seq} duplicate',
  'dg.note.receiver.duplicate': '{seq} duplicate',
  'dg.note.receiver.outOfOrder': '{seq} discarded',
  'dg.note.receiver.outOfWindow': '{seq} out of window',
  'dg.note.receiver.full': '{seq} buffer full',
  'dg.note.receiver.windowUpdate': 'read: rwnd {rwnd}',
  'dg.note.receiver.syn': 'SYN → SYN_RCVD',
  'dg.note.receiver.synDuplicate': 'repeated SYN',
  'dg.note.receiver.synAckRetransmit': 'SYN-ACK retransmitted',
  'dg.note.receiver.established': 'ESTABLISHED',
  'dg.note.receiver.fin': 'FIN → CLOSE_WAIT',
  'dg.note.receiver.finOutOfOrder': 'FIN out of order',
  'dg.note.receiver.finDuplicate': 'duplicate FIN',
  'dg.note.receiver.close': 'FIN → LAST_ACK',
  'dg.note.receiver.finRetransmit': 'FIN retransmitted',
  'dg.note.receiver.closed': 'CLOSED',
  'dg.note.receiver.reset': 'RST → CLOSED',
  'dg.note.receiver.deliver': 'delivers #{from}…#{last}',
  'dg.wrongShort': 'wrong delivery',
  'dg.note.wrongDelivery': 'WRONG DELIVERY: {payload} instead of {expected}',
  'dg.tip.sent': 'sent at t = {t} s',
  'dg.tip.arrived': 'arrived at t = {t} s',
  'dg.tip.lost': 'lost at t = {t} s',
  'dg.tip.dropped': 'deleted at t = {t} s',
  'dg.tip.timer': 'Timer of frame #{abs}',
  'dg.tip.timer.tcp': 'Timer of segment #{abs}',
  'dg.tip.timerRunning': 'Timer: started at t = {start} s, still running',
  'dg.tip.timerStopped': 'Timer: started at t = {start} s, stopped at t = {stop} s by the ACK',
  'dg.tip.timerRestarted': 'Timer: started at t = {start} s, restarted at t = {stop} s',
  'dg.win.expected': 'expected {seq}',
  'dg.win.expected.tcp': 'rcv_nxt {seq}',
  'dg.win.zero': '[ ] zero window',
  'dg.head.sWin': 'Window',
  'dg.head.rWin': 'Window',
  'dg.explain.seq':
    'Sequence number of the data frame: it goes from 0 to {max}, then starts again.',
  'dg.explain.retx': 'Dashed border: it is a retransmission.',
  'dg.explain.accept': '✓ accepted: it was the expected frame, the receiver delivers it.',
  'dg.explain.buffer': '▢ buffered: out of order but inside the window, the receiver keeps it.',
  'dg.explain.discard':
    '✕ discarded: the receiver does not accept it (out of order, duplicate or outside the window).',
  'dg.explain.ack': 'ACK n: the acknowledgement the receiver sends to the sender.',
  'dg.explain.ackDup':
    'dup: it repeats an ACK already sent, because the frame that arrived does not move the receiver forward.',
  'dg.explain.sWin':
    'Sender window: the sequence numbers it may send without waiting for an ACK. It moves forward with every new ACK.',
  'dg.explain.rWin':
    'Receiver window: the sequence numbers it accepts, even out of order. It moves forward with every delivery.',
  'dg.explain.rcvNxt':
    'rcv_nxt: the next expected byte. The TCP receiver also keeps out-of-order segments and always replies with ACK rcv_nxt.',
  'dg.explain.expected':
    'The sequence number the receiver is waiting for: it accepts only that one and discards the others.',
  'dg.header':
    '{protocol} · k = {k} · Ws = {n} · Wr = {wr} · a = {a} · timeout {to} s · data loss {ld} · ACK loss {la}',
  'dg.headerTime': 'ARQ Simulator · space-time diagram from t = 0 to t = {t} s',
  'info.tabs': 'Statistics and log',
  'info.stats': 'Statistics',
  'ex.menu': 'Examples',
  'ex.placeholder': 'Examples…',
  'ex.tip':
    'Ready-made scenarios, with parameters and actions already set and a box that says what to watch.',
  'path.label': 'Example path',
  'path.prev': '‹ Previous',
  'path.next': 'Next ›',
  'path.position': 'Example {n} of {total}',
  'path.prev.aria': 'Previous example: {title}',
  'path.next.aria': 'Next example: {title}',
  'ex.observe': 'What to watch',
  'ex.close': 'Close the example explanation',
  'ph.try.open': '▶ See the example',
  'ex.done':
    'End of the example: the simulation is paused so you can study it. Press Play to go on.',
  'lesson.toggle': 'With questions',
  'lesson.intro':
    'With questions: the simulation stops before the important moments and asks you what will happen. The full explanation appears at the end of the example.',
  'lesson.number': 'Question {n} of {total}',
  'lesson.answers': 'Answers',
  'lesson.right': 'Right.',
  'lesson.wrong': 'Not quite: the right answer is the one marked ✓.',
  'lesson.continue': 'Continue',
  'lesson.mark.right': '(right answer)',
  'lesson.mark.wrong': '(your answer, wrong)',
  'lesson.summary': 'Questions: {right} right answers out of {total}.',
  'lesson.summary.one': 'Questions: 1 right answer out of {total}.',
  'q.saw-frame-perso.1': 'Frame 1 was deleted before arriving. What happens now?',
  'q.saw-frame-perso.1.a1': 'The receiver notices it is missing and asks for it again.',
  'q.saw-frame-perso.1.a2': 'The sender waits for the timer to expire, then resends frame 1.',
  'q.saw-frame-perso.1.a3': 'The sender moves on to frame 2: frame 1 is lost for good.',
  'q.saw-frame-perso.1.why':
    'The receiver got nothing, so it can neither answer nor ask for anything. Only the sender’s timer reveals the loss: when it expires, frame 1 is sent again.',
  'q.gbn-perdita.1':
    'Frame 2 was deleted. What will the receiver do with frames 3, 4 and 5 when they arrive?',
  'q.gbn-perdita.1.a1': 'It keeps them in its buffer until 2 arrives.',
  'q.gbn-perdita.1.a2': 'It delivers them to the upper layer at once.',
  'q.gbn-perdita.1.a3':
    'It discards them and repeats the ACK of the last frame received in order, 1.',
  'q.gbn-perdita.1.why':
    'In Go-Back-N the receiver accepts only the frame it expects, 2: it discards all the others and repeats ACK 1 (a duplicate).',
  'q.gbn-perdita.2': 'The timer of frame 2 is about to expire. What will the sender resend?',
  'q.gbn-perdita.2.a1': 'Only frame 2.',
  'q.gbn-perdita.2.a2': 'Frame 2 and all those sent after it: 3, 4 and 5.',
  'q.gbn-perdita.2.a3': 'Nothing: it waits for another ACK.',
  'q.gbn-perdita.2.why':
    'The receiver discarded 3, 4 and 5, so the sender must resend them all: it goes back (Go-Back-N). That is the price of a receiver without a buffer.',
  'q.sr-perdita.1':
    'The same fault with Selective Repeat: frame 2 was deleted. What will the receiver do with frames 3, 4 and 5?',
  'q.sr-perdita.1.a1': 'It keeps them in its buffer and sends an ACK for each.',
  'q.sr-perdita.1.a2': 'It discards them and repeats ACK 1.',
  'q.sr-perdita.1.a3': 'It delivers them at once: 2 will arrive later.',
  'q.sr-perdita.1.why':
    'The Selective Repeat receiver has a buffer: it keeps out-of-order frames and acknowledges them one by one. It does not deliver them yet, because the upper layer must receive them in order.',
  'q.sr-perdita.2': 'The timer of frame 2 expires. What does the sender resend?',
  'q.sr-perdita.2.a1': 'Frame 2 and all those after it.',
  'q.sr-perdita.2.a2': 'Nothing: the ACKs of 3, 4 and 5 are enough.',
  'q.sr-perdita.2.a3': 'Only frame 2.',
  'q.sr-perdita.2.why':
    'Each frame has its own timer and its own ACK: 3, 4 and 5 are already acknowledged, so only 2 is sent again.',
  'q.sr-perdita.3': 'The resent frame 2 is about to arrive. What will the receiver deliver?',
  'q.sr-perdita.3.a1': 'Only frame 2: the others were discarded.',
  'q.sr-perdita.3.a2': 'Frames 2, 3, 4 and 5 together, in order.',
  'q.sr-perdita.3.a3': 'Frame 2, then it waits for the sender to resend 3, 4 and 5.',
  'q.sr-perdita.3.why':
    'With 2 the sequence is complete: the receiver delivers 2 and the frames it kept in its buffer in one go.',
  'q.tcp-ack-cumulativo.1':
    'ACK 200, which acknowledges segment 100, was deleted. What happens to segment 100?',
  'q.tcp-ack-cumulativo.1.a1': 'Its timer expires and the sender resends it.',
  'q.tcp-ack-cumulativo.1.a2': 'The receiver notices that the ACK is lost and sends it again.',
  'q.tcp-ack-cumulativo.1.a3': 'Nothing: ACK 300, arriving right after, acknowledges 100 too.',
  'q.tcp-ack-cumulativo.1.why':
    'A TCP ACK says “I have received everything up to this byte”: ACK 300 also covers segment 100. No timeout and no retransmission.',
  'q.tcp-rto.1':
    '200 was lost: 2 duplicate ACK 200s have arrived, then nothing more. What will happen?',
  'q.tcp-rto.1.a1': 'When the RTO expires the sender resends 200.',
  'q.tcp-rto.1.a2': 'The sender makes a fast retransmit at once.',
  'q.tcp-rto.1.a3': 'The sender resends 200, 300 and 400.',
  'q.tcp-rto.1.why':
    'The window is 3 segments: only 2 left after 200, so there are 2 duplicates and the third never comes. The sender waits for the timer and resends only the oldest unacknowledged segment. Meanwhile the RTO doubles (backoff): if it were lost again, the sender would wait twice as long.',
  'q.tcp-rto.2':
    '200 has been resent and the receiver has 300 and 400 in its buffer. Which ACK will reach the sender?',
  'q.tcp-rto.2.a1': 'ACK 300',
  'q.tcp-rto.2.a2': 'ACK 500',
  'q.tcp-rto.2.a3': 'Another duplicate ACK 200',
  'q.tcp-rto.2.why':
    'With 200 the hole is filled and the receiver answers with the next byte it expects: a single ACK 500 acknowledges 200, 300 and 400.',
  'q.tcp-jitter.1':
    'Segment 0 has already arrived (look at the receiver), but its ACK is not back yet and the initial RTO is 4 s. What happens?',
  'q.tcp-jitter.1.a1': 'Nothing: the sender knows the segment arrived.',
  'q.tcp-jitter.1.a2':
    'The timer expires and the sender resends segment 0, even though it had arrived.',
  'q.tcp-jitter.1.a3': 'The receiver sends a second ACK.',
  'q.tcp-jitter.1.why':
    'The sender cannot see the receiver: it only knows the ACKs. If an ACK takes longer than the RTO, the timer expires and the segment is resent for nothing. This is why the RTO must follow the measured times.',
  'q.tcp-jitter.2':
    'Now every ACK brings an RTT sample and the RTO adapts: SRTT + 4·RTTVAR. How many timeouts will there be in the rest of the minute?',
  'q.tcp-jitter.2.a1': 'One each time a trip takes longer than usual.',
  'q.tcp-jitter.2.a2': 'More than before, because the RTO goes down.',
  'q.tcp-jitter.2.a3': 'None: the RTO stays above the measured times.',
  'q.tcp-jitter.2.why':
    'RTTVAR measures how much the times vary and 4·RTTVAR acts as a margin: with this jitter no ACK arrives after the RTO expires.',
  'q.tcp-fast-retransmit.1':
    'Segment 200 was lost and the sender has already received 2 duplicate ACK 200s. What will it do when the third one arrives?',
  'q.tcp-fast-retransmit.1.a1': 'Nothing special: it waits for the RTO to expire.',
  'q.tcp-fast-retransmit.1.a2': 'It resends 200 and all the following segments.',
  'q.tcp-fast-retransmit.1.a3': 'It resends 200 at once, without waiting for the timeout.',
  'q.tcp-fast-retransmit.1.why':
    'Three duplicate ACKs say that the segments after 200 are arriving while 200 is missing: TCP resends it at once (fast retransmit). Only 200, because the others are already in the receiver buffer.',
  'q.tcp-fast-retransmit.2':
    'The resent 200 is about to arrive and the receiver has segments 300 to 700 in its buffer. Which ACK will it send?',
  'q.tcp-fast-retransmit.2.a1': 'ACK 800',
  'q.tcp-fast-retransmit.2.a2': 'ACK 300',
  'q.tcp-fast-retransmit.2.a3': 'ACK 200, one more duplicate',
  'q.tcp-fast-retransmit.2.why':
    'With 200 the hole is filled: the receiver delivers 200 to 700 and answers with the next byte it expects, 800. A single cumulative ACK acknowledges everything.',
  'q.tcp-riordino.1':
    'Segment 300 is late: 400, 500 and 600 overtook it and their duplicate ACK 300s are on their way back. What will the sender do?',
  'q.tcp-riordino.1.a1': 'It resends 300: for the sender 3 duplicates mean a loss.',
  'q.tcp-riordino.1.a2': 'Nothing: it knows 300 is only late.',
  'q.tcp-riordino.1.a3': 'It waits for the timeout, to be sure.',
  'q.tcp-riordino.1.why':
    'The sender only sees the ACKs and cannot tell a late segment from a lost one: at the third duplicate it makes a fast retransmit.',
  'q.tcp-riordino.2':
    'The original 300 had already arrived; now the resent copy arrives too. What does the receiver do with it?',
  'q.tcp-riordino.2.a1': 'It delivers it again to the upper layer.',
  'q.tcp-riordino.2.a2':
    'It discards it, because 300 has already been received, and answers with an ACK.',
  'q.tcp-riordino.2.a3': 'It puts it in the buffer in place of the original.',
  'q.tcp-riordino.2.why':
    'The receiver recognises the copy from its sequence number, already acknowledged, and discards it. The retransmission was useless: the price of reordering mistaken for a loss.',
  'q.tcp-finestra-zero.1':
    'The sender received rwnd = 0 and stopped. The ACK in which the receiver announced the reopened window was deleted. What happens?',
  'q.tcp-finestra-zero.1.a1': 'Both stay stuck, for ever.',
  'q.tcp-finestra-zero.1.a2':
    'The receiver sends the announcement again when a timer of its own expires.',
  'q.tcp-finestra-zero.1.a3': 'When the persist timer expires the sender sends a probe.',
  'q.tcp-finestra-zero.1.why':
    'The receiver has no timer for its ACKs. This is why the sender, with the window at zero, starts the persist timer and sends a probe segment when it expires: the answer announces the real window.',
  'q.tcp-slow-start.1':
    'cwnd has grown 1, 2, 4, 8: it doubles every RTT. Once it reaches ssthresh = 10, how will it grow?',
  'q.tcp-slow-start.1.a1': 'It keeps doubling.',
  'q.tcp-slow-start.1.a2': 'By about 1 segment per RTT (congestion avoidance).',
  'q.tcp-slow-start.1.a3': 'It stops growing.',
  'q.tcp-slow-start.1.why':
    'Above ssthresh TCP proceeds with care: +1/cwnd for each ACK, about +1 segment per RTT. This is congestion avoidance.',
  'q.tcp-slow-start.2':
    'The bottleneck queue discarded a segment and duplicate ACKs are arriving. At the third, what does Tahoe do?',
  'q.tcp-slow-start.2.a1': 'ssthresh = cwnd/2 and cwnd goes back to 1: slow start again.',
  'q.tcp-slow-start.2.a2': 'cwnd is halved and goes on from there.',
  'q.tcp-slow-start.2.a3': 'cwnd stays the same: it is only a fast retransmit.',
  'q.tcp-slow-start.2.why':
    'Tahoe treats every loss the same way: ssthresh at half of cwnd and a restart from 1. Slow start quickly brings cwnd back to ssthresh, then growth becomes linear again.',
  'q.tcp-dente-di-sega.1':
    'A new loss at the bottleneck: 2 duplicate ACKs have arrived and the third is coming. What does Reno do?',
  'q.tcp-dente-di-sega.1.a1': 'Like Tahoe: cwnd = 1 and slow start.',
  'q.tcp-dente-di-sega.1.a2': 'Nothing, until the timer expires.',
  'q.tcp-dente-di-sega.1.a3':
    'It resends, halves ssthresh and enters fast recovery with cwnd = ssthresh + 3.',
  'q.tcp-dente-di-sega.1.why':
    'The duplicates say that segments keep arriving: the network is not stuck. Reno does not restart from 1 but enters fast recovery, and inflates cwnd by 1 for every further duplicate.',
  'q.tcp-dente-di-sega.2':
    'The first new ACK, acknowledging the resent segment, is about to arrive. What will cwnd be?',
  'q.tcp-dente-di-sega.2.a1': '1, as after a timeout.',
  'q.tcp-dente-di-sega.2.a2': 'ssthresh, half of its value before the loss.',
  'q.tcp-dente-di-sega.2.a3': 'As now: ssthresh + 3, plus the duplicates.',
  'q.tcp-dente-di-sega.2.why':
    'When fast recovery ends cwnd drops to ssthresh and grows linearly from there: the multiplicative decrease of the sawtooth.',
  'q.tcp-tahoe-reno.1':
    'Segment 1200 was deleted; when the sender notices, cwnd will be 13. With Reno, what will cwnd be after fast recovery?',
  'q.tcp-tahoe-reno.1.a1': '1',
  'q.tcp-tahoe-reno.1.a2': 'About half: ssthresh = 6.5',
  'q.tcp-tahoe-reno.1.a3': '13, as before',
  'q.tcp-tahoe-reno.1.why':
    'Reno halves: ssthresh = cwnd/2 = 6.5 and, at the end of fast recovery, cwnd = ssthresh. Tahoe would restart from 1 instead: try it in the Congestion control menu.',
  'q.tcp-tahoe-reno.2':
    'The same moment, with Tahoe. What will cwnd do when the 3 duplicate ACKs arrive?',
  'q.tcp-tahoe-reno.2.a1': 'It goes back to 1 and climbs in slow start up to ssthresh = 6.5.',
  'q.tcp-tahoe-reno.2.a2': 'It is halved to 6.5.',
  'q.tcp-tahoe-reno.2.a3': 'It stays at 13.',
  'q.tcp-tahoe-reno.2.why':
    'Tahoe has no fast recovery: after the fast retransmit cwnd goes back to 1 and slow start brings it up to ssthresh = 6.5. This is why at the pause it has delivered fewer segments.',
  'q.tcp-newreno.1':
    '1300 has been resent, but 1600 was lost too. ACK 1600 is about to arrive, acknowledging 1300, 1400 and 1500. What does Reno do?',
  'q.tcp-newreno.1.a1':
    'It leaves fast recovery: for Reno this is a new ACK, the loss is repaired.',
  'q.tcp-newreno.1.a2': 'It resends 1600 at once.',
  'q.tcp-newreno.1.a3': 'It goes back to slow start with cwnd = 1.',
  'q.tcp-newreno.1.why':
    'Reno can repair only one hole: the first new ACK ends fast recovery and cwnd drops to ssthresh. It will find out later that 1600 is missing too.',
  'q.tcp-newreno.2': 'After ACK 1600, 2 duplicate ACK 1600s have arrived. How will 1600 be resent?',
  'q.tcp-newreno.2.a1': 'With a fast retransmit, at the third duplicate.',
  'q.tcp-newreno.2.a2': 'It will not be resent: the next cumulative ACK will cover it.',
  'q.tcp-newreno.2.a3': 'Only when the timer expires: a third duplicate will not come.',
  'q.tcp-newreno.2.why':
    'There are only 2 duplicates, so no fast retransmit: 1600 is resent when the timer expires, and cwnd goes back to 1. NewReno avoids exactly this: try it in the Congestion control menu.',
  'q.tcp-newreno.3':
    'The same moment, with NewReno. ACK 1600 does not cover everything that was in flight when 1300 was lost. What does NewReno do?',
  'q.tcp-newreno.3.a1': 'It leaves fast recovery, like Reno.',
  'q.tcp-newreno.3.a2':
    'It treats it as a partial ACK: it resends 1600 at once and stays in fast recovery.',
  'q.tcp-newreno.3.a3': 'It waits for 3 duplicate ACK 1600s.',
  'q.tcp-newreno.3.why':
    'An ACK that covers only part of what was in flight reveals the next hole: NewReno resends 1600 at once and stays in fast recovery until everything is acknowledged. No timeout.',
  'ex.saw-distanza.title': 'Stop-and-Wait: how much distance matters',
  'ex.saw-distanza.text':
    'With a = 1 the sender transmits for a third of the cycle: theoretical U 33 %. Set Distance (in frames) to 12 in the Parameters panel: the frame takes an ever smaller part of the cycle and U drops to 4 %.',
  'ex.saw-frame-perso.title': 'Stop-and-Wait: a lost frame',
  'ex.saw-frame-perso.text':
    'Data frame 1 is deleted halfway. The receiver gets nothing and does not answer: the sender’s timer expires and frame 1 is sent again (dashed border in the diagram).',
  'ex.saw-ack-perso.title': 'Stop-and-Wait: a lost ACK',
  'ex.saw-ack-perso.text':
    'Frame 1 arrives, but its ACK is deleted. At the timeout the sender retransmits frame 1: the receiver recognises it as a duplicate, discards it and repeats the ACK.',
  'ex.gbn-finestra.title': 'Go-Back-N: how much the window matters',
  'ex.gbn-finestra.text':
    'With Ws = 1 Go-Back-N behaves like Stop-and-Wait: theoretical U about 8 %. Raise Sender window Ws up to 7 and watch theoretical U and Measured utilisation grow.',
  'ex.gbn-perdita.title': 'Go-Back-N: a frame lost in the middle of the window',
  'ex.gbn-perdita.text':
    'Frame 2 is deleted. Frames 3, 4 and 5 arrive out of order: the receiver discards them and repeats ACK 1 (dup). At the timeout the sender retransmits 2 and every frame after it.',
  'ex.gbn-finestra-errata.title': 'Go-Back-N: window too large',
  'ex.gbn-finestra-errata.text':
    'k = 2 (seq 0…3) and Ws = 4, one above the safe maximum. The receiver accepts frames 0…3, but their ACKs are deleted. The sender retransmits the old 0…3: the receiver now expects seq 0 of the new frame and accepts the old 0 in its place. Wrong delivery (red box).',
  'ex.sr-perdita.title': 'Selective Repeat: a lost frame',
  'ex.sr-perdita.text':
    'The same fault as in the Go-Back-N example: frame 2 is deleted. Frames 3, 4 and 5 are buffered and get their own ACK; only the timer of 2 expires, and only 2 is resent. When it arrives, the receiver delivers 2…5 together.',
  'ex.sr-confronto.title': 'Go-Back-N versus Selective Repeat, with losses',
  'ex.sr-confronto.text':
    'It starts in Go-Back-N with 20 % of data frames lost and stops by itself after a minute: note Retransmitted and Useful efficiency. Then choose Selective Repeat in the protocol menu: the simulation restarts with the same losses (exactly the same frames are lost) and stops again after a minute, so the comparison is fair.',
  'ex.sr-finestra-errata.title': 'Selective Repeat: window too large',
  'ex.sr-finestra-errata.text':
    'k = 3 (seq 0…7) and Ws = 5, above the safe maximum of 4. The receiver accepts frames 0…4 and moves its window to 5 6 7 0 1, but the ACKs are deleted. The sender retransmits the old frame 0: for the receiver seq 0 is inside the window, so it keeps it as if it were the new frame 8. Wrong delivery.',
  'ex.sr-finestra-receiver.title': 'Selective Repeat: receiver window Wr = 1 versus Wr = Ws',
  'ex.sr-finestra-receiver.text':
    'The same fault as in “Selective Repeat: a lost frame”, but with receiver window Wr = 1: the receiver accepts only the frame it is waiting for. Frame 2 is deleted; 3, 4 and 5 arrive outside the window: the receiver discards them and replies ACK ≤1 (cumulative), which the sender ignores because it already has ACK 1. The timers of 2, 3, 4 and 5 expire one after another and the four frames are sent again: note Timeouts and Retransmitted. Then set Wr to 4 (= Ws) in the Parameters panel: same fault, 3, 4 and 5 are buffered and only 2 is resent. In exchange, with Wr = 1 the rule Ws + Wr ≤ 2^k allows Ws up to 7.',
  'ex.saw-jitter.title': 'Stop-and-Wait: variable delay (jitter)',
  'ex.saw-jitter.text':
    'No frame is lost, but every trip takes a little more or less time (jitter ± 50 %). The timeout (3.5 s) is just above the average round trip (3 s): the ACK of frame 0 arrives late, the timer expires and the sender retransmits a frame that had already arrived. The receiver discards the duplicate and repeats the ACK, which the sender ignores. Look at “Resent, already arrived” and “Arrived more than once”. TCP avoids this waste by adapting the timeout to the measured times (RTO).',
  'ex.adv-riordino.title': 'Go-Back-N versus Selective Repeat, with reordering',
  'ex.adv-riordino.text':
    'No losses, but the channel randomly delays 30 % of frames and ACKs, which arrive after frames sent later. Go-Back-N discards out-of-order frames and retransmits the whole window at the timeout. After a minute note Retransmitted and Delivered, then choose Selective Repeat in the protocol menu: same delays on the same frames, but out-of-order frames go into the buffer. With k = 4 the window Ws = 4 is safe even with reordering.',
  'ex.adv-copie.title': 'Selective Repeat: duplicated frames and ACKs',
  'ex.adv-copie.text':
    'Sometimes the channel also delivers a copy (dotted border) of a frame or an ACK. The receiver recognises the copy by its sequence number: it discards it and repeats the ACK. The sender ignores the ACK it already received. No data is delivered twice.',
  'ex.sr-giro.title': 'Selective Repeat: an old frame taken for a new one',
  'ex.sr-giro.text':
    'k = 3 and Ws = 4, the safe maximum, no losses, but with reordering. ACK 0 is late: the timer expires and the retransmitted frame 0 is delayed in turn. Meanwhile the sequence numbers wrap around: when it arrives, the receiver keeps it as frame #8, which carries the same number 0. Wrong delivery (red slot). The limit Ws ≤ 2^(k−1) holds only if the channel keeps the order; TCP adds a maximum segment lifetime in the network (MSL).',
  'ph.fastRetx': 'fast retransmit',
  'ph.n.tcp.ok': '{seq} ✓ → ACK {ack}',
  'ph.n.tcp.buffer': '{seq} buffered → ACK {ack} dup {n}',
  'ph.n.tcp.deliver': '{seq} ✓ → ACK {ack}, delivers {from}…{to}',
  'ph.tcp.idea':
    'Selective Repeat resends only what is needed, but it wants one ACK per frame: if an ACK is lost, the frame goes again even though it had arrived. TCP numbers bytes, not segments: a segment carries the number of its first byte and the ACK gives the next expected byte, so it also acknowledges everything before it (cumulative ACK, like Go-Back-N). The receiver keeps out-of-order segments (like Selective Repeat). There is a single timer, with a timeout (RTO) that adapts to the measured times, and a loss is detected early from duplicate ACKs.',
  'ph.tcp.figLabel':
    'Space-time diagram of TCP with Ws = 4 and 100-byte segments: ACK 100 is lost and covered by ACK 200; segment 200 is lost and three duplicate ACK 200s trigger a fast retransmit',
  'ph.tcp.fig':
    'Ws = 4, 100-byte segments. ACK 100 is lost, but the following ACK 200 acknowledges both 0 and 100: no retransmission. Then segment 200 is lost: 300, 400 and 500 are buffered and each time the receiver replies ACK 200 (dup). At the third duplicate the sender resends 200 without waiting for the timeout; when it arrives, a single ACK 600 acknowledges everything. Here a\u00A0=\u00A02.',
  'ph.tcp.s':
    'Sender: snd_una is the first unacknowledged byte, snd_nxt the next one to send; at most Ws segments in flight. A single timer, on the oldest segment: on timeout only that one is resent and the RTO doubles (backoff). At the third duplicate ACK it resends at once (fast retransmit).',
  'ph.tcp.r':
    'Receiver: rcv_nxt is the next expected byte. It buffers out-of-order segments and delivers only in-order bytes to the upper layer.',
  'ph.tcp.ack':
    'Cumulative ACK: ACK n means “I have everything up to byte n − 1, I am waiting for byte n”. The receiver replies at once to every segment: if rcv_nxt does not advance, the ACK equals the previous one (duplicate).',
  'ph.tcp.seq':
    '32-bit numbers that count bytes: they wrap around only after 4 GB, so the window limit of the other protocols does not matter here. The RTO comes from RTT samples: SRTT (average), RTTVAR (variation) and RTO = SRTT + 4·RTTVAR. Karn’s algorithm: ACKs of retransmitted segments give no samples.',
  'ph.tcp.mss':
    'Each segment carries at most MSS bytes of data (here 100). On the Internet the MSS is usually 1460: Ethernet’s 1500-byte MTU minus 40 bytes of IP and TCP headers. A segment thus fits whole in one IP packet and one frame, and IP need not fragment it: losing a single fragment would force TCP to resend the whole segment.',
  'ph.tcp.eff':
    'Without losses it is like Go-Back-N and Selective Repeat: U = Ws / (1 + 2a), at most 100 %.',
  'ph.tcp.loss':
    'A loss in the middle of the window costs a single retransmission and no timeout (fast retransmit). If fewer than 3 segments leave after the lost one, the RTO has to expire.',
  'ph.tcp.pro':
    'Pros: resends only what is needed, notices losses early and adapts the timeout to the network.',
  'ph.tcp.con':
    'Cons: more complex sender and receiver; heavy reordering can cause useless fast retransmits.',
  'ph.tcp.try1':
    'Drop an ACK: the next one, cumulative, covers it and nothing is resent. With Selective Repeat the same fault costs a timeout.',
  'ph.tcp.try2':
    'With Ws = 3 segments drop a segment: only 2 duplicate ACKs arrive and the sender waits for the RTO.',
  'ph.tcp.try3':
    'Turn on jitter in the Advanced channel and watch SRTT, RTTVAR and RTO change next to the sender.',
  'ph.sr.try4':
    'With Wr = 1 a lost frame makes the following ones go again too; with Wr = Ws only the lost one is resent.',
  'ph.tab.tcp': 'Reliable TCP',
  'ph.tab.tcpcc': 'TCP: flow and congestion',
  'ph.tab.tcpconn': 'TCP: connection',
  'ph.open.title': 'Opening',
  'ph.close.title': 'Closing and TIME_WAIT',
  'ph.dack.title': 'Delayed ACK',
  'ph.tcpconn.idea':
    'So far sender and receiver were already ready to talk. In TCP, instead, the client (the sender here) opens a connection with the server before sending data and closes it at the end: the two stations agree on their starting numbers and each knows when the other has finished. SYN and FIN are header-only segments, but they consume a sequence number, like a byte: that is why they are acknowledged and, if lost, retransmitted. Each station goes through a series of states, written at the side.',
  'ph.tcpconn.figLabel':
    'Space-time diagram of the TCP connection: opening with SYN, SYN-ACK and ACK, one data segment, closing with FIN and ACK in each direction, client TIME_WAIT; client states on the left and server states on the right',
  'ph.tcpconn.fig':
    'Three-segment opening, one data segment (bytes 1…100), four-segment closing. The server closes as soon as its application has read everything, so its FIN leaves shortly after ACK 102. Here a\u00A0=\u00A02.',
  'ph.tcpconn.open':
    'The client sends a SYN with its initial number and moves to SYN_SENT. The server, listening (LISTEN), replies with a SYN-ACK: its own SYN plus the acknowledgement of the client’s, and moves to SYN_RCVD. The client receives the SYN-ACK, replies with an ACK and is ESTABLISHED: data can leave at once. The server becomes ESTABLISHED when the ACK arrives, or the first data segment, which also carries the acknowledgement. If the SYN is lost, only the client’s timer notices; if the SYN-ACK is lost, the server’s timer retransmits it.',
  'ph.tcpconn.seq':
    'The initial number (ISN) is chosen at random, so that segments of an old connection are not mistaken for new ones. Like Wireshark, the simulator shows relative numbers: the SYN is 0, data start from 1 and the FIN uses the number after the last byte. The real ISN is in the log and in the SENDER and RECEIVER tooltips.',
  'ph.tcpconn.close':
    'When the data are over, the client sends a FIN (FIN_WAIT_1). The server acknowledges it (CLOSE_WAIT) and the client waits in FIN_WAIT_2: the server can still send. When its application has finished, the server sends its own FIN (LAST_ACK) and closes as soon as the last ACK arrives. If a FIN is lost, the timer of its sender retransmits it. If a segment reaches a station that is already closed, the answer is an RST.',
  'ph.tcpconn.timeWait':
    'After the last ACK the client stays in TIME_WAIT for 2·MSL (twice the maximum lifetime of a segment in the network): if that ACK is lost, the server’s FIN comes back and the client can repeat it. Meanwhile old segments still travelling die out. In real systems 2·MSL is 1 to 4 minutes; the simulator uses four times the initial RTO.',
  'ph.tcpconn.dack':
    'A TCP receiver usually does not acknowledge every segment: after an in-order segment it waits for the next and acknowledges both together, but only for a fixed time (40–200 ms in real systems, at most 500 ms, RFC 1122; 2·L/R here, because time is compressed). ACKs are halved. An out-of-order segment, one that fills a hole or a duplicate get the ACK at once instead, so duplicate ACKs and fast retransmit do not change. Since cwnd grows by 1 per ACK, with the delayed ACK it grows more slowly: RFC 3465 proposes counting acknowledged bytes.',
  'ph.tcpconn.try1':
    'Opening and closing without losses: states, relative numbers and TIME_WAIT in the diagram.',
  'ph.tcpconn.try2':
    'The SYN and the last ACK are lost: the SYN leaves again, the server’s FIN comes back and TIME_WAIT restarts.',
  'ph.tcpconn.try3':
    'The slow start of TCP 7 with the delayed ACK: half the ACKs and a slower cwnd.',
  'ph.tcp.ackCovers': 'cumulative ACK {ack}',
  'ph.tcp.try4':
    'Drop a segment with Ws = 6: three duplicate ACKs arrive and the segment is resent before the timeout.',
  'ph.tcp.try5': 'With reordering a late segment triggers a useless fast retransmit.',
  'ph.flow.title': 'Flow control',
  'ph.cwnd.title': 'Congestion control',
  'ph.multi.title': 'Several losses in one window',
  'ph.cwnd': 'cwnd {n}',
  'ph.cc.round': '{n} segm.',
  'ph.tcpcc.idea':
    'So far the sender could keep Ws = Wr segments in flight. But the receiver may be slower than the sender, and the network in between slower than both: in the first case the receiver buffer fills up, in the second the router queues do, and the extra segments are lost. The sender sees neither: it infers them from what comes back, the window announced in the ACKs (flow control) and the losses (congestion control). It sends at most Ws = min(cwnd, rwnd) segments.',
  'ph.tcpcc.figLabel':
    'Space-time diagram of slow start: cwnd starts at 1 and grows by 1 at every ACK, so 1, 2 and 4 segments leave in the first three RTTs',
  'ph.tcpcc.fig':
    'Slow start, 100-byte segments, no losses. cwnd starts at 1: at every new ACK it grows by 1 and two segments leave, one taking the place of the acknowledged one and one more. Every RTT the segments in flight double: 1, 2, 4 (on the left), then 8. Here a\u00A0=\u00A02.',
  'ph.tcpcc.flow':
    'In every ACK the receiver announces how much free room its buffer has (rwnd, the receive window), so the sender does not fill it faster than the application reads. With rwnd = 0 the sender stops; the persist timer sends a probe now and then, because the ACK that reopens the window could be lost.',
  'ph.tcpcc.cwnd':
    'The sender also keeps cwnd, an estimate of how much traffic the network can take. Slow start: cwnd starts at 1 segment and grows by 1 for every new ACK, i.e. it doubles every RTT, up to ssthresh. Congestion avoidance: above ssthresh it grows by about 1 segment per RTT. A loss is the sign that the network is congested.',
  'ph.tcpcc.tahoeReno':
    'At every loss ssthresh = cwnd/2. Tahoe always restarts from cwnd = 1. Reno, with 3 duplicate ACKs, retransmits and does fast recovery (cwnd = ssthresh + 3), then resumes from ssthresh: this gives the sawtooth. On a timeout Reno too goes back to 1.',
  'ph.tcpcc.multi':
    'Reno copes with one loss per window. If two segments are lost in the same window, the first new ACK after the fast retransmit is “partial”: it acknowledges the first hole but stops at the second. Reno takes it as the end of fast recovery; too few duplicate ACKs arrive for the second hole, so a timeout is needed and cwnd goes back to 1. NewReno understands from the partial ACK where the next hole is: it retransmits it at once and stays in fast recovery until everything that was in flight at the loss has been acknowledged. Each hole costs one RTT instead of a timeout. In the cwnd chart the partial ACK is the hollow triangle.',
  'ph.tcpcc.sack':
    'With SACK (selective acknowledgements, RFC 2018) the ACK also lists up to 3 blocks of bytes already received beyond the hole, the most recent first. The sender marks those segments as acknowledged, like the frames acknowledged out of order in Selective Repeat, and sees where all the holes are: at each duplicate ACK after the fast retransmit it resends the next hole not yet resent (RFC 6675, simplified). So several holes are resent in the same RTT. The blocks are not a guarantee, because the receiver might discard that data: at a timeout the sender forgets them.',
  'ph.tcpcc.eff':
    'The window Ws changes over time, so U = Ws / (1 + 2a) no longer holds: the simulator shows the average cwnd (or the Average window, with a slow application) and the Measured utilization. Reno, which halves after 3 duplicate ACKs instead of going back to 1, stays closer to the maximum than Tahoe.',
  'ph.tcpcc.try1':
    'The application reads slowly: the window drops to zero and the persist timer is needed.',
  'ph.tcpcc.try2':
    'With Tahoe and a bottleneck watch cwnd grow in slow start, then in congestion avoidance.',
  'ph.tcpcc.try3': 'With Reno the same situation lasts two minutes: the sawtooth.',
  'ph.tcpcc.try4': 'Same scheduled loss with Reno and with Tahoe: compare the delivered segments.',
  'ph.tcpcc.try5':
    'Two scheduled losses with Reno and with NewReno: compare timeouts and delivered segments.',
  'ph.tcpcc.try6':
    'The same two losses with NewReno and SACK: both holes are resent in the same RTT.',
  'q.tcp-sack.1':
    '1300 has just been fast retransmitted. Another duplicate ACK 1300 is arriving, with SACK blocks 1700–1900 and 1400–1600. What does the sender do?',
  'q.tcp-sack.1.a1':
    'Nothing new: it waits for the ACK of the retransmission, as NewReno without SACK.',
  'q.tcp-sack.1.a2':
    'It resends 1600 at once: the blocks say it is the only one missing after 1300.',
  'q.tcp-sack.1.a3': 'It resends every segment from 1400 on.',
  'q.tcp-sack.1.why':
    'Between blocks 1400–1600 and 1700–1900 there is a hole: 1600 has not arrived. With SACK the sender resends it at the first duplicate after the fast retransmit, instead of finding out one RTT later with the partial ACK. Segments inside the blocks are not resent.',
  'q.tcp-sack.2':
    'ACK 1600 is arriving: it acknowledges 1300, 1400 and 1500, not everything that was in flight. What does NewReno with SACK do?',
  'q.tcp-sack.2.a1': 'It resends 1600 at once, as NewReno without SACK.',
  'q.tcp-sack.2.a2': 'It resends nothing: 1600 has already been resent. It stays in fast recovery.',
  'q.tcp-sack.2.a3': 'It leaves fast recovery: this is a new ACK.',
  'q.tcp-sack.2.why':
    'The ACK is partial, so NewReno stays in fast recovery; but 1600 has been on its way since the fourth duplicate and need not be sent again. Half a second later ACK 2700 arrives and fast recovery ends: one RTT earlier than without SACK.',
  'ex.tcp-ack-cumulativo.title': 'TCP 1 · From Selective Repeat to TCP: the cumulative ACK',
  'ex.tcp-ack-cumulativo.text':
    'New: bytes are counted, not frames; the ACK gives the next byte expected and acknowledges everything before it.\nSeen before: Selective Repeat (receiver with a buffer, sender window Ws).\nSegments of 100 bytes: segment 100 carries bytes 100…199 and the reply is ACK 200, “I am waiting for byte 200”. ACK 200 is deleted, but the sender does not suffer: ACK 300, which arrives right after, also acknowledges segment 100. No timeout, no retransmission. Then choose Selective Repeat in the protocol menu: same fault, but each ACK covers a single frame, the timer of frame 1 expires and the frame is sent again. TCP timers and duplicate ACKs come in steps 2–4.',
  'ex.tcp-fast-retransmit.title': 'TCP 4 · Three duplicate ACKs: fast retransmit',
  'ex.tcp-fast-retransmit.text':
    'New: at the third duplicate ACK the sender resends at once, without waiting for the RTO.\nSeen before: TCP 2 (duplicate ACKs and waiting for the RTO).\nWs = Wr = 6 segments: 200 is deleted. Segments 300, 400 and 500 arrive and are buffered: to each one the receiver replies ACK 200 (dup 1, 2, 3). At the third duplicate the sender resends 200 without waiting for the timeout. When it arrives, the gap is filled and a single ACK 800 acknowledges everything. In TCP 2, with Ws = 3 segments, there were only 2 duplicates and the sender had to wait for the RTO; the same happens when the last segment of a transfer is lost.',
  'ex.tcp-rto.title': 'TCP 2 · A lost segment: waiting for the RTO',
  'ex.tcp-rto.text':
    'New: a single timer, on the oldest unacknowledged segment; on timeout only that segment is resent and the RTO doubles (backoff).\nSeen before: TCP 1 (cumulative ACK).\nWs = Wr = 3 segments: 200 is deleted, 300 and 400 arrive and are buffered. To each one the receiver replies ACK 200, the byte it is still waiting for: an ACK equal to the previous one is called a duplicate (dup 1, 2). The sender waits for the timer to expire and resends only 200; when it arrives, a single ACK 500 acknowledges everything. With 3 duplicates the sender would not wait for the timeout (TCP 4); how the RTO is computed is shown in TCP 3.',
  'ex.tcp-jitter.title': 'TCP 3 · The RTO adapts to a variable delay',
  'ex.tcp-jitter.text':
    'New: the RTO is computed from RTT samples.\nNew parameter: Jitter (Advanced channel), here ± 50 %.\nSeen before: TCP 2 (timer and backoff).\nNo losses, but every trip takes a little more or less time. At first the initial RTO of 4 s applies, which is too short: the timer expires and the sender resends a segment that had already arrived. Then every ACK brings an RTT sample: next to the sender SRTT (the average), RTTVAR (how much it varies) and RTO = SRTT + 4·RTTVAR, which stays above the measured times. The ACK of a resent segment gives no sample, because it is unknown which transmission it answers (Karn’s algorithm). For the rest of the minute no timer expires: compare with the Stop-and-Wait example with jitter, which has a fixed timeout.',
  'ex.tcp-riordino.title': 'TCP 5 · Reordering fools fast retransmit',
  'ex.tcp-riordino.text':
    'New: a duplicate ACK does not necessarily mean that a segment is lost.\nNew parameter: Reordering (Advanced channel), here 30 % of segments and ACKs.\nSeen before: TCP 4 (fast retransmit).\nNo losses, but segment 300 is late: 400, 500 and 600 arrive first, and their 3 duplicate ACK 300s trigger a fast retransmit. The original 300 still arrives, so the retransmission is useless: the receiver discards it. This is why TCP waits for 3 duplicates and not 1: a little reordering must not be enough.',
  'dg.header.tcp':
    '{protocol} · MSS = {mss} bytes · Wr = {n} · a = {a} · initial RTO {to} s · data loss {ld} · ACK loss {la}',
  'view.cwnd': 'Congestion window',
  'view.cwnd.tip':
    'Chart of cwnd, the congestion window: how many segments the sender allows itself in flight, according to its estimate of the network. It grows while all goes well and drops at every loss; Ws = min(cwnd, rwnd).',
  'params.cc': 'Congestion control',
  'params.cc.none': 'None (fixed window)',
  'params.cc.tahoe': 'Tahoe',
  'params.cc.reno': 'Reno',
  'params.cc.newreno': 'NewReno',
  'params.cc.withDack': '{cc} + delayed ACK',
  'params.cc.withSack': '{cc} + SACK',
  'params.cc.help':
    'None: no cwnd, Ws = rwnd. Tahoe: back to 1 at each loss. Reno: halved on 3 duplicate ACKs. NewReno: Reno for several losses per window.\ncwnd starts at 1 (today at 10, RFC 6928).',
  'params.sack': 'SACK (selective ACKs)',
  'params.conn': 'Connection (open and close)',
  'params.conn.help':
    'The client opens the connection (SYN, SYN-ACK, ACK) and, once the segments are sent, closes it: FIN and ACK in each direction, then TIME_WAIT. Relative numbers as in Wireshark: SYN = 0, data from 1.',
  'params.segments': 'Segments to send',
  'params.segments.tip': 'How many data segments the client sends before closing the connection.',
  'params.dack': 'Delayed ACK',
  'params.dack.help':
    'The receiver acknowledges one in-order segment out of two: the first waits for the second, at most 2·L/R, then the ACK leaves on its own. Out-of-order segments, filled holes and duplicates get the ACK at once. In real systems the wait is 40–200 ms (at most 500 ms, RFC 1122), many times L/R. cwnd grows by 1 per ACK: with half the ACKs slow start is slower.',
  'params.sack.help':
    'With SACK each ACK also lists the blocks of bytes already received past the hole (up to 3, RFC 2018): the sender retransmits one hole per duplicate ACK, instead of one per RTT.',
  'params.read': 'Application reading',
  'params.read.now': 'immediate',
  'params.read.perSec': '{r} segm./s',
  'params.read.every': '1 every {s} s',
  'params.read.help.now':
    'Every segment is read as soon as it arrives: rwnd stays the whole buffer.',
  'params.read.help':
    'rwnd = buffer − unread segments. At rwnd 0 the sender stops and the persist timer starts.',
  'params.bottleneck': 'Router buffer',
  'params.bottleneck.none': 'unlimited',
  'params.bottleneck.help.none': 'Unlimited queue: the only losses are the random ones.',
  'params.bottleneck.help': 'At most {k} segments in the queue; more buffer means longer RTTs.',
  'phase.slowStart': 'slow start',
  'phase.congestionAvoidance': 'congestion avoidance',
  'phase.fastRecovery': 'fast recovery',
  'stage.window.cc': 'Ws (segments) = min(cwnd {cwnd}, rwnd {rwnd}) = {w}',
  'stage.window.rwnd': 'Ws (segments) = rwnd = {w} · Wr = {n}',
  'stage.senderInfo.cc': 'cwnd {cwnd}\nssthresh {ssthresh}\nphase {phase}',
  'stage.persist': 'persist timer',
  'stage.receiverInfo.rwnd': 'rcv_nxt {nxt}\nrwnd {rwnd} segm.',
  'stage.overflow': 'queue full: discarded',
  'frame.rwnd': ', window {w} bytes',
  'frame.sack': ', SACK {blocks}',
  'frame.probe': ', persist timer probe',
  'stats.cwndAvg': 'Average cwnd',
  'stats.cwndAvg.unit': 'segments',
  'stats.cwndAvg.tip':
    'Time average of the congestion window: with a changing window Ws / (1 + 2a) no longer applies.',
  'stats.overflow': 'Discarded by router',
  'stats.overflow.tip':
    'Segments discarded by the full bottleneck queue (not counted among the lost ones).',
  'stats.fastRetx': 'Fast retransmit',
  'stats.fastRetx.tip':
    'Retransmissions made at the third duplicate ACK, without waiting for the timeout.',
  'legend.r.unread': 'Received in order, not yet read by the application',
  'legend.f.overflow': 'Discarded by the full bottleneck queue',
  'legend.f.probe': 'Persist timer probe (zero window)',
  'legend.s.synFin':
    'SYN and FIN: slots before and after the data, because they consume a sequence number like a byte',
  'legend.f.ctlClient': 'Client SYN, FIN and RST: header only, its own number',
  'legend.f.ctlServer': 'Server SYN-ACK and FIN: its own number and the acknowledgement (ACK)',
  'legend.t.server':
    'Server timer: retransmits SYN-ACK and FIN; it sits above the receiver’s slots',
  'legend.t.timeWait': 'Client TIME_WAIT: 2·MSL, dotted track (not a timeout)',
  'legend.t.dack': 'Delayed ACK wait (2·L/R): small timer above the receiver’s slots',
  'legend.t.persist': 'Persist timer: with rwnd 0, a probe leaves when it expires',
  'dg.timeWait': 'TIME_WAIT',
  'dg.timeWaitRestarted': 'TIME_WAIT ↻',
  'dg.tip.timeWaitRestarted':
    'TIME_WAIT restarted: the server’s FIN came back, the client repeats the ACK and counts 2·MSL again',
  'dg.tip.timeWait': 'TIME_WAIT over: after 2·MSL the client closes the connection',
  'dg.tip.timerSyn': 'SYN timer',
  'dg.tip.timerFin': 'FIN timer',
  'dg.tip.serverTimer': 'Server timer: expired, it retransmits the SYN-ACK or the FIN',
  'dg.explain.serverState': 'Connection state reached by the server at that moment.',
  'dg.explain.state': 'Connection state reached by the client at that moment.',
  'dg.persist': 'persist',
  'dg.tip.persist': 'Persist timer expired: a probe leaves',
  'cw.label': 'Chart of cwnd, ssthresh and rwnd over time',
  'cw.axisTime': 't (s)',
  'cw.axisSegments': 'segments',
  'cw.timeout': 'timeout',
  'cw.fastRetransmit': 'fast retransmit',
  'cw.partialAck': 'partial ACK',
  'cw.header':
    'TCP {cc} · Wr = {n} segments · a = {a} · bottleneck {q} · reading {read} · average cwnd {avg}',
  'stats.windowAvg': 'Average window',
  'stats.windowAvg.tip':
    'Time average of the sender window Ws = rwnd: with a slow application Ws / (1 + 2a) no longer applies.',
  'ex.tcp-slow-start.title': 'TCP 7 · Congestion: slow start and congestion avoidance',
  'ex.tcp-slow-start.text':
    'New: the congestion window cwnd and the threshold ssthresh; the Tahoe variant.\nNew parameters: Congestion control (here Tahoe) and Router buffer (here 3 segments).\nSeen before: TCP 4 (3 duplicate ACKs), TCP 6 (receiver window).\nWatch the Congestion window view. At first cwnd = 1 and grows by 1 for every new ACK, so it doubles every RTT: this is slow start. The first time it stops at Wr (10 segments, the initial ssthresh). When too many segments reach the bottleneck queue, one is discarded (Discarded by router) and 3 duplicate ACKs come back. Tahoe sets ssthresh = cwnd/2 and restarts from cwnd = 1: slow start up to ssthresh, then growth becomes linear, about 1 segment per RTT (congestion avoidance), until the next loss.',
  'ex.tcp-dente-di-sega.title': 'TCP 8 · Reno and the sawtooth',
  'ex.tcp-dente-di-sega.text':
    'New: fast recovery; after 3 duplicate ACKs cwnd is halved instead of going back to 1.\nNew parameter: Reno in the Congestion control menu; bottleneck of 4 segments.\nSeen before: TCP 7 (slow start, congestion avoidance, Tahoe).\nTwo minutes with Reno. Each time the queue fills up a segment is discarded and 3 duplicate ACKs arrive: Reno sets ssthresh = cwnd/2, retransmits (fast retransmit) and enters fast recovery with cwnd = ssthresh + 3; at the first new ACK cwnd drops to ssthresh, without going back to 1. Then it grows linearly again until the queue is full: this is the sawtooth (additive increase, multiplicative decrease). No timeouts. Try Tahoe in the Congestion control menu and compare average cwnd and Measured utilization.',
  'ex.tcp-newreno.title': 'TCP 10 · Two losses in the same window: Reno versus NewReno',
  'ex.tcp-newreno.text':
    'New: NewReno, the fast recovery that repairs several holes in the same window.\nNew parameter: NewReno in the Congestion control menu.\nSeen before: TCP 8 (Reno), TCP 9 (same parameters, a single loss).\nSegments 1300 and 1600 are lost, deleted on purpose. With Reno: 3 duplicate ACKs, fast retransmit of 1300 and fast recovery. The ACK 1600 answering the retransmission is new, so Reno leaves fast recovery; but 1600 is missing too and fewer than 3 duplicates follow: a timeout is needed, and cwnd goes back to 1. Note Delivered at the pause, then choose NewReno in the Congestion control menu. For NewReno the ACK 1600 is partial, because it does not cover everything that was in flight at the loss: it retransmits 1600 at once and stays in fast recovery (cwnd drops by the amount acknowledged and grows by 1). No timeout, and at the pause many more segments have been delivered.',
  'ex.tcp-sack.title': 'TCP 11 · Two losses with SACK',
  'ex.tcp-sack.text':
    'New: SACK, selective acknowledgements (RFC 2018).\nNew parameter: the SACK checkbox under congestion control.\nSeen before: TCP 10 (same fault, NewReno without SACK), Selective Repeat (acknowledging single frames).\nSegments 1300 and 1600 are lost again. Now every duplicate ACK also carries the blocks already received past the hole: in the pill, “S1700–2200 +1” is the first block (bytes 1700 to 2199) and +1 says there is one more; all blocks are in the event log and in the diagram tooltip. In the sender window the SACKed segments turn green, as in Selective Repeat, but they stay in the window until the cumulative ACK covers them. At the third duplicate 1300 is fast retransmitted; at the fourth the sender sees that 1600 is missing too and retransmits it at once, without waiting for the partial ACK: fast recovery ends one RTT earlier than in TCP 10. Note Delivered at the pause, then untick SACK: the simulation restarts as TCP 10 with NewReno.',
  'ex.tcp-connessione.title': 'TCP 12 · Opening and closing the connection',
  'ex.tcp-connessione.text':
    'New: the connection. Before the data the client opens it (SYN, SYN-ACK, ACK) and at the end it closes it with four segments (FIN and ACK in each direction).\nNew parameter: the Connection (opening and closing) box, with the Segments to send.\nAlready seen: TCP 1 (numbers in bytes, cumulative ACK).\nThe numbers are relative, as in Wireshark: the SYN uses up number 0, the data start from 1 (1, 101, 201…) and the FIN takes the number after the last byte (401). The real initial number, random, is in the log and in the SENDER and RECEIVER tooltips. The server’s SYN-ACK reads «SYN 0 ACK 1»: its own number (0) and the acknowledgement of the client’s SYN (1). With ACK 1 the data leave at once. When the segments are over the client sends its FIN; the server acknowledges it and, once its application has read everything, sends its own FIN («FIN 1 ACK 402»). The client replies with ACK 2 and stays in TIME_WAIT for 2·MSL: 16 s here, 1 to 4 minutes in real systems. In the diagram the client’s states are on the left, the server’s on the right; in the Windows view they are in the variable boxes.',
  'ex.tcp-time-wait.title': 'TCP 13 · Lost SYN and lost last ACK: TIME_WAIT at work',
  'ex.tcp-time-wait.text':
    'New: losses while opening and closing, and what TIME_WAIT is for.\nAlready seen: TCP 12 (opening and closing), TCP 2 (timeout and backoff).\nThe first SYN is deleted: only the client’s timer notices, and when the initial RTO expires it retransmits the SYN and doubles the RTO. Because of Karn’s algorithm the first RTT sample does not come from the opening (the SYN was retransmitted) but from the first data segment. While closing, the client’s last ACK (ACK 2) is deleted: the server, in LAST_ACK, does not know whether its FIN arrived and retransmits it when its timer expires. The client is still in TIME_WAIT precisely for this: it replies again with ACK 2 and restarts the 2·MSL. Had it already closed, it would reply with an RST.',
  'ex.tcp-ack-ritardato.title': 'TCP 14 · Delayed ACK: half the ACKs, slower cwnd',
  'ex.tcp-ack-ritardato.text':
    'New: the delayed ACK (RFC 1122 and 5681): the receiver acknowledges one in-order segment out of two.\nNew parameter: the Delayed ACK checkbox.\nAlready seen: TCP 7 (same parameters, one ACK per segment), TCP 4 (duplicate ACKs).\nThe first segment arrives alone (cwnd = 1): the receiver waits for a second segment, at most 2·L/R (in the Windows view, the small timer above its slots), then sends the ACK. Later, with more segments in flight, one ACK covers two segments. Out of order, instead, the ACK leaves at once: duplicate ACKs and fast retransmit stay as in TCP 7. As in the textbook, the sender grows cwnd by 1 for each new ACK, not for each acknowledged segment: with half the ACKs, slow start and congestion avoidance are slower. Look at the Congestion window view and compare with TCP 7: at the pause ACK is about half and the first loss comes much later. In real systems the wait is 40–200 ms, many times L/R; here it is 2·L/R because time is compressed.',
  'q.tcp-ack-ritardato.1':
    'The first segment (seq 0) reached the receiver, which has not replied yet. What will happen?',
  'q.tcp-ack-ritardato.1.a1':
    'The receiver waits for a second segment until it arrives: the sender will time out.',
  'q.tcp-ack-ritardato.1.a2':
    'The second segment does not come (cwnd = 1): after 2·L/R the receiver sends ACK 100 on its own.',
  'q.tcp-ack-ritardato.1.a3':
    'The sender, seeing no ACK, sends the second segment to unblock the receiver.',
  'q.tcp-ack-ritardato.1.why':
    'The delayed ACK waits at most a fixed time (2·L/R here, 40–200 ms in real systems), then leaves anyway. The sender cannot send anything else: with cwnd = 1 the window is full until the ACK arrives.',
  'q.tcp-ack-ritardato.2':
    'cwnd = 6 and the sender is in congestion avoidance: cwnd grows by 1/cwnd for each new ACK. In TCP 7 going from 6 to 7 took about 5.4 s. And here?',
  'q.tcp-ack-ritardato.2.a1':
    'About the same time: in congestion avoidance the delayed ACK does not matter.',
  'q.tcp-ack-ritardato.2.a2':
    'About twice as long: one ACK arrives every two segments and cwnd grows per ACK, not per segment.',
  'q.tcp-ack-ritardato.2.a3': 'Half the time: each ACK acknowledges two segments.',
  'q.tcp-ack-ritardato.2.why':
    'cwnd grows by 1/cwnd for each new ACK, however many segments it acknowledges: with half the ACKs it takes about two RTTs instead of one. This is why RFC 3465 proposes counting acknowledged bytes instead of ACKs.',
  'q.tcp-connessione.1':
    'The server received the SYN and replied with the SYN-ACK («SYN 0 ACK 1»). When will the first data segment leave?',
  'q.tcp-connessione.1.a1': 'Right away: the client does not wait for the SYN-ACK.',
  'q.tcp-connessione.1.a2': 'When the SYN-ACK reaches the client, together with ACK 1.',
  'q.tcp-connessione.1.a3': 'Only once the server has received ACK 1.',
  'q.tcp-connessione.1.why':
    'The SYN-ACK tells the client that the server is ready: the client moves to ESTABLISHED, sends ACK 1 and, at the same moment, the data of the window. The server moves to ESTABLISHED when ACK 1 arrives (or, if that ACK is lost, the first data segment, which also carries ACK 1).',
  'q.tcp-connessione.2':
    'The client answered the server’s FIN with ACK 2 and is in TIME_WAIT. When will it move to CLOSED?',
  'q.tcp-connessione.2.a1': 'As soon as ACK 2 reaches the server.',
  'q.tcp-connessione.2.a2': 'When the server confirms that it received ACK 2.',
  'q.tcp-connessione.2.a3': 'After 2·MSL, 16 s here, even if nothing else arrives.',
  'q.tcp-connessione.2.why':
    'Nobody acknowledges the last ACK: the client cannot know whether it arrived. So it stays in TIME_WAIT for 2·MSL, ready to repeat it if the server’s FIN came back; meanwhile old segments still in the network die out. The server instead closes as soon as ACK 2 arrives.',
  'q.tcp-time-wait.1': 'The SYN was deleted. What will happen?',
  'q.tcp-time-wait.1.a1': 'The server notices and asks the client to repeat it.',
  'q.tcp-time-wait.1.a2':
    'When the initial RTO expires the client retransmits the SYN, and the RTO doubles.',
  'q.tcp-time-wait.1.a3': 'The client sends the data anyway: the SYN-ACK will arrive later.',
  'q.tcp-time-wait.1.why':
    'The server knows nothing about a connection that never reached it: only the client’s timer can notice the loss. As with data, on expiry the RTO doubles (backoff). Data cannot leave before the connection is open.',
  'q.tcp-time-wait.2':
    'The client’s last ACK (ACK 2) was deleted; the client is in TIME_WAIT, the server in LAST_ACK. What will happen?',
  'q.tcp-time-wait.2.a1': 'The server stays in LAST_ACK forever.',
  'q.tcp-time-wait.2.a2':
    'The server retransmits its FIN; the client, still in TIME_WAIT, repeats ACK 2 and restarts TIME_WAIT.',
  'q.tcp-time-wait.2.a3': 'When TIME_WAIT expires the client retransmits ACK 2.',
  'q.tcp-time-wait.2.why':
    'The server’s FIN is not acknowledged, so its timer expires and the FIN leaves again. The client is still there thanks to TIME_WAIT: it replies with ACK 2 and counts 2·MSL again. The client never retransmits the last ACK on its own: an ACK has no timer.',
  'q.saw-distanza.1':
    'Frame 0 is leaving the sender. With a = 1 the trip lasts as long as transmitting one frame. When will frame 1 leave?',
  'q.saw-distanza.1.a1': 'As soon as frame 0 has been fully sent, after 1 frame time.',
  'q.saw-distanza.1.a2': 'When frame 0 reaches the receiver, after 2 frame times.',
  'q.saw-distanza.1.a3': 'When ACK 0 arrives, after 3 frame times (1 + 2a).',
  'q.saw-distanza.1.why':
    'Stop-and-Wait waits for the ACK before sending the next frame: the transmission (1) plus the round trip (2a). That is why U = 1/(1 + 2a) = 1/3.',
  'q.saw-ack-perso.1':
    'Frame 1 arrived and was delivered, but its ACK was deleted. What does the sender do?',
  'q.saw-ack-perso.1.a1': 'It sends frame 2: the receiver already has frame 1.',
  'q.saw-ack-perso.1.a2': 'It waits for the receiver to repeat the ACK on its own.',
  'q.saw-ack-perso.1.a3': 'When the timer expires, it retransmits frame 1.',
  'q.saw-ack-perso.1.why':
    'The sender does not know that frame 1 arrived: it only sees that no ACK comes back. When the timer expires it retransmits the frame, just as if the frame had been lost.',
  'q.saw-ack-perso.2':
    'The retransmitted frame 1 is about to arrive. The receiver had already delivered it. What does it do?',
  'q.saw-ack-perso.2.a1': 'It discards it as a duplicate and repeats ACK 1.',
  'q.saw-ack-perso.2.a2': 'It delivers it to the upper layer again.',
  'q.saw-ack-perso.2.a3': 'It discards it without replying: it had already sent the ACK.',
  'q.saw-ack-perso.2.why':
    'The receiver recognises the duplicate from its sequence number (it now expects seq 0) and does not deliver it. It does repeat ACK 1, because the first one was lost: otherwise the sender would keep retransmitting.',
  'q.gbn-finestra.1':
    'Ws = 1: frame 0 has left and its ACK will come back after more than 3 s. What does the sender do meanwhile?',
  'q.gbn-finestra.1.a1': 'It sends frames 1, 2, 3… right away: Go-Back-N does not wait for ACKs.',
  'q.gbn-finestra.1.a2': 'It retransmits frame 0 until the ACK arrives.',
  'q.gbn-finestra.1.a3':
    'Nothing: with Ws = 1 it may have only one unacknowledged frame, so it waits for ACK 0.',
  'q.gbn-finestra.1.why':
    'The send window says how many frames may be in flight without an ACK. With Ws = 1 Go-Back-N behaves like Stop-and-Wait and the channel stays empty most of the time.',
  'q.gbn-finestra-errata.1':
    'k = 2: the numbers are 0…3. The receiver accepted frames 0…3 and now expects seq 0 of frame #4. No ACK reached the sender, which retransmitted the old 0…3. What does the receiver do with the old frame 0?',
  'q.gbn-finestra-errata.1.a1': 'It accepts it as frame #4 and delivers it: wrong delivery.',
  'q.gbn-finestra-errata.1.a2': 'It recognises it as a duplicate, discards it and repeats ACK 3.',
  'q.gbn-finestra-errata.1.a3': 'It keeps it aside until frame #4 arrives.',
  'q.gbn-finestra-errata.1.why':
    'The receiver sees only the sequence number: the old frame 0 has the same number as frame #4, which it expects, and there is no way to tell them apart. With Go-Back-N, Ws ≤ 2^k − 1 = 3 must hold.',
  'q.sr-confronto.1':
    'Go-Back-N: frame 0 was lost; 1, 2 and 3 are in flight and will arrive. Which frames will leave again when frame 0’s timer expires?',
  'q.sr-confronto.1.a1': 'Only frame 0.',
  'q.sr-confronto.1.a2': 'Frames 0, 1, 2 and 3.',
  'q.sr-confronto.1.a3': 'None: the receiver will ask for frame 0.',
  'q.sr-confronto.1.why':
    'The Go-Back-N receiver discards 1, 2 and 3 because they are out of order, so the sender sends them all again with frame 0. With 20 % losses this waste happens often: you see it in Retransmitted.',
  'q.sr-confronto.2':
    'Selective Repeat, with the same losses: frame 0 was lost; 1, 2 and 3 are in flight and will arrive. Which frames will leave again when frame 0’s timer expires?',
  'q.sr-confronto.2.a1': 'Only frame 0.',
  'q.sr-confronto.2.a2': 'Frames 0, 1, 2 and 3.',
  'q.sr-confronto.2.a3': 'None: the receiver will ask for frame 0.',
  'q.sr-confronto.2.why':
    'The Selective Repeat receiver keeps 1, 2 and 3 in its buffer and acknowledges them one by one: only frame 0 leaves again. At the end compare Retransmitted and Useful efficiency with the Go-Back-N values.',
  'q.sr-finestra-errata.1':
    'k = 3: the numbers are 0…7. The receiver accepted frames 0…4 and its window is now 5 6 7 0 1. The ACKs were deleted and the old, retransmitted frame 0 is about to arrive. What does the receiver do?',
  'q.sr-finestra-errata.1.a1': 'It discards it as a duplicate and repeats ACK 0.',
  'q.sr-finestra-errata.1.a2': 'It discards it because it is outside the window.',
  'q.sr-finestra-errata.1.a3': 'It puts it in the buffer as if it were the new frame #8.',
  'q.sr-finestra-errata.1.why':
    'Seq 0 is inside the window 5 6 7 0 1, in the place of frame #8: the receiver cannot know it is old. The two windows overlap because Ws + Wr = 10 exceeds 2^k = 8.',
  'q.sr-finestra-receiver.1':
    'With Wr = 1 the receiver accepts only the frame it expects. Frame 2 was deleted and 3 is about to arrive. What does the receiver do with 3?',
  'q.sr-finestra-receiver.1.a1': 'It puts it in the buffer and sends ACK 3.',
  'q.sr-finestra-receiver.1.a2':
    'It discards it and replies ACK ≤1: everything up to 1 has arrived.',
  'q.sr-finestra-receiver.1.a3': 'It discards it without replying.',
  'q.sr-finestra-receiver.1.why':
    '3 is outside the receive window, which holds only 2, so it does not go into the buffer. ACK ≤1 tells the sender nothing new: it already has ACK 1 and ignores it.',
  'q.sr-finestra-receiver.2':
    'The sender has received only ACKs 0 and 1. Frame 2’s timer is about to expire. What happens?',
  'q.sr-finestra-receiver.2.a1':
    'At 2’s timeout, 2, 3, 4 and 5 leave again together, as in Go-Back-N.',
  'q.sr-finestra-receiver.2.a2': 'Only 2 leaves again: 3, 4 and 5 are in the receiver’s buffer.',
  'q.sr-finestra-receiver.2.a3':
    'The timers of 2, 3, 4 and 5 expire one after the other and each frame leaves again on its own.',
  'q.sr-finestra-receiver.2.why':
    'In Selective Repeat every frame has its own timer. The receiver discarded 3, 4 and 5 without acknowledging them, so they all expire: four timeouts and four retransmissions. With Wr = 4 it would have kept them in its buffer.',
  'q.saw-jitter.1':
    'Frame 0 arrived and its ACK is on its way, slowed down by jitter. The sender’s timer (3.5 s) is about to expire. What happens?',
  'q.saw-jitter.1.a1':
    'The timer expires and the sender retransmits frame 0, although it had already arrived.',
  'q.saw-jitter.1.a2': 'The sender notices that the ACK is on its way and waits.',
  'q.saw-jitter.1.a3': 'The receiver delivers frame 0 a second time.',
  'q.saw-jitter.1.why':
    'The sender cannot see what is on the channel: it only knows that the ACK has not arrived yet. A timeout too close to the round-trip time causes useless retransmissions.',
  'q.saw-jitter.2':
    'The receiver discarded the copy of frame 0 and repeated ACK 0. The sender already had ACK 0 and now expects ACK 1. What will it do when the repeated ACK 0 arrives?',
  'q.saw-jitter.2.a1': 'It retransmits frame 1.',
  'q.saw-jitter.2.a2': 'It ignores it: frame 0 is already acknowledged.',
  'q.saw-jitter.2.a3': 'It retransmits frame 0 again.',
  'q.saw-jitter.2.why':
    'An ACK for a frame already acknowledged carries no new information and the sender ignores it. The damage of the early timeout remains: one extra frame and one extra ACK on the channel.',
  'q.adv-riordino.1':
    'Go-Back-N: frame 4 was delayed by the channel and 5 will arrive before it. What does the receiver do with 5?',
  'q.adv-riordino.1.a1': 'It discards it and repeats ACK 3.',
  'q.adv-riordino.1.a2': 'It puts it in the buffer and sends ACK 5.',
  'q.adv-riordino.1.a3': 'It delivers it at once.',
  'q.adv-riordino.1.why':
    'The Go-Back-N receiver accepts only the frame it expects, 4: it discards 5 although nothing was lost. The sender will have to retransmit it together with the other discarded frames.',
  'q.adv-riordino.2':
    'Selective Repeat, with the same delays: frame 4 was delayed by the channel and 5 will arrive before it. What does the receiver do with 5?',
  'q.adv-riordino.2.a1': 'It discards it and repeats ACK 3.',
  'q.adv-riordino.2.a2': 'It puts it in the buffer and sends ACK 5.',
  'q.adv-riordino.2.a3': 'It delivers it at once.',
  'q.adv-riordino.2.why':
    'The Selective Repeat receiver keeps 5 in its buffer and acknowledges it; when 4 arrives it delivers 4, 5 and 6 together. This time the delay costs no retransmission.',
  'q.adv-copie.1':
    'Frame 0 has already been delivered, but the channel made a copy of it, which is about to arrive. What does the receiver do?',
  'q.adv-copie.1.a1': 'It delivers it again.',
  'q.adv-copie.1.a2': 'It discards it and repeats ACK 0.',
  'q.adv-copie.1.a3': 'It keeps it in the buffer as a new frame.',
  'q.adv-copie.1.why':
    'The receiver now expects frames 2…5: seq 0 belongs to a frame already received. It discards it and repeats ACK 0, in case the first one was lost.',
  'q.adv-copie.2':
    'A second ACK 0 is about to reach the sender: the one the receiver repeated for the copy. Frame 0 is already acknowledged. What does the sender do?',
  'q.adv-copie.2.a1': 'It ignores it.',
  'q.adv-copie.2.a2': 'It retransmits frame 0.',
  'q.adv-copie.2.a3': 'It moves the window forward by one more place.',
  'q.adv-copie.2.why':
    'ACK 0 acknowledges nothing new, so the sender ignores it. Copies cost only some bandwidth: no data is delivered twice.',
  'q.sr-giro.1':
    'k = 3, Ws = Wr = 4. The receiver delivered frames 0…6 and its window is now 7 0 1 2. Frame 0, retransmitted at 4.3 s and heavily delayed by the channel, is about to arrive. What does the receiver do?',
  'q.sr-giro.1.a1': 'It discards it: it is a copy of frame 0, already delivered.',
  'q.sr-giro.1.a2': 'It discards it because it is outside the window.',
  'q.sr-giro.1.a3': 'It keeps it in the buffer as frame #8, which has the same number 0.',
  'q.sr-giro.1.why':
    'Seq 0 is inside the window 7 0 1 2: for the receiver it is frame #8. When 7 arrives it delivers them together: wrong delivery. The limit Ws ≤ 2^(k−1) is not enough if the channel holds a frame back for so long.',
  'ex.tcp-tahoe-reno.title': 'TCP 9 · Tahoe versus Reno, same loss',
  'ex.tcp-tahoe-reno.text':
    'New: a direct comparison between restarting from 1 and halving cwnd.\nSeen before: TCP 7 (Tahoe), TCP 8 (Reno).\nNo bottleneck: only segment 1200 is lost, deleted on purpose. The sender notices from the 3 duplicate ACKs, when cwnd has already reached 13. With Reno: ssthresh = 6.5, fast recovery and, at the first new ACK, congestion avoidance from 6.5. Note Delivered at the pause, then choose Tahoe in the Congestion control menu: the simulation restarts with the same loss, but cwnd goes back to 1 and climbs again in slow start. At the pause Tahoe has delivered fewer segments.',
  'ex.tcp-finestra-zero.title': 'TCP 6 · Flow control: the zero window',
  'ex.tcp-finestra-zero.text':
    'New: in every ACK the receiver announces the free space in its buffer (rwnd); with rwnd = 0 the sender stops and the persist timer starts.\nNew parameter: Application reading, here one segment every 2 s.\nSeen before: TCP 1 (cumulative ACK), TCP 2 (timer).\nReceiver window Wr = 4 segments. Segments received and not yet read fill it: rwnd drops to 0 and ACK 400 w0 stops the sender. When the application reads, the receiver announces that the window has reopened (ACK 400 w100), but this ACK is deleted: the sender waits, and so does the receiver. The sender’s persist timer expires and sends a probe, segment 400: the receiver now has room, accepts it and the ACK reopens the window. Without the persist timer the two would wait forever.',
  'dg.header.flow': 'congestion control {cc} · bottleneck {q} · reading {read}',
  'params.receiverWindow': 'Receiver window Wr',
  'params.receiverWindow.help': 'Safe if Ws + Wr ≤ {m}: here Wr ≤ {safe}',
  'warn.safe.wr': 'Safe windows: with k = {k}, Ws + Wr ≤ {m} must hold; here {n} + {wr}.',
  'warn.safeIfOrdered.wr':
    'Windows within the limit (with k = {k}, Ws + Wr ≤ {m}; here {n} + {wr}): safe only without reordering or copies.',
  'warn.unsafe.wr':
    'Unsafe windows: with k = {k}, Ws + Wr ≤ {m} must hold; here {n} + {wr}. The receiver may mistake old frames for new ones.',
  'warn.tip.wr':
    'With k = {k} bits the numbers are 0…{max}. The sender retransmits up to Ws = {n} old frames, the receiver accepts Wr = {wr}: with Ws + Wr ≤ {m} they never mix. Outside the window: ACK “≤ n”.',
  'stage.cumulativeAck': 'outside the window → ACK ≤{ack}',
  'frame.ackCum': 'cumulative ACK ≤ {seq}',
  'dg.ackCum': 'ACK ≤{seq}',
  'trace.receiver.cumulativeAck':
    'DATA {seq} outside the window (expecting #{abs}): discarded, cumulative ACK ≤ {ack}',
  'dg.note.receiver.cumulativeAck': '{seq} out of window',
  'protocol.tip':
    'The ARQ protocol to simulate. Changing it restarts the simulation with the same parameters.',
  'ph.open.tip':
    'Guide to the protocols: the problem each one solves, how it works, examples to watch.',
  'lang.tip': 'Language of the interface and of the event log.',
  'stage.sender.tip':
    'Slots are the messages to send; the frame is the sender window.\nbase = first unacknowledged · next = next one to send.',
  'stage.receiver.tip':
    'Filled slots: frames delivered in order. The frame is the receiver window, the numbers it accepts.\nexpecting = next frame in order.',
  'stage.sender.tip.tcp':
    'Slots = segments, numbers in bytes.\nsnd_una = first unacknowledged byte · snd_nxt = next to send · SRTT, RTTVAR = RTT estimate, which gives the RTO.',
  'stage.receiver.tip.tcp':
    'TCP receiver: rcv_nxt is the next byte expected, which is the number in every ACK. With slow reading, rwnd is the free space in the buffer, announced in the ACKs.',
  'params.seqBits.tip':
    'Bits of the “sequence number” field in the header: numbers go from 0 to 2^k − 1 and then start again from 0.',
  'params.window.tip':
    'Ws: how many frames the sender may have in flight without waiting for an ACK. The more, the fuller the channel.',
  'params.window.tcp.tip':
    'Wr: slots in the receiver buffer for segments that have arrived and not yet been read. The free space is rwnd, announced in the ACKs; the sender keeps at most Ws = rwnd segments in flight (with congestion control Ws = min(cwnd, rwnd)).',
  'params.receiverWindow.tip':
    'Wr: how many frames the receiver accepts, even out of order, keeping them in its buffer. With Wr = 1 it accepts only the expected frame, like Go-Back-N.',
  'params.receiverWindow.tip.saw':
    'Wr: how many frames the receiver accepts. In Stop-and-Wait Wr = 1, like Ws: the receiver waits for a single frame, the one with the expected number (0 or 1), and discards copies.',
  'params.receiverWindow.tip.gbn':
    'Wr: how many frames the receiver accepts. In Go-Back-N Wr = 1: it accepts only the expected frame and discards out-of-order ones, which the sender will have to retransmit. With Wr > 1 it becomes Selective Repeat.',
  'params.distance.tip':
    'a = propagation / transmission (L/R): how many frames fit on the channel one behind the other.',
  'params.distance.tip.tcp':
    'a = propagation / transmission (L/R): how many segments fit on the channel one behind the other.',
  'params.timeout.tip':
    'How long the sender waits for the ACK before retransmitting. Too short: needless retransmissions; too long: time lost.',
  'params.timeout.tcp.tip': 'TCP’s timeout until there is a round-trip (RTT) sample.',
  'params.lossData.tip':
    'Probability that the channel loses a data frame. Each frame is lost at random, independently of the others.',
  'params.lossData.tip.tcp':
    'Probability that the channel loses a data segment. Each segment is lost at random, independently of the others.',
  'params.lossAck.tip':
    'Probability that the channel loses an ACK: the frame has arrived, but the sender does not know it and sooner or later retransmits it.',
  'params.jitter.tip':
    'Each trip takes a little more or less than the propagation time, but frames never overtake each other.',
  'params.jitter.tip.tcp':
    'Each trip takes a little more or less than the propagation time, but segments never overtake each other.',
  'params.reorder.tip':
    'Probability that a frame or an ACK falls behind and arrives after others sent later.',
  'params.reorder.tip.tcp':
    'Probability that a segment or an ACK falls behind and arrives after others sent later.',
  'params.duplicate.tip':
    'Probability that the channel also delivers a copy of the frame or ACK, shortly after the original.',
  'params.duplicate.tip.tcp':
    'Probability that the channel also delivers a copy of the segment or ACK, shortly after the original.',
  'params.read.tip': 'Segments per second that the receiver’s application reads from the buffer.',
  'params.bottleneck.tip':
    'Queue of the bottleneck router: when it is full it drops the extra segments (tail drop).',
  'params.copyLink.tip':
    'Copies a link that reopens this simulation: parameters, recorded actions, view and language.',
  'params.distance.info.tip':
    'Opens the explanation of distance, times and utilization, with the formulas.',
  'param.tipButton': '{name}: explanation',
  'stats.sent.tip': 'Data frames transmitted by the sender, retransmissions included.',
  'stats.sent.tip.tcp': 'Data segments transmitted by the sender, retransmissions included.',
  'stats.acks.tip': 'ACKs sent by the receiver, repeated and cumulative ones included.',
  'stats.lost.tip':
    'Data frames and ACKs lost at random by the channel, according to the loss probabilities.',
  'stats.lost.tip.tcp':
    'Data segments and ACKs lost at random by the channel, according to the loss probabilities.',
  'stats.dropped.tip':
    'Frames and ACKs deleted with the mouse or keyboard, or by the recorded actions of the example.',
  'stats.dropped.tip.tcp':
    'Segments and ACKs deleted with the mouse or keyboard, or by the recorded actions of the example.',
  'stats.timeouts.tip': 'Times a timer expired before the ACK arrived.',
  'stats.delivered.tip': 'Messages delivered in order to the receiver’s upper layer.',
  'stats.errors.tip':
    'Messages delivered wrongly: an old frame taken for a new one. It happens with a window beyond the safe limit, or if numbers wrap around with reordering and copies.',
  'stats.errors.tip.tcp':
    'Messages delivered wrongly: an old segment mistaken for a new one. With TCP’s 32-bit numbers it would take a full 4 GB wrap, so it does not happen here.',
  'legend.f.cum': 'Cumulative ACK (Wr < Ws): acknowledges every frame up to the given number',
  // ---- glossario (F10): gruppi, termini e definizioni, nell’ordine di glossary.ts ----
  'ph.tab.glossary': 'Glossary',
  'gl.intro':
    'The terms used by the simulator, in the guide and in the log. With TCP “frame” becomes “segment”.',
  'gl.group.basic': 'Frames, ACKs and sequence numbers',
  'gl.frame': 'Frame',
  'gl.frame.def':
    'Unit of data that the sender transmits in Stop-and-Wait, Go-Back-N and Selective Repeat: it carries a sequence number and a message. In the log, DATA 3 (#5) is the frame with sequence number 3 that carries message #5.',
  'gl.segment': 'Segment',
  'gl.segment.def':
    'In TCP the unit that travels is called a segment. Its sequence number is that of its first byte: with 100-byte segments, DATA 300 is the fourth segment.',
  'gl.message': 'Message (#n)',
  'gl.message.def':
    'The data that the upper layer hands to the sender. #n is its progressive number: the simulator uses it to check deliveries, but it does not travel in the frame.',
  'gl.seq': 'Sequence number (k bits)',
  'gl.seq.def':
    'Number written in the frame to recognise it. With k bits it goes from 0 to 2^{k} − 1 and then starts again from 0, so different frames carry the same number. TCP numbers bytes, with 32 bits.',
  'gl.ack': 'ACK, acknowledge',
  'gl.ack.def':
    'Reply from the receiver that tells the sender that a frame has arrived. To acknowledge a frame means to send its ACK; an acknowledged frame no longer needs to be retransmitted.',
  'gl.cumulative': 'Cumulative ACK',
  'gl.cumulative.def':
    'ACK that also acknowledges all the previous frames. In Go-Back-N, ACK 4 means “everything up to 4 has arrived”; in TCP, ACK 400 means “all the bytes before 400 have arrived, I expect 400”.',
  'gl.dup': 'Duplicate ACK (dup)',
  'gl.dup.def':
    'ACK equal to one already sent: the receiver repeats it when an out-of-order frame or a duplicate arrives. In TCP three duplicate ACKs trigger the fast retransmit.',
  'gl.timer': 'Timer, timeout',
  'gl.timer.def':
    'The sender starts a timer when it transmits. If the ACK does not arrive before it expires (timeout), it retransmits. Go-Back-N and TCP have a single timer, Selective Repeat one per frame.',
  'gl.retx': 'Retransmission',
  'gl.retx.def':
    'New transmission of a frame already sent, after a timeout or a fast retransmit. In the diagram it has a dashed outline.',
  'gl.delivery': 'Delivery',
  'gl.delivery.def':
    'The receiver passes the messages to the upper layer, in order and only once. A wrong delivery (red box) is a message delivered in place of another: an old frame mistaken for a new one.',
  'gl.group.fate': 'What happens to a frame',
  'gl.lost': 'Lost',
  'gl.lost.def':
    'The channel does not deliver it, at random, according to the loss probability. Counter Lost.',
  'gl.deleted': 'Deleted',
  'gl.deleted.def':
    'Removed on purpose, with a click or a tap, or by the recorded actions of an example. Counter Deleted.',
  'gl.discarded': 'Discarded',
  'gl.discarded.def':
    'Arrived, but thrown away by whoever receives it: by the receiver if it is out of order (Go-Back-N), a duplicate or outside the window, by the router queue if it is full (Discarded by router).',
  'gl.ignored': 'Ignored',
  'gl.ignored.def':
    'ACK that reaches the sender but acknowledges nothing new: the sender takes no notice of it.',
  'gl.copy': 'Copy (duplication)',
  'gl.copy.def':
    'With the advanced channel the same frame or ACK may arrive twice. The copy has a dotted outline.',
  'gl.reorder': 'Reordering',
  'gl.reorder.def':
    'With the advanced channel a frame may be delayed and arrive after frames that left later.',
  'gl.jitter': 'Jitter',
  'gl.jitter.def': 'Random variation of the travel time: each frame takes a little more or less.',
  'gl.group.window': 'Windows, times and efficiency',
  'gl.ws': 'Send window (Ws)',
  'gl.ws.def':
    'How many frames the sender may have sent without having their ACK yet. It is the outline above the row of sender boxes.',
  'gl.wr': 'Receive window (Wr)',
  'gl.wr.def':
    'Which sequence numbers the receiver accepts. In Go-Back-N it accepts only the expected frame; in Selective Repeat the frames inside the window but out of order go into the buffer.',
  'gl.vars': 'base, next, expected',
  'gl.vars.def':
    'Protocol variables: base is the oldest unacknowledged frame, next the first one to send, expected the frame the receiver is waiting for.',
  'gl.buffer': 'Buffer',
  'gl.buffer.def':
    'Receiver memory for frames that arrived out of order, waiting for the missing ones. Go-Back-N has none.',
  'gl.limit': 'Largest safe window',
  'gl.limit.def':
    'With k bits: Ws ≤ 2^{k} − 1 in Go-Back-N, Ws + Wr ≤ 2^{k} in Selective Repeat. Beyond that, an old frame can be mistaken for a new one with the same number. The limit holds if the channel does not change the order.',
  'gl.ttx': 'Transmission time (T_{tx})',
  'gl.ttx.def':
    'Time to push the whole frame out of the sender: frame size divided by transmission rate. The simulator uses it as the unit of measure.',
  'gl.a': 'Distance a',
  'gl.a.def':
    'Propagation time divided by transmission time, a = T_{prop} / T_{tx}: how many frames fit in a row on the channel. Parameter Distance.',
  'gl.u': 'Utilization (U)',
  'gl.u.def':
    'Fraction of the time in which the sender transmits. Without losses U = Ws / (1 + 2a), at most 100 %; for Stop-and-Wait, Ws = 1.',
  'gl.eff': 'Useful efficiency',
  'gl.eff.def':
    'Like utilization, but counting only delivered frames: retransmissions occupy the channel without carrying new data.',
  'gl.group.tcp': 'Reliable TCP',
  'gl.mss': 'MSS',
  'gl.mss.def':
    'Maximum Segment Size: the largest number of data bytes in a segment (100 here, usually 1460 on the Internet).',
  'gl.tcpvars': 'snd_una, snd_nxt, rcv_nxt',
  'gl.tcpvars.def':
    'snd_una is the first unacknowledged byte, snd_nxt the next one to send; rcv_nxt is the next byte the receiver expects, that is the ACK number.',
  'gl.rtt': 'RTT',
  'gl.rtt.def':
    'Round-Trip Time: time between sending a segment and the arrival of its ACK. TCP measures it continuously.',
  'gl.rto': 'RTO',
  'gl.rto.def':
    'Retransmission TimeOut: the TCP timeout, computed from RTT measurements (RTO = SRTT + 4·RTTVAR). It doubles at each timeout (backoff). Karn’s algorithm: retransmitted segments give no measurements.',
  'gl.fastRetx': 'Fast retransmit',
  'gl.fastRetx.def':
    'At the third duplicate ACK the sender retransmits the missing segment at once, without waiting for the timeout.',
  'gl.sack': 'SACK',
  'gl.sack.def':
    'Selective acknowledgements (RFC 2018): the ACK also lists up to 3 blocks of bytes already received beyond the gap, so the sender sees all the gaps.',
  'gl.dack': 'Delayed ACK',
  'gl.dack.def':
    'The receiver waits for a second in-order segment and acknowledges both together, but only for a fixed time: the ACKs are halved.',
  'gl.group.tcpcc': 'TCP: flow and congestion',
  'gl.rwnd': 'rwnd, zero window',
  'gl.rwnd.def':
    'Receive window: the free space in the receiver buffer, announced in every ACK (flow control). With rwnd = 0 the sender stops.',
  'gl.persist': 'Persist timer, probe',
  'gl.persist.def':
    'With rwnd = 0 the sender sends a probe from time to time, because the ACK that reopens the window could be lost.',
  'gl.cwnd': 'cwnd',
  'gl.cwnd.def':
    'Congestion window: the sender’s estimate of how much traffic the network can take (congestion control). The sender sends at most Ws = min(cwnd, rwnd) segments.',
  'gl.slowStart': 'Slow start, ssthresh',
  'gl.slowStart.def':
    'cwnd starts at 1 segment and grows by 1 for each new ACK, that is it doubles every RTT, up to the threshold ssthresh. At each loss ssthresh = cwnd/2.',
  'gl.ca': 'Congestion avoidance',
  'gl.ca.def': 'Above ssthresh cwnd grows by about 1 segment per RTT.',
  'gl.fastRecovery': 'Fast recovery',
  'gl.fastRecovery.def':
    'After the fast retransmit, Reno sets cwnd to ssthresh + 3 and grows it by 1 for every further duplicate ACK; at the first new ACK it resumes from ssthresh.',
  'gl.variants': 'Tahoe, Reno, NewReno',
  'gl.variants.def':
    'Congestion algorithms. Tahoe restarts from cwnd = 1 at every loss; Reno does fast recovery after 3 duplicate ACKs; NewReno stays in fast recovery even with several losses in the same window.',
  'gl.router': 'Router buffer',
  'gl.router.def':
    'The queue of the bottleneck between sender and receiver: it accepts a limited number of segments and discards the others. This way congestion arises from the traffic itself.',
  'gl.group.tcpconn': 'TCP: connection',
  'gl.syn': 'SYN, SYN-ACK',
  'gl.syn.def':
    'Connection opening in three steps: the client sends a SYN, the server replies with a SYN-ACK, the client acknowledges it with an ACK.',
  'gl.isn': 'ISN, relative numbers',
  'gl.isn.def':
    'Initial Sequence Number: the starting number, chosen at random. The simulator shows relative numbers, like Wireshark: the SYN is 0 and data start from 1.',
  'gl.fin': 'FIN',
  'gl.fin.def':
    'Segment with which a station says it has finished sending. Each side sends its own FIN and waits for it to be acknowledged.',
  'gl.timeWait': 'TIME_WAIT, MSL',
  'gl.timeWait.def':
    'After the last ACK the client waits 2·MSL (twice the maximum lifetime of a segment in the network): if that ACK is lost, it can repeat it.',
  'gl.rst': 'RST',
  'gl.rst.def':
    'Reply of a station to a segment that arrives when the connection is already closed.',
};
