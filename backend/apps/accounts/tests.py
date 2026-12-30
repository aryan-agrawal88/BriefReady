from urllib.parse import parse_qs, urlparse

from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.test import RequestFactory, override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APIClient, APITestCase

from apps.accounts.views import (
    INVALID_RESET_TOKEN_MESSAGE,
    PASSWORD_RESET_GENERIC_MESSAGE,
)
from apps.accounts.models import UserProfile
from apps.clarifications.models import ClarificationAnswer, ClarificationQuestion
from apps.projects.models import Project, ProjectSource, ProjectVersion
from apps.prototypes.models import PrototypeConfiguration
from apps.requirements.models import Requirement
from apps.sharing.models import ClientQuestionnaire, ProjectShare
from config.admin import StaffReadOnlyModelAdmin

User = get_user_model()
SAFE_PASSWORD = "Long-safe-password-489!"
NEW_SAFE_PASSWORD = "Another-strong-password-912!"


class AdminVisibilityTests(APITestCase):
    def test_project_data_is_registered_read_only_without_share_digests(self):
        user = User.objects.create_superuser(
            username="admin-visibility",
            email="admin@example.test",
            password=SAFE_PASSWORD,
        )
        request = RequestFactory().get("/admin/")
        request.user = user
        models = (
            UserProfile,
            Project,
            ProjectSource,
            ProjectVersion,
            Requirement,
            ClarificationQuestion,
            ClarificationAnswer,
            PrototypeConfiguration,
            ProjectShare,
            ClientQuestionnaire,
        )

        for model in models:
            with self.subTest(model=model.__name__):
                model_admin = admin.site._registry[model]
                self.assertIsInstance(model_admin, StaffReadOnlyModelAdmin)
                self.assertTrue(model_admin.has_view_permission(request))
                self.assertFalse(model_admin.has_add_permission(request))
                self.assertFalse(model_admin.has_change_permission(request))
                self.assertFalse(model_admin.has_delete_permission(request))

        self.assertIn("token_digest", admin.site._registry[ProjectShare].exclude)
        self.assertIn(
            "token_digest",
            admin.site._registry[ClientQuestionnaire].exclude,
        )


