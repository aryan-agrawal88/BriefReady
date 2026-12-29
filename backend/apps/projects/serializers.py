from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field

from apps.projects.models import Project, ProjectSource, ProjectVersion


class ProjectSourceSerializer(serializers.ModelSerializer):
    sourceLabel = serializers.CharField(source="source_label", read_only=True)
    sourceText = serializers.CharField(source="source_text", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = ProjectSource
        fields = ["id", "revision", "sourceLabel", "sourceText", "createdAt"]
        read_only_fields = fields


class ProjectSerializer(serializers.ModelSerializer):
    sourceText = serializers.CharField(
        source="source_text",
        write_only=True,
        required=False,
        allow_blank=True,
        max_length=20_000,
    )
    cloudSyncConsent = serializers.BooleanField(
        source="cloud_sync_consent",
        write_only=True,
        required=False,
    )
    source = serializers.SerializerMethodField(allow_null=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)
    cloudSyncConsentedAt = serializers.DateTimeField(
        source="cloud_sync_consented_at",
        read_only=True,
    )

    class Meta:
        model = Project
        fields = [
            "id",
            "name",
            "description",
            "version",
            "source",
            "sourceText",
            "cloudSyncConsent",
            "cloudSyncConsentedAt",
            "createdAt",
            "updatedAt",
        ]
        read_only_fields = [
            "id",
            "version",
            "source",
            "cloudSyncConsentedAt",
            "createdAt",
            "updatedAt",
        ]

    @extend_schema_field(ProjectSourceSerializer)
    def get_source(self, project):
        if project.current_source_id is None:
            return None
        return ProjectSourceSerializer(project.current_source).data

    def validate(self, attrs):
        if attrs.get("cloud_sync_consent") is not True:
            raise serializers.ValidationError(
                {
                    "cloud_sync_consent": (
                        "Explicit consent is required before syncing project data."
                    )
                }
            )
        return attrs

    def create(self, validated_data):
        validated_data.pop("cloud_sync_consent")
        source_text = validated_data.pop("source_text", None)
        validated_data["cloud_sync_consented_at"] = timezone.now()
        with transaction.atomic():
            project = Project.objects.create(**validated_data)
            if source_text is not None:
                source = ProjectSource.objects.create(
                    project=project,
                    revision=1,
                    source_text=source_text,
                )
                project.current_source = source
                project.save(update_fields=["current_source", "updated_at"])
        return project

    def update(self, instance, validated_data):
        validated_data.pop("cloud_sync_consent")
        source_text = validated_data.pop("source_text", None)
        source_changed = (
            source_text is not None
            and (
                instance.current_source is None
                or source_text != instance.current_source.source_text
            )
        )
        fields_changed = any(
            getattr(instance, field) != value
            for field, value in validated_data.items()
        )
        if not source_changed and not fields_changed:
            return instance

        with transaction.atomic():
            snapshot = {
                "name": instance.name,
                "description": instance.description,
                "current_source_id": (
                    str(instance.current_source_id)
                    if instance.current_source_id
                    else None
                ),
                "requirements": [
                    {
                        "id": str(item.id),
                        "category": item.category,
                        "statement": item.statement,
                        "status": item.status,
                    }
                    for item in instance.requirements.all()
                ],
            }
            for field, value in validated_data.items():
                setattr(instance, field, value)
            instance.cloud_sync_consented_at = timezone.now()
            if source_changed:
                latest_revision = (
                    instance.sources.order_by("-revision")
                    .values_list("revision", flat=True)
                    .first()
                    or 0
                )
                source = ProjectSource.objects.create(
                    project=instance,
                    revision=latest_revision + 1,
                    source_text=source_text,
                )
                instance.current_source = source
            ProjectVersion.objects.create(
                project=instance,
                version=instance.version,
                snapshot=snapshot,
            )
            instance.version += 1
            instance.save()
        return instance


class ProjectVersionSerializer(serializers.ModelSerializer):
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = ProjectVersion
        fields = ["id", "version", "snapshot", "createdAt"]
        read_only_fields = fields
