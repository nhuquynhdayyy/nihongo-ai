import os
import sys
import time
from typing import Any
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="backslashreplace")

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.database import SessionLocal
from app.models.database import ReadingPassage


START_URL = "https://www3.nhk.or.jp/news/easy/"
BASE_URL = "https://news.web.nhk/news/easy/"
TOP_LIST_URL = urljoin(BASE_URL, "top-list.json")
NEWS_LIST_URL = urljoin(BASE_URL, "news-list.json")
AUTH_URL = (
    "https://news.web.nhk/tix/build_authorize?"
    "idp=a-alaz&"
    "profileType=abroad&"
    "redirect_uri=https%3A%2F%2Fnews.web.nhk%2Fnews%2Feasy%2F&"
    "entity=none&"
    "area=130&"
    "pref=13&"
    "jisx0402=13101&"
    "postal=1000001"
)
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:143.0) "
        "Gecko/20100101 Firefox/143.0"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "ja,en-US;q=0.8,en;q=0.6",
    "Referer": BASE_URL,
}
REQUEST_DELAY_SECONDS = 1.0
MAX_ARTICLES = 30
TIMEOUT_SECONDS = 20
FORCE_REFRESH_EXISTING = os.getenv("NHK_EASY_FORCE_REFRESH") == "1"


def sleep_between_requests() -> None:
    time.sleep(REQUEST_DELAY_SECONDS)


def build_session() -> requests.Session:
    session = requests.Session()
    session.headers.update(HEADERS)
    return session


def authenticate(session: requests.Session) -> None:
    response = session.get(AUTH_URL, timeout=TIMEOUT_SECONDS)
    response.raise_for_status()
    sleep_between_requests()


def fetch(session: requests.Session, url: str) -> requests.Response:
    response = session.get(url, timeout=TIMEOUT_SECONDS)
    if response.status_code == 401:
        authenticate(session)
        response = session.get(url, timeout=TIMEOUT_SECONDS)
    response.raise_for_status()
    response.encoding = "utf-8"
    sleep_between_requests()
    return response


def article_url(news_id: str) -> str:
    return urljoin(BASE_URL, f"{news_id}/{news_id}.html")


def looks_mojibake(value: str | None) -> bool:
    if not value:
        return False
    return any(
        char == "\ufffd"
        or (ord(char) < 32 and char not in "\n\r\t")
        or 0x80 <= ord(char) <= 0x9F
        for char in value
    )


def update_passage(existing: ReadingPassage, passage: dict[str, str]) -> None:
    existing.title = passage["title"]
    existing.clean_content = passage["clean_content"]
    existing.raw_html = passage["raw_html"]
    existing.jlpt_level = passage["jlpt_level"]


def flatten_news_list(data: Any) -> list[dict[str, Any]]:
    articles: list[dict[str, Any]] = []

    if isinstance(data, list):
        for item in data:
            if isinstance(item, dict) and "news_id" in item:
                articles.append(item)
            elif isinstance(item, dict):
                for entries in item.values():
                    if isinstance(entries, list):
                        articles.extend(e for e in entries if isinstance(e, dict))

    return articles


def parse_article_links_from_index(html: str) -> list[dict[str, str]]:
    soup = BeautifulSoup(html, "lxml")
    articles: list[dict[str, str]] = []
    seen: set[str] = set()

    for link in soup.select('a[href*="/news/easy/"][href$=".html"], a[href$=".html"]'):
        href = link.get("href")
        if not href:
            continue

        url = urljoin(BASE_URL, href)
        parts = url.rstrip("/").split("/")
        if len(parts) < 2:
            continue

        filename = parts[-1]
        news_id = parts[-2]
        if filename != f"{news_id}.html" or news_id in seen:
            continue

        seen.add(news_id)
        articles.append({"news_id": news_id, "title": link.get_text(" ", strip=True)})

    return articles


