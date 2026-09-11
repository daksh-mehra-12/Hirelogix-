import json
import uuid
import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.user import User
from backend.models.job import Job
from backend.models.saved_job import SavedJob
from backend.models.application import Application
from backend.schemas.job import JobSearchRequest, JobSearchResponse, JobOut
from backend.services.auth_service import get_current_user_optional, get_current_user
from backend.services.scraper import execute_job_search
from backend.services.matcher import calculate_match_pipeline

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/jobs", tags=["Jobs"])

# Curated Fallback Seed Data for explicit Demo Mode ONLY
DEMO_JOBS_SEED = [
    {
        "id": "demo_job_1",
        "title": "Senior Full Stack AI Engineer",
        "company": "Anthropic",
        "location": "Remote / Bangalore, India",
        "salary": "$140,000 - $185,000 / yr (INR 45L - 60L)",
        "job_url": "https://www.anthropic.com/careers",
        "canonical_url": "https://www.anthropic.com/careers",
        "description": "Seeking a Senior Fullstack AI Engineer with deep React, Python, Three.js, and LLM orchestration expertise.",
        "employment_type": "Full-Time (Remote)",
        "site": "LinkedIn",
        "is_remote": True,
        "skills": ["React", "Python", "Three.js", "REST APIs", "TypeScript", "TailwindCSS"]
    },
    {
        "id": "demo_job_2",
        "title": "Frontend Architect - 3D & WebGL",
        "company": "Stripe",
        "location": "Bangalore, India (Hybrid)",
        "salary": "INR 38,00,000 - 52,00,000",
        "job_url": "https://stripe.com/jobs",
        "canonical_url": "https://stripe.com/jobs",
        "description": "Build next-generation payment telemetry visualization and 3D dashboards using React, Three.js, WebGL, TailwindCSS.",
        "employment_type": "Full-Time",
        "site": "Indeed",
        "is_remote": False,
        "skills": ["React", "Three.js", "TailwindCSS", "TypeScript", "Git"]
    },
    {
        "id": "demo_job_3",
        "title": "Lead Python & Cloud Platform Engineer",
        "company": "Snowflake",
        "location": "Hyderabad / Remote",
        "salary": "INR 35,00,000 - 48,00,000",
        "job_url": "https://careers.snowflake.com",
        "canonical_url": "https://careers.snowflake.com",
        "description": "Architect high-throughput REST APIs, data pipelines, and microservices in Python, Docker, PostgreSQL, and Kubernetes.",
        "employment_type": "Full-Time",
        "site": "Glassdoor",
        "is_remote": True,
        "skills": ["Python", "PostgreSQL", "Docker", "REST APIs"]
    }
]

