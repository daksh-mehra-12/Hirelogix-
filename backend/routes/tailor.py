import json
import logging
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.user import User
from backend.schemas.tailor import ResumeTailorRequest, ResumeTailorResponse
from backend.services.auth_service import get_current_user_optional
from backend.services.resume_tailor import tailor_resume_to_jd

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/tailor", tags=["Resume + JD Tailoring"])

@router.post("/analyze", response_model=ResumeTailorResponse)
def tailor_resume_endpoint(
    req: ResumeTailorRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    profile = req.profile or {}
    if not profile and current_user and current_user.resume_profile:
        rp = current_user.resume_profile
        profile = {
            "name": rp.name or current_user.name,
            "skills": json.loads(rp.skills) if rp.skills else [],
            "target_roles": json.loads(rp.target_roles) if rp.target_roles else [],
            "total_experience_years": rp.total_experience_years
        }

    try:
        report = tailor_resume_to_jd(
            resume_text=req.resume_text,
            jd_text=req.jd_text,
            user_profile=profile,
            tone=req.tone or "Executive & Impact-driven",
            depth=req.depth or "Balanced"
        )
        return ResumeTailorResponse(success=True, **report)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.error(f"Resume tailoring analysis error: {e}")
        return ResumeTailorResponse(
            success=False,
            overall_match=0,
            role_title="Error",
            match_breakdown={},
            error=f"Tailoring analysis encountered an error: {str(e)}"
        )
