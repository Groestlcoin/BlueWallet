import type { ECPairAPI } from 'ecpairgrs';
import * as bitcoin from 'groestlcoinjs-lib';

import ecc from './noble_ecc';

const wifgrs = require('wifgrs') as {
  decode: (wif: string, version?: number) => { privateKey: Uint8Array; compressed: boolean };
};

export function ecpairFromWIF(ECPair: ECPairAPI, wif: string) {
  const decodedWif = wifgrs.decode(wif, 0x80);
  return ECPair.fromPrivateKey(Buffer.from(decodedWif.privateKey), { compressed: decodedWif.compressed }); // GRS
}

export function tweakTaprootSigner(ECPair: ECPairAPI, keyPair: any, xOnlyPub: Uint8Array) {
  const tweakHash = bitcoin.crypto.taggedHash('TapTweak', Buffer.from(xOnlyPub)); // GRS
  if (typeof keyPair.tweak === 'function') return keyPair.tweak(tweakHash); // GRS

  const privKey = Buffer.from(keyPair.privateKey); // GRS
  const pubkey = ecc.pointFromScalar(privKey, true); // GRS
  if (!pubkey) throw new Error('Failed to derive public key for taproot tweak'); // GRS
  const evenPrivKey = pubkey[0] === 0x03 ? ecc.privateNegate(privKey) : privKey; // GRS
  if (!evenPrivKey) throw new Error('Failed to normalize private key for taproot tweak'); // GRS
  const tweaked = ecc.privateAdd(evenPrivKey, tweakHash); // GRS
  if (!tweaked) throw new Error('Failed to tweak private key for taproot'); // GRS
  return ECPair.fromPrivateKey(Buffer.from(tweaked), { compressed: true }); // GRS
}
