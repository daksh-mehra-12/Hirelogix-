from urllib.parse import quote
from datetime import datetime
import logging
from typing import Dict, Any, Optional
from backend.services.gemini_service import gemini_service

logger = logging.getLogger(__name__)

def generate_cover_letter(
    company_name: str,
    job_role: str = "Software Engineer",
    hr_name: Optional[str] = "Hiring Team",
    job_description: Optional[str] = "",
    user_profile: Optional[Dict[str, Any]] = None,
    tone: str = "Executive & Impact-driven"
) -> str:
    user_profile = user_profile or {}
    user_name = user_profile.get("name") or "Candidate"
    user_email = user_profile.get("email") or "candidate@email.com"
    user_phone = user_profile.get("phone") or "+1 (555) 000-0000"
    user_skills = user_profile.get("skills") or []
    user_skills_str = ", ".join(user_skills[:5]) if user_skills else "software engineering, system architecture, and modern full-stack development"
    exp_years = user_profile.get("total_experience_years") or 2

    clean_company = company_name.strip() if company_name and company_name.strip() else "your organization"
    clean_role = job_role.strip() if job_role and job_role.strip() else "Software Engineer"
    clean_hr = hr_name.strip() if hr_name and hr_name.strip() else "Hiring Team"

    # 1. Try Gemini AI Generation if available
    if gemini_service.is_available:
        prompt = f"""You are an elite career strategist. Write a high-converting, realistic, and truthful COVER LETTER from a job seeker to a target company.

CANDIDATE PROFILE (STRICT TRUTH - DO NOT FABRICATE):
- Candidate Name: {user_name}
- Email: {user_email}
- Phone: {user_phone}
- Verified Technical Skills: {user_skills_str}
- Experience: {exp_years} years
- Target Role: {clean_role}
- Target Company: {clean_company}
- Recruiter / Hiring Lead: {clean_hr}
- Job Description Context: {job_description[:1000] if job_description else "Focus on core engineering competencies"}
- Voice / Tone: {tone}

RULES:
1. NEVER invent projects, metrics, or technologies the candidate has not mentioned.
2. NO HOLLOW FLUFF: Avoid "I am writing to express my profound delight", "passionate and synergistic team player".
3. Frame accomplishments with confident engineering ownership, architectural rigor, and direct business/user value.
4. Format: Full letter with candidate contact header, date, recipient header, subject, salutation, 4 body paragraphs, and professional sign-off.

Return ONLY a JSON object with:
{{
  "cover_letter": "the complete formatted cover letter text"
}}
"""
        ai_res = gemini_service.generate_json(prompt)
        if ai_res and isinstance(ai_res, dict) and ai_res.get("cover_letter"):
            return ai_res["cover_letter"].strip()

    # 2. Deterministic High-Caliber Cover Letter Tailored to Company & Role
    date_str = datetime.now().strftime("%B %d, %Y")

    if "Technical" in tone:
        opening_hook = (
            f"I am writing to formally apply for the {clean_role} position at {clean_company}. "
            f"With over {exp_years} years of hands-on engineering experience specializing in {user_skills_str}, "
            f"I have consistently focused on building scalable, decoupled backend services, optimizing data pipelines, "
            f"and enforcing rigorous automated testing standards across distributed production environments."
        )
        body_p2 = (
            f"At the core of my engineering approach is a commitment to performance, reliability, and clean architecture. "
            f"Throughout my work with {user_skills_str}, I have designed production-grade services that handle demanding concurrency, "
            f"instrumented comprehensive observability with metrics and structured logging, and proactively mitigated system bottlenecks."
        )
        why_company = (
            f"I have followed {clean_company}'s engineering initiatives and greatly respect your team's technical craftsmanship and resilient infrastructure. "
            f"I am eager to bring my practical foundation in {user_skills_str} to your engineering group, tackling complex technical challenges "
            f"and accelerating {clean_company}'s upcoming product roadmap."
        )
    elif "Concise" in tone:
        opening_hook = (
            f"Please accept this letter as my application for the {clean_role} position at {clean_company}. "
            f"With {exp_years}+ years delivering dependable software utilizing {user_skills_str}, "
            f"I offer a proven track record of shipping production features on schedule, writing maintainable code, and solving critical engineering roadblocks."
        )
        body_p2 = (
            f"My technical background centers on end-to-end problem solving with {user_skills_str}. "
            f"In previous roles, I have spearheaded API design, streamlined continuous integration workflows, and collaborated closely "
            f"with cross-functional product teams to turn user requirements into reliable, bug-free releases."
        )
        why_company = (
            f"{clean_company} has earned a strong reputation for customer focus and engineering velocity. "
            f"I am confident that my practical skills in {user_skills_str} and disciplined work ethic will allow me to integrate seamlessly "
            f"into your team and deliver immediate value on high-priority projects."
        )
    elif "Conversational" in tone:
        opening_hook = (
            f"I was excited to see the open {clean_role} role at {clean_company}, and I wanted to reach out to introduce myself. "
            f"Over the past {exp_years} years working deeply with {user_skills_str}, I've developed a passion for engineering intuitive, "
            f"high-impact products that genuinely solve real problems for users."
        )
        body_p2 = (
            f"In my day-to-day work, I pride myself on being a collaborative engineer who pairs strong technical instincts in {user_skills_str} "
            f"with empathetic communication. Whether debugging edge cases, participating in collaborative code reviews, or scoping out new system modules, "
            f"I strive to elevate team velocity while keeping code quality exceptionally high."
        )
        why_company = (
            f"What excites me most about {clean_company} is your vibrant culture and the ambition behind your product ecosystem. "
            f"I would love the opportunity to contribute my skills and energy toward building the next generation of solutions for {clean_company}."
        )
    else:  # Executive & Impact-driven (default)
        opening_hook = (
            f"I am writing to express my strong interest in the {clean_role} position at {clean_company}. "
            f"Bringing {exp_years}+ years of progressive experience delivering mission-critical platforms with {user_skills_str}, "
            f"I have built a reputation for bridging technical strategy with dependable execution, optimizing architectural velocity, "
            f"and shipping software that yields measurable organizational outcomes."
        )
        body_p2 = (
            f"Throughout my engineering tenure, I have focused on driving measurable impact across the full software lifecycle. "
            f"Leveraging {user_skills_str}, I have architected high-availability services, established disciplined CI/CD and deployment standards, "
            f"and partnered with engineering leaders to reduce technical debt while maintaining rapid product delivery cycles."
        )
        why_company = (
            f"{clean_company}'s market trajectory and dedication to engineering excellence represent the ideal environment for my background. "
            f"I am energized by the opportunity to apply my practical experience in {user_skills_str} toward {clean_company}'s core mission, "
            f"driving scalability, reliability, and long-term business value."
        )

    closing_p = (
        f"I have attached my resume for your review and would welcome the opportunity to discuss how my experience and technical foundation "
        f"can directly support the {clean_role} priorities at {clean_company}. Thank you for your time and consideration."
    )

    letter_text = f"""{user_name}
{user_email} | {user_phone}
{date_str}

To:
The Hiring Team & {clean_hr}
{clean_company}

SUBJECT: Application for {clean_role} — {user_name}

Dear {clean_hr},

{opening_hook}

{body_p2}

{why_company}

{closing_p}

Sincerely,

{user_name}
{user_email} | {user_phone}
"""
    return letter_text.strip()


