//! Pure game rules, kept free of Solana types so they can be unit tested.

pub const LAMPORTS_PER_CHIP: u64 = 100_000; // 1 SOL = 10,000 chips
pub const USDT_UNITS_PER_CHIP: u64 = 10_000; // 1 USDT (6 decimals) = 100 chips
pub const SOL: usize = 0;
pub const USDT: usize = 1;
pub const PACK_PRICE: u64 = 100;
pub const TABLE_STAKES: [u64; 3] = [50, 200, 1_000]; // Bronze, Silver, Gold
pub const RAKE_BPS: u64 = 500; // 5% of the pot
pub const JACKPOT_SHARE_BPS: u64 = 8_000; // 80% of the rake
pub const JACKPOT_STREAK: u8 = 5;
/// Battles started before the slot-based timer used seconds. They still settle the old way.
pub const BATTLE_SECONDS: i64 = 60;
pub const SETTLE_WINDOW: i64 = 15;

/// A battle lasts this many rollup slots: 60 s at the roughly 10 ms slot time measured on devnet-as
/// (the slot time drifts, so it is about 56 to 63 s).
pub const BATTLE_SLOTS: u64 = 6_000;
/// A fair end price is a feed update written in the 30 slots (about 0.3 s) from the end slot.
/// The slowest feeds (BONK, DOGE, WIF, JUP) update about every 20 slots and never more than 22 slots apart,
/// so every window holds at least one update.
pub const FAIR_WINDOW_SLOTS: u64 = 30;
/// The crank fires from the end slot, every 3 slots, 13 times (it covers the window and then refunds).
pub const CRANK_INTERVAL_SLOTS: u64 = 3;
pub const CRANK_RUNS: u64 = 13;
/// The fuel account must keep this much beyond its own rent. A crank costs about 9,300 lamports.
pub const CRANK_RENT_RESERVE: u64 = 30_000;
/// `ends_at` with this bit set is the end slot. Without it, `ends_at` is unix seconds (a battle started before the upgrade).
pub const SLOT_DEADLINE: i64 = 1 << 62;

/// The Bot plays SOL tables up to Silver (200 chips). Per player: at most 6 battles and 600 chips staked in any 24 hours,
/// and 30 battles in total, so at most 6 of the Bot's cards and 600 of its chips are at risk per player per day.
pub const BOT_MAX_STAKE: u64 = 200;
pub const BOT_WINDOW_SECS: i64 = 86_400;
pub const BOT_DAY_BATTLES: u8 = 6;
pub const BOT_DAY_STAKE: u64 = 600;
pub const BOT_LIFETIME_BATTLES: u16 = 30;
/// A request nobody answered can be cancelled after this many slots (about 30 s).
pub const BOT_CANCEL_SLOTS: i64 = 3_000;

pub fn slot_deadline(end_slot: u64) -> i64 {
    SLOT_DEADLINE | end_slot as i64
}

pub fn deadline_slot(ends_at: i64) -> Option<u64> {
    (ends_at & SLOT_DEADLINE != 0).then(|| (ends_at & !SLOT_DEADLINE) as u64)
}

#[derive(Debug, PartialEq, Eq)]
pub enum Outcome {
    /// The timer is still running.
    TooEarly,
    /// The timer ended, but a feed has not published its first update since then.
    NoPriceYet,
    /// Both feeds have an update inside the window: score the battle.
    Score,
    /// The window closed without both prices: give both stakes and cards back.
    Refund,
}

/// Decides a battle from slots only, so it does not depend on who asks or on a clock they could pick.
/// `update_a` and `update_b` are the slots of the latest update of each side's price feed.
pub fn outcome(now: u64, end: u64, update_a: u64, update_b: u64) -> Outcome {
    if now < end {
        return Outcome::TooEarly;
    }
    let fair = |u: u64| u >= end && u < end + FAIR_WINDOW_SLOTS;
    if fair(update_a) && fair(update_b) {
        Outcome::Score
    } else if now >= end + FAIR_WINDOW_SLOTS {
        Outcome::Refund
    } else {
        Outcome::NoPriceYet
    }
}
/// Market listings a player can have at once, and the allowed price in chips.
pub const MARKET_SLOTS: u8 = 4;
pub const MIN_PRICE: u64 = 20; // the smallest price with a fee of at least 1 chip
pub const MAX_PRICE: u64 = 1_000_000;

/// Pyth Lazer ids: BTC, ETH, SOL, BONK, DOGE, WIF, PEPE, JUP
pub const TOKENS: [u32; 8] = [1, 2, 6, 9, 13, 10, 4, 92];

/// Score bonus per rarity, in 1e-8 price change (10_000 = 1 basis point).
pub const RARITY_BONUS: [i64; 4] = [0, 10_000, 30_000, 60_000];

