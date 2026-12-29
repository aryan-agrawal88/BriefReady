from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.analysis.serializers import (
    GeminiAnalysisRequestSerializer,
    GeminiAnalysisResponseSerializer,
)
from apps.analysis.services import (
    GeminiNotConfiguredError,
    GeminiProviderError,
    GeminiResponseError,
    GeminiTimeoutError,
    extract_candidates,
)
from config.openapi import ApiErrorSerializer


class GeminiAnalysisView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "gemini_analysis"

    @extend_schema(
        request=GeminiAnalysisRequestSerializer,
        responses={
            200: GeminiAnalysisResponseSerializer,
            400: ApiErrorSerializer,
            502: ApiErrorSerializer,
            503: ApiErrorSerializer,
            504: ApiErrorSerializer,
        },
    )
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
        except GeminiTimeoutError:
            return Response(
                {
                    "error": {
                        "code": "provider_timeout",
                        "details": (
                            "Gemini did not respond before the server timeout. "
                            "Retry or use local analysis."
                        ),
                    }
                },
                status=status.HTTP_504_GATEWAY_TIMEOUT,
            )
        except GeminiProviderError as exc:
            if exc.status_code == 429:
                code = "provider_rate_limited"
                details = "Gemini is rate limited. Retry later or use local analysis."
                response_status = status.HTTP_503_SERVICE_UNAVAILABLE
            elif exc.status_code in {401, 403}:
                code = "provider_authentication_failed"
                details = (
                    "Gemini rejected the server credentials or API access. "
                    "Check the server-side Gemini configuration."
                )
                response_status = status.HTTP_502_BAD_GATEWAY
            elif exc.status_code == 404:
                code = "provider_model_unavailable"
                details = (
                    "The configured Gemini model is unavailable. "
                    "Check GEMINI_MODEL and API access."
                )
                response_status = status.HTTP_502_BAD_GATEWAY
            elif exc.status_code == 400:
                code = "provider_rejected_request"
                details = (
                    "Gemini rejected the request. Check model and structured "
                    "output compatibility."
                )
                response_status = status.HTTP_502_BAD_GATEWAY
            else:
                code = "provider_unavailable"
                details = (
                    "Gemini could not complete the analysis. "
                    "Retry later or use local analysis."
                )
                response_status = status.HTTP_502_BAD_GATEWAY
            return Response(
                {
                    "error": {
                        "code": code,
                        "details": details,
                    }
                },
                status=response_status,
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
