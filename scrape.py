"""
FL Scratch Ranks — Scraper v1.6.2
====================================
Changelog:
  v1.6.2 - Fix: running the scraper twice on the same day (e.g. a manual
           "Run workflow") wiped any EV arrow that was set earlier that
           day, because "0 days since the change" was treated as "no
           date". Arrows now persist correctly on same-day re-runs.
  v1.6.1 - Eastern time is now real America/New_York instead of a fixed
           UTC-4, so timestamps and the date boundary stay correct after
           clocks fall back on Nov 1 (and spring forward in March).
  v1.6.0 - Each game's EV up/down arrow now carries ev_change_reason, a
           short data-grounded explanation using the claims already in
           recent_prize_claims: names the specific prize claimed if the
           score dropped, or notes that ticket sales outpaced claims if
           it rose. No more unexplained arrows.
  v1.5.0 - Per-tier prize claim tracking. history.json now records
           every prize tier's remaining count each day (not just the
           top prize), keyed by RANK (position when sorted by value)
           rather than label text — confirmed against real data that
           ~6% of games have a tier's displayed label text corrected
           at some point (e.g. "$616,700" -> "$1,000,000" for the same
           tier, same remaining count before/after) which would have
           silently broken claim-tracking if keyed by label instead.
           Each active game now carries recent_prize_claims: a
           same-day-grouped log of which prize tiers were claimed and
           when, restricted to tiers worth $100+ to avoid burying
           genuine claims under constant small-prize turnover.
           Retroactively backfilled across all 55 days of mined git
           history, same as the top-prize tracking was.
  v1.4.0 - Real Stage 2: history.json now accumulates one entry per
           game per day (top_prize_remaining, total_tickets_remaining),
           appended forever rather than overwritten. From that, each
           active game gets last_top_prize_claim_date,
           tickets_sold_since_claim, and avg_daily_redemption_rate —
           the exact three stats the site's own "Coming soon" note had
           been promising. Backfilled retroactively by mining 49 days
           of prior git history for games.json (back to 2026-07-16),
           so this launches with real data on day one instead of
           starting from zero.
  v1.3.3 - The scraper was already parsing BOTH the sales-end date and
           the later redemption deadline from the games-ending page, but
           only ever kept the sales-end date — redeem_end was computed
           and then silently discarded every run. Now persisted as
           redeem_by on both active retiring games and archived ended
           games, and surfaced on the ended-games page ("sales ended X
           · redeemable until Y") and as a hover tooltip on the active
           retiring badge.
  v1.3.2 - The games-ending page paginates behind a "View More" button
           just like the main list page, but only the main list's
           scraper was clicking through it. The ending-games scraper
           read whatever loaded on first paint and stopped there, so
           any later-dated batch of expiring games past the first page
           was silently never seen at all — e.g. a batch of 19 games
           expiring months out. Extracted the click-through into a
           shared helper and now use it on both pages.
  v1.3.1 - Two bug fixes reported after v1.3.0 went live:
           1) New/Featured badge detection was a substring regex across
              the whole card's text, case-sensitive. That both (a) missed
              real "New" badges rendered as mixed-case "New" in the DOM
              with CSS text-transform:uppercase making them just *look*
              all-caps, and (b) false-matched the literal word "new"
              inside a game's own name (e.g. "Happy New Year 2026").
              Now matches an element whose ENTIRE own text is exactly
              "new"/"featured" (case-insensitive), not a substring.
           2) Ended-games archiving only triggered off the games-ending
              page's own date-parsed expired list, which depends on that
              page's text parsing succeeding. Now primarily triggers off
              a game simply disappearing from the active list at all
              (previous run had it, this run doesn't), which is the more
              reliable structural signal; the ending-page flag is kept
              as a secondary/backup signal.
  v1.3.0 - Ended-games history: when a tracked game disappears from the
           active list because it's expired, its last known snapshot
           (name, price, final EV, prize stats) is archived to
           ended-games.json with an ended_date, instead of just being
           dropped silently.
  v1.2.0 - EV up/down arrow now persists for EV_PERSIST_DAYS (14) after
           it's triggered, with the trigger date carried forward, instead
           of reverting to neutral on the very next run.
           "New" badge is now read directly off the Lottery's own site
           badge (site_new) instead of inferred from a one-run ID diff,
           so it lasts exactly as long as the official site shows it.
           Also captures the site's "Featured" badge (is_featured) for
           potential future use.
  v1.1.0 - Fix EV direction calculation (was missing/duplicated)
           Threshold: 0.001 (0.1 score point change shows arrow)
  v1.0.9 - Combined retirement dates: main list page (19 games)
           + games-ending page (remove expired games)
  v1.0.8 - Eastern time timestamp, last-day label, merge fix
"""

