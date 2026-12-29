from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.sharing.views import ProjectShareViewSet, SharedProjectView

router = SimpleRouter()
router.register("shares", ProjectShareViewSet, basename="share")

urlpatterns = [
    path("shared/<str:token>/", SharedProjectView.as_view(), name="shared-project"),
    *router.urls,
]
