from rest_framework import serializers

from apps.projects.models import Project
from apps.requirements.models import Requirement
from apps.requirements.validation import (
    CitationValidationError,
    validate_confirmed_citations,
)


class RequirementSerializer(serializers.ModelSerializer):
    projectId = serializers.PrimaryKeyRelatedField(
        source="project",
        queryset=Project.objects.all(),
    )
    conflictGroupId = serializers.CharField(
        source="conflict_group_id",
        required=False,
        allow_blank=True,
    )
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Requirement
        fields = [
            "id",
            "projectId",
            "category",
            "statement",
            "status",
            "explanation",
            "weight",
            "evidence",
            "verification",
            "conflictGroupId",
            "createdAt",
            "updatedAt",
        ]
        read_only_fields = ["id", "createdAt", "updatedAt"]

    def validate_projectId(self, project):
        if project.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "The project is not available to this account."
            )
        return project

    def validate_weight(self, value):
        if not 0 <= value <= 5:
            raise serializers.ValidationError("Weight must be between 0 and 5.")
        return value

    def validate(self, attrs):
        instance = self.instance
        project = attrs.get("project", instance.project if instance else None)
        statement = attrs.get("statement", instance.statement if instance else "")
        status_value = attrs.get(
            "status",
            instance.status if instance else None,
        )
        evidence = attrs.get(
            "evidence",
            instance.evidence if instance else [],
        )
        verification = attrs.get(
            "verification",
            instance.verification if instance else None,
        )

        if status_value == Requirement.Status.CONFIRMED:
            if not isinstance(verification, dict) or verification.get("decision") != "accepted":
                raise serializers.ValidationError(
                    {
                        "verification": (
                            "A confirmed requirement needs an accepted verification result."
                        )
                    }
                )
            checks = verification.get("checks")
            check_names = [
                "sourceQuotation",
                "numericalConsistency",
                "negation",
                "uncertainty",
            ]
            if not isinstance(checks, dict) or any(
                not isinstance(checks.get(name), dict)
                or checks[name].get("passed") is not True
                for name in check_names
            ):
                raise serializers.ValidationError(
                    {
                        "verification": (
                            "All Citation Lock checks must pass before confirmation."
                        )
                    }
                )
            try:
                validate_confirmed_citations(project, statement, evidence)
            except CitationValidationError as exc:
                raise serializers.ValidationError(
                    {"evidence": str(exc)}
                ) from exc
        return attrs
