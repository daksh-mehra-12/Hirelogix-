import json
import logging
from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.user import User
from backend.schemas.email import EmailGenerateRequest, EmailGenerateResponse
from backend.services.auth_service import get_current_user_optional
from backend.services.email_service import generate_cold_outreach_email

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/email", tags=["Email Studio"])

@router.post("/generate", response_model=EmailGenerateResponse)
def generate_email_endpoint(
    req: EmailGenerateRequest,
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
            "target_roles": json.loads(rp.target_roles) if rp.target_roles else []
        }

    job = req.job or {"title": "Software Engineer", "company": "Technology Enterprise"}
    res = generate_cold_outreach_email(
        user_profile=profile,
        job_item=job,
        tone=req.tone or "Professional",
        custom_instructions=req.custom_instructions or ""
    )
    return EmailGenerateResponse(**res)
