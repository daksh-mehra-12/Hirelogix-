import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tokenizeAtsText,
  extractAuthenticKeywordsAndTfIdf,
  extractResumeJdFeatureVector,
  getTrainedAtsMlModel,
  computeAtsCompatibilityReport,
  buildChronologicalVersionHistory,
  buildRestoredResumeState,
  evaluateAtsModelPerformance,
  explainResumeScoreCalculation
} from './atsMlCompatibilityEngine.js';

test('tokenizeAtsText preserves technical tokens and strips stopwords', () => {
  const tokens = tokenizeAtsText(
    'Built Node.js, Next.js, and C++ microservices with CI/CD and Unit Testing.'
  );
  assert.ok(tokens.includes('node.js'));
  assert.ok(tokens.includes('next.js'));
  assert.ok(tokens.includes('c++'));
  assert.ok(tokens.includes('ci/cd'));
  assert.ok(tokens.includes('unit_testing'));
  assert.ok(!tokens.includes('and'));
  assert.ok(!tokens.includes('with'));
});

test('extractAuthenticKeywordsAndTfIdf computes exact keyword matches and missing keywords with zero fake data', () => {
  const resume = `Alex Chen
Senior Engineer skilled in Python, FastAPI, PostgreSQL, and Docker.
Reduced API latency by 42% for 15k users.`;
  const jd = `Senior Backend Engineer. Required skills: Python, FastAPI, PostgreSQL, Docker, Kubernetes, AWS, Redis.`;

  const res = extractAuthenticKeywordsAndTfIdf(resume, jd);
  const matchedNames = res.matchedKeywords.map((k) => k.keyword);
  const missingNames = res.missingKeywords.map((k) => k.keyword);

  assert.ok(matchedNames.includes('Python'));
  assert.ok(matchedNames.includes('FastAPI'));
  assert.ok(matchedNames.includes('PostgreSQL'));
  assert.ok(matchedNames.includes('Docker'));

  assert.ok(missingNames.includes('Kubernetes'));
  assert.ok(missingNames.includes('AWS'));
  assert.ok(missingNames.includes('Redis'));
  assert.ok(res.tfIdfCosineSimilarity > 0.25);
});

test('getTrainedAtsMlModel trains on 20-sample train split (80%) and evaluates on 5-sample holdout test split (20%)', () => {
  const model = getTrainedAtsMlModel();

  assert.equal(model.totalSamples, 25);
  assert.equal(model.trainMetrics.sampleCount, 20);
  assert.equal(model.testMetrics.sampleCount, 5);
  assert.equal(model.weights.length, 6);
  assert.equal(model.learnedFeatures.length, 6);

  // Verify strong generalization on holdout test set
  assert.ok(model.trainMetrics.mae < 12, `Expected low train MAE, got ${model.trainMetrics.mae}`);
  assert.ok(model.testMetrics.mae < 12, `Expected low test MAE, got ${model.testMetrics.mae}`);
  assert.ok(model.testMetrics.r2Score > 0.8, `Expected high test R2, got ${model.testMetrics.r2Score}`);
  assert.ok(model.testMetrics.classificationAccuracy >= 80);
});

test('computeAtsCompatibilityReport scores aligned resume+JD significantly higher than mismatched pair and highlights areas for improvement', () => {
  const jd = `Senior Full Stack Engineer. Required: Python, TypeScript, React, FastAPI, PostgreSQL, Docker, AWS, Kubernetes, CI/CD, Pytest.`;

  const alignedResume = `Alex Chen
alex@dev.io
Summary: Senior Full Stack Engineer with 5 years experience.
Skills: Python, TypeScript, React, FastAPI, PostgreSQL, Docker, AWS, Kubernetes, CI/CD, Pytest.
Experience: Architected microservices in FastAPI and React, reducing latency by 45% across 20k requests.
Education: B.S. Computer Science`;

  const weakResume = `Sam Learner
Worked on basic HTML pages and helped with documentation.`;

  const highReport = computeAtsCompatibilityReport(alignedResume, jd);
  const lowReport = computeAtsCompatibilityReport(weakResume, jd);

  assert.ok(
    highReport.compatibilityScore >= 82,
    `Expected high compatibility score >= 82, got ${highReport.compatibilityScore}`
  );
  assert.ok(
    lowReport.compatibilityScore <= 50,
    `Expected low compatibility score <= 50, got ${lowReport.compatibilityScore}`
  );
  assert.ok(lowReport.areasForImprovement.length >= 3);
  assert.ok(
    lowReport.areasForImprovement.some((a) => a.id === 'missing_jd_keywords')
  );
});

