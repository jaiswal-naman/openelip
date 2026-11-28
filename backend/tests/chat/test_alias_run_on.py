"""A model that copies an alias and runs on in the same string still names that alias; anything else is refused.

The values are the ones gpt-6.2-sol and gpt-6-luna wrote on 28 November 2026, which made every chat turn that opened a
decision fail. The alias table still decides whether the alias means anything (tests/chat/test_tools.py).
"""

import pytest
from pydantic import ValidationError

from app.chat.schemas import ChatStep, GetDecision


@pytest.mark.parametrize(
    ("written", "alias"),
    [
        ("d1", "d1"),
        ("d5ч", "d5"),
        ("d5 өлк?", "d5"),
        ("d1‌​", "d1"),
        ("d1},{", "d1"),
        ("d5 with Kubernetes evidence compare?", "d5"),
        ('d1\\bs8wr8zt4n"},{"tool":"get_decision","decision":"d2"}', "d1"),
        ("  d12", "d12"),
    ],
)
def test_the_alias_a_value_starts_with_is_kept_and_the_run_on_is_dropped(written: str, alias: str) -> None:
    assert GetDecision.model_validate({"tool": "get_decision", "decision": written}).decision == alias


@pytest.mark.parametrize("written", ["not an alias", "x1", "D1", "decision d1", "", "dd1", "d"])
def test_a_value_that_does_not_start_with_an_alias_is_still_refused(written: str) -> None:
    with pytest.raises(ValidationError):
        GetDecision.model_validate({"tool": "get_decision", "decision": written})


def test_a_whole_step_with_a_run_on_alias_is_a_usable_step() -> None:
    call = '{"tool":"get_decision","decision":"d5 with Kubernetes evidence compare?","job":"j5"}'
    step = ChatStep.model_validate_json('{"tool_calls":[' + call + '],"reply":null}')
    assert [(call.decision, call.job) for call in step.tool_calls] == [("d5", "j5")]
