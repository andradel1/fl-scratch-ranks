"""
FL Scratch Ranks — Scraper v1.0.9
====================================
Changelog:
  v1.0.9 - Combined approach for retirement dates:
           * games-ending page → remove expired games (May 29 dates)
           * main list page card text → capture 19 retiring games
             with 8.24.26 dates (Checkpoint 19 confirmed boundary fix)
         - Keeps all fixes from v1.0.8
"""

from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import re, json, os
from datetime import datetime, timezone, timedelta

LIST_URL    = "https://floridalottery.com/games/scratch-offs"
ENDING_URL  = "https://floridalottery.com/games/scratch-offs/games-ending"
DETAIL_URL  = "https://floridalottery.com/games/scratch-offs/view?id={}"
OUTPUT_FILE = "games.json"
BASE_URL    = "https://floridalottery.com"
VERSION     = "1.0.9"

# Eastern timezone
EASTERN = timezone(timedelta(hours=-4))  # EDT (UTC-4); use -5 for EST

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)


def load_previous_data():
    paths = [OUTPUT_FILE, "games.json", "../website/fl-scratch-ranks/games.json"]
    for path in paths:
        if os.path.exists(path):
            try:
                with open(path) as f:
                    data = json.load(f)
                games = data.get("games", [])
                lookup = {
                    g["game_number"]: {
                        "ev":   g.get("expected_value"),
                        "rank": g.get("rank"),
                    }
                    for g in games
                }
                ids = {g["game_number"] for g in games}
                print(f"  Loaded {len(ids)} existing game IDs from previous run.")
                return ids, lookup
            except Exception:
                pass
    print("  No previous games.json found.")
    return set(), {}


