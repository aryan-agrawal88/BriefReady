from datetime import timedelta

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase
from django.utils import timezone

from apps.projects.models import Project
from apps.sharing.models import ProjectShare


class ProjectShareApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="share-owner",
            password="correct-horse-battery",
        )
        self.other_user = user_model.objects.create_user(
            username="share-other",
            password="correct-horse-battery",
        )
        self.project = Project.objects.create(
            owner=self.owner,
            name="Shareable project",
        )
        self.client.force_authenticate(self.owner)

    def test_create_share_returns_raw_token_but_persists_only_digest(self):
        response = self.client.post(
            "/api/shares/",
            {"projectId": str(self.project.id)},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        share = ProjectShare.objects.get()
        self.assertNotEqual(share.token_digest, response.data["token"])
        self.assertIn(response.data["token"], response.data["url"])

    def test_share_url_is_read_only_and_revocable(self):
        create_response = self.client.post(
            "/api/shares/",
            {"projectId": str(self.project.id)},
            format="json",
        )
        token = create_response.data["token"]
        self.client.force_authenticate(user=None)
        public_response = self.client.get(f"/api/shared/{token}/")
        self.assertEqual(public_response.status_code, 200)

        self.client.force_authenticate(self.owner)
        revoke_response = self.client.post(
            f"/api/shares/{create_response.data['share']['id']}/revoke/",
            {},
            format="json",
        )
        self.assertEqual(revoke_response.status_code, 200)

        self.client.force_authenticate(user=None)
        revoked_response = self.client.get(f"/api/shared/{token}/")
        self.assertEqual(revoked_response.status_code, 404)

    def test_expired_share_url_is_not_accessible(self):
        create_response = self.client.post(
            "/api/shares/",
            {
                "projectId": str(self.project.id),
                "expiresAt": (timezone.now() + timedelta(days=1)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(create_response.status_code, 201)
        share = ProjectShare.objects.get()
        share.expires_at = timezone.now() - timedelta(seconds=1)
        share.save(update_fields=["expires_at"])

        self.client.force_authenticate(user=None)
        expired_response = self.client.get(
            f"/api/shared/{create_response.data['token']}/"
        )

        self.assertEqual(expired_response.status_code, 404)

    def test_another_owner_cannot_create_project_share(self):
        self.client.force_authenticate(self.other_user)
        response = self.client.post(
            "/api/shares/",
            {"projectId": str(self.project.id)},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(ProjectShare.objects.exists())
