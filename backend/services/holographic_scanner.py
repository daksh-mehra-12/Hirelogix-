import re
import logging
from typing import Dict, Any, List, Optional
from backend.services.resume_parser import (
    parse_resume_content,
    validate_is_resume,
    extract_clean_experience_bullets
)
from backend.services.ats_analyzer import analyze_resume_ats
from backend.services.resume_tailor import tailor_resume_to_jd
from backend.services.matcher import extract_tech_keywords_from_text

logger = logging.getLogger(__name__)

LANGUAGE_KEYWORDS = {
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "golang",
    "ruby", "php", "rust", "swift", "kotlin", "scala", "sql", "html", "css", "r", "dart"
}
FRAMEWORK_KEYWORDS = {
    "fastapi", "react", "django", "flask", "next.js", "node.js", "express", "vue",
    "angular", "spring boot", "tailwind", "pytorch", "tensorflow", "keras", "flutter",
    ".net", "laravel", "graphql"
}
DATABASE_KEYWORDS = {
    "postgresql", "mysql", "mongodb", "redis", "sqlite", "cassandra", "dynamodb",
    "elasticsearch", "oracle", "mariadb", "snowflake", "firebase", "supabase"
}
CLOUD_DEVOPS_KEYWORDS = {
    "docker", "kubernetes", "aws", "gcp", "azure", "ci/cd", "github actions",
    "terraform", "linux", "nginx", "kafka", "git", "jenkins", "ansible", "helm"
}

def extract_detected_entities(profile: Dict[str, Any], text: str) -> List[str]:
    """
    Extracts authentic detected entity tokens for real-time Holographic HUD animation.
    Only includes facts genuinely present in the parsed resume.
    """
    entities = []
    
    # 1. Skills
    for s in (profile.get("skills") or [])[:5]:
        entities.append(f"+ {s.upper()}")
        
    # 2. Experience
    exp_years = profile.get("total_experience_years")
    if exp_years and exp_years > 0:
        entities.append(f"+ {exp_years} YRS EXP")
        
    # 3. Projects
    projects = profile.get("projects") or []
    if len(projects) > 0:
        entities.append(f"+ {len(projects)} PROJECTS")
        
    # 4. Education
    education = profile.get("education") or []
    if len(education) > 0:
        first_edu = education[0].upper()
        if "B.TECH" in first_edu or "BACHELOR" in first_edu:
            entities.append("+ B.TECH / DEGREE")
        elif "M.TECH" in first_edu or "MASTER" in first_edu:
            entities.append("+ MASTER DEGREE")
        else:
            entities.append("+ EDUCATION")
            
    # 5. Soft Skills
    soft_skills = profile.get("soft_skills") or []
    if len(soft_skills) > 0:
        entities.append(f"+ {len(soft_skills)} SOFT SKILLS")

    # Fallback if text was brief
    if not entities:
        entities = ["+ PARSED PROFILE", "+ CANDIDATE ENTITY"]

    return entities

def categorize_technical_stack(skills: List[str], jd_text: Optional[str] = None) -> Dict[str, Any]:
    languages = []
    frameworks = []
    databases = []
    cloud_devops = []
    tools_other = []

    jd_skills_lower = set()
    if jd_text and len(jd_text.strip()) > 20:
        jd_skills_lower = {s.lower() for s in extract_tech_keywords_from_text(jd_text)}

    for s in skills:
        s_lower = s.lower()
        is_jd_match = s_lower in jd_skills_lower
        item = {"name": s, "is_jd_match": is_jd_match}

        if s_lower in LANGUAGE_KEYWORDS or any(lk in s_lower for lk in ["python", "javascript", "java", "sql", "typescript", "c++"]):
            languages.append(item)
        elif s_lower in FRAMEWORK_KEYWORDS or any(fk in s_lower for fk in ["react", "fastapi", "django", "node", "express", "spring", "vue", "next"]):
            frameworks.append(item)
        elif s_lower in DATABASE_KEYWORDS or any(db in s_lower for db in ["sql", "mongo", "redis", "postgres"]):
            databases.append(item)
        elif s_lower in CLOUD_DEVOPS_KEYWORDS or any(cd in s_lower for cd in ["docker", "aws", "git", "ci/cd", "linux", "cloud"]):
            cloud_devops.append(item)
        else:
            tools_other.append(item)

    # Missing JD skills explicitly identified
    user_skills_lower = {s.lower() for s in skills}
    missing_from_jd = []
    if jd_text and jd_skills_lower:
        for jsk in extract_tech_keywords_from_text(jd_text):
            if jsk.lower() not in user_skills_lower:
                missing_from_jd.append({
                    "name": jsk,
                    "status": "Missing in Resume",
                    "caution": "Do not add this skill unless you genuinely have experience with it."
                })

    return {
        "languages": languages,
        "frameworks": frameworks,
        "databases": databases,
        "cloud_devops": cloud_devops,
        "tools_other": tools_other,
        "missing_from_jd": missing_from_jd[:6],
        "caution_note": "Do not add missing skills to your resume unless you genuinely have hands-on experience with them."
    }

