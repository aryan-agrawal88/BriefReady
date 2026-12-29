from rest_framework.routers import SimpleRouter

from apps.clarifications.views import ClarificationQuestionViewSet

router = SimpleRouter()
router.register(
    "clarifications",
    ClarificationQuestionViewSet,
    basename="clarification",
)

urlpatterns = router.urls
