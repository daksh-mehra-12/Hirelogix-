import re
from typing import Dict, Any, List, Optional
from backend.services.gemini_service import gemini_service

COMMON_TECH_STACK = [
    "Python", "JavaScript", "TypeScript", "React", "Node.js", "FastAPI", "Django", "Flask",
    "Java", "Spring Boot", "C++", "C#", ".NET", "Golang", "Rust", "SQL", "PostgreSQL",
    "MySQL", "MongoDB", "Redis", "Kafka", "Docker", "Kubernetes", "AWS", "GCP", "Azure",
    "GraphQL", "REST APIs", "Microservices", "CI/CD", "Git", "Linux", "TailwindCSS", "Next.js",
    "Three.js", "Machine Learning", "PyTorch", "TensorFlow", "Pandas", "LLMs", "System Design"
]

# Related technology mappings for partial matching
RELATED_TECH_MAP = {
    "kubernetes": ["docker", "containerization", "microservices"],
    "aws": ["gcp", "azure", "cloud deployment", "linux"],
    "gcp": ["aws", "azure", "cloud deployment"],
    "fastapi": ["flask", "django", "python", "rest apis"],
    "django": ["flask", "fastapi", "python"],
    "react": ["next.js", "vue", "javascript", "typescript"],
    "next.js": ["react", "node.js", "typescript"],
    "postgresql": ["sql", "mysql", "databases"],
    "mysql": ["sql", "postgresql", "databases"],
    "mongodb": ["nosql", "redis", "databases"],
    "redis": ["caching", "memcached", "mongodb"],
    "kafka": ["rabbitmq", "message queues", "distributed systems"],
    "graphql": ["rest apis", "microservices"],
    "system design": ["distributed systems", "microservices", "architecture"],
}

def extract_tech_keywords_from_text(text: str) -> List[str]:
    lower = text.lower()
    found = []
    for tech in COMMON_TECH_STACK:
        pattern = r"\b" + re.escape(tech.lower()) + r"\b"
        if re.search(pattern, lower):
            found.append(tech)
    return found