class AccountApiTests(APITestCase):
    def setUp(self):
        cache.clear()

    def test_registration_creates_user_and_profile(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "new-briefready-user",
                "email": "new@example.test",
                "password": SAFE_PASSWORD,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201, response.data)
        user = User.objects.get(username="new-briefready-user")
        self.assertTrue(hasattr(user, "profile"))

    def test_duplicate_email_registration_is_rejected(self):
        User.objects.create_user(
            username="existing-email",
            email="taken@example.test",
            password=SAFE_PASSWORD,
        )

        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "another-user",
                "email": "TAKEN@example.test",
                "password": SAFE_PASSWORD,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(User.objects.count(), 1)

    def test_profile_requires_authentication(self):
        response = self.client.get("/api/auth/profile/")
        self.assertEqual(response.status_code, 403)

    def test_session_login_and_logout(self):
        User.objects.create_user(
            username="session-user",
            email="session@example.test",
            password=SAFE_PASSWORD,
        )
        login_response = self.client.post(
            "/api/auth/login/",
            {
                "username": "session-user",
                "password": SAFE_PASSWORD,
            },
            format="json",
        )
        self.assertEqual(login_response.status_code, 200, login_response.data)
        self.assertTrue(self.client.session.get_expire_at_browser_close())

        me_response = self.client.get("/api/auth/me/")
        self.assertEqual(me_response.status_code, 200, me_response.data)
        self.assertEqual(me_response.data["username"], "session-user")

        logout_response = self.client.post("/api/auth/logout/", {}, format="json")
        self.assertEqual(logout_response.status_code, 204)

        me_after_logout = self.client.get("/api/auth/me/")
        self.assertEqual(me_after_logout.status_code, 403)

    def test_login_with_email_case_insensitive(self):
        User.objects.create_user(
            username="khyati",
            email="khyati@example.test",
            password=SAFE_PASSWORD,
        )
        response = self.client.post(
            "/api/auth/login/",
            {
                "username": "KHYATI@EXAMPLE.TEST",
                "password": SAFE_PASSWORD,
                "remember_me": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["username"], "khyati")
        self.assertFalse(self.client.session.get_expire_at_browser_close())

    def test_invalid_login_does_not_enumerate_accounts(self):
        User.objects.create_user(
            username="known-user",
            email="known@example.test",
            password=SAFE_PASSWORD,
        )
        wrong_password_username = self.client.post(
            "/api/auth/login/",
            {"username": "known-user", "password": "wrong-password-123"},
            format="json",
        )
        wrong_password_email = self.client.post(
            "/api/auth/login/",
            {"username": "known@example.test", "password": "wrong-password-123"},
            format="json",
        )
        unknown_account = self.client.post(
            "/api/auth/login/",
            {"username": "missing@example.test", "password": "wrong-password-123"},
            format="json",
        )

        for res in (wrong_password_username, wrong_password_email, unknown_account):
            self.assertEqual(res.status_code, 403)
        self.assertEqual(
            wrong_password_username.data["error"]["details"],
            unknown_account.data["error"]["details"],
        )
        self.assertEqual(
            wrong_password_email.data["error"]["details"],
            unknown_account.data["error"]["details"],
        )

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        FRONTEND_BASE_URL="https://app.briefready.test",
    )
    def test_password_reset_request_sends_email_without_enumeration(self):
        User.objects.create_user(
            username="reset-user",
            email="reset@example.test",
            password=SAFE_PASSWORD,
        )

        known_response = self.client.post(
            "/api/auth/password-reset/",
            {"email": "RESET@example.test"},
            format="json",
        )
        self.assertEqual(known_response.status_code, 200)
        self.assertEqual(known_response.data["detail"], PASSWORD_RESET_GENERIC_MESSAGE)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["reset@example.test"])
        self.assertIn("https://app.briefready.test/reset-password?", mail.outbox[0].body)

        unknown_response = self.client.post(
            "/api/auth/password-reset/",
            {"email": "nobody@example.test"},
            format="json",
        )
        self.assertEqual(unknown_response.status_code, 200)
        self.assertEqual(unknown_response.data["detail"], PASSWORD_RESET_GENERIC_MESSAGE)
        self.assertEqual(len(mail.outbox), 1)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        FRONTEND_BASE_URL="https://app.briefready.test",
    )
    def test_password_reset_confirm_valid_reused_and_session_invalidation(self):
        User.objects.create_user(
            username="reset-flow",
            email="flow@example.test",
            password=SAFE_PASSWORD,
        )

        # Log in first to verify password reset invalidates existing sessions.
        login_res = self.client.post(
            "/api/auth/login/",
            {"username": "reset-flow", "password": SAFE_PASSWORD},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)

        self.client.post(
            "/api/auth/password-reset/",
            {"email": "flow@example.test"},
            format="json",
        )
        self.assertEqual(len(mail.outbox), 1)
        body_lines = mail.outbox[0].body.splitlines()
        reset_url = next(line for line in body_lines if line.startswith("https://"))
        query = parse_qs(urlparse(reset_url).query)
        uid = query["uid"][0]
        token = query["token"][0]

        confirm_response = self.client.post(
            "/api/auth/password-reset/confirm/",
            {
                "uid": uid,
                "token": token,
                "new_password": NEW_SAFE_PASSWORD,
            },
            format="json",
        )
        self.assertEqual(confirm_response.status_code, 200, confirm_response.data)

        # Existing session is now invalidated because password hash changed.
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 403)

        # Reusing the same token must fail.
        reuse_response = self.client.post(
            "/api/auth/password-reset/confirm/",
            {
                "uid": uid,
                "token": token,
                "new_password": "Third-strong-password-777!",
            },
            format="json",
        )
        self.assertEqual(reuse_response.status_code, 400)
        self.assertEqual(
            str(reuse_response.data["error"]["details"]["detail"]),
            INVALID_RESET_TOKEN_MESSAGE,
        )

        # Old password rejected, new password accepted.
        old_login = self.client.post(
            "/api/auth/login/",
            {"username": "reset-flow", "password": SAFE_PASSWORD},
            format="json",
        )
        self.assertEqual(old_login.status_code, 403)

        new_login = self.client.post(
            "/api/auth/login/",
            {"username": "flow@example.test", "password": NEW_SAFE_PASSWORD},
            format="json",
        )
        self.assertEqual(new_login.status_code, 200)

    def test_password_reset_confirm_rejects_invalid_uid_token_and_weak_password(self):
        user = User.objects.create_user(
            username="validator-user",
            email="validator@example.test",
            password=SAFE_PASSWORD,
        )
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)

        bad_uid = self.client.post(
            "/api/auth/password-reset/confirm/",
            {
                "uid": "invalid!!!",
                "token": token,
                "new_password": NEW_SAFE_PASSWORD,
            },
            format="json",
        )
        self.assertEqual(bad_uid.status_code, 400)

        bad_token = self.client.post(
            "/api/auth/password-reset/confirm/",
            {
                "uid": uid,
                "token": "bad-token",
                "new_password": NEW_SAFE_PASSWORD,
            },
            format="json",
        )
        self.assertEqual(bad_token.status_code, 400)

        weak_password = self.client.post(
            "/api/auth/password-reset/confirm/",
            {
                "uid": uid,
                "token": token,
                "new_password": "password1234",
            },
            format="json",
        )
        self.assertEqual(weak_password.status_code, 400)
        self.assertIn("new_password", weak_password.data["error"]["details"])

    def test_password_reset_confirm_rejects_expired_token(self):
        user = User.objects.create_user(
            username="expired-user",
            email="expired@example.test",
            password=SAFE_PASSWORD,
        )
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)

        with override_settings(PASSWORD_RESET_TIMEOUT=-1):
            expired_response = self.client.post(
                "/api/auth/password-reset/confirm/",
                {
                    "uid": uid,
                    "token": token,
                    "new_password": NEW_SAFE_PASSWORD,
                },
                format="json",
            )
        self.assertEqual(expired_response.status_code, 400)
        self.assertEqual(
            str(expired_response.data["error"]["details"]["detail"]),
            INVALID_RESET_TOKEN_MESSAGE,
        )

    def test_csrf_protection_enforced_on_login(self):
        User.objects.create_user(
            username="csrf-user",
            email="csrf@example.test",
            password=SAFE_PASSWORD,
        )
        csrf_client = APIClient(enforce_csrf_checks=True)
        rejected = csrf_client.post(
            "/api/auth/login/",
            {"username": "csrf-user", "password": SAFE_PASSWORD},
            format="json",
        )
        self.assertEqual(rejected.status_code, 403)

        csrf_res = csrf_client.get("/api/auth/csrf/")
        self.assertEqual(csrf_res.status_code, 200)
        csrf_token = csrf_res.data["csrfToken"]

        allowed = csrf_client.post(
            "/api/auth/login/",
            {"username": "csrf-user", "password": SAFE_PASSWORD},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(allowed.status_code, 200)
