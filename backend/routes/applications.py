import uuid
import json
import logging
from typing import List
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)

from backend.database import get_db
from backend.models.user import User
from backend.models.job import Job
from backend.models.application import Application
from backend.schemas.application import (
    ApplicationCreate,
    ApplicationUpdate,
    ApplicationOut,
    RecruiterContactedRequest,
    FollowUpLogRequest,
    CareerIntelligenceSummary
)
from backend.schemas.job import JobOut
from backend.services.auth_service import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/applications", tags=["Applications"])

def build_application_out(app: Application) -> ApplicationOut:
    job_out = None
    if app.job:
        j = app.job
        job_out = JobOut(
            id=j.id,
            title=j.title,
            company=j.company,
            location=j.location,
            description=j.description,
            salary=j.salary,
            employment_type=j.employment_type,
            site=j.site,
            job_url=j.canonical_url or j.source_url,
            canonical_url=j.canonical_url,
            is_remote=j.is_remote,
            skills=json.loads(j.skills) if j.skills else [],
            match_score=j.match_score,
            status=app.status
        )

    now = utc_now()
    is_due = bool(
        app.follow_up_date and 
        app.follow_up_date <= now and 
        app.status not in ["Offer", "Rejected", "Withdrawn"]
    )

    return ApplicationOut(
        id=app.id,
        user_id=app.user_id,
        job_id=app.job_id,
        status=app.status,
        notes=app.notes or "",
        next_action=app.next_action or "",
        next_action_date=app.next_action_date,
        applied_at=app.applied_at,
        recruiter_name=app.recruiter_name or "",
        recruiter_email=app.recruiter_email or "",
        recruiter_contacted_at=app.recruiter_contacted_at,
        follow_up_date=app.follow_up_date,
        is_follow_up_due=is_due,
        created_at=app.created_at,
        updated_at=app.updated_at,
        job=job_out
    )

@router.get("", response_model=List[ApplicationOut])
def list_applications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    apps = db.query(Application).filter(Application.user_id == current_user.id).order_by(Application.updated_at.desc()).all()
    return [build_application_out(a) for a in apps]