def generate_outreach_content(
    hr_name: str,
    company_name: str,
    job_role: str,
    job_description: Optional[str] = None,
    purpose: Optional[str] = "Job Application & Networking",
    platform: str = "LinkedIn",
    user_profile: Optional[Dict[str, Any]] = None,
    hr_role: Optional[str] = "Recruiter",
    hr_email: Optional[str] = "",
    tone: Optional[str] = "Executive & Impact-driven"
) -> Dict[str, Any]:
    user_profile = user_profile or {}
    user_name = user_profile.get("name") or "Candidate"
    user_skills = user_profile.get("skills") or []
    user_skills_str = ", ".join(user_skills[:4]) if user_skills else "software development"
    exp_years = user_profile.get("total_experience_years") or 0

    clean_hr = hr_name.strip() if hr_name and hr_name.strip() else "Hiring Team"
    clean_hr_role = hr_role.strip() if hr_role and hr_role.strip() else "Recruiter"
    clean_hr_email = hr_email.strip() if hr_email and hr_email.strip() else ""
    clean_company = company_name.strip() if company_name and company_name.strip() else "your organization"
    clean_role = job_role.strip() if job_role and job_role.strip() else "open engineering opportunities"

    platform_mode = platform.lower()
    is_followup = any(w in (purpose or "").lower() for w in ["follow", "inquiry", "status"])

    def build_gmail_url(subject: str, body: str, recipient: str = "") -> str:
        base = "https://mail.google.com/mail/?view=cm&fs=1"
        if recipient:
            base += f"&to={quote(recipient.strip())}"
        return f"{base}&su={quote(subject)}&body={quote(body)}"

    def build_mailto_url(subject: str, body: str, recipient: str = "") -> str:
        base = f"mailto:{recipient.strip()}" if recipient else "mailto:"
        return f"{base}?subject={quote(subject)}&body={quote(body)}"

    # 1. Try Gemini AI generation
    if gemini_service.is_available:
        prompt = f"""
You are an expert career advisor. Write truthful, high-converting outreach messages and a cover letter from a job seeker to a recruiter/HR professional.

CANDIDATE INFORMATION (STRICT: USE ONLY THESE FACTS, DO NOT FABRICATE ANY SKILLS OR METRICS):
- Candidate Name: {user_name}
- Candidate Actual Skills: {user_skills_str}
- Candidate Experience: {exp_years} years
- Target Role: {clean_role}
- Target Company: {clean_company}
- Recruiter / HR Name: {clean_hr}
- Recruiter Professional Role: {clean_hr_role}
- Purpose/Context: {purpose}
- Job Description Context: {job_description[:800] if job_description else "Not provided"}
- Platform Mode: {platform}
- Tone: {tone}
- Is Follow-up Request: {is_followup}

STRICT WRITING RULES:
1. STRICT TRUTH: NEVER invent skills, metrics, certifications, or projects the candidate does not have.
2. NO CORPORATE CLICHÉS OR SYCOPHANCY: Absolutely no "I was blown away by...", "deeply inspired by your mission", "I hope this finds you well and thriving", "game-changing synergy".
3. TONE: Pragmatic, direct, polite, and respectful of the recipient's busy schedule. Write like a capable engineer speaking to a recruiter peer.
4. For LinkedIn:
   - Connection note: Maximum 280 characters, natural, polite, stating context clearly.
   - Follow-up message: Concise (under 150 words), focused on concrete technical alignment.
5. For Email:
   - Subject: Clean, standard professional format.
   - Body: 3 short paragraphs (context/role -> verified skills -> clear, low-friction call to action).
6. Cover Letter:
   - Complete 4-paragraph professional letter tailored to {clean_company}.

Return ONLY a valid JSON object with the following keys:
{{
  "platform": "{platform}",
  "linkedin_connection_note": "string (max 280 chars)",
  "linkedin_follow_up": "string (detailed follow-up message)",
  "email_subject": "string",
  "email_body": "string",
  "cover_letter": "string (full formatted cover letter)"
}}
"""
        ai_res = gemini_service.generate_json(prompt)
        if ai_res and isinstance(ai_res, dict):
            conn_note = ai_res.get("linkedin_connection_note") or ""
            follow_up = ai_res.get("linkedin_follow_up") or ""
            subj = ai_res.get("email_subject") or (f"Following up on {clean_role} — {user_name}" if is_followup else f"Application for {clean_role} — {user_name}")
            body = ai_res.get("email_body") or ""
            cover_letter_val = ai_res.get("cover_letter") or generate_cover_letter(
                company_name=clean_company,
                job_role=clean_role,
                hr_name=clean_hr,
                job_description=job_description,
                user_profile=user_profile,
                tone=tone or "Executive & Impact-driven"
            )

            gmail_url = build_gmail_url(subj, body, clean_hr_email)
            mailto_url = build_mailto_url(subj, body, clean_hr_email)

            return {
                "success": True,
                "platform": platform,
                "hr_name": clean_hr,
                "hr_role": clean_hr_role,
                "hr_email": clean_hr_email,
                "company_name": clean_company,
                "job_role": clean_role,
                "linkedin_connection_note": conn_note[:295],
                "linkedin_follow_up": follow_up,
                "email_subject": subj,
                "email_body": body,
                "gmail_url": gmail_url,
                "mailto_url": mailto_url,
                "cover_letter": cover_letter_val
            }

    # 2. Deterministic Fallback Generation (Strictly Honest)
    cover_letter_val = generate_cover_letter(
        company_name=clean_company,
        job_role=clean_role,
        hr_name=clean_hr,
        job_description=job_description,
        user_profile=user_profile,
        tone=tone or "Executive & Impact-driven"
    )

    if is_followup:
        if "linkedin" in platform_mode:
            conn_note = f"Hi {clean_hr}, following up on my application for {clean_role} at {clean_company}. Still very excited about the team! Best, {user_name}"
            follow_up = (
                f"Hi {clean_hr},\n\n"
                f"I hope you are having a great week. I wanted to briefly check in regarding my application for the {clean_role} role at {clean_company}.\n\n"
                f"Given my hands-on background in {user_skills_str}, I remain very enthusiastic about contributing to your team's engineering goals.\n\n"
                f"Please let me know if any additional information or work samples would be helpful.\n\n"
                f"Best regards,\n{user_name}"
            )
            email_subj = f"Following up: {clean_role} Application — {user_name}"
            email_bdy = follow_up
        else:
            email_subj = f"Following up on {clean_role} Application — {user_name}"
            email_bdy = (
                f"Dear {clean_hr},\n\n"
                f"I hope this note finds you well.\n\n"
                f"I am writing to briefly follow up on my application for the {clean_role} position at {clean_company}.\n\n"
                f"I remain very keen on this opportunity and confident that my background in {user_skills_str} would allow me to make meaningful contributions from day one.\n\n"
                f"Please feel free to reach out if you need any additional details, portfolio links, or references.\n\n"
                f"Thank you again for your time and consideration.\n\n"
                f"Best regards,\n\n"
                f"{user_name}\n"
                f"Email: {user_profile.get('email', 'Candidate Email')} | Phone: {user_profile.get('phone', '')}"
            )
            conn_note = f"Hi {clean_hr}, following up on {clean_role} at {clean_company}. Best, {user_name}"
            follow_up = email_bdy
    else:
        if "linkedin" in platform_mode:
            conn_note = (
                f"Hi {clean_hr}, I came across the {clean_role} opportunity at {clean_company} and noticed your work in {clean_hr_role}. "
                f"My background in {user_skills_str} aligns closely. I'd welcome the chance to connect. Best, {user_name}"
            )
            if len(conn_note) > 290:
                conn_note = f"Hi {clean_hr}, interested in {clean_role} at {clean_company}. My background in {user_skills[0] if user_skills else 'tech'} aligns well. Would love to connect! — {user_name}"

            follow_up = (
                f"Hi {clean_hr},\n\n"
                f"Thank you for connecting! I've been following {clean_company}'s engineering work and noticed your open {clean_role} position. "
                f"With hands-on experience in {user_skills_str}, I have built reliable systems and collaborated on scalable engineering projects.\n\n"
                f"I would welcome the opportunity for a brief 10-minute conversation to explore how my background could support your team. "
                f"My resume is ready for review if you'd like to take a look.\n\n"
                f"Best regards,\n{user_name}"
            )
            email_subj = f"Inquiry regarding {clean_role} at {clean_company} — {user_name}"
            email_bdy = follow_up
        else:
            email_subj = f"Application / Interest regarding {clean_role} — {user_name}"
            email_bdy = (
                f"Dear {clean_hr},\n\n"
                f"I am writing to express my interest in the {clean_role} position at {clean_company}.\n\n"
                f"With practical experience in {user_skills_str}, I focus on writing clean, maintainable code and delivering dependable engineering solutions.\n\n"
                f"I have attached my resume for your review and would welcome the opportunity to speak briefly about how my background aligns with your current priorities.\n\n"
                f"Thank you for your time and consideration.\n\n"
                f"Best regards,\n\n"
                f"{user_name}\n"
                f"Email: {user_profile.get('email', 'Candidate Email')}" + (f" | Phone: {user_profile.get('phone')}" if user_profile.get('phone') else "")
            )
            conn_note = f"Hi {clean_hr}, interested in {clean_role} at {clean_company}. My skills in {user_skills_str} align well. Best, {user_name}"
            follow_up = email_bdy

    gmail_url = build_gmail_url(email_subj, email_bdy, clean_hr_email)
    mailto_url = build_mailto_url(email_subj, email_bdy, clean_hr_email)

    return {
        "success": True,
        "platform": platform,
        "hr_name": clean_hr,
        "hr_role": clean_hr_role,
        "hr_email": clean_hr_email,
        "company_name": clean_company,
        "job_role": clean_role,
        "linkedin_connection_note": conn_note,
        "linkedin_follow_up": follow_up,
        "email_subject": email_subj,
        "email_body": email_bdy,
        "gmail_url": gmail_url,
        "mailto_url": mailto_url,
        "cover_letter": cover_letter_val
    }

