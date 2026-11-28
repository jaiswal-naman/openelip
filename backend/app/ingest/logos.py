"""Company logos (owner decision 3 of the redesign; ARCHITECTURE 7.6): each company's official logo, fetched by the
server from the company's own site, stored once and served from this origin. Browsers never call a third-party logo
service, and no third-party logo API is used.

Three steps, run by the worker (jobs.py):

  discover   a board with no company_domain gets one from the hosts of its own apply links: the most common host that
             is not an applicant-tracking or job-board host and not a reserved name (.test, .invalid ...). Greenhouse
             boards often link to the company's own careers page; a board whose links all stay on its ATS gets none,
             and an operator can set job_sources.company_domain by hand. Nothing is guessed from a company's name. The
             Researcher's dossiers add nothing here: it only reads the job's own source and apply-link hosts.
  fetch      for a domain, robots.txt is read and respected for "*"; the home page's <link rel> icons
             (apple-touch-icon, icon) and then /apple-touch-icon.png and /favicon.ico are tried, largest declared size
             first, at most MAX_CANDIDATES images. Every request goes through platform.http.fetch_public (public
             addresses only, every redirect re-checked, fixed time budget); an image is at most MAX_IMAGE_BYTES.
  validate   an image must be PNG, JPEG, GIF, WebP or ICO by its own first bytes (an SVG is refused: it can carry
             script, and nothing here draws one), at most MAX_SIDE pixels a side, at least MIN_SIDE, and close to
             square. It is decoded with Pillow and re-encoded as a PNG of at most STORED_SIDE pixels with no metadata,
             so what is stored and served is always an image this code drew, never the bytes a site sent.

A domain is looked at again after REFRESH_FOUND (found), REFRESH_NOT_FOUND (nothing usable) or REFRESH_FAILED (the
site could not be read). A missing logo is never an error: the API gives null and the web shows the initial.
The log gets domains' counts and short reason codes, never a URL or page text.
"""

import hashlib
import io
import re
import warnings
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from datetime import timedelta
from html.parser import HTMLParser
from typing import Any
from urllib import robotparser
from urllib.parse import urlsplit

import httpx
from PIL import Image, UnidentifiedImageError
from sqlalchemy import Connection, text

from app.platform import http, log

MAX_CANDIDATES = 6  # assumption: image fetches per domain and visit
MAX_PAGE_BYTES = 1024 * 1024  # assumption: the home page is read for its <head> only
MAX_IMAGE_BYTES = 512 * 1024  # assumption: an icon is a few kilobytes; a larger file is not an icon
MAX_SIDE = 1024  # assumption: decoded width and height, checked before the pixels are decoded
MIN_SIDE = 16
GOOD_SIDE = 64  # assumption: an image at least this large ends the search
STORED_SIDE = 128  # the stored PNG: the web shows a 30-pixel badge, so 128 covers dense screens
MAX_STORED_BYTES = 256 * 1024  # the column's own limit
SQUARE = (0.8, 1.25)  # assumption: width / height of an image that reads as a square badge
REFRESH_FOUND = timedelta(days=30)  # assumption: logos change rarely
REFRESH_NOT_FOUND = timedelta(days=7)  # assumption
REFRESH_FAILED = timedelta(days=1)  # assumption: a site that was down is tried again tomorrow
SWEEP_BATCH = 20  # assumption: domains queued per sweep, so a first sweep over a large index is spread out
IMAGE_TYPES = frozenset(
    {
        "image/png",
        "image/jpeg",
        "image/gif",
        "image/webp",
        "image/x-icon",
        "image/vnd.microsoft.icon",
        "image/ico",
        "image/icon",
        "application/octet-stream",  # many servers send favicon.ico so; the bytes are checked below whatever it says
    }
)
FORMATS = ("PNG", "JPEG", "GIF", "WEBP", "ICO")  # what Pillow may decode here, and nothing else
# Hosts that are an applicant-tracking system, a job board or a link service, never the company's own site.
ATS_HOSTS = (
    "greenhouse.io",
    "lever.co",
    "ashbyhq.com",
    "myworkdayjobs.com",
    "myworkdaysite.com",
    "workday.com",
    "smartrecruiters.com",
    "icims.com",
    "jobvite.com",
    "bamboohr.com",
    "workable.com",
    "recruitee.com",
    "teamtailor.com",
    "breezy.hr",
    "applytojob.com",
    "jazzhr.com",
    "rippling-ats.com",
    "rippling.com",
    "personio.de",
    "personio.com",
    "pinpointhq.com",
    "comeet.com",
    "comeet.co",
    "dover.com",
    "gem.com",
    "linkedin.com",
    "indeed.com",
    "glassdoor.com",
    "wellfound.com",
    "angel.co",
    "ycombinator.com",
    "google.com",
    "forms.gle",
    "bit.ly",
    "notion.site",
    "github.io",
)
# Names that never reach a real site (RFC 2606, RFC 6761 and the private-use ones): test and demo data use them.
RESERVED_SUFFIXES = (".test", ".invalid", ".example", ".localhost", ".local", ".internal", ".lan", ".home.arpa")
PREFIXES = ("www.", "careers.", "jobs.", "apply.", "join.", "work.", "hire.", "talent.")  # a careers subdomain
DOMAIN = re.compile(r"([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]")