@router.get("/intelligence/summary", response_model=CareerIntelligenceSummary)
def get_career_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    apps = db.query(Application).filter(Application.user_id == current_user.id).all()
    
    # 1. Total Applications (applied or beyond)
    submitted_apps = [a for a in apps if a.status in ["Applied", "Recruiter Contacted", "Follow-up Due", "Interview", "Offer", "Rejected"]]
    total_apps_count = len(submitted_apps)
    
    # 2. Interviews
    interview_count = sum(1 for a in apps if a.status == "Interview")
    
    # 3. Recruiter Contacts
    recruiter_contacts_count = sum(1 for a in apps if a.recruiter_contacted_at or a.status == "Recruiter Contacted" or a.recruiter_name)
    
    # 4. Follow-ups Due
    now = utc_now()
    follow_ups_due = sum(1 for a in apps if a.follow_up_date and a.follow_up_date <= now and a.status not in ["Offer", "Rejected", "Withdrawn"])

    # 5. Average JD Match
    matched_scores = [a.job.match_score for a in apps if a.job and a.job.match_score is not None and a.job.match_score > 0]
    avg_match = int(round(sum(matched_scores) / len(matched_scores))) if matched_scores else None

    # 6. Resume Health (Actual ATS analysis or None)
    resume_health = None
    has_resume_doc = bool(
        current_user and 
        current_user.resume_profile and 
        current_user.resume_profile.raw_text and 
        len(current_user.resume_profile.raw_text.strip()) > 30
    )
    if has_resume_doc:
        try:
            from backend.services.ats_analyzer import analyze_resume_ats
            ats_res = analyze_resume_ats(current_user.resume_profile.raw_text)
            if ats_res and "overall_score" in ats_res and ats_res["overall_score"] > 0:
                resume_health = int(ats_res["overall_score"])
        except Exception as e:
            logger.debug(f"ATS health check calculation notice: {e}")

    # 7. Dynamic Conditional Next Best Actions
    next_best_actions = []
    
    # Priority 1: Follow-ups due today
    if follow_ups_due > 0:
        next_best_actions.append({
            "id": "action_followup",
            "number": "01",
            "type": "FOLLOW_UP",
            "title": f"{follow_ups_due} Application{'s' if follow_ups_due != 1 else ''} need follow-up",
            "description": "Keep in touch with your hiring leads with a concise, polite status inquiry.",
            "button_text": "View Applications",
            "tab": "tracker"
        })

    # Priority 2: Resume upload / analysis states
    if not has_resume_doc:
        next_best_actions.append({
            "id": "action_upload",
            "number": str(len(next_best_actions) + 1).zfill(2),
            "type": "RESUME_UPLOAD",
            "title": "Upload your resume",
            "description": "Add your resume to unlock ATS analysis and personalized matching.",
            "button_text": "Upload Resume",
            "tab": "ats-analyzer"
        })
    elif resume_health is None:
        next_best_actions.append({
            "id": "action_analyze",
            "number": str(len(next_best_actions) + 1).zfill(2),
            "type": "RESUME_ANALYZE",
            "title": "Analyze your resume",
            "description": "Check resume health and identify improvement areas.",
            "button_text": "Analyze Resume",
            "tab": "ats-analyzer"
        })

    # Priority 3: Opportunity discovery vs Application tracking
    if len(apps) == 0:
        next_best_actions.append({
            "id": "action_discover",
            "number": str(len(next_best_actions) + 1).zfill(2),
            "type": "SEARCH_JOBS",
            "title": "Discover matching roles",
            "description": "Find opportunities aligned with your current profile.",
            "button_text": "Explore Jobs",
            "tab": "search"
        })
    else:
        next_best_actions.append({
            "id": "action_applications",
            "number": str(len(next_best_actions) + 1).zfill(2),
            "type": "APPLICATIONS",
            "title": "Follow up on active applications",
            "description": "Review opportunities that need your attention.",
            "button_text": "View Applications",
            "tab": "tracker"
        })

    return CareerIntelligenceSummary(
        resume_health=resume_health,
        average_jd_match=avg_match,
        total_applications=total_apps_count,
        interviews=interview_count,
        recruiter_contacts=recruiter_contacts_count,
        follow_ups_due=follow_ups_due,
        next_best_actions=next_best_actions
    )

