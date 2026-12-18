import BIP32Factory from 'bip32grs';
import bip38 from 'bip38grs';
import * as bip39 from 'bip39';
import * as bitcoin from 'groestlcoinjs-lib';
import React, { Component } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import * as BlueCrypto from 'react-native-blue-crypto';
import { Buffer as BufferModule } from 'buffer';
import wif from 'wifgrs';

import * as encryption from '../../blue_modules/encryption';
import * as fs from '../../blue_modules/fs';
import ecc from '../../blue_modules/noble_ecc';
import { hexToUint8Array, uint8ArrayToHex } from '../../blue_modules/uint8array-extras';
import BlueText from '../../components/BlueText';
// import { HDAezeedWallet } from '../../class/wallets/hd-aezeed-wallet'; // GRS
import { HDSegwitP2SHWallet } from '../../class/wallets/hd-segwit-p2sh-wallet';
import { LegacyWallet } from '../../class/wallets/legacy-wallet';
import { SegwitP2SHWallet } from '../../class/wallets/segwit-p2sh-wallet';
import { SLIP39LegacyP2PKHWallet } from '../../class/wallets/slip39-wallets';
import { TaprootWallet } from '../../class/wallets/taproot-wallet';
import presentAlert from '../../components/Alert';
import Button from '../../components/Button';
import SaveFileButton from '../../components/SaveFileButton';
import loc from '../../loc';
import { CreateTransactionUtxo } from '../../class/wallets/types';
import { BlueSpacing20 } from '../../components/BlueSpacing';
import { BlueLoading } from '../../components/BlueLoading';
import { LightningArkWallet } from '../../class/wallets/lightning-ark-wallet';
import { stopArkBackgroundTask } from '../../blue_modules/arkade-background';
import { SettingsSection, SettingsScrollView, settingsCardContent } from '../../components/SettingsSection';

const bip32 = BIP32Factory(ecc);

type TState = {
  started?: boolean;
  isLoading?: boolean;
  isOk?: boolean;
  errorMessage?: string;
};

function assertStrictEqual<T>(actual: T, expected: T, message?: string) {
  if (expected !== actual) {
    throw new Error(message || 'Assertion failed that ' + JSON.stringify(expected) + ' equals ' + JSON.stringify(actual));
  }
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
  },
  fullWidth: {
    width: '100%',
  },
});

export default class SelfTest extends Component {
  state: TState;

  constructor(props: object) {
    super(props);
    this.state = {
      started: false,
      isLoading: false,
    };
  }

  onPressImportDocument = async () => {
    try {
      fs.showFilePickerAndReadFile().then(file => {
        if (file && file.data && file.data.length > 0) {
          presentAlert({ message: file.data });
        } else {
          presentAlert({ message: 'Error reading file' });
        }
      });
    } catch (err) {
      console.log(err);
    }
  };

