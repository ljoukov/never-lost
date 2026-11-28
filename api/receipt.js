import { ApiError, body, endpoint } from '../lib/http.js';
import { signReceipt } from '../lib/tokens.js';

export default endpoint('POST', async request => {
  const { caseId, state, ref } = body(request, ['caseId', 'state', 'ref']);
  if (caseId !== 'gp' || state !== 'booked' || ref !== 'R-2048') {
    throw new ApiError(400, 'Unrecognised booking outcome.');
  }

  // This receipt makes the fixed example portable. It does not attest that an agent performed the booking.
  return { token: signReceipt() };
});