@router.post("", response_model=ApplicationOut)
def create_or_upsert_application(
    req: ApplicationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify or ensure Job exists in DB
    job = db.query(Job).filter(Job.id == req.job_id).first()
    if not job:
        job = Job(
            id=req.job_id,
            title=f"Opportunity #{req.job_id[:8]}",
            company="Direct Employer",
            location="",
            description="Registered opportunity in candidate pipeline tracker.",
            salary=""
        )
        db.add(job)
        db.commit()
        db.refresh(job)

    existing = db.query(Application).filter(
        Application.user_id == current_user.id,
        Application.job_id == req.job_id
    ).first()

    if existing:
        existing.status = req.status or existing.status
        if req.notes is not None:
            existing.notes = req.notes
        if req.next_action is not None:
            existing.next_action = req.next_action
        if req.next_action_date is not None:
            existing.next_action_date = req.next_action_date
        if req.recruiter_name is not None:
            existing.recruiter_name = req.recruiter_name
        if req.recruiter_email is not None:
            existing.recruiter_email = req.recruiter_email
        if req.recruiter_contacted_at is not None:
            existing.recruiter_contacted_at = req.recruiter_contacted_at
        if req.follow_up_date is not None:
            existing.follow_up_date = req.follow_up_date
        if req.status == "Applied" and not existing.applied_at:
            existing.applied_at = utc_now()
        existing.updated_at = utc_now()
        db.commit()
        db.refresh(existing)
        return build_application_out(existing)

    new_app = Application(
        id=f"app_{uuid.uuid4().hex[:16]}",
        user_id=current_user.id,
        job_id=req.job_id,
        status=req.status or "Saved",
        notes=req.notes or "",
        next_action=req.next_action or "",
        next_action_date=req.next_action_date,
        recruiter_name=req.recruiter_name or "",
        recruiter_email=req.recruiter_email or "",
        recruiter_contacted_at=req.recruiter_contacted_at,
        follow_up_date=req.follow_up_date,
        applied_at=utc_now() if req.status == "Applied" else None
    )
    db.add(new_app)
    db.commit()
    db.refresh(new_app)
    return build_application_out(new_app)

@router.post("/{app_id}/recruiter-contacted", response_model=ApplicationOut)
def mark_recruiter_contacted(
    app_id: str,
    req: RecruiterContactedRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    app = db.query(Application).filter(
        Application.id == app_id,
        Application.user_id == current_user.id
    ).first()

    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    app.status = "Recruiter Contacted"
    if req.recruiter_name:
        app.recruiter_name = req.recruiter_name
    if req.recruiter_email:
        app.recruiter_email = req.recruiter_email
    app.recruiter_contacted_at = utc_now()
    
    # Auto-schedule follow-up date (default: +3 business days)
    days = req.follow_up_in_days or 3
    app.follow_up_date = utc_now() + timedelta(days=days)
    app.updated_at = utc_now()

    db.commit()
    db.refresh(app)
    return build_application_out(app)

@router.post("/{app_id}/follow-up", response_model=ApplicationOut)
def log_follow_up(
    app_id: str,
    req: FollowUpLogRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    app = db.query(Application).filter(
        Application.id == app_id,
        Application.user_id == current_user.id
    ).first()

    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    if req.mark_status:
        app.status = req.mark_status

    if req.notes:
        timestamp_str = utc_now().strftime("%Y-%m-%d %H:%M")
        new_note = f"[{timestamp_str}] Follow-up logged: {req.notes}"
        app.notes = f"{app.notes}\n{new_note}".strip() if app.notes else new_note

    if req.next_follow_up_in_days:
        app.follow_up_date = utc_now() + timedelta(days=req.next_follow_up_in_days)
    else:
        app.follow_up_date = None

    app.updated_at = utc_now()
    db.commit()
    db.refresh(app)
    return build_application_out(app)

@router.patch("/{app_id}/status", response_model=ApplicationOut)
def update_application_status(
    app_id: str,
    status_update: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    app = db.query(Application).filter(
        Application.id == app_id,
        Application.user_id == current_user.id
    ).first()

    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    new_status = status_update.get("status")
    if not new_status:
        raise HTTPException(status_code=400, detail="Missing status field")

    app.status = new_status
    if new_status == "Applied" and not app.applied_at:
        app.applied_at = utc_now()
    app.updated_at = utc_now()

    db.commit()
    db.refresh(app)
    return build_application_out(app)

@router.put("/{app_id}", response_model=ApplicationOut)
def update_application(
    app_id: str,
    req: ApplicationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    app = db.query(Application).filter(
        Application.id == app_id,
        Application.user_id == current_user.id
    ).first()

    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    if req.status is not None:
        app.status = req.status
        if req.status == "Applied" and not app.applied_at:
            app.applied_at = utc_now()
    if req.notes is not None:
        app.notes = req.notes
    if req.next_action is not None:
        app.next_action = req.next_action
    if req.next_action_date is not None:
        app.next_action_date = req.next_action_date
    if req.applied_at is not None:
        app.applied_at = req.applied_at
    if req.recruiter_name is not None:
        app.recruiter_name = req.recruiter_name
    if req.recruiter_email is not None:
        app.recruiter_email = req.recruiter_email
    if req.recruiter_contacted_at is not None:
        app.recruiter_contacted_at = req.recruiter_contacted_at
    if req.follow_up_date is not None:
        app.follow_up_date = req.follow_up_date

    app.updated_at = utc_now()
    db.commit()
    db.refresh(app)
    return build_application_out(app)

@router.delete("/{app_id}")
def delete_application(
    app_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    app = db.query(Application).filter(
        Application.id == app_id,
        Application.user_id == current_user.id
    ).first()

    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    db.delete(app)
    db.commit()
    return {"success": True, "message": "Application removed from pipeline."}
