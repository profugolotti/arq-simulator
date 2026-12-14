import type { ProtocolDescriptor, ProtocolId } from '../types';
import { stopAndWait } from './stop-and-wait';
import { goBackN } from './go-back-n';
import { selectiveRepeat } from './selective-repeat';
import { tcp } from './tcp';

/** Registro dei protocolli: per aggiungerne uno basta un descrittore (vedi docs/extending-arq.md). */
export const protocols: Record<ProtocolId, ProtocolDescriptor> = {
  saw: stopAndWait,
  gbn: goBackN,
  sr: selectiveRepeat,
  tcp,
};