/// Pack sizes: 100 to 10,000 chips in steps of 100. A pack in flight is stored as amount / 100 (1 to 100) in the
/// player's old `pack_pending` byte. 0 is "no pack" and 1 is exactly what the old `true` meant: a 100-chip pack.
pub const PACK_STEP: u64 = 100;
pub const PACK_MAX: u64 = 10_000;
/// The most chance a legendary can ever have, in basis points (10 %).
pub const LEGENDARY_CAP_BPS: i64 = 1_000;

/// Odds at the anchor sizes, in basis points of 10,000: common, rare, epic, legendary.
const ANCHORS: [(u64, [i64; 4]); 4] = [
    (100, [6_000, 2_500, 1_200, 300]),
    (500, [4_500, 3_000, 2_000, 500]),
    (2_000, [3_000, 3_400, 2_800, 800]),
    (10_000, [1_500, 3_500, 4_000, 1_000]),
];

/// Whether `amount` is a pack size the program sells.
pub fn valid_pack(amount: u64) -> bool {
    (PACK_STEP..=PACK_MAX).contains(&amount) && amount % PACK_STEP == 0
}

/// Chances in basis points [common, rare, epic, legendary] for a pack of `amount` chips: a straight line between the
/// nearest two anchors, whole numbers only, always adding to 10,000 and never giving a legendary above the cap.
pub fn pack_odds(amount: u64) -> [u16; 4] {
    let a = amount.clamp(PACK_STEP, PACK_MAX);
    let mut at = [0i64; 4];
    for w in ANCHORS.windows(2) {
        let ((x0, p), (x1, q)) = (w[0], w[1]);
        if a >= x0 && a <= x1 {
            for i in 0..4 {
                at[i] = p[i] + (q[i] - p[i]) * (a - x0) as i64 / (x1 - x0) as i64;
            }
            break;
        }
    }
    let legendary = at[3].min(LEGENDARY_CAP_BPS);
    let (rare, epic) = (at[1], at[2]);
    let common = 10_000 - rare - epic - legendary;
    [common as u16, rare as u16, epic as u16, legendary as u16]
}

/// A uniform value below 10,000 from the random bytes: two bytes at a time, skipping values of 60,000 and over
/// so that `% 10_000` is exact and the odds shown are the odds drawn.
pub fn unbiased_roll(bytes: &[u8]) -> u16 {
    // Every one of the 15 pairs being 60,000 or more has a probability of about 1e-17.
    bytes
        .chunks_exact(2)
        .map(|c| u16::from_le_bytes([c[0], c[1]]))
        .find(|v| *v < 60_000)
        .map(|v| v % 10_000)
        .unwrap_or(0)
}

/// (token index, rarity) from two independent random values, for a pack of `code * 100` chips.
pub fn roll_card(token_roll: u8, rarity_roll: u16, code: u8) -> (u8, u8) {
    let [common, rare, epic, _] = pack_odds(code as u64 * PACK_STEP);
    let r = rarity_roll % 10_000;
    let rarity = if r < common {
        0
    } else if r < common + rare {
        1
    } else if r < common + rare + epic {
        2
    } else {
        3
    };
    (token_roll % TOKENS.len() as u8, rarity)
}

/// Price move in the chosen direction, plus the card's rarity bonus.
pub fn score(start: i64, end: i64, up: bool, rarity: u8) -> i64 {
    let change = (end as i128 - start as i128) * 100_000_000 / start as i128;
    let signed = if up { change } else { -change };
    signed.clamp(i64::MIN as i128 / 2, i64::MAX as i128 / 2) as i64 + RARITY_BONUS[rarity as usize]
}

/// (winner payout, jackpot cut, house cut). The three always add up to the pot.
pub fn split_pot(stake: u64) -> (u64, u64, u64) {
    let pot = stake * 2;
    let rake = pot * RAKE_BPS / 10_000;
    let jackpot = rake * JACKPOT_SHARE_BPS / 10_000;
    (pot - rake, jackpot, rake - jackpot)
}

