"""Undo a dismissal: feedback_kind gains 'undismiss' (API.md 2.5; the redesign's Undo after Dismiss).

feedback_events stays append-only. Taking a dismissal back is one more event, and the latest event of a job decides its
state, as before: after 'undismiss' the job is neither dismissed nor saved.

Additive. One transaction as app_owner, who owns the type. PostgreSQL lets ADD VALUE run in a transaction, and the new
value is used only after it commits. downgrade() exists for the CI migration check on a scratch database: the type is
rebuilt without the value, each 'undismiss' row becomes 'unsave' (which leaves a dismissed job in the same state), and
its first statement refuses to run on the database called app.
"""

from alembic import op

revision = "r1_feedback_undismiss"
down_revision = "e1_embedding_models"
branch_labels = None
depends_on = None

LOCK_TIMEOUT = "15s"  # as in p2_0201_job_index: stop and roll back rather than queue behind a long query

UPGRADE_SQL = "ALTER TYPE feedback_kind ADD VALUE IF NOT EXISTS 'undismiss' AFTER 'dismiss'"

# The CHECK names the type, so it is dropped while the column changes type and made again as it was. A type change
# rewrites the table without firing the append-only trigger.
DOWNGRADE_SQL = """
DO $$ BEGIN IF current_database() = 'app' THEN RAISE EXCEPTION 'refusing a lossy downgrade on app'; END IF; END $$;
ALTER TABLE feedback_events DROP CONSTRAINT feedback_events_check;
ALTER TYPE feedback_kind RENAME TO feedback_kind_with_undismiss;
CREATE TYPE feedback_kind AS ENUM ('save', 'unsave', 'dismiss');
ALTER TABLE feedback_events ALTER COLUMN kind TYPE feedback_kind
  USING (CASE kind::text WHEN 'undismiss' THEN 'unsave' ELSE kind::text END)::feedback_kind;
DROP TYPE feedback_kind_with_undismiss;
ALTER TABLE feedback_events
  ADD CONSTRAINT feedback_events_check CHECK ((kind = 'dismiss') = (dismiss_reason IS NOT NULL));
"""


def _begin() -> None:
    op.execute(f"SET LOCAL lock_timeout = '{LOCK_TIMEOUT}'")
    op.execute("SET ROLE app_owner")


def _end() -> None:
    op.execute("RESET ROLE")  # Alembic writes alembic_version next, as the login that started the migration
    op.execute("RESET lock_timeout")


def upgrade() -> None:
    _begin()
    op.execute(UPGRADE_SQL)
    _end()


def downgrade() -> None:
    _begin()
    op.execute(DOWNGRADE_SQL)
    _end()