@dataclass(frozen=True)
class Logo:
    """What one visit to a domain found. `image` is a PNG this module encoded, when status is found."""

    status: str  # found | not_found | failed
    image: bytes | None = None
    width: int | None = None
    height: int | None = None
    source_url: str | None = None
    error_code: str | None = None


# ---- discover: a board's company domain ----------------------------------------


def is_fetchable(name: str) -> bool:
    """Whether a domain may be visited at all: a lower-case domain name (never an IP address) that is not reserved."""
    if not DOMAIN.fullmatch(name) or len(name) > 253:
        return False
    return not any(name == suffix.lstrip(".") or name.endswith(suffix) for suffix in RESERVED_SUFFIXES)


def company_domain(host: str | None) -> str | None:
    """The company's domain for a host of one of its apply links, or None when the host is not the company's own site:
    an ATS or job board, a reserved name, an IP address or not a domain at all. A careers subdomain is dropped
    (careers.example.com is example.com), one label at a time, but never down to what looks like a bare suffix."""
    name = (host or "").lower().rstrip(".")
    if not is_fetchable(name):
        return None
    if any(name == ats or name.endswith("." + ats) for ats in ATS_HOSTS):
        return None
    while name.startswith(PREFIXES):
        rest = name.split(".", 1)[1]
        # stop before a bare suffix such as co.uk: without the public suffix list, two short labels are taken as one
        if rest.count(".") < 1 or all(len(label) <= 3 for label in rest.split(".")):
            break
        name = rest
    return name


def _host(url: str) -> str | None:
    try:
        return urlsplit(url).hostname
    except ValueError:
        return None


def discover_domains(conn: Connection) -> int:
    """Give each board with no company_domain the domain most of its open jobs' apply links are on, when that is the
    company's own site. An operator's value is never replaced. Returns how many boards got one."""
    rows = conn.execute(
        text(
            """SELECT s.id, j.apply_url FROM job_sources s JOIN jobs j ON j.source_id = s.id
               WHERE s.company_domain IS NULL AND s.ats <> 'direct' AND j.status = 'open' AND j.is_listed"""
        )
    ).all()
    votes: dict[int, Counter[str]] = {}
    for row in rows:
        domain = company_domain(_host(row.apply_url))
        if domain is not None:
            votes.setdefault(row.id, Counter())[domain] += 1
    for source_id, counted in votes.items():
        (domain, _), *_ = sorted(counted.items(), key=lambda item: (-item[1], item[0]))
        conn.execute(
            text("UPDATE job_sources SET company_domain = :d WHERE id = :id AND company_domain IS NULL"),
            {"d": domain, "id": source_id},
        )
    return len(votes)


def due_domains(conn: Connection, limit: int = SWEEP_BATCH) -> list[str]:
    """Domains of boards with open listed jobs that have no logo row yet, or whose row says to look again, oldest
    first and new ones before them."""
    return list(
        conn.execute(
            text(
                """SELECT d.domain FROM (SELECT DISTINCT s.company_domain AS domain FROM job_sources s
                                         WHERE s.company_domain IS NOT NULL
                                           AND EXISTS (SELECT 1 FROM jobs j WHERE j.source_id = s.id
                                                         AND j.status = 'open' AND j.is_listed)) d
                   LEFT JOIN company_logos l ON l.domain = d.domain
                   WHERE l.domain IS NULL OR l.next_fetch_at <= now()
                   ORDER BY l.next_fetch_at NULLS FIRST, d.domain LIMIT :n"""
            ),
            {"n": limit},
        ).scalars()
    )


# ---- fetch: the candidates on the company's site ----------------------------------------


class _Icons(HTMLParser):
    """The <link rel="... icon ..."> elements of a page, with their href, sizes and type, in document order."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.found: list[dict[str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "link" or len(self.found) >= 50:
            return
        values = {name: value or "" for name, value in attrs}
        rel = set(values.get("rel", "").lower().split())
        if rel & {"icon", "apple-touch-icon", "apple-touch-icon-precomposed"} and values.get("href"):
            self.found.append({"href": values["href"], "sizes": values.get("sizes", ""), "type": values.get("type", ""),
                               "rel": " ".join(sorted(rel))})  # fmt: skip


def _declared_side(sizes: str) -> int:
    """The largest side a link's sizes attribute declares ("32x32 180x180"); 0 when it declares none or "any"."""
    sides = [min(int(w), int(h)) for w, h in re.findall(r"(\d{1,4})[xX](\d{1,4})", sizes)]
    return max(sides, default=0)