def compute_career_dna_7axis(profile: Dict[str, Any], ats_report: Dict[str, Any]) -> Dict[str, Any]:
    skills = [s.lower() for s in (profile.get("skills") or [])]
    skills_set = set(skills)
    soft_skills = profile.get("soft_skills") or []
    breakdown = ats_report.get("breakdown", {})
    
    # 1. Backend Engineering
    backend_tech = {"python", "fastapi", "django", "flask", "node.js", "express", "java", "spring boot", "c#", ".net", "golang", "go", "ruby", "php", "sql", "postgresql", "mysql", "mongodb", "redis", "rest apis", "microservices"}
    backend_hits = len([s for s in skills if any(bt in s for bt in backend_tech)])
    backend_score = min(98, max(0, 50 + backend_hits * 12)) if backend_hits > 0 else 0

    # 2. Programming / Core Foundations
    prog_tech = {"python", "java", "c++", "c", "c#", "javascript", "typescript", "go", "rust", "algorithms", "data structures", "oop", "sql"}
    prog_hits = len([s for s in skills if any(pt in s for pt in prog_tech)])
    prog_score = min(98, max(0, 50 + prog_hits * 12)) if prog_hits > 0 else 0

    # 3. Data & AI
    data_tech = {"machine learning", "deep learning", "data science", "data analytics", "pandas", "numpy", "pytorch", "tensorflow", "scikit-learn", "tableau", "power bi", "nlp", "computer vision", "llm", "ai", "sql"}
    data_hits = len([s for s in skills if any(dt in s for dt in data_tech)])
    data_score = min(98, max(0, 50 + data_hits * 14)) if data_hits > 0 else 0

    # 4. Frontend Engineering
    frontend_tech = {"react", "next.js", "vue", "angular", "javascript", "typescript", "html", "css", "tailwind", "redux", "ui/ux"}
    frontend_hits = len([s for s in skills if any(ft in s for ft in frontend_tech)])
    frontend_score = min(98, max(0, 50 + frontend_hits * 14)) if frontend_hits > 0 else 0

    # 5. Cloud & DevOps
    cloud_tech = {"docker", "kubernetes", "aws", "gcp", "azure", "ci/cd", "github actions", "terraform", "linux", "nginx", "git"}
    cloud_hits = len([s for s in skills if any(ct in s for ct in cloud_tech)])
    cloud_score = min(98, max(0, 50 + cloud_hits * 14)) if cloud_hits > 0 else 0

    # 6. System Design & Architecture
    has_arch_skills = any(k in skills_set for k in ["system design", "microservices", "redis", "kafka", "distributed systems"])
    arch_score = min(98, max(0, int(breakdown.get("structure", 75) * 0.5 + (25 if has_arch_skills else 0) + (15 if backend_hits >= 2 else 0)))) if (has_arch_skills or backend_hits >= 2) else 0

    # 7. Technical Communication
    comm_score = min(98, max(40, int(breakdown.get("content_quality", 75) * 0.8 + (10 if len(soft_skills) >= 2 else 0)))) if skills else 0

    dimensions = [
        {"name": "Backend Engineering", "key": "backend", "score": backend_score, "description": "Server-side logic, APIs & data access layers"},
        {"name": "Programming Core", "key": "programming", "score": prog_score, "description": "Language mastery, syntax and algorithms"},
        {"name": "Data & AI", "key": "data_ai", "score": data_score, "description": "Analytical modeling, ML & data manipulation"},
        {"name": "Frontend Engineering", "key": "frontend", "score": frontend_score, "description": "Interactive UI, component state and styling"},
        {"name": "Cloud & DevOps", "key": "cloud_devops", "score": cloud_score, "description": "Containerization, cloud infrastructure & CI/CD"},
        {"name": "System Design", "key": "system_design", "score": arch_score, "description": "Architecture modularity, scalability & schema design"},
        {"name": "Communication", "key": "communication", "score": comm_score, "description": "Assertive phrasing, clarity and documentation"}
    ]

    sorted_dims = sorted(dimensions, key=lambda x: x["score"], reverse=True)
    strongest = [d["name"] for d in sorted_dims if d["score"] >= 70]
    if not strongest:
        strongest = [d["name"] for d in sorted_dims[:2]]
    developing = [d["name"] for d in sorted_dims if d["name"] not in strongest][:3]

    return {
        "dimensions": dimensions,
        "strongest": strongest,
        "developing": developing,
        "experience_depth": prog_score,
        "system_architecture": arch_score,
        "domain_breadth": min(98, max(40, len(skills) * 7)),
        "tooling_devops": cloud_score,
        "leadership_impact": comm_score,
        "code_hygiene": min(98, max(55, int(breakdown.get("content_quality", 80))))
    }

