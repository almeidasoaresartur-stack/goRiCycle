"""Listagem Certideal: grelha actual e HTTP 202.

Desde 2026-12-08 o Chromium do runner recebe 202 nas famílias. A grelha
continua a ser .ajax_block_product (desktop hidden-xs), com título truncado
e nome completo no alt da imagem. Hubs de família e o duplicado visible-xs
não são SKUs. A paginação ?p= pode vir vazia.
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

_SCRAPERS_DIR = Path(__file__).resolve().parent
if str(_SCRAPERS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRAPERS_DIR))

from playwright.sync_api import sync_playwright

from certideal_scraper import (
    CANONICAL_IPAD_LISTING_URL,
    collect_listing_cards,
    fetch_detail_product,
    listing_html_has_products,
    listing_status_ok,
    open_listing_url,
    scrape_family_listing,
)
from certideal_urls import CERTIDEAL_URLS

FIXTURE = Path(__file__).resolve().parent / "fixtures" / "certideal_ipad_listing.html"
MINI_URL = (
    "https://www.certideal.pt/ipad-mini-6-wifi-5g/"
    "ipad-mini-6-2021-a15-series-64-gb-cinzento-sideral-wifi-5g-15680"
)


class CertidealListingStatusTests(unittest.TestCase):
    def test_http_202_is_a_usable_listing_status(self) -> None:
        self.assertTrue(listing_status_ok(200))
        self.assertTrue(listing_status_ok(202))
        self.assertFalse(listing_status_ok(404))
        self.assertFalse(listing_status_ok(302))
        self.assertFalse(listing_status_ok(None))

    def test_product_grid_marker(self) -> None:
        html = FIXTURE.read_text(encoding="utf-8")
        self.assertTrue(listing_html_has_products(html))
        self.assertFalse(listing_html_has_products("<html><h1>iPad Pro</h1></html>"))

    def test_http_202_with_grid_is_read(self) -> None:
        """202 já não manda a família para o fallback da listagem canónica."""
        calls: list[tuple[str, bool]] = []

        def open_ok(page, url: str) -> int:
            page.url = url
            return 202

        def scrape(page, url: str, page_ready: bool = False) -> list[dict]:
            del page
            calls.append((url, page_ready))
            return [{"model": "iPad Mini 6", "url": MINI_URL}]

        page = type("Page", (), {"url": ""})()
        with (
            patch("certideal_scraper.open_listing_url", open_ok),
            patch("certideal_scraper.human_delay"),
            patch("certideal_scraper.page_wait_ms"),
            patch("certideal_scraper.dismiss_cookie_banner"),
            patch("certideal_scraper.scrape_category_listing", scrape),
        ):
            cards = scrape_family_listing(
                page,
                CANONICAL_IPAD_LISTING_URL,
                "iPad (listagem geral)",
                "ipads",
                visited_hubs=set(),
            )
        self.assertEqual(calls, [(CANONICAL_IPAD_LISTING_URL, True)])
        self.assertEqual(cards[0]["source_page"], CANONICAL_IPAD_LISTING_URL)

    def test_editorial_ipad_page_is_not_a_product(self) -> None:
        def open_ok(page, url: str) -> int:
            page.url = url
            return 200

        page = type("Page", (), {"url": ""})()
        with (
            patch("certideal_scraper.open_listing_url", open_ok),
            patch("certideal_scraper.human_delay"),
            patch("certideal_scraper.page_wait_ms"),
            patch("certideal_scraper.dismiss_cookie_banner"),
            patch("certideal_scraper.scrape_category_listing", return_value=[]),
            patch("certideal_scraper.collect_listing_cards", return_value=[]),
            patch("certideal_scraper.fetch_detail_product", wraps=fetch_detail_product) as detail,
        ):
            cards = scrape_family_listing(
                page,
                "https://www.certideal.pt/ipad-pro-347",
                "iPad Pro",
                "ipads",
                visited_hubs=set(),
            )
        self.assertEqual(cards, [])
        detail.assert_not_called()

    def test_http_404_does_not_fetch_direct_html(self) -> None:
        def navigate(page, url: str) -> int:
            page.url = url
            return 404

        page = type("Page", (), {"url": ""})()
        with (
            patch("certideal_scraper._navigate", navigate),
            patch("certideal_scraper.fetch_listing_html") as fetch_html,
            patch("certideal_scraper._listing_dom_ready") as dom_ready,
        ):
            status = open_listing_url(page, "https://www.certideal.pt/ipad-mini-6-wifi-365")
        self.assertEqual(status, 404)
        fetch_html.assert_not_called()
        dom_ready.assert_not_called()

    def test_browser_without_grid_uses_direct_html(self) -> None:
        html = FIXTURE.read_text(encoding="utf-8")
        state = {"ready": False}

        def navigate(page, url: str) -> int:
            page.url = url
            return 202

        def dom_ready(page, timeout_ms: int = 2_000) -> bool:
            del page, timeout_ms
            return state["ready"]

        def render(page, url: str, body: str) -> bool:
            self.assertIn("ajax_block_product", body)
            page.url = url
            state["ready"] = True
            return True

        page = type("Page", (), {"url": ""})()
        with (
            patch("certideal_scraper._navigate", navigate),
            patch("certideal_scraper._listing_dom_ready", dom_ready),
            patch("certideal_scraper.fetch_listing_html", return_value=html),
            patch("certideal_scraper._render_listing_html", render),
        ):
            status = open_listing_url(page, CANONICAL_IPAD_LISTING_URL)
        self.assertEqual(status, 200)
        self.assertEqual(page.url, CANONICAL_IPAD_LISTING_URL)

    def test_live_family_urls_keep_a_grid(self) -> None:
        urls = [item["url"] for item in CERTIDEAL_URLS["ipads"]]
        self.assertEqual(urls[0], CANONICAL_IPAD_LISTING_URL)
        self.assertIn("https://www.certideal.pt/ipad-349", urls)
        self.assertIn("https://www.certideal.pt/ipad-mini-6-wifi-5g-366", urls)
        self.assertNotIn("https://www.certideal.pt/ipad-mini-6-wifi-365", urls)
        self.assertNotIn("https://www.certideal.pt/ipad-pro-129-2021-wifi-5g-340", urls)
        self.assertNotIn("https://www.certideal.pt/ipad-pro-347", urls)


class CertidealListingFixtureTests(unittest.TestCase):
    def test_fixture_parses_skus_and_skips_hub_and_mobile_duplicate(self) -> None:
        html = FIXTURE.read_text(encoding="utf-8")
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--no-sandbox"])
            page = browser.new_page()
            page.set_content(html)
            with patch("certideal_scraper.page_wait_ms"):
                cards = collect_listing_cards(page, "https://www.certideal.pt")
            browser.close()

        self.assertEqual(len(cards), 2)
        by_url = {card["url"]: card for card in cards}
        ipad8 = by_url[
            "https://www.certideal.pt/ipad-8-2020-a12-series/"
            "ipad-97-2018-6a-geracao-32-gb-prateado-wifi-24520"
        ]
        self.assertEqual(ipad8["model"], "iPad 8 (2020, A12 Series) 32 GB Prateado - Wifi+4G")
        self.assertEqual(ipad8["listing_price"], 209.99)
        self.assertEqual(ipad8["storage"], "32GB")
        pro = by_url[
            "https://www.certideal.pt/ipad-pro-129-2021-wifi-5g/"
            "ipad-pro-129-2021-5a-geracao-256-gb-cinzento-sideral-wifi-5g-7281"
        ]
        self.assertEqual(
            pro["model"],
            "iPad Pro 12.9 (2021) 5a Geração 256 GB Cinzento Sideral - Wifi + 5G",
        )
        self.assertEqual(pro["listing_price"], 1299.99)
        self.assertEqual(pro["storage"], "256GB")


if __name__ == "__main__":
    unittest.main()