from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import re, json, os
from datetime import datetime, timezone, timedelta

LIST_URL    = "https://floridalottery.com/games/scratch-offs"
ENDING_URL  = "https://floridalottery.com/games/scratch-offs/games-ending"
DETAIL_URL  = "https://floridalottery.com/games/scratch-offs/view?id={}"
OUTPUT_FILE = "games.json"
ENDED_FILE  = "ended-games.json"
HISTORY_FILE = "history.json"
MIN_DAYS_FOR_RATE = 5  # need at least this many tracked days before the redemption-rate average is meaningful
BASE_URL    = "https://floridalottery.com"
VERSION     = "1.6.2"

# Real Eastern time, so timestamps and day boundaries stay correct when
# clocks fall back on Nov 1 (a fixed UTC-4 would be an hour off all winter).
# The GitHub runner (Ubuntu) ships the tz database; the fixed-offset
# fallback only exists so a machine without it still runs, not to be relied on.
try:
    from zoneinfo import ZoneInfo
    EASTERN = ZoneInfo("America/New_York")
except Exception:
    EASTERN = timezone(timedelta(hours=-4))
    print("WARNING: America/New_York tz data not found; using fixed UTC-4.")

# How long an EV up/down arrow keeps showing after it's triggered, even on
# runs where the score doesn't move again. v1.2.0.
EV_PERSIST_DAYS = 14


def days_since(date_str, today):
    if not date_str:
        return None
    try:
        d = datetime.strptime(date_str, "%Y-%m-%d").date()
        return (today - d).days
    except Exception:
        return None

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)


def load_previous_data():
    paths = [OUTPUT_FILE, "games.json", "../website/games.json"]
    for path in paths:
        if os.path.exists(path):
            try:
                with open(path) as f:
                    data = json.load(f)
                games = data.get("games", [])
                lookup = {
                    g["game_number"]: {
                        "ev":                    g.get("expected_value"),
                        "rank":                  g.get("rank"),
                        "last_change_direction": g.get("ev_direction"),
                        "last_change_date":      g.get("ev_change_date"),
                    }
                    for g in games
                }
                full = {g["game_number"]: g for g in games}
                ids = {g["game_number"] for g in games}
                print(f"  Loaded {len(ids)} existing game IDs from previous run.")
                return ids, lookup, full
            except Exception:
                pass
    print("  No previous games.json found.")
    return set(), {}, {}


def load_history():
    """The accumulating daily history log. Unlike games.json (overwritten
    every run) or ended-games.json (one snapshot per game), this is the
    real Stage 2 piece: one entry per game per day, appended forever,
    which last-claim-date / tickets-sold / redemption-rate all need and
    can't be derived from a single day-over-day diff."""
    if os.path.exists(HISTORY_FILE):
        try:
            with open(HISTORY_FILE) as f:
                return json.load(f)
        except Exception:
            pass
    return {}


