'use strict';

const { randomBytes } = require('node:crypto');
const { performance } = require('node:perf_hooks');

async function benchmarkInterests({ sequelize, models, measure, inspect, seedPool, clearPool, stats, sizes, limit, runs, warmup }) {
  const Match = require('../modules/dating/services/match.service');
  const Post = require('../modules/content/services/post.service');
  const { withMatchingInterests } = require('../modules/ai_data/services/matchingInterestProfile.service');
  const { updateScope } = require('../modules/ai_data/services/matchingConsent.service');
  const { runSocialWorkerOnce } = require('../modules/ai_data/services/matchingSocialEvidence.service');
  const { openPresentation } = require('../modules/dating/helpers/presentationToken');
  if (await models.Account.count() || await models.Post.count()) throw new Error('M7 benchmark requires an empty disposable QA DB');
  const configuredPolicy = process.env.MATCHING_DISCOVERY_POLICY;
  const results = [];
  for (const size of sizes) {
    const prefix = 'm7bench-' + randomBytes(8).toString('hex') + '-';
    const viewer = prefix + '0';
    const author = prefix + '1';
    const posts = [];
    const readings = { hybrid: [], behavioral: [], profile: [], hybridService: [], behavioralService: [] };
    const workers = [];
    await seedPool(sequelize, prefix, size);
    try {
      await updateScope(viewer, { scope: 'social_personalization', granted: true, expected_epoch: 0 });
      await updateScope(author, { scope: 'social_personalization', granted: true, expected_epoch: 0 });
      for (let i = 0; i < 24; i++) {
        const post = await Post.createPost(author, { content: '#photography #music' });
        posts.push(post.post_id);
        await Post.setSaved(post.post_id, viewer, true);
      }
      const workerStart = performance.now();
      let processed = 0;
      while (processed < 48) {
        const batch = await measure(() => runSocialWorkerOnce({ limit: 12 }));
        if (batch.value.errors || !batch.value.processed) throw new Error('M7 source worker failed to drain');
        workers.push(batch);
        processed += batch.value.processed;
      }
      const workerElapsed = performance.now() - workerStart;
      const prepared = await Match.inspectSuggestions(viewer, { policy: 'behavioral', limit, seed: 'm7-benchmark-serve' });
      if (prepared.diagnostics.policyVersion !== 'matching-v3') throw new Error('Missing behavioral affinity in M7 benchmark');
      for (let i = -warmup; i < runs; i++) {
        const modes = i % 2 === 0 ? ['hybrid', 'behavioral'] : ['behavioral', 'hybrid'];
        for (const policy of modes) {
          const report = await inspect(viewer, { policy, limit, seed: 'm7-benchmark-' + i });
          if (report.eligibleCount !== size || report.policyVersion !== (policy === 'hybrid' ? 'matching-v2' : 'matching-v3')) {
            throw new Error('M7 benchmark did not run the expected policy over the full pool');
          }
          if (i >= 0) readings[policy].push({ duration: report.execution_ms, queries: report.query_count });
          process.env.MATCHING_DISCOVERY_POLICY = policy;
          const serve = await measure(() => Match.getSuggestionBatch(viewer, { limit, batchToken: prepared.batch }));
          if (serve.value.items.length !== Math.min(size, limit)) throw new Error('Incomplete benchmark slate');
          const first = serve.value.items[0];
          const verified = openPresentation(first.presentation_id, viewer, first.user.user_id, 'DISCOVER');
          if (verified?.policy_version !== report.policyVersion) throw new Error('Unexpected serving policy during benchmark');
          if (i >= 0) readings[policy + 'Service'].push(serve);
        }
        const sample = await measure(() => withMatchingInterests(viewer, profile => profile));
        if (i >= 0) readings.profile.push(sample);
      }
      const summarize = samples => ({
        p50_p95_ms: stats(samples.map(s => s.duration)), queries_p50_p95: stats(samples.map(s => s.queries)),
      });
      results.push({ size, runs, warmup, limit,
        hybrid: summarize(readings.hybrid), behavioral: summarize(readings.behavioral),
        hybrid_serve: summarize(readings.hybridService), behavioral_serve: summarize(readings.behavioralService),
        profile: summarize(readings.profile), source_worker: {
          ...summarize(workers), rows: processed, rows_per_second: +(processed * 1000 / workerElapsed).toFixed(2),
        } });
    } finally {
      if (configuredPolicy === undefined) delete process.env.MATCHING_DISCOVERY_POLICY;
      else process.env.MATCHING_DISCOVERY_POLICY = configuredPolicy;
      await models.Post.destroy({ where: { post_id: posts } });
      await clearPool(sequelize, prefix);
    }
  }
  return results;
}

module.exports = { benchmarkInterests };