test('buildChronologicalVersionHistory and buildRestoredResumeState sort versions chronologically and restore previous states accurately', () => {
  const versions = [
    {
      id: 'res_v2',
      resumeGroupId: 'grp_1',
      candidateName: 'Alex Chen',
      versionNumber: 2,
      versionLabel: 'v2.0 — Added FastAPI & Metrics',
      analyzedAt: '2026-11-16T12:00:00.000Z',
      overallScore: 88,
      skills: { all: ['Python', 'React', 'FastAPI', 'Docker'] },
      rawText: 'Alex Chen v2 text with FastAPI and Docker'
    },
    {
      id: 'res_v1',
      resumeGroupId: 'grp_1',
      candidateName: 'Alex Chen',
      versionNumber: 1,
      versionLabel: 'v1.0 — Initial Upload',
      analyzedAt: '2026-11-15T12:00:00.000Z',
      overallScore: 76,
      skills: { all: ['Python', 'React'] },
      rawText: 'Alex Chen v1 baseline text'
    }
  ];

  const history = buildChronologicalVersionHistory(versions, versions[0]);
  assert.equal(history.length, 2);
  // Oldest first (chronological v1 -> v2)
  assert.equal(history[0].id, 'res_v1');
  assert.equal(history[1].id, 'res_v2');
  assert.equal(history[1].scoreDelta, 12);
  assert.deepEqual(history[1].addedSkills, ['FastAPI', 'Docker']);
  assert.equal(history[1].isCurrentActiveState, true);

  const restored = buildRestoredResumeState(history[0]);
  assert.equal(restored.restoredFromId, 'res_v1');
  assert.equal(restored.restoredFromVersion, 'v1.0');
  assert.equal(restored.overallScore, 76);
  assert.equal(restored.rawText, 'Alex Chen v1 baseline text');
});

test('evaluateAtsModelPerformance computes training/testing accuracy, confusion matrix, and epoch convergence on the provided dataset', () => {
  const perf80 = evaluateAtsModelPerformance({ trainRatio: 0.8, epochs: 800 });
  assert.equal(perf80.hyperparameters.totalSamples, 25);
  assert.equal(perf80.hyperparameters.trainSampleCount, 20);
  assert.equal(perf80.hyperparameters.testSampleCount, 5);
  assert.ok(perf80.trainMetrics.classificationAccuracy >= 85);
  assert.ok(perf80.testMetrics.classificationAccuracy >= 80);
  assert.ok(perf80.trainMetrics.regressionAccuracyPct >= 88);
  assert.ok(perf80.testMetrics.regressionAccuracyPct >= 88);
  assert.ok(perf80.epochHistory.length >= 4);
  assert.equal(
    perf80.testMetrics.confusionMatrix.tp +
      perf80.testMetrics.confusionMatrix.tn +
      perf80.testMetrics.confusionMatrix.fp +
      perf80.testMetrics.confusionMatrix.fn,
    5
  );

  // Also test a 72% / 28% split (18 train / 7 test)
  const perf72 = evaluateAtsModelPerformance({ trainRatio: 0.72, epochs: 600 });
  assert.equal(perf72.hyperparameters.trainSampleCount, 18);
  assert.equal(perf72.hyperparameters.testSampleCount, 7);
});

test('explainResumeScoreCalculation provides transparent step-by-step mathematical proof summing bias + 6 feature contributions', () => {
  const resume = `Alex Chen\nalex@dev.io\nSummary: Senior Full Stack Engineer.\nSkills: Python, TypeScript, React, FastAPI, PostgreSQL, Docker, AWS.\nExperience: Architected FastAPI and React services, reducing latency by 45% for 15k users.\nEducation: B.S. CS`;
  const jd = `Senior Full Stack Engineer. Required: Python, TypeScript, React, FastAPI, PostgreSQL, Docker, AWS.`;

  const explanation = explainResumeScoreCalculation(resume, jd, 91);
  assert.equal(explanation.steps.length, 6);
  const sumOfStepPoints = explanation.steps.reduce((acc, s) => acc + s.pointsContribution, 0);
  assert.ok(Math.abs(sumOfStepPoints - explanation.featurePointsSum) < 0.05);
  assert.ok(
    Math.abs(explanation.biasPoints + explanation.featurePointsSum - explanation.rawTotalBeforeClip) < 0.05
  );
  assert.ok(explanation.finalScore >= 80);
  assert.equal(explanation.groundTruthScore, 91);
});

