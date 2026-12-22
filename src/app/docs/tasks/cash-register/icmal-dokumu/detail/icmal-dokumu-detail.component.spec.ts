import { signal } from '@angular/core';
import { IcmalDokumuDetailComponent } from './icmal-dokumu-detail.component';

describe('IcmalDokumuDetailComponent payment category', () => {
  const onlineTemplate = {
    paymentName: 'Online Odeme',
    paymentTypeId: 10,
    paymentTypeNo: 10,
    paymentGenus: 1,
    terminalId: '',
    accountCode: '0021',
    slipNumber: 0,
    amountValue: 0
  };

  function createSubject(): any {
    return Object.create(IcmalDokumuDetailComponent.prototype);
  }

  it('keeps a legacy online payment in the explicitly selected online category', () => {
    const result = createSubject().createDetailFromTemplate(
      onlineTemplate,
      { source: '', category: '' },
      'onlineSale'
    );

    expect(result.source).toBe('onlineSale');
    expect(result.category).toBe('Online/Vadeli');
    expect(result.paymentTypeNo).toBe(10);
  });

  it('preserves the online category while changing an existing online detail type', () => {
    const result = createSubject().createDetailFromTemplate(onlineTemplate, {
      source: 'onlineSale',
      category: 'Online/Vadeli'
    });

    expect(result.source).toBe('onlineSale');
    expect(result.category).toBe('Online/Vadeli');
  });

  it('excludes canonical and legacy cash totals without dropping named expense rows', () => {
    const subject = createSubject();
    subject.editableDetails = () => [
      createDetail(500, 'Nakit'),
      createDetail(0, ' NAKIT '),
      createDetail(110, 'Kasadan Nakit Cikis')
    ];

    const request = subject.buildEditableDetailsRequest();

    expect(request.length).toBe(1);
    expect(request[0]).toEqual(jasmine.objectContaining({
      paymentTypeId: 110,
      typeName: 'Kasadan Nakit Cikis'
    }));
  });

  it('keeps free-amount total intact when updating Birlik Premium Kart quantity', () => {
    const subject = createSubject();
    subject.editableGiftCheckMovements = signal([
      {
        value: 1,
        giftCheckTypeID: 11,
        giftCheckTypeName: 'Birlik Premium Kart',
        quantity: 1,
        total: 2800.5
      }
    ]);

    subject.updateEditableGiftCheck(0, 'quantity', '3');

    expect(subject.editableGiftCheckMovements()[0]).toEqual(
      jasmine.objectContaining({
        giftCheckTypeID: 11,
        quantity: 3,
        total: 2800.5
      })
    );
  });

  it('recalculates total for fixed-value gift checks when quantity changes', () => {
    const subject = createSubject();
    subject.editableGiftCheckMovements = signal([
      {
        value: 1000,
        giftCheckTypeID: 12,
        giftCheckTypeName: 'Hediye Ceki 1000 TL',
        quantity: 1,
        total: 1000
      }
    ]);

    subject.updateEditableGiftCheck(0, 'quantity', '3');

    expect(subject.editableGiftCheckMovements()[0].total).toBe(3000);
  });

  it('validates that Birlik Premium Kart requires both positive quantity and positive total', () => {
    const subject = createSubject();
    subject.editableDetails = signal([]);
    subject.editableBanknoteMovements = signal([]);
    subject.editableGiftCheckMovements = signal([
      {
        value: 1,
        giftCheckTypeID: 11,
        giftCheckTypeName: 'Birlik Premium Kart',
        quantity: 2,
        total: 0
      }
    ]);

    expect(subject.validateEditableRows()).toContain('Birlik Premium Kart');

    subject.editableGiftCheckMovements.set([
      {
        value: 1,
        giftCheckTypeID: 11,
        giftCheckTypeName: 'Birlik Premium Kart',
        quantity: 0,
        total: 1500
      }
    ]);

    expect(subject.validateEditableRows()).toContain('Birlik Premium Kart');

    subject.editableGiftCheckMovements.set([
      {
        value: 1,
        giftCheckTypeID: 11,
        giftCheckTypeName: 'Birlik Premium Kart',
        quantity: 2,
        total: 2049.25
      }
    ]);

    expect(subject.validateEditableRows()).toBeNull();
  });

  it('renders Birlik Premium Kart label instead of 1.00 TL in detail view', () => {
    const subject = createSubject();

    expect(
      subject.getGiftCheckMovementDisplayLabel({
        value: 1,
        giftCheckTypeID: 11,
        giftCheckTypeName: 'Birlik Premium Kart',
        quantity: 2,
        total: 2049.25
      })
    ).toBe('Birlik Premium Kart');
  });

  it('does not invent a free-amount total when loading a card with a zero total', () => {
    const subject = createSubject();
    const line = { value: 1, giftCheckTypeID: 11, quantity: 3, total: 0 };
    expect(subject.normalizeEditableGiftCheck(line).total).toBe(0);
    expect(subject.normalizeEditableGiftCheck({ ...line, giftCheckTypeID: 12 }).total).toBe(3);
  });

  it('rejects fractional quantities instead of submitting a different quantity', () => {
    const subject = createSubject();
    subject.editableDetails = signal([]);
    subject.editableBanknoteMovements = signal([]);
    for (const typeId of [11, 12]) {
      subject.editableGiftCheckMovements = signal([
        { value: 100, giftCheckTypeID: typeId, quantity: 1, total: 150 }
      ]);
      subject.updateEditableGiftCheck(0, 'quantity', '1.5');
      expect(subject.editableGiftCheckMovements()[0].quantity).toBe(1.5);
      expect(subject.validateEditableRows()).not.toBeNull();
    }
  });

  it('submits manual card totals and fixed-value checks together without replacing their amounts', () => {
    const subject = createSubject();
    subject.editableGiftCheckMovements = signal([
      { value: 0, giftCheckTypeID: 11, quantity: 3, total: 2049.25 },
      { value: 100, giftCheckTypeID: 12, quantity: 2, total: 200 }
    ]);
    expect(subject.buildEditableGiftChecksRequest()).toEqual([
      { value: 1, giftCheckType: 11, quantity: 3, total: 2049.25 },
      { value: 100, giftCheckType: 12, quantity: 2, total: 200 }
    ]);
  });

  it('rejects card totals that would round to zero in the submitted request', () => {
    const subject = createSubject();
    subject.editableDetails = signal([]);
    subject.editableBanknoteMovements = signal([]);
    subject.editableGiftCheckMovements = signal([
      { value: 1, giftCheckTypeID: 11, quantity: 1, total: 0.001 }
    ]);
    expect(subject.validateEditableRows()).toContain('Birlik Premium Kart');
  });

  function createDetail(paymentTypeID: number, typeName: string): Record<string, unknown> {
    return {
      typeName,
      paymentName: '',
      paymentTypeID,
      paymentTypeNo: paymentTypeID,
      accountCode: '',
      slipNumber: 0,
      amount: 10,
      terminalId: '',
      source: '',
      category: '',
      description: '',
      paymentTypeKey: ''
    };
  }
});
