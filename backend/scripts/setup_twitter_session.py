import asyncio
import sys
from pathlib import Path

SESSION_DIR = Path(__file__).parent.parent / "playwright_session"

async def main() -> None:
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        print("\nERROR: Playwright not installed.")
        sys.exit(1)

    print("\n=== Twitter / X Playwright Session Setup (Bypass Mode) ===")
    
    async with async_playwright() as p:
        # Launching with specific arguments to appear more like a natural browser
        context = await p.chromium.launch_persistent_context(
            user_data_dir=str(SESSION_DIR),
            headless=False,
            # This 'excludeSwitches' helps hide the "controlled by automated software" flag
            args=[
                "--disable-blink-features=AutomationControlled",
                "--start-maximized"
            ],
            # A standard Chrome User-Agent is crucial
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            no_viewport=True,
        )

        page = context.pages[0] if context.pages else await context.new_page()
        
        # Extra step: Remove the 'webdriver' navigator property
        await page.add_init_script("delete Object.getPrototypeOf(navigator).webdriver")
        
        await page.goto("https://x.com/login")
        
        print("\nBrowser opened. Log in manually, then close the window.")
        
        try:
            # Increased timeout to 10 minutes to give you plenty of time
            await context.wait_for_event("close", timeout=600_000)
        except Exception:
            pass
        finally:
            await context.close()

    print(f"\nSession saved to: {SESSION_DIR.resolve()}")

if __name__ == "__main__":
    asyncio.run(main())