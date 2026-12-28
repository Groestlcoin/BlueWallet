import assert from 'assert';

import { ContactList } from '../../class/contact-list';

describe('ContactList', () => {
  it('isAddressValid()', () => {
    const cl = new ContactList();
    assert.ok(cl.isAddressValid('3BDsBDxDimYgNZzsqszNZobqQq3yd5Afco'));
    assert.ok(cl.isAddressValid('grs1quuafy8htjjj263cvpj7md84magzmc8svxxm766'));
    assert.ok(cl.isAddressValid('GRS1QH6TF004TY7Z7UN2V5NTU4MKF630545GV2PF49L'));

    assert.ok(!cl.isAddressValid('sfhsdhsdf'));
  });

  it('isPaymentCodeValid()', async () => {
    const cl = new ContactList();

    assert.ok(!cl.isPaymentCodeValid('sfdgsfdghsfd'));
    assert.ok(
      cl.isPaymentCodeValid(
        'PM8TJS2JxQ5ztXUpBBRnpTbcUXbUHy2T1abfrb3KkAAtMEGNbey4oumH7Hc578WgQJhPjBxteQ5GHHToTYHE3A1w6p7tU6KSoFmWBVbFGjKPisZ5iUDW',
      ),
    );

    assert.ok(
      cl.isPaymentCodeValid(
        'sp1qqgste7k9hx0qftg6qmwlkqtwuy6cycyavzmzj85c6qdfhjdpdjtdgqjuexzk6murw56suy3e0rd2cgqvycxttddwsvgxe2usfpxumr70xc9pkqwv',
      ),
    );

    assert.ok(
      cl.isPaymentCodeValid(
        'grssp1qqgste7k9hx0qftg6qmwlkqtwuy6cycyavzmzj85c6qdfhjdpdjtdgqjuexzk6murw56suy3e0rd2cgqvycxttddwsvgxe2usfpxumr70xcyzlle9',
      ),
    );

    assert.ok(!cl.isPaymentCodeValid('sp1qq'));
    assert.ok(!cl.isPaymentCodeValid('grssp1qq'));
  });
});
