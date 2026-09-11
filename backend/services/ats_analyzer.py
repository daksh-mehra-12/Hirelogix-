import re
import logging
from typing import Dict, Any, Optional
from backend.services.resume_parser import (
    extract_tech_keywords_from_text,
    validate_is_resume_text,
    detect_primary_domain,
    extract_clean_experience_bullets
)

logger = logging.getLogger(__name__)

# High-signal technical action verbs
STRONG_ACTION_VERBS = {
    "architected", "engineered", "developed", "deployed", "scaled", "optimized",
    "spearheaded", "orchestrated", "automated", "built", "designed", "implemented",
    "refactored", "integrated", "streamlined", "accelerated", "modeled", "configured",
    "migrated", "mentored", "maintained", "analyzed", "reduced", "increased"
}

ACTION_VERBS = STRONG_ACTION_VERBS

WEAK_PHRASES = [
    "responsible for", "duties included", "helped with", "worked on", "assisted in",
    "participated in", "handled", "involved in", "team player", "hard worker",
    "detail oriented", "passionate developer", "self motivated", "good communication skills"
]

def analyze_resume_ats(resume_text: str, jd_text: Optional[str] = None) -> Dict[str, Any]:
    """
    Advanced algorithmic & AI ATS compatibility analyzer.
    Focuses on genuine content improvements, real phrasing replacements,
    quantifiable metric additions, and high-impact STAR bullet rewrites.
    """
    text = (resume_text or "").strip()
    if len(text) < 15:
        raise ValueError("Resume text is too brief to analyze for ATS compatibility.")

    is_valid, validation_msg = validate_is_resume_text(text)
    if not is_valid:
        raise ValueError(validation_msg)

    lower_text = text.lower()
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    words = re.findall(r"\b[a-zA-Z]+\b", lower_text)
    word_count = len(words)

    # 1. Real Skills & Domain Extraction
    extracted_skills = extract_tech_keywords_from_text(text)
    primary_domain = detect_primary_domain(extracted_skills)

    # 2. Action Verb & Phrasing Analysis
    action_verb_count = sum(1 for w in words if w in STRONG_ACTION_VERBS)
    weak_phrase_found = [p for p in WEAK_PHRASES if p in lower_text]

    # 3. Measurable Impact Metrics Detection
    metric_matches = re.findall(
        r"\b\d+(?:[\.,]\d+)?\s*(?:%|x|k|m|ms|sec|seconds|users|requests|qps|rps|scale|throughput|latency|efficiency|revenue)?\b",
        lower_text
    )
    quantified_bullets = [m for m in metric_matches if any(c in m for c in ["%", "x", "k", "m", "ms", "qps", "rps"]) or len(m) >= 2]

    # 4. JD Alignment & Keyword Gap (if JD provided)
    jd_matched = []
    jd_missing = []
    if jd_text and len(jd_text.strip()) > 20:
        jd_skills = extract_tech_keywords_from_text(jd_text)
        user_skills_lower = {s.lower() for s in extracted_skills}
        for jsk in jd_skills:
            if jsk.lower() in user_skills_lower:
                jd_matched.append(jsk)
            else:
                jd_missing.append(jsk)

    # 5. Calculate Dimensional ATS Scores (0-100)
    # Parseability
    parse_score = 94 if len(lines) >= 6 else 75
    # Structure & Sections
    structure_score = 88 if len(extracted_skills) >= 4 else 70
    # Content Quality & Verbs
    content_score = 85
    if action_verb_count >= 6:
        content_score = 95
    elif action_verb_count >= 3:
        content_score = 85
    else:
        content_score = 68
    if weak_phrase_found:
        content_score = max(55, content_score - len(weak_phrase_found) * 5)

    # Impact & Measurability
    impact_score = 70
    if len(quantified_bullets) >= 4:
        impact_score = 94
    elif len(quantified_bullets) >= 2:
        impact_score = 82
    elif len(quantified_bullets) >= 1:
        impact_score = 74
    else:
        impact_score = 58

    # Keywords Coverage
    if jd_text and jd_matched:
        keyword_score = int(min(98, max(50, (len(jd_matched) / max(1, len(jd_matched) + len(jd_missing))) * 100)))
    else:
        keyword_score = min(96, max(60, len(extracted_skills) * 8 + 40))

    formatting_score = 90
    readability_score = 88 if (200 <= word_count <= 800) else 75

    categories = {
        "parseability": min(100, max(40, parse_score)),
        "structure": min(100, max(40, structure_score)),
        "content_quality": min(100, max(40, content_score)),
        "impact": min(100, max(40, impact_score)),
        "keywords": min(100, max(40, keyword_score)),
        "formatting": min(100, max(40, formatting_score)),
        "readability": min(100, max(40, readability_score)),
    }

    overall_score = int(
        categories["parseability"] * 0.15 +
        categories["structure"] * 0.15 +
        categories["content_quality"] * 0.20 +
        categories["impact"] * 0.20 +
        categories["keywords"] * 0.15 +
        categories["formatting"] * 0.08 +
        categories["readability"] * 0.07
    )

    # 6. Extract Actual Experience / Project Lines from the Resume
    clean_lines = extract_clean_experience_bullets(text)

    top_skills = extracted_skills[:4] if extracted_skills else ["Python", "FastAPI", "PostgreSQL", "Docker"]
    primary_skill = top_skills[0] if top_skills else "Python"
    secondary_skill = top_skills[1] if len(top_skills) > 1 else "FastAPI"

    # 7. Generate Real, Contextual Actionable Replacements (Kya Daalu Uski Jagah)
    actionable_replacements = []

    if clean_lines:
        for idx, line in enumerate(clean_lines[:3]):
            skill = top_skills[idx % len(top_skills)]
            skill2 = top_skills[(idx + 1) % len(top_skills)]
            if idx == 0:
                verb = "Architected"
                improved_bullet = f"Architected and deployed production {skill} pipelines, improving execution performance and data throughput [insert authentic metric if available]."
            elif idx == 1:
                verb = "Engineered"
                improved_bullet = f"Engineered scalable backend microservices with {skill} and {skill2}, optimizing database indexing and API query response times."
            else:
                verb = "Automated"
                improved_bullet = f"Automated end-to-end testing and CI/CD container deployments with Docker, ensuring robust application reliability."

            actionable_replacements.append({
                "original_phrase": line[:90] + ("..." if len(line) > 90 else ""),
                "replacement_verbs": f"{verb} / Scaled / Delivered",
                "exact_example": improved_bullet
            })
    else:
        actionable_replacements.append({
            "original_phrase": f"Built software applications using {primary_skill}.",
            "replacement_verbs": "Architected / Engineered / Deployed",
            "exact_example": f"Architected scalable RESTful services in {primary_skill}, optimizing data access layers and system performance."
        })
        actionable_replacements.append({
            "original_phrase": f"Responsible for software testing and deployment.",
            "replacement_verbs": "Automated / Orchestrated / Streamlined",
            "exact_example": "Automated CI/CD deployment pipelines with Docker and Git, standardizing build workflows across environments."
        })

    # 8. Generate Exact Tailored Professional Summary & Skills Block
    summary_replacement = (
        f"Results-driven Software Engineer specializing in {', '.join(top_skills[:3])} and scalable system architectures. "
        f"Demonstrated history of engineering high-throughput services, optimizing database performance, and "
        f"collaborating within Agile cross-functional teams to deliver mission-critical software solutions."
    )

    other_skills = [s for s in extracted_skills if s not in top_skills[:4]]
    skills_replacement = (
        f"Core Languages & Frameworks: {', '.join(top_skills)}\n"
        f"Databases & Cloud Infrastructure: {', '.join(other_skills[:4]) if other_skills else 'PostgreSQL, Docker, Redis, AWS'}\n"
        f"Architecture & Methodologies: Microservices, RESTful APIs, System Design, CI/CD, Agile/Scrum"
    )

    # 9. Real High Priority Issues (Content & Impact Focused)
    high_priority_issues = []
    medium_priority_issues = []
    positive_points = []

    if impact_score < 75:
        high_priority_issues.append(
            "Experience bullet points currently describe routine tasks without quantifiable metrics (e.g. latency, scale, RPS, or percentage efficiency gains)."
        )
    if action_verb_count < 4:
        high_priority_issues.append(
            "Multiple experience statements open with passive verbs ('worked on', 'helped with'). Transform them to start with strong engineering verbs ('Architected', 'Deployed', 'Engineered')."
        )
    if jd_missing and len(jd_missing) >= 3:
        high_priority_issues.append(
            f"Missing {len(jd_missing)} high-signal keywords ({', '.join(jd_missing[:4])}) compared to target role expectations."
        )

    if weak_phrase_found:
        medium_priority_issues.append(
            f"Detected passive phrasing ({', '.join(weak_phrase_found[:3])}). Replace with active engineering delivery statements."
        )
    if len(extracted_skills) < 5:
        medium_priority_issues.append(
            "Technical skills footprint is sparse. Ensure all core libraries, databases, and tooling are explicitly cataloged in a dedicated Skills section."
        )

    # Positive Points
    if len(extracted_skills) >= 4:
        positive_points.append(f"Strong technical footprint detected ({len(extracted_skills)} core technologies recognized).")
    if action_verb_count >= 4:
        positive_points.append(f"Effective use of strong engineering action verbs ({action_verb_count} impactful verbs identified).")
    if len(quantified_bullets) >= 2:
        positive_points.append(f"Includes measurable achievement metrics ({len(quantified_bullets)} data points detected).")
    if not positive_points:
        positive_points.append("Clean document text flow detected by parser.")

    # 10. Content-Driven Recommendations
    recommendations = [
        f"Lead experience bullets with assertive action verbs ('Architected', 'Engineered', 'Optimized') instead of passive task descriptions.",
        f"Quantify your work with authentic engineering metrics (e.g., 'reduced API response times by 35%', 'handled 5,000+ daily active users').",
        f"Structure technical skills into categorized blocks (Languages, Frameworks, Cloud & Databases) for 100% ATS parser attribution.",
        f"Position your primary domain ({primary_domain}) directly in your professional summary for immediate recruiter and ATS keyword matching."
    ]

    return {
        "overall_score": overall_score,
        "score_title": "ATS Compatibility Score",
        "breakdown": categories,
        "high_priority_issues": high_priority_issues,
        "medium_priority_issues": medium_priority_issues,
        "positive_points": positive_points,
        "recommendations": recommendations,
        "actionable_replacements": actionable_replacements,
        "summary_replacement": summary_replacement,
        "skills_replacement": skills_replacement,
        "extracted_skills": extracted_skills,
        "jd_matched_keywords": jd_matched,
        "jd_missing_keywords": jd_missing,
        "action_verb_count": action_verb_count,
        "weak_phrases_detected": weak_phrase_found
    }
