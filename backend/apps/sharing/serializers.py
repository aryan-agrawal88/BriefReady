from django.utils import timezone
from rest_framework import serializers

from apps.projects.models import Project
from apps.sharing.models import ProjectShare


class ShareCreateSerializer(serializers.Serializer):
    projectId = serializers.PrimaryKeyRelatedField(
        source="project",
        queryset=Project.objects.all(),
    )
    expiresAt = serializers.DateTimeField(
        source="expires_at",
        required=False,
        allow_null=True,
    )

    def validate_projectId(self, project):
        if project.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "The project is not available to this account."
            )
        return project

    def validate_expiresAt(self, value):
        if value is not None and value <= timezone.now():
            raise serializers.ValidationError(
                "A share link must expire in the future."
            )
        return value


class ProjectShareSerializer(serializers.ModelSerializer):
    projectId = serializers.UUIDField(source="project_id", read_only=True)
    expiresAt = serializers.DateTimeField(source="expires_at", read_only=True)
    revokedAt = serializers.DateTimeField(source="revoked_at", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = ProjectShare
        fields = [
            "id",
            "projectId",
            "permission",
            "expiresAt",
            "revokedAt",
            "createdAt",
        ]
        read_only_fields = fields


class ShareCreateResponseSerializer(serializers.Serializer):
    share = ProjectShareSerializer()
    token = serializers.CharField()
    url = serializers.URLField()
