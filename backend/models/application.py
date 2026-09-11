from sqlalchemy import Column, String, Text, DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import relationship
from backend.database import Base

class Application(Base):
    __tablename__ = "applications"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(128), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Status: 'Saved', 'Resume Optimized', 'Applied', 'Recruiter Contacted', 'Follow-up Due', 'Interview', 'Offer', 'Rejected'
    status = Column(String(64), default="Saved", index=True, nullable=False)
    notes = Column(Text, default="")
    next_action = Column(String(255), default="")
    next_action_date = Column(DateTime, nullable=True)
    applied_at = Column(DateTime, nullable=True)
    
    # Recruiter & Follow-up tracking
    recruiter_name = Column(String(255), default="")
    recruiter_email = Column(String(255), default="")
    recruiter_contacted_at = Column(DateTime, nullable=True)
    follow_up_date = Column(DateTime, nullable=True)

    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

    __table_args__ = (
        UniqueConstraint("user_id", "job_id", name="uq_user_job_application"),
    )

    # Relationships
    user = relationship("User", back_populates="applications")
    job = relationship("Job")
