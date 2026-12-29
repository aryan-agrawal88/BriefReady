from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase


class AccountApiTests(APITestCase):
    def test_registration_creates_user_and_profile(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "new-briefready-user",
                "email": "new@example.test",
                "password": "Long-safe-password-489!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201, response.data)
        user = get_user_model().objects.get(username="new-briefready-user")
        self.assertTrue(hasattr(user, "profile"))

    def test_duplicate_email_registration_is_rejected(self):
        user_model = get_user_model()
        user_model.objects.create_user(
            username="existing-email",
            email="taken@example.test",
            password="Long-safe-password-489!",
        )

        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "another-user",
                "email": "TAKEN@example.test",
                "password": "Long-safe-password-489!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(user_model.objects.count(), 1)

    def test_profile_requires_authentication(self):
        response = self.client.get("/api/auth/profile/")

        self.assertEqual(response.status_code, 403)

    def test_session_login_and_logout(self):
        get_user_model().objects.create_user(
            username="session-user",
            email="session@example.test",
            password="Long-safe-password-489!",
        )
        login_response = self.client.post(
            "/api/auth/login/",
            {
                "username": "session-user",
                "password": "Long-safe-password-489!",
            },
            format="json",
        )
        self.assertEqual(login_response.status_code, 200, login_response.data)

        self.client.force_authenticate(user=None)
        me_response = self.client.get("/api/auth/me/")
        self.assertEqual(me_response.status_code, 200, me_response.data)
        self.assertEqual(me_response.data["username"], "session-user")

        logout_response = self.client.post("/api/auth/logout/", {}, format="json")
        self.assertEqual(logout_response.status_code, 204)
