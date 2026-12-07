import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { HireLogixDatabaseStore } from './databaseStore.js';

function createTempDbStore() {
  const tmpFile = path.join(
    os.tmpdir(),
    `hirelogix_test_db_${Date.now()}_${Math.random().toString(36).slice(2)}.json`
  );
  const store = new HireLogixDatabaseStore(tmpFile);
  return {
    store,
    cleanup: () => {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {}
    }
  };
}

test('HireLogixDatabaseStore starts with zero mock data for a new user', () => {
  const { store, cleanup } = createTempDbStore();
  try {
    const summary = store.getDashboardSummary('dakshmehra817@gmail.com');
    assert.equal(summary.ok, true);
    assert.equal(summary.resumes.length, 0);
    assert.equal(summary.statistics.totalResumes, 0);
    assert.equal(summary.statistics.averageScore, 0);
    assert.equal(summary.profile.skills.length, 0);
    assert.equal(summary.skillBubbleData.bubbles.length, 0);
    assert.ok(summary.matchedJobs.every((j) => j.match_score === 0));
  } finally {
    cleanup();
  }
});

test('HireLogixDatabaseStore persists user-specific resumes, skill extractions, and chart datasets across reload', () => {
  const { store, cleanup } = createTempDbStore();
  try {
    const resumeText = `Rohan Verma
rohan.verma@iitd.ac.in | +91 98765 43210
SKILLS
Python, TypeScript, React, FastAPI, PostgreSQL, Docker, AWS
EXPERIENCE
Senior Software Engineer — FinTech Labs (2022 - Present)
- Architected low-latency microservices in Python and FastAPI, reducing p95 latency by 42% across 15,000+ daily requests.
- Built real-time analytics dashboards using React and TypeScript backed by PostgreSQL.`;

    const saved = store.analyzeAndSaveResume('dakshmehra817@gmail.com', {
      rawText: resumeText,
      filename: 'Rohan_Verma_Resume.pdf',
      tags: ['Targeted', 'Draft']
    });

    assert.equal(saved.resumes.length, 1);
    assert.equal(saved.resume.candidateName, 'Rohan Verma');
    assert.ok(saved.resume.skills.all.includes('Python'));
    assert.ok(saved.resume.skills.all.includes('FastAPI'));
    assert.ok(saved.profile.skills.includes('React'));
    assert.equal(saved.statistics.totalResumes, 1);
    assert.ok(saved.statistics.averageScore >= 70);

    // Reload from same file path to verify disk persistence
    const reloadedStore = new HireLogixDatabaseStore(store.dbFilePath);
    const dashboardSummary = reloadedStore.getDashboardSummary('dakshmehra817@gmail.com');
    assert.equal(dashboardSummary.resumes.length, 1);
    assert.equal(dashboardSummary.activeResume.candidateName, 'Rohan Verma');
    assert.ok(dashboardSummary.skillBubbleData.bubbles.length >= 6);
    assert.equal(dashboardSummary.matchedJobs.length, 0);

    // Save a real job and verify authentic match scoring against the persisted resume
    reloadedStore.toggleSaveJob('dakshmehra817@gmail.com', {
      id: 'real_job_1',
      title: 'Senior Python & React Engineer',
      company: 'Acme Engineering',
      skills: ['Python', 'FastAPI', 'React', 'PostgreSQL', 'Docker'],
      description: 'Build FastAPI microservices and React dashboards on PostgreSQL and Docker.'
    });
    const summaryWithJob = reloadedStore.getDashboardSummary('dakshmehra817@gmail.com');
    assert.equal(summaryWithJob.matchedJobs.length, 1);
    assert.ok(summaryWithJob.matchedJobs[0].match_score > 60);

    // Verify strict user isolation: another user sees 0 resumes
    const otherUserSummary = reloadedStore.getDashboardSummary('other.user@example.com');
    assert.equal(otherUserSummary.resumes.length, 0);
    assert.equal(otherUserSummary.statistics.totalResumes, 0);
  } finally {
    cleanup();
  }
});

