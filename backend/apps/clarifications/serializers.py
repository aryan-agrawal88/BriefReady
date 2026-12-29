from django.db import transaction
from rest_framework import serializers

from apps.clarifications.models import ClarificationAnswer, ClarificationQuestion
from apps.projects.models import Project
from apps.requirements.models import Requirement


class ClarificationAnswerCreateSerializer(serializers.Serializer):
    answer = serializers.CharField()
    sourceLabel = serializers.CharField(max_length=160)


class ClarificationAnswerSerializer(serializers.ModelSerializer):
    questionId = serializers.PrimaryKeyRelatedField(
        source="question",
        queryset=ClarificationQuestion.objects.all(),
    )
    sourceLabel = serializers.CharField(source="source_label", max_length=160)
    answeredAt = serializers.DateTimeField(source="answered_at", read_only=True)

    class Meta:
        model = ClarificationAnswer
        fields = ["id", "questionId", "answer", "sourceLabel", "answeredAt"]
        read_only_fields = ["id", "answeredAt"]

    def validate_questionId(self, question):
        if question.project.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "The clarification question is not available to this account."
            )
        return question

    @transaction.atomic
    def create(self, validated_data):
        answer = ClarificationAnswer.objects.create(**validated_data)
        question = answer.question
        question.status = ClarificationQuestion.Status.ANSWERED
        question.save(update_fields=["status"])
        return answer


class ClarificationQuestionSerializer(serializers.ModelSerializer):
    projectId = serializers.PrimaryKeyRelatedField(
        source="project",
        queryset=Project.objects.all(),
    )
    requirementId = serializers.PrimaryKeyRelatedField(
        source="requirement",
        queryset=Requirement.objects.all(),
        required=False,
        allow_null=True,
    )
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    answers = ClarificationAnswerSerializer(many=True, read_only=True)

    class Meta:
        model = ClarificationQuestion
        fields = [
            "id",
            "projectId",
            "requirementId",
            "prompt",
            "reason",
            "status",
            "answers",
            "createdAt",
        ]
        read_only_fields = ["id", "answers", "createdAt"]

    def validate_projectId(self, project):
        if project.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "The project is not available to this account."
            )
        return project

    def validate_requirementId(self, requirement):
        project = self.initial_data.get("projectId")
        if requirement and project and str(requirement.project_id) != project:
            raise serializers.ValidationError(
                "The requirement must belong to the selected project."
            )
        return requirement

    def validate(self, attrs):
        instance = self.instance
        project = attrs.get("project", instance.project if instance else None)
        requirement = attrs.get(
            "requirement",
            instance.requirement if instance else None,
        )
        status_value = attrs.get(
            "status",
            instance.status if instance else ClarificationQuestion.Status.OPEN,
        )
        has_answer = instance is not None and instance.answers.exists()
        if requirement and requirement.project_id != project.id:
            raise serializers.ValidationError(
                {"requirementId": "The requirement must belong to this project."}
            )
        if (
            status_value == ClarificationQuestion.Status.ANSWERED
            and not has_answer
        ):
            raise serializers.ValidationError(
                {"status": "An answered question needs a recorded answer."}
            )
        return attrs
