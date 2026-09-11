from sqlalchemy import Column, String, Text, Boolean, Integer, DateTime, func
from backend.database import Base

class Job(Base):
    __tablename__ = "jobs"

    id = Column(String(128), primary_key=True, index=True)
    title = Column(String(255), nullable=False, index=True)
    company = Column(String(255), nullable=False, index=True)
    location = Column(String(255), nullable=False, index=True)
    description = Column(Text, default="")
    salary = Column(String(128), default="Not Publicly Available")
    employment_type = Column(String(64), default="Full-Time")
    site = Column(String(64), default="Aggregator")
    source_url = Column(String(512), default="")
    canonical_url = Column(String(512), default="")
    is_remote = Column(Boolean, default=False)
    skills = Column(Text, default="[]")  # JSON encoded string of extracted skills
    match_score = Column(Integer, default=0)
    scraped_at = Column(DateTime, default=func.now())
    created_at = Column(DateTime, default=func.now())
