import uuid
import json
import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.user import User
from backend.models.resume_profile import ResumeProfile
from backend.models.user_preferences import UserPreferences
from backend.schemas.auth import RegisterRequest, LoginRequest, TokenResponse, UserOut, UserPreferencesUpdate
from backend.services.auth_service import hash_password, verify_password, create_access_token, get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=TokenResponse)
def register_user(req: RegisterRequest, db: Session = Depends(get_db)):
    email_clean = req.email.strip().lower()
    existing_user = db.query(User).filter(User.email == email_clean).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists."
        )

    user_id = f"usr_{uuid.uuid4().hex[:16]}"
    hashed_pwd = hash_password(req.password)

    new_user = User(
        id=user_id,
        email=email_clean,
        name=req.name.strip(),
        password_hash=hashed_pwd
    )
    db.add(new_user)

    # Initialize associated ResumeProfile
    skills_list = req.skills if req.skills else []
    target_roles_list = [req.target_role] if req.target_role else []
    
    summary_text = f"Candidate interested in {req.target_role} opportunities." if req.target_role else ""
    resume_prof = ResumeProfile(
        id=f"prof_{uuid.uuid4().hex[:16]}",
        user_id=user_id,
        name=req.name.strip(),
        email=email_clean,
        phone=(req.phone or "").strip(),
        total_experience_years=req.total_experience_years or 0,
        location=(req.location or "").strip(),
        target_salary="",
        target_roles=json.dumps(target_roles_list),
        skills=json.dumps(skills_list),
        education=json.dumps([]),
        summary=summary_text
    )
    db.add(resume_prof)

    # Initialize UserPreferences
    user_prefs = UserPreferences(
        id=f"pref_{uuid.uuid4().hex[:16]}",
        user_id=user_id,
        target_role=req.target_role or "",
        location=req.location or "",
        preferred_sites=json.dumps(["linkedin", "indeed", "glassdoor", "google"]),
        demo_mode=False
    )
    db.add(user_prefs)

    db.commit()
    db.refresh(new_user)
    db.refresh(resume_prof)

    access_token = create_access_token(data={"sub": user_id, "email": email_clean})

    profile_dict = {
        "id": resume_prof.id,
        "name": resume_prof.name,
        "email": resume_prof.email,
        "phone": resume_prof.phone or "",
        "location": resume_prof.location or "",
        "target_salary": "",
        "total_experience_years": resume_prof.total_experience_years or 0,
        "target_roles": target_roles_list,
        "target_role": target_roles_list[0] if target_roles_list else "",
        "skills": skills_list,
        "education": [],
        "summary": resume_prof.summary or ""
    }

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserOut.model_validate(new_user),
        profile=profile_dict
    )

