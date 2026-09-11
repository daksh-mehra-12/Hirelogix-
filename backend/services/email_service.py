from urllib.parse import quote
from typing import Dict, Any
from backend.services.gemini_service import gemini_service

def generate_cold_outreach_email(
    user_profile: Dict[str, Any],
    job_item: Dict[str, Any],
    tone: str = "Professional",
    custom_instructions: str = ""
) -> Dict[str, Any]:
    candidate_name = user_profile.get("name", "Candidate")
    skills_list = user_profile.get("skills") or []
    candidate_skills = ", ".join(skills_list) if skills_list else "Software Engineering"
    job_title = job_item.get("title", "Software Engineer")
    company = job_item.get("company", "Engineering Team")
    location = job_item.get("location", "")
    user_summary = user_profile.get("summary", "").strip()

    default_subject = f"Application for {job_title} — {candidate_name}"

    # 1. Try Gemini AI Generation
    if gemini_service.is_available:
        prompt = (
            f"Write a concise, professional, authentic job application email.\n\n"
            f"CANDIDATE: {candidate_name}\n"
            f"CANDIDATE SKILLS: {candidate_skills}\n"
            f"CANDIDATE SUMMARY: {user_summary or 'Experienced software professional'}\n"
            f"JOB TITLE: {job_title}\n"
            f"COMPANY: {company}\n"
            f"LOCATION: {location}\n"
            f"TONE: {tone}\n"
            f"EXTRA INSTRUCTIONS: {custom_instructions or 'Focus on authentic experience and respect recipient time.'}\n\n"
            f"STRICT RULES:\n"
            f"1. Ground all claims STRICTLY in the candidate's actual skills ({candidate_skills}). NEVER invent unverified frameworks, cloud services, or metrics.\n"
            f"2. NO sycophancy or AI clichés (avoid 'blown away by', 'deeply inspired by', 'groundbreaking synergy').\n"
            f"3. Be concise (under 180 words), clear, and professional.\n\n"
            "Return ONLY a JSON object with keys:\n"
            "- 'subject': string\n"
            "- 'body': string"
        )
        ai_res = gemini_service.generate_json(prompt)
        if ai_res and ai_res.get("subject") and ai_res.get("body"):
            subj = ai_res["subject"]
            bdy = ai_res["body"]
            gmail_url = f"https://mail.google.com/mail/?view=cm&fs=1&su={quote(subj)}&body={quote(bdy)}"
            mailto_url = f"mailto:?subject={quote(subj)}&body={quote(bdy)}"
            return {
                "success": True,
                "subject": subj,
                "body": bdy,
                "gmail_url": gmail_url,
                "mailto_url": mailto_url
            }

    # 2. Deterministic Template Fallback (Strictly Grounded)
    body = (
        f"Dear Hiring Team at {company},\n\n"
        f"I am writing to apply for the {job_title} position at {company}.\n\n"
        f"With hands-on experience in {candidate_skills}, I focus on writing reliable code, collaborating closely with teams, and delivering solid technical solutions.\n\n"
        f"Key Background Highlights:\n"
        f"• Core Competencies: {candidate_skills}\n"
        + (f"• Profile Summary: {user_summary[:200]}\n" if user_summary else "")
        + f"• Professional focus on maintainable software design and dependable implementation\n\n"
        f"I would welcome the opportunity to speak briefly about how my technical skills align with your engineering priorities.\n\n"
        f"Thank you for your time and consideration.\n\n"
        f"Best regards,\n"
        f"{candidate_name}\n"
        f"Email: {user_profile.get('email', 'Candidate Email')}" + (f" | Phone: {user_profile.get('phone')}" if user_profile.get('phone') else "")
    )

    gmail_url = f"https://mail.google.com/mail/?view=cm&fs=1&su={quote(default_subject)}&body={quote(body)}"
    mailto_url = f"mailto:?subject={quote(default_subject)}&body={quote(body)}"

    return {
        "success": True,
        "subject": default_subject,
        "body": body,
        "gmail_url": gmail_url,
        "mailto_url": mailto_url
    }
