import json
import logging
from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.user import User
from backend.schemas.match import MatchRequest, MatchResponse
from backend.services.auth_service import get_current_user_optional
from backend.services.matcher import calculate_match_pipeline

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/match", tags=["Match Engine"])

@router.post("", response_model=MatchResponse)
def match_job_endpoint(
    req: MatchRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    profile = req.profile or {}
    if not profile and current_user and current_user.resume_profile:
        rp = current_user.resume_profile
        profile = {
            "name": rp.name,
            "email": rp.email,
            "skills": json.loads(rp.skills) if rp.skills else [],
            "target_roles": json.loads(rp.target_roles) if rp.target_roles else [],
            "total_experience_years": rp.total_experience_years,
            "location": current_user.preferences.location if current_user.preferences else "India"
        }

    job = req.job or {}
    res = calculate_match_pipeline(profile, job, req.application_status)
    return MatchResponse(**res)