def get_ending_games(page):
    """
    Scrape the dedicated games-ending page to get accurate retirement
    dates and identify expired games.
    Returns dict: {game_id: {"purchase_end": "May 29, 2026",
                              "redeem_end": "July 28, 2026"}}
    Checkpoint 20 confirmed this page structure.
    """
    print("[Step 0] Loading games-ending page for retirement dates...")
    page.goto(ENDING_URL, wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(3000)

    text = page.inner_text("body")
    ending = {}

    # Parse table rows: game name(#ID) | purchase date | redeem date | price
    # Pattern confirmed by Checkpoint 20
    row_pattern = re.compile(
        r"\(#(\d+)\)\s+([\w]+\s+\d+,\s+\d{4})\s+([\w]+\s+\d+,\s+\d{4})"
    )
    for m in row_pattern.finditer(text):
        game_id      = m.group(1)
        purchase_end = m.group(2).strip()
        redeem_end   = m.group(3).strip()
        ending[game_id] = {
            "purchase_end": purchase_end,
            "redeem_end":   redeem_end,
        }

    today = datetime.now(EASTERN).date()
    expired  = []
    retiring = []

    for gid, info in ending.items():
        try:
            purchase_date = datetime.strptime(info["purchase_end"], "%B %d, %Y").date()
            if purchase_date < today:
                expired.append(gid)
            else:
                retiring.append(gid)
        except Exception:
            retiring.append(gid)

    print(f"  Found {len(ending)} games on ending page.")
    print(f"  Already expired (skip from rankings): {expired}")
    print(f"  Still active but retiring soon: {retiring}")
    return ending, set(expired)


def get_games_from_list(page, expired_ids):
    """
    Visit list page, click View More, extract game ID, price,
    AND retirement date from card text.
    Checkpoint 19 confirmed: reading retire date from card text with
    game_id boundary check correctly isolates 19 retiring games.
    Expired games (in expired_ids) are skipped entirely.
    """
    print("[Step 1] Loading game list, capturing prices and retirement dates...")
    page.goto(LIST_URL, wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(3000)

    click_count = 0
    for _ in range(15):
        try:
            btn = page.get_by_text("View More", exact=True).first
            if not btn.is_visible(timeout=3000):
                break
            btn.scroll_into_view_if_needed()
            page.wait_for_timeout(400)
            btn.click()
            click_count += 1
            page.wait_for_timeout(1800)
        except Exception:
            break

    html = page.content()
    soup = BeautifulSoup(html, "html.parser")
    games = {}
    seen = set()
    skipped = 0

    for link in soup.find_all("a", href=True):
        href = link["href"]
        match = re.search(r"view\?id=(\d+)", href)
        if not match:
            continue
        game_id = match.group(1)
        if game_id in seen:
            continue
        seen.add(game_id)

        # Skip expired games
        if game_id in expired_ids:
            skipped += 1
            continue

        price = None
        retire_date = None
        card = link

        # Walk up max 4 levels — Checkpoint 19 confirmed this boundary
        # prevents retirement date bleeding across cards
        for level in range(4):
            card = card.parent
            if card is None:
                break
            card_text = card.get_text(" ", strip=True)

            # Price
            if not price:
                pm = re.search(r"Price\s*\$(\d+)", card_text)
                if pm:
                    price = int(pm.group(1))

            # Retirement date — only if THIS game's ID is in the card text
            # Checkpoint 19 confirmed: this prevents bleeding across cards
            if not retire_date and game_id in card_text:
                rm = re.search(r"Purchase by\s*([\d.]+)", card_text, re.IGNORECASE)
                if rm:
                    retire_date = rm.group(1).strip()

            if price is not None:
                break

        games[game_id] = {
            "id":          game_id,
            "price":       price,
            "retire_date": retire_date,
        }

    retiring = sum(1 for g in games.values() if g["retire_date"])
    with_price = sum(1 for g in games.values() if g["price"])
    print(f"  Clicked 'View More' {click_count} time(s).")
    print(f"  Found {len(games)} active games ({skipped} expired skipped).")
    print(f"  With price: {with_price} | With retirement date: {retiring}")
    return games


def get_game_detail(page, game_id):
    url = DETAIL_URL.format(game_id)
    try:
        page.goto(url, wait_until="commit", timeout=20000)
        page.wait_for_timeout(6000)
    except Exception as e:
        print(f"\n    Could not load page: {e}")
        return None

    html = page.content()
    soup = BeautifulSoup(html, "html.parser")
    text = page.inner_text("body")

    name_match = re.search(rf"#{game_id}\s*-\s*([^\n]+)", text)
    name = name_match.group(1).strip() if name_match else f"Game #{game_id}"

    odds_match = re.search(r"OVERALL ODDS\s*1:([\d.]+)", text)
    if not odds_match:
        odds_match = re.search(r"\b1:([\d.]+)\b", text)
    overall_odds = float(odds_match.group(1)) if odds_match else None
    overall_odds_display = f"1:{odds_match.group(1)}" if odds_match else "N/A"

    top_match = re.search(r"TOP PRIZES REMAINING\s*(\d+)", text)
    top_remaining_header = int(top_match.group(1)) if top_match else None

    tier_pattern = re.compile(
        r"\$([\d,]+)\s+1-in-([\d,]+)\s+([\d,]+)\s+of\s+([\d,]+)"
    )
    prize_tiers = []
    for m in tier_pattern.finditer(text):
        prize_tiers.append({
            "label":       f"${m.group(1)}",
            "prize_value": float(m.group(1).replace(",", "")),
            "printed":     int(m.group(4).replace(",", "")),
            "remaining":   int(m.group(3).replace(",", "")),
        })

    thumbnail_url = None
    for img in soup.find_all("img"):
        alt = img.get("alt", "").strip()
        src = img.get("src", "")
        if alt == "Ticket" and src and not src.startswith("data:"):
            thumbnail_url = BASE_URL + src if src.startswith("/") else src
            break

    return {
        "name":                 name,
        "overall_odds":         overall_odds,
        "overall_odds_display": overall_odds_display,
        "top_remaining_header": top_remaining_header,
        "prize_tiers":          prize_tiers,
        "thumbnail_url":        thumbnail_url,
    }


def calculate_ev(price, overall_odds, prize_tiers):
    if not price or not overall_odds or not prize_tiers:
        return None
    total_remaining = sum(t["remaining"] for t in prize_tiers)
    if total_remaining == 0 or overall_odds == 0:
        return None
    total_tickets = total_remaining / (1 / overall_odds)
    if total_tickets == 0:
        return None
    ev_dollars = sum(
        t["prize_value"] * (t["remaining"] / total_tickets)
        for t in prize_tiers
    )
    ev = round(ev_dollars / price, 4)
    if ev <= 0 or ev >= 1.5:
        return None
    return ev


def get_health_label(prize_tiers):
    if not prize_tiers:
        return "unknown"
    top = max(prize_tiers, key=lambda t: t["prize_value"])
    if top["printed"] == 0:
        return "unknown"
    if top["remaining"] == 0:
        return "none"
    pct = top["remaining"] / top["printed"]
    if pct >= 0.5:
        return "excellent"
    elif pct >= 0.25:
        return "good"
    else:
        return "low"


def format_retire_date(date_str):
    """Convert 'May 29, 2026' to '5.29.26'"""
    try:
        d = datetime.strptime(date_str, "%B %d, %Y")
        return f"{d.month}.{d.day}.{str(d.year)[2:]}"
    except Exception:
        return date_str


def run():
    build_time = datetime.now(EASTERN)
    print("=" * 60)
    print(f"FL Scratch Ranks — Scraper v{VERSION}")
    print(f"Build time (Eastern): {build_time.strftime('%Y-%m-%d %I:%M %p ET')}")
    print("=" * 60)

    previous_ids, previous_lookup = load_previous_data()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(user_agent=USER_AGENT)

        # Step 0: get ending/expired games
        ending_data, expired_ids = get_ending_games(page)

        # Step 1: get active game list (skipping expired)
        game_stubs = get_games_from_list(page, expired_ids)
        if not game_stubs:
            print("\nNo games found.")
            browser.close()
            return

        current_ids  = {int(gid) for gid in game_stubs.keys()}
        new_game_ids = current_ids - previous_ids
        if new_game_ids:
            print(f"\n  NEW game(s) detected: {sorted(new_game_ids)}")
        else:
            print(f"\n  No new games since last run.")

        print(f"\n[Step 2] Fetching details for {len(game_stubs)} games...")
        print("First 3 printed in full — Ctrl+C to stop if anything looks wrong.\n")

        all_games = []
        for i, game_id in enumerate(sorted(game_stubs.keys(), key=int), 1):
            stub   = game_stubs[game_id]
            is_new = int(game_id) in new_game_ids

            # Retirement date comes from main list page card text
            # (Checkpoint 19 confirmed 19 games correctly identified)
            retire_date = stub.get("retire_date")

            print(f"  [{i}/{len(game_stubs)}] Game #{game_id}"
                  f"{'  NEW' if is_new else ''}"
                  f"{'  Last day: '+retire_date if retire_date else ''}...",
                  end=" ", flush=True)

            detail = get_game_detail(page, game_id)
            if not detail:
                print("SKIPPED")
                continue

            price    = stub["price"]
            tiers    = detail["prize_tiers"]
            ev       = calculate_ev(price, detail["overall_odds"], tiers)
            top_tier = max(tiers, key=lambda t: t["prize_value"]) if tiers else None

            prev     = previous_lookup.get(int(game_id), {})
            prev_ev  = prev.get("ev")
            if ev is not None and prev_ev is not None:
                ev_change = round(ev - prev_ev, 4)
                if ev_change > 0.005:
                    ev_direction = "up"
                elif ev_change < -0.005:
                    ev_direction = "down"
                else:
                    ev_direction = "same"
            else:
                ev_change    = None
                ev_direction = None

            game = {
                "game_number":          int(game_id),
                "name":                 detail["name"],
                "ticket_price":         price,
                "overall_odds":         detail["overall_odds"],
                "overall_odds_display": detail["overall_odds_display"],
                "prize_tiers":          tiers,
                "thumbnail_url":        detail["thumbnail_url"],
                "status":               "active",
                "is_new":               is_new,
                "retire_date":          retire_date,
                "expected_value":       ev,
                "ev_change":            ev_change,
                "ev_direction":         ev_direction,
                "health_label":         get_health_label(tiers),
                "top_prize_value":      top_tier["prize_value"]  if top_tier else None,
                "top_prize_remaining":  top_tier["remaining"]    if top_tier else (detail.get("top_remaining_header") or 0),
                "top_prize_printed":    top_tier["printed"]      if top_tier else 0,
            }

            all_games.append(game)
            dir_arrow = {"up": "↑", "down": "↓", "same": "→"}.get(ev_direction, "")
            print(f"{detail['name']} | ${price} | EV={ev}{dir_arrow}")

            if i <= 3:
                print(f"    Odds: {detail['overall_odds_display']}")
                print(f"    Prize tiers: {len(tiers)}")
                if top_tier:
                    print(f"    Top: ${top_tier['prize_value']:,.0f} ({top_tier['remaining']} of {top_tier['printed']} left)")
                if retire_date:
                    print(f"    Last day: {retire_date}")
                print()

        browser.close()

    all_games.sort(
        key=lambda g: g["expected_value"] if g["expected_value"] is not None else -1,
        reverse=True
    )
    for i, g in enumerate(all_games, 1):
        g["rank"] = i

    # Format timestamp in Eastern time
    mo  = build_time.month
    dy  = build_time.day
    yr  = str(build_time.year)[2:]
    hr  = build_time.strftime("%-I")
    ampm = build_time.strftime("%p").lower()

    output = {
        "version":              VERSION,
        "build_timestamp":      build_time.isoformat(),
        "last_updated":         build_time.isoformat(),
        "last_updated_display": f"{mo}.{dy}.{yr} {hr}{ampm}",
        "total_active_games":   len(all_games),
        "new_games_count":      len(new_game_ids),
        "retiring_games_count": sum(1 for g in all_games if g["retire_date"]),
        "games":                all_games,
    }

    print(f"\n[Step 3] Saving {len(all_games)} games to {OUTPUT_FILE}...")
    with open(OUTPUT_FILE, "w") as f:
        json.dump(output, f, indent=2)

    games_with_ev  = sum(1 for g in all_games if g["expected_value"] is not None)
    games_with_img = sum(1 for g in all_games if g["thumbnail_url"])
    games_retiring = sum(1 for g in all_games if g["retire_date"])

    print(f"\nDone! v{VERSION} — {build_time.strftime('%m/%d/%y %I:%M %p ET')}")
    print(f"   Total active games:        {len(all_games)}")
    print(f"   Expired games removed:     {len(expired_ids)}")
    print(f"   Retiring soon:             {games_retiring}")
    print(f"   With EV calculated:        {games_with_ev}")
    print(f"   With thumbnail image:      {games_with_img}")


if __name__ == "__main__":
    run()