@router.post("/search", response_model=JobSearchResponse)
def search_jobs_endpoint(
    req: JobSearchRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    # 1. If explicit Demo Mode is requested
    if req.demo_mode:
        profile_dict = {}
        if current_user and current_user.resume_profile:
            rp = current_user.resume_profile
            profile_dict = {
                "skills": json.loads(rp.skills) if rp.skills else [],
                "target_roles": json.loads(rp.target_roles) if rp.target_roles else [],
                "location": current_user.preferences.location if current_user.preferences else "India"
            }
        
        demo_results = []
        for dj in DEMO_JOBS_SEED:
            match_res = calculate_match_pipeline(profile_dict, dj)
            item = dict(dj)
            item["match_score"] = match_res["match_score"]
            item["matching_skills"] = match_res["matching_skills"]
            item["missing_skills"] = match_res["missing_skills"]
            item["saved"] = False
            item["applied"] = False
            item["status"] = "Saved"
            demo_results.append(JobOut(**item))

        return JobSearchResponse(
            success=True,
            data=demo_results,
            total=len(demo_results),
            source="demo",
            message="Explicit Demo Mode Active. Displaying curated sample job dataset."
        )

    # 2. Execute Real Scraper across Multi-Portals
    try:
        scraped_raw = execute_job_search(
            search_term=req.role,
            location=req.location,
            count=req.count,
            selected_sites=req.sites,
            is_remote=req.is_remote
        )
    except Exception as e:
        logger.error(f"Scraper execution error: {e}")
        return JobSearchResponse(
            success=False,
            data=[],
            total=0,
            source="error",
            error={"code": "SCRAPER_FAILED", "message": "Failed to aggregate live postings from job portals. Please try again."}
        )

    if not scraped_raw:
        return JobSearchResponse(
            success=True,
            data=[],
            total=0,
            source="live",
            message=f"No active postings found matching '{req.role}' in '{req.location}'. Try broadening your search terms or location."
        )

    # 3. User Context for Scoring & Persistence
    profile_dict = {}
    saved_ids = set()
    applied_ids = set()
    
    if current_user:
        if current_user.resume_profile:
            rp = current_user.resume_profile
            profile_dict = {
                "skills": json.loads(rp.skills) if rp.skills else [],
                "target_roles": json.loads(rp.target_roles) if rp.target_roles else [],
                "location": current_user.preferences.location if current_user.preferences else req.location
            }
        saved_jobs_records = db.query(SavedJob).filter(SavedJob.user_id == current_user.id).all()
        saved_ids = {sj.job_id for sj in saved_jobs_records}
        
        apps_records = db.query(Application).filter(Application.user_id == current_user.id).all()
        applied_ids = {a.job_id for a in apps_records}

    # 4. Save/Upsert Jobs in DB and attach matching scores
    results = []
    for raw_job in scraped_raw:
        match_res = calculate_match_pipeline(profile_dict, raw_job)
        job_id = raw_job["id"]

        # Upsert job record
        db_job = db.query(Job).filter(Job.id == job_id).first()
        if not db_job:
            db_job = Job(
                id=job_id,
                title=raw_job["title"],
                company=raw_job["company"],
                location=raw_job["location"],
                description=raw_job.get("description", ""),
                salary=raw_job.get("salary", "Not Publicly Available"),
                employment_type=raw_job.get("employment_type", "Full-Time"),
                site=raw_job.get("site", "Aggregator"),
                source_url=raw_job.get("source_url", ""),
                canonical_url=raw_job.get("canonical_url", ""),
                is_remote=raw_job.get("is_remote", False),
                skills=json.dumps(raw_job.get("skills", [])),
                match_score=match_res["match_score"]
            )
            db.add(db_job)

        is_saved = job_id in saved_ids
        is_applied = job_id in applied_ids

        job_out = JobOut(
            id=job_id,
            title=raw_job["title"],
            company=raw_job["company"],
            location=raw_job["location"],
            description=raw_job.get("description", ""),
            salary=raw_job.get("salary", "Not Publicly Available"),
            employment_type=raw_job.get("employment_type", "Full-Time"),
            site=raw_job.get("site", "Aggregator"),
            job_url=raw_job.get("job_url", ""),
            canonical_url=raw_job.get("canonical_url", ""),
            is_remote=raw_job.get("is_remote", False),
            skills=raw_job.get("skills", []),
            match_score=match_res["match_score"],
            matching_skills=match_res["matching_skills"],
            missing_skills=match_res["missing_skills"],
            saved=is_saved,
            applied=is_applied,
            status="Applied" if is_applied else ("Saved" if is_saved else "Saved")
        )
        results.append(job_out)

    try:
        db.commit()
    except Exception as e:
        db.rollback()
        logger.warning(f"Error persisting jobs to database: {e}")

    return JobSearchResponse(
        success=True,
        data=results,
        total=len(results),
        source="live",
        message=f"Successfully aggregated {len(results)} live opportunities."
    )

@router.get("/saved")
def get_saved_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    saved_records = db.query(SavedJob).filter(SavedJob.user_id == current_user.id).all()
    saved_jobs = []
    for sr in saved_records:
        if sr.job:
            j = sr.job
            saved_jobs.append(JobOut(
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
                saved=True,
                status="Saved"
            ))
    return saved_jobs

@router.post("/saved/{job_id}")
def toggle_save_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    existing = db.query(SavedJob).filter(
        SavedJob.user_id == current_user.id,
        SavedJob.job_id == job_id
    ).first()

    if existing:
        db.delete(existing)
        db.commit()
        return {"saved": False, "message": "Job removed from saved."}
    else:
        # Check job exists
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        new_saved = SavedJob(
            id=f"sav_{uuid.uuid4().hex[:16]}",
            user_id=current_user.id,
            job_id=job_id
        )
        db.add(new_saved)
        db.commit()
        return {"saved": True, "message": "Job added to saved list."}

@router.get("/export")
def export_jobs_csv(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    import io, csv
    
    jobs = db.query(Job).order_by(Job.created_at.desc()).limit(100).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Job ID", "Title", "Company", "Location", "Salary", "Site", "Employment Type", "Match Score", "URL"])
    
    for j in jobs:
        writer.writerow([
            j.id,
            j.title,
            j.company,
            j.location,
            j.salary,
            j.site,
            j.employment_type,
            j.match_score,
            j.canonical_url or j.source_url
        ])
    
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=hirelogix_jobs_export.csv"}
    )

