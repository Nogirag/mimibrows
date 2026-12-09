#!/usr/bin/env python3
"""Sync services/prices from the YClients booking page into the site (no API token).

How it works:
  - renders the public YClients select-services page in headless Chromium (Playwright)
  - extracts categories, service names, prices and descriptions from the DOM
  - writes data/yclients-services.json (snapshot)
  - regenerates the services list inside pages/uslugi.html between markers

Usage:
    pip install playwright
    playwright install chromium
    python scripts/sync_yclients.py

Options:
    --url URL        booking page URL (default: the studio page)
    --html PATH      target HTML file (default: pages/uslugi.html)
    --json PATH      snapshot JSON file (default: data/yclients-services.json)
    --dry-run        print extracted data, do not write files
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_URL = "https://n232011.yclients.ru/company/228821/personal/select-services?o=m-1"
DEFAULT_HTML = ROOT / "pages" / "uslugi.html"
DEFAULT_JSON = ROOT / "data" / "yclients-services.json"

START_MARKER = "<!-- YCLIENTS_SERVICES_START -->"
END_MARKER = "<!-- YCLIENTS_SERVICES_END -->"

# Stable anchors for known categories (keeps existing links like #brovi working).
SLUG_MAP = {
    "брови": "brovi",
    "перманентный макияж": "permanent",
    "удаление старого перманентного макияжа": "udalenie",
    "ресницы": "resnicy",
    "губы": "guby",
    "татуаж": "tatuazh",
}


def log(msg: str) -> None:
    print(f"[yclients-sync] {msg}", flush=True)


def slugify(name: str) -> str:
    key = clean_text(name).lower()
    if key in SLUG_MAP:
        return SLUG_MAP[key]
    mapping = {
        "а":"a","б":"b","в":"v","г":"g","д":"d","е":"e","ё":"e","ж":"zh","з":"z","и":"i","й":"y",
        "к":"k","л":"l","м":"m","н":"n","о":"o","п":"p","р":"r","с":"s","т":"t","у":"u","ф":"f",
        "х":"h","ц":"ts","ч":"ch","ш":"sh","щ":"sch","ъ":"","ы":"y","ь":"","э":"e","ю":"yu","я":"ya",
    }
    out = []
    for ch in key:
        if ch in mapping:
            out.append(mapping[ch])
        elif ch.isalnum():
            out.append(ch)
        elif ch in (" ", "-", "_", "/"):
            out.append("-")
    slug = re.sub(r"-+", "-", "".join(out)).strip("-")
    return slug or "category"


def unique_slugs(categories: list[dict]) -> list[str]:
    seen: dict[str, int] = {}
    slugs = []
    for cat in categories:
        base = slugify(cat["name"])
        n = seen.get(base, 0)
        seen[base] = n + 1
        slugs.append(base if n == 0 else f"{base}-{n+1}")
    return slugs


def normalize_price(text: str) -> str:
    t = (text or "").replace("\xa0", " ").replace("\u202f", " ").strip()
    t = re.sub(r"\s+", " ", t)
    t = re.sub(r"(\d)\s*₽", r"\1 ₽", t)
    t = re.sub(r"(\d)\s*руб\.?", r"\1 ₽", t, flags=re.IGNORECASE)
    return t


def clean_text(text: str) -> str:
    t = (text or "").replace("\xa0", " ").replace("\u202f", " ").strip()
    t = re.sub(r"\s+", " ", t)
    return t


def extract_with_playwright(url: str) -> list[dict]:
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        raise SystemExit(
            "Playwright is not installed. Run:\n"
            "  pip install playwright\n"
            "  playwright install chromium\n"
            f"Original error: {e}"
        )

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(locale="ru-RU", viewport={"width": 1280, "height": 2000})
        page = context.new_page()
        log(f"Opening {url}")
        page.goto(url, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(2500)
        try:
            page.wait_for_selector(".title-block__title, .label.category-title", timeout=20000)
        except Exception:
            log("Warning: service selectors not found in time; attempting extraction anyway")
        # Scroll to bottom to make sure lazy content renders
        page.evaluate("""
            async () => {
              const sleep = (ms) => new Promise(r => setTimeout(r, ms));
              for (let i = 0; i < 6; i++) { window.scrollBy(0, 800); await sleep(250); }
              window.scrollTo(0, 0);
            }
        """)
        page.wait_for_timeout(1000)

        data = page.evaluate(
            r"""
            () => {
              const norm = (s) => (s || '').replace(/\u00a0|\u202f/g, ' ').replace(/\s+/g, ' ').trim();
              const cats = [];
              const catEls = Array.from(document.querySelectorAll('.label.category-title'));
              const all = Array.from(document.querySelectorAll('.label.category-title, .title-block__title'));
              for (const catEl of catEls) {
                const name = norm(catEl.innerText);
                if (!name) continue;
                const items = [];
                const idx = all.indexOf(catEl);
                let slice = [];
                if (idx >= 0) {
                  for (let j = idx + 1; j < all.length; j++) {
                    if (all[j].classList.contains('category-title')) break;
                    slice.push(all[j]);
                  }
                }
                const seen = new Set();
                for (const titleEl of slice) {
                  const title = norm(titleEl.innerText);
                  if (!title || seen.has(title)) continue;
                  // find card root containing price
                  let card = titleEl;
                  for (let k = 0; k < 8 && card; k++) {
                    if (card.querySelector && card.querySelector('.price-range')) break;
                    card = card.parentElement;
                  }
                  const priceEl = card ? card.querySelector('.price-range') : null;
                  const price = norm(priceEl ? priceEl.innerText : '');

                  let desc = '';
                  if (card) {
                    const candidates = Array.from(card.querySelectorAll('div, p, span'))
                      .map(el => {
                        const t = norm(el.innerText);
                        const children = el.children ? el.children.length : 0;
                        return { t, children };
                      })
                      .filter(x => x.t && x.t !== title && x.t !== price && x.t.length > 15 && !/₽/.test(x.t) && !/^(Выбрать|Записаться|ещё|еще|Подробнее)$/i.test(x.t));
                    candidates.sort((a,b) => b.t.length - a.t.length);
                    if (candidates.length) {
                      let pick = candidates.find(x => x.children <= 2) || candidates[0];
                      desc = pick.t;
                      if (title && desc.indexOf(title) === 0) desc = desc.slice(title.length).trim();
                      if (price) desc = desc.replace(price, '').trim();
                      desc = desc.replace(/^ещё\s*/i, '').replace(/\s*ещё$/i, '').trim();
                    }
                  }
                  seen.add(title);
                  items.push({ name: title, price, description: desc });
                }
                cats.push({ name, items });
              }
              return cats;
            }
            """
        )

        context.close()
        browser.close()

    cleaned = []
    for cat in data or []:
        name = clean_text(cat.get("name", ""))
        if not name:
            continue
        items = []
        for it in cat.get("items", []):
            nm = clean_text(it.get("name", ""))
            pr = normalize_price(it.get("price", ""))
            desc = clean_text(it.get("description", ""))
            if nm and desc.lower().startswith(nm.lower()):
                desc = desc[len(nm):].strip(" -–—")
            if pr and desc.endswith(pr):
                desc = desc[: -len(pr)].strip(" -–—")
            if desc.lower() in {"ещё", "еще"}:
                desc = ""
            if nm:
                items.append({"name": nm, "price": pr, "description": desc})
        if items:
            cleaned.append({"name": name, "items": items})
    return cleaned


def render_services_html(categories: list[dict], source_url: str, synced_at: str) -> str:
    slugs = unique_slugs(categories)

    tabs = []
    for i, (cat, slug) in enumerate(zip(categories, slugs)):
        active = " is-active" if i == 0 else ""
        tabs.append(
            f'        <button type="button" class="svc-tab{active}" data-target="{slug}">{escape_html(cat["name"])}</button>'
        )

    groups = []
    for cat, slug in zip(categories, slugs):
        items_html = []
        for it in cat["items"]:
            desc_html = ""
            if it.get("description"):
                desc_html = f'<p class="svc-item-desc">{escape_html(it["description"])}</p>'
            price = escape_html(it.get("price") or "")
            name = escape_html(it["name"])
            items_html.append(
                "          <li class=\"svc-item\">"
                f"<div class=\"svc-item-main\"><p class=\"svc-item-name\">{name}</p>{desc_html}</div>"
                f"<div class=\"svc-item-meta\"><span class=\"svc-price\">{price}</span></div>"
                "</li>"
            )
        group = f"""
      <div class="svc-group" id="{slug}" data-group="{slug}">
        <div class="svc-group-head">
          <p class="eyebrow">Категория</p>
          <h2>{escape_html(cat['name'])}</h2>
        </div>
        <ul class="svc-items">
{chr(10).join(items_html)}
        </ul>
      </div>"""
        groups.append(group.rstrip())

    synced_note = f" Обновлено: {escape_html(synced_at)}." if synced_at else ""

    return f"""{START_MARKER}
  <div class="services-tabs-wrap" id="servicesTabsWrap">
    <div class="wrap">
      <nav class="services-tabs" id="servicesTabs" aria-label="Категории услуг">
{chr(10).join(tabs)}
      </nav>
    </div>
  </div>

  <section class="services-list">
    <div class="wrap-narrow">
{chr(10).join(groups)}

      <p class="services-note">Стоимость указана по данным онлайн-записи. Точную стоимость и детали процедуры мастер подтвердит перед записью.{synced_note}</p>
      <p class="services-source">Источник цен: <a href="{escape_attr(source_url)}" target="_blank" rel="noopener">онлайн-запись YClients</a>.</p>

      <div class="services-cta">
        <p>Для записи используйте онлайн-запись YClients — там отображаются актуальные услуги и свободное время.</p>
        <a class="btn" href="https://n232011.yclients.ru/company/228821/personal/menu?o=m-1" target="_blank" rel="noopener">Открыть онлайн-запись</a>
      </div>

    </div>
  </section>
  {END_MARKER}"""


def escape_html(s: str) -> str:
    return (
        str(s)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&#39;")
    )


def escape_attr(s: str) -> str:
    return escape_html(s)


def replace_block(html: str, new_block: str) -> str:
    pattern = re.compile(
        re.escape(START_MARKER) + r".*?" + re.escape(END_MARKER),
        re.DOTALL,
    )
    if not pattern.search(html):
        raise SystemExit(
            f"Markers not found in HTML. Expected {START_MARKER} ... {END_MARKER}"
        )
    return pattern.sub(lambda _m: new_block, html, count=1)


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync YClients services/prices into site (Playwright scrape).")
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--html", default=str(DEFAULT_HTML))
    parser.add_argument("--json", default=str(DEFAULT_JSON))
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    categories = extract_with_playwright(args.url)
    if not categories:
        raise SystemExit("No services extracted. The page structure may have changed.")

    total = sum(len(c["items"]) for c in categories)
    log(f"Extracted {len(categories)} categories, {total} services")
    for cat in categories:
        log(f"  - {cat['name']}: {len(cat['items'])} items")

    synced_at = datetime.now().astimezone().strftime("%Y-%m-%d %H:%M %Z")
    payload = {
        "source": args.url,
        "company_id": 228821,
        "synced_at": synced_at,
        "categories": categories,
    }

    if args.dry_run:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 0

    json_path = Path(args.json)
    json_path.parent.mkdir(parents=True, exist_ok=True)
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    log(f"Wrote {json_path}")

    html_path = Path(args.html)
    html = html_path.read_text(encoding="utf-8")
    new_block = render_services_html(categories, args.url, synced_at)
    updated = replace_block(html, new_block)
    html_path.write_text(updated, encoding="utf-8")
    log(f"Updated {html_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
