import json
import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.user import User
from backend.schemas.outreach import (
    OutreachRequest,
    OutreachResponse,
    CoverLetterRequest,
    CoverLetterResponse
)
from backend.schemas.recruiter import RecruiterDiscoveryRequest, RecruiterDiscoveryResponse
from backend.services.auth_service import get_current_user_optional
from backend.services.outreach_generator import generate_outreach_content, generate_cover_letter
from backend.services.recruiter_finder import discover_recruiter_contacts_for_company

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/outreach", tags=["HR Outreach & Recruiter Discovery"])

@router.post("/generate", response_model=OutreachResponse)
def generate_hr_outreach(
    req: OutreachRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    profile = req.profile or {}
    if not profile and current_user and current_user.resume_profile:
        rp = current_user.resume_profile
        profile = {
            "name": rp.name or current_user.name,
            "email": rp.email or current_user.email,
            "phone": rp.phone or "",
            "skills": json.loads(rp.skills) if rp.skills else [],
            "target_roles": json.loads(rp.target_roles) if rp.target_roles else [],
            "total_experience_years": rp.total_experience_years
        }

    res = generate_outreach_content(
        hr_name=req.hr_name or "Hiring Team",
        company_name=req.company_name or "Technology Enterprise",
        job_role=req.job_role or "Software Engineer",
        job_description=req.job_description or "",
        purpose=req.purpose or "Job Application & Networking",
        platform=req.platform or "LinkedIn",
        user_profile=profile,
        hr_role=req.hr_role or "Recruiter",
        hr_email=req.hr_email or "",
        tone=req.tone or "Executive & Impact-driven"
    )
    return OutreachResponse(**res)

@router.post("/cover-letter", response_model=CoverLetterResponse)
def generate_company_cover_letter(
    req: CoverLetterRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    profile = req.profile or {}
    if not profile and current_user and current_user.resume_profile:
        rp = current_user.resume_profile
        profile = {
            "name": rp.name or current_user.name,
            "email": rp.email or current_user.email,
            "phone": rp.phone or "",
            "skills": json.loads(rp.skills) if rp.skills else [],
            "target_roles": json.loads(rp.target_roles) if rp.target_roles else [],
            "total_experience_years": rp.total_experience_years
        }

    letter = generate_cover_letter(
        company_name=req.company_name,
        job_role=req.job_role or "Software Engineer",
        hr_name=req.hr_name or "Hiring Team",
        job_description=req.job_description or "",
        user_profile=profile,
        tone=req.tone or "Executive & Impact-driven"
    )

    return CoverLetterResponse(
        success=True,
        company_name=req.company_name,
        job_role=req.job_role or "Software Engineer",
        cover_letter=letter,
        word_count=len(letter.split())
    )

@router.post("/recruiters/discover", response_model=RecruiterDiscoveryResponse)
def discover_recruiters(
    req: RecruiterDiscoveryRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """
    Discovers verified public recruiter & HR contacts for a target company and ranks them based on the target job.
    """
    if not req.company or not req.company.strip():
        raise HTTPException(status_code=400, detail="Company name is required.")

    result = discover_recruiter_contacts_for_company(
        company=req.company.strip(),
        job_title=req.job_title or "Software Engineer",
        job_description=req.job_description or "",
        location=req.location or "India",
        force_refresh=bool(req.force_refresh),
        db=db
    )
    return RecruiterDiscoveryResponse(**result)

@router.get("/recruiters/{company}", response_model=RecruiterDiscoveryResponse)
def get_cached_company_recruiters(
    company: str,
    job_title: Optional[str] = Query(default="Software Engineer"),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """
    Retrieves cached or discovered public recruiter contacts for a specific company name.
    """
    if not company or not company.strip():
        raise HTTPException(status_code=400, detail="Company name is required.")

    result = discover_recruiter_contacts_for_company(
        company=company.strip(),
        job_title=job_title or "Software Engineer",
        force_refresh=False,
        db=db
    )
    return RecruiterDiscoveryResponse(**result)
