import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError } from './http.js';
import { getCase, isApprovedSelection } from './cases.js';

export const VIEW_LIFETIME = 2 * 60 * 60;
export const VOICE_LIFETIME = 20 * 60;
const RECEIPT_LIFETIME = 8 * 60 * 60;

export function verifyPresenterCode(value) {
  const expected = process.env.NEVERLOST_PRESENTER_CODE;
  if (!expected || expected.length < 8) throw new ApiError(503, 'Presenter access is unavailable.');
  const digest = text => createHash('sha256').update(text).digest();
  if (typeof value !== 'string' || !timingSafeEqual(digest(value), digest(expected))) {
    throw new ApiError(401, 'Presenter code is incorrect.');
  }
}

export function requireSigning() {
  const secret = process.env.NEVERLOST_SIGNING_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ApiError(503, 'Patient link signing is unavailable.');
  }
  return secret;
}

function signature(payload) {
  return createHmac('sha256', requireSigning()).update(payload).digest();
}

function sign(kind, fields, lifetime) {
  const issued = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    v: 1,
    k: kind,
    iat: issued,
    exp: issued + lifetime,
    ...fields,
  })).toString('base64url');

  return payload + '.' + signature(payload).toString('base64url');
}

function read(token, kind, lifetime) {
  if (typeof token !== 'string' || token.length > 1024 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new ApiError(400, 'Invalid patient link.');
  }

  const [payload, transmission] = token.split('.');
  const signed = Buffer.from(transmission, 'base64url');
  if (signed.length !== 32 || signed.toString('base64url') !== transmission || !timingSafeEqual(signed, signature(payload))) {
    throw new ApiError(401, 'Invalid patient link signature.');
  }

  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    throw new ApiError(400, 'Invalid patient link.');
  }
  const now = Math.floor(Date.now() / 1000);
  if (data?.v !== 1 || data.k !== kind || !Number.isInteger(data.iat) ||
      !Number.isInteger(data.exp) || data.exp - data.iat !== lifetime || data.iat > now + 10) {
    throw new ApiError(400, 'Invalid patient link.');
  }
  if (data.exp <= now) throw new ApiError(410, 'This patient link has expired.');
  return data;
}

export function signView(definition, selection) {
  return sign('view', { c: definition.caseId, s: definition.state, p: selection }, VIEW_LIFETIME);
}

export function readView(token) {
  const data = read(token, 'view', VIEW_LIFETIME);
  const definition = getCase(data.c, data.s);
  if (!definition || definition.state !== data.s || !isApprovedSelection(definition, data.p)) {
    throw new ApiError(400, 'Invalid patient view.');
  }
  return { definition, selection: data.p, issued: data.iat };
}

export function signReceipt() {
  return sign('receipt', { c: 'gp', s: 'booked', r: 'R-2048' }, RECEIPT_LIFETIME);
}

export function readReceipt(token) {
  const data = read(token, 'receipt', RECEIPT_LIFETIME);
  if (data.c !== 'gp' || data.s !== 'booked' || data.r !== 'R-2048') {
    throw new ApiError(400, 'Invalid appointment receipt.');
  }
  return getCase(data.c, data.s);
}
