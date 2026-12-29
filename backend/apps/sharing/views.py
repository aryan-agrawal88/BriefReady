import hashlib
import secrets

from django.db.models import Q
from django.urls import reverse
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema, extend_schema_view

from apps.sharing.models import ProjectShare
from apps.sharing.serializers import (
    ProjectShareSerializer,
    ShareCreateResponseSerializer,
    ShareCreateSerializer,
)
from config.openapi import (
    ApiErrorSerializer,
    SharedProjectResponseSerializer,
    UUID_PATH_ID,
)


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
        response["Cache-Control"] = "no-store"
        response["Referrer-Policy"] = "no-referrer"
        return response