def append_today_to_history(history, all_games, today_str):
    """Adds one entry per active game for today, skipping games that
    already have a same-day entry (so re-running the scraper twice in
    one day doesn't create duplicate/noisy data points).

    Tiers are keyed by RANK (position when sorted by prize_value, not
    by label text) — confirmed against real data that ~6% of games have
    a tier's displayed label text change at some point (e.g. a listed
    top prize corrected from "$616,700" to "$1,000,000" with the same
    remaining count before and after) even though it's the same tier.
    Keying by label would silently break claim-tracking across that
    boundary; rank doesn't, since relative value order doesn't change."""
    added = 0
    for g in all_games:
        key = str(g["game_number"])
        entries = history.setdefault(key, [])
        if entries and entries[-1]["date"] == today_str:
            continue  # already recorded today
        tiers = g.get("prize_tiers") or []
        total_remaining = sum(t.get("remaining", 0) or 0 for t in tiers)
        odds = g.get("overall_odds") or 0
        total_tickets = round(total_remaining * odds) if odds else None
        ranked = sorted(tiers, key=lambda t: t.get("prize_value", 0), reverse=True)
        tier_snapshot = {
            str(i): {"label": t.get("label"), "remaining": t.get("remaining"), "prize_value": t.get("prize_value")}
            for i, t in enumerate(ranked)
        }
        entries.append({
            "date": today_str,
            "top_prize_remaining": g.get("top_prize_remaining"),
            "top_prize_printed": g.get("top_prize_printed"),
            "total_tickets_remaining": total_tickets,
            "tiers": tier_snapshot,
        })
        added += 1
    print(f"  Appended today's entry for {added} games to history.json ({len(history)} games tracked total).")
    return history


def compute_tier_claims(entries, min_prize_value=100, max_events=15):
    """Builds a claim log across EVERY prize tier (not just the top
    one) by walking each tier's rank-keyed remaining-count series and
    recording every date it dropped. Restricted to tiers worth at
    least min_prize_value — the $2/$5 tiers turn over constantly and
    logging every one of those would bury the notable claims in noise
    rather than inform anything. Returns most-recent-first, capped at
    max_events so a single game's analysis panel doesn't turn into an
    unbounded list over time."""
    if not entries or len(entries) < 2:
        return []

    # Collect every rank key that ever appeared with a high-enough value
    ranks_seen = {}
    for e in entries:
        for rank, info in (e.get("tiers") or {}).items():
            pv = info.get("prize_value") or 0
            if pv >= min_prize_value:
                ranks_seen[rank] = max(ranks_seen.get(rank, 0), pv)

    events = []
    for rank in ranks_seen:
        prev = None
        for e in entries:
            info = (e.get("tiers") or {}).get(rank)
            if not info or info.get("remaining") is None:
                continue
            cur = info["remaining"]
            if prev is not None and cur < prev["remaining"]:
                events.append({
                    "date": e["date"],
                    "label": info.get("label"),
                    "prize_value": info.get("prize_value"),
                    "quantity_claimed": prev["remaining"] - cur,
                })
            prev = {"remaining": cur}

    events.sort(key=lambda ev: ev["date"], reverse=True)
    return events[:max_events]


def explain_ev_change(g):
    """Generates a short, data-grounded reason the EV score moved,
    using recent_prize_claims and ev_change_date (both already computed
    on this game) rather than leaving the up/down arrow unexplained.
    Returns None when there's nothing to say (no persisted direction)."""
    direction = g.get("ev_direction")
    change_date = g.get("ev_change_date")
    if not direction or not change_date:
        return None

    claims = g.get("recent_prize_claims") or []
    relevant = [c for c in claims if c["date"] >= change_date]

    if direction == "down":
        if relevant:
            top = max(relevant, key=lambda c: c.get("prize_value") or 0)
            extra = f" (plus {len(relevant)-1} other claim{'s' if len(relevant)-1 != 1 else ''})" if len(relevant) > 1 else ""
            return f"A {top['label']} prize was claimed{extra} since {change_date} — that pulled the score down."
        return f"Score dipped since {change_date}, though no single large claim stands out — likely several smaller claims adding up."
    else:
        if relevant:
            return f"Some prizes were claimed since {change_date}, but ticket sales outpaced it — the remaining pool still got relatively richer."
        return f"No notable prize claims since {change_date} — as tickets keep selling, the remaining prizes are split among fewer tickets, pushing the score up."


