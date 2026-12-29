import hashlib
import secrets

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.urls import reverse
from django.utils import timezone
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.sharing.models import ClientQuestionnaire, ProjectShare
from apps.sharing.serializers import (
    ClientAnswerSubmitSerializer,
    ClientQuestionnaireCreateResponseSerializer,
    ClientQuestionnaireCreateSerializer,
    ClientQuestionnaireRegenerateSerializer,
    ClientQuestionnaireSerializer,
    ClientQuestionnaireUpdateSerializer,
    ProjectShareSerializer,
    PublicClientQuestionnaireSerializer,
    ShareCreateResponseSerializer,
    ShareCreateSerializer,
    derive_questionnaire_status,
)
from config.openapi import (
    ApiErrorSerializer,
    SharedProjectResponseSerializer,
    UUID_PATH_ID,
)


def _public_questionnaire_payload(questionnaire: ClientQuestionnaire) -> dict:
    return {
        "title": questionnaire.title,
        "clientName": questionnaire.client_name,
        "questions": questionnaire.questions,
        "answers": questionnaire.answers,
        "status": questionnaire.status,
        "expiresAt": questionnaire.expires_at,
        "submittedAt": questionnaire.submitted_at,
        "updatedAt": questionnaire.updated_at,
    }


def _apply_privacy_headers(response: Response) -> Response:
    response["Cache-Control"] = "no-store"
    response["Referrer-Policy"] = "no-referrer"
    return response


