import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScoreTrendData,
  formatAnalysisForPdf,
  compareTwoResumeAnalyses,
  DEFAULT_PDF_EXPORT_OPTIONS,
  resolvePdfTemplateConfig,
  resolveExportFormatConfig
} from './resumeAnalytics.js';

describe('buildScoreTrendData', () => {
  it('returns empty safe defaults when scanHistory is empty or invalid', () => {
    const res = buildScoreTrendData([]);
    assert.deepEqual(res.points, []);
    assert.equal(res.latestScore, 0);
    assert.equal(res.earliestScore, 0);
    assert.equal(res.scoreDelta, 0);
    assert.equal(res.averageScore, 0);
    assert.equal(res.peakScore, 0);
    assert.equal(res.trendDirection, 'flat');
  });

  it('sorts scans chronologically from oldest to newest and computes positive trend delta', () => {
    const scans = [
      {
        id: 'scan_newest',
        candidateName: 'Alex Chen',
        targetRole: 'Full Stack AI Engineer',
        analyzedAt: '2026-10-31T10:00:00.000Z',
        overallScore: 88,
        scores: { skills: 92, impact: 86 }
      },
      {
        id: 'scan_middle',
        candidateName: 'Priya Sharma',
        targetRole: 'Frontend Architect',
        analyzedAt: '2026-10-30T10:00:00.000Z',
        overallScore: 82,
        scores: { skills: 88, impact: 80 }
      },
      {
        id: 'scan_oldest',
        candidateName: 'David Kim',
        targetRole: 'Backend Engineer',
        analyzedAt: '2026-10-28T10:00:00.000Z',
        overallScore: 74,
        scores: { skills: 78, impact: 65 }
      }
    ];

    const trend = buildScoreTrendData(scans);
    assert.equal(trend.points.length, 3);
    assert.equal(trend.points[0].id, 'scan_oldest');
    assert.equal(trend.points[1].id, 'scan_middle');
    assert.equal(trend.points[2].id, 'scan_newest');
    assert.equal(trend.earliestScore, 74);
    assert.equal(trend.latestScore, 88);
    assert.equal(trend.scoreDelta, 14);
    assert.equal(trend.averageScore, 81);
    assert.equal(trend.peakScore, 88);
    assert.equal(trend.trendDirection, 'up');
  });
});

