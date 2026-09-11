import io
import re
import logging
import zipfile
import xml.etree.ElementTree as ET
from typing import Dict, Any, Tuple, List
import pypdf

try:
    import docx
except ImportError:
    docx = None

from backend.services.gemini_service import gemini_service
from backend.services.matcher import extract_tech_keywords_from_text

logger = logging.getLogger(__name__)

# Non-resume indicator patterns
NEGATIVE_DOCUMENT_PATTERNS = [
    r"\b(?:tax\s+)?invoice\b",
    r"\bbill\s+to\b",
    r"\bship\s+to\b",
    r"\btotal\s+amount(?:\s+due)?\b",
    r"\bamount\s+payable\b",
    r"\bsubtotal\b",
    r"\bgst(?:in)?\b",
    r"\btransaction\s+id\b",
    r"\border\s+number\b",
    r"\breceipt\b",
    r"\bbank\s+statement\b",
    r"\bmedical\s+report\b",
    r"\bprescription\b",
    r"\blease\s+agreement\b",
    r"\bterms\s+and\s+conditions\b",
    r"\btable\s+of\s+contents\b",
    r"\bchapter\s+\d+\b",
    r"\bisbn\b",
    r"\ball\s+rights\s+reserved\b",
    r"\bpublished\s+by\b",
    r"\bassignment\s*(?:#|\d+)?\b",
    r"\bhomework\b",
    r"\bcourse\s+syllabus\b",
    r"\bquestion\s+paper\b",
    r"\bmeeting\s+minutes\b",
    r"\bnon-disclosure\s+agreement\b",
    r"\bbalance\s+sheet\b",
    r"\bprofit\s+and\s+loss\b"
]

# Genuine Resume Section Markers
RESUME_SECTION_PATTERNS = [
    (r"\b(?:work\s+)?experience\b", "Experience"),
    (r"\bemployment(?:\s+history)?\b", "Experience"),
    (r"\beducation\b", "Education"),
    (r"\bacademic\s+(?:background|history|qualifications)\b", "Education"),
    (r"\b(?:technical\s+)?skills\b", "Skills"),
    (r"\bcore\s+competencies\b", "Skills"),
    (r"\b(?:key\s+)?projects\b", "Projects"),
    (r"\b(?:professional\s+)?summary\b", "Summary"),
    (r"\b(?:career\s+)?objective\b", "Summary"),
    (r"\bcertifications?\b", "Certifications"),
    (r"\bachievements?\b", "Achievements"),
    (r"\bcurriculum\s+vitae\b", "CV_Marker"),
    (r"\bresume\b", "Resume_Marker")
]

SOFT_SKILLS_CATALOG = [
    "Communication", "Leadership", "Teamwork", "Problem Solving",
    "Critical Thinking", "Agile Collaboration", "Mentorship",
    "Stakeholder Management", "Time Management", "Adaptability",
    "Cross-functional Leadership", "Code Review", "System Design"
]

DOMAINS_MAP = {
    "AI & Machine Learning": ["pytorch", "tensorflow", "llm", "langchain", "nlp", "computer vision", "machine learning", "deep learning", "transformers", "opencv"],
    "Full-Stack Web Development": ["react", "next.js", "typescript", "javascript", "vue", "angular", "node.js", "express", "tailwind", "html", "css"],
    "Backend & Cloud Systems": ["fastapi", "django", "flask", "python", "go", "golang", "java", "spring boot", "postgresql", "redis", "docker", "microservices", "rest api"],
    "Data Engineering & Analytics": ["sql", "spark", "kafka", "pandas", "airflow", "snowflake", "bigquery", "etl", "data warehouse"],
    "DevOps & Infrastructure": ["kubernetes", "terraform", "aws", "gcp", "azure", "ci/cd", "github actions", "linux", "nginx"]
}

def normalize_resume_text(text: str) -> str:
    """
    Normalizes spaced-out characters produced by PDF font renderers (e.g. 'A I & D a t a' -> 'AI & Data').
    Cleans up extra whitespace and standardizes common symbols.
    """
    if not text:
        return ""
    
    # 1. Collapse sequences of single characters separated by spaces (e.g. "u n d e r g r a d u a t e")
    # Matches words like "p a s s i o n a t e" -> "passionate"
    text = re.sub(r'(?<=\b[a-zA-Z])\s+(?=[a-zA-Z]\b)', '', text)

    # 2. Normalize whitespace
    text = re.sub(r'[ \t]+', ' ', text)
    return text.strip()

