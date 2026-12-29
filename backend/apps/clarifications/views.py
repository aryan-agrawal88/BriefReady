from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from apps.clarifications.models import ClarificationQuestion
from apps.clarifications.serializers import ClarificationQuestionSerializer


class ClarificationQuestionViewSet(viewsets.ModelViewSet):
    serializer_class = ClarificationQuestionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ClarificationQuestion.objects.filter(project__owner=self.request.user)
            .select_related("project", "requirement")
            .prefetch_related("answers")
        )
