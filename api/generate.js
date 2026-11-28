import { ApiError, body, endpoint } from '../lib/http.js';
import { getCase, renderModel } from '../lib/cases.js';
import { readReceipt, requireSigning, signView, verifyPresenterCode } from '../lib/tokens.js';
import { selectPresentation } from '../lib/ai.js';

export default endpoint('POST', async request => {
  const { caseId, code, receipt, preference = 'plain' } = body(request, ['caseId', 'code', 'receipt', 'preference']);
  verifyPresenterCode(code);

  if (!['plain', 'brief', 'steps', 'read-aloud'].includes(preference)) {
    throw new ApiError(400, 'Unknown presentation preference.');
  }
  if (receipt && caseId !== 'gp') throw new ApiError(400, 'This receipt is only for the GP referral.');

  const definition = receipt ? readReceipt(receipt) : getCase(caseId);
  if (!definition) throw new ApiError(400, 'Unknown case.');
  requireSigning();
  const selection = await selectPresentation(definition, preference);

  return {
    caseId: definition.caseId,
    state: definition.state,
    model: renderModel(definition, selection),
    token: signView(definition, selection),
    voiceAvailable: definition.caseId === 'ward',
  };
});
