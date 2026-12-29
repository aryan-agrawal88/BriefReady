from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema, extend_schema_view

from config.openapi import UUID_PATH_ID
from apps.clarifications.models import ClarificationQuestion
from apps.clarifications.serializers import (
    ClarificationAnswerSerializer,
    ClarificationAnswerCreateSerializer,
    ClarificationQuestionSerializer,
)


@extend_schema_view(
    retrieve=extend_schema(parameters=[UUID_PATH_ID]),
    update=extend_schema(parameters=[UUID_PATH_ID]),
    partial_update=extend_schema(parameters=[UUID_PATH_ID]),
    destroy=extend_schema(parameters=[UUID_PATH_ID]),
    answers=extend_schema(
        parameters=[UUID_PATH_ID],
        request=ClarificationAnswerCreateSerializer,
        responses={201: ClarificationAnswerSerializer},
    ),
)
class ClarificationQuestionViewSet(viewsets.ModelViewSet):
    serializer_class = ClarificationQuestionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ClarificationQuestion.objects.filter(project__owner=self.request.user)
            .select_related("project", "requirement")
            .prefetch_related("answers")
        )

    @action(detail=True, methods=["post"])
    def answers(self, request, pk=None):
        question = self.get_object()
        serializer = ClarificationAnswerSerializer(
            data={
                **request.data,
                "questionId": str(question.id),
            },
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        answer = serializer.save()
        return Response(
            ClarificationAnswerSerializer(answer).data,
            status=status.HTTP_201_CREATED,
        )
