/**
 * Pure, authentic Outreach & Cover Letter Generator
 * Produces structured Cold Email, <300-char LinkedIn Connection Note,
 * LinkedIn InMail / DM, and full 4-paragraph ATS-aligned Cover Letter,
 * plus mailto/Gmail deep links.
 *
 * Also normalizes inputs from OutreachStudioView, RecruiterOutreachModal,
 * HolographicScannerView, and direct API calls.
 */

const SKILL_KEYWORDS_REGEX =
  /\b(Python|JavaScript|TypeScript|React|Next\.js|Node\.js|FastAPI|Django|Flask|Express|GraphQL|REST|SQL|PostgreSQL|MySQL|MongoDB|Redis|Docker|Kubernetes|AWS|GCP|Azure|Terraform|CI\/CD|Git|Linux|Java|Go|Rust|C\+\+|PyTorch|TensorFlow|LangChain|LLM|Machine Learning|TailwindCSS|System Design|Microservices)\b/gi;

export function extractRelevantJdSkills(jobDescription = '', candidateSkills = []) {
  const cleanCandidateSkills = Array.isArray(candidateSkills)
    ? candidateSkills.map((s) => String(s || '').trim()).filter(Boolean)
    : [];

  if (!jobDescription || !String(jobDescription).trim()) {
    return cleanCandidateSkills.slice(0, 6);
  }

  const jdText = String(jobDescription);
  const jdMatches = jdText.match(SKILL_KEYWORDS_REGEX) || [];
  const jdLowerSet = new Set(jdMatches.map((m) => m.toLowerCase()));

  const overlapping = cleanCandidateSkills.filter((sk) =>
    jdLowerSet.has(sk.toLowerCase()) || jdText.toLowerCase().includes(sk.toLowerCase())
  );

  if (overlapping.length >= 2) {
    return [...new Set(overlapping)].slice(0, 6);
  }

  return [...new Set([...overlapping, ...cleanCandidateSkills])].slice(0, 6);
}

export function normalizeOutreachPayload(input = {}, latestResume = null) {
  const profile = input.profile && typeof input.profile === 'object' ? input.profile : {};

  const companyName = String(
    input.company_name || input.company || 'Target Company'
  ).trim();

  const jobRole = String(
    input.job_role || input.job_title || input.role || latestResume?.targetRole || 'Software Engineer'
  ).trim();

  const hrName = String(input.hr_name || input.recipient_name || 'Hiring Team').trim();
  const hrEmail = String(input.hr_email || '').trim();
  const hrRole = String(input.hr_role || 'Talent Acquisition').trim();
  const jobDescription = String(input.job_description || input.jd || '').trim();
  const tone = String(input.tone || 'Executive & Impact-driven').trim();
  const purpose = String(input.purpose || `Job Application for ${jobRole} at ${companyName}`).trim();

  const candidateName = String(
    input.candidate_name ||
      profile.name ||
      latestResume?.candidateName ||
      'Candidate'
  ).trim();

  const candidateEmail = String(
    input.candidate_email ||
      profile.email ||
      (latestResume?.email && !String(latestResume.email).toLowerCase().includes('not ')
        ? latestResume.email
        : '')
  ).trim();

  const candidatePhone = String(
    input.candidate_phone ||
      profile.phone ||
      (latestResume?.phone && !String(latestResume.phone).toLowerCase().includes('not ')
        ? latestResume.phone
        : '')
  ).trim();

  const rawSkills =
    Array.isArray(input.skills) && input.skills.length > 0
      ? input.skills
      : Array.isArray(profile.skills) && profile.skills.length > 0
      ? profile.skills
      : Array.isArray(latestResume?.skills?.all) && latestResume.skills.all.length > 0
      ? latestResume.skills.all
      : [];

  const experienceYears =
    Number(
      input.experience_years ??
        profile.total_experience_years ??
        latestResume?.experienceYears ??
        2
    ) || 2;

  const summary = String(
    input.summary || profile.summary || latestResume?.aiExecutiveDiagnostic || ''
  ).trim();

  const topBullets = Array.isArray(latestResume?.extractedBullets)
    ? latestResume.extractedBullets.filter(Boolean).slice(0, 2)
    : [];

  return {
    companyName,
    jobRole,
    hrName,
    hrEmail,
    hrRole,
    jobDescription,
    tone,
    purpose,
    candidateName,
    candidateEmail,
    candidatePhone,
    skills: rawSkills.map((s) => String(s || '').trim()).filter(Boolean),
    experienceYears,
    summary,
    topBullets
  };
}

