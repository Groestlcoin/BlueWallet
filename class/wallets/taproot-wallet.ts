import * as bitcoin from 'groestlcoinjs-lib';
import { ECPairFactory } from 'ecpairgrs';

import ecc from '../../blue_modules/noble_ecc';
import { ecpairFromWIF, tweakTaprootSigner } from '../../blue_modules/ecpair';

import { SegwitBech32Wallet } from './segwit-bech32-wallet';
import { CreateTransactionResult, CreateTransactionUtxo } from './types.ts';
import { CoinSelectTarget } from 'coinselect';
import { hexToUint8Array } from '../../blue_modules/uint8array-extras';
import { errorMessage } from '../../helpers/errorMessage';
const ECPair = ECPairFactory(ecc);

export class TaprootWallet extends SegwitBech32Wallet {
  static readonly type = 'taproot';
  static readonly typeReadable = 'Taproot (P2TR)';
  // @ts-ignore: override
  public readonly type = TaprootWallet.type;
  public readonly typeReadable = TaprootWallet.typeReadable;
  // @ts-ignore: override
  public readonly segwitType = 'p2tr';

  static fromJson<T extends TaprootWallet>(this: new () => T, obj: string): T {
    const wallet = Object.assign(new this(), JSON.parse(obj) as Record<string, unknown>);
    // older versions serialized this wallet with segwitType 'p2wpkh', which made coinselect overestimate input size
    // this override can be removed in 2028, by then all stored wallets should be re-saved with the correct value
    (wallet as { segwitType: string }).segwitType = 'p2tr';
    return wallet;
  }

  /**
   * Converts script pub key to a Taproot address if it can. Returns FALSE if it cant.
   *
   * @param scriptPubKey
   * @returns {boolean|string} Either bech32 address or false
   */
  static scriptPubKeyToAddress(scriptPubKey: string): string | false {
    try {
      const publicKey = Buffer.from(hexToUint8Array(scriptPubKey)); // GRS
      return bitcoin.address.fromOutputScript(publicKey, bitcoin.networks.bitcoin);
    } catch (_) {
      return false;
    }
  }

  allowSend() {
    return true;
  }

  isSegwit() {
    return true;
  }

  allowSignVerifyMessage() {
    return true;
  }

  getAddress(): string | false {
    if (this._address) return this._address;
    let address;
    try {
      const keyPair = ecpairFromWIF(ECPair, this.secret);
      if (!keyPair.compressed) {
        console.warn('only compressed public keys are good for segwit');
        return false;
      }
      const xOnlyPubkey = Buffer.from(keyPair.publicKey.subarray(1, 33)); // GRS
      address = bitcoin.payments.p2tr({
        internalPubkey: xOnlyPubkey,
      }).address;
    } catch (err) {
      console.log(errorMessage(err));
      return false;
    }
    this._address = address ?? false;

    return this._address;
  }

  createTransaction(
    utxos: CreateTransactionUtxo[],
    targets: CoinSelectTarget[],
    feeRate: number,
    changeAddress: string,
    sequence: number,
    skipSigning = false,
    masterFingerprint: number,
  ): CreateTransactionResult {
    if (targets.length === 0) throw new Error('No destination provided');
    const { inputs, outputs, fee } = this.coinselect(utxos, targets, feeRate);
    sequence = sequence || 0xffffffff; // default if not passed

    // Derive keyPair & x-only pubkey
    const keyPair = ecpairFromWIF(ECPair, this.secret);
    const pubkey = keyPair.publicKey; // compressed: 0x02/03 || X
    const xOnlyPub = Buffer.from(pubkey.subarray(1, 33)); // strip prefix // GRS

    // Precompute the P2TR payment (to rebuild scriptPubKey)
    const p2tr = bitcoin.payments.p2tr({
      internalPubkey: xOnlyPub,
    });
    if (!p2tr.output) throw new Error('Could not build p2tr.output');

    const psbt = new bitcoin.Psbt();

    // Add Taproot inputs
    inputs.forEach((input, idx) => {
      psbt.addInput({
        hash: input.txid,
        index: input.vout,
        sequence,
        witnessUtxo: {
          script: p2tr.output!,
          value: input.value, // GRS
        },
        // tell PSBT it’s a key-path Taproot spend
        tapInternalKey: xOnlyPub,
      });
    });

    // Add outputs
    outputs.forEach(output => {
      // if output has no address - this is change output
      if (!output.address) output.address = changeAddress;
      psbt.addOutput({
        address: output.address!,
        value: output.value, // GRS
      });
    });

    let tx;
    if (!skipSigning) {
      // Sign each input as a Taproot key-path spend
      inputs.forEach((_, idx) => {
        const tweakedSigner = tweakTaprootSigner(ECPair, keyPair, xOnlyPub); // GRS
        const wScript = psbt.data.inputs[idx].witnessUtxo?.script; // GRS
        const signerPub = tweakedSigner.publicKey; // GRS
        console.log('[Taproot] signing API availability:', { // GRS
          signTaprootInput: typeof psbt.signTaprootInput,
          tweak: typeof keyPair.tweak,
          taggedHash: typeof bitcoin.crypto.taggedHash,
          hasSignSchnorr: typeof (tweakedSigner as unknown as { signSchnorr?: unknown }).signSchnorr,
          scriptIsBuffer: Buffer.isBuffer(wScript),
          scriptSubIsBuffer: Buffer.isBuffer(wScript?.subarray(2, 34)),
          scriptSliceIsBuffer: Buffer.isBuffer(wScript?.slice(2, 34)),
          scriptIsUint8Array: wScript instanceof Uint8Array,
          signerPubIsBuffer: Buffer.isBuffer(signerPub),
          signerXOnlySubIsBuffer: Buffer.isBuffer(signerPub?.subarray(1, 33)),
          signerXOnlySliceIsBuffer: Buffer.isBuffer(signerPub?.slice(1, 33)),
          signerPubIsUint8Array: signerPub instanceof Uint8Array,
        });
        psbt.signTaprootInput(idx, tweakedSigner); // GRS
      });

      // Finalize all inputs (will auto-detect Taproot)
      psbt.finalizeAllInputs();
      tx = psbt.extractTransaction();
    }

    return { tx, inputs, outputs, fee, psbt };
  }
}