/// (seller payout, jackpot cut, house cut) for a market sale. Same fee and split
/// as the tables. The three always add up to the price.
pub fn split_sale(price: u64) -> (u64, u64, u64) {
    let fee = price * RAKE_BPS / 10_000;
    let jackpot = fee * JACKPOT_SHARE_BPS / 10_000;
    (price - fee, jackpot, fee - jackpot)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pot_is_never_created_or_lost() {
        for s in TABLE_STAKES {
            let (w, j, h) = split_pot(s);
            assert_eq!(w + j + h, s * 2);
        }
    }

    /// Counts every one of the 10,000 possible rolls.
    fn counts(code: u8) -> [u32; 4] {
        let mut n = [0u32; 4];
        for r in 0..10_000u16 {
            n[roll_card(0, r, code).1 as usize] += 1;
        }
        n
    }

    #[test]
    fn a_100_chip_pack_keeps_todays_odds() {
        assert_eq!(pack_odds(100), [6_000, 2_500, 1_200, 300]);
        assert_eq!(counts(1), [6_000, 2_500, 1_200, 300]);
    }

    #[test]
    fn quick_amounts_give_the_approved_odds() {
        assert_eq!(pack_odds(500), [4_500, 3_000, 2_000, 500]);
        assert_eq!(pack_odds(2_000), [3_000, 3_400, 2_800, 800]);
        assert_eq!(pack_odds(10_000), [1_500, 3_500, 4_000, 1_000]);
        assert_eq!(pack_odds(1_000), [4_001, 3_133, 2_266, 600]);
    }

    #[test]
    fn every_size_adds_to_100_percent_and_legendary_never_passes_the_cap() {
        let mut last = pack_odds(100);
        for amount in (100..=10_000).step_by(100) {
            let o = pack_odds(amount);
            assert_eq!(o.iter().map(|x| *x as u32).sum::<u32>(), 10_000, "{amount}");
            assert!(o[3] as i64 <= LEGENDARY_CAP_BPS, "{amount}");
            // more chips never make a common more likely, or a legendary less likely
            assert!(o[0] <= last[0] && o[3] >= last[3], "{amount}");
            let n = counts((amount / 100) as u8);
            assert_eq!(n, [o[0] as u32, o[1] as u32, o[2] as u32, o[3] as u32], "{amount}");
            last = o;
        }
    }

    #[test]
    fn a_random_value_gives_exactly_the_shown_odds() {
        // 60,000 possible values, 6 of each result of the roll: every outcome is hit evenly
        let mut hits = [0u32; 10_000];
        for v in 0..60_000u16 {
            hits[unbiased_roll(&v.to_le_bytes()) as usize] += 1;
        }
        assert!(hits.iter().all(|h| *h == 6));
        // a value of 60,000 or more is skipped in favour of the next pair
        let mut skip = 60_000u16.to_le_bytes().to_vec();
        skip.extend_from_slice(&1234u16.to_le_bytes());
        assert_eq!(unbiased_roll(&skip), 1234);
    }

    #[test]
    fn only_steps_of_100_from_100_to_10000_are_sold() {
        for bad in [0, 50, 99, 101, 150, 9_950, 10_100, 20_000, u64::MAX] {
            assert!(!valid_pack(bad), "{bad}");
        }
        for ok in [100, 200, 500, 2_000, 9_900, 10_000] {
            assert!(valid_pack(ok), "{ok}");
        }
    }

    #[test]
    fn a_sale_takes_five_percent_and_loses_nothing() {
        assert_eq!(split_sale(1_000), (950, 40, 10));
        for price in [MIN_PRICE, 21, 99, 101, 12_345, MAX_PRICE] {
            let (seller, jackpot, house) = split_sale(price);
            assert_eq!(seller + jackpot + house, price);
            assert!(jackpot + house >= 1);
        }
    }

    #[test]
    fn down_calls_win_when_price_falls() {
        assert!(score(100_000, 99_000, false, 0) > score(100_000, 99_000, true, 0));
    }

    #[test]
    fn slot_deadlines_do_not_look_like_unix_seconds() {
        let end = 1_352_900_000u64;
        assert_eq!(deadline_slot(slot_deadline(end)), Some(end));
        assert_eq!(deadline_slot(1_797_500_000), None); // a battle started before the upgrade
        assert_eq!(deadline_slot(0), None);
    }

    #[test]
    fn nobody_can_settle_before_the_end_slot() {
        assert_eq!(outcome(99, 100, 100, 100), Outcome::TooEarly);
    }

    #[test]
    fn the_price_is_the_first_update_window_whoever_asks() {
        // both feeds updated inside the window: score, at any moment of the window
        for now in 100..130 {
            assert_eq!(outcome(now, 100, 100.max(now - 2), 101), Outcome::Score);
        }
        // an update from before the end slot is not a fair price: wait for the next one
        assert_eq!(outcome(105, 100, 99, 104), Outcome::NoPriceYet);
        assert_eq!(outcome(100, 100, 100, 95), Outcome::NoPriceYet);
    }

    #[test]
    fn a_late_or_missing_price_refunds_instead_of_letting_anyone_choose() {
        // an update written after the window closed is not accepted
        assert_eq!(outcome(130, 100, 130, 130), Outcome::Refund);
        assert_eq!(outcome(500, 100, 499, 499), Outcome::Refund);
        // a feed that stopped updating
        assert_eq!(outcome(130, 100, 100, 90), Outcome::Refund);
        // the last slot of the window still scores
        assert_eq!(outcome(129, 100, 129, 129), Outcome::Score);
    }

    #[test]
    fn the_window_is_longer_than_the_slowest_feeds_gap() {
        // measured on devnet-as: the slowest feeds update at most 22 slots apart
        assert!(FAIR_WINDOW_SLOTS > 22);
        // the crank keeps firing until the window has closed, so it can refund
        assert!(CRANK_RUNS * CRANK_INTERVAL_SLOTS >= FAIR_WINDOW_SLOTS + CRANK_INTERVAL_SLOTS);
    }

    #[test]
    fn rarity_breaks_a_flat_market() {
        assert!(score(5, 5, true, 3) > score(5, 5, true, 0));
    }
}