def compute_history_stats(entries, top_prize_printed):
    """Derives last-claim-date, tickets-sold-since-claim, and average
    daily redemption rate from a game's accumulated daily entries.
    Needs real history, not just yesterday-vs-today — that's the whole
    point of tracking it at all."""
    if not entries or len(entries) < 2:
        return {
            "last_top_prize_claim_date": None,
            "claimed_before_tracking": None,
            "tracking_started": entries[0]["date"] if entries else None,
            "tickets_sold_since_claim": None,
            "avg_daily_redemption_rate": None,
            "history_days_tracked": len(entries),
        }

    first_entry = entries[0]
    today_entry = entries[-1]

    claim_date = None
    for i in range(1, len(entries)):
        prev_r, cur_r = entries[i - 1]["top_prize_remaining"], entries[i]["top_prize_remaining"]
        if prev_r is not None and cur_r is not None and cur_r < prev_r:
            claim_date = entries[i]["date"]  # keeps overwriting -> ends as the MOST RECENT claim in window

    tickets_sold_since_claim = None
    if claim_date:
        claim_entry = next(e for e in entries if e["date"] == claim_date)
        if claim_entry["total_tickets_remaining"] is not None and today_entry["total_tickets_remaining"] is not None:
            tickets_sold_since_claim = claim_entry["total_tickets_remaining"] - today_entry["total_tickets_remaining"]

    claimed_before_tracking = False
    if claim_date is None and first_entry["top_prize_remaining"] is not None and top_prize_printed is not None:
        claimed_before_tracking = (top_prize_printed - first_entry["top_prize_remaining"]) > 0

    avg_rate = None
    if len(entries) >= MIN_DAYS_FOR_RATE:
        d0 = datetime.strptime(first_entry["date"], "%Y-%m-%d")
        d1 = datetime.strptime(today_entry["date"], "%Y-%m-%d")
        days_spanned = (d1 - d0).days
        if days_spanned > 0 and first_entry["total_tickets_remaining"] is not None and today_entry["total_tickets_remaining"] is not None:
            total_sold = first_entry["total_tickets_remaining"] - today_entry["total_tickets_remaining"]
            avg_rate = round(total_sold / days_spanned)

    return {
        "last_top_prize_claim_date": claim_date,
        "claimed_before_tracking": claimed_before_tracking,
        "tracking_started": first_entry["date"],
        "tickets_sold_since_claim": tickets_sold_since_claim,
        "avg_daily_redemption_rate": avg_rate,
        "history_days_tracked": len(entries),
    }


def save_history(history):
    with open(HISTORY_FILE, "w") as f:
        json.dump(history, f)
    print(f"  Saved history.json ({len(history)} games).")



    paths = [ENDED_FILE, "../website/ended-games.json"]
    for path in paths:
        if os.path.exists(path):
            try:
                with open(path) as f:
                    data = json.load(f)
                games = data.get("games", [])
                print(f"  Loaded {len(games)} existing ended-game records.")
                return games
            except Exception:
                pass
    print("  No previous ended-games.json found — starting fresh.")
    return []


def load_ended_archive():
    paths = [ENDED_FILE, "../website/ended-games.json"]
    for path in paths:
        if os.path.exists(path):
            try:
                with open(path) as f:
                    data = json.load(f)
                games = data.get("games", [])
                print(f"  Loaded {len(games)} existing ended-game records.")
                return games
            except Exception:
                pass
    print("  No previous ended-games.json found — starting fresh.")
    return []