def get_article_candidates(session: requests.Session) -> list[dict[str, Any]]:
    index_html = fetch(session, START_URL).text
    candidates = parse_article_links_from_index(index_html)

    try:
        archive_candidates = flatten_news_list(fetch(session, NEWS_LIST_URL).json())
    except requests.RequestException as exc:
        print(f"[WARN] Cannot fetch news-list.json: {exc}")
        archive_candidates = []

    try:
        top_candidates = flatten_news_list(fetch(session, TOP_LIST_URL).json())
    except requests.RequestException as exc:
        print(f"[WARN] Cannot fetch top-list.json: {exc}")
        top_candidates = []

    merged: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in candidates + archive_candidates + top_candidates:
        news_id = item.get("news_id")
        if not news_id or news_id in seen:
            continue
        if item.get("news_publication_status") is False:
            continue
        if item.get("news_display_flag") is False:
            continue

        seen.add(news_id)
        merged.append(item)
        if len(merged) >= MAX_ARTICLES:
            break

    return merged


def remove_rt_text(soup: BeautifulSoup, separator: str = "") -> str:
    clean_soup = BeautifulSoup(str(soup), "lxml")
    for rt in clean_soup.select("rt"):
        rt.decompose()
    return clean_soup.get_text(separator, strip=True)


def clean_article_body_text(soup: BeautifulSoup) -> str:
    clean_soup = BeautifulSoup(str(soup), "lxml")
    for rt in clean_soup.select("rt"):
        rt.decompose()

    paragraphs = [
        paragraph.get_text("", strip=True)
        for paragraph in clean_soup.select("p")
        if paragraph.get_text("", strip=True)
    ]
    if paragraphs:
        return "\n\n".join(paragraphs)

    return clean_soup.get_text("\n", strip=True)


def extract_title(soup: BeautifulSoup, fallback_title: str = "") -> str:
    title_node = (
        soup.select_one(".article-main__title")
        or soup.select_one(".article-title")
        or soup.select_one("main h1")
        or soup.select_one("h1")
    )
    if title_node:
        return remove_rt_text(title_node)
    return fallback_title.strip()


def extract_body(soup: BeautifulSoup) -> tuple[str, str]:
    body_node = soup.select_one("#js-article-body") or soup.select_one("#newsarticle")
    if not body_node:
        raise ValueError("Cannot find article body selector: #js-article-body")

    for tag in body_node.select("script, style, noscript"):
        tag.decompose()

    raw_html = body_node.decode_contents().strip()
    clean_text = clean_article_body_text(body_node)
    return clean_text, raw_html


def parse_article(session: requests.Session, item: dict[str, Any]) -> dict[str, str]:
    news_id = item["news_id"]
    url = article_url(news_id)
    soup = BeautifulSoup(fetch(session, url).text, "lxml")

    title = extract_title(soup, item.get("title", ""))
    clean_content, raw_html = extract_body(soup)

    if not title:
        raise ValueError("Article title is empty")
    if not clean_content:
        raise ValueError("Article clean_content is empty")
    if not raw_html:
        raise ValueError("Article raw_html is empty")

    return {
        "title": title,
        "clean_content": clean_content,
        "raw_html": raw_html,
        "source_url": url,
        # TODO(Task 1.2): classify JLPT level with an NLP tokenizer instead.
        "jlpt_level": "N4",
    }


def crawl() -> None:
    session = build_session()
    authenticate(session)

    candidates = get_article_candidates(session)
    print(f"[INFO] Found {len(candidates)} article candidates.")

    saved = 0
    updated = 0
    skipped = 0
    errors = 0
    db = SessionLocal()

    try:
        for item in candidates:
            news_id = item["news_id"]
            url = article_url(news_id)
            existing = db.query(ReadingPassage).filter_by(source_url=url).first()
            if existing:
                if (
                    FORCE_REFRESH_EXISTING
                    or looks_mojibake(existing.title)
                    or looks_mojibake(existing.clean_content)
                ):
                    try:
                        passage = parse_article(session, item)
                        update_passage(existing, passage)
                        updated += 1
                        print(f"[UPDATE] {passage['title']}")
                    except Exception as exc:
                        errors += 1
                        print(f"[ERROR] {news_id}: {exc}")
                    continue

                skipped += 1
                print(f"[SKIP] {url}")
                continue

            try:
                passage = parse_article(session, item)
                db.add(ReadingPassage(**passage))
                saved += 1
                print(f"[SAVE] {passage['title']}")
            except Exception as exc:
                errors += 1
                print(f"[ERROR] {news_id}: {exc}")

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    print(
        f"[DONE] Saved: {saved}, updated: {updated}, "
        f"skipped: {skipped}, errors: {errors}."
    )


if __name__ == "__main__":
    crawl()
