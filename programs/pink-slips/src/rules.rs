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
pub const BATTLE_SECONDS: i64 = 60;
pub const SETTLE_WINDOW: i64 = 15;
/// Market listings a player can have at once, and the allowed price in chips.
pub const MARKET_SLOTS: u8 = 4;
pub const MIN_PRICE: u64 = 20; // the smallest price with a fee of at least 1 chip
pub const MAX_PRICE: u64 = 1_000_000;

/// Pyth Lazer ids: BTC, ETH, SOL, BONK, DOGE, WIF, PEPE, JUP
pub const TOKENS: [u32; 8] = [1, 2, 6, 9, 13, 10, 4, 92];

/// Score bonus per rarity, in 1e-8 price change (10_000 = 1 basis point).
pub const RARITY_BONUS: [i64; 4] = [0, 10_000, 30_000, 60_000];

/// A uniform value below 200, so that `% 100` in `roll_card` is exact. A single
/// byte taken mod 100 would favour 0..=55 and skew the odds players are shown.
pub fn unbiased_roll(bytes: &[u8]) -> u8 {
    // All 31 bytes being 200 or more has a probability of about 4e-21.
    bytes.iter().copied().find(|b| *b < 200).unwrap_or(0)
}

/// (token index, rarity) from two independent random values.
pub fn roll_card(token_roll: u8, rarity_roll: u8) -> (u8, u8) {
    let rarity = match rarity_roll % 100 {
        0..=59 => 0,  // 60% common
        60..=84 => 1, // 25% rare
        85..=96 => 2, // 12% epic
        _ => 3,       // 3% legendary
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

    #[test]
    fn rarity_odds_match_what_players_are_told() {
        let mut n = [0u32; 4];
        for r in 0..100u8 {
            n[roll_card(0, r).1 as usize] += 1;
        }
        assert_eq!(n, [60, 25, 12, 3]);
    }

    #[test]
    fn a_random_byte_gives_exactly_the_shown_odds() {
        let mut n = [0u32; 4];
        for byte in 0..=255u8 {
            // Bytes of 200 and over are skipped in favour of the next one.
            if byte < 200 {
                n[roll_card(0, unbiased_roll(&[byte])).1 as usize] += 1;
            } else {
                assert_eq!(unbiased_roll(&[byte, 7]), 7);
            }
        }
        assert_eq!(n, [120, 50, 24, 6]); // 60 / 25 / 12 / 3 %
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
    fn rarity_breaks_a_flat_market() {
        assert!(score(5, 5, true, 3) > score(5, 5, true, 0));
    }
}
