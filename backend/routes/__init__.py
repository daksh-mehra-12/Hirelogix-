from fastapi import APIRouter
from backend.routes.auth import router as auth_router
from backend.routes.jobs import router as jobs_router
from backend.routes.resume import router as resume_router
from backend.routes.applications import router as applications_router
from backend.routes.match import router as match_router
from backend.routes.email import router as email_router
from backend.routes.outreach import router as outreach_router
from backend.routes.ats import router as ats_router
from backend.routes.tailor import router as tailor_router
from backend.routes.holographic import router as holographic_router

api_router = APIRouter(prefix="/api")

api_router.include_router(auth_router)
api_router.include_router(jobs_router)
api_router.include_router(resume_router)
api_router.include_router(applications_router)
api_router.include_router(match_router)
api_router.include_router(email_router)
api_router.include_router(outreach_router)
api_router.include_router(ats_router)
api_router.include_router(tailor_router)
api_router.include_router(holographic_router)

__all__ = ["api_router"]
