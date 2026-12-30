from django.contrib import admin

from apps.clarifications.models import ClarificationAnswer, ClarificationQuestion
from config.admin import StaffReadOnlyModelAdmin


@admin.register(ClarificationQuestion)
class ClarificationQuestionAdmin(StaffReadOnlyModelAdmin):
    list_display = ("prompt", "project", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("prompt", "project__name")


@admin.register(ClarificationAnswer)
class ClarificationAnswerAdmin(StaffReadOnlyModelAdmin):
    list_display = ("question", "source_label", "answered_at")
    search_fields = ("answer", "source_label", "question__prompt")
