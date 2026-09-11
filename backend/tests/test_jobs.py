import os
import sys
import unittest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.services.scraper.base import (
    normalize_text,
    normalize_url,
    normalize_company_name,
    format_salary,
    deduplicate_jobs
)

client = TestClient(app)

class TestJobScraperAndServices(unittest.TestCase):

    def test_url_normalization(self):
        self.assertEqual(normalize_url("http://www.google.com/careers/"), "https://google.com/careers")
        self.assertEqual(normalize_url("wipro.com"), "https://wipro.com")
        self.assertEqual(normalize_url(""), "")
        self.assertEqual(normalize_url("Not Available"), "")

    def test_text_and_company_normalization(self):
        self.assertEqual(normalize_text("   Senior Software Engineer   "), "Senior Software Engineer")
        self.assertEqual(normalize_text(None), "Not Available")
        self.assertEqual(normalize_company_name("Microsoft Corporation, Inc."), "Microsoft")
        self.assertEqual(normalize_company_name("Infosys Ltd."), "Infosys")

    def test_salary_formatting(self):
        self.assertEqual(format_salary(120000, 180000, "USD"), "$120,000 - $180,000 / yr")
        self.assertEqual(format_salary(2500000, 3500000, "INR"), "₹25.0L - ₹35.0L / yr")
        self.assertEqual(format_salary(None, None), "Not Publicly Available")

    def test_deduplication(self):
        jobs = [
            {"company": "Google", "title": "Software Engineer", "location": "Bangalore", "canonical_url": "https://google.com/j1"},
            {"company": "Google Inc", "title": "Software Engineer", "location": "Bangalore", "canonical_url": "https://google.com/j2"},
            {"company": "Amazon", "title": "SDE II", "location": "Hyderabad", "canonical_url": "https://amazon.com/j3"}
        ]
        deduped = deduplicate_jobs(jobs)
        self.assertEqual(len(deduped), 2)
        self.assertEqual(deduped[0]["company"], "Google")
        self.assertEqual(deduped[1]["company"], "Amazon")

    def test_demo_mode_search_endpoint(self):
        res = client.post("/api/jobs/search", json={
            "role": "Python Developer",
            "location": "India",
            "count": 5,
            "demo_mode": True
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["source"], "demo")
        self.assertGreaterEqual(len(data["data"]), 1)

    def test_export_jobs_csv(self):
        res = client.get("/api/jobs/export")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.headers["content-type"], "text/csv; charset=utf-8")
        self.assertIn("Job ID", res.text)

if __name__ == "__main__":
    unittest.main()