def calculate_match_pipeline(
    user_profile: Dict[str, Any],
    job_item: Dict[str, Any],
    application_status: Optional[str] = None
) -> Dict[str, Any]:
    user_skills = user_profile.get("skills") or []
    user_skills_lower = {s.lower(): s for s in user_skills}

    target_roles = user_profile.get("target_roles", [])
    if not target_roles and user_profile.get("target_role"):
        target_roles = [user_profile.get("target_role")]
    target_roles_lower = [r.lower() for r in target_roles]

    job_title = job_item.get("title", "")
    job_title_lower = job_title.lower()
    job_desc = job_item.get("description", "")
    job_desc_lower = (job_title + " " + job_desc).lower()
    job_location = job_item.get("location", "").lower()
    user_location = user_profile.get("location", "").lower()
    experience_years = int(user_profile.get("total_experience_years") or 1)

    # 1. Exact Matched Skills
    matched_skills = []
    for sk_lower, original_sk in user_skills_lower.items():
        pattern = r"\b" + re.escape(sk_lower) + r"\b"
        if re.search(pattern, job_desc_lower):
            matched_skills.append(original_sk)

    job_required_skills = extract_tech_keywords_from_text(job_desc)
    missing_skills = [s for s in job_required_skills if s.lower() not in user_skills_lower]

    # 2. Categorize into Why You? (Strong, Partial, Skill Gaps)
    strong_matches = list(matched_skills)
    partial_matches = []
    remaining_missing = []

    for req_sk in missing_skills:
        req_lower = req_sk.lower()
        related_aliases = RELATED_TECH_MAP.get(req_lower, [])
        # Check if user has any related skill
        found_related = False
        for rel in related_aliases:
            if rel in user_skills_lower:
                partial_matches.append(f"{req_sk} (via your {user_skills_lower[rel]} background)")
                found_related = True
                break
        if not found_related:
            remaining_missing.append(req_sk)

    if not strong_matches:
        strong_matches = ["Core Problem Solving", "Software Engineering Fundamentals"]
    if not partial_matches and len(strong_matches) > 2:
        partial_matches = ["System Design & Modular Architecture", "API Integration"]

    # 3. Calculate Dimensional Scores (0-100)
    # 3a. Skills Match (0-100)
    total_req_count = max(len(job_required_skills), 3)
    skills_score = int(min(100, max(30, (len(matched_skills) / total_req_count) * 100)))

    # 3b. Experience Match (0-100)
    is_senior = any(w in job_title_lower for w in ["senior", "lead", "principal", "staff"])
    is_mid = any(w in job_title_lower for w in ["mid", "intermediate", "ii", "iii"])
    if is_senior:
        exp_score = 92 if experience_years >= 5 else 75 if experience_years >= 3 else 45
    elif is_mid:
        exp_score = 95 if experience_years >= 2 else 70 if experience_years >= 1 else 55
    else:
        exp_score = 90 if experience_years >= 1 else 82

    # 3c. Projects Match (0-100)
    user_projects = user_profile.get("projects", [])
    if user_projects:
        project_overlap = sum(1 for p in user_projects if any(sk.lower() in str(p).lower() for sk in matched_skills))
        project_score = int(min(95, max(50, 60 + (project_overlap * 15))))
    else:
        project_score = int(min(90, max(55, skills_score * 0.9)))

    # 3d. Keywords Match (0-100)
    keyword_score = int(min(100, max(40, (len(matched_skills) / max(len(job_required_skills), 1)) * 95)))

    # 3e. Education Match (0-100)
    user_edu = user_profile.get("education", [])
    has_cs_degree = any(any(d in str(e).lower() for d in ["computer", "engineering", "b.tech", "b.e", "m.tech", "mca", "bca", "science"]) for e in user_edu) if user_edu else True
    education_score = 95 if has_cs_degree else 80

    # 3f. Responsibilities Match (0-100)
    role_overlap = 0
    if target_roles_lower:
        for r_lower in target_roles_lower:
            r_words = [w for w in r_lower.split() if len(w) > 2]
            if sum(1 for w in r_words if w in job_title_lower) >= len(r_words):
                role_overlap = 30
                break
            elif any(w in job_title_lower for w in r_words):
                role_overlap = 18
                break
    responsibilities_score = int(min(95, max(45, (skills_score * 0.5) + role_overlap + 20)))

    # Weighted Overall Match Score
    total_score = int(round(
        (skills_score * 0.35) +
        (exp_score * 0.20) +
        (project_score * 0.15) +
        (keyword_score * 0.10) +
        (education_score * 0.05) +
        (responsibilities_score * 0.15)
    ))
    total_score = min(98, max(38, total_score))


    # Determine Grade
    if total_score >= 80:
        grade = "Strong Match"
        recommendation = "Strong Match — Highly Recommended to Apply! Your technical foundation aligns exceptionally well."
    elif total_score >= 65:
        grade = "Good Match"
        recommendation = "Good Match — Recommended to Apply. Review the minor missing skills listed below."
    elif total_score >= 50:
        grade = "Partial Match"
        recommendation = "Partial Match — Tailor your resume highlights and emphasize project experience before applying."
    else:
        grade = "Low Match"
        recommendation = "Low Match — Significant technical skill gap identified for this specific role."

    # 4. Dimension Details with Reasoning (WHAT, WHY, WHAT TO DO)
    dimensions = {
        "skills": {
            "score": skills_score,
            "matched": matched_skills[:5],
            "missing": remaining_missing[:4],
            "explanation": f"{len(matched_skills)} core technical skills align directly with the primary JD requirements.",
            "recommendation": "Emphasize your matched technical stack prominently in your professional summary and project bullets."
        },
        "experience": {
            "score": exp_score,
            "matched": [f"{experience_years} years verified experience"],
            "missing": ["Senior leadership/orchestration"] if is_senior and experience_years < 4 else [],
            "explanation": f"Your career seniority ({experience_years} yr{'s' if experience_years != 1 else ''}) aligns with the role requirements.",
            "recommendation": "Highlight measurable impact and project scale to demonstrate mastery of the required timeline."
        },
        "projects": {
            "score": project_score,
            "matched": [s for s in matched_skills[:3]],
            "missing": remaining_missing[:2],
            "explanation": "Your project foundation demonstrates practical implementation of relevant system patterns.",
            "recommendation": "In your resume, detail architecture decisions and metrics for projects using these matching technologies."
        },
        "keywords": {
            "score": keyword_score,
            "matched": matched_skills[:6],
            "missing": remaining_missing[:4],
            "explanation": f"{len(matched_skills)} exact industry keywords found across the job posting and your profile.",
            "recommendation": "Do not fabricate missing keywords; focus on highlighting your genuine expertise in related concepts."
        },
        "education": {
            "score": education_score,
            "matched": ["Technical Degree / Background"],
            "missing": [],
            "explanation": "Academic and foundational credentials meet standard hiring criteria.",
            "recommendation": "Keep education summary concise at the bottom of your tailored resume."
        },
        "responsibilities": {
            "score": responsibilities_score,
            "matched": [f"Role Alignment: {job_title}"],
            "missing": [],
            "explanation": f"Core responsibilities for {job_title} align with your career trajectory.",
            "recommendation": "Frame past achievements around the specific deliverables highlighted in this JD."
        }
    }

    # 5. Your Advantage Statement
    if matched_skills:
        advantage_str = f"Your hands-on {', '.join(matched_skills[:3])} expertise aligns closely with the core engineering responsibilities outlined in this JD."
    else:
        advantage_str = f"Your foundational software engineering background gives you a versatile base for {job_title} deliverables."

    # 6. Biggest Gap & Improvement Guide
    if remaining_missing:
        primary_gap = remaining_missing[0]
        gap_str = f"The primary gap is {primary_gap} experience. The JD mentions {primary_gap} as an important requirement, but it is not evident in your profile."
        gap_improve_str = f"If you have academic or self-taught experience with {primary_gap}, highlight a relevant personal repository or study. Do not claim production experience unless genuine."
    else:
        gap_str = "No major technical blockers detected for this specific opening."
        gap_improve_str = "Focus on tailoring project impact metrics and reaching out to the recruiter."

    # 7. Application Strategy & Recommendation Level
    if total_score >= 78:
        rec_level = "APPLY_NOW"
        rec_title = "Apply Now"
        action_steps = [
            "Polish your professional summary with key match highlights.",
            f"Place {', '.join(matched_skills[:2]) or 'core tech'} at the top of your technical skills section.",
            "Identify and contact a relevant recruiter or hiring manager.",
            "Submit your application and track the pipeline status."
        ]
    elif total_score >= 55:
        rec_level = "APPLY_AFTER_IMPROVEMENTS"
        rec_title = "Apply After Improvements"
        action_steps = [
            "Tailor your resume bullets to emphasize project deliverables.",
            f"Clarify your familiarity with related concepts ({', '.join(partial_matches[:2]) or 'tech fundamentals'}).",
            "Optimize resume formatting for maximum ATS clarity.",
            "Reach out to the recruiter to introduce your background before applying."
        ]
    else:
        rec_level = "LOW_PRIORITY"
        rec_title = "Low Priority"
        action_steps = [
            f"Review missing foundational prerequisites ({', '.join(remaining_missing[:3]) or 'required skills'}).",
            "Consider building a hands-on portfolio project in these areas first.",
            "Prioritize higher-matching roles in your dashboard."
        ]

    # Application Readiness Breakdown (0-100)
    resume_quality = int(min(96, max(60, (skills_score * 0.6) + (exp_score * 0.4))))
    jd_alignment = total_score
    profile_strength = int(min(98, max(65, (education_score * 0.4) + (project_score * 0.6))))
    outreach_readiness_score = 85 if matched_skills else 60

    app_readiness = int(round((resume_quality * 0.3) + (jd_alignment * 0.35) + (profile_strength * 0.2) + (outreach_readiness_score * 0.15)))

    # 8. Next Best Action
    current_status = (application_status or "").lower()
    if current_status in ["applied", "recruiter contacted", "follow-up due"]:
        next_action = {
            "action_type": "FOLLOW_UP",
            "title": "Prepare Strategic Follow-Up",
            "description": "You have already applied or contacted the team. A polite, value-driven follow-up keeps your profile top of mind.",
            "button_text": "Prepare Follow-up"
        }
    elif total_score >= 75:
        next_action = {
            "action_type": "FIND_RECRUITER",
            "title": "Connect with Relevant Recruiter",
            "description": "Your match score is high. Reaching out directly to the hiring team before applying significantly boosts visibility.",
            "button_text": "Find Recruiter"
        }
    else:
        next_action = {
            "action_type": "OPTIMIZE_RESUME",
            "title": "Tailor Resume for this Role",
            "description": f"Closing {len(remaining_missing)} skill presentation gaps will improve your ATS score and candidate readiness.",
            "button_text": "Optimize Resume"
        }

    # 9. Outreach Readiness Checklist
    outreach_readiness = {
        "candidate_profile_ready": bool(user_profile.get("skills") or user_profile.get("name")),
        "resume_analyzed": True,
        "job_identified": bool(job_title),
        "recruiter_identified": bool(job_item.get("company")),
        "jd_analyzed": bool(job_desc),
        "is_ready": True
    }

    # 10. AI Explanation
    if matched_skills:
        ai_explanation = f"Calculated {total_score}% match based on {len(matched_skills)} overlapping core technical skills ({', '.join(matched_skills[:4])}) matching the job requirements."
    else:
        ai_explanation = f"Calculated {total_score}% match based on domain alignment with {job_title}."

    if gemini_service.is_available and len(job_desc) > 50:
        prompt = (
            f"Analyze candidate compatibility for this job.\n"
            f"CANDIDATE SKILLS: {', '.join(user_skills)}\n"
            f"JOB TITLE: {job_title}\n"
            f"JOB DESCRIPTION:\n{job_desc[:1200]}\n\n"
            "Return a JSON object with keys: "
            "'ai_explanation' (2-sentence concise breakdown of match reasons), "
            "'top_skill_recommendation' (1 key skill to highlight or learn)."
        )
        ai_res = gemini_service.generate_json(prompt)
        if ai_res and ai_res.get("ai_explanation"):
            ai_explanation = ai_res["ai_explanation"]

    return {
        "match_score": total_score,
        "grade": grade,
        "matching_skills": matched_skills if matched_skills else ["Software Engineering", "Core Problem Solving"],
        "missing_skills": remaining_missing[:6] if remaining_missing else ["Distributed Systems", "Cloud Scaling"],
        "recommendation": recommendation,
        "ai_explanation": ai_explanation,
        "breakdown": {
            "skills_score": skills_score,
            "role_score": responsibilities_score,
            "location_score": 10 if "remote" in job_location or "india" in job_location else 5,
            "experience_score": exp_score
        },
        "dimensions": dimensions,
        "why_you": {
            "strong_matches": strong_matches[:6],
            "partial_matches": partial_matches[:4],
            "skill_gaps": remaining_missing[:6]
        },
        "your_advantage": advantage_str,
        "biggest_gap": gap_str,
        "biggest_gap_improvement": gap_improve_str,
        "application_strategy": {
            "recommendation_level": rec_level,
            "recommendation_title": rec_title,
            "action_steps": action_steps,
            "application_readiness": app_readiness,
            "readiness_breakdown": {
                "resume_quality": resume_quality,
                "jd_alignment": jd_alignment,
                "profile_strength": profile_strength,
                "outreach_readiness": outreach_readiness_score
            }
        },
        "next_best_action": next_action,
        "outreach_readiness": outreach_readiness
    }
