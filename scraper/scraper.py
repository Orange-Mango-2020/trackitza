#!/usr/bin/env python3
"""
Track It ZA — Takealot Price Scraper
=====================================
Fetches current prices for all tracked products and stores them in Supabase.
Also fires email alerts via Resend when a price drops to or below a target.

Usage:
    python scraper.py

Environment variables (set in .env or exported):
    SUPABASE_URL           — your Supabase project URL
    SUPABASE_SERVICE_KEY   — service role key (bypasses RLS)
    RESEND_API_KEY         — Resend API key for email alerts
    APP_URL                — production URL, e.g. https://trackitza.vercel.app

Run as a daily cron:
    0 8 * * * /usr/bin/python3 /path/to/scraper.py >> /var/log/trackitza.log 2>&1
"""

import json
import logging
import os
import re
import time
from datetime import datetime, timezone

import requests
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger(__name__)

SUPABASE_URL: str = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_KEY: str = os.environ["SUPABASE_SERVICE_KEY"]
RESEND_API_KEY: str = os.environ.get("RESEND_API_KEY", "")
APP_URL: str = os.environ.get("APP_URL", "https://trackitza.vercel.app")
FROM_EMAIL: str = "Track It ZA <alerts@trackitza.co.za>"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "en-ZA,en;q=0.9",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
}

DELAY_BETWEEN_REQUESTS = 2  # seconds


# ---------------------------------------------------------------------------
# Scraping
# ---------------------------------------------------------------------------

def _parse_price(text: str) -> float | None:
    """Extract a numeric price from a string like 'R 1,299.00'."""
    cleaned = re.sub(r"[^\d.]", "", text.replace(",", ""))
    try:
        val = float(cleaned)
        return val if val > 0 else None
    except ValueError:
        return None


def scrape_product(url: str) -> dict:
    """
    Fetch a Takealot product page and extract title, image, and price.

    Returns a dict with keys: title, image_url, price (or None for each).
    """
    result: dict = {"title": None, "image_url": None, "price": None}

    try:
        resp = requests.get(url, headers=HEADERS, timeout=30)
        resp.raise_for_status()
    except requests.RequestException as exc:
        log.warning("Failed to fetch %s: %s", url, exc)
        return result

    soup = BeautifulSoup(resp.content, "html.parser")

    # Strategy 1 — JSON-LD Product schema
    for script_tag in soup.find_all("script", type="application/ld+json"):
        try:
            raw = script_tag.string or ""
            data = json.loads(raw)
            items = data if isinstance(data, list) else [data]
            for item in items:
                if item.get("@type") != "Product":
                    continue
                result["title"] = item.get("name")
                img = item.get("image")
                result["image_url"] = img[0] if isinstance(img, list) else img
                offers = item.get("offers", {})
                offer_list = offers if isinstance(offers, list) else [offers]
                for offer in offer_list:
                    price = _parse_price(str(offer.get("price", "")))
                    if price:
                        result["price"] = price
                        break
                if result["price"]:
                    return result
        except (json.JSONDecodeError, TypeError, AttributeError):
            continue

    # Strategy 2 — Open Graph / meta tags
    if not result["title"]:
        og_title = soup.find("meta", property="og:title")
        if og_title:
            result["title"] = og_title.get("content")
    if not result["image_url"]:
        og_img = soup.find("meta", property="og:image")
        if og_img:
            result["image_url"] = og_img.get("content")

    # Strategy 3 — CSS selectors for price
    price_selectors = [
        {"class": re.compile(r"buybox-price")},
        {"class": re.compile(r"price[_-]module")},
        {"data-ref": "price"},
        {"class": re.compile(r"Price")},
    ]
    for selector in price_selectors:
        tag = soup.find(attrs=selector)
        if tag:
            price = _parse_price(tag.get_text())
            if price:
                result["price"] = price
                break

    # Fallback title from <h1>
    if not result["title"]:
        h1 = soup.find("h1")
        if h1:
            result["title"] = h1.get_text(strip=True)

    return result


# ---------------------------------------------------------------------------
# Email via Resend
# ---------------------------------------------------------------------------

