import uuid

from django.db import models


class PrototypeConfiguration(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        "projects.Project",
        on_delete=models.CASCADE,
        related_name="prototypes",
    )
    version = models.PositiveIntegerField(default=1)
    configuration = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-version", "-updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["project", "version"],
                name="unique_project_prototype_version",
            )
        ]
