from django.db import transaction
from rest_framework import serializers

from apps.projects.models import Project
from apps.prototypes.models import PrototypeConfiguration


class PrototypeConfigurationSerializer(serializers.ModelSerializer):
    projectId = serializers.PrimaryKeyRelatedField(
        source="project",
        queryset=Project.objects.all(),
    )
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = PrototypeConfiguration
        validators = []
        fields = [
            "id",
            "projectId",
            "version",
            "configuration",
            "createdAt",
            "updatedAt",
        ]
        read_only_fields = ["id", "version", "createdAt", "updatedAt"]

    def validate_projectId(self, project):
        if project.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "The project is not available to this account."
            )
        return project

    def validate_configuration(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError(
                "Prototype configuration must be a JSON object."
            )
        if len(str(value)) > 100_000:
            raise serializers.ValidationError(
                "Prototype configuration is too large."
            )
        return value

    @transaction.atomic
    def create(self, validated_data):
        project = Project.objects.select_for_update().get(
            id=validated_data["project"].id
        )
        latest_version = (
            PrototypeConfiguration.objects.filter(project=project)
            .order_by("-version")
            .values_list("version", flat=True)
            .first()
            or 0
        )
        return PrototypeConfiguration.objects.create(
            **{**validated_data, "project": project},
            version=latest_version + 1,
        )