test('HireLogixDatabaseStore supports tag toggling, version creation, restoration, and deletion', () => {
  const { store, cleanup } = createTempDbStore();
  try {
    const saved = store.analyzeAndSaveResume('user1@example.com', {
      rawText: 'Rohan Kapoor\nrohan.kapoor@example.com\nSKILLS: Python, React, SQL, Docker\nEXPERIENCE\n- Built React and Python web apps reducing load time by 30%.',
      filename: 'Rohan_Kapoor.pdf',
      tags: ['Draft']
    });
    const resumeId = saved.resume.id;

    // Toggle tag 'Final'
    const tagRes = store.toggleResumeTag('user1@example.com', resumeId, 'Final');
    assert.ok(tagRes.resume.tags.includes('Final'));
    assert.equal(tagRes.statistics.tagCounts.Final, 1);

    // Save new version
    const verRes = store.saveResumeRewriteVersion('user1@example.com', resumeId, {
      editedRawText:
        'Rohan Kapoor\nrohan.kapoor@example.com\nSKILLS: Python, React, SQL, Docker, Kubernetes, FastAPI\nEXPERIENCE\n- Architected FastAPI and React services on Kubernetes, reducing latency by 45%.'
    });
    assert.equal(verRes.resumes.length, 2);
    assert.equal(verRes.resume.versionNumber, 2);

    // Restore v1
    const restoreRes = store.restoreResumeVersion('user1@example.com', resumeId);
    assert.equal(restoreRes.resume.id, resumeId);
    assert.equal(restoreRes.resumes[0].id, resumeId);

    // Delete both versions
    store.deleteResume('user1@example.com', resumeId);
    const afterDelete = store.deleteResume('user1@example.com', verRes.resume.id);
    assert.equal(afterDelete.resumes.length, 0);
    assert.equal(afterDelete.statistics.totalResumes, 0);
    assert.equal(afterDelete.profile.skills.length, 0);
  } finally {
    cleanup();
  }
});

test('Uploading another person resume never overwrites logged-in user account credentials', () => {
  const { store, cleanup } = createTempDbStore();
  try {
    // Register / establish logged-in account identity
    store.ensureUserRecord('dakshmehra817@gmail.com', 'dakshmehra817@gmail.com', 'Daksh Mehra');
    store.updateProfile('dakshmehra817@gmail.com', {
      name: 'Daksh Mehra',
      email: 'dakshmehra817@gmail.com',
      phone: '+91 90000 11111'
    });

    // Logged-in user uploads someone else's resume (Devesh Kumar)
    const deveshResume = `Devesh Kumar
devesh.kumar@gmail.com | +91 99887 76655
Senior Backend Engineer with 4 years of experience
SKILLS
Java, Spring Boot, Microservices, Kafka, PostgreSQL, Docker, AWS
EXPERIENCE
- Built high-throughput Kafka event pipelines handling 1.2M events/min with 99.99% reliability.
- Reduced PostgreSQL query latency by 52% across core payment APIs.
EDUCATION
B.Tech Computer Science, NIT Jaipur, 2021`;

    const saved = store.analyzeAndSaveResume('dakshmehra817@gmail.com', {
      rawText: deveshResume,
      filename: 'Devesh_Kumar_Resume.pdf',
      tags: ['Targeted']
    });

    // Resume record accurately preserves Devesh's details
    assert.equal(saved.resume.candidateName, 'Devesh Kumar');
    assert.equal(saved.resume.email, 'devesh.kumar@gmail.com');
    assert.ok(saved.resume.skills.all.includes('Java'));

    // Logged-in account identity MUST remain Daksh Mehra, NOT Devesh Kumar
    assert.equal(saved.profile.name, 'Daksh Mehra');
    assert.equal(saved.profile.email, 'dakshmehra817@gmail.com');
    assert.equal(saved.profile.phone, '+91 90000 11111');

    // Verify persistence across disk reload as well
    const reloaded = new HireLogixDatabaseStore(store.dbFilePath);
    const summary = reloaded.getDashboardSummary('dakshmehra817@gmail.com');
    assert.equal(summary.user.name, 'Daksh Mehra');
    assert.equal(summary.user.email, 'dakshmehra817@gmail.com');
    assert.equal(summary.profile.name, 'Daksh Mehra');
    assert.equal(summary.profile.email, 'dakshmehra817@gmail.com');
    assert.equal(summary.profile.phone, '+91 90000 11111');
    assert.equal(summary.activeResume.candidateName, 'Devesh Kumar');
    assert.equal(summary.activeResume.email, 'devesh.kumar@gmail.com');
  } finally {
    cleanup();
  }
});
