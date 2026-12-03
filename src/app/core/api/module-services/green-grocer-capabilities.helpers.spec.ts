import type { GreenGrocerProductCaseCapabilitiesDto } from '@interfaces';

import { resolveEffectiveGreenGrocerWorkflow } from './green-grocer-capabilities.helpers';

describe('resolveEffectiveGreenGrocerWorkflow', () => {
  const modes: Array<[string, boolean, boolean, boolean]> = [
    ['Disabled', false, false, false],
    ['CaseRequestReference', true, false, true],
    ['CaseToEstimatedQuantity', true, true, false],
    ['LinkedQuantity', true, true, false],
  ];

  for (const [
    workflowMode,
    workflowEnabled,
    quantityConversionEnabled,
    caseRequestReferenceMode,
  ] of modes) {
    it(`resolves ${workflowMode} mode`, () => {
      const result = resolveEffectiveGreenGrocerWorkflow(
        capabilities({ workflowMode, workflowEnabled, quantityConversionEnabled }),
      );

      expect(result).toEqual({ quantityConversionEnabled, caseRequestReferenceMode });
    });
  }

  it('keeps the legacy enabled fallback when explicit workflow fields are absent', () => {
    const result = resolveEffectiveGreenGrocerWorkflow(
      capabilities({ workflowMode: undefined, workflowEnabled: undefined, quantityConversionEnabled: undefined }),
    );

    expect(result).toEqual({
      quantityConversionEnabled: true,
      caseRequestReferenceMode: false,
    });
  });
});

function capabilities(
  overrides: Partial<GreenGrocerProductCaseCapabilitiesDto>,
): GreenGrocerProductCaseCapabilitiesDto {
  return {
    enabled: true,
    orderLinkingEnabled: false,
    requireOrderUserManualApproval: false,
    authDbProfileStorageEnabled: false,
    authDbTrackingEnabled: false,
    sourceWarehouseNo: 56,
    modelCodes: ['10', '11', '12', '23'],
    defaultOverDeliveryTolerancePercent: 20,
    severeOverDeliveryMultiplier: 1.5,
    ...overrides,
  };
}