def send_alert_email(
    email: str,
    product_title: str,
    product_url: str,
    product_id: str,
    target_price: float,
    current_price: float,
) -> bool:
    if not RESEND_API_KEY:
        log.warning("RESEND_API_KEY not set, skipping email to %s", email)
        return False

    product_page = f"{APP_URL}/product/{product_id}"
    html = f"""
    <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;">
      <div style="background:#16a34a;padding:24px 32px;border-radius:12px 12px 0 0;">
        <h1 style="color:white;margin:0;font-size:22px;">Price Drop Alert 🎉</h1>
      </div>
      <div style="background:#f0fdf4;padding:24px 32px;border:1px solid #bbf7d0;
                  border-top:none;border-radius:0 0 12px 12px;">
        <p style="color:#166534;margin-top:0;">
          <strong>{product_title}</strong> has dropped to your target price!
        </p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr>
            <td style="padding:8px 0;color:#6b7280;">Current price</td>
            <td style="padding:8px 0;text-align:right;color:#16a34a;
                       font-size:24px;font-weight:800;">
              R {current_price:.2f}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#6b7280;border-top:1px solid #d1fae5;">
              Your target
            </td>
            <td style="padding:8px 0;border-top:1px solid #d1fae5;
                       text-align:right;color:#374151;">
              R {target_price:.2f}
            </td>
          </tr>
        </table>
        <div style="margin-top:20px;">
          <a href="{product_page}"
             style="display:inline-block;background:#16a34a;color:white;
                    padding:12px 24px;border-radius:8px;text-decoration:none;
                    font-weight:600;margin-right:12px;">
            View price history
          </a>
          <a href="{product_url}"
             style="display:inline-block;background:white;color:#16a34a;
                    border:1px solid #16a34a;padding:12px 24px;border-radius:8px;
                    text-decoration:none;font-weight:600;">
            Buy on Takealot
          </a>
        </div>
        <p style="color:#9ca3af;font-size:12px;margin-top:24px;margin-bottom:0;">
          You&apos;re receiving this because you set a price alert on Track It ZA.
        </p>
      </div>
    </div>
    """

    try:
        resp = requests.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {RESEND_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "from": FROM_EMAIL,
                "to": [email],
                "subject": f"Price drop: {product_title[:60]}",
                "html": html,
            },
            timeout=15,
        )
        resp.raise_for_status()
        log.info("Alert email sent to %s", email)
        return True
    except requests.RequestException as exc:
        log.error("Failed to send email to %s: %s", email, exc)
        return False


# ---------------------------------------------------------------------------
# Main scrape loop
# ---------------------------------------------------------------------------

def run() -> None:
    log.info("Track It ZA scraper starting — %s", datetime.now(timezone.utc).isoformat())

    supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)

    # Fetch all products
    response = supabase.table("products").select("id, url, title, current_price").execute()
    products = response.data or []
    log.info("Found %d products to scrape", len(products))

    updated = 0
    errors = 0

    for product in products:
        product_id: str = product["id"]
        url: str = product["url"]
        old_price: float | None = product.get("current_price")

        log.info("Scraping: %s", url)
        scraped = scrape_product(url)
        new_price = scraped["price"]

        if new_price is None:
            log.warning("Could not extract price for %s", url)
            errors += 1
            time.sleep(DELAY_BETWEEN_REQUESTS)
            continue

        # Update product current_price and optionally title/image
        update_payload: dict = {"current_price": new_price}
        if scraped["title"] and not product.get("title"):
            update_payload["title"] = scraped["title"]
        if scraped["image_url"] and not product.get("image_url"):
            update_payload["image_url"] = scraped["image_url"]

        supabase.table("products").update(update_payload).eq("id", product_id).execute()

        # Insert into price_history
        supabase.table("price_history").insert(
            {"product_id": product_id, "price": new_price}
        ).execute()

        log.info(
            "  %s  old=R%.2f  new=R%.2f",
            product.get("title", url)[:50],
            old_price or 0,
            new_price,
        )
        updated += 1

        # Check for alerts that should now fire
        alerts_resp = (
            supabase.table("alerts")
            .select("id, email, target_price")
            .eq("product_id", product_id)
            .eq("triggered", False)
            .execute()
        )
        pending_alerts = alerts_resp.data or []

        for alert in pending_alerts:
            if new_price <= alert["target_price"]:
                title = scraped.get("title") or product.get("title") or url
                sent = send_alert_email(
                    email=alert["email"],
                    product_title=title,
                    product_url=url,
                    product_id=product_id,
                    target_price=float(alert["target_price"]),
                    current_price=new_price,
                )
                if sent:
                    supabase.table("alerts").update({"triggered": True}).eq(
                        "id", alert["id"]
                    ).execute()

        time.sleep(DELAY_BETWEEN_REQUESTS)

    log.info(
        "Done — %d updated, %d errors out of %d products",
        updated,
        errors,
        len(products),
    )


if __name__ == "__main__":
    run()
