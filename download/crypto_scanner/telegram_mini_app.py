"""
Telegram Mini App / Web App setup for KARO Crypto Dashboard.

This script:
1. Sets up the bot menu button to open the dashboard
2. Adds a /dashboard command that opens the web app
3. Configures the Web App URL

Usage:
    python3 telegram_mini_app.py <DASHBOARD_URL>

Example:
    python3 telegram_mini_app.py https://karo-crypto.vercel.app

Requirements:
    - TELEGRAM_BOT_TOKEN env var (or in .env)
    - The dashboard must be deployed and accessible via HTTPS
"""

import json
import os
import sys
import urllib.request
import urllib.error


def load_env():
    """Load .env file if python-dotenv is available."""
    try:
        from dotenv import load_dotenv
        for p in [
            os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"),
            os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"),
        ]:
            if os.path.exists(p):
                load_dotenv(p)
                break
    except ImportError:
        pass


def telegram_api(token: str, method: str, payload: dict) -> dict:
    """Call a Telegram Bot API method."""
    url = f"https://api.telegram.org/bot{token}/{method}"
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        print(f"Telegram API error {e.code}: {body}", file=sys.stderr)
        return {"ok": False, "description": body}
    except Exception as e:
        print(f"Telegram API request failed: {e}", file=sys.stderr)
        return {"ok": False, "description": str(e)}


def setup_mini_app(dashboard_url: str):
    """Configure the Telegram bot to serve the dashboard as a Mini App."""
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if not token:
        print("ERROR: TELEGRAM_BOT_TOKEN not set", file=sys.stderr)
        sys.exit(1)

    dashboard_url = dashboard_url.rstrip("/")

    print(f"Setting up Telegram Mini App...")
    print(f"  Dashboard URL: {dashboard_url}")
    print()

    # 1. Set the bot menu button (opens dashboard)
    print("[1/4] Setting bot menu button...")
    result = telegram_api(
        token,
        "setChatMenuButton",
        {
            "menu_button": {
                "type": "web_app",
                "text": "📊 Dashboard",
                "web_app": {"url": dashboard_url},
            }
        },
    )
    print(f"  {'OK' if result.get('ok') else 'FAILED'}: {result.get('description', '')}")

    # 2. Set the bot description
    print("[2/4] Setting bot description...")
    result = telegram_api(
        token,
        "setMyDescription",
        {
            "description": "KARO Crypto Intelligence - Real-time crypto market dashboard with multi-timeframe analysis, derivatives data, and trading signals. Click 'Dashboard' in the menu to open.",
        },
    )
    print(f"  {'OK' if result.get('ok') else 'FAILED'}: {result.get('description', '')}")

    # 3. Set the bot short description (shown in chat list)
    print("[3/4] Setting bot short description...")
    result = telegram_api(
        token,
        "setMyShortDescription",
        {
            "short_description": "Crypto market intelligence dashboard with signals & analysis",
        },
    )
    print(f"  {'OK' if result.get('ok') else 'FAILED'}: {result.get('description', '')}")

    # 4. Set bot commands (including /dashboard)
    print("[4/4] Setting bot commands...")
    result = telegram_api(
        token,
        "setMyCommands",
        {
            "commands": [
                {"command": "dashboard", "description": "Open the crypto dashboard"},
                {"command": "signals", "description": "Show active signals"},
                {"command": "scan", "description": "Run a new scan"},
                {"command": "help", "description": "Show help"},
            ],
        },
    )
    print(f"  {'OK' if result.get('ok') else 'FAILED'}: {result.get('description', '')}")

    print()
    print("=" * 60)
    print("Telegram Mini App setup complete!")
    print()
    print("Users can now:")
    print(f"  1. Open your bot in Telegram")
    print(f"  2. Click the menu button (📊 Dashboard)")
    print(f"  3. The dashboard opens inside Telegram")
    print()
    print(f"Dashboard URL: {dashboard_url}")
    print("=" * 60)


if __name__ == "__main__":
    load_env()

    if len(sys.argv) < 2:
        print("Usage: python3 telegram_mini_app.py <DASHBOARD_URL>")
        print()
        print("Example:")
        print("  python3 telegram_mini_app.py https://karo-crypto.vercel.app")
        sys.exit(1)

    setup_mini_app(sys.argv[1])
