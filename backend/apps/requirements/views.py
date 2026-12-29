from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema, extend_schema_view

from config.openapi import UUID_PATH_ID
from apps.requirements.models import Requirement
from apps.requirements.serializers import RequirementSerializer


@extend_schema_view(
    retrieve=extend_schema(parameters=[UUID_PATH_ID]),
    update=extend_schema(parameters=[UUID_PATH_ID]),
    partial_update=extend_schema(parameters=[UUID_PATH_ID]),
    destroy=extend_schema(parameters=[UUID_PATH_ID]),
)
class RequirementViewSet(viewsets.ModelViewSet):
    serializer_class = RequirementSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Requirement.objects.filter(project__owner=self.request.user)
