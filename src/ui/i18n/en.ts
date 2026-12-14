import type { Messages } from './it';

export const en: Messages = {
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
  'tip.play': 'Start or stop the flow of time (space bar)',
  'tip.step': 'Runs only the next event, then stops (right arrow)',
  'tip.reset':
    'Restart with the same parameters: random losses change, unless there are recorded actions (then everything repeats identically)',
  'scenario.one': 'Scenario: 1 recorded action',
  'scenario.count': 'Scenario: {n} recorded actions',
  'scenario.tip':
    'Your actions on frames (drop, speed up, slow down) are recorded: Restart repeats them on the same frames, even after changing protocol, and the link contains them',
  'scenario.clear': 'Clear the recorded actions',
  'tip.speed': 'Animation speed',
  'tip.legend': 'Colour and command legend (? key)',
  'legend.open': 'Open the legend',
  'legend.close': 'Close the legend',
  'legend.title': 'Legend',
  'legend.sender': 'Sender slots',
  'legend.receiver': 'Receiver slots',
  'legend.frames': 'Frames in flight',
  'legend.timers': 'Timers and windows',
  'legend.interaction': 'Commands',
  'legend.s.blocked': 'Outside the window: not sendable yet',
  'legend.s.usable': 'In the window, not sent yet',
  'legend.s.sent': 'Sent, waiting for the ACK',
  'legend.s.acked': 'Acknowledged',
  'legend.r.outside': 'Outside the receive window',
  'legend.r.expected': 'Expected (in the receive window)',
  'legend.r.buffered': 'Arrived out of order, kept in the buffer',
  'legend.r.delivered': 'Delivered to the upper layer',
  'legend.r.error': 'Wrong delivery: an old frame mistaken for a new one',
  'legend.f.data': 'Data frame: the number is the sequence number',
  'legend.f.ack': 'ACK: the number is the acknowledged sequence',
  'legend.f.retx': 'Retransmission',
  'legend.f.lost': 'Lost by the channel (✕) or deleted',
  'legend.t.window': 'Single window timer: seconds left',
  'legend.t.frame': 'One timer per frame waiting for an ACK',
  'legend.w': 'Frame: send window (top) and receive window (bottom)',
  'legend.i.mouse': 'Mouse on a frame: left deletes · right speeds up ×2 · middle slows down ÷2',
  'legend.i.touch': 'Whiteboard and tablet: tapping a frame deletes it',
  'legend.i.keys':
    'Keyboard: Tab to pick a frame, then Del, + or −. Space starts/stops, → one step, ? legend',
  'stage.label': 'Animation of the frame exchange',
  'stage.sender': 'SENDER',
  'stage.receiver': 'RECEIVER',
  'stage.senderInfo': 'base {base}\nnext {next}',
  'stage.receiverInfo': 'expected {base}',
  'stage.window.tcp': 'window N = {n} segments = {bytes} bytes (MSS = {mss})',
  'stage.senderInfo.tcp': 'snd_una {una}\nsnd_nxt {nxt}\n\nSRTT {srtt}\nRTTVAR {rttvar}\nRTO {rto}',
  'stage.receiverInfo.tcp': 'rcv_nxt {nxt}',
  'stage.window': 'window N = {n} · k = {k} (seq 0…{max})',
  'stage.hint':
    'Mouse: left deletes · right speeds up ×2 · middle slows down ÷2. Whiteboard: a tap deletes. Keyboard: Tab to frames, Del / + / −.',
  'stage.time': 't = {t} s',
  'frame.data': 'Data frame #{abs}, seq {seq}',
  'frame.ack': 'ACK {seq}',
  'frame.retx': ', retransmission',
  'stats.theory': 'Theoretical U',
  'stats.theory.tip':
    'Utilization from the textbook formula: U = N / (1 + 2a), at most 100 %. Here a = {a} (distance in frames) and N = {n}. The simulator treats ACKs as zero-length: without losses the measured utilization tends to this value.',
  'stats.util': 'Measured utilization',
  'stats.util.tip':
    'Fraction of time the sender spends transmitting data frames, retransmissions included: total transmission time / elapsed time.',
  'stats.eff': 'Useful efficiency',
  'stats.eff.tip':
    'Like utilization, but counts only frames delivered correctly to the upper layer: retransmissions keep the channel busy without carrying new data.',
  'stats.retx.tip': 'Retransmissions: count and percentage of data frames sent.',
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
  'params.window': 'Window N',
  'params.window.help': 'Safe maximum: {safe}',
  'params.window.tcp': 'Window N (segments)',
  'params.window.tcp.help': '{n} segments of {mss} bytes = {bytes} bytes',
  'params.seqBits.tcp':
    'TCP: 32-bit numbers that count bytes. Here the first byte is 0; in real TCP the initial number (ISN) is random.',
  'params.timeout.tcp': 'Initial RTO',
  'params.timeout.tcp.help':
    'Used until the first RTT sample; then RTO = SRTT + 4·RTTVAR, doubling at every timeout',
  'params.timeout': 'Timeout',
  'params.timeout.help': 'Shown by the ring on the sender',
  'params.distance': 'Distance (in frames)',
  'params.distance.help': 'L/R = {ttx} s · the timeout adapts',
  'params.distance.tcp.help':
    'L/R = {ttx} s · the timeout adapts · with TCP at most {max}, so the byte number fits in the segment',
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
    'With a window of N frames: U = min(1, N / (1 + 2a)). To keep the channel always busy you need N ≥ 1 + 2a.',
  'dh.sim.title': 'In the simulator',
  'dh.sim':
    'T_{prop} is fixed (1.5 s), so the pace of the animation does not change: changing the distance changes L/R = T_{prop} / a, i.e. the length of frames on the channel. Now a = {a}, L/R = {ttx} s and N = {n}: U = {u}. The timeout adapts automatically (round trip + 15 %) and can then be changed by hand.',
  'dh.hyp.title': 'Assumptions that simplify the formula',
  'dh.hyp.v':
    'Constant propagation speed: about 2·10⁸ m/s in copper and fibre, 3·10⁸ m/s in vacuum.',
  'dh.hyp.l':
    'All data frames as long as the MTU (1500 bytes). A shorter frame has a smaller T_{tx}, hence a larger a.',
  'dh.hyp.ack':
    'Zero-length ACKs, so their T_{tx} is negligible. In TCP the ACK can ride inside a data segment (piggybacking), and then the assumption no longer holds.',
  'dh.hyp.proc': 'Negligible processing and queueing times.',
  'dh.hyp.loss': 'No losses: with losses, retransmissions lower the useful efficiency.',
  'dh.cases.title': 'Real cases (L = 1500 bytes)',
  'dh.col.link': 'Link',
  'dh.col.d': 'Distance',
  'dh.col.r': 'Bit rate',
  'dh.col.tprop': 'T_{prop}',
  'dh.col.ttx': 'T_{tx}',
  'dh.col.a': 'a',
  'dh.col.u': 'Stop-and-Wait U',
  'dh.col.n': 'N for U = 100 %',
  'dh.case.lan': 'Ethernet LAN',
  'dh.case.city': 'City fibre',
  'dh.case.backbone': 'Fibre backbone',
  'dh.case.satellite': 'Geostationary satellite',
  'dh.cases.note':
    'The simulator shows a between 1 and 12: city fibre fits, the other cases are off the scale. On a LAN even Stop-and-Wait uses almost all of the channel; on a backbone or via satellite you need huge windows, and therefore many sequence-number bits.',
  'params.lossData': 'Data frame loss',
  'params.lossAck': 'ACK loss',
  'params.loss.help': 'Loss probability on the channel',
  'params.fixed': 'Fixed by the protocol',
  'params.resetNote': 'Protocol, k, N and distance restart the simulation.',
  'params.copyLink': 'Copy scenario link',
  'params.linkCopied': 'Link copied',
  'warn.safe': 'Safe window: with k = {k} the limit is N = {safe}.',
  'warn.safeIfOrdered':
    'Window within the limit (with k = {k}, N ≤ {safe}): safe only without reordering or copies.',
  'warn.tip.gbn':
    'Why a limit? Sequence numbers repeat: with k = {k} bits only the numbers 0…{max} exist, so frame #{m} carries the same number as #0. A Go-Back-N receiver waits for a single number. If all ACKs of a window are lost, the sender retransmits the old frames while the receiver waits for new ones. With N ≤ {safe} the expected number is never among the retransmitted ones, and duplicates are discarded. With N = {m} an old frame can be delivered as new data (red slot). In TCP numbers are 32 bits and count bytes: they repeat only after 4 GB of data.',
  'warn.tip.sr':
    'Why a limit? Sequence numbers repeat: with k = {k} bits only the numbers 0…{max} exist, so frame #{m} carries the same number as #0. If ACKs are lost, the receiver has already moved its window forward while the sender retransmits the old frames. With N ≤ {safe} the receiver’s new window and the old one never contain the same number: a duplicate is always recognised and discarded. Beyond the limit an old frame can be delivered as new data (red slot). In TCP numbers are 32 bits and count bytes: they repeat only after 4 GB of data.',
  'warn.unsafe':
    'Unsafe window: with k = {k} the limit is N = {safe}. The receiver may mistake old frames for new ones.',
  'trace.sender.send': 'sends DATA #{abs} (seq {seq})',
  'trace.sender.retransmit': 'retransmits DATA #{abs} (seq {seq})',
  'trace.sender.ackAccepted': 'ACK {seq} accepted (acknowledges #{abs})',
  'trace.sender.ackCumulative': 'ACK {seq} cumulative: acknowledges #{from}…#{abs}',
  'trace.sender.ackIgnored': 'ACK {seq} duplicate: ignored',
  'trace.sender.windowSlide.tcp': 'snd_una advances: {from} → {to}',
  'trace.sender.windowSlide': 'window slides: base {from} → {to}',
  'trace.sender.timeout': 'TIMEOUT on frame #{abs}',
  'trace.receiver.accept': 'DATA seq {seq} accepted as #{abs}',
  'trace.receiver.buffer': 'DATA seq {seq} out of order: buffered as #{abs}',
  'trace.receiver.duplicate':
    'DATA seq {seq} already received (#{abs}): discarded, repeats ACK {seq}',
  'stage.outOfOrder': 'out of order: discarded → ACK {ack}',
  'stage.ackOld': 'old ACK {seq}: ignored',
  'stage.fastRetransmit': '3 duplicate ACKs → fast retransmit',
  'stage.tcpDuplicate': 'already received → ACK {ack}',
  'stage.ackIgnored': 'ACK {seq} already received: ignored',
  'frame.dup': ', duplicate',
  'legend.f.ack.tcp':
    'ACK: the number is the next expected byte (it acknowledges all the bytes before)',
  'legend.f.dup.tcp':
    'Duplicate ACK: the receiver repeats the same ACK for the n-th time; at the third the sender resends (fast retransmit)',
  'legend.f.dup': 'Duplicate ACK: repeats an acknowledgement already sent',
  'stage.duplicate': 'already received → ACK {seq}',
  'trace.receiver.outOfOrder':
    'DATA seq {seq} out of order (expected #{abs}): discarded, repeats ACK {ack}',
  'trace.receiver.outOfWindow': 'DATA seq {seq} outside the window: ignored',
  'trace.receiver.deliver': 'delivers to the upper layer #{from}…#{last}',
  'trace.sender.ackOld': 'ACK {seq} is old, already superseded: ignored',
  'trace.sender.dupAck': 'ACK {seq} duplicate no. {count}',
  'trace.sender.fastRetransmit': '3 duplicate ACKs: fast retransmit of segment #{abs} (seq {seq})',
  'trace.sender.fastRetransmitSkipped':
    '3 duplicate ACKs, but segment #{abs} has already been retransmitted: no fast retransmit',
  'trace.sender.rttSample':
    'RTT sample on segment #{abs}: {rtt} ms → SRTT {srtt} ms, RTTVAR {rttvar} ms, RTO {rto} ms',
  'trace.sender.rttKarn': 'no RTT sample: the ACK covers retransmitted segment #{abs} (Karn)',
  'trace.sender.rtoBackoff': 'backoff: RTO doubles to {rto} ms',
  'trace.receiver.tcpDuplicate': 'DATA seq {seq} already received (#{abs}): discarded',
  'trace.receiver.sendAck': 'sends ACK {ack} (next expected byte)',
  'event.lost': '{kind} seq {seq} lost',
  'event.dropped': '{kind} seq {seq} deleted by the user',
  'event.faster': '{kind} seq {seq} sped up',
  'event.slower': '{kind} seq {seq} slowed down',
  'event.wrongDelivery': 'WRONG DELIVERY: message {payload} instead of {expected}',
  'event.reordered':
    '{kind} seq {seq} delayed by the channel: it can arrive after frames sent later',
  'event.copy': 'The channel duplicates {kind} seq {seq}: a copy will arrive',
  'frame.copy': ', channel copy',
  'legend.f.copy': 'Copy created by the channel (duplication)',
  'params.advanced': 'Advanced channel',
  'params.advanced.on': 'on',
  'params.advanced.what': 'Variable delays, reordering and copies of frames and ACKs',
  'params.jitter': 'Jitter',
  'params.jitter.help': 'Each frame takes {min} to {max} s; the order does not change',
  'params.jitter.off': 'Off: every frame takes {min} s',
  'params.reorder': 'Reordering',
  'params.reorder.help': 'Frame or ACK delayed by 2–4 L/R: it can arrive after frames sent later',
  'params.duplicate': 'Duplication',
  'params.duplicate.help': 'The channel also delivers a copy, a little later',
  'warn.timeoutEarly':
    'With variable delays a round trip can take up to {rtt} s: the timeout ({timeout} s) may expire too early and cause needless retransmissions.',
  'warn.timeoutEarly.tip':
    'This is intended: a fixed timeout is not enough on a real channel. TCP measures round-trip times while it transmits and adapts the timeout (RTO).',
  'warn.wrap':
    'Warning: a late frame or ACK can arrive after the sequence numbers have wrapped around and be taken for a new one, even with N ≤ {safe}. Increase k or reduce N.',
  'warn.wrap.saw':
    'Warning: Stop-and-Wait assumes a channel that keeps the order. With reordering or copies an old frame or ACK can be taken for a new one.',
  'warn.wrap.tip':
    'The window limits hold if the channel keeps the order. With reordering and copies an old frame can stay in the network for a long time and arrive when the same number already means a new frame. TCP prevents this with 32-bit numbers and a maximum segment lifetime in the network (MSL).',
  'stats.retxArrived': 'Resent, already arrived',
  'stats.retxArrived.tip':
    'Retransmissions of frames the receiver had already received (or that were on their way). In Go-Back-N they include frames that arrived out of order and were discarded.',
  'stats.multiArrived': 'Arrived more than once',
  'stats.multiArrived.tip':
    'Data frames that reached the receiver more than once: retransmissions or channel copies.',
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
  'ph.now': 'Now in the simulator: a = {a} and N = {n}, so U = {u}.',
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
    'Frame 1 is lost (✕): the receiver does not answer, the sender’s timer expires and the frame is sent again. Here a = 2.',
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
    'The sender may send up to N frames without waiting for ACKs (sliding window). The receiver accepts frames only in order: after a loss it discards the following ones, and on timeout the sender retransmits everything from that frame on (“go back N”).',
  'ph.gbn.figLabel':
    'Go-Back-N space-time diagram with N = 4: frame 1 is lost, 2 and 3 are discarded and then retransmitted',
  'ph.gbn.fig':
    'N = 4. Frame 1 is lost: the receiver discards 2 and 3 and repeats ACK 0 (dup), which the sender ignores. When the timer expires the sender retransmits 1, 2 and 3. Here a = 2.',
  'ph.gbn.s':
    'Sender: a window of N frames and a single timer, tied to the oldest unacknowledged frame (base). Every new ACK slides the window and restarts the timer.',
  'ph.gbn.r':
    'Receiver: waits for one number only. The expected frame is delivered; any other frame is discarded and the ACK of the last in-order frame is repeated.',
  'ph.gbn.ack':
    'Cumulative ACK: ACK n acknowledges n and all previous frames, so a lost ACK is covered by the next one.',
  'ph.gbn.seq':
    'With k bits numbers go from 0 to 2^{k} − 1 and the window must satisfy N ≤ 2^{k} − 1 (with k = 3: N ≤ 7). With N = 2^{k} an old retransmitted frame can be mistaken for a new one.',
  'ph.gbn.eff':
    'Without losses: U = N / (1 + 2a), at most 100 %. With N ≥ 1 + 2a the channel is always busy.',
  'ph.gbn.loss':
    'Every loss costs the retransmission of the whole window: with a large a and frequent losses the channel fills up with copies.',
  'ph.gbn.pro': 'Pros: simple receiver with no buffer; a single timer.',
  'ph.gbn.con': 'Cons: after a loss, frames that arrived fine are retransmitted too.',
  'ph.gbn.try1':
    'With distance 5.5 (1 + 2a = 12) raise N from 1 to 7: the theoretical U grows from about 8 % to 58 %.',
  'ph.gbn.try2':
    'Delete a frame in the middle of the window: the following ones are discarded (“dup” ACKs) and on timeout they are all sent again.',
  'ph.gbn.try3':
    'Push N beyond the safe maximum and raise the ACK loss: sooner or later a wrong delivery shows up (red box).',
  'ph.sr.idea':
    'As in Go-Back-N the sender sends up to N frames without waiting, but the receiver keeps out-of-order frames in a buffer and acknowledges each one with its own ACK. Only the lost frame is retransmitted.',
  'ph.sr.figLabel':
    'Selective Repeat space-time diagram with N = 4: frame 1 is lost, 2 and 3 are buffered and only 1 is retransmitted',
  'ph.sr.fig':
    'N = 4. Frame 1 is lost: 2 and 3 go into the buffer and get their ACK. Only frame 1’s timer expires and the frame is sent again; when it arrives, the receiver delivers 1, 2 and 3 together. Here a = 2.',
  'ph.sr.s':
    'Sender: a window of N frames and one timer for each frame waiting for its ACK. The window slides when the oldest frame (base) is acknowledged.',
  'ph.sr.r':
    'Receiver: a window of N slots. It accepts every frame that falls inside, keeps it in the buffer and delivers to the upper layer only in-order blocks.',
  'ph.sr.ack':
    'Individual ACK: ACK n acknowledges frame n only. A duplicate already received is discarded, but the ACK is repeated.',
  'ph.sr.seq':
    'The window must satisfy N ≤ 2^{k−1}, half of the available numbers (with k = 3: N ≤ 4): the receiver’s new window and the sender’s old one must never share a number.',
  'ph.sr.eff': 'Without losses it equals Go-Back-N: U = N / (1 + 2a), at most 100 %.',
  'ph.sr.loss':
    'Every loss costs a single retransmission: with losses the useful efficiency stays higher than with Go-Back-N.',
  'ph.sr.pro': 'Pros: no useless retransmissions.',
  'ph.sr.con':
    'Cons: the receiver needs a buffer of N frames and the sender N timers; for the same k the window is half as large.',
  'ph.sr.try1':
    'Delete a frame: the following ones go into the buffer (receiver row) and only the lost one is sent again.',
  'ph.sr.try2':
    'Set data frame loss to 20 %, let it run and compare Retransmitted and Useful efficiency with Go-Back-N.',
  'ph.sr.try3':
    'With k = 3 try N = 5: the window is not safe and an old frame can be delivered as new.',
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
  'dg.data': 'seq {seq}',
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
  'dg.note.receiver.deliver': 'delivers #{from}…#{last}',
  'dg.wrongShort': 'wrong delivery',
  'dg.note.wrongDelivery': 'WRONG DELIVERY: {payload} instead of {expected}',
  'dg.tip.sent': 'sent at t = {t} s',
  'dg.tip.arrived': 'arrived at t = {t} s',
  'dg.tip.lost': 'lost at t = {t} s',
  'dg.tip.dropped': 'deleted at t = {t} s',
  'dg.tip.timer': 'Timer of frame #{abs}',
  'dg.tip.timerRunning': 'Timer: started at t = {start} s, still running',
  'dg.tip.timerStopped': 'Timer: started at t = {start} s, stopped at t = {stop} s by the ACK',
  'dg.tip.timerRestarted': 'Timer: started at t = {start} s, restarted at t = {stop} s',
  'dg.win.expected': 'expected {seq}',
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
    '{protocol} · k = {k} · N = {n} · a = {a} · timeout {to} s · data loss {ld} · ACK loss {la}',
  'dg.headerTime': 'ARQ Simulator · space-time diagram from t = 0 to t = {t} s',
  'info.tabs': 'Statistics and log',
  'info.stats': 'Statistics',
  'ex.menu': 'Examples',
  'ex.placeholder': 'Examples…',
  'ex.tip':
    'Ready-made scenarios: parameters and actions already set, with a box explaining what to watch',
  'ex.observe': 'What to watch',
  'ex.close': 'Close the example explanation',
  'ph.try.open': '▶ See the example',
  'ex.done':
    'End of the example: the simulation is paused so you can study it. Press Start to go on.',
  'ex.saw-distanza.title': 'Stop-and-Wait: how much distance matters',
  'ex.saw-distanza.text':
    'With a = 1 the sender transmits for a third of the cycle: theoretical U 33 %. Set Distance (in frames) to 12 in the Parameters panel: the frame takes an ever smaller part of the cycle and U drops to 4 %.',
  'ex.saw-frame-perso.title': 'Stop-and-Wait: a lost frame',
  'ex.saw-frame-perso.text':
    'Data frame 1 is dropped halfway. The receiver gets nothing and does not answer: the sender’s timer expires and frame 1 is sent again (dashed border in the diagram).',
  'ex.saw-ack-perso.title': 'Stop-and-Wait: a lost ACK',
  'ex.saw-ack-perso.text':
    'Frame 1 arrives, but its ACK is dropped. At the timeout the sender retransmits frame 1: the receiver recognises it as a duplicate, discards it and repeats the ACK.',
  'ex.gbn-finestra.title': 'Go-Back-N: how much the window matters',
  'ex.gbn-finestra.text':
    'With N = 1 Go-Back-N behaves like Stop-and-Wait: theoretical U about 8 %. Raise Window N up to 7 and watch theoretical U and Measured utilisation grow.',
  'ex.gbn-perdita.title': 'Go-Back-N: a frame lost in the middle of the window',
  'ex.gbn-perdita.text':
    'Frame 2 is dropped. Frames 3, 4 and 5 arrive out of order: the receiver discards them and repeats ACK 1 (dup). At the timeout the sender retransmits 2 and every frame after it.',
  'ex.gbn-finestra-errata.title': 'Go-Back-N: window too large',
  'ex.gbn-finestra-errata.text':
    'k = 2 (seq 0…3) and N = 4, one above the safe maximum. The receiver accepts frames 0…3, but their ACKs are dropped. The sender retransmits the old 0…3: the receiver now expects seq 0 of the new frame and accepts the old 0 in its place. Wrong delivery (red box).',
  'ex.sr-perdita.title': 'Selective Repeat: a lost frame',
  'ex.sr-perdita.text':
    'The same fault as in the Go-Back-N example: frame 2 is dropped. Frames 3, 4 and 5 are buffered and get their own ACK; only the timer of 2 expires, and only 2 is resent. When it arrives, the receiver delivers 2…5 together.',
  'ex.sr-confronto.title': 'Go-Back-N versus Selective Repeat, with losses',
  'ex.sr-confronto.text':
    'It starts in Go-Back-N with 20 % of data frames lost and stops by itself after a minute: note Retransmitted and Useful efficiency. Then choose Selective Repeat in the protocol menu: the simulation restarts with the same losses (exactly the same frames are lost) and stops again after a minute, so the comparison is fair.',
  'ex.sr-finestra-errata.title': 'Selective Repeat: window too large',
  'ex.sr-finestra-errata.text':
    'k = 3 (seq 0…7) and N = 5, above the safe maximum of 4. The receiver accepts frames 0…4 and moves its window to 5 6 7 0 1, but the ACKs are dropped. The sender retransmits the old frame 0: for the receiver seq 0 is inside the window, so it keeps it as if it were the new frame 8. Wrong delivery.',
  'ex.saw-jitter.title': 'Stop-and-Wait: variable delay (jitter)',
  'ex.saw-jitter.text':
    'No frame is lost, but every trip takes a little more or less time (jitter ± 50 %). The timeout (3.5 s) is just above the average round trip (3 s): the ACK of frame 0 arrives late, the timer expires and the sender retransmits a frame that had already arrived. The receiver discards the duplicate and repeats the ACK, which the sender ignores. Look at “Resent, already arrived” and “Arrived more than once”. TCP avoids this waste by adapting the timeout to the measured times (RTO).',
  'ex.adv-riordino.title': 'Go-Back-N versus Selective Repeat, with reordering',
  'ex.adv-riordino.text':
    'No losses, but the channel randomly delays 30 % of frames and ACKs, which arrive after frames sent later. Go-Back-N discards out-of-order frames and retransmits the whole window at the timeout. After a minute note Retransmitted and Delivered, then choose Selective Repeat in the protocol menu: same delays on the same frames, but out-of-order frames go into the buffer. With k = 4 the window N = 4 is safe even with reordering.',
  'ex.adv-copie.title': 'Selective Repeat: duplicated frames and ACKs',
  'ex.adv-copie.text':
    'Sometimes the channel also delivers a copy (dotted border) of a frame or an ACK. The receiver recognises the copy by its sequence number: it discards it and repeats the ACK. The sender ignores the ACK it already received. No data is delivered twice.',
  'ex.sr-giro.title': 'Selective Repeat: an old frame taken for a new one',
  'ex.sr-giro.text':
    'k = 3 and N = 4, the safe maximum, no losses, but with reordering. ACK 0 is late: the timer expires and the retransmitted frame 0 is delayed in turn. Meanwhile the sequence numbers wrap around: when it arrives, the receiver keeps it as frame #8, which carries the same number 0. Wrong delivery (red slot). The limit N ≤ 2^(k−1) holds only if the channel keeps the order; TCP adds a maximum segment lifetime in the network (MSL).',
  'ph.fastRetx': 'fast retransmit',
  'ph.n.tcp.ok': '{seq} ✓ → ACK {ack}',
  'ph.n.tcp.buffer': '{seq} buffered → ACK {ack} dup {n}',
  'ph.n.tcp.deliver': '{seq} ✓ → ACK {ack}, delivers {from}…{to}',
  'ph.tcp.idea':
    'TCP numbers bytes, not segments: a segment carries the number of its first byte and the ACK gives the next expected byte. The receiver keeps out-of-order segments (like Selective Repeat), but ACKs are cumulative (like Go-Back-N). There is a single timer, with a timeout (RTO) that adapts to the measured times.',
  'ph.tcp.figLabel':
    'Space-time diagram of TCP with N = 4 and 100-byte segments: segment 100 is lost and three duplicate ACK 100s trigger a fast retransmit',
  'ph.tcp.fig':
    'N = 4, 100-byte segments. Segment 100 is lost: 200, 300 and 400 are buffered and each time the receiver replies ACK 100 (dup). At the third duplicate the sender resends 100 without waiting for the timeout; when it arrives, a single ACK 500 acknowledges everything. Here a = 2.',
  'ph.tcp.s':
    'Sender: snd_una is the first unacknowledged byte, snd_nxt the next one to send; at most N segments in flight. A single timer, on the oldest segment: on timeout only that one is resent and the RTO doubles (backoff). At the third duplicate ACK it resends at once (fast retransmit).',
  'ph.tcp.r':
    'Receiver: rcv_nxt is the next expected byte. It buffers out-of-order segments and delivers only in-order bytes to the upper layer.',
  'ph.tcp.ack':
    'Cumulative ACK: ACK n means “I have everything up to byte n − 1, I am waiting for byte n”. The receiver replies at once to every segment: if rcv_nxt does not advance, the ACK equals the previous one (duplicate).',
  'ph.tcp.seq':
    '32-bit numbers that count bytes: they wrap around only after 4 GB, so the window limit of the other protocols does not matter here. The RTO comes from RTT samples: SRTT (average), RTTVAR (variation) and RTO = SRTT + 4·RTTVAR. Karn’s algorithm: ACKs of retransmitted segments give no samples.',
  'ph.tcp.eff':
    'Without losses it is like Go-Back-N and Selective Repeat: U = N / (1 + 2a), at most 100 %.',
  'ph.tcp.loss':
    'A loss in the middle of the window costs a single retransmission and no timeout (fast retransmit). If fewer than 3 segments leave after the lost one, the RTO has to expire.',
  'ph.tcp.pro':
    'Pros: resends only what is needed, notices losses early and adapts the timeout to the network.',
  'ph.tcp.con':
    'Cons: more complex sender and receiver; heavy reordering can cause useless fast retransmits.',
  'ph.tcp.try1':
    'Drop a segment in the middle of the window: three duplicate ACKs arrive and the segment is resent before the timeout.',
  'ph.tcp.try2':
    'With a window of 3 segments drop a segment: there are only 2 duplicates and the RTO has to expire.',
  'ph.tcp.try3':
    'Turn on jitter in Advanced channel and watch SRTT, RTTVAR and RTO change next to the sender.',
  'ex.tcp-fast-retransmit.title': 'TCP: fast retransmit',
  'ex.tcp-fast-retransmit.text':
    'Segment 200 is dropped. Segments 300, 400 and 500 arrive and are buffered: to each one the receiver replies ACK 200, the next byte it is waiting for (duplicate ACKs: dup 1, 2, 3). At the third duplicate the sender resends 200 at once, without waiting for the timeout. When it arrives, the gap is filled and a single ACK 800 acknowledges everything. Compare with the Go-Back-N example with the same fault.',
  'ex.tcp-rto.title': 'TCP: too few duplicate ACKs, waiting for the RTO',
  'ex.tcp-rto.text':
    'Window of 3 segments: 200 is dropped and after it only 300 and 400 leave. So only 2 duplicate ACKs arrive, one below the threshold: no fast retransmit, the sender has to wait for the timer (RTO) to expire. The same happens when the last segment of a transfer is lost, since no segment follows it. On timeout the RTO doubles (backoff), and the ACK of the resent segment gives no RTT sample (Karn’s algorithm).',
  'ex.tcp-jitter.title': 'TCP: the RTO adapts to a variable delay',
  'ex.tcp-jitter.text':
    'No losses, but every trip takes a little more or less time (jitter ± 50 %). At first the initial RTO of 4 s applies, which is too short: the timer expires and the sender resends a segment that had already arrived. Then every ACK brings an RTT sample: next to the sender watch SRTT (the average), RTTVAR (how much it varies) and RTO = SRTT + 4·RTTVAR, which stays above the measured times. For the rest of the minute no timer expires: compare with the Stop-and-Wait example with jitter, which has a fixed timeout.',
  'ex.tcp-riordino.title': 'TCP: reordering and a useless fast retransmit',
  'ex.tcp-riordino.text':
    'No losses, but the channel randomly delays 30 % of the segments and ACKs. Segment 300 is late: 400, 500 and 600 arrive first, and their 3 duplicate ACK 300s trigger a fast retransmit. The original 300 still arrives, so the retransmission is useless: the receiver discards it. This is why TCP waits for 3 duplicates and not 1: a little reordering must not be enough.',
  'dg.header.tcp':
    '{protocol} · MSS = {mss} bytes · N = {n} · a = {a} · initial RTO {to} s · data loss {ld} · ACK loss {la}',
};