  runSelfTest = async () => {
    console.debug('SelfTest - runSelfTest');
    this.setState({
      started: true,
      isLoading: true,
      isOk: undefined,
      errorMessage: '',
    });

    let errorMessage = '';
    let isOk = true;
    let currentTest = 'startup';

    try {
      // Drain any Ark background-fetch listener before running the self-test.
      // A live background-fetch timer keeps Detox's FabricTimersIdlingResource
      // busy and disconnects the JS bridge before SelfTestOk can be observed.
      await stopArkBackgroundTask();

      await new Promise(resolve => setTimeout(resolve, 1_000)); // propagate ui

      if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
        currentTest = 'legacy wallet key generation';
        const uniqs: Record<string, 1> = {};
        const w = new SegwitP2SHWallet();
        for (let c = 0; c < 1000; c++) {
          await w.generate();
          if (uniqs[w.getSecret()]) {
            throw new Error('failed to generate unique private key');
          }
          uniqs[w.getSecret()] = 1;
        }
      } else {
        // skipping RN-specific test
      }

      //

      /* Disabled
      if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
        // Offline Ark smoke check: derive identity + namespace from a fixed
        // mnemonic. No init() / SDK / network — those calls hang Detox on CI.
        // The full Ark address regression (BIP86 path, DelegateVtxo wiring,
        // delegatorProvider) is pinned in tests/unit/lightning-ark-derivation.test.ts.
        const spkw = new LightningArkWallet();
        spkw.setSecret('arkade://abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about');
        const pubkey = await spkw._getIdentity().xOnlyPublicKey();
        if (!(pubkey instanceof Uint8Array) || pubkey.length !== 32) {
          throw new Error('Arkade x-only pubkey shape regression: length=' + (pubkey as Uint8Array | undefined)?.length);
        }
        const expectedNamespace = 'e13b00f781e8dfc57f8f2a936220ff24d132eaaf8c85d4b10b5337645085ee9a';
        const namespace = spkw.getNamespace();
        if (namespace !== expectedNamespace) {
          throw new Error(`Arkade namespace regression: expected ${expectedNamespace}, got ${namespace}`);
        }
      } else {
        // skipping RN-specific test
      }
      */

      /*
      if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
        const aezeed = new HDAezeedWallet();
        aezeed.setSecret(
          'abstract rhythm weird food attract treat mosquito sight royal actor surround ride strike remove guilt catch filter summer mushroom protect poverty cruel chaos pattern',
        );
        assertStrictEqual(await aezeed.validateMnemonicAsync(), true, 'Aezeed failed');
        assertStrictEqual(aezeed._getExternalAddressByIndex(0), 'bc1qdjj7lhj9lnjye7xq3dzv3r4z0cta294xy78txn', 'Aezeed failed');
      } else {
        // skipping RN-specific test
      }
      */

      let l: LegacyWallet | SegwitP2SHWallet = new LegacyWallet();
      currentTest = 'legacy wallet transaction';
      l.setSecret('L1NwUPQZKwGuPMS9R36rjezZpxKFYLmugFvDQBZCwYFukJ3pzWdb');
      assertStrictEqual(l.getAddress(), 'FbThBimw1krwL3QWf6XEk2Xen6NigyzGBT');
      let utxos: CreateTransactionUtxo[] = [
        {
          txid: '83b97118cbc82932f5cd6b4232247a6729b9b04975171b500199e2597896d0dd',
          vout: 0,
          value: 100000,
          txhex:
            '01000000000101a518573c27dc6bfc6fcedbed81957d5ea3acbd50b2014dfbda6e7da925a364820100000017160014a3b2e49860a9e7296e2a769ac7bcdca033f4236ffeffffff0150da1100000000001976a9144506c5cf10815e05a318e94fba6be7604d485ccc88ac024730440220315b6ed73ab1d27bef74c38dff0be000357a0a4f932bfa26bdfdc17aa442bb2e022043b0688e8e6a44c56c6745ac0d298278979a45bec3ad3edeebcfab01e566f160012102957467ae6eb2fa89458dff90b0c3a563e01865aa2a4a603c97c9f7c0f4eb7b2600000000',
        },
      ];

      let txNew = l.createTransaction(
        utxos,
        [{ value: 90000, address: 'FWp7bfoFEfczt1pVQrQddqVXBN9hPvUYqs' }],
        1,
        String(l.getAddress()),
        0xffffffff,
        false,
        0,
      );
      const txBitcoin = bitcoin.Transaction.fromHex(txNew.tx!.toHex());
      assertStrictEqual(
        txNew.tx!.toHex(),
        '0200000001ddd0967859e29901501b177549b0b929677a2432426bcdf53229c8cb1871b983000000006b483045022100aa45ad57d62c58a871ff22b7151c5ab80a246dec3a088d71b15040070d2a176e022044e2c255b79fd61a995aa40d3f071c90cad4bedb8b3b1defceb81d3ba28d5f73012103a371ab521dfdefefb6bce17ef9d066cbadd33cfb061e2482ac496c065ecddb45ffffffff02905f0100000000001976a914120ad7854152901ebeb269acb6cef20e71b3cf5988ac2e260000000000001976a9144506c5cf10815e05a318e94fba6be7604d485ccc88ac00000000',
      );
      assertStrictEqual(txBitcoin.ins.length, 1);
      assertStrictEqual(txBitcoin.outs.length, 2);
      assertStrictEqual('FWp7bfoFEfczt1pVQrQddqVXBN9hPvUYqs', bitcoin.address.fromOutputScript(txBitcoin.outs[0].script)); // to address
      assertStrictEqual(l.getAddress(), bitcoin.address.fromOutputScript(txBitcoin.outs[1].script)); // change address

      //

      currentTest = 'SegWit P2SH transaction';
      l = new SegwitP2SHWallet();
      l.setSecret('L1PfnzGXgSH8gVXYs5RbdtGPDQsUobnEih7uHgWSYg9yR17WMBha');
      if (l.getAddress() !== '36CZdzjnFDvdsTvHLqu3Fq64DgTKYqaf4x') {
        throw new Error('failed to generate segwit P2SH address from WIF');
      }

      //

      const wallet = new SegwitP2SHWallet();
      wallet.setSecret('KwZoFNfgbp62JyQY571j639L5cRJxKcx8AUJr4hBvt3hN82Sg5VV');
      assertStrictEqual(wallet.getAddress(), '3J5xoxEVcoWV9Eam9Af2223nNwuTj36HNw');

      utxos = [
        {
          txid: 'a56b44080cb606c0bd90e77fcd4fb34c863e68e5562e75b4386e611390eb860c',
          vout: 0,
          value: 300000,
        },
      ];

      txNew = wallet.createTransaction(
        utxos,
        [{ value: 90000, address: 'FWp7bfoFEfczt1pVQrQddqVXBN9hPvUYqs' }],
        1,
        String(wallet.getAddress()),
        0xffffffff,
        false,
        0,
      );
      const tx = bitcoin.Transaction.fromHex(txNew.tx!.toHex());
      assertStrictEqual(
        txNew.tx!.toHex(),
        '020000000001010c86eb9013616e38b4752e56e5683e864cb34fcd7fe790bdc006b60c08446ba50000000017160014928d55aca4d60ec0fb6d5b379befdecc59ba4a46ffffffff02905f0100000000001976a914120ad7854152901ebeb269acb6cef20e71b3cf5988aca63303000000000017a914b3d8fb042ed64b6cdf94b556ae46af2f5ca7d05e87024830450221008e787d736a9a6382075e4fe550186e58059f781def519fc967ba5158c69e8b4e022034369cf5ec964aa388f2c36dfb5ee0387306f933f12a71412748b6830bf35e7f012103ba358af62e085e166801cba8865e771a4cfb1bda000c3e053dc54c3ebe0c050f00000000',
      );
      assertStrictEqual(tx.ins.length, 1);
      assertStrictEqual(tx.outs.length, 2);
      assertStrictEqual('FWp7bfoFEfczt1pVQrQddqVXBN9hPvUYqs', bitcoin.address.fromOutputScript(tx.outs[0].script)); // to address
      assertStrictEqual(bitcoin.address.fromOutputScript(tx.outs[1].script), wallet.getAddress()); // change address

      //

      currentTest = 'Taproot address derivation';
      const taprootWallet = new TaprootWallet();
      taprootWallet.setSecret('L4PKRVk1Peaar5WuH5LiKfkTygWtFfGrFeH2g2t3YVVqiwmZdvAh');
      assertStrictEqual(
        taprootWallet.getAddress(),
        'grs1pm6lqlel3qxefsx0v39nshtghasvvp6ghn3e5hd5q280j5m9h7csqvdaulc',
        'failed to generate Groestlcoin Taproot address from WIF',
      );

      //

      currentTest = 'encryption roundtrip';
      const data2encrypt = 'really long data string';
      const crypted = encryption.encrypt(data2encrypt, 'password');
      const decrypted = encryption.decrypt(crypted, 'password');

      if (decrypted !== data2encrypt) {
        throw new Error('encryption lib is not ok');
      }

      //
      const mnemonic =
        'honey risk juice trip orient galaxy win situate shoot anchor bounce remind horse traffic exotic since escape mimic ramp skin judge owner topple erode';
      currentTest = 'BIP49 seed and address derivation';
      const seed = bip39.mnemonicToSeedSync(mnemonic);
      const root = bip32.fromSeed(seed);

      const path = "m/49'/17'/0'/0/0";
      const child = root.derivePath(path);
      const address = bitcoin.payments.p2sh({
        redeem: bitcoin.payments.p2wpkh({
          pubkey: Buffer.from(child.publicKey),
          network: bitcoin.networks.bitcoin,
        }),
        network: bitcoin.networks.bitcoin,
      }).address;

      if (address !== '395AFhKYJCYGGR7P4rwvgqBTTfQukiHrWy') {
        throw new Error('bip49 is not ok');
      }

      //
      if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
        currentTest = 'HD mnemonic generation and validation';
        const hd = new HDSegwitP2SHWallet();
        const hashmap: Record<string, 1> = {};
        for (let c = 0; c < 1000; c++) {
          await hd.generate();
          const secret = hd.getSecret();
          if (hashmap[secret]) {
            throw new Error('Duplicate secret generated!');
          }
          hashmap[secret] = 1;
          if (secret.split(' ').length !== 12 && secret.split(' ').length !== 24) {
            throw new Error('mnemonic phrase not ok');
          }
        }

        const hd2 = new HDSegwitP2SHWallet();
        hd2.setSecret(hd.getSecret());
        if (!hd2.validateMnemonic()) {
          throw new Error('mnemonic phrase validation not ok');
        }
      } else {
        // skipping RN-specific test
      }