def extract_clean_experience_bullets(resume_text: str) -> List[str]:
    """
    Extracts strictly project/experience accomplishment lines from resume text.
    Carefully filters out contact details (phone, email, links), degrees,
    pure objectives, headings, and skill lists.
    """
    norm_text = normalize_resume_text(resume_text)
    raw_lines = [l.strip().lstrip("•-*").strip() for l in norm_text.split("\n") if l.strip()]

    valid_bullets = []
    for line in raw_lines:
        clean_l = line.strip()
        lower_l = clean_l.lower()

        # Length check
        if len(clean_l) < 20 or len(clean_l) > 350:
            continue

        # Filter out contact info
        if re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", clean_l):
            continue
        if re.search(r"(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}", clean_l) or "+91" in clean_l or re.search(r"\b\d{10}\b", clean_l):
            continue
        if any(x in lower_l for x in ["📞", "📧", "🔗", "📱", "✉", "linkedin", "github", "portfolio", "leetcode", "hackerrank", "http:", "https:", "www."]):
            continue

        # Filter out pure headings and section titles
        if any(lower_l.startswith(h) for h in ["summary", "professional summary", "career objective", "skills", "technical skills", "education", "projects", "experience", "work experience", "certifications", "achievements", "interests", "hobbies", "contact"]):
            continue

        # Filter out pure degrees / education entries
        if re.search(r"\b(?:b\.?tech|b\.?e\.?|b\.?sc|mca|bca|m\.?tech|degree|university|college|school|institute|cgpa|gpa|percentage|higher secondary|cbse|icse)\b", lower_l):
            continue

        # Filter out pure intro summaries / objectives
        if any(lower_l.startswith(w) for w in ["undergraduate", "passionate", "seeking", "aspiring", "looking for", "fresher looking", "motivated student", "enthusiastic", "curious about"]):
            continue

        # Filter out pure skill listing lines (e.g. "Python, SQL, React, Docker")
        if re.match(r"^[a-zA-Z0-9\s,\+\#\.\/]+$", clean_l) and clean_l.count(",") >= 3 and not any(v in lower_l for v in ["built", "developed", "using", "created", "designed", "implemented", "deployed"]):
            continue

        valid_bullets.append(clean_l)

    return valid_bullets

def extract_text_from_pdf_bytes(pdf_bytes: bytes) -> str:
    try:
        reader = pypdf.PdfReader(io.BytesIO(pdf_bytes))
        text = ""
        total_pages = len(reader.pages)
        for page in reader.pages:
            t = page.extract_text()
            if t:
                text += t + "\n"
        norm = normalize_resume_text(text)
        if total_pages > 0 and (not norm or len(norm.strip()) < 15):
            raise ValueError(
                "This PDF doesn't contain readable resume text. "
                "Please ensure the file contains selectable text and is not an image-only or scanned document."
            )
        return norm
    except ValueError:
        raise
    except Exception as e:
        logger.error(f"Failed to extract text from PDF: {e}")
        return ""

def extract_text_from_docx_bytes(docx_bytes: bytes) -> str:
    try:
        if docx:
            doc = docx.Document(io.BytesIO(docx_bytes))
            full_text = []
            for para in doc.paragraphs:
                if para.text.strip():
                    full_text.append(para.text)
            for table in doc.tables:
                for row in table.rows:
                    row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    if row_text:
                        full_text.append(row_text)
            return normalize_resume_text("\n".join(full_text))
    except Exception as e:
        logger.warning(f"python-docx extraction failed, trying raw XML parser: {e}")

    try:
        # Fallback to standard library zipfile XML extraction
        with zipfile.ZipFile(io.BytesIO(docx_bytes)) as z:
            xml_content = z.read("word/document.xml")
            tree = ET.fromstring(xml_content)
            namespaces = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
            paragraphs = []
            for p in tree.iterfind('.//w:p', namespaces):
                texts = [node.text for node in p.iterfind('.//w:t', namespaces) if node.text]
                if texts:
                    paragraphs.append(''.join(texts))
            return normalize_resume_text("\n".join(paragraphs))
    except Exception as e:
        logger.error(f"Failed to extract text from DOCX: {e}")
        return ""