def archive_ended_games(previous_ids, current_ids, previous_full, expired_ids_str, ending_data, build_time):
    """Any game we were tracking as active last run that is NOT in this
    run's active list gets its last known snapshot frozen into the
    ended-games archive, instead of silently vanishing from games.json.

    Primary signal: it simply disappeared from the active list
    (previous_ids - current_ids) — this is the reliable, structural
    signal and doesn't depend on the games-ending page's date text
    parsing correctly. The ending-page's own expired_ids is unioned in
    too, as a backup, in case a game is flagged expired there a day
    before it actually drops off the main list.

    ending_data (from get_ending_games) carries redeem_end — the later
    date through which an already-purchased ticket can still be
    redeemed for a prize. Games sell through purchase_end, but winners
    have until redeem_end to actually cash in — worth keeping both."""
    expired_ids = {int(x) for x in expired_ids_str}
    disappeared = previous_ids - current_ids
    already_ended = load_ended_archive()
    already_ids = {g["game_number"] for g in already_ended}

    newly_ended_ids = (disappeared | (previous_ids & expired_ids)) - already_ids
    if not newly_ended_ids:
        print("  No newly-ended games to archive.")
        return already_ended

    today_str = build_time.strftime("%Y-%m-%d")
    for gid in sorted(newly_ended_ids):
        snapshot = dict(previous_full.get(gid, {"game_number": gid}))
        snapshot["status"]     = "ended"
        snapshot["ended_date"] = today_str
        snapshot["redeem_by"]  = ending_data.get(str(gid), {}).get("redeem_end")
        already_ended.append(snapshot)
        print(f"  Archived ended game #{gid} — {snapshot.get('name', '?')}")

    already_ended.sort(key=lambda g: g.get("ended_date", ""), reverse=True)
    return already_ended


def save_ended_archive(ended_games, build_time):
    output = {
        "last_updated":         build_time.isoformat(),
        "last_updated_display": build_time.strftime("%-m.%-d.%y %-I%p").lower(),
        "total_ended_games":    len(ended_games),
        "games":                ended_games,
    }
    with open(ENDED_FILE, "w") as f:
        json.dump(output, f, indent=2)
    print(f"  Saved {len(ended_games)} total ended-game records to {ENDED_FILE}.")


def click_through_view_more(page, max_clicks=15):
    """Some listing pages on this site paginate behind a 'View More'
    button rather than showing everything at once. Click it repeatedly
    until it's gone (or we hit max_clicks), so page.inner_text()/
    page.content() afterward reflects the FULL list, not just the first
    batch. Used on both the main game list and the games-ending page —
    the latter was missing this entirely, which silently dropped any
    later-dated batch of expiring games past the first page."""
    click_count = 0
    for _ in range(max_clicks):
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
    return click_count


