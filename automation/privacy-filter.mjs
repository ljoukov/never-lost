// On-device observation boundary. Only the configured demonstration case is supported.
const CASE_ID = 'R-2048';

const approved = Object.freeze({
  gp: Object.freeze({
    'referral-deferred': Object.freeze(['open-referral']),
  }),
  referral: Object.freeze({
    'awaiting-acceptance': Object.freeze(['accept-referral']),
    accepted: Object.freeze(['open-diary']),
  }),
  diary: Object.freeze({
    'no-active-booking': Object.freeze(['open-worklist']),
    'choose-slot': Object.freeze(['select-1040']),
    'slot-selected': Object.freeze(['select-1040', 'save-appointment']),
    saved: Object.freeze(['find-appointment']),
    'read-back': Object.freeze(['verify-appointment']),
    verified: Object.freeze(['publish-update', 'download-receipt']),
    published: Object.freeze(['open-patient', 'download-receipt']),
  }),
});

export const PLANNER_INSTRUCTIONS = [
  'The observation contains approved status and control codes for one referral.',
  'Choose one action from allowedActions and return only its exact code.',
  'If allowedActions is empty, return STOP.',
  'Do not request names, contact details, NHS numbers, screenshots or raw page text.',
].join(' ');

function deny(reason) {
  return Object.freeze({ ok: false, reason });
}

// Do not invoke accessors on unexpected input.
function ownValue(object, key) {
  if (object === null || typeof object !== 'object') return undefined;
  return Object.getOwnPropertyDescriptor(object, key)?.value;
}

function getPolicy(screen, state) {
  const states = typeof screen === 'string' && Object.hasOwn(approved, screen)
    ? approved[screen] : undefined;
  return states && typeof state === 'string' && Object.hasOwn(states, state)
    ? states[state] : undefined;
}

/**
 * Accept an observation captured locally. Any source fields beyond the four
 * explicitly read below stay on the local side. The returned object contains
 * no text values copied from DOM, DOM attributes, free text or screenshots.
 */
export function filterStaffObservation(capture) {
  const screen = ownValue(capture, 'screen');
  const state = ownValue(capture, 'state');
  const policy = getPolicy(screen, state);
  if (!policy) return deny('unknown-screen-or-state');
  if (ownValue(capture, 'caseId') !== CASE_ID) return deny('unexpected-case');

  const actions = ownValue(capture, 'actions');
  if (!Array.isArray(actions) || actions.length > policy.length) {
    return deny('unexpected-controls');
  }

  const enabled = new Set();
  for (let index = 0; index < actions.length; index += 1) {
    const candidate = ownValue(actions, index);
    if (!policy.includes(candidate) || enabled.has(candidate)) {
      return deny('unexpected-controls');
    }
    enabled.add(candidate);
  }

  const approvedScreen = Object.keys(approved).find(key => key === screen);
  const approvedState = Object.keys(approved[approvedScreen]).find(key => key === state);
  return Object.freeze({
    ok: true,
    observation: Object.freeze({
      screen: approvedScreen,
      state: approvedState,
      caseId: CASE_ID,
      allowedActions: Object.freeze(policy.filter(action => enabled.has(action))),
    }),
  });
}

/**
 * Capture a local browser's known staff screen without reading innerText,
 * markup, screenshot pixels, forms, link URLs, clipboard or storage.
 */
export function readLocalStaffObservation(document) {
  if (typeof document?.querySelectorAll !== 'function') return deny('unknown-screen-or-state');
  const screens = document.querySelectorAll('[data-privacy-screen]');
  if (screens.length !== 1) return deny('unknown-screen-or-state');

  const screen = screens[0];
  const controls = [...screen.querySelectorAll('[data-privacy-action]')];
  return filterStaffObservation({
    screen: screen.getAttribute('data-privacy-screen'),
    state: screen.getAttribute('data-privacy-state'),
    caseId: screen.getAttribute('data-privacy-case'),
    actions: controls
      .filter(control => !control.matches(':disabled') && !control.closest('[hidden], [aria-hidden="true"]'))
      .map(control => control.getAttribute('data-privacy-action')),
  });
}

/**
 * Check a planner recommendation against a fresh local capture. The caller
 * maps an approved control code to a fixed local handler for this screen.
 */
export function validateStaffAction(action, filtered) {
  if (ownValue(filtered, 'ok') !== true) return deny('unavailable-action');
  const observation = ownValue(filtered, 'observation');
  const safe = filterStaffObservation({
    screen: ownValue(observation, 'screen'),
    state: ownValue(observation, 'state'),
    caseId: ownValue(observation, 'caseId'),
    actions: ownValue(observation, 'allowedActions'),
  });
  if (!safe.ok || typeof action !== 'string') return deny('unavailable-action');

  const approvedAction = safe.observation.allowedActions.find(value => value === action);
  return approvedAction ? Object.freeze({ ok: true, action: approvedAction }) : deny('unavailable-action');
}
