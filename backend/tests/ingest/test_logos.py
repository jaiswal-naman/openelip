"""Company logos (redesign decision 3; ARCHITECTURE 7.6): the domain from the board's own apply links, the visit to the
company's own site, the image check and re-encoding, storing, serving, and the URL next to company names.

Every site, company and image is invented, and no test reaches the network: a visit runs through a scripted `fetch`,
or through the real platform.http.fetch_public over httpx.MockTransport with DNS answered by the test.
"""

import hashlib
import io
from datetime import timedelta
from uuid import uuid4

import httpx
import pytest
from PIL import Image, PngImagePlugin
from sqlalchemy import text

from app.ingest import jobs as ingest_jobs
from app.ingest import logos
from app.platform import http
from tests.conftest import _empty_tables

SITE = "lumen-demo.com"  # an invented company on a name the tests never resolve for real


def png(width=64, height=64, colour=(200, 30, 30, 255), *, text_chunk: str | None = None) -> bytes:
    image = Image.new("RGBA", (width, height), colour)
    info = None
    if text_chunk is not None:
        info = PngImagePlugin.PngInfo()
        info.add_text("Comment", text_chunk)
    out = io.BytesIO()
    image.save(out, format="PNG", pnginfo=info)
    return out.getvalue()


def ico(sizes=((16, 16), (48, 48))) -> bytes:
    out = io.BytesIO()
    Image.new("RGBA", (48, 48), (10, 120, 200, 255)).save(out, format="ICO", sizes=list(sizes))
    return out.getvalue()


def answer(status=200, body: bytes | None = None, content_type: str | None = "text/html"):
    return http.PublicResponse(status, "", content_type, body)


def scripted(pages: dict[str, http.PublicResponse | Exception]):
    """A fetch that answers from a dict by URL; anything else is a 404. It records what was asked for."""
    asked: list[str] = []

    def fetch(url: str, **options) -> http.PublicResponse:
        asked.append(url)
        found = pages.get(url, answer(404, None, None))
        if isinstance(found, Exception):
            raise found
        body = found.body if found.content_type in options.get("types", http.ALLOWED_TYPES) else None
        return http.PublicResponse(found.status, url, found.content_type, body)  # no redirects in these scripts

    fetch.asked = asked
    return fetch


HOME = (
    '<html><head><link rel="icon" href="/favicon-32.png" sizes="32x32">'
    '<link rel="apple-touch-icon" href="/touch.png"></head></html>'
)


# ---- the domain ----------------------------------------


@pytest.mark.parametrize(
    ("host", "domain"),
    [
        ("lumen-demo.com", "lumen-demo.com"),
        ("www.lumen-demo.com", "lumen-demo.com"),
        ("careers.lumen-demo.co.uk", "lumen-demo.co.uk"),
        ("jobs.careers.lumen-demo.com", "lumen-demo.com"),
        ("www.co.uk", "www.co.uk"),  # never stripped down to what looks like a bare suffix
        ("careers.x.io", "careers.x.io"),
        ("LUMEN-DEMO.COM.", "lumen-demo.com"),
        ("boards.greenhouse.io", None),
        ("jobs.lever.co", None),
        ("jobs.ashbyhq.com", None),
        ("acme.wd5.myworkdayjobs.com", None),
        ("www.linkedin.com", None),
        ("apply.initech-demo.invalid", None),  # the demo's reserved names are never visited
        ("example.test", None),
        ("127.0.0.1", None),
        ("localhost", None),
        ("", None),
        (None, None),
    ],
)
def test_the_company_domain_is_the_apply_links_own_site_never_an_ats_or_a_reserved_name(host, domain):
    assert logos.company_domain(host) == domain


# ---- the candidates ----------------------------------------


def test_the_candidates_are_the_icon_links_largest_first_then_the_two_usual_paths_and_never_an_svg():
    page = """<head>
      <link rel="icon" href="/fav16.png" sizes="16x16">
      <link rel="shortcut icon" href="/fav.ico">
      <link rel="icon" type="image/svg+xml" href="/logo.svg">
      <link rel="mask-icon" href="/mask.svg">
      <link rel="apple-touch-icon" href="https://cdn.lumen-demo.com/touch.png">
      <link rel="icon" href="/big.png" sizes="192x192 32x32">
      <link rel="icon" href="javascript:alert(1)">
      <link rel="stylesheet" href="/site.css">
    </head>"""
    assert logos.candidates(page, "https://www.lumen-demo.com/en/") == [
        "https://www.lumen-demo.com/big.png",
        "https://cdn.lumen-demo.com/touch.png",  # an apple-touch-icon with no size counts as 180
        "https://www.lumen-demo.com/fav16.png",
        "https://www.lumen-demo.com/fav.ico",
        "https://www.lumen-demo.com/apple-touch-icon.png",
        "https://www.lumen-demo.com/favicon.ico",
    ]
    assert logos.candidates("not html at all <<<", "https://lumen-demo.com/") == [
        "https://lumen-demo.com/apple-touch-icon.png",
        "https://lumen-demo.com/favicon.ico",
    ]


