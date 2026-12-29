from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.clarifications.models import ClarificationAnswer, ClarificationQuestion
from apps.projects.models import Project


class ClarificationApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="clarification-owner",
            password="correct-horse-battery",
        )
        self.other_user = user_model.objects.create_user(
            username="clarification-other",
            password="correct-horse-battery",
        )
        self.project = Project.objects.create(
            owner=self.owner,
            name="Questions",
        )
        self.question = ClarificationQuestion.objects.create(
            project=self.project,
            prompt="Should login be included?",
            reason="The original message contradicted itself.",
        )
        self.client.force_authenticate(self.owner)

    def test_answer_has_separate_source_label_and_marks_question_answered(self):
        response = self.client.post(
            "/api/clarifications/",
            {
                "projectId": str(self.project.id),
                "prompt": "Should login be included?",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        question_id = response.data["id"]
        answer_response = self.client.post(
            f"/api/clarifications/{question_id}/answers/",
            {
                "answer": "Yes, members need accounts.",
                "sourceLabel": "Client clarification answer",
            },
            format="json",
        )
        self.assertEqual(answer_response.status_code, 201, answer_response.data)
        question = ClarificationQuestion.objects.get(id=question_id)

        self.assertEqual(
            answer_response.data["sourceLabel"],
            "Client clarification answer",
        )
        self.assertEqual(question.status, ClarificationQuestion.Status.ANSWERED)

    def test_private_question_is_not_visible_to_other_user(self):
        self.client.force_authenticate(self.other_user)
        response = self.client.get(
            f"/api/clarifications/{self.question.id}/"
        )

        self.assertEqual(response.status_code, 404)

    def test_answer_cannot_be_submitted_for_another_users_question(self):
        self.client.force_authenticate(self.other_user)
        response = self.client.post(
            f"/api/clarifications/{self.question.id}/answers/",
            {
                "answer": "Unauthorized",
                "sourceLabel": "Client clarification answer",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 404)
