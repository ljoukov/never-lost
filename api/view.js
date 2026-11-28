import { ApiError, endpoint, query } from '../lib/http.js';
import { renderModel } from '../lib/cases.js';
import { readView, readReceipt, VOICE_LIFETIME } from '../lib/tokens.js';

export default endpoint('GET', async request => {
  const { token, receipt } = query(request);
  if (Boolean(token) === Boolean(receipt)) throw new ApiError(400, 'Provide one patient link or appointment receipt.');

  const { definition, selection, issued } = token ? readView(token) : { definition: readReceipt(receipt) };
  return {
    caseId: definition.caseId,
    state: definition.state,
    model: renderModel(definition, selection),
    voiceAvailable: definition.caseId === 'ward' && issued + VOICE_LIFETIME > Math.floor(Date.now() / 1000),
  };
});
