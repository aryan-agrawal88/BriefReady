from django.contrib import admin

from apps.accounts.models import UserProfile
from config.admin import StaffReadOnlyModelAdmin


@admin.register(UserProfile)
class UserProfileAdmin(StaffReadOnlyModelAdmin):
    list_display = ("user", "display_name", "created_at", "updated_at")
    search_fields = ("user__username", "user__email", "display_name")
