import uuid

from django.db import models


class Requirement(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Confirmed"
        UNCLEAR = "unclear", "Unclear"
        MISSING = "missing", "Missing"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        "projects.Project",
        on_delete=models.CASCADE,
        related_name="requirements",
    )
    category = models.CharField(max_length=80)
    statement = models.CharField(max_length=500)
    status = models.CharField(max_length=16, choices=Status.choices)
    explanation = models.TextField(blank=True)
    weight = models.FloatField(default=1.0)
    evidence = models.JSONField(default=list, blank=True)
    verification = models.JSONField(null=True, blank=True)
    conflict_group_id = models.CharField(max_length=120, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return self.statement