def candidates(page_html: str, page_url: str) -> list[str]:
    """The image URLs to try for a site, best first: the page's icon links by declared size (an apple-touch-icon with
    no size counts as 180, as Apple's default), then /apple-touch-icon.png and /favicon.ico at the page's origin. SVG
    links and anything not http or https are left out. No duplicates."""
    parser = _Icons()
    try:
        parser.feed(page_html)
        parser.close()
    except (AssertionError, ValueError):  # a page the parser gives up on: whatever it found so far is kept
        pass
    ranked: list[tuple[int, int, str]] = []
    base = httpx.URL(page_url)
    for position, link in enumerate(parser.found):
        if "svg" in link["type"].lower() or link["href"].lower().split("?")[0].endswith(".svg"):
            continue
        try:
            url = base.join(link["href"].strip())
        except httpx.InvalidURL:
            continue
        if url.scheme not in ("http", "https"):
            continue
        side = _declared_side(link["sizes"]) or (180 if "apple-touch-icon" in link["rel"] else 0)
        ranked.append((-side, position, str(url)))
    origin = f"{base.scheme}://{base.netloc.decode('ascii')}"
    found = [url for _, _, url in sorted(ranked)] + [f"{origin}/apple-touch-icon.png", f"{origin}/favicon.ico"]
    return list(dict.fromkeys(found))


# ---- validate: decode, check, re-encode ----------------------------------------

_MAGIC = (
    (b"\x89PNG\r\n\x1a\n", "PNG"),
    (b"\xff\xd8\xff", "JPEG"),
    (b"GIF87a", "GIF"),
    (b"GIF89a", "GIF"),
    (b"\x00\x00\x01\x00", "ICO"),
)


def _format_of(data: bytes) -> str | None:
    """The format the bytes themselves say, whatever the server called them; None for anything else, SVG included."""
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "WEBP"
    return next((name for magic, name in _MAGIC if data.startswith(magic)), None)


