import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeResumeSkillProficiency,
  computeJdSkillPrevalence,
  buildSkillBubbleChartData
} from './skillBubbleChartData.js';

const SAMPLE_RESUME_TEXT = `Rohan Verma
rohan.verma@iitd.ac.in | +91 98765 43210
SKILLS
Languages: Python, TypeScript, C++, SQL
Frameworks: React, FastAPI, Redux
EXPERIENCE
Senior Software Engineer — FinTech Labs (2022 - Present)
- Architected real-time fraud detection pipeline using Python and FastAPI, reducing API latency by 42% across 15,000+ daily requests.
- Built modular analytics dashboard in React and TypeScript for 12 enterprise clients.
- Maintained legacy Python batch scripts for nightly reporting.`;

const SAMPLE_JD_TEXT = `We are hiring a Senior Full Stack Engineer.
Required Skills:
- Expert in Python, Python microservices, and Python data pipelines (Python mentioned 4x).
- Strong experience with React and TypeScript for building modern React UI.
- Experience with Docker and Kubernetes is required.`;

test('computeResumeSkillProficiency classifies Expert, Proficient, Familiar, and Missing strictly from resume text evidence', () => {
  // Python: mentioned in Skills + 2 experience bullets (one with 42% and 15,000+ quantified metrics + "Architected") -> Expert
  const pythonProf = computeResumeSkillProficiency('Python', SAMPLE_RESUME_TEXT, true);
  assert.equal(pythonProf.inResume, true);
  assert.equal(pythonProf.proficiencyLevel, 'expert');
  assert.ok(pythonProf.resumeMentions >= 3);
  assert.ok(pythonProf.quantifiedMentions >= 1);
  assert.ok(pythonProf.evidenceLines.length >= 2);

  // React: mentioned in Skills + 1 bullet ("Built modular analytics dashboard...") -> Expert or Proficient
  const reactProf = computeResumeSkillProficiency('React', SAMPLE_RESUME_TEXT, true);
  assert.equal(reactProf.inResume, true);
  assert.ok(
    reactProf.proficiencyLevel === 'expert' || reactProf.proficiencyLevel === 'proficient'
  );
  assert.equal(reactProf.bulletMentions, 1);

  // Redux: listed only once in SKILLS section with 0 experience bullets -> Familiar (Listed)
  const reduxProf = computeResumeSkillProficiency('Redux', SAMPLE_RESUME_TEXT, true);
  assert.equal(reduxProf.inResume, true);
  assert.equal(reduxProf.proficiencyLevel, 'familiar');
  assert.equal(reduxProf.bulletMentions, 0);
  assert.equal(reduxProf.resumeMentions, 1);

  // Kubernetes: 0 mentions in resume -> Missing
  const k8sProf = computeResumeSkillProficiency('Kubernetes', SAMPLE_RESUME_TEXT, false);
  assert.equal(k8sProf.inResume, false);
  assert.equal(k8sProf.proficiencyLevel, 'missing');
  assert.equal(k8sProf.proficiencyScore, 0);
});

test('computeJdSkillPrevalence counts exact occurrences in provided Job Description', () => {
  const pyPrev = computeJdSkillPrevalence('Python', SAMPLE_JD_TEXT);
  assert.equal(pyPrev.inJd, true);
  assert.equal(pyPrev.jdMentions, 4);

  const reactPrev = computeJdSkillPrevalence('React', SAMPLE_JD_TEXT);
  assert.equal(reactPrev.inJd, true);
  assert.equal(reactPrev.jdMentions, 2);

  const reduxPrev = computeJdSkillPrevalence('Redux', SAMPLE_JD_TEXT);
  assert.equal(reduxPrev.inJd, false);
  assert.equal(reduxPrev.jdMentions, 0);
});

test('buildSkillBubbleChartData sizes bubbles by JD prevalence and colors by resume proficiency', () => {
  const mockResume = {
    candidateName: 'Rohan Verma',
    targetRole: 'Full Stack AI Engineer',
    rawText: SAMPLE_RESUME_TEXT,
    skills: {
      all: ['Python', 'TypeScript', 'C++', 'SQL', 'React', 'FastAPI', 'Redux'],
      categorized: {
        languages: ['Python', 'TypeScript', 'C++', 'SQL'],
        frameworks: ['React', 'FastAPI', 'Redux']
      }
    }
  };

  const chartData = buildSkillBubbleChartData(mockResume, SAMPLE_JD_TEXT, 'extracted');
  assert.equal(chartData.hasResume, true);
  assert.equal(chartData.isUsingDefaultJd, false);
  assert.equal(chartData.summary.totalExtractedSkills, 7);

  const pythonBubble = chartData.bubbles.find((b) => b.skill === 'Python');
  const reactBubble = chartData.bubbles.find((b) => b.skill === 'React');
  const reduxBubble = chartData.bubbles.find((b) => b.skill === 'Redux');

  assert.ok(pythonBubble, 'Python bubble should exist');
  assert.ok(reactBubble, 'React bubble should exist');
  assert.ok(reduxBubble, 'Redux bubble should exist');

  // Python (4 JD mentions) must have strictly larger radiusWeight than React (2 JD mentions), which is larger than Redux (0 JD mentions)
  assert.ok(
    pythonBubble.radiusWeight > reactBubble.radiusWeight,
    `Expected Python radiusWeight (${pythonBubble.radiusWeight}) > React (${reactBubble.radiusWeight})`
  );
  assert.ok(
    reactBubble.radiusWeight > reduxBubble.radiusWeight,
    `Expected React radiusWeight (${reactBubble.radiusWeight}) > Redux (${reduxBubble.radiusWeight})`
  );

  // When filterMode is 'all', missing JD skills (Docker, Kubernetes) are also included with 'missing' proficiency
  const allModeData = buildSkillBubbleChartData(mockResume, SAMPLE_JD_TEXT, 'all');
  const k8sBubble = allModeData.bubbles.find((b) => b.skill === 'Kubernetes');
  assert.ok(k8sBubble, 'Kubernetes gap bubble should appear in "all" mode');
  assert.equal(k8sBubble.proficiencyLevel, 'missing');
});
