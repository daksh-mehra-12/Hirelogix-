import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseLinkedInJobsHtml,
  scoreAndDeduplicateJobs,
  inferRequiredSkillsForJob,
  computeQueryRelevanceScore
} from './liveJobScraper.js';

const SAMPLE_LINKEDIN_HTML = `
<li>
  <div class="base-card base-search-card job-search-card" data-entity-urn="urn:li:jobPosting:4492573591">
    <a class="base-card__full-link" href="https://in.linkedin.com/jobs/view/python-developer-4492573591?trackingId=abc">
      <span class="sr-only">Python Developer</span>
    </a>
    <div class="base-search-card__info">
      <h3 class="base-search-card__title"> Senior Python &amp; FastAPI Developer </h3>
      <h4 class="base-search-card__subtitle"><a href="https://in.linkedin.com/company/acme">Acme Cloud Systems</a></h4>
      <span class="job-search-card__location">Bengaluru, Karnataka, India</span>
      <time datetime="2026-11-28">2 days ago</time>
    </div>
  </div>
</li>
<li>
  <div class="base-card base-search-card job-search-card" data-entity-urn="urn:li:jobPosting:4492573592">
    <a class="base-card__full-link" href="https://in.linkedin.com/jobs/view/react-engineer-4492573592?trackingId=def">
      <span class="sr-only">React Engineer</span>
    </a>
    <div class="base-search-card__info">
      <h3 class="base-search-card__title">React TypeScript Engineer</h3>
      <h4 class="base-search-card__subtitle"><a href="https://in.linkedin.com/company/beta">Beta AI Labs</a></h4>
      <span class="job-search-card__location">Remote</span>
      <time datetime="2026-11-29">1 day ago</time>
    </div>
  </div>
</li>
`;

test('parseLinkedInJobsHtml extracts real LinkedIn job cards with clean URLs and metadata', () => {
  const jobs = parseLinkedInJobsHtml(SAMPLE_LINKEDIN_HTML, 'Python Developer');
  assert.equal(jobs.length, 2);
  assert.equal(jobs[0].id, 'li_4492573591');
  assert.equal(jobs[0].title, 'Senior Python & FastAPI Developer');
  assert.equal(jobs[0].company, 'Acme Cloud Systems');
  assert.equal(jobs[0].location, 'Bengaluru, Karnataka, India');
  assert.equal(jobs[0].site, 'LinkedIn');
  assert.equal(jobs[0].job_url, 'https://in.linkedin.com/jobs/view/python-developer-4492573591');
  assert.ok(jobs[0].required_skills.includes('Python'));
  assert.ok(jobs[0].required_skills.includes('FastAPI'));
});

test('scoreAndDeduplicateJobs scores 0% when user has no skills and ranks accurately when skills exist', () => {
  const parsed = parseLinkedInJobsHtml(SAMPLE_LINKEDIN_HTML, 'Software Engineer');
  // Duplicate first job to verify deduplication
  const withDup = [...parsed, { ...parsed[0], id: 'li_dup' }];

  const zeroSkillResults = scoreAndDeduplicateJobs(withDup, [], new Set(), 10);
  assert.equal(zeroSkillResults.length, 2);
  assert.equal(zeroSkillResults[0].match_score, 0);
  assert.deepEqual(zeroSkillResults[0].matching_skills, []);

  const matchedResults = scoreAndDeduplicateJobs(
    withDup,
    ['React', 'TypeScript', 'JavaScript', 'HTML', 'CSS', 'Git'],
    new Set(['li_4492573592']),
    10
  );
  assert.equal(matchedResults.length, 2);
  assert.equal(matchedResults[0].id, 'li_4492573592');
  assert.ok(matchedResults[0].match_score >= 80);
  assert.equal(matchedResults[0].saved, true);
});

test('computeQueryRelevanceScore prioritizes role + location matches over off-topic roles', () => {
  const parsed = parseLinkedInJobsHtml(SAMPLE_LINKEDIN_HTML, 'Python Developer');
  const pythonIndiaScore = computeQueryRelevanceScore(parsed[0], 'Python Developer', 'Bengaluru India');
  const reactRemoteScore = computeQueryRelevanceScore(parsed[1], 'Python Developer', 'Bengaluru India');
  assert.ok(pythonIndiaScore > reactRemoteScore);

  const ranked = scoreAndDeduplicateJobs(parsed, [], new Set(), 10, {
    roleQuery: 'Python Developer',
    locationQuery: 'Bengaluru India'
  });
  assert.equal(ranked[0].id, 'li_4492573591');
});

test('inferRequiredSkillsForJob extracts concrete stack skills from title and tags', () => {
  const skills = inferRequiredSkillsForJob('Kubernetes & AWS DevOps Engineer', 'Terraform and Docker', ['CI/CD']);
  assert.ok(skills.includes('Kubernetes'));
  assert.ok(skills.includes('AWS'));
  assert.ok(skills.includes('Docker'));
  assert.ok(skills.includes('Terraform'));
});
