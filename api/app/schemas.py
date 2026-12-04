"""
What the browser sends and what comes back.

Every number in a request is already formatted as text by the app ("$1,200",
"12.5%"). This service never calculates a figure; it only passes them on and
checks that the AI copied them exactly.
"""
from typing import Literal

from pydantic import BaseModel, Field

Short = Field(max_length=80)
Money = Field(max_length=24)


class Mover(BaseModel):
    name: str = Short  # an account label
    direction: Literal["up", "down"]
    amount: str = Money
    pct: str | None = Field(default=None, max_length=12)
    liability: bool = False  # for a card or loan, "up" means less owed


class GoalFact(BaseModel):
    name: str = Short
    state: Literal["reached", "ahead", "on_track", "behind", "overdue", "unknown", "no-data"]
    current: str = Money
    target: str = Money
    target_month: str = Field(max_length=20)
    needed_per_month: str | None = Field(default=None, max_length=24)
    pace_per_month: str | None = Field(default=None, max_length=24)
    projected_month: str | None = Field(default=None, max_length=20)


class Funding(BaseModel):
    state: Literal["none", "unknown", "covered", "short"]
    needed_per_month: str | None = Field(default=None, max_length=24)
    pace_per_month: str | None = Field(default=None, max_length=24)
    gap_per_month: str | None = Field(default=None, max_length=24)


class Suggestion(BaseModel):
    kind: Literal["over_assigned", "short", "behind", "overdue", "unassigned", "healthy", "need_history", "no_goals", "first"]
    goal_name: str | None = Field(default=None, max_length=80)
    amount: str | None = Field(default=None, max_length=24)
    amount2: str | None = Field(default=None, max_length=24)


class Standard(BaseModel):
    """The plain recap the app already wrote from its own calculations. The AI rewords it; it does not write from scratch."""

    headline: str = Field(max_length=400)
    biggest_mover: str | None = Field(default=None, max_length=300)
    goals: list[str] = Field(default_factory=list, max_length=10)
    suggestion: str = Field(max_length=400)


class RecapRequest(BaseModel):
    month: str = Field(max_length=20)
    prev_month: str | None = Field(default=None, max_length=20)
    net_worth: str = Money
    change_direction: Literal["up", "down", "flat"] | None = None
    change_amount: str | None = Field(default=None, max_length=24)
    change_pct: str | None = Field(default=None, max_length=12)
    movers: list[Mover] = Field(default_factory=list, max_length=5)
    not_entered: list[str] = Field(default_factory=list, max_length=10)
    goals: list[GoalFact] = Field(default_factory=list, max_length=10)
    funding: Funding
    unassigned: str | None = Field(default=None, max_length=24)
    suggestion: Suggestion
    unusual_count: int = Field(default=0, ge=0, le=50)
    standard: Standard | None = None


class RecapResponse(BaseModel):
    headline: str = Field(min_length=1, max_length=400)
    goals: str = Field(default="", max_length=700)
    suggestion: str = Field(min_length=1, max_length=500)
