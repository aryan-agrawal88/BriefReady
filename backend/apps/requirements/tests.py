from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.projects.models import Project, ProjectSource
from apps.requirements.models import Requirement


def evidence_for(source, start, end):
    source_utf16 = source.source_text.encode("utf-16-le")
    quotation = source_utf16[start * 2 : end * 2].decode("utf-16-le")
    return {
        "id": "evidence-1",
        "sourceType": "client_message",
        "sourceId": str(source.id),
        "sourceLabel": source.source_label,
        "quotation": quotation,
        "range": {"start": start, "end": end},
        "recordedAt": "2026-01-01T00:00:00Z",
    }


def accepted_verification():
    return {
        "requirementId": "client-requirement-1",
        "decision": "accepted",
        "checks": {
            "sourceQuotation": {"passed": True, "explanation": "exact"},
            "numericalConsistency": {"passed": True, "explanation": "matches"},
            "negation": {"passed": True, "explanation": "positive"},
            "uncertainty": {"passed": True, "explanation": "certain"},
        },
        "explanation": "All checks passed.",
        "verifiedAt": "2026-01-01T00:00:00Z",
    }


class RequirementApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="requirement-owner",
            password="correct-horse-battery",
        )
        self.other_user = user_model.objects.create_user(
            username="requirement-other",
            password="correct-horse-battery",
        )
        self.project = Project.objects.create(
            owner=self.owner,
            name="Evidence project",
        )
        self.source = ProjectSource.objects.create(
            project=self.project,
            revision=1,
            source_text="I need login.",
        )
        self.client.force_authenticate(self.owner)

    def test_confirmed_requirement_requires_all_verification_checks(self):
        payload = {
            "projectId": str(self.project.id),
            "category": "authentication",
            "statement": "Authentication: login",
            "status": "confirmed",
            "weight": 1.0,
            "evidence": [evidence_for(self.source, 7, 12)],
            "verification": {
                **accepted_verification(),
                "checks": {
                    **accepted_verification()["checks"],
                    "negation": {"passed": False, "explanation": "negative"},
                },
            },
        }
        response = self.client.post("/api/requirements/", payload, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Requirement.objects.exists())

    def test_confirmed_requirement_must_cite_exact_source_range(self):
        payload = {
            "projectId": str(self.project.id),
            "category": "authentication",
            "statement": "Authentication: login",
            "status": "confirmed",
            "weight": 1.0,
            "evidence": [
                {
                    **evidence_for(self.source, 7, 12),
                    "quotation": "signup",
                }
            ],
            "verification": accepted_verification(),
        }
        response = self.client.post("/api/requirements/", payload, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Requirement.objects.exists())

    def test_confirmed_requirement_cannot_use_another_project_source(self):
        other_project = Project.objects.create(
            owner=self.owner,
            name="Different project",
        )
        other_source = ProjectSource.objects.create(
            project=other_project,
            revision=1,
            source_text="I need login.",
        )
        payload = {
            "projectId": str(self.project.id),
            "category": "authentication",
            "statement": "Authentication: login",
            "status": "confirmed",
            "weight": 1.0,
            "evidence": [evidence_for(other_source, 7, 12)],
            "verification": accepted_verification(),
        }
        response = self.client.post("/api/requirements/", payload, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Requirement.objects.exists())

    def test_confirmed_requirement_supports_utf16_source_offsets(self):
        self.source.source_text = "😀 I need login."
        self.source.save(update_fields=["source_text"])
        payload = {
            "projectId": str(self.project.id),
            "category": "authentication",
            "statement": "Authentication: login",
            "status": "confirmed",
            "weight": 1.0,
            "evidence": [evidence_for(self.source, 10, 15)],
            "verification": accepted_verification(),
        }
        response = self.client.post("/api/requirements/", payload, format="json")

        self.assertEqual(response.status_code, 201, response.data)

    def test_confirmed_requirement_rejects_uncertainty_marker_yet(self):
        self.source.source_text = "I need login yet."
        self.source.save(update_fields=["source_text"])
        payload = {
            "projectId": str(self.project.id),
            "category": "authentication",
            "statement": "Authentication: login",
            "status": "confirmed",
            "weight": 1.0,
            "evidence": [evidence_for(self.source, 7, 12)],
            "verification": accepted_verification(),
        }

        response = self.client.post("/api/requirements/", payload, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Requirement.objects.exists())

    def test_another_user_cannot_create_requirement_on_private_project(self):
        self.client.force_authenticate(self.other_user)
        response = self.client.post(
            "/api/requirements/",
            {
                "projectId": str(self.project.id),
                "category": "authentication",
                "statement": "Authentication: login",
                "status": "unclear",
                "weight": 1.0,
                "evidence": [],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Requirement.objects.exists())
