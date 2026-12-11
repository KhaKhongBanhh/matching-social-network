'use strict';

const { setTimeout: delay } = require('node:timers/promises');

const model = 'gemini-3.5-flash-lite';
const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

function createGeminiRequest({ key, request = fetch, interval = 0, timeout = 20000, maxOutputTokens = 256 }) {
  let lastRequest = 0;
  let latest;

  async function send(_url, options) {
    latest = undefined;
    let signal = options.signal;
    try {
      const wait = Math.max(0, lastRequest + interval - Date.now());
      if (wait) await delay(wait, undefined, { signal: options.signal });
      const { messages, response_format: responseFormat } = JSON.parse(options.body);
      const { schema } = responseFormat.json_schema;
      const array = schema.properties.order;
      lastRequest = Date.now();
      signal = AbortSignal.any([options.signal, AbortSignal.timeout(timeout)]);
      const response = await request(endpoint, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: messages[0].content }] },
          contents: [{ role: 'user', parts: [{ text: messages[1].content }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens,
            thinkingConfig: { thinkingLevel: 'MINIMAL' },
            responseMimeType: 'application/json',
            responseJsonSchema: array ? {
              ...schema,
              properties: { order: { ...array, items: { type: 'integer', minimum: 0, maximum: array.maxItems - 1 } } },
            } : schema,
          },
        }),
      });
      latest = { http_status: response.status, wait_ms: wait, request_ms: Date.now() - lastRequest };
      if (!response.ok) {
        const body = typeof response.json === 'function' ? await response.json().catch(() => null) : null;
        const message = body?.error?.message;
        latest.provider_error = body?.error?.status ?? 'HTTP_ERROR';
        if (typeof message === 'string') latest.provider_message = message.split(key).join('[REDACTED]').slice(0, 1000);
        return { ok: false };
      }
      const result = await response.json();
      latest.request_ms = Date.now() - lastRequest;
      const candidate = result.candidates?.[0];
      const usage = result.usageMetadata;
      if (Number.isInteger(usage?.totalTokenCount)) latest.total_tokens = usage.totalTokenCount;
      const text = (candidate?.content?.parts ?? []).filter(part => !part.thought && typeof part.text === 'string')
        .map(part => part.text).join('');
      return { ok: true, json: async () => ({
        choices: [{ finish_reason: candidate?.finishReason === 'STOP' ? 'stop' : 'incomplete', message: { content: text } }],
      }) };
    } catch {
      latest = { ...latest, error: signal.aborted ? 'timeout' : 'network_error' };
      return { ok: false };
    }
  }

  return { send, stats: () => latest };
}


module.exports = { model, createGeminiRequest };
