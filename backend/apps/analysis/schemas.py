from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


RequirementCategory = Literal[
    "project_type",
    "deliverable",
    "page",
    "feature",
    "design_preference",
    "budget",
    "deadline",
    "content_responsibility",
    "payment",
    "authentication",
    "integration",
    "acceptance_criteria",
    "other",
]


class RequirementCandidate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: RequirementCategory
    statement: str = Field(min_length=1, max_length=500)
    anchor: str = Field(min_length=1, max_length=120)
    quotation: str = Field(min_length=1, max_length=1500)
    weight: float = Field(ge=0, le=5)


class CandidateExtraction(BaseModel):
    model_config = ConfigDict(extra="forbid")

    candidates: list[RequirementCandidate] = Field(max_length=100)
