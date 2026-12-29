from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.projects.models import Project
from apps.projects.serializers import ProjectSerializer, ProjectVersionSerializer


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            Project.objects.filter(owner=self.request.user)
            .select_related("current_source")
            .prefetch_related("requirements")
        )

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["get"])
    def versions(self, request, pk=None):
        project = self.get_object()
        versions = project.versions.all()
        page = self.paginate_queryset(versions)
        if page is not None:
            serializer = ProjectVersionSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        return Response(ProjectVersionSerializer(versions, many=True).data)