      // BlueCrypto test
      if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
        currentTest = 'BlueCrypto scrypt';
        const hex = await BlueCrypto.scrypt('717765727479', '4749345a22b23cf3', 64, 8, 8, 32); // using non-default parameters to speed it up (not-bip38 compliant)
        if (hex.toUpperCase() !== 'F36AB2DC12377C788D61E6770126D8A01028C8F6D8FE01871CE0489A1F696A90')
          throw new Error('react-native-blue-crypto is not ok');
      }

      // bip38 test
      if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
        currentTest = 'BIP38 decrypt and WIF encode';
        let callbackWasCalled = false;
        const decryptedKey = await bip38.decryptAsync(
          '6PYWosLNqFysPwJxhifKSoop7dB4xtYQd9cxsAPzeXjF9kjD6Xhtda1nni',
          'qwerty',
          () => (callbackWasCalled = true),
        );
        console.log('[SelfTest] BIP38 input Buffer diagnostics', {
          globalBufferIsModuleBuffer: Buffer === BufferModule,
          decryptedKeyIsBuffer: Buffer.isBuffer(decryptedKey.privateKey),
          decryptedKeyIsUint8Array: decryptedKey.privateKey instanceof Uint8Array,
          decryptedKeyConstructor: decryptedKey.privateKey?.constructor?.name,
          moduleBufferRecognizesDecryptedKey: BufferModule.isBuffer(decryptedKey.privateKey),
        });
        const privateKeyBuffer = Buffer.from(decryptedKey.privateKey);
        console.log('[SelfTest] BIP38 converted Buffer diagnostics', {
          globalBufferRecognizesConvertedKey: Buffer.isBuffer(privateKeyBuffer),
          moduleBufferRecognizesConvertedKey: BufferModule.isBuffer(privateKeyBuffer),
          convertedKeyIsUint8Array: privateKeyBuffer instanceof Uint8Array,
          convertedKeyLength: privateKeyBuffer.length,
        });
        assertStrictEqual(
          wif.encode(0x80, privateKeyBuffer, decryptedKey.compressed), // GRS
          'KxqRtpd9vFju297ACPKHrGkgXuberTveZPXbRDiQ3MXZycTMtut3',
          'bip38 failed',
        );
        // bip38 with BlueCrypto doesn't support progress callback
        assertStrictEqual(callbackWasCalled, false, "bip38 doesn't use BlueCrypto");
      }

      // slip39 test
      if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
        currentTest = 'SLIP39 address derivation';
        const w = new SLIP39LegacyP2PKHWallet();
        w.setSecret(
          'shadow pistol academic always adequate wildlife fancy gross oasis cylinder mustang wrist rescue view short owner flip making coding armed\n' +
            'shadow pistol academic acid actress prayer class unknown daughter sweater depict flip twice unkind craft early superior advocate guest smoking',
        );
        assertStrictEqual(w._getExternalAddressByIndex(0), 'FaRzD8hmNC8BWb82gP4CtTv9WECsjDrzff', 'SLIP39 failed');
      }

      //

      if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
        currentTest = 'HTTPS URL opening';
        assertStrictEqual(await Linking.canOpenURL('https://www.groestlcoin.org'), true, 'Linking can not open https url');
      } else {
        // skipping RN-specific test'
      }

      // Buffer and Uint8Array tests
      currentTest = 'Buffer and Uint8Array conversion';
      assertStrictEqual(Buffer.from('00ff0f', 'hex').reverse().toString('hex'), '0fff00');
      assertStrictEqual(uint8ArrayToHex(hexToUint8Array('00ff0f').reverse()), '0fff00');

      //
    } catch (Err: any) {
      console.error(`[SelfTest] failed during ${currentTest}`, Err?.stack || Err?.message || String(Err));
      console.log(Err);
      errorMessage = `${currentTest}: ${Err?.message || String(Err)}`;
      isOk = false;
    }

    this.setState({
      isLoading: false,
      isOk,
      errorMessage,
    });
  };

  render() {
    return <SelfTestContent state={this.state} onPressImportDocument={this.onPressImportDocument} onPressRunSelfTest={this.runSelfTest} />;
  }
}

