'use strict';

const { runLlmBenchmark } = require('./run_llm.cjs');
const { loadBenchmark, suite } = require('./evaluate.cjs');
const { model, createGeminiRequest } = require('../../server/modules/dating/helpers/bioGeminiRequest');

const timeoutMs = 20000;
const intervalMs = 13000;

function withEvidencePrompt(send) {
  const rubric = [
    "Identify the activity the viewer wants to do together, and any explicit constraints on how, when or with whom.",
    "For each candidate, distinguish direct evidence they can do that activity together from a partial connection or an explicit conflict.",
    "Recognize paraphrases. A shared word or interest tag alone is weak evidence. A missing detail is unknown.",
    "Respect explicit relationship intentions. When two goals are compatible, prioritize concrete evidence of shared plans over an exact match in the goal label.",
    "Review the boundary between the fifth and sixth positions for overlooked stronger matches before returning the full order."
  ].join(' ');
  return (url, options) => {
    const body = JSON.parse(options.body);
    body.messages[0].content += ' ' + rubric;
    return send(url, { ...options, body: JSON.stringify(body) });
  };
}

async function main() {
  const key = process.env.MATCHING_GEMINI_QA_KEY?.trim();
  if (!key) throw new Error('Run run_gemini.ps1 to enter the API key privately.');
  const gemini = createGeminiRequest({ key, interval: intervalMs, timeout: timeoutMs });
  const evidenceFirst = process.argv.includes('--evidence-first');
  const prioritizeSharedInterests = process.argv.includes('--shared-interests-first');
  if (evidenceFirst && suite !== 'inventory') throw new Error('Use the wider inventory suite for this comparison.');
  const total = loadBenchmark().queries.size;
  let count = 0;
  const report = await runLlmBenchmark({
    model: `embedding + ${model}`, timeout: timeoutMs + intervalMs,
    request: evidenceFirst ? withEvidencePrompt(gemini.send) : gemini.send,
    prioritizeSharedInterests,
    onCall(call) {
      const stats = gemini.stats();
      if (stats) Object.assign(call, stats);
      count++;
      console.error(`[${count}/${total}] ${call.viewer}: ${call.status}${stats?.http_status ? ` (HTTP ${stats.http_status})` : ''}`);
      if (stats?.http_status >= 400 && stats.http_status < 500) {
        throw new Error(`Gemini rejected the request (HTTP ${stats.http_status}). Verify the key, project quota or model access.`);
      }
      if (stats?.error === 'network_error') throw new Error('Could not reach the Gemini API.');
    },
  });
  if (!report.calls.some(call => call.status === 'llm')) throw new Error('Gemini returned no valid rankings.');
  console.log(JSON.stringify({ ...report, prompt_variant: evidenceFirst ? 'evidence-first-v1' : 'standard',
    api_timeout_ms: timeoutMs, request_interval_ms: intervalMs }, null, 2));
}

if (require.main === module) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { createGeminiRequest, withEvidencePrompt };
