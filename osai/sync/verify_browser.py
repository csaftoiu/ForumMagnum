"""Check an anonymous target browser against a captured public sync manifest."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def verify(page, target, manifest):
    def open_path(path):
        response = page.goto(target + path, wait_until="domcontentloaded")
        if response is None or response.status >= 400:
            raise RuntimeError(f"Target did not serve {path}")

    def original(location, source_url):
        expect(location.locator(f'a[href="{source_url}"]').first).to_be_visible(timeout=15000)

    open_path("/")
    for post in manifest["posts"]:
        if not post["shortform"]:
            path = urlsplit(post["url"]).path
            expect(page.locator(f'a[href$="{path}"]').first).to_be_visible(timeout=15000)
    print("All imported articles are visible on the guest homepage.")

    for post in manifest["posts"]:
        open_path(urlsplit(post["url"]).path)
        expect(page.locator('link[rel="canonical"]').first).to_have_attribute("href", post["url"], timeout=15000)
        if not post["shortform"]:
            original(page, post["url"])
    print("Post pages resolve with source canonical metadata and visible source links.")

    for comment in manifest["comments"]:
        open_path(urlsplit(comment["url"]).path)
        frame = page.locator(f'[data-comment-id="{comment["id"]}"]').first
        if comment["parent"]:
            parent = page.locator(f'[data-comment-id="{comment["parent"]}"]').first
            frame = parent.locator(f'[data-comment-id="{comment["id"]}"]').first
        original(frame, comment["url"])
    print("Public comment permalinks show the imported comments, including nested replies.")

    for wiki in manifest["wiki"]:
        open_path(urlsplit(wiki["url"]).path)
        original(page, wiki["url"])
    print("Wiki pages render with visible source links.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target")
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--chromium", help="path to an installed Chromium binary")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        verify(browser.new_page(), args.target.rstrip("/"), json.loads(args.manifest.read_text()))
        browser.close()


if __name__ == "__main__":
    main()
