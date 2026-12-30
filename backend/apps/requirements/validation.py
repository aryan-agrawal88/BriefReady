import re
import uuid

from apps.clarifications.models import ClarificationAnswer
from apps.projects.models import Project, ProjectSource

DENIAL_BEFORE = re.compile(
    r"\b(?:no|not|never|don't need|do not need|doesn't need|does not need|"
    r"don't want|do not want|don't like|do not like|shouldn't|should not|"
    r"doesn't like|does not like|"
    r"not required|not needed|not necessary|do not require|does not require|"
    r"don't require|without)\s+(?:[\w-]+\s+){0,2}$",
    re.IGNORECASE,
)
ABSENCE_BEFORE = re.compile(
    r"\b(?:don't have|do not have|doesn't have|does not have|"
    r"haven't got|hasn't got)\s+(?:[\w-]+\s+){0,2}$",
    re.IGNORECASE,
)
DENIAL_AFTER = re.compile(
    r"^\s+(?:(?:is\s+)?(?:not required|not needed|unnecessary)|"
    r"isn't required|isn't needed)\b",
    re.IGNORECASE,
)
UNCERTAINTY = re.compile(
    r"\b(?:maybe|perhaps|possibly|might|could|not sure|uncertain|later|"
    r"if possible|eventually|asap|soon|tbd|to be decided|around|yet)\b",
    re.IGNORECASE,
)
INTENT = re.compile(
    r"\b(?:need|want|require(?:d)?|must|should|include|add|build|create|"
    r"provide|supply|support|allow|enable|implement|prefer|like|budget|"
    r"deadline|due\s+date|by|before|within|works?\s+on\s+mobile|"
    r"acceptance\s+criteria)\b",
    re.IGNORECASE,
)
NUMBER = re.compile(r"\d+(?:[,.]\d+)*%?")
CLAUSE_SEPARATOR = re.compile(
    r"[;,\n.!?]|\b(?:but|however|although|except)\b",
    re.IGNORECASE,
)
INTENT_SEPARATOR = re.compile(
    r"[;.!?\n]|\b(?:but|however|although|except)\b",
    re.IGNORECASE,
)


class CitationValidationError(ValueError):
    pass


def _python_index_from_utf16(text: str, offset: int) -> int | None:
    if offset < 0:
        return None
    units = 0
    for index, character in enumerate(text):
        if units == offset:
            return index
        units += 2 if ord(character) > 0xFFFF else 1
        if units > offset:
            return None
    return len(text) if units == offset else None


def _is_word_character(character: str) -> bool:
    return bool(character) and (character.isalnum() or character == "_")


def _whole_anchor_index(quotation: str, anchor: str) -> int:
    for match in re.finditer(re.escape(anchor), quotation, re.IGNORECASE):
        index = match.start()
        before = quotation[index - 1] if index else ""
        after_index = match.end()
        after = quotation[after_index] if after_index < len(quotation) else ""
        if not _is_word_character(before) and not _is_word_character(after):
            return index
    return -1


def _resolve_evidence_source(project: Project, evidence: dict) -> tuple[str, str]:
    source_type = evidence.get("sourceType")
    try:
        source_id = uuid.UUID(str(evidence.get("sourceId")))
    except (ValueError, TypeError, AttributeError) as exc:
        raise CitationValidationError("Evidence source id is invalid.") from exc

    if source_type == "client_message":
        source = ProjectSource.objects.filter(
            id=source_id,
            project=project,
        ).first()
        if source is None:
            raise CitationValidationError(
                "Evidence does not belong to a saved project source."
            )
        expected_label = source.source_label
        source_text = source.source_text
    elif source_type == "clarification_answer":
        answer = ClarificationAnswer.objects.filter(
            id=source_id,
            question__project=project,
        ).first()
        if answer is None:
            raise CitationValidationError(
                "Evidence does not belong to a clarification answer in this project."
            )
        expected_label = answer.source_label
        source_text = answer.answer
    else:
        raise CitationValidationError("Evidence source type is not supported.")

    if evidence.get("sourceLabel") != expected_label:
        raise CitationValidationError("Evidence source label does not match.")
    return source_text, expected_label


def _context(
    source_text: str,
    start: int,
    end: int,
    separator: re.Pattern,
) -> str:
    context_start = 0
    context_end = len(source_text)
    for match in separator.finditer(source_text):
        if match.end() <= start:
            context_start = match.end()
        elif match.start() >= end:
            context_end = match.start()
            break
    return source_text[context_start:context_end]


def validate_confirmed_citations(
    project: Project,
    statement: str,
    evidence_items: list[dict],
) -> None:
    if not evidence_items:
        raise CitationValidationError(
            "Confirmed requirements need at least one source citation."
        )

    _, separator, anchor = statement.partition(":")
    anchor = anchor.strip() if separator else ""
    if not anchor:
        raise CitationValidationError(
            "Confirmed requirement statements must identify their cited claim."
        )

    for evidence in evidence_items:
        quotation = evidence.get("quotation")
        source_range = evidence.get("range")
        if not isinstance(quotation, str) or not isinstance(source_range, dict):
            raise CitationValidationError("Evidence quotation or range is invalid.")
        start = source_range.get("start")
        end = source_range.get("end")
        if (
            not isinstance(start, int)
            or isinstance(start, bool)
            or not isinstance(end, int)
            or isinstance(end, bool)
            or end <= start
        ):
            raise CitationValidationError("Evidence range is invalid.")

        source_text, _ = _resolve_evidence_source(project, evidence)
        python_start = _python_index_from_utf16(source_text, start)
        python_end = _python_index_from_utf16(source_text, end)
        if python_start is None or python_end is None or python_end <= python_start:
            raise CitationValidationError("Evidence range is outside the source.")
        if source_text[python_start:python_end] != quotation:
            raise CitationValidationError(
                "Evidence quotation does not match its saved source range."
            )

        anchor_index = _whole_anchor_index(quotation, anchor)
        if anchor_index < 0:
            raise CitationValidationError(
                "Evidence quotation does not contain the claimed requirement."
            )
        anchor_start = python_start + anchor_index
        anchor_end = anchor_start + len(anchor)
        before = source_text[max(0, anchor_start - 60) : anchor_start]
        after = source_text[anchor_end : min(len(source_text), anchor_end + 40)]
        if (
            DENIAL_BEFORE.search(before)
            or DENIAL_AFTER.search(after)
            or ABSENCE_BEFORE.search(before)
        ):
            raise CitationValidationError(
                "Negated requirements cannot be saved as confirmed."
            )
        if UNCERTAINTY.search(
            _context(source_text, python_start, python_end, CLAUSE_SEPARATOR)
        ):
            raise CitationValidationError(
                "Uncertain requirements cannot be saved as confirmed."
            )
        statement_numbers = NUMBER.findall(statement)
        quote_numbers = NUMBER.findall(quotation)
        cursor = 0
        for number in statement_numbers:
            try:
                cursor = quote_numbers.index(number, cursor) + 1
            except ValueError as exc:
                raise CitationValidationError(
                    "Requirement numbers must match the source quotation."
                ) from exc
        if not INTENT.search(
            _context(source_text, python_start, python_end, INTENT_SEPARATOR)
        ):
            raise CitationValidationError(
                "The source citation does not explicitly request this requirement."
            )
