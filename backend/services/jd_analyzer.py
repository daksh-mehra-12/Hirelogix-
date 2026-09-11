import re
import logging
from typing import Dict, Any, Tuple
from backend.services.matcher import extract_tech_keywords_from_text
from backend.services.gemini_service import gemini_service

logger = logging.getLogger(__name__)

DOMAIN_KEYWORDS = [
    "REST APIs", "Microservices", "System Design", "Distributed Systems", "CI/CD",
    "Agile", "Scrum", "Unit Testing", "Test Automation", "Clean Architecture",
    "High Throughput", "Low Latency", "Database Optimization", "Cloud Computing",
    "Security", "OAuth", "JWT", "Containerization", "ETL", "Machine Learning",
    "Deep Learning", "Prompt Engineering", "LLM", "Data Pipeline", "Full Stack",
    "Frontend Architecture", "Backend Architecture", "DevOps", "Kubernetes", "Docker"
]

def validate_is_job_description(jd_text: str) -> Tuple[bool, str]:
    if not jd_text or len(jd_text.strip()) < 20:
        return False, "This doesn't appear to be a valid job description. Please provide a job posting that includes role requirements, skills, or responsibilities."

    lower_jd = jd_text.lower()

    # Rejection of clear non-JD documents (invoices, receipts, etc.)
    non_jd_markers = [
        r"\b(?:tax\s+)?invoice\b", r"\bbill\s+to\b", r"\btotal\s+amount\b", r"\bsubtotal\b",
        r"\bgst(?:in)?\b", r"\breceipt\b", r"\bpatient\b", r"\bprescription\b"
    ]
    if any(re.search(p, lower_jd) for p in non_jd_markers):
        return False, "This doesn't appear to be a valid job description."

    has_jd_keywords = bool(re.search(
        r"\b(?:requirements?|qualifications?|responsibilities|duties|job\s+description|about\s+the\s+role|role\s+overview|what\s+you(?:'ll|\s+will)\s+do|what\s+we(?:'re|\s+are)\s+looking\s+for|must\s+have|nice\s+to\s+have|skills\s+required|eligibility|who\s+you\s+are|we\s+are\s+hiring|job\s+summary|position\s+overview|we\s+are\s+seeking|looking\s+for\s+a)\b",
        lower_jd
    ))

    has_role_indicators = bool(re.search(
        r"\b(?:developer|engineer|manager|architect|designer|analyst|specialist|lead|consultant|full\s*stack|backend|frontend|devops|scientist|administrator|intern)\b",
        lower_jd
    ))

    tech_skills = extract_tech_keywords_from_text(jd_text)
    has_tech_skills = len(tech_skills) >= 1
    has_experience_req = bool(re.search(r"\b(?:\d+\+?\s*(?:years?|yrs?)|experience\s+(?:with|in)|bachelor|degree|hands-on)\b", lower_jd))

    if (has_jd_keywords and (has_role_indicators or has_tech_skills or has_experience_req)) or (has_role_indicators and (has_tech_skills or has_experience_req)):
        return True, "Valid job description detected."

    return False, "This doesn't appear to be a valid job description. Please provide a job posting that includes role requirements, skills, or responsibilities."

def extract_jd_requirements(jd_text: str) -> Dict[str, Any]:
    is_valid, err_msg = validate_is_job_description(jd_text)
    if not is_valid:
        raise ValueError(err_msg)

    clean_text = jd_text.strip()

    # 1. Try Structured Gemini Extraction if available
    if gemini_service.is_available:
        prompt = f"""
You are an expert ATS recruitment parsing engine. Analyze this Job Description (JD).
Extract core requirements and return ONLY a valid JSON object with the following structure:
{{
  "role_title": "string (Job Title)",
  "company_name": "string (Company Name or 'Enterprise')",
  "required_skills": ["list of strict required technical and soft skills"],
  "preferred_skills": ["list of nice-to-have skills"],
  "experience_years": 2,
  "education_requirements": ["e.g. Bachelor's in CS or equivalent"],
  "domain_keywords": ["list of important industry keywords, frameworks, methodologies"],
  "core_responsibilities": ["2-4 concise bullets summarizing main duties"]
}}

JOB DESCRIPTION:
{clean_text[:4000]}
"""
        ai_data = gemini_service.generate_json(prompt)
        if ai_data and isinstance(ai_data, dict) and "required_skills" in ai_data:
            return {
                "role_title": ai_data.get("role_title") or "Software Engineer",
                "company_name": ai_data.get("company_name") or "Company not specified",
                "required_skills": ai_data.get("required_skills") or ["Software Engineering"],
                "preferred_skills": ai_data.get("preferred_skills") or [],
                "experience_years": int(ai_data.get("experience_years") or 0),
                "education_requirements": ai_data.get("education_requirements") or [],
                "domain_keywords": ai_data.get("domain_keywords") or [],
                "core_responsibilities": ai_data.get("core_responsibilities") or []
            }

    # 2. Deterministic Extraction Fallback
    extracted_tech = extract_tech_keywords_from_text(clean_text)
    if not extracted_tech:
        extracted_tech = []

    # Extract additional domain keywords
    domain_found = []
    lower_jd = clean_text.lower()
    for kw in DOMAIN_KEYWORDS:
        pattern = r"\b" + re.escape(kw.lower()) + r"\b"
        if re.search(pattern, lower_jd) and kw not in extracted_tech:
            domain_found.append(kw)

    # Heuristic experience year detection
    exp_match = re.search(r"(\d+)\+?\s*(?:-\s*\d+)?\s*(?:years?|yrs?)(?:\s+of)?\s+experience", clean_text, re.IGNORECASE)
    exp_years = int(exp_match.group(1)) if exp_match else None

    # Role detection heuristic (first line or common prefix)
    first_lines = [l.strip() for l in clean_text.split("\n") if l.strip()]
    role_title = first_lines[0] if first_lines and len(first_lines[0]) < 60 else "Software Engineer"

    # Responsibilities extraction heuristic
    resp_bullets = []
    for line in clean_text.split("\n"):
        line_clean = line.strip().lstrip("•-*").strip()
        if len(line_clean) > 20 and any(line_clean.lower().startswith(v) for v in ["design", "build", "develop", "maintain", "collaborate", "lead", "architect", "create"]):
            resp_bullets.append(line_clean)
            if len(resp_bullets) >= 4:
                break

    # Company detection heuristic (e.g. Company: Name or at Name)
    comp_match = re.search(r"(?:company|organization)\s*[:\-]\s*([A-Za-z0-9\s&.,]+)", clean_text, re.IGNORECASE)
    detected_company = "Company not specified"
    if comp_match:
        c_cand = comp_match.group(1).split("\n")[0].strip()
        if 2 < len(c_cand) < 60:
            detected_company = c_cand

    return {
        "role_title": role_title,
        "company_name": detected_company,
        "required_skills": extracted_tech[:10],
        "preferred_skills": extracted_tech[10:15] if len(extracted_tech) > 10 else [],
        "experience_years": exp_years,
        "education_requirements": ["Bachelor's in Computer Science, Engineering, or equivalent practical experience"],
        "domain_keywords": domain_found[:8],
        "core_responsibilities": resp_bullets
    }
