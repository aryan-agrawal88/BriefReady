from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.analysis.serializers import (
    GeminiAnalysisRequestSerializer,
    GeminiAnalysisResponseSerializer,
)
from apps.analysis.services import (
    GeminiNotConfiguredError,
    GeminiProviderError,
    GeminiResponseError,
    extract_candidates,
)


class GeminiAnalysisView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "gemini_analysis"

    def post(self, request):
        request_serializer = GeminiAnalysisRequestSerializer(data=request.data)
        request_serializer.is_valid(raise_exception=True)
        source_text = request_serializer.validated_data["source_text"]

        try:
            extraction = extract_candidates(source_text)
        except GeminiNotConfiguredError:
            return Response(
                {
                    "error": {
                        "code": "provider_not_configured",
                        "details": "Gemini analysis is not configured on this server.",
                    }
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except GeminiProviderError:
            return Response(
                {
                    "error": {
                        "code": "provider_unavailable",
                        "details": "Gemini could not complete the analysis. Try again later.",
                    }
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except GeminiResponseError:
            return Response(
                {
                    "error": {
                        "code": "invalid_provider_response",
                        "details": "Gemini returned an invalid analysis response.",
                    }
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        response_data = GeminiAnalysisResponseSerializer.from_candidates(
            extraction.candidates
        )
        return Response(response_data, status=status.HTTP_200_OK)
