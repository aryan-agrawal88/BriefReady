from django.contrib import admin

from apps.prototypes.models import PrototypeConfiguration
from config.admin import StaffReadOnlyModelAdmin


@admin.register(PrototypeConfiguration)
class PrototypeConfigurationAdmin(StaffReadOnlyModelAdmin):
    list_display = ("project", "version", "created_at", "updated_at")
    search_fields = ("project__name",)
