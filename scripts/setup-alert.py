"""Run interactively on the Oracle host as the Compose owner. Never print a destination."""
import getpass
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from urllib.request import Request, urlopen


def telegram(root, method, payload):
    req = Request(root + method, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
    with urlopen(req, timeout=15) as response:
        result = json.load(response)
    if result.get("ok") is not True:
        raise ValueError()
    return result["result"]


def main():
    if not sys.stdin.isatty():
        raise ValueError()
    os.chdir("/opt/carzbot-engine")
    config = Path(".env")
    if not config.is_file() or config.is_symlink():
        raise ValueError()
    data = config.read_text(encoding="utf-8")
    token = getpass.getpass("Paste the new private Telegram bot token (hidden): ").strip()
    if not re.fullmatch(r"[0-9]+:[\w-]+", token):
        raise ValueError()
    root = "https://api.telegram.org/bot" + token + "/"
    print("Send a unique phrase of at least 16 characters to your bot in a private Telegram chat.")
    phrase = getpass.getpass("Enter that phrase here to receive a test alert (hidden): ")
    if len(phrase) < 16:
        raise ValueError()
    updates = telegram(root, "getUpdates", {"allowed_updates": ["message"], "timeout": 5})
    chats = {m["chat"]["id"] for update in updates if (m := update.get("message"))
             and m.get("text") == phrase and m["chat"]["type"] == "private"}
    if len(chats) != 1:
        raise ValueError()
    chat = chats.pop()
    telegram(root, "sendMessage?chat_id=" + str(chat), {"text": "CarzBot backup alert delivery test. No outage."})
    if input("Received the test? Type YES to configure alerts and recreate only the idle worker: ") != "YES":
        return
    # The existing worker sends a JSON text field. Telegram accepts chat_id in the query string.
    dest = root + "sendMessage?chat_id=" + str(chat)
    line = "BACKUP_ALERT_WEBHOOK_URL=" + dest
    data = re.sub(r"(?m)^BACKUP_ALERT_WEBHOOK_URL=.*(?:\n|$)", "", data)
    with tempfile.NamedTemporaryFile("w", dir=".", delete=False, encoding="utf-8") as f:
        f.write(data.rstrip("\n") + "\n" + line + "\n")
    os.replace(f.name, config)
    for args in (["up", "-d", "--no-deps", "--force-recreate", "carzbot-worker"],
                 ["exec", "-T", "carzbot-worker", "python", "flywheel_and_backup.py", "--test-alert"]):
        subprocess.run(["docker", "compose", *args], check=True, capture_output=True)
    print("Confirm the second alert in Telegram before marking delivery verified.")


if __name__ == "__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt):
        sys.exit("Setup incomplete. Check bot pairing, permissions and worker health privately.")
