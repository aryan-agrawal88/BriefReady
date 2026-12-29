from django.urls import include, path

urlpatterns = [
    path("analysis/", include("apps.analysis.urls")),
    path("auth/", include("apps.accounts.urls")),
    path("", include("apps.projects.urls")),
    path("", include("apps.requirements.urls")),
    path("", include("apps.clarifications.urls")),
    path("", include("apps.prototypes.urls")),
    path("", include("apps.sharing.urls")),
]
