const ae = {
  caseId: 'ae',
  state: 'waiting',
  presentation: 'Lead with the estimated remaining time and make the next action easy to scan.',
  titles: ['Waiting in A&E', 'Your A&E wait'],
  summaries: [
    'The estimated wait is 25–40 minutes. The estimate can change as patients are assessed.',
    'Your current estimate is 25–40 minutes. It may change while you wait.',
  ],
  actions: [
    'Stay near the waiting area and look out for your call.',
    'Stay where the A&E team can find you for your next assessment.',
  ],
  steps: {
    wait: { label: 'Stay nearby', detail: 'Stay in the waiting area so the team can find you.' },
    timing: { label: 'Check the estimate', detail: 'The waiting time is an estimate and can change.' },
    contact: { label: 'Speak to reception', detail: 'Tell the A&E team if you feel worse while waiting.' },
  },
  voiceText: '',
};

const ward = {
  caseId: 'ward',
  state: 'awaiting-operation',
  presentation: 'Make this view accessible without vision. Use the action and concise status before any secondary information.',
  titles: ['Waiting for your operation', 'Your operation update'],
  summaries: [
    'The ward team is checking readiness. Your operation time is still to be confirmed.',
    'Your ward team will confirm the time after checking that everything is ready.',
  ],
  actions: [
    'Ask your ward team for the latest update.',
    'Use the call bell if you need help from the ward team.',
  ],
  steps: {
    readiness: { label: 'Ward checks', detail: 'The ward team is checking readiness for your operation.' },
    timing: { label: 'Timing', detail: 'A member of the ward team will confirm the time.' },
    support: { label: 'Get help', detail: 'Use the call bell if you need help.' },
  },
  voiceText: 'Your operation update. The ward team is checking readiness. Your operation time is still to be confirmed. Ask your ward team for the latest update. Use the call bell if you need help.',
};

const referred = {
  caseId: 'gp',
  state: 'referred',
  presentation: 'Make the booking team and next update the focus. The patient does not have an appointment yet.',
  titles: ['Your cardiology referral', 'Your referral to the cardiology clinic'],
  summaries: [
    'The cardiology booking team is arranging your appointment. Your next update is Monday 30 November.',
    'The cardiology clinic has your referral. The booking team will update you on Monday 30 November.',
  ],
  actions: [
    'Keep reference R-2048 handy for your next update.',
    'Look out for an update from the cardiology booking team.',
  ],
  steps: {
    received: { label: 'Referral received', detail: 'The cardiology clinic has received your GP referral.' },
    booking: { label: 'Booking in progress', detail: 'The provider booking team is arranging your appointment.' },
    update: { label: 'Next update', detail: 'Monday 30 November. Your reference is R-2048.' },
  },
  voiceText: '',
};

const booked = {
  caseId: 'gp',
  state: 'booked',
  presentation: 'Lead with the confirmed cardiology appointment and keep the reference visible.',
  titles: ['Cardiology appointment confirmed', 'Your cardiology appointment'],
  summaries: [
    'Your cardiology appointment is Wednesday 9 December 2026 at 10:40.',
    'The cardiology clinic has booked your appointment for Wednesday 9 December 2026 at 10:40.',
  ],
  actions: [
    'Keep reference R-2048 and check the details of your appointment.',
    'Save Wednesday 9 December 2026 at 10:40 and keep reference R-2048.',
  ],
  steps: {
    received: { label: 'Referral received', detail: 'The cardiology clinic received your GP referral.' },
    appointment: { label: 'Appointment confirmed', detail: 'Wednesday 9 December 2026 at 10:40, cardiology clinic.' },
    support: { label: 'Booking help', detail: 'Use reference R-2048 when contacting the booking team.' },
  },
  voiceText: '',
};

export function getCase(caseId, state) {
  if (caseId === 'ae' && (!state || state === ae.state)) return ae;
  if (caseId === 'ward' && (!state || state === ward.state)) return ward;
  if (caseId === 'gp' && (!state || state === referred.state)) return referred;
  if (caseId === 'gp' && state === booked.state) return booked;
  return null;
}

export function isApprovedSelection(definition, selection) {
  const ids = Object.keys(definition.steps);
  return Boolean(selection &&
    Number.isInteger(selection.t) && selection.t >= 0 && selection.t < definition.titles.length &&
    Number.isInteger(selection.s) && selection.s >= 0 && selection.s < definition.summaries.length &&
    Number.isInteger(selection.a) && selection.a >= 0 && selection.a < definition.actions.length &&
    Array.isArray(selection.steps) &&
    selection.steps.length === ids.length &&
    new Set(selection.steps).size === ids.length &&
    selection.steps.every(id => typeof id === 'string' && Object.hasOwn(definition.steps, id)));
}

export function renderModel(definition, selection = { t: 0, s: 0, a: 0, steps: Object.keys(definition.steps) }) {
  return {
    title: definition.titles[selection.t],
    summary: definition.summaries[selection.s],
    nextAction: definition.actions[selection.a],
    steps: selection.steps.map(id => definition.steps[id]),
    voiceText: definition.voiceText,
  };
}
