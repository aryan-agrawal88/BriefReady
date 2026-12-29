from rest_framework import mixins, viewsets
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema, extend_schema_view

from config.openapi import UUID_PATH_ID
from apps.prototypes.models import PrototypeConfiguration
from apps.prototypes.serializers import PrototypeConfigurationSerializer


@extend_schema_view(
    retrieve=extend_schema(parameters=[UUID_PATH_ID]),
)
class PrototypeConfigurationViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = PrototypeConfigurationSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return PrototypeConfiguration.objects.filter(
            project__owner=self.request.user
        ).select_related("project")
