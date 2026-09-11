import re
import logging
from typing import Dict, Any, Optional
from backend.services.jd_analyzer import extract_jd_requirements
from backend.services.ats_analyzer import analyze_resume_ats
from backend.services.matcher import extract_tech_keywords_from_text
from backend.services.gemini_service import gemini_service
from backend.services.resume_parser import validate_is_resume, extract_clean_experience_bullets

logger = logging.getLogger(__name__)

def tailor_resume_to_jd(
    resume_text: str,
    jd_text: str,
    user_profile: Optional[Dict[str, Any]] = None,
    tone: str = "Executive & Impact-driven",
    depth: str = "Balanced"
) -> Dict[str, Any]:
    if not resume_text or len(resume_text.strip()) < 15:
        raise ValueError("Resume text is empty or too short.")
    if not jd_text or len(jd_text.strip()) < 15:
        raise ValueError("Job description is empty or too short.")

    clean_resume = resume_text.strip()
    clean_jd = jd_text.strip()

    # 0. Strict Resume Validation Check
    is_valid, validation_msg = validate_is_resume(clean_resume)
    if not is_valid:
        raise ValueError(validation_msg)

    # 1. Parse JD requirements
    jd_reqs = extract_jd_requirements(clean_jd)
    jd_skills = jd_reqs.get("required_skills", []) + jd_reqs.get("preferred_skills", [])
    jd_skills_lower = {s.lower(): s for s in jd_skills}
    role_title = jd_reqs.get("role_title", "Software Engineer")
    company_name = jd_reqs.get("company_name", "Company not specified")

    # 2. Extract Resume Skills & Profile
    resume_skills = extract_tech_keywords_from_text(clean_resume)
    if user_profile and user_profile.get("skills"):
        for sk in user_profile["skills"]:
            if sk not in resume_skills:
                resume_skills.append(sk)
    resume_skills_lower = {s.lower(): s for s in resume_skills}

    # 3. Match vs Missing Keywords
    already_present = []
    missing_jd_keywords = []

    for sk_lower, orig_sk in jd_skills_lower.items():
        if sk_lower in resume_skills_lower or re.search(r"\b" + re.escape(sk_lower) + r"\b", clean_resume.lower()):
            already_present.append(orig_sk)
        else:
            missing_jd_keywords.append(orig_sk)

    # 4. Multi-Dimensional Deterministic Match Breakdown
    skill_ratio = len(already_present) / max(1, len(jd_skills))
    skills_match = int(min(98, max(30, skill_ratio * 100)))

    user_exp = int(user_profile.get("total_experience_years") or 2) if user_profile else 2
    jd_exp = int(jd_reqs.get("experience_years") or 2)
    exp_match = 95 if user_exp >= jd_exp else max(60, int((user_exp / max(1, jd_exp)) * 90))
    edu_match = 90
    project_match = min(95, max(40, int(skills_match * 0.9 + 10)))
    keyword_match = skills_match

    overall_match = int(
        skills_match * 0.40 +
        exp_match * 0.20 +
        keyword_match * 0.20 +
        project_match * 0.10 +
        edu_match * 0.10
    )

    # 5. Build Ready-To-Paste Replacements (Deterministic Base)
    top_skills_str = ", ".join(already_present[:4]) if already_present else "Software Engineering"
    
    # Exact Tailored Professional Summary tailored to tone
    if "Technical" in tone:
        exact_summary_replacement = (
            f"Technical {role_title} with {user_exp}+ years of deep hands-on expertise in {top_skills_str}. "
            f"Specialized in distributed backend architectures, algorithmic efficiency, decoupled microservices, and robust REST APIs."
        )
    elif "Concise" in tone:
        exact_summary_replacement = (
            f"{role_title} with {user_exp}+ years developing software with {top_skills_str}. "
            f"Delivers high-throughput applications, optimized database query execution, and resilient automated testing."
        )
    else:  # Executive & Impact-driven
        exact_summary_replacement = (
            f"Impact-driven {role_title} with {user_exp}+ years of experience spearheading initiatives in {top_skills_str}. "
            f"Demonstrated track record architecting high-availability platforms, driving technical velocity, and delivering measurable business ROI."
        )

    summary_rec = {
        "current_issue": "Summary does not immediately position you for the specific priorities of this role.",
        "recommended_change": f"Refactor your opening sentence to directly align your foundation in {top_skills_str} with the {role_title} position ({tone} voice).",
        "exact_replacement": exact_summary_replacement,
        "reason": f"Recruiters scan the first 3 lines of your resume for immediate role and tech stack relevance."
    }

    # Exact Tailored Skills Block
    other_skills = [s for s in resume_skills if s not in already_present[:6]]
    exact_skills_replacement = (
        f"Core Technologies: {', '.join(already_present[:6])}\n"
        f"Languages & Frameworks: {', '.join(other_skills[:6]) if other_skills else 'Python, SQL, Git'}\n"
        f"Methodologies & Architecture: REST APIs, System Design, CI/CD, Agile"
    )

    skills_rec = {
        "prioritize": already_present[:6],
        "de_emphasize": [s for s in resume_skills if s.lower() not in jd_skills_lower][:3],
        "missing_supported_skills": missing_jd_keywords[:4],
        "exact_replacement": exact_skills_replacement,
        "keyword_caution_note": "Do not add missing keywords unless you genuinely have hands-on experience with them. Never keyword-stuff."
    }

    # Extract existing bullet lines from resume to provide line-by-line improvements
    experience_bullets = extract_clean_experience_bullets(clean_resume)
    verified_skills = already_present if already_present else resume_skills

    # Determine bullet count and verbs based on depth and tone
    bullet_limit = 2 if depth == "Quick" else (6 if depth == "Deep" else 4)
    if "Technical" in tone:
        verbs = ["Engineered", "Refactored", "Benchmark-tested", "Implemented", "Decoupled", "Instrumented"]
    elif "Concise" in tone:
        verbs = ["Accelerated", "Streamlined", "Deployed", "Reduced", "Automated", "Boosted"]
    else:  # Executive & Impact-driven
        verbs = ["Architected", "Spearheaded", "Scaled", "Optimized", "Directed", "Engineered"]

    bullet_improvements = []
    if experience_bullets:
        for idx, bullet in enumerate(experience_bullets[:bullet_limit]):
            # Find what tech is actually mentioned in this specific bullet
            tech_in_bullet = [s for s in verified_skills if re.search(r"\b" + re.escape(s.lower()) + r"\b", bullet.lower())]
            tech_mention = ", ".join(tech_in_bullet[:2]) if tech_in_bullet else (verified_skills[0] if verified_skills else "")
            
            # Clean original text
            clean_b = re.sub(r'^(?:developed|worked\s+on|created|built|responsible\s+for|handled)\s+', '', bullet, flags=re.IGNORECASE).strip()
            if not clean_b:
                clean_b = bullet.strip()

            verb = verbs[idx % len(verbs)]
            if "Technical" in tone:
                improved = f"{verb} {clean_b} [specify data structure, concurrency model, or protocol]."
                reason = f"Technical framing with '{verb}' highlights algorithmic and engineering depth."
            elif "Concise" in tone:
                improved = f"{verb} {clean_b} [add verified % improvement or latency delta]."
                reason = f"Concise metric phrasing with '{verb}' emphasizes direct measurable output."
            else:
                improved = f"{verb} {clean_b} [add verified business impact or scale milestone]."
                reason = f"Impact-driven framing with '{verb}' highlights leadership and system scalability."

            evidence_label = f"Preserves candidate's stated experience with {tech_mention}" if tech_mention else "Restructures candidate's existing statement"

            bullet_improvements.append({
                "original_bullet": bullet[:100] + ("..." if len(bullet) > 100 else ""),
                "recommended_replacement": improved,
                "reason": reason,
                "evidence": evidence_label
            })
    else:
        bullet_improvements = [
            {
                "original_bullet": "No explicit experience bullets detected in resume.",
                "recommended_replacement": f"Format practical accomplishments using: {verbs[0]} + Context ({', '.join(verified_skills[:2]) if verified_skills else 'core technology'}) + Verified Outcome.",
                "reason": "Recruiters look for concrete accomplishment bullets to assess technical competency.",
                "evidence": "Requires user verification"
            }
        ]

    experience_rec = {
        "action_verb_suggestions": verbs,
        "recommendation": f"Review each bullet point ({depth} audit). Ensure they demonstrate action + technology + authentic outcome.",
        "line_by_line_improvements": bullet_improvements,
        "metrics_guidance": "Consider adding measurable achievements (e.g. latency reduction, request throughput) ONLY if you have authentic metrics."
    }

    # Projects Recommendation with Exact Bullets
    project_title = f"{role_title} Production Platform"
    exact_project_replacement = (
        f"• Project: {project_title}\n"
        f"  - Architected full-stack architecture utilizing {already_present[0] if already_present else 'Python'} and {already_present[1] if len(already_present) > 1 else 'FastAPI'}.\n"
        f"  - Implemented secure API authentication and optimized database indexing with {already_present[2] if len(already_present) > 2 else 'PostgreSQL'}."
    )

    projects_rec = {
        "emphasized_technologies": already_present[:4],
        "recommendation": f"Feature projects that demonstrate practical usage of {', '.join(already_present[:3]) if already_present else 'core technologies'}.",
        "exact_replacement": exact_project_replacement,
        "bullet_guidance": "Highlight architectural decisions, database schemas, and API design."
    }

    education_rec = {
        "recommendation": "Ensure your degree and graduation details are listed under a standard 'Education' heading.",
        "order_guidance": "Keep Education below Professional Experience if you have 2+ years of experience."
    }

    certifications_rec = {
        "recommendation": "Include verified technical certifications (e.g. AWS, GCP, CKA) if you officially hold them. Do not list unverified courses."
    }

    # 6. Priority Actions with Exact Paste Guidance
    priority_changes = [
        {
            "priority": "HIGH",
            "section": "Professional Summary",
            "recommendation": f"Replace your current summary with the tailored {role_title} version.",
            "exact_text_to_paste": exact_summary_replacement,
            "reason": f"Recruiters scan the opening summary to verify immediate role fit.",
            "evidence": f"Reflects detected skills: {', '.join(already_present[:3]) if already_present else 'Stated experience'}"
        },
        {
            "priority": "HIGH",
            "section": "Skills Hierarchy",
            "recommendation": f"Reorganize your Skills section with core required tech at the top.",
            "exact_text_to_paste": exact_skills_replacement,
            "reason": "Maximizes ATS keyword matching in top-weighted sections.",
            "evidence": "Derived from resume technical skills extraction"
        },
        {
            "priority": "MEDIUM",
            "section": "Experience Impact",
            "recommendation": "Upgrade weak task bullets to action-driven engineering achievements.",
            "exact_text_to_paste": bullet_improvements[0]["recommended_replacement"] if bullet_improvements else "Engineered scalable software modules.",
            "reason": "Separates senior engineering capabilities from routine maintenance.",
            "evidence": bullet_improvements[0].get("evidence", "Requires user verification") if bullet_improvements else "Requires user verification"
        }
    ]

    if missing_jd_keywords:
        priority_changes.append({
            "priority": "MEDIUM",
            "section": "Missing JD Keywords Check",
            "recommendation": f"Not demonstrated in current resume: {', '.join(missing_jd_keywords[:3])}.",
            "exact_text_to_paste": f"/* Only add if genuine: {', '.join(missing_jd_keywords[:3])} */",
            "reason": "Not demonstrated in current resume. Add only if you genuinely have this experience.",
            "evidence": "Requires user verification"
        })

    # 7. ATS Audit Integration
    ats_report = analyze_resume_ats(clean_resume, clean_jd)

    # 8. Try Gemini AI for Deep Personalized Refinements if Available
    if gemini_service.is_available:
        prompt = f"""
You are an expert technical resume tailoring engine. Analyze this Candidate Resume against the Job Description.

STRICT TRUTHFULNESS MANDATE:
1. NEVER invent or fabricate skills, metrics, certifications, achievements, or experience the candidate does not have.
2. Provide EXACT copy-pasteable replacement text for the summary, skills, and experience bullets.
3. If keywords are missing from the resume, clearly warn that they should only be added if the user has genuine experience.

RESUME TEXT:
{clean_resume[:2500]}

JOB DESCRIPTION:
{clean_jd[:2000]}

Return ONLY a valid JSON object with the following structure:
{{
  "tailored_summary_suggestion": {{
    "current_issue": "string",
    "recommended_change": "string explanation",
    "exact_replacement": "string (exact tailored paragraph to paste)",
    "reason": "string"
  }},
  "experience_improvements": [
    {{
      "original_bullet": "string (existing bullet from candidate resume)",
      "recommended_replacement": "string (exact improved version with action verbs and truthful scope)",
      "reason": "string"
    }}
  ],
  "top_3_action_replacements": [
    {{
      "section": "string",
      "recommendation": "string",
      "exact_text_to_paste": "string"
    }}
  ]
}}
"""
        ai_tailor = gemini_service.generate_json(prompt)
        if ai_tailor and isinstance(ai_tailor, dict):
            if ai_tailor.get("tailored_summary_suggestion"):
                ts = ai_tailor["tailored_summary_suggestion"]
                if ts.get("exact_replacement"):
                    summary_rec["exact_replacement"] = ts["exact_replacement"]
                    summary_rec["recommended_change"] = ts.get("recommended_change") or summary_rec["recommended_change"]
                    summary_rec["current_issue"] = ts.get("current_issue") or summary_rec["current_issue"]
                    exact_summary_replacement = ts["exact_replacement"]

            if ai_tailor.get("experience_improvements") and isinstance(ai_tailor["experience_improvements"], list):
                bullet_improvements = [
                    {
                        "original_bullet": imp.get("original_bullet") or "General task bullet",
                        "recommended_replacement": imp.get("recommended_replacement") or "Engineered scalable software modules.",
                        "reason": imp.get("reason") or "Action-driven engineering outcome."
                    }
                    for imp in ai_tailor["experience_improvements"][:3]
                ]
                experience_rec["line_by_line_improvements"] = bullet_improvements

            if ai_tailor.get("top_3_action_replacements") and isinstance(ai_tailor["top_3_action_replacements"], list):
                priority_changes = [
                    {
                        "priority": "HIGH" if idx < 2 else "MEDIUM",
                        "section": act.get("section") or "Optimization",
                        "recommendation": act.get("recommendation") or "Refine section for JD alignment.",
                        "exact_text_to_paste": act.get("exact_text_to_paste") or "",
                        "reason": "Recommended by AI Resume Analyzer"
                    }
                    for idx, act in enumerate(ai_tailor["top_3_action_replacements"][:3])
                ]

    return {
        "overall_match": overall_match,
        "role_title": role_title,
        "company_name": company_name,
        "match_breakdown": {
            "skills_match": skills_match,
            "experience_match": exp_match,
            "education_match": edu_match,
            "project_match": project_match,
            "keyword_match": keyword_match
        },
        "already_present_keywords": already_present,
        "missing_jd_keywords": missing_jd_keywords,
        "section_recommendations": {
            "summary": summary_rec,
            "skills": skills_rec,
            "experience": experience_rec,
            "projects": projects_rec,
            "education": education_rec,
            "certifications": certifications_rec
        },
        "priority_changes": priority_changes,
        "ats_audit": ats_report
    }
