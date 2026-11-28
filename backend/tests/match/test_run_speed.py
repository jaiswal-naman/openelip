"""A match run's model calls run together, and its best-ranked unread jobs are read on the spot.

No database and no model: the calls are replaced by functions that wait different times, so a run that mixed up the
answers, lost the order, or ran one call at a time would show it. Every job here is invented.
"""

import threading
import time
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

import pytest

from app.ingest import extraction
from app.match import service
from app.match.checker import JobFacts
from app.match.retrieval import Candidate
from app.match.validator import Accepted, Rejected

NOW = datetime(2030, 1, 1, tzinfo=timezone.utc)


def _candidate(job_id: int, *, read: bool = True, score: float = 1.0) -> Candidate:
    facts = JobFacts.__new__(JobFacts)  # the run under test never reads the job's facts
    return Candidate(
        job_id=job_id,
        title=f"Invented role {job_id}",
        facts=facts,
        content_version=1,
        requirements_version=1 if read else None,
        changed_at=NOW,
        change_note=None,
        unverified=(),
        violated_kinds=(),
        retrieval_rank=job_id,
        rrf_score=score,
    )


def _to_score(job_id: int) -> Any:
    return service._ToScore(_candidate(job_id), [{"id": job_id}], f"Invented posting {job_id}")


def test_the_calls_run_together_and_the_answers_stay_with_their_jobs(monkeypatch: pytest.MonkeyPatch) -> None:
    in_flight, most = 0, 0
    lock = threading.Lock()

    def answer(request: Any, user_id: Any) -> Accepted | Rejected:
        nonlocal in_flight, most
        with lock:
            in_flight += 1
            most = max(most, in_flight)
        time.sleep(0.05 * (10 - request % 10))  # later jobs answer first
        with lock:
            in_flight -= 1
        return Accepted((), weak_fit=False) if request % 2 == 0 else Rejected(1, "invented")

    monkeypatch.setattr(service, "_concurrency", lambda: 8)
    monkeypatch.setattr(service.evidence, "build_request", lambda facts, requirements, **_: requirements[0]["id"])
    monkeypatch.setattr(service, "_answer", answer)
    started = time.monotonic()
    scores = service._score(uuid4(), [_to_score(i) for i in range(1, 17)], [], (), may_score=True)
    elapsed = time.monotonic() - started

    assert most > 1, "the calls ran one at a time"
    assert elapsed < 0.05 * sum(10 - i % 10 for i in range(1, 17)) / 2
    assert set(scores.accepted) == {i for i in range(1, 17) if i % 2 == 0}
    assert scores.rejected == {i for i in range(1, 17) if i % 2 == 1}
    assert list(scores.accepted) == sorted(scores.accepted), "answers are read back in pre-rank order"


@pytest.mark.parametrize(("adapter", "expected"), [("fake", 1), ("openai", service.SCORE_CONCURRENCY)])
def test_with_the_fake_provider_the_calls_stay_one_at_a_time(
    monkeypatch: pytest.MonkeyPatch, adapter: str, expected: int
) -> None:
    # the fake provider hands its recordings out in call order, which calls made together would shuffle
    monkeypatch.setattr(service.registry, "route", lambda task, settings: type("Route", (), {"adapter": adapter})())
    assert service._concurrency() == expected


def test_a_run_reads_its_unread_best_ranked_jobs_and_only_those(monkeypatch: pytest.MonkeyPatch) -> None:
    asked: list[list[tuple[int, int]]] = []
    monkeypatch.setattr(service.ingest, "extract_now", lambda jobs: asked.append(list(jobs)) or 0)
    found = [_candidate(1, score=0.9), _candidate(2, read=False, score=0.8), _candidate(3, read=False, score=0.7)]
    prepared = service._Prepared(uuid4(), 1, [], [], found, [], 0, [service._ToScore(found[0], [{"id": 1}], "x")])

    again = service._read_missing(uuid4(), prepared, 2, NOW)

    assert asked == [[(2, 1)]], "only the unread jobs within the run's limit are read"
    assert again is prepared  # nothing was read (the stub read none), so the run goes on with what it had


def test_nothing_is_read_on_the_spot_without_a_real_model(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(extraction, "_unavailable", lambda: "replay_only")
    called = []
    monkeypatch.setattr(extraction, "extract", lambda conn, payload: called.append(payload))
    assert extraction.extract_now([(1, 1), (2, 1)]) == 0
    assert called == []


def test_a_job_that_fails_to_read_never_fails_the_run(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(extraction, "_unavailable", lambda: None)

    class Tx:
        def __enter__(self) -> None:
            return None

        def __exit__(self, *exc: object) -> None:
            return None

    monkeypatch.setattr(extraction.db, "transaction", lambda **_: Tx())

    def extract(conn: Any, payload: dict[str, int]) -> None:
        if payload["job_id"] == 2:
            raise RuntimeError("invented failure")

    monkeypatch.setattr(extraction, "extract", extract)
    assert extraction.extract_now([(1, 1), (2, 1), (3, 1)]) == 3