def extract_text_from_file_bytes(file_bytes: bytes, filename: str = "") -> str:
    lower_fn = filename.lower()
    if lower_fn.endswith(".docx"):
        extracted = extract_text_from_docx_bytes(file_bytes)
        if not extracted or len(extracted.strip()) < 15:
            raise ValueError(
                "Unable to read this resume. Possible reasons include a corrupted file, "
                "unsupported document structure, or extraction failure."
            )
        return extracted
    elif lower_fn.endswith(".txt"):
        return normalize_resume_text(file_bytes.decode("utf-8", errors="ignore"))
    # Default to PDF
    return extract_text_from_pdf_bytes(file_bytes)

def validate_is_resume(text: str) -> Tuple[bool, str]:
    if not text or len(text.strip()) < 20:
        return False, "That document doesn't appear to be a resume. Upload a resume in PDF or DOCX format, or paste your resume text."

    lower_text = text.lower()

    # 1. Negative Document Markers Check (Bills, invoices, receipts, assignments, etc.)
    for pattern in NEGATIVE_DOCUMENT_PATTERNS:
        if re.search(pattern, lower_text):
            return False, "That document doesn't appear to be a resume. It contains non-resume billing, invoice, or academic assignment markers."

    # 2. Check Positive Signals
    skills = extract_tech_keywords_from_text(text)
    has_tech_skills = len(skills) >= 1
    many_tech_skills = len(skills) >= 3

    has_email = bool(re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text))
    has_phone = bool(re.search(r"\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b", text))
    has_social = bool(re.search(r"\b(?:linkedin\.com|github\.com|portfolio|gitlab\.com)\b", lower_text))
    has_contact = has_email or has_phone or has_social

    has_roles = bool(re.search(r"\b(?:developer|engineer|programmer|architect|intern|lead|manager|analyst|consultant|specialist|designer|administrator|scientist|student|fresher|technologist)\b", lower_text))
    has_action_verbs = bool(re.search(r"\b(?:built|developed|created|worked|managed|designed|implemented|deployed|engineered|scaled|optimized|spearheaded|trained|assisted)\b", lower_text))
    has_education = bool(re.search(r"\b(?:b\.?tech|b\.?e\.?|b\.?sc|mca|bca|m\.?tech|degree|university|college|institute|cgpa|gpa|graduated|diploma|bachelor|master|phd)\b", lower_text))
    
    detected_sections = set()
    for pattern, section_name in RESUME_SECTION_PATTERNS:
        if re.search(pattern, lower_text):
            detected_sections.add(section_name)

    # Core Resume Signals Evaluation
    # A legitimate resume must have genuine structural or career evidence:
    # Option A: At least 2 distinct resume sections (e.g. Experience + Skills, or Education + Projects)
    if len(detected_sections) >= 2:
        return True, "Valid resume detected."

    # Option B: At least 1 section + (contact info OR tech skills OR education)
    if len(detected_sections) >= 1 and (has_contact or has_tech_skills or has_education or has_roles):
        return True, "Valid resume detected."

    # Option C: Contact info + (tech skills OR job role OR education)
    if has_contact and (has_tech_skills or has_roles or has_education):
        return True, "Valid resume detected."

    # Option D: Multiple tech skills (>=3) + (has_roles or has_action_verbs)
    if many_tech_skills and (has_roles or has_action_verbs):
        return True, "Valid resume detected."

    return False, "That document doesn't appear to be a resume. Upload a resume in PDF or DOCX format, or paste your resume text."

validate_is_resume_text = validate_is_resume

def clean_extracted_candidate_name(raw_name: str, fallback_text: str = "") -> str:
    if not raw_name or len(raw_name.strip()) < 2:
        for line in fallback_text.split("\n")[:5]:
            clean_l = line.strip()
            if 2 < len(clean_l) < 35 and not any(c in clean_l for c in ["@", "http", "www", "+", "/", ":"]):
                if not any(k in clean_l.lower() for k in ["resume", "curriculum", "page", "summary", "profile", "contact", "email", "phone", "skills", "experience", "education"]):
                    return clean_l.title()
        return None

    name = raw_name.strip()
    name = re.sub(r"[^a-zA-Z\s\.\-]", "", name).strip()
    words = name.split()
    if len(words) > 4:
        words = words[:3]
    return " ".join(words).title() if words else None

