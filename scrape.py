"""
FL Scratch Ranks — Scraper v1.0.6
====================================
Changelog:
  v1.0.6 - Add retirement date detection from list page
           (Checkpoint 18 confirmed: "Purchase by 8.24.26" format)
           19 games currently have retirement dates
         - Changed schedule to 7am Eastern (11:00 UTC)
         - EV change tracking from v1.0.5 carried forward

HOW TO RUN:
  python scrape.py
RUNTIME: approximately 10-12 minutes for all games.
"""

from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import re, json, os
from datetime import datetime

LIST_URL    = "https://floridalottery.com/games/scratch-offs"
DETAIL_URL  = "https://floridalottery.com/games/scratch-offs/view?id={}"
OUTPUT_FILE = "games.json"
BASE_URL    = "https://floridalottery.com"
VERSION     = "1.0.6"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)


def load_previous_data():
    """Load previous games.json to detect new games and EV changes."""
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


def get_games_from_list(page):
    """
    Visit list page, click View More until gone.
    Captures per game: price AND retirement date if present.
    Checkpoint 18 confirmed: retirement shows as 'Purchase by 8.24.26'
    right next to the game ID in the card text.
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

    for link in soup.find_all("a", href=True):
        href = link["href"]
        match = re.search(r"view\?id=(\d+)", href)
        if not match:
            continue
        game_id = match.group(1)
        if game_id in seen:
            continue
        seen.add(game_id)

        # Walk up to card container
        price = None
        retire_date = None
        card = link
        for _ in range(6):
            card = card.parent
            if card is None:
                break
            card_text = card.get_text(" ", strip=True)

            # Price
            if not price:
                pm = re.search(r"Price\s*\$(\d+)", card_text)
                if not pm:
                    pm = re.search(r"\$(\d+)\b", card_text)
                if pm:
                    price = int(pm.group(1))

            # Retirement date — confirmed format: "Purchase by 8.24.26"
            if not retire_date:
                rm = re.search(r"Purchase by\s*([\d.]+)", card_text, re.IGNORECASE)
                if rm:
                    retire_date = rm.group(1).strip()  # e.g. "8.24.26"

            if price and retire_date:
                break

        games[game_id] = {
            "id":         game_id,
            "price":      price,
            "retire_date": retire_date,
        }

    retiring = sum(1 for g in games.values() if g["retire_date"])
    with_price = sum(1 for g in games.values() if g["price"])
    print(f"  Clicked 'View More' {click_count} time(s).")
    print(f"  Found {len(games)} unique games.")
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

    # Thumbnail: match alt="Ticket" (Checkpoint 17 confirmed)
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


def run():
    build_time = datetime.now()
    print("=" * 60)
    print(f"FL Scratch Ranks — Scraper v{VERSION}")
    print(f"Build time: {build_time.strftime('%Y-%m-%d %H:%M:%S')}")
    print("=" * 60)

    previous_ids, previous_lookup = load_previous_data()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(user_agent=USER_AGENT)

        game_stubs = get_games_from_list(page)
        if not game_stubs:
            print("\nNo games found. Site may have changed.")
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

            print(f"  [{i}/{len(game_stubs)}] Game #{game_id}"
                  f"{'  NEW' if is_new else ''}"
                  f"{'  RETIRING '+stub['retire_date'] if stub['retire_date'] else ''}...",
                  end=" ", flush=True)

            detail = get_game_detail(page, game_id)
            if not detail:
                print("SKIPPED")
                continue

            price    = stub["price"]
            tiers    = detail["prize_tiers"]
            ev       = calculate_ev(price, detail["overall_odds"], tiers)
            top_tier = max(tiers, key=lambda t: t["prize_value"]) if tiers else None

            # EV change tracking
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
                "retire_date":          stub["retire_date"],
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
            print(f"{detail['name']} | ${price} | EV={ev}{dir_arrow} | "
                  f"{'IMG' if detail['thumbnail_url'] else 'NO IMG'} | "
                  f"{'Retires '+stub['retire_date'] if stub['retire_date'] else ''}")

            if i <= 3:
                print(f"    Odds: {detail['overall_odds_display']}")
                print(f"    Prize tiers: {len(tiers)}")
                if top_tier:
                    print(f"    Top: ${top_tier['prize_value']:,.0f} "
                          f"({top_tier['remaining']} of {top_tier['printed']} left)")
                if stub["retire_date"]:
                    print(f"    ⚠️  Retires: {stub['retire_date']}")
                print()

        browser.close()

    all_games.sort(
        key=lambda g: g["expected_value"] if g["expected_value"] is not None else -1,
        reverse=True
    )
    for i, g in enumerate(all_games, 1):
        g["rank"] = i

    output = {
        "version":              VERSION,
        "build_timestamp":      build_time.isoformat(),
        "last_updated":         build_time.isoformat(),
        "last_updated_display": build_time.strftime("%-m/%-d/%y %-I:%M%p").lower(),
        "total_active_games":   len(all_games),
        "new_games_count":      len(new_game_ids),
        "retiring_games_count": sum(1 for g in all_games if g["retire_date"]),
        "games":                all_games,
    }

    print(f"\n[Step 3] Saving {len(all_games)} games to {OUTPUT_FILE}...")
    with open(OUTPUT_FILE, "w") as f:
        json.dump(output, f, indent=2)

    games_with_ev      = sum(1 for g in all_games if g["expected_value"] is not None)
    games_with_img     = sum(1 for g in all_games if g["thumbnail_url"])
    games_new          = sum(1 for g in all_games if g["is_new"])
    games_retiring     = sum(1 for g in all_games if g["retire_date"])

    print(f"\nDone! v{VERSION} — {build_time.strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"   Total games:               {len(all_games)}")
    print(f"   New games this run:        {games_new}")
    print(f"   Retiring games:            {games_retiring}")
    print(f"   With expected value (EV):  {games_with_ev}")
    print(f"   With thumbnail image:      {games_with_img}")

    if games_with_img < len(all_games) * 0.9:
        print(f"\nWARNING: fewer than 90% of games have images.")
    else:
        print(f"\n   Open website to see updated data with retirement dates!")


if __name__ == "__main__":
    run()