@extend_schema_view(
    retrieve=extend_schema(parameters=[UUID_PATH_ID]),
    create=extend_schema(
        request=ShareCreateSerializer,
        responses={201: ShareCreateResponseSerializer, 400: ApiErrorSerializer},
    ),
    revoke=extend_schema(
        parameters=[UUID_PATH_ID],
        responses={200: ProjectShareSerializer},
    ),
)
class ProjectShareViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated]
    serializer_class = ProjectShareSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return ProjectShare.objects.filter(
            project__owner=self.request.user
        ).select_related("project")

    def create(self, request):
        serializer = ShareCreateSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        token = secrets.token_urlsafe(32)
        share = ProjectShare.objects.create(
            **serializer.validated_data,
            created_by=request.user,
            token_digest=hashlib.sha256(token.encode("utf-8")).hexdigest(),
        )
        public_url = request.build_absolute_uri(
            reverse("shared-project", kwargs={"token": token})
        )
        return Response(
            {
                "share": ProjectShareSerializer(share).data,
                "token": token,
                "url": public_url,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        share = self.get_object()
        if share.revoked_at is None:
            share.revoked_at = timezone.now()
            share.save(update_fields=["revoked_at"])
        return Response(ProjectShareSerializer(share).data)


class SharedProjectView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "share_access"
    authentication_classes = []

    @extend_schema(
        responses={200: SharedProjectResponseSerializer, 404: ApiErrorSerializer}
    )
    def get(self, request, token):
        digest = hashlib.sha256(token.encode("utf-8")).hexdigest()
        share = (
            ProjectShare.objects.filter(
                token_digest=digest,
                revoked_at__isnull=True,
            )
            .filter(Q(expires_at__isnull=True) | Q(expires_at__gt=timezone.now()))
            .select_related("project")
            .first()
        )
        if share is None:
            return Response(
                {
                    "error": {
                        "code": "share_not_found",
                        "details": "This share link is invalid, revoked, or expired.",
                    }
                },
                status=status.HTTP_404_NOT_FOUND,
            )
        project = share.project
        requirements = project.requirements.values(
            "category",
            "statement",
            "status",
            "explanation",
        )
        response = Response(
            {
                "project": {
                    "id": str(project.id),
                    "name": project.name,
                    "description": project.description,
                    "requirements": list(requirements),
                }
            }
        )
        return _apply_privacy_headers(response)


@extend_schema_view(
    retrieve=extend_schema(parameters=[UUID_PATH_ID]),
    create=extend_schema(
        request=ClientQuestionnaireCreateSerializer,
        responses={
            201: ClientQuestionnaireCreateResponseSerializer,
            400: ApiErrorSerializer,
        },
    ),
    partial_update=extend_schema(
        parameters=[UUID_PATH_ID],
        request=ClientQuestionnaireUpdateSerializer,
        responses={200: ClientQuestionnaireSerializer, 400: ApiErrorSerializer},
    ),
    revoke=extend_schema(
        parameters=[UUID_PATH_ID],
        responses={200: ClientQuestionnaireSerializer},
    ),
    regenerate=extend_schema(
        parameters=[UUID_PATH_ID],
        request=ClientQuestionnaireRegenerateSerializer,
        responses={
            200: ClientQuestionnaireCreateResponseSerializer,
            400: ApiErrorSerializer,
        },
    ),
)
class ClientQuestionnaireViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated]
    serializer_class = ClientQuestionnaireSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        return ClientQuestionnaire.objects.filter(
            project__owner=self.request.user
        ).select_related("project")

    def create(self, request):
        serializer = ClientQuestionnaireCreateSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        token = secrets.token_urlsafe(32)
        questionnaire = ClientQuestionnaire.objects.create(
            **serializer.validated_data,
            created_by=request.user,
            status=ClientQuestionnaire.Status.SHARED,
            token_digest=hashlib.sha256(token.encode("utf-8")).hexdigest(),
        )
        public_url = f"{settings.FRONTEND_BASE_URL}/respond/{token}"
        return Response(
            {
                "questionnaire": ClientQuestionnaireSerializer(questionnaire).data,
                "token": token,
                "url": public_url,
            },
            status=status.HTTP_201_CREATED,
        )

    def partial_update(self, request, pk=None):
        serializer = ClientQuestionnaireUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        expected_updated_at = serializer.validated_data.pop(
            "expected_updated_at",
            None,
        )

        with transaction.atomic():
            questionnaire = (
                self.get_queryset().select_for_update().filter(pk=pk).first()
            )
            if questionnaire is None:
                return Response(
                    {
                        "error": {
                            "code": "not_found",
                            "details": "Questionnaire not found.",
                        }
                    },
                    status=status.HTTP_404_NOT_FOUND,
                )
            if (
                expected_updated_at is not None
                and abs(
                    (questionnaire.updated_at - expected_updated_at).total_seconds()
                )
                > 0.001
            ):
                return Response(
                    {
                        "error": {
                            "code": "conflict",
                            "details": (
                                "This questionnaire was updated elsewhere. "
                                "Sync responses before saving your edits."
                            ),
                        }
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            updated_fields = ["updated_at"]
            for field, value in serializer.validated_data.items():
                setattr(questionnaire, field, value)
                updated_fields.append(field)
            questionnaire.status = derive_questionnaire_status(
                questionnaire.questions,
                questionnaire.answers,
                submitted=bool(questionnaire.submitted_at),
            )
            updated_fields.append("status")
            questionnaire.save(update_fields=list(dict.fromkeys(updated_fields)))
        return Response(ClientQuestionnaireSerializer(questionnaire).data)

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        questionnaire = self.get_object()
        if questionnaire.revoked_at is None:
            questionnaire.revoked_at = timezone.now()
            questionnaire.save(update_fields=["revoked_at", "updated_at"])
        return Response(ClientQuestionnaireSerializer(questionnaire).data)

    @action(detail=True, methods=["post"])
    def regenerate(self, request, pk=None):
        questionnaire = self.get_object()
        serializer = ClientQuestionnaireRegenerateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = secrets.token_urlsafe(32)
        questionnaire.token_digest = hashlib.sha256(
            token.encode("utf-8")
        ).hexdigest()
        questionnaire.revoked_at = None
        if "expires_at" in serializer.validated_data:
            questionnaire.expires_at = serializer.validated_data["expires_at"]
        questionnaire.save(
            update_fields=["token_digest", "revoked_at", "expires_at", "updated_at"]
        )
        public_url = f"{settings.FRONTEND_BASE_URL}/respond/{token}"
        return Response(
            {
                "questionnaire": ClientQuestionnaireSerializer(questionnaire).data,
                "token": token,
                "url": public_url,
            },
            status=status.HTTP_200_OK,
        )


class PublicClientQuestionnaireView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "share_access"

    def _active_questionnaire(self, token: str, *, for_update: bool = False):
        digest = hashlib.sha256(token.encode("utf-8")).hexdigest()
        qs = ClientQuestionnaire.objects.filter(
            token_digest=digest,
            revoked_at__isnull=True,
        ).filter(Q(expires_at__isnull=True) | Q(expires_at__gt=timezone.now()))
        if for_update:
            qs = qs.select_for_update()
        return qs.first()

    def _not_found_response(self) -> Response:
        return _apply_privacy_headers(
            Response(
                {
                    "error": {
                        "code": "questionnaire_not_found",
                        "details": (
                            "This questionnaire link is invalid, revoked, or expired."
                        ),
                    }
                },
                status=status.HTTP_404_NOT_FOUND,
            )
        )

    @extend_schema(
        responses={
            200: PublicClientQuestionnaireSerializer,
            404: ApiErrorSerializer,
        }
    )
    def get(self, request, token):
        questionnaire = self._active_questionnaire(token)
        if questionnaire is None:
            return self._not_found_response()
        return _apply_privacy_headers(
            Response(_public_questionnaire_payload(questionnaire))
        )

    @extend_schema(
        request=ClientAnswerSubmitSerializer,
        responses={
            200: PublicClientQuestionnaireSerializer,
            400: ApiErrorSerializer,
            404: ApiErrorSerializer,
        },
    )
    def post(self, request, token):
        with transaction.atomic():
            questionnaire = self._active_questionnaire(token, for_update=True)
            if questionnaire is None:
                return self._not_found_response()

            serializer = ClientAnswerSubmitSerializer(
                data=request.data,
                context={"questionnaire": questionnaire},
            )
            serializer.is_valid(raise_exception=True)

            answers = serializer.validated_data["answers"]
            submitted = serializer.validated_data["mode"] == "submit"

            questionnaire.answers = answers
            questionnaire.status = derive_questionnaire_status(
                questionnaire.questions,
                answers,
                submitted=submitted,
            )
            if submitted:
                questionnaire.submitted_at = timezone.now()
            questionnaire.save(
                update_fields=["answers", "status", "submitted_at", "updated_at"]
            )

        return _apply_privacy_headers(
            Response(_public_questionnaire_payload(questionnaire))
        )
