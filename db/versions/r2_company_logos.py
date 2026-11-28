"""Company logos (owner decision 3 of the redesign; ARCHITECTURE 7.6): the company's own logo, fetched by the server
from the company's own site, stored once and served from this origin.

* job_sources.company_domain: the company's web domain, which the logo is fetched from. Set by an operator, or found by
  the logo sweep from the hosts of the board's own apply links (app/ingest/logos.py). NULL: not known, so no logo.
* company_logos: one row per domain, what the last fetch found. A found logo is a PNG the server decoded and re-encoded
  itself (never the bytes as fetched), at most 128 pixels a side and 256 KB, addressed by its SHA-256 so its URL changes
  when it does. Two domains can hold the same image (one company, two names), so the hash is indexed, not unique.
  not_found and failed rows keep only when to look again.

Nothing here is about a person: the job index's own tables, public company information. The API reads logos, the
worker writes them. Additive. One transaction as app_owner, with a lock timeout. downgrade() exists for the CI
migration check on a scratch database; its first statement refuses to run on the database called app.
"""

from alembic import op

revision = "r2_company_logos"
down_revision = "r1_feedback_undismiss"
branch_labels = None
depends_on = None

LOCK_TIMEOUT = "15s"  # as in p2_0201_job_index: stop and roll back rather than queue behind a long query

# A lower-case host name of at least two labels, as a domain: letters, digits and inner hyphens, at most 253 characters.
DOMAIN = r"^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$"

UPGRADE_SQL = f"""
ALTER TABLE job_sources ADD COLUMN company_domain text
  CHECK (company_domain ~ '{DOMAIN}' AND length(company_domain) <= 253);

CREATE TABLE company_logos (
  domain        text        PRIMARY KEY CHECK (domain ~ '{DOMAIN}' AND length(domain) <= 253),
  status        text        NOT NULL CHECK (status IN ('found', 'not_found', 'failed')),
  image         bytea       CHECK (octet_length(image) <= 262144),
  sha256        text        CHECK (sha256 ~ '^[0-9a-f]{{64}}$'),
  width         smallint    CHECK (width BETWEEN 16 AND 128),
  height        smallint    CHECK (height BETWEEN 16 AND 128),
  source_url    text,       -- where the image was read, on the company's site
  error_code    text,       -- why nothing was stored: a short code, never page text
  fetched_at    timestamptz NOT NULL DEFAULT now(),
  next_fetch_at timestamptz NOT NULL,
  CHECK ((status = 'found') = (image IS NOT NULL)),
  CHECK ((image IS NULL) = (sha256 IS NULL) AND (image IS NULL) = (width IS NULL)
         AND (image IS NULL) = (height IS NULL) AND (image IS NULL) = (source_url IS NULL))
);
CREATE INDEX company_logos_due_idx ON company_logos (next_fetch_at);
CREATE INDEX company_logos_sha256_idx ON company_logos (sha256) WHERE sha256 IS NOT NULL;

GRANT SELECT ON company_logos TO app_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON company_logos TO app_worker;
"""

DOWNGRADE_SQL = """
DO $$ BEGIN IF current_database() = 'app' THEN RAISE EXCEPTION 'refusing a lossy downgrade on app'; END IF; END $$;
DROP TABLE company_logos;
ALTER TABLE job_sources DROP COLUMN company_domain;
"""


def _begin() -> None:
    op.execute(f"SET LOCAL lock_timeout = '{LOCK_TIMEOUT}'")
    op.execute("SET ROLE app_owner")  # the table is owned by app_owner, as every table is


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
