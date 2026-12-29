from django.utils import timezone
from rest_framework import serializers

from apps.projects.models import Project
from apps.sharing.models import ClientQuestionnaire, ProjectShare

ALLOWED_QUESTION_TYPES = {"single_choice", "multiple_choice", "text"}


def _validate_questions_list(value):
    if not isinstance(value, list) or len(value) == 0:
        raise serializers.ValidationError("At least one question is required.")
    if len(value) > 50:
        raise serializers.ValidationError("A questionnaire may contain at most 50 questions.")
    seen_ids = set()
    for item in value:
        if not isinstance(item, dict):
            raise serializers.ValidationError("Each question must be an object.")
        qid = item.get("id")
        prompt = item.get("prompt")
        qtype = item.get("type")
        if not isinstance(qid, str) or not qid.strip() or len(qid) > 80:
            raise serializers.ValidationError("Each question needs a valid string id.")
        if qid in seen_ids:
            raise serializers.ValidationError(f"Duplicate question id: {qid}.")
        seen_ids.add(qid)
        if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 500:
            raise serializers.ValidationError("Each question needs a prompt (max 500 chars).")
        if qtype not in ALLOWED_QUESTION_TYPES:
            raise serializers.ValidationError(f"Unsupported question type: {qtype}.")
        options = item.get("options")
        if qtype in {"single_choice", "multiple_choice"}:
            if not isinstance(options, list) or len(options) == 0 or not all(
                isinstance(opt, str) and opt.strip() and len(opt) <= 200 for opt in options
            ):
                raise serializers.ValidationError(
                    f"Question '{qid}' must include a non-empty list of option strings."
                )
    return value


def _answer_has_value(answer: dict) -> bool:
    selected = answer.get("selectedOptions") or []
    text = (answer.get("textValue") or "").strip()
    return bool(selected or text)


def _is_question_visible(question: dict, answers: dict) -> bool:
    condition = question.get("condition")
    if not isinstance(condition, dict):
        return True
    dep_id = condition.get("questionId")
    equals_any = condition.get("equalsAny") or []
    dep = answers.get(dep_id)
    if not isinstance(dep, dict):
        return False
    values = list(dep.get("selectedOptions") or [])
    if dep.get("textValue"):
        values.append(str(dep["textValue"]))
    return any(expected in values for expected in equals_any)


def derive_questionnaire_status(
    questions: list,
    answers: dict,
    *,
    submitted: bool = False,
) -> str:
    visible = [q for q in questions if _is_question_visible(q, answers)]
    answered_visible = [
        q for q in visible if _answer_has_value(answers.get(q["id"], {}))
    ]
    required_visible = [q for q in visible if q.get("required")]
    answered_required = [
        q for q in required_visible if _answer_has_value(answers.get(q["id"], {}))
    ]
    if submitted and len(answered_required) == len(required_visible):
        return ClientQuestionnaire.Status.COMPLETED
    if required_visible and len(answered_required) == len(required_visible):
        return ClientQuestionnaire.Status.COMPLETED
    if answered_visible:
        return ClientQuestionnaire.Status.PARTIALLY_ANSWERED
    return ClientQuestionnaire.Status.SHARED


class ShareCreateSerializer(serializers.Serializer):
    projectId = serializers.PrimaryKeyRelatedField(
        source="project",
        queryset=Project.objects.all(),
    )
    expiresAt = serializers.DateTimeField(
        source="expires_at",
        required=False,
        allow_null=True,
    )

    def validate_projectId(self, project):
        if project.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "The project is not available to this account."
            )
        return project

    def validate_expiresAt(self, value):
        if value is not None and value <= timezone.now():
            raise serializers.ValidationError(
                "A share link must expire in the future."
            )
        return value


class ProjectShareSerializer(serializers.ModelSerializer):
    projectId = serializers.UUIDField(source="project_id", read_only=True)
    expiresAt = serializers.DateTimeField(source="expires_at", read_only=True)
    revokedAt = serializers.DateTimeField(source="revoked_at", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = ProjectShare
        fields = [
            "id",
            "projectId",
            "permission",
            "expiresAt",
            "revokedAt",
            "createdAt",
        ]
        read_only_fields = fields


class ShareCreateResponseSerializer(serializers.Serializer):
    share = ProjectShareSerializer()
    token = serializers.CharField()
    url = serializers.URLField()


class ClientQuestionnaireCreateSerializer(serializers.Serializer):
    projectId = serializers.PrimaryKeyRelatedField(
        source="project",
        queryset=Project.objects.all(),
    )
    title = serializers.CharField(max_length=180)
    clientName = serializers.CharField(
        source="client_name",
        max_length=120,
        required=False,
        allow_blank=True,
        default="",
    )
    initialIdea = serializers.CharField(
        source="initial_idea",
        max_length=5000,
        required=False,
        allow_blank=True,
        default="",
    )
    summary = serializers.JSONField(required=False, default=dict)
    questions = serializers.JSONField()
    expiresAt = serializers.DateTimeField(
        source="expires_at",
        required=False,
        allow_null=True,
    )

    def validate_projectId(self, project):
        if project.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "The project is not available to this account."
            )
        return project

    def validate_questions(self, value):
        return _validate_questions_list(value)

    def validate_summary(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Summary must be a JSON object.")
        if len(str(value)) > 20_000:
            raise serializers.ValidationError("Summary is too large.")
        return value

    def validate_expiresAt(self, value):
        if value is not None and value <= timezone.now():
            raise serializers.ValidationError(
                "A questionnaire link must expire in the future."
            )
        return value


class ClientQuestionnaireUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=180, required=False)
    clientName = serializers.CharField(
        source="client_name",
        max_length=120,
        required=False,
        allow_blank=True,
    )
    questions = serializers.JSONField(required=False)
    expectedUpdatedAt = serializers.DateTimeField(
        source="expected_updated_at",
        required=False,
        allow_null=True,
    )

    def validate_questions(self, value):
        return _validate_questions_list(value)


