from django.contrib import admin

from apps.sharing.models import ClientQuestionnaire, ProjectShare
from config.admin import StaffReadOnlyModelAdmin


@admin.register(ProjectShare)
class ProjectShareAdmin(StaffReadOnlyModelAdmin):
    exclude = ("token_digest",)
    list_display = ("project", "permission", "expires_at", "revoked_at", "created_at")
    list_filter = ("permission",)
    search_fields = ("project__name", "created_by__username")


@admin.register(ClientQuestionnaire)
class ClientQuestionnaireAdmin(StaffReadOnlyModelAdmin):
    exclude = ("token_digest",)
    list_display = ("title", "client_name", "project", "status", "updated_at")
    list_filter = ("status",)
    search_fields = ("title", "client_name", "project__name")
