from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from apps.requirements.models import Requirement
from apps.requirements.serializers import RequirementSerializer


class RequirementViewSet(viewsets.ModelViewSet):
    serializer_class = RequirementSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Requirement.objects.filter(project__owner=self.request.user)