def to_png(data: bytes) -> tuple[bytes, int, int] | str:
    """The image re-encoded as a square-ish PNG of at most STORED_SIDE pixels with no metadata, and its size; or the
    reason code it was refused for. Never raises for bad input."""
    kind = _format_of(data)
    if kind is None:
        return "not_an_image"
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data), formats=[kind]) as image:
                width, height = image.size  # read from the header: nothing is decoded yet
                if max(width, height) > MAX_SIDE:
                    return "too_large"
                if min(width, height) < MIN_SIDE:
                    return "too_small"
                if not SQUARE[0] <= width / height <= SQUARE[1]:
                    return "not_square"
                image.seek(0)  # the first frame of an animation
                image.load()
                picture = image.convert("RGBA")
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError, Image.DecompressionBombError, Warning):
        return "undecodable"
    picture.thumbnail((STORED_SIDE, STORED_SIDE), Image.Resampling.LANCZOS)
    side = max(picture.size)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))  # a near-square image is centred on a clear square
    square.paste(picture, ((side - picture.width) // 2, (side - picture.height) // 2))
    out = io.BytesIO()
    square.save(out, format="PNG", optimize=True)  # a new image: no text chunks, no profile, nothing the site sent
    encoded = out.getvalue()
    if len(encoded) > MAX_STORED_BYTES:
        return "too_large"
    return encoded, side, side


# ---- one visit ----------------------------------------


Fetch = Callable[..., http.PublicResponse]


def fetch_logo(domain: str, *, fetch: Fetch = http.fetch_public) -> Logo:
    """Visit one company's site and find its logo. `fetch` is http.fetch_public, which tests replace with a scripted
    transport. A site that cannot be read is failed; one that can, with nothing usable on it, is not_found."""
    robots: dict[str, robotparser.RobotFileParser] = {}

    def allowed(url: str) -> bool:
        host = _host(url) or ""
        if host not in robots:
            parser = robotparser.RobotFileParser()
            try:
                got = fetch(f"https://{host}/robots.txt")
            except (http.UnsafeUrl, http.FetchFailed):
                got = None
            if got is not None and got.status == 200 and got.body is not None:
                parser.parse(got.body.decode("utf-8", errors="replace").splitlines())
            else:
                parser.parse([])  # no readable robots.txt: nothing is disallowed
            robots[host] = parser
        return robots[host].can_fetch("*", url)

    home = f"https://{domain}/"
    if not allowed(home):
        return Logo("not_found", error_code="robots")
    try:
        page = fetch(home, max_bytes=MAX_PAGE_BYTES)
    except http.UnsafeUrl as refused:
        return Logo("not_found", error_code=refused.reason)
    except http.FetchFailed as failed:
        return Logo("failed", error_code=failed.reason)
    if page.status >= 500:
        return Logo("failed", error_code=f"status_{page.status}")
    html = page.body.decode("utf-8", errors="replace") if page.body and page.content_type == "text/html" else ""
    best: Logo | None = None
    reasons: Counter[str] = Counter()
    for url in candidates(html, page.final_url)[:MAX_CANDIDATES]:
        if not allowed(url):
            reasons["robots"] += 1
            continue
        try:
            got = fetch(url, types=IMAGE_TYPES, max_bytes=MAX_IMAGE_BYTES)
        except (http.UnsafeUrl, http.FetchFailed) as error:
            reasons[error.reason] += 1
            continue
        if got.status != 200 or got.body is None:
            reasons["not_found" if got.status == 200 else f"status_{got.status}"] += 1
            continue
        result = to_png(got.body)
        if isinstance(result, str):
            reasons[result] += 1
            continue
        image, width, height = result
        if best is None or (best.width or 0) < width:
            best = Logo("found", image, width, height, got.final_url)
        if width >= GOOD_SIDE:
            break
    if best is not None:
        return best
    return Logo("not_found", error_code=reasons.most_common(1)[0][0] if reasons else "no_icon")


# ---- storing ----------------------------------------


def store(conn: Connection, domain: str, logo: Logo) -> None:
    """Keep what a visit found, and when to look again. A failed visit keeps a logo found before: it only moves the
    next look forward, so a site that is down for a day does not lose its badge."""
    again = {"found": REFRESH_FOUND, "not_found": REFRESH_NOT_FOUND}.get(logo.status, REFRESH_FAILED)
    if logo.status == "failed":
        conn.execute(
            text(
                """INSERT INTO company_logos (domain, status, error_code, next_fetch_at)
                   VALUES (:d, 'failed', :e, now() + :again)
                   ON CONFLICT (domain) DO UPDATE SET error_code = EXCLUDED.error_code, fetched_at = now(),
                          next_fetch_at = EXCLUDED.next_fetch_at"""
            ),
            {"d": domain, "e": logo.error_code, "again": again},
        )
        return
    digest = hashlib.sha256(logo.image).hexdigest() if logo.image is not None else None
    conn.execute(
        text(
            """INSERT INTO company_logos (domain, status, image, sha256, width, height, source_url, error_code,
                                          fetched_at, next_fetch_at)
               VALUES (:d, :s, :image, :sha, :w, :h, :src, :e, now(), now() + :again)
               ON CONFLICT (domain) DO UPDATE SET status = EXCLUDED.status, image = EXCLUDED.image,
                      sha256 = EXCLUDED.sha256, width = EXCLUDED.width, height = EXCLUDED.height,
                      source_url = EXCLUDED.source_url, error_code = EXCLUDED.error_code, fetched_at = now(),
                      next_fetch_at = EXCLUDED.next_fetch_at"""
        ),
        {
            "d": domain,
            "s": logo.status,
            "image": logo.image,
            "sha": digest,
            "w": logo.width,
            "h": logo.height,
            "src": logo.source_url,
            "e": logo.error_code,
            "again": again,
        },
    )


def refresh(conn: Connection, domain: str, *, fetch: Fetch = http.fetch_public) -> Logo:
    """One visit to a domain and its row, for the ingest.logo job."""
    logo = fetch_logo(domain, fetch=fetch)
    store(conn, domain, logo)
    log.event("ingest.logo", outcome=logo.status, error_code=logo.error_code, width=logo.width)
    return logo


# ---- reading: the URL the API shows ----------------------------------------

PATH = "/v1/logos/{sha256}"  # served by routes.py from this origin; immutable, because the name is the content's hash


def url_of(sha256: str | None) -> str | None:
    """The logo's URL for a job's company, or None when there is none (the web then shows the initial)."""
    return None if sha256 is None else PATH.format(sha256=sha256)


def sha_for_source(source: str) -> str:
    """SQL for the found logo's hash of the board `source` names (an expression for job_sources.id), or NULL. For the
    SELECT list of a query over jobs, so any read that names a company can name its logo with no extra round trip."""
    return f"""(SELECT l.sha256 FROM job_sources ls JOIN company_logos l
                 ON l.domain = ls.company_domain AND l.status = 'found' WHERE ls.id = {source})"""


def image_of(conn: Connection, sha256: str) -> bytes | None:
    """The stored PNG with this hash, or None."""
    found: Any = conn.execute(
        text("SELECT image FROM company_logos WHERE sha256 = :h AND status = 'found' LIMIT 1"), {"h": sha256}
    ).scalar()
    return None if found is None else bytes(found)
