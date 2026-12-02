import { decodeHeic, HeicUnavailableError, prepareHeicError } from './heic-decoder';
import type { HeicRequest, HeicResponse } from './heic-protocol';

function send(result: HeicResponse, transfer: Transferable[] = []): void {
  self.postMessage(result, { transfer });
}

self.onmessage = (event: MessageEvent<HeicRequest>) => {
  void decodeHeic(event.data).then((result) => {
    send(result, result.pixels ? [result.pixels.buffer] : []);
  }).catch((error: unknown) => {
    send({ error: prepareHeicError(error), unavailable: error instanceof HeicUnavailableError });
  });
};
