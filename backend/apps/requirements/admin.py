from django.contrib import admin

from apps.requirements.models import Requirement
from config.admin import StaffReadOnlyModelAdmin


@admin.register(Requirement)
class RequirementAdmin(StaffReadOnlyModelAdmin):
    list_display = ("statement", "category", "status", "weight", "project")
    list_filter = ("status", "category")
    search_fields = ("statement", "project__name")
