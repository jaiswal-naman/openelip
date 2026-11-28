"""The only ingest file other modules may import: what the job index offers the rest of the application.

Plans that add a public function (search, get_job, verify_live, the requirement helpers) add it here; nothing else in
app.ingest is part of that interface.
"""

from .direct import DirectRequirement, close_direct_job, publish_direct_job
from .extraction import extract_now
from .liveness import unchecked_apply_links, verify_live
from .logos import sha_for_source as logo_sha_sql
from .logos import url_of as logo_url
from .normalize import parse_location
from .requirements.rules import extract as rules_extract
from .requirements.segment import segments
from .requirements.task import PROMPT_VERSION as REQUIREMENTS_PROMPT_VERSION
from .requirements.task import TASK as REQUIREMENTS_TASK
from .requirements.task import run as extract_requirements
from .requirements.validate import RequirementRow, ValidationResult, to_rows
from .search import InvalidCursor, SearchPage, get_job, search

__all__ = [
    "REQUIREMENTS_PROMPT_VERSION",
    "REQUIREMENTS_TASK",
    "DirectRequirement",
    "InvalidCursor",
    "RequirementRow",
    "SearchPage",
    "ValidationResult",
    "close_direct_job",
    "extract_now",
    "extract_requirements",
    "get_job",
    "logo_sha_sql",
    "logo_url",
    "parse_location",
    "publish_direct_job",
    "rules_extract",
    "search",
    "segments",
    "to_rows",
    "unchecked_apply_links",
    "verify_live",
]
