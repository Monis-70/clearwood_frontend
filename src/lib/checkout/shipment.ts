import 'server-only';

import { currentSession } from '@/lib/api/personal';
import { trackShipment } from '@/lib/data/checkout';

import { awbOf, toShipmentView, unavailableWords, type ShipmentState } from './shipment-words';
import { keepShipment, shipmentFor } from './track-results';

/**
 * 13A (D80): what `/track-order/shipment?awb=` shows. A number the API's rule would refuse is said
 * at once, with no call; a found shipment kept in the last two minutes is answered from memory;
 * anything else asks the API with the shopper's own address chain (D81).
 */
export async function shipmentState(asked: string | string[] | undefined): Promise<ShipmentState> {
  if (asked === undefined) return { kind: 'idle' };
  const typed = (Array.isArray(asked) ? asked[0] : asked) ?? '';
  const awb = awbOf(typed);
  if (!awb) return { kind: 'invalid', awb: typed };
  const kept = shipmentFor(awb);
  if (kept) return { kind: 'found', awb, view: kept };
  const read = await trackShipment(await currentSession(), awb);
  switch (read.status) {
    case 'ok': {
      const view = toShipmentView(read.data, awb);
      keepShipment(awb, view);
      return { kind: 'found', awb, view };
    }
    case 'failed':
      return { kind: 'failed', awb, message: unavailableWords(read.error) };
    default:
      return { kind: read.status, awb };
  }
}
