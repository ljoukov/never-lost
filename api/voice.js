import { ApiError, body, endpoint } from '../lib/http.js';
import { readView, VOICE_LIFETIME } from '../lib/tokens.js';
import { getWardAudio } from '../lib/ai.js';

export default endpoint('POST', async request => {
  const { token } = body(request, ['token']);
  const { definition, issued } = readView(token);
  if (definition.caseId !== 'ward') throw new ApiError(400, 'Audio is available for the ward case.');
  if (issued + VOICE_LIFETIME <= Math.floor(Date.now() / 1000)) {
    throw new ApiError(410, 'The OpenAI audio link has expired.');
  }
  return getWardAudio(definition.voiceText);
});
