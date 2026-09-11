from backend.schemas.auth import RegisterRequest, LoginRequest, UserOut, TokenResponse, TokenData
from backend.schemas.job import JobSearchRequest, JobOut, JobSearchResponse
from backend.schemas.resume import ResumeParseTextRequest, ResumeProfileUpdate, ResumeProfileOut, ResumeParseResponse
from backend.schemas.application import ApplicationCreate, ApplicationUpdate, ApplicationOut
from backend.schemas.match import MatchRequest, MatchResponse
from backend.schemas.email import EmailGenerateRequest, EmailGenerateResponse
from backend.schemas.outreach import OutreachRequest, OutreachResponse
from backend.schemas.ats import ATSAnalyzeRequest, ATSAnalyzeResponse
from backend.schemas.tailor import ResumeTailorRequest, ResumeTailorResponse
from backend.schemas.recruiter import RecruiterContactOut, RecruiterDiscoveryRequest, RecruiterDiscoveryResponse

__all__ = [
    "RegisterRequest",
    "LoginRequest",
    "UserOut",
    "TokenResponse",
    "TokenData",
    "JobSearchRequest",
    "JobOut",
    "JobSearchResponse",
    "ResumeParseTextRequest",
    "ResumeProfileUpdate",
    "ResumeProfileOut",
    "ResumeParseResponse",
    "ApplicationCreate",
    "ApplicationUpdate",
    "ApplicationOut",
    "MatchRequest",
    "MatchResponse",
    "EmailGenerateRequest",
    "EmailGenerateResponse",
    "OutreachRequest",
    "OutreachResponse",
    "ATSAnalyzeRequest",
    "ATSAnalyzeResponse",
    "ResumeTailorRequest",
    "ResumeTailorResponse",
    "RecruiterContactOut",
    "RecruiterDiscoveryRequest",
    "RecruiterDiscoveryResponse"
]