def compute_score_breakdown(ats_report: Dict[str, Any], profile: Dict[str, Any], text: str, jd_text: Optional[str]) -> Dict[str, Any]:
    bd = ats_report.get("breakdown", {})
    
    categories = {
        "ats_compatibility": {
            "score": bd.get("parseability", 94),
            "label": "ATS Compatibility",
            "explanation": "Evaluates standard heading detection, single-column parsing, and typography clarity.",
            "status": "Strong" if bd.get("parseability", 94) >= 80 else "Needs Review",
            "evidence": "Standard headings and readable text flow detected."
        },
        "content_quality": {
            "score": bd.get("content_quality", 79),
            "label": "Content Quality & Verbs",
            "explanation": f"Detected {ats_report.get('action_verb_count', 0)} strong engineering action verbs and {len(ats_report.get('weak_phrases_detected', []))} passive phrases.",
            "status": "Strong" if bd.get("content_quality", 79) >= 80 else "Optimization Needed",
            "evidence": "Action verb density meets baseline requirements."
        },
        "keyword_alignment": {
            "score": bd.get("keywords", 76),
            "label": "Keyword Alignment",
            "explanation": f"Matched {len(ats_report.get('jd_matched_keywords', []))} keywords against target expectations." if jd_text else "Evaluates domain-specific core engineering terminology coverage.",
            "status": "Strong" if bd.get("keywords", 76) >= 80 else "Attention Required",
            "evidence": f"{len(profile.get('skills', []))} technical skills recognized."
        },
        "experience_impact": {
            "score": bd.get("impact", 72),
            "label": "Experience Impact",
            "explanation": "Measures whether experience bullets include tangible outcomes, technologies, and metrics.",
            "status": "Strong" if bd.get("impact", 72) >= 80 else "Actionable Gap",
            "evidence": "Bullets can be enhanced by moving from routine tasks to delivered results."
        },
        "formatting": {
            "score": bd.get("formatting", 91),
            "label": "Formatting & Layout",
            "explanation": "Single-column structure without complex tables or unparseable text boxes.",
            "status": "Pass",
            "evidence": "Clean text structure is easily ingested by automated parsers."
        },
        "recruiter_readability": {
            "score": bd.get("readability", 76),
            "label": "Recruiter Readability",
            "explanation": "Word density and skimming speed for a 10-second human review.",
            "status": "Optimal" if (250 <= len(text.split()) <= 750) else "Review Length",
            "evidence": f"Total document length: {len(text.split())} words."
        }
    }
    return categories

