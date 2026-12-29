from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.projects.models import Project, ProjectSource, ProjectVersion


class ProjectApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="project-owner",
            password="correct-horse-battery",
        )
        self.other_user = user_model.objects.create_user(
            username="other-owner",
            password="correct-horse-battery",
        )
        self.project = Project.objects.create(
            owner=self.owner,
            name="Private work",
        )
        source = ProjectSource.objects.create(
            project=self.project,
            revision=1,
            source_text="I need a website.",
        )
        self.project.current_source = source
        self.project.save(update_fields=["current_source"])

    def test_project_list_is_scoped_to_authenticated_owner(self):
        self.client.force_authenticate(self.owner)
        response = self.client.get("/api/projects/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["id"] for item in response.data["results"]],
            [str(self.project.id)],
        )

    def test_another_owner_cannot_retrieve_private_project(self):
        self.client.force_authenticate(self.other_user)
        response = self.client.get(f"/api/projects/{self.project.id}/")

        self.assertEqual(response.status_code, 404)

    def test_project_create_requires_cloud_sync_consent(self):
        self.client.force_authenticate(self.owner)
        response = self.client.post(
            "/api/projects/",
            {"name": "Unsanctioned", "sourceText": "Sensitive message"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Project.objects.filter(name="Unsanctioned").exists())

    def test_source_update_creates_immutable_revision_and_version_snapshot(self):
        self.client.force_authenticate(self.owner)
        response = self.client.patch(
            f"/api/projects/{self.project.id}/",
            {
                "sourceText": "I need a website and gallery.",
                "cloudSyncConsent": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["version"], 2)
        self.assertEqual(response.data["source"]["revision"], 2)
        self.assertEqual(
            self.project.sources.get(revision=1).source_text,
            "I need a website.",
        )
        self.assertEqual(
            ProjectVersion.objects.get(project=self.project).version,
            1,
        )
