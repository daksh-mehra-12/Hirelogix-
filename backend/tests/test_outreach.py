import os
import sys
import unittest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.database import init_db
from backend.services.outreach_generator import generate_outreach_content
from backend.services.recruiter_finder import (
    discover_recruiter_contacts_for_company,
    calculate_recruiter_relevance,
    deduplicate_and_merge_recruiters
)

# Ensure all database tables including recruiter_contacts exist
init_db()

client = TestClient(app)

class TestHROutreachAndRecruiterDiscovery(unittest.TestCase):


    def test_linkedin_outreach_generation(self):
        profile = {
            "name": "Alex Rivera",
            "skills": ["Python", "FastAPI", "React", "PostgreSQL"],
            "total_experience_years": 4
        }
        res = generate_outreach_content(
            hr_name="Sarah Jenkins",
            hr_role="Senior Technical Recruiter",
            company_name="Anthropic",
            job_role="Senior Full Stack AI Engineer",
            purpose="Job Application & Networking",
            platform="LinkedIn",
            user_profile=profile
        )
        self.assertTrue(res["success"])
        self.assertEqual(res["platform"], "LinkedIn")
        self.assertIn("Sarah", res["linkedin_connection_note"])
        self.assertIn("Alex", res["linkedin_connection_note"])
        self.assertLessEqual(len(res["linkedin_connection_note"]), 300)
        self.assertIn("Anthropic", res["linkedin_follow_up"])

    def test_email_outreach_generation_with_recipient(self):
        profile = {
            "name": "Alex Rivera",
            "skills": ["Python", "FastAPI", "Docker"],
            "total_experience_years": 3,
            "email": "alex.rivera@engineer.dev"
        }
        res = generate_outreach_content(
            hr_name="Michael Scott",
            hr_role="Talent Acquisition Lead",
            hr_email="careers@dundermifflin.com",
            company_name="Dunder Mifflin Tech",
            job_role="Backend Developer",
            purpose="Job Application & Networking",
            platform="Email",
            user_profile=profile
        )
        self.assertTrue(res["success"])
        self.assertEqual(res["platform"], "Email")
        self.assertIn("Backend Developer", res["email_subject"])
        self.assertIn("Michael", res["email_body"])
        self.assertIn("Alex Rivera", res["email_body"])
        self.assertIn("careers%40dundermifflin.com", res["gmail_url"])
        self.assertIn("careers@dundermifflin.com", res["mailto_url"])

    def test_outreach_endpoint(self):
        res = client.post("/api/outreach/generate", json={
            "hr_name": "Recruiting Team",
            "hr_role": "Technical Recruiter",
            "company_name": "Stripe",
            "job_role": "Platform Engineer",
            "platform": "LinkedIn",
            "profile": {"name": "Test Candidate", "skills": ["Python", "AWS"]}
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("linkedin_connection_note", data)

    def test_recruiter_discovery_service(self):
        # Discover recruiters for HCLTech
        res = discover_recruiter_contacts_for_company(
            company="HCLTech",
            job_title="Software Engineer",
            location="India"
        )
        self.assertTrue(res["success"])
        self.assertGreaterEqual(len(res["contacts"]), 1)
        
        # Check field structure
        c = res["contacts"][0]
        self.assertIn("name", c)
        self.assertIn("role", c)
        self.assertIn("linkedin_url", c)
        self.assertIn("source", c)
        self.assertIn("relevance", c)
        # Real discovered LinkedIn URL only
        if c["linkedin_url"]:
            self.assertTrue(c["linkedin_url"].startswith("https://"))

    def test_recruiter_discovery_endpoint(self):
        res = client.post("/api/outreach/recruiters/discover", json={
            "company": "Anthropic",
            "job_title": "AI Systems Engineer",
            "location": "Remote"
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["company"], "Anthropic")
        self.assertIsInstance(data["contacts"], list)
        if len(data["contacts"]) > 0:
            first = data["contacts"][0]
            self.assertTrue(len(first["name"]) > 0)
            self.assertIn("role", first)

    def test_recruiter_cached_endpoint(self):
        client.post("/api/outreach/recruiters/discover", json={
            "company": "Stripe",
            "job_title": "Software Engineer",
            "location": "India"
        })
        res = client.get("/api/outreach/recruiters/Stripe")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIsInstance(data["contacts"], list)

    def test_recruiter_relevance_ranking(self):
        rel_high = calculate_recruiter_relevance(
            recruiter_role="Senior Technical Recruiter",
            department="Engineering Talent Acquisition",
            job_title="Senior Python Engineer"
        )
        self.assertEqual(rel_high, "High")

        rel_medium = calculate_recruiter_relevance(
            recruiter_role="Campus Recruiter",
            department="University Relations",
            job_title="Software Engineer"
        )
        self.assertIn(rel_medium, ["Medium", "Standard", "High"])

    def test_deduplicate_and_merge_recruiters(self):
        duplicates = [
            {
                "name": "Sarah Maryam",
                "role": "HR Operations",
                "linkedin_url": "https://linkedin.com/in/sarah",
                "email": "",
                "source": "LinkedIn"
            },
            {
                "name": "Sarah Maryam",
                "role": "HR Operations • Recruitment",
                "linkedin_url": "https://linkedin.com/in/sarah",
                "email": "sarah.m@company.com",
                "source": "Company Website"
            }
        ]
        merged = deduplicate_and_merge_recruiters(duplicates)
        self.assertEqual(len(merged), 1)
        self.assertEqual(merged[0]["name"], "Sarah Maryam")
        self.assertEqual(merged[0]["email"], "sarah.m@company.com")

    def test_cover_letter_generation_endpoint(self):
        res = client.post("/api/outreach/cover-letter", json={
            "company_name": "Databricks",
            "job_role": "Distributed Systems Engineer",
            "hr_name": "Alex Mercer",
            "profile": {
                "name": "Dev User",
                "skills": ["Spark", "Scala", "Python", "Kubernetes"],
                "total_experience_years": 4
            }
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("Databricks", data["cover_letter"])
        self.assertIn("Distributed Systems Engineer", data["cover_letter"])
        self.assertIn("Spark", data["cover_letter"])
        self.assertGreater(data["word_count"], 50)

    def test_outreach_includes_cover_letter(self):
        res = client.post("/api/outreach/generate", json={
            "company_name": "Netflix",
            "job_role": "Platform Engineer",
            "platform": "Email",
            "profile": {"name": "Candidate A", "skills": ["Go", "AWS", "Docker"]}
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("cover_letter", data)
        self.assertIn("Netflix", data["cover_letter"])

if __name__ == "__main__":
    unittest.main()