@router.post("/login", response_model=TokenResponse)
def login_user(req: LoginRequest, db: Session = Depends(get_db)):
    email_clean = req.email.strip().lower()
    user = db.query(User).filter(User.email == email_clean).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password. Please check your credentials.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    access_token = create_access_token(data={"sub": user.id, "email": user.email})

    profile_dict = None
    if user.resume_profile:
        rp = user.resume_profile
        roles = []
        if rp.target_roles:
            try:
                roles = json.loads(rp.target_roles)
            except Exception:
                roles = [rp.target_roles]
        skills = []
        if rp.skills:
            try:
                skills = json.loads(rp.skills)
            except Exception:
                skills = []
        edu = []
        if rp.education:
            try:
                edu = json.loads(rp.education)
            except Exception:
                edu = []
        loc = getattr(rp, "location", "") or (user.preferences.location if user.preferences else "") or ""
        salary = getattr(rp, "target_salary", "") or ""
        profile_dict = {
            "id": rp.id,
            "name": rp.name or user.name or "",
            "email": rp.email or user.email or "",
            "phone": rp.phone or "",
            "location": loc,
            "target_salary": salary,
            "total_experience_years": rp.total_experience_years or 0,
            "target_roles": roles,
            "target_role": roles[0] if roles else "",
            "skills": skills,
            "education": edu,
            "summary": rp.summary or ""
        }

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserOut.model_validate(user),
        profile=profile_dict
    )

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    rp = current_user.resume_profile
    roles = []
    if rp and rp.target_roles:
        try:
            roles = json.loads(rp.target_roles)
        except Exception:
            roles = [rp.target_roles]
    skills = []
    if rp and rp.skills:
        try:
            skills = json.loads(rp.skills)
        except Exception:
            skills = []
    edu = []
    if rp and rp.education:
        try:
            edu = json.loads(rp.education)
        except Exception:
            edu = []
    pref = current_user.preferences
    loc = getattr(rp, "location", "") if rp else ""
    if not loc and pref and pref.location:
        loc = pref.location
    salary = getattr(rp, "target_salary", "") if rp else ""

    profile_dict = {
        "id": rp.id if rp else f"prof_{current_user.id}",
        "name": (rp.name if rp and rp.name else current_user.name) or "",
        "email": (rp.email if rp and rp.email else current_user.email) or "",
        "phone": (rp.phone if rp and rp.phone else "") or "",
        "location": loc or "",
        "target_salary": salary or "",
        "total_experience_years": rp.total_experience_years if (rp and rp.total_experience_years is not None) else 0,
        "target_roles": roles,
        "target_role": roles[0] if roles else (pref.target_role if pref and pref.target_role else ""),
        "skills": skills,
        "education": edu,
        "summary": (rp.summary if rp and rp.summary else "") or ""
    }

    work_modes_dict = {"remote": True, "hybrid": True, "onsite": False}
    if pref and pref.work_modes:
        try:
            work_modes_dict = json.loads(pref.work_modes)
        except Exception:
            pass

    return {
        "user": UserOut.model_validate(current_user),
        "profile": profile_dict,
        "preferences": {
            "target_role": pref.target_role if pref else "Python Developer",
            "location": loc,
            "demo_mode": pref.demo_mode if pref else False,
            "theme": getattr(pref, "theme", "dark") or "dark",
            "accent_color": getattr(pref, "accent_color", "coral") or "coral",
            "sound_enabled": getattr(pref, "sound_enabled", True) if pref else True,
            "particles_3d": getattr(pref, "particles_3d", True) if pref else True,
            "min_match_score": getattr(pref, "min_match_score", 60) if pref else 60,
            "default_batch_count": getattr(pref, "default_batch_count", 10) if pref else 10,
            "work_modes": work_modes_dict,
            "ai_tone": getattr(pref, "ai_tone", "Executive & Impact-driven") or "Executive & Impact-driven",
            "analysis_depth": getattr(pref, "analysis_depth", "Balanced") or "Balanced"
        }
    }

@router.put("/preferences")
def update_user_preferences(
    req: UserPreferencesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    pref = current_user.preferences
    if not pref:
        pref = UserPreferences(
            id=f"pref_{uuid.uuid4().hex[:16]}",
            user_id=current_user.id
        )
        db.add(pref)

    if req.theme is not None:
        pref.theme = req.theme
    if req.accent_color is not None:
        pref.accent_color = req.accent_color
    if req.sound_enabled is not None:
        pref.sound_enabled = req.sound_enabled
    if req.particles_3d is not None:
        pref.particles_3d = req.particles_3d
    if req.min_match_score is not None:
        pref.min_match_score = req.min_match_score
    if req.default_batch_count is not None:
        pref.default_batch_count = req.default_batch_count
    if req.work_modes is not None:
        pref.work_modes = json.dumps(req.work_modes) if isinstance(req.work_modes, dict) else str(req.work_modes)
    if req.ai_tone is not None:
        pref.ai_tone = req.ai_tone
    if req.analysis_depth is not None:
        pref.analysis_depth = req.analysis_depth
    if req.target_role is not None:
        pref.target_role = req.target_role
    if req.location is not None:
        pref.location = req.location

    db.commit()
    db.refresh(pref)

    work_modes_dict = {"remote": True, "hybrid": True, "onsite": False}
    if pref.work_modes:
        try:
            work_modes_dict = json.loads(pref.work_modes)
        except Exception:
            pass

    return {
        "success": True,
        "preferences": {
            "theme": getattr(pref, "theme", "dark") or "dark",
            "accent_color": getattr(pref, "accent_color", "coral") or "coral",
            "sound_enabled": getattr(pref, "sound_enabled", True),
            "particles_3d": getattr(pref, "particles_3d", True),
            "min_match_score": getattr(pref, "min_match_score", 60),
            "default_batch_count": getattr(pref, "default_batch_count", 10),
            "work_modes": work_modes_dict,
            "ai_tone": getattr(pref, "ai_tone", "Executive & Impact-driven"),
            "analysis_depth": getattr(pref, "analysis_depth", "Balanced"),
            "target_role": pref.target_role,
            "location": pref.location,
            "demo_mode": pref.demo_mode
        }
    }

@router.post("/logout")
def logout_user(current_user: User = Depends(get_current_user)):
    return {"success": True, "message": "Logged out successfully."}
