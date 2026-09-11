import json
import uuid
import logging
from typing import Optional
from fastapi import APIRouter, Depends, UploadFile, File
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.user import User
from backend.models.resume_profile import ResumeProfile
from backend.schemas.resume import ResumeParseTextRequest, ResumeProfileUpdate, ResumeParseResponse
from backend.services.auth_service import get_current_user, get_current_user_optional
from backend.services.resume_parser import extract_text_from_file_bytes, parse_resume_content

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/resume", tags=["Resume"])

@router.post("/parse-file", response_model=ResumeParseResponse)
async def parse_resume_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    if not file.filename.lower().endswith((".pdf", ".docx", ".txt")):
        return ResumeParseResponse(
            success=False,
            error="Unsupported file format. Please upload a PDF or DOCX resume document.",
            message="Resume parsing failed."
        )

    MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB limit
    if file.size and file.size > MAX_FILE_SIZE:
        return ResumeParseResponse(
            success=False,
            error="File size exceeds the 10MB limit. Please upload a smaller resume file.",
            message="Resume parsing failed."
        )

    try:
        contents = await file.read(MAX_FILE_SIZE + 1)
        if len(contents) > MAX_FILE_SIZE:
            return ResumeParseResponse(
                success=False,
                error="File size exceeds the 10MB limit. Please upload a smaller resume file.",
                message="Resume parsing failed."
            )
        if len(contents) == 0:
            return ResumeParseResponse(
                success=False,
                error="The uploaded file is empty.",
                message="Resume parsing failed."
            )

        try:
            extracted_text = extract_text_from_file_bytes(contents, file.filename)
        except ValueError as ve:
            return ResumeParseResponse(
                success=False,
                error=str(ve),
                message="Resume parsing failed."
            )

        if not extracted_text or len(extracted_text.strip()) < 15:
            err_msg = (
                "This PDF doesn't contain readable resume text. Please ensure the file contains selectable text and is not an image-only or scanned document."
                if file.filename.lower().endswith(".pdf")
                else "Unable to read this resume. Possible reasons include a corrupted file, unsupported document structure, or extraction failure."
            )
            return ResumeParseResponse(
                success=False,
                error=err_msg,
                message="Resume parsing failed."
            )

        parsed_data = parse_resume_content(extracted_text)
        parsed_data["text"] = extracted_text
        parsed_data["raw_text"] = extracted_text

        # If user is authenticated, update their ResumeProfile in DB
        if current_user and current_user.resume_profile:
            rp = current_user.resume_profile
            rp.name = parsed_data.get("name") or rp.name
            rp.email = parsed_data.get("email") or rp.email
            rp.phone = parsed_data.get("phone") or rp.phone
            rp.skills = json.dumps(parsed_data.get("skills") or [])
            rp.target_roles = json.dumps(parsed_data.get("target_roles") or [])
            rp.education = json.dumps(parsed_data.get("education") or [])
            rp.summary = parsed_data.get("summary") or rp.summary
            rp.raw_text = extracted_text[:5000]
            db.commit()

        return ResumeParseResponse(
            success=True,
            data=parsed_data,
            message="Resume parsed successfully."
        )
    except ValueError as ve:
        return ResumeParseResponse(
            success=False,
            error=str(ve),
            message="Invalid Resume Document"
        )
    except Exception as e:
        logger.error(f"Error parsing resume file: {e}")
        return ResumeParseResponse(
            success=False,
            error=f"Resume parsing error: {str(e)}",
            message="Resume parsing failed."
        )

@router.post("/parse-text", response_model=ResumeParseResponse)
def parse_resume_text_endpoint(
    req: ResumeParseTextRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    try:
        parsed_data = parse_resume_content(req.text)
        parsed_data["text"] = req.text
        parsed_data["raw_text"] = req.text
        
        if current_user and current_user.resume_profile:
            rp = current_user.resume_profile
            rp.skills = json.dumps(parsed_data.get("skills") or [])
            rp.target_roles = json.dumps(parsed_data.get("target_roles") or [])
            rp.education = json.dumps(parsed_data.get("education") or [])
            rp.summary = parsed_data.get("summary") or rp.summary
            rp.raw_text = req.text[:5000]
            db.commit()

        return ResumeParseResponse(
            success=True,
            data=parsed_data,
            message="Resume text parsed successfully."
        )
    except ValueError as ve:
        return ResumeParseResponse(
            success=False,
            error=str(ve),
            message="Invalid Resume Document"
        )
    except Exception as e:
        logger.error(f"Error parsing resume text: {e}")
        return ResumeParseResponse(
            success=False,
            error=str(e),
            message="Resume parsing failed."
        )

@router.put("/profile")
def update_profile(
    req: ResumeProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    rp = current_user.resume_profile
    if not rp:
        rp = ResumeProfile(
            id=f"prof_{uuid.uuid4().hex[:16]}",
            user_id=current_user.id,
            name=current_user.name,
            email=current_user.email,
            phone="",
            location="",
            target_salary="",
            total_experience_years=0,
            target_roles=json.dumps([]),
            skills=json.dumps([]),
            education=json.dumps([]),
            summary=""
        )
        db.add(rp)

    if req.name is not None and req.name.strip():
        clean_name = req.name.strip()
        rp.name = clean_name
        current_user.name = clean_name
    if req.email is not None and req.email.strip():
        clean_email = req.email.strip().lower()
        rp.email = clean_email
        current_user.email = clean_email
    if req.phone is not None:
        rp.phone = req.phone.strip()
    if req.location is not None:
        clean_loc = req.location.strip()
        rp.location = clean_loc
        if current_user.preferences:
            current_user.preferences.location = clean_loc
    if req.target_salary is not None:
        rp.target_salary = req.target_salary.strip()
    if req.total_experience_years is not None:
        rp.total_experience_years = req.total_experience_years
    if req.target_role is not None:
        clean_role = req.target_role.strip()
        rp.target_roles = json.dumps([clean_role] if clean_role else [])
        if current_user.preferences:
            current_user.preferences.target_role = clean_role
    elif req.target_roles is not None:
        rp.target_roles = json.dumps(req.target_roles)
        if current_user.preferences and req.target_roles:
            current_user.preferences.target_role = req.target_roles[0]
    if req.skills is not None:
        rp.skills = json.dumps(req.skills)
    if req.education is not None:
        rp.education = json.dumps(req.education)
    if req.summary is not None:
        rp.summary = req.summary.strip()

    db.commit()
    db.refresh(rp)
    db.refresh(current_user)

    target_roles_list = []
    if rp.target_roles:
        try:
            target_roles_list = json.loads(rp.target_roles)
        except Exception:
            target_roles_list = [rp.target_roles]

    skills_list = []
    if rp.skills:
        try:
            skills_list = json.loads(rp.skills)
        except Exception:
            skills_list = []

    edu_list = []
    if rp.education:
        try:
            edu_list = json.loads(rp.education)
        except Exception:
            edu_list = []

    return {
        "success": True,
        "message": "Candidate profile updated successfully.",
        "data": {
            "id": rp.id,
            "name": rp.name or current_user.name or "",
            "email": rp.email or current_user.email or "",
            "phone": rp.phone or "",
            "location": getattr(rp, "location", "") or "",
            "target_salary": getattr(rp, "target_salary", "") or "",
            "total_experience_years": rp.total_experience_years or 0,
            "target_roles": target_roles_list,
            "target_role": target_roles_list[0] if target_roles_list else "",
            "skills": skills_list,
            "education": edu_list,
            "summary": rp.summary or ""
        }
    }
