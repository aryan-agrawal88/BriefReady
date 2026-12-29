from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.sharing.views import (
    ClientQuestionnaireViewSet,
    ProjectShareViewSet,
    PublicClientQuestionnaireView,
    SharedProjectView,
)

router = SimpleRouter()
router.register("shares", ProjectShareViewSet, basename="share")
router.register(
    "questionnaires",
    ClientQuestionnaireViewSet,
    basename="questionnaire",
)

urlpatterns = [
    path("shared/<str:token>/", SharedProjectView.as_view(), name="shared-project"),
    path(
        "client-questionnaire/<str:token>/",
        PublicClientQuestionnaireView.as_view(),
        name="public-client-questionnaire",
    ),
    *router.urls,
]
