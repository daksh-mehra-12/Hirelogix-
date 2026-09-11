import os
import sys
import unittest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.services.auth_service import hash_password, verify_password, create_access_token, decode_access_token

client = TestClient(app)

class TestAuthService(unittest.TestCase):

    def test_bcrypt_hashing(self):
        pwd = "secure_password_123!"
        hashed = hash_password(pwd)
        self.assertTrue(hashed.startswith("$2b$"))
        self.assertTrue(verify_password(pwd, hashed))
        self.assertFalse(verify_password("wrong_password", hashed))

    def test_jwt_token_creation_and_decoding(self):
        data = {"sub": "usr_test_123", "email": "test@engineer.dev"}
        token = create_access_token(data)
        decoded = decode_access_token(token)
        self.assertIsNotNone(decoded)
        self.assertEqual(decoded.get("sub"), "usr_test_123")
        self.assertEqual(decoded.get("email"), "test@engineer.dev")

    def test_register_and_login_flow(self):
        import uuid
        unique_email = f"user_{uuid.uuid4().hex[:8]}@engineer.dev"
        
        # 1. Register
        reg_payload = {
            "name": "Integration User",
            "email": unique_email,
            "password": "strongpassword123",
            "target_role": "Backend Developer",
            "location": "Bangalore, India",
            "skills": ["Python", "FastAPI", "Docker"]
        }
        res_reg = client.post("/api/auth/register", json=reg_payload)
        self.assertEqual(res_reg.status_code, 200)
        reg_data = res_reg.json()
        self.assertIn("access_token", reg_data)
        self.assertEqual(reg_data["user"]["email"], unique_email)
        token = reg_data["access_token"]

        # 2. Duplicate Registration Rejection
        res_dup = client.post("/api/auth/register", json=reg_payload)
        self.assertEqual(res_dup.status_code, 400)

        # 3. Login with Correct Password
        res_login = client.post("/api/auth/login", json={
            "email": unique_email,
            "password": "strongpassword123"
        })
        self.assertEqual(res_login.status_code, 200)
        self.assertIn("access_token", res_login.json())

        # 4. Login with Wrong Password
        res_bad_login = client.post("/api/auth/login", json={
            "email": unique_email,
            "password": "wrong_password"
        })
        self.assertEqual(res_bad_login.status_code, 401)

        # 5. Access /api/auth/me with Token
        res_me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(res_me.status_code, 200)
        self.assertEqual(res_me.json()["user"]["email"], unique_email)

        # 6. Access /api/auth/me without Token
        res_unauth = client.get("/api/auth/me")
        self.assertEqual(res_unauth.status_code, 401)

if __name__ == "__main__":
    unittest.main()