def detect_soft_skills(text: str) -> List[str]:
    lower = text.lower()
    found = []
    for s in SOFT_SKILLS_CATALOG:
        if s.lower() in lower or re.search(r"\b" + re.escape(s.lower()) + r"\b", lower):
            found.append(s)
    return found

def detect_career_domain(skills: List[str], text: str) -> Tuple[str, Dict[str, int]]:
    lower_text = text.lower()
    scores = {}
    for domain, domain_keywords in DOMAINS_MAP.items():
        score = 0
        for kw in domain_keywords:
            if kw in lower_text or any(kw in s.lower() for s in skills):
                score += 1
        scores[domain] = score

    best_domain = max(scores.items(), key=lambda x: x[1])[0] if any(scores.values()) else "Software Engineering"
    return best_domain, scores

def detect_primary_domain(skills: List[str], text: str = "") -> str:
    domain, _ = detect_career_domain(skills, text)
    return domain

def parse_resume_content(text: str) -> Dict[str, Any]:
    if not text or len(text.strip()) < 15:
        raise ValueError("Resume content is empty.")

    clean_text = text.strip()

    # Strict Validation Check
    is_valid, validation_msg = validate_is_resume(clean_text)
    if not is_valid:
        raise ValueError(validation_msg)

    # 1. Deterministic Extraction Foundation
    email_match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", clean_text)
    email = email_match.group(0) if email_match else ""

    phone_match = re.search(r"\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b", clean_text)
    phone = phone_match.group(0) if phone_match else ""

    tech_skills = extract_tech_keywords_from_text(clean_text)
    soft_skills = detect_soft_skills(clean_text)
    primary_domain, domain_scores = detect_career_domain(tech_skills, clean_text)

    # Extract name heuristic
    lines = [l.strip() for l in clean_text.split("\n") if l.strip()]
    candidate_name = clean_extracted_candidate_name("", clean_text)

    # Target Role Detection
    target_role = "Software Engineer"
    lower_text = clean_text.lower()
    if "full stack" in lower_text or "fullstack" in lower_text:
        target_role = "Full Stack Engineer"
    elif "frontend" in lower_text or "front end" in lower_text or "react" in lower_text:
        target_role = "Frontend Developer"
    elif "backend" in lower_text or "back end" in lower_text or "fastapi" in lower_text or "django" in lower_text:
        target_role = "Backend Engineer"
    elif "ai" in lower_text or "machine learning" in lower_text or "data scientist" in lower_text:
        target_role = "AI / ML Engineer"
    elif "devops" in lower_text or "cloud" in lower_text:
        target_role = "Cloud & DevOps Engineer"

    # Total Experience Heuristic (Only if explicitly mentioned in resume text)
    exp_years = None
    exp_matches = re.findall(r"\b(\d+)\+?\s*(?:years|yrs)\b", lower_text)
    if exp_matches:
        try:
            exp_years = max([int(x) for x in exp_matches if int(x) <= 40])
        except Exception:
            exp_years = None

    # Education Heuristic
    education = []
    for l in lines:
        l_lower = l.lower()
        if any(e in l_lower for e in ["bachelor", "master", "b.tech", "b.e.", "m.tech", "b.sc", "m.sc", "degree", "university", "institute", "college"]):
            if len(l) < 120 and l not in education:
                education.append(l)

    # Summary
    summary = ""
    summary_start = False
    for l in lines:
        if any(h in l.lower() for h in ["summary", "profile", "about me", "objective"]):
            summary_start = True
            continue
        if summary_start:
            if any(h in l.lower() for h in ["skills", "experience", "education", "projects", "certifications"]):
                break
            if len(l) > 20:
                summary += (" " + l if summary else l)
                if len(summary) > 300:
                    break

    # Projects
    projects = []
    for l in lines:
        if any(p in l.lower() for p in ["project:", "system", "platform", "application", "portal", "pipeline"]) and len(l) > 25 and len(l) < 160:
            if l not in projects and not l.startswith("http"):
                projects.append(l.lstrip("•-* "))
            if len(projects) >= 3:
                break

    # Certifications
    certifications = []
    for l in lines:
        if any(c in l.lower() for c in ["certified", "certification", "aws certified", "google cloud", "azure", "coursera", "udemy"]) and len(l) < 100:
            if l not in certifications:
                certifications.append(l.lstrip("•-* "))
            if len(certifications) >= 3:
                break

    # Achievements
    achievements = []
    for l in lines:
        if any(a in l.lower() for a in ["achieved", "awarded", "published", "winner", "hackathon", "dean's list", "rank", "1st place"]) and len(l) < 120:
            if l not in achievements:
                achievements.append(l.lstrip("•-* "))
            if len(achievements) >= 3:
                break

    parsed_profile = {
        "name": candidate_name,
        "email": email,
        "phone": phone,
        "target_role": target_role,
        "primary_domain": primary_domain,
        "skills": tech_skills,
        "soft_skills": soft_skills,
        "total_experience_years": exp_years,
        "education": education,
        "projects": projects,
        "certifications": certifications,
        "achievements": achievements,
        "summary": summary,
        "raw_text": clean_text,
        "text": clean_text
    }

    # 2. Gemini AI Structured Refinement if Available
    if gemini_service.is_available:
        prompt = f"""
You are an expert resume parsing intelligence engine. Extract the structured candidate profile from this RESUME TEXT.

MANDATE:
1. ONLY extract information that is explicitly stated in the resume text.
2. NEVER invent skills, jobs, dates, experience, certifications, or metrics.
3. Validate that the candidate's name is accurately extracted (not a company name or header).

RESUME TEXT:
{clean_text[:3000]}

Return ONLY a valid JSON object matching this schema:
{{
  "name": "Candidate Full Name",
  "email": "candidate email",
  "phone": "candidate phone",
  "target_role": "Primary Target Position",
  "primary_domain": "Primary Technical Domain",
  "skills": ["Skill1", "Skill2", ...],
  "soft_skills": ["SoftSkill1", "SoftSkill2", ...],
  "total_experience_years": 2,
  "education": ["Degree & School 1", ...],
  "projects": ["Project 1", ...],
  "certifications": ["Certification 1", ...],
  "achievements": ["Achievement 1", ...],
  "summary": "2-3 sentence executive summary based on actual resume text"
}}
"""
        ai_result = gemini_service.generate_json(prompt)
        if ai_result and isinstance(ai_result, dict):
            if ai_result.get("name") and ai_result["name"] != "Candidate Full Name":
                parsed_profile["name"] = clean_extracted_candidate_name(ai_result["name"], clean_text)
            if ai_result.get("email"):
                parsed_profile["email"] = ai_result["email"]
            if ai_result.get("phone"):
                parsed_profile["phone"] = ai_result["phone"]
            if ai_result.get("target_role"):
                parsed_profile["target_role"] = ai_result["target_role"]
            if ai_result.get("primary_domain"):
                parsed_profile["primary_domain"] = ai_result["primary_domain"]
            if ai_result.get("skills") and isinstance(ai_result["skills"], list):
                parsed_profile["skills"] = [s for s in ai_result["skills"] if isinstance(s, str)][:18]
            if ai_result.get("soft_skills") and isinstance(ai_result["soft_skills"], list):
                parsed_profile["soft_skills"] = [s for s in ai_result["soft_skills"] if isinstance(s, str)][:8]
            if ai_result.get("total_experience_years") is not None:
                try:
                    parsed_profile["total_experience_years"] = int(ai_result["total_experience_years"])
                except Exception as ex:
                    logger.debug(f"Could not convert AI experience to int: {ex}")
            if ai_result.get("education") and isinstance(ai_result["education"], list):
                parsed_profile["education"] = [e for e in ai_result["education"] if isinstance(e, str)]
            if ai_result.get("projects") and isinstance(ai_result["projects"], list):
                parsed_profile["projects"] = [p for p in ai_result["projects"] if isinstance(p, str)]
            if ai_result.get("certifications") and isinstance(ai_result["certifications"], list):
                parsed_profile["certifications"] = [c for c in ai_result["certifications"] if isinstance(c, str)]
            if ai_result.get("achievements") and isinstance(ai_result["achievements"], list):
                parsed_profile["achievements"] = [a for a in ai_result["achievements"] if isinstance(a, str)]
            if ai_result.get("summary"):
                parsed_profile["summary"] = ai_result["summary"]

    return parsed_profile
