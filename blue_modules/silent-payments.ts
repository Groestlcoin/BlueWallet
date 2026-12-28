import base from 'base-x';
import { bech32m } from 'bech32';
import { sha256 } from 'hashes-grs/sha256';
import wif from 'wifgrs';

import { concatUint8Arrays } from './uint8array-extras';

const BASE58 = base('123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz');

const BITCOIN_SILENT_PAYMENT_PREFIX = 'sp';
const GROESTLCOIN_SILENT_PAYMENT_PREFIX = 'grssp';

const BITCOIN_P2TR_PREFIX = 'bc';
const GROESTLCOIN_P2TR_PREFIX = 'grs';

export function isSilentPaymentCode(address: string | undefined): boolean {
  if (!address) return false;
  const lower = address.toLowerCase();
  return lower.startsWith(`${GROESTLCOIN_SILENT_PAYMENT_PREFIX}1`) || lower.startsWith(`${BITCOIN_SILENT_PAYMENT_PREFIX}1`);
}

/**
 * The `silent-payments` package only understands BIP-352 codes with the `sp` HRP.
 * Groestlcoin uses `grssp`, so convert before handing a code to the library.
 */
export function normalizeSilentPaymentCodeForLibrary(code: string): string {
  const lower = code.toLowerCase();
  if (!lower.startsWith(`${GROESTLCOIN_SILENT_PAYMENT_PREFIX}1`)) return code;

  const decoded = bech32m.decode(lower, 1023);
  if (decoded.prefix !== GROESTLCOIN_SILENT_PAYMENT_PREFIX) {
    throw new Error('Unexpected silent payment code prefix');
  }
  return bech32m.encode(BITCOIN_SILENT_PAYMENT_PREFIX, decoded.words, 1023);
}

/** Convert the Bitcoin P2TR address produced by the `silent-payments` library to a Groestlcoin P2TR address. */
export function convertSilentPaymentOutputAddress(address: string): string {
  try {
    const decoded = bech32m.decode(address);
    if (decoded.prefix !== BITCOIN_P2TR_PREFIX) return address;
    return bech32m.encode(GROESTLCOIN_P2TR_PREFIX, decoded.words);
  } catch (_) {
    return address;
  }
}

/**
 * The `silent-payments` package decodes WIFs with the Bitcoin checksum variant.
 * Re-encode a Groestlcoin WIF with a Bitcoin checksum so the library can read the private key.
 */
export function convertGroestlcoinWifToBitcoinWif(grsWif: string): string {
  const decoded = wif.decode(grsWif, 0x80);
  const payload = new Uint8Array(33 + (decoded.compressed ? 1 : 0));
  payload[0] = 0x80;
  payload.set(decoded.privateKey, 1);
  if (decoded.compressed) payload[payload.length - 1] = 0x01;

  const checksum = sha256(sha256(payload)).slice(0, 4);
  return BASE58.encode(concatUint8Arrays([payload, checksum]));
}
