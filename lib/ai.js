import { ApiError } from './http.js';
import { isApprovedSelection } from './cases.js';

const textModel = 'gpt-4.1-mini';
const speechModel = 'gpt-4o-mini-tts';

async function openAI(path, input) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new ApiError(503, 'OpenAI is not configured.');

  let result;
  try {
    result = await fetch('https://api.openai.com/v1/' + path, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ApiError(502, 'OpenAI did not respond.');
  }

  if (!result.ok) {
    if (result.status === 401 || result.status === 403) {
      throw new ApiError(502, 'OpenAI rejected the configured credential or model access.');
    }
    if (result.status === 429) {
      throw new ApiError(503, 'OpenAI usage is limited at the moment.');
    }
    throw new ApiError(502, 'OpenAI could not complete the request.');
  }
  return result;
}

function choices(values) {
  return { type: 'integer', enum: values.map((_, index) => index) };
}

export async function selectPresentation(definition, preference = 'plain') {
  const stepIds = Object.keys(definition.steps);
  const schema = {
    type: 'object',
    properties: {
      t: choices(definition.titles),
      s: choices(definition.summaries),
      a: choices(definition.actions),
      steps: {
        type: 'array',
        items: { type: 'string', enum: stepIds },
        minItems: stepIds.length,
        maxItems: stepIds.length,
      },
    },
    required: ['t', 's', 'a', 'steps'],
    additionalProperties: false,
  };

  const result = await openAI('responses', {
    model: textModel,
    store: false,
    max_output_tokens: 240,
    instructions: 'Choose a patient interface title, summary, and immediate action from the approved options. Return their zero-based indexes t, s, a. Order all supplied step IDs exactly once. You may choose and order existing content only. Prioritize the given presentation preference.',
    input: JSON.stringify({
      presentation: definition.presentation,
      preference,
      titles: definition.titles,
      summaries: definition.summaries,
      actions: definition.actions,
      steps: definition.steps,
    }),
    text: {
      format: { type: 'json_schema', name: 'patient_view_selection', strict: true, schema },
    },
  });

  let selection;
  try {
    const data = await result.json();
    const output = data.output
      ?.filter(item => item.type === 'message')
      .flatMap(item => item.content ?? [])
      .filter(part => part.type === 'output_text')
      .map(part => part.text)
      .join('');
    selection = JSON.parse(output);
  } catch {
    throw new ApiError(502, 'OpenAI did not return a usable patient view.');
  }

  if (!isApprovedSelection(definition, selection)) {
    throw new ApiError(502, 'The generated view did not pass validation.');
  }

  return { t: selection.t, s: selection.s, a: selection.a, steps: selection.steps };
}

let wardAudio;

export async function getWardAudio(narration) {
  // This endpoint has one approved narration. Reuse its audio within each warm instance.
  if (!wardAudio) {
    wardAudio = openAI('audio/speech', {
      model: speechModel,
      voice: 'marin',
      response_format: 'mp3',
      instructions: 'Read the words exactly as written. Use a calm, clear pace and a British English accent.',
      input: narration,
    })
      .then(result => result.arrayBuffer())
      .then(bytes => Buffer.from(bytes))
      .catch(error => {
        wardAudio = undefined;
        throw error;
      });
  }

  const audio = await wardAudio;
  if (audio.length === 0) {
    wardAudio = undefined;
    throw new ApiError(502, 'OpenAI returned no audio.');
  }
  return audio;
}