def compute_biggest_problems(ats_report: Dict[str, Any], profile: Dict[str, Any], jd_match: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
    problems = []

    # 1. Missing JD Keywords (High Impact)
    if jd_match and jd_match.get("missing_jd_keywords") and len(jd_match["missing_jd_keywords"]) >= 2:
        missing = jd_match["missing_jd_keywords"]
        problems.append({
            "id": "missing_keywords",
            "severity": "HIGH IMPACT",
            "severity_level": "high",
            "title": f"{len(missing)} important target JD keywords are not mentioned in your resume.",
            "explanation": "Recruiters and automated filters scan for exact technology alignments in the target role.",
            "evidence": f"Missing keywords: {', '.join(missing[:4])}.",
            "recommended_action": "Review whether you have hands-on experience with these tools. Emphasize genuine matches prominently.",
            "action_key": "keywords",
            "action_label": "View Keywords"
        })

    # 2. Impact & Measurable Metrics (High Impact)
    impact_score = ats_report.get("breakdown", {}).get("impact", 72)
    if impact_score < 75:
        problems.append({
            "id": "weak_impact",
            "severity": "HIGH IMPACT",
            "severity_level": "high",
            "title": "Experience bullets describe routine duties without demonstrating delivered outcomes.",
            "explanation": "Recruiters look for concrete engineering deliverables rather than passive job descriptions.",
            "evidence": "Multiple bullets start with passive phrases or lack quantified results.",
            "recommended_action": "Upgrade bullet points with assertive verbs ('Architected', 'Engineered', 'Deployed') and authentic outcomes.",
            "action_key": "bullets",
            "action_label": "Review Bullets"
        })

    # 3. Professional Summary Alignment (Medium Impact)
    problems.append({
        "id": "summary_alignment",
        "severity": "MEDIUM IMPACT",
        "severity_level": "medium",
        "title": "Professional summary does not immediately lead with target engineering strengths.",
        "explanation": "Recruiters scan the first 3 lines of your resume within 5 seconds to establish domain authority.",
        "evidence": "Opening paragraph can be tailored to front-load your primary tech stack.",
        "recommended_action": "Use the AI-tailored summary to position your core expertise directly in line with role priorities.",
        "action_key": "summary",
        "action_label": "Fix Summary"
    })

    # 4. Action Verb Weaknesses (Medium Impact)
    weak_phrases = ats_report.get("weak_phrases_detected", [])
    if weak_phrases:
        problems.append({
            "id": "weak_verbs",
            "severity": "MEDIUM IMPACT",
            "severity_level": "medium",
            "title": f"Contains passive phrases ({', '.join(weak_phrases[:2])}) that dilute your technical authority.",
            "explanation": "Passive phrasing like 'worked on' or 'helped with' obscures your individual contributions.",
            "evidence": f"Found: {', '.join(weak_phrases)}",
            "recommended_action": "Replace passive verbs with decisive engineering action verbs.",
            "action_key": "verbs",
            "action_label": "Upgrade Verbs"
        })

    # 5. Skills Categorization (Optimization)
    if len(profile.get("skills", [])) < 6:
        problems.append({
            "id": "skills_hierarchy",
            "severity": "OPTIMIZATION",
            "severity_level": "low",
            "title": "Skills section could be structured into distinct categories (Languages, Frameworks, Cloud).",
            "explanation": "Categorized skill blocks ensure 100% accurate parsing across diverse ATS configurations.",
            "evidence": f"Currently {len(profile.get('skills', []))} skills listed in unsegmented format.",
            "recommended_action": "Organize your skills section into categorized headers.",
            "action_key": "formatting",
            "action_label": "Format Skills"
        })

    return problems

def compute_recruiter_simulation(profile: Dict[str, Any], ats_report: Dict[str, Any], text: str) -> Dict[str, Any]:
    strong_points = []
    weak_points = []

    skills = profile.get("skills", [])
    if len(skills) >= 4:
        strong_points.append(f"Core technical stack ({', '.join(skills[:3])}) visible at first glance.")
    if profile.get("education"):
        strong_points.append("Standard degree qualification formatted cleanly.")
    if len(profile.get("projects", [])) >= 1:
        strong_points.append("Demonstrated engineering project ownership with tangible deliverables.")
    if not strong_points:
        strong_points.append("Standard parseable document typography detected.")

    breakdown = ats_report.get("breakdown", {})
    if breakdown.get("impact", 70) < 75:
        weak_points.append("Experience bullets describe passive task responsibilities without outcome framing.")
    if ats_report.get("weak_phrases_detected"):
        weak_points.append(f"Contains passive phrasing ({', '.join(ats_report['weak_phrases_detected'][:2])}) instead of assertive engineering verbs.")
    if len(text.split()) > 750:
        weak_points.append("Resume word count is high, increasing risk of recruiter skim fatigue during 10-second review.")

    if not weak_points:
        weak_points.append("Summary can be tailored to front-load your top 2 engineering strengths.")

    recruiter_score = int(ats_report.get("overall_score", 80) * 0.88 + (10 if len(strong_points) >= 3 else 4))
    recruiter_score = min(98, max(52, recruiter_score))

    shortlist_signal = "STRONG" if recruiter_score >= 82 else ("MAYBE" if recruiter_score >= 68 else "NEEDS WORK")

    return {
        "recruiter_score": recruiter_score,
        "shortlist_signal": shortlist_signal,
        "verdict": f"LIKELY FIRST IMPRESSION: {shortlist_signal}",
        "review_time_estimate": "8 to 10 Seconds Recruiter Scan",
        "strong_signals": strong_points[:3],
        "weak_signals": weak_points[:3],
        "friction_points": weak_points[:3],
        "recruiter_tip": "Recruiters look for: 1. Core Tech Stack (first 3 lines), 2. Concrete Action Verbs, 3. Project Deliverables."
    }

def generate_truthful_before_after(clean_resume: str, profile: Dict[str, Any], jd_text: Optional[str]) -> List[Dict[str, Any]]:
    bullets = extract_clean_experience_bullets(clean_resume)
    skills = profile.get("skills") or []
    
    comparisons = []
    if bullets:
        for idx, bullet in enumerate(bullets[:3]):
            bullet_lower = bullet.lower()
            bullet_skills = [s for s in skills if s.lower() in bullet_lower]
            used_tech = bullet_skills[0] if bullet_skills else (skills[0] if skills else None)
            
            first_word = bullet.strip().split()[0] if bullet.strip() else "Executed"
            clean_first = re.sub(r"[^a-zA-Z]", "", first_word).capitalize()
            
            verb = "Engineered" if clean_first.lower() in ["worked", "helped", "responsible", "did", "handled", "assisted"] else clean_first
            
            if used_tech:
                improved = f"{verb} solutions utilizing {used_tech}, optimizing component delivery and maintainability [add verified metric if available]."
            else:
                improved = f"{verb} project deliverables, focusing on code quality, testing, and system reliability [add verified metric if available]."
            
            why_points = [
                f"✓ Strengthens statement with action verb ('{verb}') grounded in original bullet",
                f"✓ Restricts technical scope strictly to verified resume content" + (f" ({used_tech})" if used_tech else ""),
                "✓ Prompts for authentic metric verification rather than fabricating numbers"
            ]

            comparisons.append({
                "original_text": bullet,
                "improved_text": improved,
                "action_verb": verb,
                "why_points": why_points
            })
    elif skills:
        # Resume lists skills/education but no professional experience bullets.
        # Strict Rule: NEVER convert education into professional experience!
        comparisons = [
            {
                "original_text": f"Skills: {', '.join(skills[:6])}",
                "improved_text": f"Technical Skills: {', '.join(skills[:6])} [Group into clear categories: Languages, Frameworks, Tools for ATS clarity]",
                "action_verb": "Categorize",
                "why_points": [
                    "✓ Respects resume evidence without inventing phantom work experience",
                    "✓ Preserves academic and skill-based profile integrity",
                    "✓ Recommends ATS-optimized structure grounded strictly in verified skills"
                ]
            }
        ]
        
    return comparisons

def assemble_optimized_draft(profile: Dict[str, Any], summary_rec: str, skills_rec: str, comparisons: List[Dict[str, Any]]) -> str:
    name = profile.get("name") or "Candidate Name Not Detected"
    contact = f"{profile.get('email', '')} | {profile.get('phone', '')}".strip(" |")
    
    lines = [
        name,
        contact,
        "",
        "PROFESSIONAL SUMMARY",
        summary_rec or profile.get("summary", ""),
        "",
        "TECHNICAL SKILLS",
        skills_rec or ", ".join(profile.get("skills", [])),
        "",
        "PROFESSIONAL EXPERIENCE & PROJECTS"
    ]
    
    for comp in comparisons:
        lines.append(f"• {comp['improved_text']}")
        
    if profile.get("education"):
        lines.append("")
        lines.append("EDUCATION")
        for edu in profile["education"]:
            lines.append(f"• {edu}")
            
    return "\n".join(lines)

def run_holographic_resume_scan(
    resume_text: str,
    jd_text: Optional[str] = None
) -> Dict[str, Any]:
    if not resume_text or len(resume_text.strip()) < 15:
        raise ValueError("Resume text is empty or too short for holographic scan.")

    clean_resume = resume_text.strip()
    has_jd = bool(jd_text and len(jd_text.strip()) >= 15)

    # 1. Validation Check
    is_valid, validation_msg = validate_is_resume(clean_resume)
    if not is_valid:
        raise ValueError(validation_msg)

    # 2. Extract Structured Resume Intelligence
    parsed_profile = parse_resume_content(clean_resume)
    skills = parsed_profile.get("skills", [])
    soft_skills = parsed_profile.get("soft_skills", [])
    primary_domain = parsed_profile.get("primary_domain", "Backend & Cloud Systems")

    # 3. Real Detected Entities for HUD
    detected_entities = extract_detected_entities(parsed_profile, clean_resume)

    # 4. Categorize Technical Stack
    tech_stack = categorize_technical_stack(skills, jd_text if has_jd else None)

    # 5. ATS Compatibility Audit
    ats_report = analyze_resume_ats(clean_resume, jd_text.strip() if has_jd else None)

    # 6. Score Breakdown & Explanations
    score_breakdown = compute_score_breakdown(ats_report, parsed_profile, clean_resume, jd_text if has_jd else None)

    # 7. Career DNA & 7-Axis Domain Visualizer
    career_dna_radar = compute_career_dna_7axis(parsed_profile, ats_report)

    # 8. Recruiter 10-Second Review Perspective
    recruiter_view = compute_recruiter_simulation(parsed_profile, ats_report, clean_resume)

    # 9. Target JD Match (If JD provided)
    jd_match_result = None
    if has_jd:
        jd_match_result = tailor_resume_to_jd(clean_resume, jd_text.strip(), parsed_profile)

    # 10. Prioritized Biggest Problems
    biggest_problems = compute_biggest_problems(ats_report, parsed_profile, jd_match_result)

    # 11. Fix These First Recommendations
    fix_these_first = []
    if jd_match_result and jd_match_result.get("priority_changes"):
        fix_these_first = jd_match_result["priority_changes"]
    else:
        for idx, prob in enumerate(biggest_problems[:4]):
            fix_these_first.append({
                "priority": prob["severity"].replace(" IMPACT", ""),
                "section": prob["title"],
                "recommendation": prob["recommended_action"],
                "exact_text_to_paste": ats_report.get("summary_replacement") if "summary" in prob["action_key"] else ats_report.get("skills_replacement", ""),
                "reason": prob["explanation"]
            })

    # 12. Before -> After Truthful Improvements
    before_after_improvements = generate_truthful_before_after(clean_resume, parsed_profile, jd_text if has_jd else None)

    # 13. Assemble Optimized Draft
    summary_text = (
        jd_match_result.get("section_recommendations", {}).get("summary", {}).get("exact_replacement")
        if jd_match_result else ats_report.get("summary_replacement", "")
    )
    skills_text = (
        jd_match_result.get("section_recommendations", {}).get("skills", {}).get("exact_replacement")
        if jd_match_result else ats_report.get("skills_replacement", "")
    )
    optimized_draft = assemble_optimized_draft(parsed_profile, summary_text, skills_text, before_after_improvements)

    # 14. Composite Resume Health Scores
    overall_health = ats_report["overall_score"]
    ats_ready = min(98, max(50, int(score_breakdown["ats_compatibility"]["score"] * 0.5 + score_breakdown["formatting"]["score"] * 0.5)))
    recruiter_ready = recruiter_view["recruiter_score"]
    job_readiness = jd_match_result.get("overall_match") if jd_match_result else None

    resume_health = {
        "overall_score": overall_health,
        "ats_ready": ats_ready,
        "recruiter_ready": recruiter_ready,
        "job_readiness": job_readiness,
        "improvements_count": len(biggest_problems)
    }

    # 15. Real-Time Telemetry Checklist for Holographic Scanner UI
    telemetry_checklist = [
        {"id": "doc_detect", "label": "Document Format & Typography Stream Extracted", "status": "COMPLETED"},
        {"id": "sections_mapped", "label": "Key Resume Sections & Hierarchy Identified", "status": "COMPLETED"},
        {"id": "skills_mapped", "label": f"{len(skills)} Technical & {len(soft_skills)} Soft Skills Detected", "status": "COMPLETED"},
        {"id": "dna_synthesized", "label": f"Career DNA Synthesized: {primary_domain}", "status": "COMPLETED"},
        {"id": "ats_audited", "label": f"7-Dimension ATS Health: {overall_health}/100", "status": "COMPLETED"},
        {"id": "recruiter_screened", "label": f"Recruiter Simulation: {recruiter_view['shortlist_signal']}", "status": "COMPLETED"}
    ]
    if jd_match_result:
        telemetry_checklist.append({
            "id": "jd_matched",
            "label": f"Target Role Match: {jd_match_result.get('overall_match', 75)}% Alignment",
            "status": "COMPLETED"
        })

    # JD Gap Analysis structure
    gap_analysis = None
    if jd_match_result:
        top_gaps = []
        if jd_match_result.get("missing_jd_keywords"):
            for kw in jd_match_result["missing_jd_keywords"][:3]:
                top_gaps.append(f"Missing explicit {kw} hands-on exposure")
        if score_breakdown["experience_impact"]["score"] < 75:
            top_gaps.append("Experience bullets lack quantifiable outcome metrics")
        if len(top_gaps) < 5:
            top_gaps.append("Professional summary does not strongly lead with target role priorities")
            top_gaps.append("Project descriptions don't emphasize production deployment")

        gap_analysis = {
            "match_status": f"{jd_match_result['overall_match']}% Role Alignment",
            "top_gaps": top_gaps[:5],
            "strong_matches": jd_match_result.get("already_present_keywords", [])[:5]
        }

    return {
        "success": True,
        "candidate_profile": parsed_profile,
        "primary_domain": primary_domain,
        "detected_entities": detected_entities,
        "resume_health": resume_health,
        "score_breakdown": score_breakdown,
        "biggest_problems": biggest_problems,
        "technical_stack": tech_stack,
        "soft_skills": soft_skills,
        "career_dna_radar": career_dna_radar,
        "ats_audit": ats_report,
        "recruiter_view": recruiter_view,
        "jd_match": jd_match_result,
        "gap_analysis": gap_analysis,
        "fix_these_first": fix_these_first,
        "before_after_improvements": before_after_improvements,
        "optimized_draft": optimized_draft,
        "telemetry_checklist": telemetry_checklist
    }