class ClientQuestionnaireRegenerateSerializer(serializers.Serializer):
    expiresAt = serializers.DateTimeField(
        source="expires_at",
        required=False,
        allow_null=True,
    )

    def validate_expiresAt(self, value):
        if value is not None and value <= timezone.now():
            raise serializers.ValidationError(
                "A questionnaire link must expire in the future."
            )
        return value


class ClientQuestionnaireSerializer(serializers.ModelSerializer):
    projectId = serializers.UUIDField(source="project_id", read_only=True)
    clientName = serializers.CharField(source="client_name", read_only=True)
    initialIdea = serializers.CharField(source="initial_idea", read_only=True)
    expiresAt = serializers.DateTimeField(source="expires_at", read_only=True)
    revokedAt = serializers.DateTimeField(source="revoked_at", read_only=True)
    submittedAt = serializers.DateTimeField(source="submitted_at", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = ClientQuestionnaire
        fields = [
            "id",
            "projectId",
            "title",
            "clientName",
            "initialIdea",
            "summary",
            "questions",
            "answers",
            "status",
            "expiresAt",
            "revokedAt",
            "submittedAt",
            "createdAt",
            "updatedAt",
        ]
        read_only_fields = fields


class ClientQuestionnaireCreateResponseSerializer(serializers.Serializer):
    questionnaire = ClientQuestionnaireSerializer()
    token = serializers.CharField()
    url = serializers.URLField()


class PublicClientQuestionnaireSerializer(serializers.Serializer):
    title = serializers.CharField()
    clientName = serializers.CharField(allow_blank=True)
    questions = serializers.JSONField()
    answers = serializers.JSONField()
    status = serializers.CharField()
    expiresAt = serializers.DateTimeField(allow_null=True)
    submittedAt = serializers.DateTimeField(allow_null=True)
    updatedAt = serializers.DateTimeField()


class ClientAnswerSubmitSerializer(serializers.Serializer):
    answers = serializers.JSONField()
    mode = serializers.ChoiceField(choices=["save", "submit"], default="save")

    def validate_answers(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Answers must be a JSON object.")
        if len(str(value)) > 80_000:
            raise serializers.ValidationError("Submitted answers are too large.")

        questionnaire = self.context["questionnaire"]
        question_map = {q["id"]: q for q in questionnaire.questions}
        normalized = {}

        for qid, raw in value.items():
            if qid not in question_map:
                raise serializers.ValidationError(
                    f"Answer references unknown question id: {qid}."
                )
            if not isinstance(raw, dict):
                raise serializers.ValidationError(
                    f"Answer for '{qid}' must be an object."
                )
            question = question_map[qid]
            selected = raw.get("selectedOptions") or []
            text_value = raw.get("textValue") or ""

            if not isinstance(selected, list) or not all(
                isinstance(opt, str) for opt in selected
            ):
                raise serializers.ValidationError(
                    f"selectedOptions for '{qid}' must be a list of strings."
                )
            if not isinstance(text_value, str) or len(text_value) > 4000:
                raise serializers.ValidationError(
                    f"textValue for '{qid}' must be a string up to 4000 characters."
                )

            qtype = question.get("type")
            allowed_options = set(question.get("options") or [])
            if qtype == "single_choice" and len(selected) > 1:
                raise serializers.ValidationError(
                    f"Question '{qid}' allows only a single choice."
                )
            if qtype in {"single_choice", "multiple_choice"} and selected:
                invalid = [opt for opt in selected if opt not in allowed_options]
                if invalid:
                    raise serializers.ValidationError(
                        f"Question '{qid}' contains an unrecognized option."
                    )

            answered_at = raw.get("answeredAt")
            if not isinstance(answered_at, str) or not answered_at.strip():
                answered_at = timezone.now().isoformat()

            normalized[qid] = {
                "questionId": qid,
                "selectedOptions": selected,
                "textValue": text_value,
                "answeredAt": answered_at,
            }

        return normalized

    def validate(self, attrs):
        if attrs["mode"] == "submit":
            questionnaire = self.context["questionnaire"]
            answers = attrs["answers"]
            missing = []
            for question in questionnaire.questions:
                if not _is_question_visible(question, answers):
                    continue
                if question.get("required") and not _answer_has_value(
                    answers.get(question["id"], {})
                ):
                    missing.append(question["prompt"])
            if missing:
                raise serializers.ValidationError(
                    {
                        "answers": (
                            f"Please answer all required questions before submitting: {missing[0]}"
                        )
                    }
                )
        return attrs