export function enforceLinkedInNoteLimit(noteText = '', maxLen = 295) {
  const clean = String(noteText || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function buildMailLinks(hrEmail = '', emailSubject = '', emailBody = '') {
  const to = encodeURIComponent(String(hrEmail || '').trim());
  const su = encodeURIComponent(String(emailSubject || '').trim());
  const body = encodeURIComponent(String(emailBody || '').trim());
  return {
    gmail_url: `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}&body=${body}`,
    mailto_url: `mailto:${String(hrEmail || '').trim()}?subject=${su}&body=${body}`
  };
}

function getToneVoice(tone = '') {
  const lower = tone.toLowerCase();
  if (lower.includes('technical')) {
    return {
      opening: 'I have been following the engineering architecture behind',
      valueLead: 'designing low-latency distributed services, resilient APIs, and production tooling',
      closing: 'I would appreciate a quick 15-minute technical chat to share relevant architectural work.'
    };
  }
  if (lower.includes('crisp') || lower.includes('concise')) {
    return {
      opening: 'Reaching out directly regarding the open role at',
      valueLead: 'shipping reliable production features with measurable latency and velocity gains',
      closing: 'Open to a brief 10-minute intro this week if helpful?'
    };
  }
  if (lower.includes('enthusiastic') || lower.includes('conversational')) {
    return {
      opening: 'I have been genuinely impressed by what the team is building at',
      valueLead: 'collaborating across product and engineering to deliver scalable user-facing systems',
      closing: 'I would love to connect and hear more about what the team is prioritizing this quarter.'
    };
  }
  return {
    opening: 'I noticed your team is hiring for a high-impact role at',
    valueLead: 'architecting and delivering measurable production systems end-to-end',
    closing: 'Would you be open to a brief 15-minute conversation next week to discuss how my background aligns?'
  };
}

/**
 * Generates a complete, authentic outreach & cover letter bundle.
 * Always returns all keys required across OutreachStudioView, RecruiterOutreachModal,
 * and HolographicScannerView.
 */
export function buildStructuredOutreachBundle(rawInput = {}, latestResume = null, aiOverrides = null) {
  const ctx = normalizeOutreachPayload(rawInput, latestResume);
  const highlightedSkills = extractRelevantJdSkills(ctx.jobDescription, ctx.skills);
  const skillsPhrase =
    highlightedSkills.length > 0
      ? highlightedSkills.slice(0, 4).join(', ')
      : 'full-stack software engineering and scalable systems';
  const extendedSkillsPhrase =
    highlightedSkills.length > 0
      ? highlightedSkills.slice(0, 6).join(', ')
      : 'modern web engineering, backend APIs, and cloud infrastructure';

  const voice = getToneVoice(ctx.tone);
  const greetingName = ctx.hrName && ctx.hrName.toLowerCase() !== 'hiring team' ? ctx.hrName : `Hiring Team at ${ctx.companyName}`;
  const signatureLines = [
    ctx.candidateName,
    ctx.candidateEmail || null,
    ctx.candidatePhone || null
  ].filter(Boolean);
  const signatureBlock = signatureLines.join('\n');

  const proofBulletLine =
    ctx.topBullets.length > 0
      ? `Recently, I delivered measurable impact including: "${ctx.topBullets[0].replace(/^[-•*]\s*/, '')}".`
      : `Across ${ctx.experienceYears}+ years in software engineering, I have focused on ${voice.valueLead} using ${skillsPhrase}.`;

  const jdContextSentence = ctx.jobDescription
    ? `Your requirements around ${skillsPhrase} closely mirror the production systems I have owned and scaled.`
    : `My hands-on experience with ${skillsPhrase} directly supports ${ctx.companyName}'s engineering roadmap for the ${ctx.jobRole} role.`;

  const defaultEmailSubject = `${ctx.jobRole} at ${ctx.companyName} — ${ctx.candidateName} (${highlightedSkills.slice(0, 3).join(' · ') || `${ctx.experienceYears}+ Yrs Exp`})`;

  const defaultEmailBody = [
    `Hi ${greetingName},`,
    '',
    `${voice.opening} ${ctx.companyName} — specifically the ${ctx.jobRole} position.`,
    '',
    `${jdContextSentence} ${proofBulletLine}`,
    '',
    `Key strengths I bring to ${ctx.companyName}:`,
    `• Core Stack: ${extendedSkillsPhrase}`,
    `• Experience: ${ctx.experienceYears}+ years shipping reliable, measurable production software`,
    `• Immediate Alignment: Ready to contribute to ${ctx.jobRole} deliverables from week one`,
    '',
    voice.closing,
    '',
    'Best regards,',
    signatureBlock
  ].join('\n');

  const rawLinkedInNote = `Hi ${ctx.hrName === 'Hiring Team' ? `${ctx.companyName} Team` : ctx.hrName}, I saw the ${ctx.jobRole} role at ${ctx.companyName}. With ${ctx.experienceYears}+ yrs in ${highlightedSkills.slice(0, 3).join(', ') || 'software engineering'}, I'd love to connect and share how I can contribute. — ${ctx.candidateName}`;

  const defaultLinkedInNote = enforceLinkedInNoteLimit(rawLinkedInNote, 295);

  const defaultLinkedInFollowUp = [
    `Hi ${ctx.hrName === 'Hiring Team' ? `${ctx.companyName} Recruiting Team` : ctx.hrName},`,
    '',
    `Thanks for connecting! I recently came across the ${ctx.jobRole} opportunity at ${ctx.companyName} and wanted to share a quick note on why it caught my attention.`,
    '',
    `Over the last ${ctx.experienceYears}+ years, I've focused on ${voice.valueLead} with ${extendedSkillsPhrase}. ${proofBulletLine}`,
    '',
    `${jdContextSentence} If you're reviewing candidates for the ${ctx.jobRole} team, I'd be glad to send over my tailored resume or hop on a quick call.`,
    '',
    `Best,\n${ctx.candidateName}${ctx.candidateEmail ? ` | ${ctx.candidateEmail}` : ''}`
  ].join('\n');

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const defaultCoverLetter = [
    `${ctx.candidateName}`,
    [ctx.candidateEmail, ctx.candidatePhone].filter(Boolean).join(' | '),
    todayFormatted,
    '',
    `${ctx.hrName}`,
    `${ctx.companyName}`,
    `Re: Application for ${ctx.jobRole}`,
    '',
    `Dear ${ctx.hrName},`,
    '',
    `I am writing to express my strong interest in the ${ctx.jobRole} position at ${ctx.companyName}. With ${ctx.experienceYears}+ years of hands-on experience in ${extendedSkillsPhrase}, I have consistently focused on ${voice.valueLead} while maintaining high standards for reliability, code quality, and measurable user outcomes.`,
    '',
    `What draws me most to ${ctx.companyName} is the opportunity to apply my core technical background directly to high-leverage engineering problems. ${jdContextSentence} ${proofBulletLine}${
      ctx.topBullets[1] ? ` Additionally, ${ctx.topBullets[1].replace(/^[-•*]\s*/, '')}.` : ''
    }`,
    '',
    `Beyond technical execution in ${skillsPhrase}, I thrive in collaborative engineering environments where clear architecture, fast feedback loops, and end-to-end ownership matter. ${
      ctx.summary ? ctx.summary : `I approach every project by aligning system design decisions with concrete business metrics and maintainability.`
    }`,
    '',
    `I would welcome the opportunity to discuss how my experience in ${skillsPhrase} can contribute to ${ctx.companyName}'s upcoming milestones for the ${ctx.jobRole} team. Thank you for your time and consideration.`,
    '',
    'Sincerely,',
    signatureBlock
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  const emailSubject = String(aiOverrides?.email_subject || defaultEmailSubject).trim();
  const emailBody = String(aiOverrides?.email_body || defaultEmailBody).trim();
  const linkedinConnectionNote = enforceLinkedInNoteLimit(
    aiOverrides?.linkedin_connection_note || defaultLinkedInNote,
    295
  );
  const linkedinFollowUp = String(
    aiOverrides?.linkedin_follow_up || defaultLinkedInFollowUp
  ).trim();
  const coverLetter = String(aiOverrides?.cover_letter || defaultCoverLetter).trim();

  const mailLinks = buildMailLinks(ctx.hrEmail, emailSubject, emailBody);

  return {
    success: true,
    aiPowered: Boolean(aiOverrides),
    company_name: ctx.companyName,
    job_role: ctx.jobRole,
    hr_name: ctx.hrName,
    tone: ctx.tone,
    highlighted_skills: highlightedSkills,
    email_subject: emailSubject,
    email_body: emailBody,
    linkedin_connection_note: linkedinConnectionNote,
    linkedin_follow_up: linkedinFollowUp,
    cover_letter: coverLetter,
    gmail_url: mailLinks.gmail_url,
    mailto_url: mailLinks.mailto_url,
    // Backwards-compatible aliases
    subject: emailSubject,
    linkedin_note: linkedinConnectionNote
  };
}
