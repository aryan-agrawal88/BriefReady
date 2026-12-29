from drf_spectacular.utils import OpenApiParameter, OpenApiTypes
from rest_framework import serializers


UUID_PATH_ID = OpenApiParameter(
    name="id",
    type=OpenApiTypes.UUID,
    location=OpenApiParameter.PATH,
)


class ApiErrorDetailsSerializer(serializers.Serializer):
    code = serializers.CharField()
    details = serializers.JSONField()


class ApiErrorSerializer(serializers.Serializer):
    error = ApiErrorDetailsSerializer()


class CsrfTokenSerializer(serializers.Serializer):
    csrfToken = serializers.CharField()


class SharedRequirementSerializer(serializers.Serializer):
    category = serializers.CharField()
    statement = serializers.CharField()
    status = serializers.ChoiceField(choices=["confirmed", "unclear", "missing"])
    explanation = serializers.CharField()


class SharedProjectSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    description = serializers.CharField(allow_null=True)
    requirements = SharedRequirementSerializer(many=True)


class SharedProjectResponseSerializer(serializers.Serializer):
    project = SharedProjectSerializer()
