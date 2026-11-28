export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function endpoint(method, perform) {
  return async function handler(request, response) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      if (request.method !== method) {
        response.setHeader('Allow', method);
        throw new ApiError(405, 'Method not allowed.');
      }
      const data = await perform(request);
      if (Buffer.isBuffer(data)) {
        response.setHeader('Content-Type', 'audio/mpeg');
        response.statusCode = 200;
        response.end(data);
      } else {
        sendJson(response, 200, data);
      }
    } catch (error) {
      if (error instanceof ApiError) sendJson(response, error.status, { error: error.message });
      else sendJson(response, 500, { error: 'The request could not be completed.' });
    }
  };
}

function sendJson(response, status, body) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.end(JSON.stringify(body));
}

export function body(request, fields) {
  const contentLength = Number(request.headers?.['content-length'] || 0);
  if (contentLength > 4096) throw new ApiError(413, 'Request too large.');

  let value = request.body;
  if (Buffer.isBuffer(value)) value = value.toString('utf8');
  if (typeof value === 'string') {
    if (value.length > 4096) throw new ApiError(413, 'Request too large.');
    try {
      value = JSON.parse(value);
    } catch {
      throw new ApiError(400, 'Invalid JSON.');
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !fields.includes(key)) ||
      Object.values(value).some(field => typeof field !== 'string' || field.length > 1024)) {
    throw new ApiError(400, 'Invalid request fields.');
  }
  return value;
}

export function query(request) {
  const url = new URL(request.url, 'http://localhost');
  const parameters = url.searchParams;
  if (Array.from(parameters).some(([key]) => !['token', 'receipt'].includes(key)) ||
      parameters.getAll('token').length > 1 || parameters.getAll('receipt').length > 1) {
    throw new ApiError(400, 'Invalid query fields.');
  }
  return {
    token: parameters.get('token'),
    receipt: parameters.get('receipt'),
  };
}
