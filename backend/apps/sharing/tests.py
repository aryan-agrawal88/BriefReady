from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.projects.models import Project
from apps.sharing.models import ClientQuestionnaire, ProjectShare

SAMPLE_QUESTIONS = [
    {
        "id": "ecom-selling-mode",
        "section": "Your Store",
        "prompt": "How should customers place an order?",
        "helperText": "Choose what matches your launch plan.",
        "type": "single_choice",
        "options": ["Full online checkout & payment", "WhatsApp ordering only"],
        "required": True,
        "category": "payment",
    },
    {
        "id": "ecom-payment-methods",
        "section": "Payments",
        "prompt": "Which payment options do your customers expect?",
        "helperText": "Select one or more.",
        "type": "multiple_choice",
        "options": ["Cards", "UPI"],
        "required": False,
        "category": "payment",
        "condition": {
            "questionId": "ecom-selling-mode",
            "equalsAny": ["Full online checkout & payment"],
        },
    },
    {
        "id": "shared-extra",
        "section": "Anything Else",
        "prompt": "Any other details?",
        "helperText": "Optional notes.",
        "type": "text",
        "required": False,
        "category": "other",
    },
]


class ProjectShareApiTests(APITestCase):
    def setUp(self):
        cache.clear()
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


class ClientQuestionnaireApiTests(APITestCase):
    def setUp(self):
        cache.clear()
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="disc-owner",
            password="Long-safe-password-489!",
        )
        self.other_user = user_model.objects.create_user(
            username="disc-other",
            password="Long-safe-password-489!",
        )
        self.project = Project.objects.create(
            owner=self.owner,
            name="Aura Threads",
            description="Private internal note",
        )
        self.client.force_authenticate(self.owner)

    def _create_questionnaire(self, **overrides):
        payload = {
            "projectId": str(self.project.id),
            "title": "Aura Threads Store Discovery",
            "clientName": "Priya",
            "initialIdea": "I want an e-commerce clothing brand store.",
            "summary": {"productType": "E-commerce Website"},
            "questions": SAMPLE_QUESTIONS,
            **overrides,
        }
        return self.client.post("/api/questionnaires/", payload, format="json")

    def test_create_stores_only_token_digest_and_enforces_ownership(self):
        res = self._create_questionnaire()
        self.assertEqual(res.status_code, 201, res.data)
        q = ClientQuestionnaire.objects.get()
        self.assertNotEqual(q.token_digest, res.data["token"])
        self.assertIn(f"/respond/{res.data['token']}", res.data["url"])

        self.client.force_authenticate(self.other_user)
        other_list = self.client.get("/api/questionnaires/")
        self.assertEqual(other_list.status_code, 200)
        self.assertEqual(other_list.data["count"], 0)

        other_create = self._create_questionnaire()
        self.assertEqual(other_create.status_code, 400)

        other_retrieve = self.client.get(f"/api/questionnaires/{q.id}/")
        self.assertEqual(other_retrieve.status_code, 404)

    def test_public_questionnaire_omits_internal_fields_and_supports_save_and_resume(self):
        created = self._create_questionnaire()
        token = created.data["token"]
        q_id = created.data["questionnaire"]["id"]

        # Anonymous client loads questionnaire from another device/browser.
        self.client.force_authenticate(user=None)
        fetched = self.client.get(f"/api/client-questionnaire/{token}/")
        self.assertEqual(fetched.status_code, 200)
        self.assertEqual(fetched["Cache-Control"], "no-store")
        self.assertEqual(fetched["Referrer-Policy"], "no-referrer")
        self.assertNotIn("projectId", fetched.data)
        self.assertNotIn("initialIdea", fetched.data)
        self.assertNotIn("summary", fetched.data)

        # Save partial progress.
        partial = self.client.post(
            f"/api/client-questionnaire/{token}/",
            {
                "mode": "save",
                "answers": {
                    "shared-extra": {
                        "selectedOptions": [],
                        "textValue": "Minimalist monochrome look",
                    }
                },
            },
            format="json",
        )
        self.assertEqual(partial.status_code, 200, partial.data)
        self.assertEqual(partial.data["status"], "partially_answered")

        # Submitting without required answer fails.
        missing_req = self.client.post(
            f"/api/client-questionnaire/{token}/",
            {
                "mode": "submit",
                "answers": {
                    "shared-extra": {
                        "selectedOptions": [],
                        "textValue": "Minimalist monochrome look",
                    }
                },
            },
            format="json",
        )
        self.assertEqual(missing_req.status_code, 400)

        # Full submit succeeds and updates developer's view.
        completed = self.client.post(
            f"/api/client-questionnaire/{token}/",
            {
                "mode": "submit",
                "answers": {
                    "ecom-selling-mode": {
                        "selectedOptions": ["Full online checkout & payment"],
                        "textValue": "",
                    },
                    "ecom-payment-methods": {
                        "selectedOptions": ["Cards", "UPI"],
                        "textValue": "",
                    },
                    "shared-extra": {
                        "selectedOptions": [],
                        "textValue": "Minimalist monochrome look",
                    },
                },
            },
            format="json",
        )
        self.assertEqual(completed.status_code, 200, completed.data)
        self.assertEqual(completed.data["status"], "completed")
        self.assertIsNotNone(completed.data["submittedAt"])

        # Owner sees saved client responses immediately.
        self.client.force_authenticate(self.owner)
        owner_view = self.client.get(f"/api/questionnaires/{q_id}/")
        self.assertEqual(owner_view.status_code, 200)
        self.assertEqual(owner_view.data["status"], "completed")
        self.assertEqual(
            owner_view.data["answers"]["ecom-payment-methods"]["selectedOptions"],
            ["Cards", "UPI"],
        )

    def test_public_submission_rejects_unknown_question_and_invalid_option(self):
        token = self._create_questionnaire().data["token"]
        self.client.force_authenticate(user=None)

        unknown_q = self.client.post(
            f"/api/client-questionnaire/{token}/",
            {
                "mode": "save",
                "answers": {"invented-id": {"selectedOptions": ["x"]}},
            },
            format="json",
        )
        self.assertEqual(unknown_q.status_code, 400)

        bad_option = self.client.post(
            f"/api/client-questionnaire/{token}/",
            {
                "mode": "save",
                "answers": {
                    "ecom-selling-mode": {"selectedOptions": ["Crypto only"]},
                },
            },
            format="json",
        )
        self.assertEqual(bad_option.status_code, 400)

    def test_revoked_and_expired_questionnaires_return_404(self):
        created = self._create_questionnaire(
            expiresAt=(timezone.now() + timedelta(days=2)).isoformat(),
        )
        token = created.data["token"]
        q_id = created.data["questionnaire"]["id"]

        revoke = self.client.post(
            f"/api/questionnaires/{q_id}/revoke/",
            {},
            format="json",
        )
        self.assertEqual(revoke.status_code, 200)

        self.client.force_authenticate(user=None)
        self.assertEqual(
            self.client.get(f"/api/client-questionnaire/{token}/").status_code,
            404,
        )
        self.assertEqual(
            self.client.post(
                f"/api/client-questionnaire/{token}/",
                {"mode": "save", "answers": {}},
                format="json",
            ).status_code,
            404,
        )

        # Separate expired test.
        self.client.force_authenticate(self.owner)
        exp_res = self._create_questionnaire(
            expiresAt=(timezone.now() + timedelta(days=1)).isoformat(),
        )
        exp_q = ClientQuestionnaire.objects.get(id=exp_res.data["questionnaire"]["id"])
        exp_q.expires_at = timezone.now() - timedelta(seconds=5)
        exp_q.save(update_fields=["expires_at"])

        self.client.force_authenticate(user=None)
        self.assertEqual(
            self.client.get(
                f"/api/client-questionnaire/{exp_res.data['token']}/"
            ).status_code,
            404,
        )

    def test_unauthenticated_owner_endpoint_is_denied(self):
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get("/api/questionnaires/").status_code, 403)

    def test_patch_published_questionnaire_and_optimistic_conflict(self):
        created = self._create_questionnaire()
        q_id = created.data["questionnaire"]["id"]
        original_updated_at = created.data["questionnaire"]["updatedAt"]

        updated_questions = [
            {
                **SAMPLE_QUESTIONS[0],
                "prompt": "How will customers place orders at launch?",
            },
            *SAMPLE_QUESTIONS[1:],
        ]
        patch_res = self.client.patch(
            f"/api/questionnaires/{q_id}/",
            {
                "questions": updated_questions,
                "expectedUpdatedAt": original_updated_at,
            },
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200, patch_res.data)
        self.assertEqual(
            patch_res.data["questions"][0]["prompt"],
            "How will customers place orders at launch?",
        )

        # Stale expectedUpdatedAt must be rejected with 409 Conflict.
        stale_patch = self.client.patch(
            f"/api/questionnaires/{q_id}/",
            {
                "questions": SAMPLE_QUESTIONS,
                "expectedUpdatedAt": original_updated_at,
            },
            format="json",
        )
        self.assertEqual(stale_patch.status_code, 409)

    def test_regenerate_invalidates_old_token_and_clears_revocation(self):
        created = self._create_questionnaire()
        q_id = created.data["questionnaire"]["id"]
        old_token = created.data["token"]

        self.client.post(f"/api/questionnaires/{q_id}/revoke/", {}, format="json")
        regen = self.client.post(
            f"/api/questionnaires/{q_id}/regenerate/",
            {"expiresAt": (timezone.now() + timedelta(days=7)).isoformat()},
            format="json",
        )
        self.assertEqual(regen.status_code, 200, regen.data)
        new_token = regen.data["token"]
        self.assertNotEqual(new_token, old_token)
        self.assertIsNone(regen.data["questionnaire"]["revokedAt"])

        self.client.force_authenticate(user=None)
        self.assertEqual(
            self.client.get(f"/api/client-questionnaire/{old_token}/").status_code,
            404,
        )
        self.assertEqual(
            self.client.get(f"/api/client-questionnaire/{new_token}/").status_code,
            200,
        )

    def test_cross_token_isolation(self):
        q1 = self._create_questionnaire(title="Client One")
        q2 = self._create_questionnaire(title="Client Two")
        token_a = q1.data["token"]
        token_b = q2.data["token"]

        self.client.force_authenticate(user=None)
        self.client.post(
            f"/api/client-questionnaire/{token_a}/",
            {
                "mode": "save",
                "answers": {
                    "shared-extra": {
                        "selectedOptions": [],
                        "textValue": "Client A private note",
                    }
                },
            },
            format="json",
        )
        fetched_b = self.client.get(f"/api/client-questionnaire/{token_b}/")
        self.assertEqual(fetched_b.status_code, 200)
        self.assertEqual(fetched_b.data["answers"], {})
        self.assertEqual(fetched_b.data["title"], "Client Two")

    def test_public_endpoint_throttling_returns_429(self):
        token = self._create_questionnaire().data["token"]
        self.client.force_authenticate(user=None)
        statuses = [
            self.client.get(f"/api/client-questionnaire/{token}/").status_code
            for _ in range(31)
        ]
        self.assertIn(429, statuses)