def get_ending_games(page):
    print("[Step 0] Loading games-ending page...")
    page.goto(ENDING_URL, wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(3000)
    clicks = click_through_view_more(page)
    if clicks:
        print(f"  Clicked 'View More' {clicks}x to load the full ending-games list.")
    text = page.inner_text("body")
    ending = {}
    row_pattern = re.compile(
        r"\(#(\d+)\)\s+([\w]+\s+\d+,\s+\d{4})\s+([\w]+\s+\d+,\s+\d{4})"
    )
    for m in row_pattern.finditer(text):
        ending[m.group(1)] = {"purchase_end": m.group(2).strip(), "redeem_end": m.group(3).strip()}

    today = datetime.now(EASTERN).date()
    expired = []
    for gid, info in ending.items():
        try:
            purchase_date = datetime.strptime(info["purchase_end"], "%B %d, %Y").date()
            if purchase_date < today:
                expired.append(gid)
        except Exception:
            pass

    print(f"  Found {len(ending)} games on ending page. Expired: {expired}")
    return ending, set(expired)


def get_games_from_list(page, expired_ids):
    print("[Step 1] Loading game list, capturing prices and retirement dates...")
    page.goto(LIST_URL, wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(3000)

    click_count = click_through_view_more(page)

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

        if game_id in expired_ids:
            skipped += 1
            continue

        price = None
        retire_date = None
        card = link
        for level in range(4):
            card = card.parent
            if card is None:
                break
            card_text = card.get_text(" ", strip=True)
            if not price:
                pm = re.search(r"Price\s*\$(\d+)", card_text)
                if pm:
                    price = int(pm.group(1))
            if not retire_date and game_id in card_text:
                rm = re.search(r"Purchase by\s*([\d.]+)", card_text, re.IGNORECASE)
                if rm:
                    retire_date = rm.group(1).strip()
            if price is not None:
                break

        # Site's own NEW / FEATURED badge — a separate, exact-text pass over
        # the same card boundary used for price above, so our flags last
        # exactly as long as the Lottery's own badges do. Matching on an
        # element whose ENTIRE own text is just "new"/"featured" (rather
        # than a substring search across the whole card's combined text)
        # avoids false hits from a game's own name containing that word —
        # e.g. "Happy New Year 2026" was tripping the old substring check —
        # and is case-insensitive so it still matches if the real badge
        # text is "New" in the DOM with CSS text-transform:uppercase making
        # it merely *look* like all-caps on the page.
        site_new = False
        site_featured = False
        if card is not None:
            for el in card.find_all(["span", "div", "p", "small", "b", "strong"]):
                own_text = el.get_text(strip=True).lower()
                if own_text == "new":
                    site_new = True
                elif own_text == "featured":
                    site_featured = True

        games[game_id] = {
            "id": game_id,
            "price": price,
            "retire_date": retire_date,
            "site_new": site_new,
            "site_featured": site_featured,
        }

    retiring = sum(1 for g in games.values() if g["retire_date"])
    print(f"  Clicked {click_count} times. Found {len(games)} games ({skipped} expired skipped). Retiring: {retiring}")
    return games


def get_game_detail(page, game_id):
    url = DETAIL_URL.format(game_id)
    try:
        page.goto(url, wait_until="commit", timeout=20000)
        page.wait_for_timeout(6000)
    except Exception as e:
        print(f"\n    Could not load: {e}")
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

    tier_pattern = re.compile(r"\$([\d,]+)\s+1-in-([\d,]+)\s+([\d,]+)\s+of\s+([\d,]+)")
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
        "name": name,
        "overall_odds": overall_odds,
        "overall_odds_display": overall_odds_display,
        "top_remaining_header": top_remaining_header,
        "prize_tiers": prize_tiers,
        "thumbnail_url": thumbnail_url,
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
    ev_dollars = sum(t["prize_value"] * (t["remaining"] / total_tickets) for t in prize_tiers)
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
    build_time = datetime.now(EASTERN)
    print("=" * 60)
    print(f"FL Scratch Ranks — Scraper v{VERSION}")
    print(f"Build time (Eastern): {build_time.strftime('%Y-%m-%d %I:%M %p %Z')}")
    print("=" * 60)

    previous_ids, previous_lookup, previous_full = load_previous_data()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(user_agent=USER_AGENT)

        ending_data, expired_ids = get_ending_games(page)
        game_stubs = get_games_from_list(page, expired_ids)

        if not game_stubs:
            print("\nNo games found.")
            browser.close()
            return

        current_ids  = {int(gid) for gid in game_stubs.keys()}

        print("\n[Step 1b] Checking for newly-ended games to archive...")
        ended_games = archive_ended_games(previous_ids, current_ids, previous_full, expired_ids, ending_data, build_time)
        save_ended_archive(ended_games, build_time)

        new_game_ids = current_ids - previous_ids
        if new_game_ids:
            print(f"\n  NEW game(s): {sorted(new_game_ids)}")
        else:
            print(f"\n  No new games since last run.")

        print(f"\n[Step 2] Fetching details for {len(game_stubs)} games...\n")

        all_games = []
        for i, game_id in enumerate(sorted(game_stubs.keys(), key=int), 1):
            stub   = game_stubs[game_id]
            is_new = int(game_id) in new_game_ids

            print(f"  [{i}/{len(game_stubs)}] Game #{game_id}{'  NEW' if is_new else ''}...", end=" ", flush=True)

            detail = get_game_detail(page, game_id)
            if not detail:
                print("SKIPPED")
                continue

            price    = stub["price"]
            tiers    = detail["prize_tiers"]
            ev       = calculate_ev(price, detail["overall_odds"], tiers)
            top_tier = max(tiers, key=lambda t: t["prize_value"]) if tiers else None

            # EV change tracking — v1.2.0
            # A fresh up/down arrow is triggered whenever the score moves by
            # more than the threshold. Once triggered, it keeps showing
            # (with the date it was triggered) for EV_PERSIST_DAYS even on
            # runs where the score holds steady, instead of reverting the
            # very next run.
            prev      = previous_lookup.get(int(game_id), {})
            prev_ev   = prev.get("ev")
            prev_dir  = prev.get("last_change_direction")
            prev_date = prev.get("last_change_date")
            today_str = build_time.strftime("%Y-%m-%d")

            ev_change = round(ev - prev_ev, 4) if (ev is not None and prev_ev is not None) else None
            # Days since the stored arrow was set. NOTE: 0 is a valid answer
            # (same-day re-run) and must not be treated like "no date".
            days_held = days_since(prev_date, build_time.date())

            if ev_change is not None and ev_change > 0.001:
                ev_direction, ev_change_date = "up", today_str
            elif ev_change is not None and ev_change < -0.001:
                ev_direction, ev_change_date = "down", today_str
            elif prev_dir in ("up", "down") and days_held is not None and days_held <= EV_PERSIST_DAYS:
                # No new move today — keep showing the still-recent one.
                ev_direction, ev_change_date = prev_dir, prev_date
            else:
                ev_direction, ev_change_date = None, None

            game = {
                "game_number":          int(game_id),
                "name":                 detail["name"],
                "ticket_price":         price,
                "overall_odds":         detail["overall_odds"],
                "overall_odds_display": detail["overall_odds_display"],
                "prize_tiers":          tiers,
                "thumbnail_url":        detail["thumbnail_url"],
                "status":               "active",
                "is_new":               stub.get("site_new", False),
                "is_featured":          stub.get("site_featured", False),
                "retire_date":          stub["retire_date"],
                "redeem_by":            ending_data.get(game_id, {}).get("redeem_end"),
                "expected_value":       ev,
                "ev_change":            ev_change,
                "ev_direction":         ev_direction,
                "ev_change_date":       ev_change_date,
                "health_label":         get_health_label(tiers),
                "top_prize_value":      top_tier["prize_value"]  if top_tier else None,
                "top_prize_remaining":  top_tier["remaining"]    if top_tier else (detail.get("top_remaining_header") or 0),
                "top_prize_printed":    top_tier["printed"]      if top_tier else 0,
            }

            all_games.append(game)
            dir_arrow = {"up": " ↑", "down": " ↓"}.get(ev_direction, "")
            print(f"{detail['name']} | ${price} | EV={ev}{dir_arrow} | {'IMG' if detail['thumbnail_url'] else 'NO IMG'}")

        browser.close()

    all_games.sort(key=lambda g: g["expected_value"] if g["expected_value"] is not None else -1, reverse=True)
    for i, g in enumerate(all_games, 1):
        g["rank"] = i

    print("\n[Step 3] Updating history.json and computing derived stats...")
    today_str = build_time.strftime("%Y-%m-%d")
    history = load_history()
    history = append_today_to_history(history, all_games, today_str)
    for g in all_games:
        g_entries = history.get(str(g["game_number"]), [])
        stats = compute_history_stats(g_entries, g.get("top_prize_printed"))
        g.update(stats)
        g["recent_prize_claims"] = compute_tier_claims(g_entries)
        g["ev_change_reason"] = explain_ev_change(g)
    save_history(history)

    mo   = build_time.month
    dy   = build_time.day
    yr   = str(build_time.year)[2:]
    hr   = build_time.strftime("%-I")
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
    print(f"   Retiring soon:             {games_retiring}")
    print(f"   With EV calculated:        {games_with_ev}")
    print(f"   With thumbnail image:      {games_with_img}")
    print(f"   Total ended (archived):    {len(ended_games)}")


if __name__ == "__main__":
    run()
