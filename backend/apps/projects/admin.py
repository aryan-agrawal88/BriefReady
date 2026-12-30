from django.contrib import admin

from apps.projects.models import Project, ProjectSource, ProjectVersion
from config.admin import StaffReadOnlyModelAdmin


@admin.register(Project)
class ProjectAdmin(StaffReadOnlyModelAdmin):
    list_display = ("name", "owner", "version", "updated_at")
    search_fields = ("name", "owner__username")


@admin.register(ProjectSource)
class ProjectSourceAdmin(StaffReadOnlyModelAdmin):
    list_display = ("project", "revision", "source_label", "created_at")
    search_fields = ("project__name", "source_label")


@admin.register(ProjectVersion)
class ProjectVersionAdmin(StaffReadOnlyModelAdmin):
    list_display = ("project", "version", "created_at")
    search_fields = ("project__name",)
