#!/usr/bin/env python3
"""Pull the studio's Instagram posts into data/feed/ so the site never calls instagram.com.

The Graph API and Instagram's image CDN are only touched by this script, from a
machine/network that can reach them. Visitors get plain files from the web host,
which is why the gallery works in Russia without a VPN.

    python scripts/sync_instagram.py --items 12

Credentials come from the environment or a .env file (never commit it):
    IG_USER_ID            instagram_account_id of the business account
    IG_ACCESS_TOKEN       long-lived token, or a graph.facebook.com token if IG_TOKEN_SOURCE=graph
    IG_TOKEN_SOURCE       "instagram" (default) or "graph" (we exchange it for 60 days)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://graph.facebook.com/v21.0"
ROOT = Path(__file__).resolve().parent.parent
FEED_DIR = ROOT / "data" / "feed"
MEDIA_DIR = FEED_DIR / "media"
FEED_FILE = FEED_DIR / "feed.json"
UA = "mimibrows-feed-sync/1.0"


def log(message: str) -> None:
    print(f"[feed] {message}", flush=True)


def load_env(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
    log(f"прочитан {path.name}")


def get(url: str, params: dict, token: str) -> dict:
    params = {k: v for k, v in params.items() if v not in (None, "")}
    params["access_token"] = token
    request = urllib.request.Request(f"{url}?{urllib.parse.urlencode(params)}", headers={"User-Agent": UA})
    with urllib.request.urlopen(request, timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


def long_lived(token: str, source: str) -> str:
    if source == "instagram":
        return token
    data = get(f"{API}/access_token", {
        "grant_type": "ig_exchange_token",
        "client_secret": os.environ.get("IG_APP_SECRET", ""),
        "access_token": token,
    }, token)
    fresh = data.get("access_token")
    if not fresh:
        raise SystemExit("не удалось обменять токен на 60-дневный")
    log("токен обменён на долговременный")
    return fresh


def fetch_media(account: str, token: str, limit: int) -> list[dict]:
    items: list[dict] = []
    after = None
    while len(items) < limit:
        page = get(f"{API}/{account}/media", {
            "fields": "id,media_type,media_url,permalink_url,timestamp,caption,media_product_type,thumbnail_url",
            "limit": min(50, limit - len(items)),
            "after": after,
        }, token)
        batch = page.get("data") or []
        if not batch:
            break
        items.extend(batch)
        after = (page.get("paging") or {}).get("cursor", {}).get("after")
        if not after:
            break
    return items[:limit]


def media_name(kind: str, url: str, extension: str) -> str:
    digest = hashlib.sha1(url.encode("utf-8")).hexdigest()[:16]
    return f"{kind}-{digest}.{extension}"


def download(url: str, target: Path) -> bool:
    """Return True when the file is present locally after the call."""
    if target.is_file() and target.stat().st_size > 0:
        return True
    target.parent.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            payload = response.read()
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        log(f"не скачался файл: {error}")
        return False
    target.write_bytes(payload)
    return True


def caption_of(item: dict) -> str:
    text = re.sub(r"\s+", " ", item.get("caption") or "").strip()
    return text[:220]


def build_entries(items: list[dict]) -> list[dict]:
    entries: list[dict] = []
    for item in items:
        kind = (item.get("media_type") or "IMAGE").upper()
        if kind == "CAROUSEL_ALBUM":
            kind = "IMAGE"
        remote = item.get("media_url") or item.get("thumbnail_url") or ""
        if not remote:
            continue
        extension = "mp4" if kind == "VIDEO" else "jpg"
        entry = {
            "id": item.get("id", ""),
            "media_type": kind,
            "permalink_url": item.get("permalink_url", ""),
            "timestamp": item.get("timestamp", ""),
            "caption": caption_of(item),
            "media_remote": remote,
            "media_local": "media/" + media_name(kind.lower(), remote, extension),
        }
        target = FEED_DIR / entry["media_local"]
        if download(remote, target):
            entries.append(entry)
        elif kind == "VIDEO" and item.get("thumbnail_url"):
            entry["media_type"] = "IMAGE"
            entry["media_local"] = "media/" + media_name("image", item["thumbnail_url"], "jpg")
            if download(item["thumbnail_url"], FEED_DIR / entry["media_local"]):
                entries.append(entry)
        else:
            # Keep the reference anyway; the page can show the remote copy once.
            entries.append(entry)
    return entries


def prune(keep: list[dict]) -> int:
    wanted = {FEED_DIR / entry["media_local"] for entry in keep}
    removed = 0
    if MEDIA_DIR.is_dir():
        for path in MEDIA_DIR.iterdir():
            if path.is_file() and path not in wanted:
                path.unlink()
                removed += 1
    return removed


def previous_ids() -> set[str]:
    if not FEED_FILE.is_file():
        return set()
    try:
        return {item.get("id", "") for item in json.loads(FEED_FILE.read_text(encoding="utf-8")).get("items", [])}
    except (ValueError, AttributeError):
        return set()


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync the Instagram feed into the site cache.")
    parser.add_argument("--account", default=os.environ.get("IG_USER_ID", ""), help="instagram_account_id")
    parser.add_argument("--token", default="", help="access token (else taken from IG_ACCESS_TOKEN)")
    parser.add_argument("--source", default=os.environ.get("IG_TOKEN_SOURCE", "instagram"), choices=["instagram", "graph"])
    parser.add_argument("--username", default=os.environ.get("IG_USERNAME", ""), help="public handle, for links")
    parser.add_argument("--items", type=int, default=int(os.environ.get("FEED_ITEMS", "12")), help="how many posts to cache")
    parser.add_argument("--keep", type=int, default=int(os.environ.get("FEED_KEEP", "60")), help="max cached files")
    parser.add_argument("--env", default=str(ROOT / ".env"), help="path to a .env file")
    parser.add_argument("--dry-run", action="store_true", help="list posts without downloading")
    args = parser.parse_args()

    load_env(Path(args.env))
    account = args.account or os.environ.get("IG_USER_ID", "")
    token = args.token or os.environ.get("IG_ACCESS_TOKEN", "")
    if not account or not token:
        raise SystemExit("нужны IG_USER_ID и IG_ACCESS_TOKEN (см. README или --help)")
    token = long_lived(token, args.source)

    log(f"запрашиваем лента аккаунта {account}")
    items = fetch_media(account, token, max(args.items, 1))
    log(f"получено публикаций: {len(items)}")
    if args.dry_run:
        for item in items:
            log(f"  {item.get('timestamp', '')[:10]}  {item.get('media_type')}  {item.get('permalink_url')}")
        return 0

    entries = build_entries(items)
    entries = entries[: max(args.items, 1)]
    known = previous_ids()

    payload = {
        "synced_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "account": args.username,
        "count": len(entries),
        "items": entries,
    }
    FEED_DIR.mkdir(parents=True, exist_ok=True)
    FEED_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    removed = prune(entries[: args.keep])
    fresh = len([e for e in entries if e["id"] not in known])
    log(f"feed.json записан: {len(entries)} записей, новых {fresh}, удалено старых файлов {removed}")
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    raise SystemExit(main())