# ---- the image check ----------------------------------------


def test_a_good_png_is_re_encoded_small_with_nothing_the_site_sent_kept():
    original = png(512, 512, text_chunk="<script>alert(1)</script>")
    image, width, height = logos.to_png(original)
    assert (width, height) == (128, 128) and image != original
    assert b"script" not in image and b"Comment" not in image
    decoded = Image.open(io.BytesIO(image))
    assert decoded.format == "PNG" and decoded.size == (128, 128) and not decoded.text


def test_an_icon_file_uses_its_largest_image_and_a_near_square_one_is_centred_on_a_square():
    assert logos.to_png(ico())[1:] == (48, 48)
    image, width, height = logos.to_png(png(60, 50))
    assert (width, height) == (60, 60)
    assert Image.open(io.BytesIO(image)).getpixel((0, 0))[3] == 0  # the padding is clear


@pytest.mark.parametrize(
    ("data", "reason"),
    [
        (b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', "not_an_image"),
        (b"<?xml version='1.0'?><svg/>", "not_an_image"),
        (b"<html>not an image</html>", "not_an_image"),
        (b"\x89PNG\r\n\x1a\n" + b"\x00" * 40, "undecodable"),  # a PNG by its first bytes, but not one
        (png(1100, 1100), "too_large"),
        (png(8, 8), "too_small"),
        (png(300, 100), "not_square"),  # a wordmark, not a badge
    ],
)
def test_an_image_that_is_not_a_safe_square_raster_is_refused_with_its_reason(data, reason):
    assert logos.to_png(data) == reason


# ---- one visit ----------------------------------------


def test_a_visit_takes_the_largest_declared_icon_and_stops_once_it_is_large_enough():
    fetch = scripted(
        {
            "https://lumen-demo.com/": answer(body=HOME.encode()),
            "https://lumen-demo.com/touch.png": answer(body=png(180, 180), content_type="image/png"),
        }
    )
    logo = logos.fetch_logo(SITE, fetch=fetch)
    assert (logo.status, logo.width, logo.source_url) == ("found", 128, "https://lumen-demo.com/touch.png")
    assert fetch.asked == [  # robots.txt, the page, the 180 apple-touch-icon; the 32 icon is never needed
        "https://lumen-demo.com/robots.txt",
        "https://lumen-demo.com/",
        "https://lumen-demo.com/touch.png",
    ]


def test_a_visit_falls_back_to_favicon_ico_and_keeps_the_largest_small_one():
    fetch = scripted(
        {
            "https://lumen-demo.com/": answer(body=b"<html><head></head></html>"),
            "https://lumen-demo.com/favicon.ico": answer(body=ico(((16, 16), (32, 32))), content_type="image/x-icon"),
        }
    )
    logo = logos.fetch_logo(SITE, fetch=fetch)
    assert (logo.status, logo.width, logo.height) == ("found", 32, 32)


def test_robots_txt_is_respected_for_the_page_and_for_each_image():
    closed = scripted(
        {"https://lumen-demo.com/robots.txt": answer(body=b"User-agent: *\nDisallow: /", content_type="text/plain")}
    )
    assert logos.fetch_logo(SITE, fetch=closed) == logos.Logo("not_found", error_code="robots")
    assert closed.asked == ["https://lumen-demo.com/robots.txt"]  # the page itself was never asked for

    no_icons = scripted(
        {
            "https://lumen-demo.com/robots.txt": answer(
                body=b"User-agent: *\nDisallow: /touch.png\nDisallow: /favicon.ico\nDisallow: /apple-touch-icon.png",
                content_type="text/plain",
            ),
            "https://lumen-demo.com/": answer(body=HOME.encode()),
            "https://lumen-demo.com/favicon-32.png": answer(body=png(32, 32), content_type="image/png"),
        }
    )
    logo = logos.fetch_logo(SITE, fetch=no_icons)
    assert (logo.status, logo.width) == ("found", 32)
    assert "https://lumen-demo.com/touch.png" not in no_icons.asked


def test_a_site_that_cannot_be_read_failed_and_one_with_nothing_usable_has_no_logo():
    down = scripted({"https://lumen-demo.com/": http.FetchFailed("timeout")})
    assert logos.fetch_logo(SITE, fetch=down) == logos.Logo("failed", error_code="timeout")
    refused = scripted({"https://lumen-demo.com/": http.UnsafeUrl("non_public_address")})
    assert logos.fetch_logo(SITE, fetch=refused) == logos.Logo("not_found", error_code="non_public_address")
    svg_only = scripted(
        {
            "https://lumen-demo.com/": answer(body=b'<link rel="icon" href="/logo.svg">'),
            "https://lumen-demo.com/apple-touch-icon.png": answer(body=b"<svg/>", content_type="image/png"),
            "https://lumen-demo.com/favicon.ico": answer(body=b"<svg/>", content_type="image/x-icon"),
        }
    )
    assert logos.fetch_logo(SITE, fetch=svg_only) == logos.Logo("not_found", error_code="not_an_image")


def test_through_the_real_outbound_fetch_an_image_over_the_cap_is_cut_and_a_private_address_is_refused(monkeypatch):
    """platform.http.fetch_public with a mock transport: the logo's own type list and size cap are what it applies."""
    monkeypatch.setattr(http, "resolve", lambda host: ["93.184.216.34"] if host == SITE else ["10.0.0.7"])
    huge = b"\x89PNG\r\n\x1a\n" + b"\x00" * (logos.MAX_IMAGE_BYTES + 1)

    def handle(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/":
            page = (
                b'<link rel="icon" href="/huge.png" sizes="512x512">'
                b'<link rel="icon" href="https://intranet.lumen-demo.com/x.png">'
            )
            return httpx.Response(200, headers={"content-type": "text/html"}, content=page)
        if path == "/huge.png":
            return httpx.Response(200, headers={"content-type": "image/png"}, content=huge)
        if path == "/favicon.ico":
            return httpx.Response(200, headers={"content-type": "image/vnd.microsoft.icon"}, content=ico())
        return httpx.Response(404)

    transport = httpx.MockTransport(handle)
    seen: list[str] = []

    def fetch(url: str, **options):
        seen.append(url)
        return http.fetch_public(url, transport=transport, **options)

    logo = logos.fetch_logo(SITE, fetch=fetch)
    assert (logo.status, logo.width, logo.source_url) == ("found", 48, "https://lumen-demo.com/favicon.ico")
    assert "https://intranet.lumen-demo.com/x.png" in seen  # asked for, and refused before any connection
    with pytest.raises(http.FetchFailed):
        http.fetch_public(f"https://{SITE}/huge.png", transport=transport, types=logos.IMAGE_TYPES, max_bytes=1024)
    with pytest.raises(ValueError):
        http.fetch_public(f"https://{SITE}/", transport=transport, max_bytes=http.MAX_BYTES + 1)


# ---- the database: domains, storing, serving, and the URL beside a company ----------------------------------------


def add_source(c, ats="greenhouse", token=None, domain=None):
    return c.execute(
        text(
            """INSERT INTO job_sources (ats, token, company_name, company_domain)
               VALUES (CAST(:a AS ats_type), :t, 'Lumen Demo', :d) RETURNING id"""
        ),
        {"a": ats, "t": token or uuid4().hex[:12], "d": domain},
    ).scalar_one()


def add_job(c, source, apply_url, n=None):
    n = n or uuid4().hex[:8]
    return c.execute(
        text(
            """INSERT INTO jobs (source_id, external_id, title, company_name, description, apply_url, content_hash,
                                 dedupe_key)
               VALUES (:s, :e, 'Data engineer', 'Lumen Demo', 'Invented posting text, long enough.', :u, :h, :k)
               RETURNING id"""
        ),
        {"s": source, "e": f"job-{n}", "u": apply_url, "h": f"hash-{n}", "k": f"key-{n}"},
    ).scalar_one()


@pytest.fixture
def clean_logos(engine):
    """Every data table emptied before and after (company_logos is one of them), as api_client does."""
    _empty_tables(engine)
    yield
    _empty_tables(engine)


def test_discovery_takes_the_most_common_own_site_host_and_never_replaces_an_operators_domain(engine, clean_logos):
    with engine.begin() as c:
        own = add_source(c)
        for url in ("https://careers.lumen-demo.com/jobs/1", "https://lumen-demo.com/jobs/2",
                    "https://boards.greenhouse.io/lumen/jobs/3", "https://other-demo.org/x"):  # fmt: skip
            add_job(c, own, url)
        ats_only = add_source(c, "lever")
        add_job(c, ats_only, "https://jobs.lever.co/lumen/4")
        set_by_hand = add_source(c, domain="lumen-demo.net")
        add_job(c, set_by_hand, "https://lumen-demo.com/jobs/5")
        logos.discover_domains(c)
        domains = dict(c.execute(text("SELECT id, company_domain FROM job_sources WHERE id = ANY(:i)"),
                                 {"i": [own, ats_only, set_by_hand]}).all())  # fmt: skip
        due = logos.due_domains(c, limit=500)
    assert domains == {own: "lumen-demo.com", ats_only: None, set_by_hand: "lumen-demo.net"}
    assert {"lumen-demo.com", "lumen-demo.net"} <= set(due)


def test_a_stored_logo_is_served_from_this_origin_and_its_url_sits_beside_the_company_name(
    engine, api_client, clean_logos
):
    with engine.begin() as c:
        source = add_source(c, domain="lumen-demo.org")
        job = add_job(c, source, "https://lumen-demo.org/jobs/1")
        bare = add_job(c, add_source(c, domain="nologo-demo.org"), "https://nologo-demo.org/jobs/2")
        logo = logos.fetch_logo(
            "lumen-demo.org",
            fetch=scripted({"https://lumen-demo.org/favicon.ico": answer(body=png(64, 64), content_type="image/png")}),
        )
        logos.store(c, "lumen-demo.org", logo)
        logos.store(c, "nologo-demo.org", logos.Logo("not_found", error_code="no_icon"))
        due = logos.due_domains(c, limit=500)
    digest = hashlib.sha256(logo.image).hexdigest()
    assert "lumen-demo.org" not in due and "nologo-demo.org" not in due  # both looked at: not due again yet

    served = api_client.get(f"/v1/logos/{digest}")
    assert served.status_code == 200 and served.content == logo.image
    assert served.headers["content-type"] == "image/png"
    assert served.headers["x-content-type-options"] == "nosniff"
    assert "immutable" in served.headers["cache-control"] and "sandbox" in served.headers["content-security-policy"]
    missing = api_client.get("/v1/logos/" + "0" * 64)
    assert missing.status_code == 404 and missing.json()["error"]["code"] == "not_found"
    assert api_client.get("/v1/logos/not-a-hash").status_code == 422

    jobs = {j["id"]: j for j in api_client.get("/v1/jobs", params={"limit": 100}).json()["data"]}
    assert jobs[job]["company_logo_url"] == f"/v1/logos/{digest}"
    assert jobs[bare]["company_logo_url"] is None  # no logo is null, never an error
    assert api_client.get(f"/v1/jobs/{job}").json()["data"]["company_logo_url"] == f"/v1/logos/{digest}"


def test_a_failed_visit_keeps_the_logo_found_before_and_only_moves_the_next_look(engine, clean_logos):
    with engine.begin() as c:
        logos.store(c, "lumen-demo.org", logos.Logo("found", png(64, 64), 64, 64, "https://lumen-demo.org/x.png"))
        logos.store(c, "lumen-demo.org", logos.Logo("failed", error_code="timeout"))
        row = c.execute(
            text("SELECT status, image IS NOT NULL AS kept, next_fetch_at - now() AS wait FROM company_logos")
        ).one()
    assert (row.status, row.kept) == ("found", True)
    assert row.wait < timedelta(days=2)  # tried again tomorrow, not in thirty days


def test_the_sweep_queues_one_visit_per_due_domain_and_a_reserved_name_is_never_visited(
    engine, clean_logos, monkeypatch
):
    with engine.begin() as c:
        add_job(c, add_source(c), "https://careers.lumen-demo.com/jobs/1")
        add_job(c, add_source(c), "https://apply.initech-demo.invalid/jobs/2")  # the demo's names: never a domain
        ingest_jobs.logo_sweep(c, {})
        ingest_jobs.logo_sweep(c, {})  # the same hour: nothing queued twice
        queued = c.execute(text("SELECT kind, payload FROM queue_jobs WHERE kind = 'ingest.logo'")).all()
    assert [(row.kind, row.payload) for row in queued] == [("ingest.logo", {"domain": "lumen-demo.com"})]

    visited: list[str] = []
    monkeypatch.setattr(logos, "refresh", lambda conn, domain: visited.append(domain))
    with engine.begin() as c:
        ingest_jobs.fetch_logo(c, {"domain": "initech-demo.invalid"})
        ingest_jobs.fetch_logo(c, {"domain": "10.0.0.7"})
        ingest_jobs.fetch_logo(c, {"domain": "lumen-demo.com"})
    assert visited == ["lumen-demo.com"]
