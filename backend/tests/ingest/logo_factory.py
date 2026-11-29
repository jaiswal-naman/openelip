"""give_logo(conn, job_id): the job's board gets an invented company domain and a stored logo; returns the logo's URL.
For the tests of each response that names a company next to its logo."""

import hashlib
import io
from uuid import uuid4

from PIL import Image
from sqlalchemy import Connection, text

from app.ingest import logos


def give_logo(conn: Connection, job_id: int) -> str:
    domain = f"logo-{uuid4().hex[:10]}-demo.org"
    conn.execute(
        text("UPDATE job_sources SET company_domain = :d WHERE id = (SELECT source_id FROM jobs WHERE id = :j)"),
        {"d": domain, "j": job_id},
    )
    raw = io.BytesIO()
    Image.new("RGBA", (64, 64), (30, 90, 200, 255)).save(raw, format="PNG")
    encoded = logos.to_png(raw.getvalue())
    assert not isinstance(encoded, str)
    image, width, height = encoded
    logos.store(conn, domain, logos.Logo("found", image, width, height, f"https://{domain}/favicon.ico"))
    return f"/v1/logos/{hashlib.sha256(image).hexdigest()}"
