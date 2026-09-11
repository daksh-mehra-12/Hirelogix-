from sqlalchemy import Column, String, Boolean, DateTime, func
from backend.database import Base

class RecruiterContact(Base):
    __tablename__ = "recruiter_contacts"

    id = Column(String(128), primary_key=True, index=True)
    company = Column(String(255), nullable=False, index=True)
    company_normalized = Column(String(255), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    role = Column(String(255), nullable=False)
    department = Column(String(128), default="Human Resources")
    linkedin_url = Column(String(512), default="")
    email = Column(String(255), default="")
    phone = Column(String(64), default="")
    location = Column(String(255), default="")
    source = Column(String(128), default="Public Professional Directory")
    source_url = Column(String(512), default="")
    relevance = Column(String(32), default="High")  # "High", "Medium", "Standard"
    verified = Column(Boolean, default=False)
    verified_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now())
