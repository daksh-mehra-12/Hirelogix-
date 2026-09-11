import os
import sys
import unittest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.services.resume_parser import parse_resume_content, validate_is_resume

client = TestClient(app)

class TestResumeParser(unittest.TestCase):

    def test_parse_valid_resume_text(self):
        sample_text = """
        John Doe
        john.doe@email.com | +1 555 123 4567
        San Francisco, CA

        Summary:
        Senior Fullstack Engineer with 5+ years of experience in Python, React, PostgreSQL, and Docker.

        Experience:
        Software Engineer at Acme Corp (2020 - Present)
        - Developed REST APIs with FastAPI and PostgreSQL.
        - Deployed microservices using Docker and Kubernetes.

        Education:
        B.S. in Computer Science, University of California (2019)

        Skills:
        Python, JavaScript, React, FastAPI, Docker, Kubernetes, SQL, Git
        """
        is_valid, _ = validate_is_resume(sample_text)
        self.assertTrue(is_valid)

        parsed = parse_resume_content(sample_text)
        self.assertIn("Python", parsed["skills"])
        self.assertIn("Docker", parsed["skills"])
        self.assertEqual(parsed["email"], "john.doe@email.com")

    def test_reject_invoice_pdf_text(self):
        invoice_text = """
        TAX INVOICE #INV-2024-8891
        Bill To: Acme Services Pvt Ltd
        Ship To: 123 Industrial Estate, Sector 5
        Date: 2024-04-15
        GSTIN: 29AAAAA0000A1Z5

        Items Purchased:
        1. Cloud Server Hosting (30 Days) - $450.00
        2. Domain Registration - $25.00
        
        Subtotal: $475.00
        Tax (18%): $85.50
        Total Amount Due: $560.50
        Terms and Conditions: Payment due within 15 days of invoice date.
        """
        is_valid, reason = validate_is_resume(invoice_text)
        self.assertFalse(is_valid)
        self.assertIn("invoice", reason.lower())

        with self.assertRaises(ValueError):
            parse_resume_content(invoice_text)

    def test_reject_random_book_chapter_text(self):
        book_text = """
        Chapter 1: The Foundations of Modern Physics
        Published by Academic Press, All Rights Reserved.
        Table of Contents:
        1.1 Classical Mechanics and Thermodynamics
        1.2 Special Relativity Concepts
        ISBN: 978-3-16-148410-0
        """
        is_valid, _ = validate_is_resume(book_text)
        self.assertFalse(is_valid)

        with self.assertRaises(ValueError):
            parse_resume_content(book_text)

    def test_parse_empty_resume_text_raises_error(self):
        with self.assertRaises(ValueError):
            parse_resume_content("   ")

    def test_parse_text_endpoint(self):
        res = client.post("/api/resume/parse-text", json={
            "text": "Jane Smith\njane@engineer.dev\n\nSkills:\nPython, Django, and PostgreSQL.\n\nExperience:\nBackend Engineer at TechCorp."
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("Python", data["data"]["skills"])

    def test_parse_file_unsupported_format(self):
        res = client.post("/api/resume/parse-file", files={
            "file": ("resume.exe", b"invalid executable payload", "application/octet-stream")
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertFalse(data["success"])
        self.assertIn("Unsupported file format", data["error"])

    def test_parse_file_invoice_rejection(self):
        invoice_bytes = b"TAX INVOICE\nBill To: John Doe\nTotal Amount Due: $1000\nGSTIN: 12345"
        res = client.post("/api/resume/parse-file", files={
            "file": ("invoice.txt", invoice_bytes, "text/plain")
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertFalse(data["success"])
        self.assertIn("invoice", data["error"].lower())

    def test_parse_file_size_limit_rejection(self):
        # 11MB oversized payload
        oversized = b"a" * (11 * 1024 * 1024)
        res = client.post("/api/resume/parse-file", files={
            "file": ("giant_resume.txt", oversized, "text/plain")
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertFalse(data["success"])
        self.assertIn("10mb", data["error"].lower())

    def test_parse_file_success_includes_text(self):
        resume_payload = (
            b"Sarah Connor\n"
            b"sarah@sky.net | +1 555 987 6543\n\n"
            b"Experience:\n"
            b"Lead Systems Engineer at TechCorp\n"
            b"- Architected distributed microservices in Python and Go.\n"
            b"- Reduced latency by 40% using Redis and Kafka.\n\n"
            b"Education:\n"
            b"B.S. in Computer Engineering, MIT\n\n"
            b"Skills:\n"
            b"Python, Go, Docker, Kubernetes, AWS, PostgreSQL, Redis\n"
        )
        res = client.post("/api/resume/parse-file", files={
            "file": ("sarah_resume.txt", resume_payload, "text/plain")
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("text", data["data"])
        self.assertIn("raw_text", data["data"])
        self.assertIn("Sarah Connor", data["data"]["text"])
        self.assertIn("Python", data["data"]["skills"])

if __name__ == "__main__":
    unittest.main()