const SelfTestContent: React.FC<{ state: TState; onPressImportDocument: () => void; onPressRunSelfTest: () => void }> = ({
  state,
  onPressImportDocument,
  onPressRunSelfTest,
}) => {
  let selfTestResult: React.ReactNode = null;

  if (state.started) {
    if (state.isLoading) {
      selfTestResult = <BlueLoading />;
    } else if (state.isOk) {
      selfTestResult = (
        <View style={styles.center}>
          <BlueText testID="SelfTestOk" h4>
            OK
          </BlueText>
          <BlueSpacing20 />
          <BlueText>{loc.settings.about_selftest_ok}</BlueText>
        </View>
      );
    } else {
      selfTestResult = (
        <View style={styles.center}>
          <BlueText testID="SelfTestError" h4 numberOfLines={0}>
            {state.errorMessage}
          </BlueText>
        </View>
      );
    }
  }

  return (
    <SettingsScrollView automaticallyAdjustContentInsets contentInsetAdjustmentBehavior="automatic">
      <SettingsSection>
        <View style={settingsCardContent}>
          {selfTestResult}
          {!state.isLoading && (
            <>
              <BlueSpacing20 />
              <View style={styles.fullWidth}>
                <Button title="Run self-test" onPress={onPressRunSelfTest} testID="SelfTestLoading" />
              </View>
              <BlueSpacing20 />
              <View style={styles.fullWidth}>
                <SaveFileButton
                  fileName="bluewallet-selftest.txt"
                  fileContent={'Success on ' + new Date().toUTCString()}
                  style={styles.fullWidth}
                >
                  <Button title="Test Save to Storage" />
                </SaveFileButton>
              </View>
              <BlueSpacing20 />
              <View style={styles.fullWidth}>
                <Button title="Test File Import" onPress={onPressImportDocument} />
              </View>
              <BlueSpacing20 />
            </>
          )}
        </View>
      </SettingsSection>
    </SettingsScrollView>
  );
};
