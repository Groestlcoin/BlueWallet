import assert from 'assert';
import * as bitcoin from 'groestlcoinjs-lib';

import { TaprootWallet } from '../../class/wallets/taproot-wallet';
import { errorMessage } from '../../helpers/errorMessage';

describe('Taproot wallet', () => {
  it('can convert scriptPubKey to address', () => {
    let address = TaprootWallet.scriptPubKeyToAddress('512040ef293a8a0ebaf8b351a27d89ff4b5b3822a635e4afdca77a30170c363bafa3');
    assert.strictEqual(address, 'grs1pgrhjjw52p6a03v635f7cnl6ttvuz9f34ujhaefm6xqtscd3m473sddqf9v');
    address = TaprootWallet.scriptPubKeyToAddress('');
    assert.strictEqual(address, false);
    address = TaprootWallet.scriptPubKeyToAddress('trololo');
    assert.strictEqual(address, false);
  });

  it('can derive address from WIF', () => {
    const w = new TaprootWallet();
    w.setSecret('L4PKRVk1Peaar5WuH5LiKfkTygWtFfGrFeH2g2t3YVVqiwmZdvAh');
    assert.strictEqual(w.getAddress(), 'grs1pm6lqlel3qxefsx0v39nshtghasvvp6ghn3e5hd5q280j5m9h7csqvdaulc');
    assert.ok(w.weOwnAddress('grs1pm6lqlel3qxefsx0v39nshtghasvvp6ghn3e5hd5q280j5m9h7csqvdaulc'));
    assert.ok(w.weOwnAddress('GRS1PM6LQLEL3QXEFSX0V39NSHTGHASVVP6GHN3E5HD5Q280J5M9H7CSQVDAULC'));
    assert.ok(!w.weOwnAddress('grs1ptestlpef53v6vyku3f9rk0ve2mek2fdwnd9k6q3mnyn6vs9nqlsq0gx7fd'));
  });

  it('can derive address from WIF 2', () => {
    const w = new TaprootWallet();
    w.setSecret('L2an3aQwN2RX5YLkeXuFHUTVHuj1UKqRf38nESJRf6R9NmMYseCx');
    assert.strictEqual(w.getAddress(), 'grs1ptestlpef53v6vyku3f9rk0ve2mek2fdwnd9k6q3mnyn6vs9nqlsq0gx7fd');
    assert.ok(w.weOwnAddress('grs1ptestlpef53v6vyku3f9rk0ve2mek2fdwnd9k6q3mnyn6vs9nqlsq0gx7fd'));
  });

  it('can create transaction', () => {
    const w = new TaprootWallet();
    w.setSecret('L4PKRVk1Peaar5WuH5LiKfkTygWtFfGrFeH2g2t3YVVqiwmZdvAh');

    const utxos = [
      {
        height: 0,
        value: 10000,
        address: 'grs1pm6lqlel3qxefsx0v39nshtghasvvp6ghn3e5hd5q280j5m9h7csqvdaulc',
        txid: '4dc4c9a03dd7005310a313c5ef1754e5e53888d587073f01a5a662501c12ac3b',
        vout: 0,
      },
    ];

    // sendMax
    const txNew = w.createTransaction(
      utxos,
      [{ address: 'FWp7bfoFEfczt1pVQrQddqVXBN9hPvUYqs' }],
      4,
      String(w.getAddress()),
      0xffffffff,
      false,
      0,
    );
    assert.ok(txNew.tx);

    assert.strictEqual(
      txNew.tx.toHex(),
      '020000000001013bac121c5062a6a5013f0787d58838e5e55417efc513a3105300d73da0c9c44d0000000000ffffffff0178250000000000001976a914120ad7854152901ebeb269acb6cef20e71b3cf5988ac0140fca67d540a9005ed9d7f4d8535dfb67138c53ceca692383807d744f25f135aa1c34498543c5e520b791eea271da8ca3774f2f3b9fbfc083d8138729dd5330a7500000000',
    );

    // verifying:
    const tx = bitcoin.Transaction.fromHex(txNew.tx.toHex());
    assert.strictEqual(tx.ins.length, 1);
    assert.strictEqual(tx.outs.length, 1);
    assert.strictEqual('FWp7bfoFEfczt1pVQrQddqVXBN9hPvUYqs', bitcoin.address.fromOutputScript(tx.outs[0].script)); // to address
  });

  it('estimates fee using taproot input size, not p2wpkh', () => {
    const w = new TaprootWallet();
    w.setSecret('L4PKRVk1Peaar5WuH5LiKfkTygWtFfGrFeH2g2t3YVVqiwmZdvAh');
    const address = String(w.getAddress());
    const utxos = [
      { height: 0, value: 100000, address, txid: '4dc4c9a03dd7005310a313c5ef1754e5e53888d587073f01a5a662501c12ac3b', vout: 0 },
      { height: 0, value: 100000, address, txid: '4dc4c9a03dd7005310a313c5ef1754e5e53888d587073f01a5a662501c12ac3b', vout: 1 },
    ];

    // 2 taproot inputs, p2tr target + p2tr change
    const txNew = w.createTransaction(utxos, [{ address, value: 150000 }], 1, address, 0xffffffff, false, 0);
    assert.ok(txNew.tx);
    assert.strictEqual(txNew.tx.ins.length, 2);
    assert.strictEqual(txNew.tx.outs.length, 2);

    const vsize = txNew.tx.virtualSize();
    assert.ok(txNew.fee >= vsize, `fee ${txNew.fee} is below 1 sat/vbyte for ${vsize} vbytes`);
    // allow only rounding slack; p2wpkh sizing would overpay by ~10 vbytes per input
    assert.ok(txNew.fee <= vsize + 4, `fee ${txNew.fee} overpays for ${vsize} vbytes`);
  });

  it('never creates change below dust limit', () => {
    const w = new TaprootWallet();
    w.setSecret('L4PKRVk1Peaar5WuH5LiKfkTygWtFfGrFeH2g2t3YVVqiwmZdvAh');
    const address = String(w.getAddress());
    const utxos = [
      { height: 0, value: 100000, address, txid: '4dc4c9a03dd7005310a313c5ef1754e5e53888d587073f01a5a662501c12ac3b', vout: 0 },
    ];

    // sweeping target value so the remainder crosses the dust window. p2tr dust limit is 330 sats
    for (const feeRate of [0.5, 1, 2, 2.3]) {
      let minChange = Infinity;
      for (let value = 100000 - 1200; value < 100000; value++) {
        let res;
        try {
          res = w.coinselect(utxos, [{ address: 'FWp7bfoFEfczt1pVQrQddqVXBN9hPvUYqs', value }], feeRate);
        } catch (e) {
          assert.ok(errorMessage(e).includes('Not enough balance'), errorMessage(e));
          break;
        }
        const change = res.outputs.find(o => !o.address);
        if (change) minChange = Math.min(minChange, change.value);
      }
      // change is created as soon as it is relayable (330 sats for p2tr) and worth spending (148 vbytes on current fee rate),
      // but not earlier. it would be 546 if change script was not passed to coinselect lib, as it assumes p2pkh then
      assert.strictEqual(minChange, Math.max(330, Math.floor(148 * feeRate) + 1), `feeRate ${feeRate}`);
    }
  });

  it('pays requested feerate when sending to uppercase bech32 address', () => {
    const w = new TaprootWallet();
    w.setSecret('L4PKRVk1Peaar5WuH5LiKfkTygWtFfGrFeH2g2t3YVVqiwmZdvAh');
    const address = String(w.getAddress());
    const utxos = [
      { height: 0, value: 100000, address, txid: '4dc4c9a03dd7005310a313c5ef1754e5e53888d587073f01a5a662501c12ac3b', vout: 0 },
    ];

    // sendMax
    const txNew = w.createTransaction(
      utxos,
      [{ address: 'GRS1PGRHJJW52P6A03V635F7CNL6TTVUZ9F34UJHAEFM6XQTSCD3M473SDDQF9V' }],
      1,
      address,
      0xffffffff,
      false,
      0,
    );
    assert.ok(txNew.tx);
    assert.strictEqual(
      bitcoin.address.fromOutputScript(txNew.tx.outs[0].script),
      'grs1pgrhjjw52p6a03v635f7cnl6ttvuz9f34ujhaefm6xqtscd3m473sddqf9v',
    );
    const vsize = txNew.tx.virtualSize();
    assert.ok(txNew.fee >= vsize, `fee ${txNew.fee} is below 1 sat/vbyte for ${vsize} vbytes`);
  });
});
