import logging
from fastapi import APIRouter, HTTPException
from backend.schemas.ats import ATSAnalyzeRequest, ATSAnalyzeResponse
from backend.services.ats_analyzer import analyze_resume_ats

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ats", tags=["ATS Compatibility Analyzer"])

@router.post("/analyze", response_model=ATSAnalyzeResponse)
def analyze_resume_ats_endpoint(req: ATSAnalyzeRequest):
    try:
        report = analyze_resume_ats(
            resume_text=req.resume_text,
            jd_text=req.jd_text
        )
        return ATSAnalyzeResponse(success=True, **report)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.error(f"ATS analysis error: {e}")
        return ATSAnalyzeResponse(
            success=False,
            overall_score=0,
            score_title="ATS Analysis Error",
            breakdown={},
            error=f"ATS analysis encountered an error: {str(e)}"
        )
