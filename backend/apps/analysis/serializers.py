from rest_framework import serializers

from apps.analysis.schemas import RequirementCandidate


class GeminiAnalysisRequestSerializer(serializers.Serializer):
    sourceText = serializers.CharField(
        source="source_text",
        allow_blank=False,
        max_length=20_000,
        trim_whitespace=False,
    )
    externalProcessingConsent = serializers.BooleanField(
        source="external_processing_consent",
        required=True,
    )

    def validate_sourceText(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("The source message cannot be blank.")
        return value

    def validate_externalProcessingConsent(self, value: bool) -> bool:
        if value is not True:
            raise serializers.ValidationError(
                "Explicit consent is required to send this message to Google for analysis."
            )
        return value


class GeminiAnalysisResponseSerializer(serializers.Serializer):
    candidates = serializers.ListField(
        child=serializers.DictField(),
        max_length=100,
    )

    @classmethod
    def from_candidates(cls, candidates: list[RequirementCandidate]) -> dict:
        return {
            "candidates": [
                candidate.model_dump(mode="json") for candidate in candidates
            ]
        }