describe('formatAnalysisForPdf', () => {
  it('normalizes Dashboard/UploadCard analysis record accurately', () => {
    const sampleRecord = {
      id: 'res_1',
      filename: 'Alex_Chen_Resume.pdf',
      candidateName: 'Alex Chen',
      email: 'alex.chen@dev.io',
      phone: '+1 555-234-8901',
      experienceYears: 4,
      targetRole: 'Full Stack AI Engineer',
      analyzedAt: '2026-10-31T12:00:00.000Z',
      overallScore: 88,
      scoreRating: 'Exceptional',
      scores: { skills: 92, impact: 86, devops: 84, layout: 95, keywords: 90 },
      skills: {
        all: ['Python', 'TypeScript', 'React', 'FastAPI'],
        count: 4
      },
      gaps: [
        {
          title: 'Automated Testing & QA Not Emphasized',
          severity: 'Medium',
          description: 'No explicit mention of unit testing.',
          recommendation: 'Add test coverage percentages.'
        }
      ],
      sampleRewrite: {
        before: 'Worked on backend APIs.',
        after: 'Architected high-throughput REST APIs in FastAPI.'
      }
    };

    const report = formatAnalysisForPdf(sampleRecord);
    assert.equal(report.candidateName, 'Alex Chen');
    assert.equal(report.targetRole, 'Full Stack AI Engineer');
    assert.equal(report.overallScore, 88);
    assert.equal(report.scoreRating, 'Exceptional');
    assert.equal(report.dimensions.length, 5);
    assert.deepEqual(report.skills, ['Python', 'TypeScript', 'React', 'FastAPI']);
    assert.equal(report.gaps.length, 1);
    assert.equal(report.rewrites.length, 1);
    assert.equal(report.safeFilename, 'HireLogix_Analysis_Alex_Chen.pdf');
    assert.deepEqual(report.options, DEFAULT_PDF_EXPORT_OPTIONS);
    assert.equal(report.enabledSections.length, 6);
    assert.equal(report.heatmapSummary.domains.length, 5);
  });

  it('respects custom PDF export section toggles (excluding unselected sections)', () => {
    const sampleRecord = {
      id: 'res_custom',
      candidateName: 'Priya Sharma',
      overallScore: 82,
      scores: { skills: 88, impact: 80, devops: 70, layout: 92, keywords: 85 },
      skills: { all: ['React', 'TypeScript', 'Next.js'] },
      gaps: [{ title: 'Cloud Depth', severity: 'High', description: 'Lack of AWS', recommendation: 'Add AWS' }],
      sampleRewrite: { before: 'Built UI', after: 'Engineered UI reducing TTI by 40%' }
    };

    const customReport = formatAnalysisForPdf(sampleRecord, {
      includeExecutiveSummary: false,
      includeSkillHighlights: true,
      includeIndustryHeatmap: false,
      includeScoreTrends: true,
      includeGapAssessment: false,
      includeStarRewrites: false,
      scanHistory: [sampleRecord]
    });

    assert.deepEqual(customReport.enabledSections, ['skill_highlights', 'score_trends']);
    assert.equal(customReport.options.includeExecutiveSummary, false);
    assert.equal(customReport.options.includeIndustryHeatmap, false);
    assert.equal(customReport.options.includeSkillHighlights, true);
    assert.equal(customReport.options.includeScoreTrends, true);
    assert.ok(customReport.trendSummary);
    assert.equal(customReport.trendSummary.points.length, 1);
  });

  it('normalizes ATSAnalyzerView report format accurately', () => {
    const atsReport = {
      overall_score: 79,
      score_title: 'Strong ATS Fit',
      breakdown: {
        keyword_match: 82,
        quantifiable_impact: 75
      },
      extracted_skills: ['Python', 'SQL', 'Docker'],
      high_priority_issues: ['Missing quantified latency metrics'],
      recommendations: ['Add percentage improvements to bullet points'],
      actionable_replacements: [
        {
          original_phrase: 'Helped build APIs',
          exact_example: 'Engineered 12 REST endpoints handling 5k RPS'
        }
      ]
    };

    const report = formatAnalysisForPdf(atsReport);
    assert.equal(report.overallScore, 79);
    assert.equal(report.scoreRating, 'Strong ATS Fit');
    assert.equal(report.dimensions.length, 2);
    assert.deepEqual(report.skills, ['Python', 'SQL', 'Docker']);
    assert.equal(report.gaps.length, 1);
    assert.equal(report.rewrites.length, 1);
    assert.equal(report.template, 'detailed');
  });

  it('resolves Minimalist, Detailed, and Executive templates accurately with distinct visual metadata and filenames', () => {
    const sample = {
      candidateName: 'Alex Chen',
      targetRole: 'Full Stack AI Engineer',
      overallScore: 88,
      skills: { all: ['Python', 'React'] }
    };

    const minReport = formatAnalysisForPdf(sample, { template: 'minimalist' });
    assert.equal(minReport.template, 'minimalist');
    assert.equal(minReport.templateConfig.label, 'Minimalist');
    assert.equal(minReport.templateConfig.compactMode, true);
    assert.equal(minReport.safeFilename, 'HireLogix_Analysis_Alex_Chen_Minimalist.pdf');

    const execReport = formatAnalysisForPdf(sample, { template: 'executive' });
    assert.equal(execReport.template, 'executive');
    assert.equal(execReport.templateConfig.label, 'Executive');
    assert.equal(execReport.templateConfig.showExecutiveBriefBox, true);
    assert.equal(execReport.templateConfig.fontFamily, 'times');
    assert.equal(execReport.safeFilename, 'HireLogix_Analysis_Alex_Chen_Executive.pdf');
    assert.ok(execReport.executiveSynthesis.includes('Executive Assessment: Alex Chen'));

    const fallbackCfg = resolvePdfTemplateConfig('unknown_style');
    assert.equal(fallbackCfg.id, 'detailed');
  });

  it('builds real-time livePreviewModel and resolves PNG and JPEG high-resolution export formats accurately', () => {
    const sample = {
      candidateName: 'Priya Sharma',
      targetRole: 'Frontend Architect',
      overallScore: 82,
      skills: { all: ['React', 'TypeScript', 'TailwindCSS'] },
      gaps: [{ title: 'Cloud Depth', severity: 'Medium' }]
    };

    const pngReport = formatAnalysisForPdf(sample, {
      template: 'executive',
      exportFormat: 'png',
      includeScoreTrends: false,
      includeStarRewrites: false
    });
    assert.equal(pngReport.exportFormat, 'png');
    assert.equal(pngReport.formatConfig.mimeType, 'image/png');
    assert.equal(pngReport.safeFilename, 'HireLogix_Analysis_Priya_Sharma_Executive.png');
    assert.equal(pngReport.livePreviewModel.templateId, 'executive');
    assert.equal(pngReport.livePreviewModel.headerBgHex, '#0F172A');
    assert.equal(pngReport.livePreviewModel.orderedSections.length, 4);
    assert.equal(pngReport.livePreviewModel.orderedSections[0].number, 1);

    const jpgReport = formatAnalysisForPdf(sample, {
      template: 'minimalist',
      exportFormat: 'jpeg'
    });
    assert.equal(jpgReport.exportFormat, 'jpeg');
    assert.equal(jpgReport.formatConfig.extension, 'jpg');
    assert.equal(jpgReport.safeFilename, 'HireLogix_Analysis_Priya_Sharma_Minimalist.jpg');
    assert.equal(jpgReport.livePreviewModel.headerBgHex, '#F8FAFC');

    const resolvedJpg = resolveExportFormatConfig('jpg');
    assert.equal(resolvedJpg.id, 'jpeg');
  });
});

