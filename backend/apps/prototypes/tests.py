from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.projects.models import Project
from apps.prototypes.models import PrototypeConfiguration


class PrototypeConfigurationApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="prototype-owner",
            password="correct-horse-battery",
        )
        self.other_user = user_model.objects.create_user(
            username="prototype-other",
            password="correct-horse-battery",
        )
        self.project = Project.objects.create(
            owner=self.owner,
            name="Prototype project",
        )
        self.client.force_authenticate(self.owner)

    def test_create_versions_prototype_configuration(self):
        payload = {
            "projectId": str(self.project.id),
            "configuration": {"pages": []},
        }
        first = self.client.post("/api/prototypes/", payload, format="json")
        second = self.client.post("/api/prototypes/", payload, format="json")

        self.assertEqual(first.status_code, 201, first.data)
        self.assertEqual(second.status_code, 201, second.data)
        self.assertEqual(first.data["version"], 1)
        self.assertEqual(second.data["version"], 2)
        self.assertEqual(first.data["configuration"], payload["configuration"])

    def test_private_prototype_is_not_visible_to_other_user(self):
        configuration = PrototypeConfiguration.objects.create(
            project=self.project,
            configuration={"pages": []},
        )
        self.client.force_authenticate(self.other_user)
        response = self.client.get(f"/api/prototypes/{configuration.id}/")

        self.assertEqual(response.status_code, 404)

    def test_create_rejects_non_object_configuration(self):
        response = self.client.post(
            "/api/prototypes/",
            {
                "projectId": str(self.project.id),
                "configuration": [],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
