import type { ECPairAPI } from 'ecpairgrs';

const wifgrs = require('wifgrs') as {
  decode: (wif: string, version?: number) => { privateKey: Uint8Array; compressed: boolean };
};

export function ecpairFromWIF(ECPair: ECPairAPI, wif: string) {
  const decodedWif = wifgrs.decode(wif, 0x80);
  return ECPair.fromPrivateKey(Buffer.from(decodedWif.privateKey), { compressed: decodedWif.compressed }); // GRS
}