describe('compareTwoResumeAnalyses', () => {
  it('compares two resume analysis records side-by-side and computes score deltas, skill Venn sets, and gap resolution', () => {
    const resumeA = {
      id: 'res_david',
      candidateName: 'David Kim',
      targetRole: 'Backend Systems Engineer',
      overallScore: 74,
      scores: { skills: 78, impact: 65, devops: 76, layout: 82, keywords: 71 },
      skills: {
        all: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker', 'Git']
      },
      gaps: [
        { title: 'Action Verbs & Quantified Metrics Missing', severity: 'High' },
        { title: 'Modern AI / LLM Tooling Absent', severity: 'Medium' }
      ]
    };

    const resumeB = {
      id: 'res_alex',
      candidateName: 'Alex Chen',
      targetRole: 'Full Stack AI Engineer',
      overallScore: 88,
      scores: { skills: 92, impact: 86, devops: 84, layout: 95, keywords: 90 },
      skills: {
        all: ['Python', 'TypeScript', 'PostgreSQL', 'Docker', 'Kubernetes', 'OpenAI']
      },
      gaps: [
        { title: 'Automated Testing & QA Not Emphasized', severity: 'Medium' }
      ]
    };

    const comparison = compareTwoResumeAnalyses(resumeA, resumeB);

    assert.equal(comparison.overallScoreDelta, 14);
    assert.equal(comparison.leader, 'right');
    assert.equal(comparison.dimensionDeltas.length, 5);

    const impactDim = comparison.dimensionDeltas.find((d) => d.key === 'impact');
    assert.equal(impactDim.leftScore, 65);
    assert.equal(impactDim.rightScore, 86);
    assert.equal(impactDim.delta, 21);

    assert.deepEqual(comparison.sharedSkills, ['PostgreSQL', 'Docker']);
    assert.deepEqual(comparison.leftUniqueSkills, ['Java', 'Spring Boot', 'Git']);
    assert.deepEqual(comparison.rightUniqueSkills, ['Python', 'TypeScript', 'Kubernetes', 'OpenAI']);

    assert.equal(comparison.resolvedGaps.length, 2);
    assert.equal(comparison.newGaps.length, 1);
    assert.equal(comparison.persistentGaps.length, 0);
  });
});

