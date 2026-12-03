import type { GreenGrocerProductCaseCapabilitiesDto } from '@interfaces';

export interface EffectiveGreenGrocerWorkflow {
  quantityConversionEnabled: boolean;
  caseRequestReferenceMode: boolean;
}

export function resolveEffectiveGreenGrocerWorkflow(
  capabilities: GreenGrocerProductCaseCapabilitiesDto,
): EffectiveGreenGrocerWorkflow {
  const workflowMode = (capabilities.workflowMode ?? '').trim().toLowerCase();

  return {
    quantityConversionEnabled:
      capabilities.quantityConversionEnabled ?? capabilities.enabled,
    caseRequestReferenceMode:
      capabilities.workflowEnabled === true && workflowMode === 'caserequestreference',
  };
}
