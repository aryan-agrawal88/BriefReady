from rest_framework.routers import SimpleRouter

from apps.prototypes.views import PrototypeConfigurationViewSet

router = SimpleRouter()
router.register(
    "prototypes",
    PrototypeConfigurationViewSet,
    basename="prototype",
)

urlpatterns = router.urls
