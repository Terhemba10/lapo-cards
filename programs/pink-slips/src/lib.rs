use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, MintTo, Token, TokenAccount, TransferChecked};
use ephemeral_rollups_sdk::{
    anchor::{commit, delegate, ephemeral, vrf, vrf_callback},
    cpi::DelegateConfig,
    crank::hydra::{ephemeral as hydra_cpi, find_ephemeral_crank_pda, CreateArgs},
    ephem::MagicIntentBundleBuilder,
    vrf::{
        instructions::{create_request_randomness_ix, RequestRandomnessParams},
        types::SerializableAccountMeta,
    },
};

use hydra_api::instruction::{SchedMeta, ScheduledIx};

pub mod rules;
use rules::*;

declare_id!("FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft");

pub const PLAYER_SEED: &[u8] = b"player";
pub const TABLE_SEED: &[u8] = b"table";
pub const HOUSE_SEED: &[u8] = b"house";
pub const VAULT_SEED: &[u8] = b"vault";
pub const CONFIG_SEED: &[u8] = b"config";
pub const FAUCET_SEED: &[u8] = b"faucet";
pub const LISTING_SEED: &[u8] = b"listing";
pub const FUEL_SEED: &[u8] = b"fuel";
pub const BOT_SEED: &[u8] = b"bot";
pub const BOTLOG_SEED: &[u8] = b"botlog";
/// MagicBlock's rollup crank program (Hydra), its rent vault and the magic program.
pub const HYDRA_PROGRAM: Pubkey = pubkey!("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
pub const HYDRA_VAULT: Pubkey = pubkey!("MagicVau1t999999999999999999999999999999999");
pub const MAGIC_PROGRAM: Pubkey = pubkey!("Magic11111111111111111111111111111111111111");
/// 100 test USDT (6 decimals) per faucet call.
pub const FAUCET_AMOUNT: u64 = 100_000_000;
pub const ORACLE_PROGRAM: Pubkey = pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
/// The devnet ER validator. Players may not pick another one: whoever validates
/// a delegated account can write its chip balance.
pub const ER_VALIDATOR: Pubkey = pubkey!("MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57");
pub const MAX_CARDS: usize = 16;

#[ephemeral]
#[program]
pub mod pink_slips {
    use super::*;

    // ---------- base layer ----------

    pub fn init_house(ctx: Context<InitHouse>) -> Result<()> {
        ctx.accounts.house.bump = ctx.bumps.house;
        ctx.accounts.config.usdt_mint = ctx.accounts.usdt_mint.key();
        ctx.accounts.config.admin = ctx.accounts.payer.key();
        // Keep the SOL vault rent-exempt, so small buys and a full cash-out cannot fail.
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.payer.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                },
            ),
            Rent::get()?.minimum_balance(0),
        )
    }

    /// Devnet only: mints worthless test USDT to the caller. The mint authority
    /// is this program's faucet PDA.
    pub fn usdt_faucet(ctx: Context<Faucet>) -> Result<()> {
        let bump = [ctx.bumps.faucet];
        let seeds: &[&[&[u8]]] = &[&[FAUCET_SEED, &bump]];
        token::mint_to(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                MintTo {
                    mint: ctx.accounts.usdt_mint.to_account_info(),
                    to: ctx.accounts.owner_usdt.to_account_info(),
                    authority: ctx.accounts.faucet.to_account_info(),
                },
            )
            .with_signer(seeds),
            FAUCET_AMOUNT,
        )
    }

    /// Creates the player and their table, with one free starter card.
    pub fn join_casino(ctx: Context<JoinCasino>) -> Result<()> {
        let p = &mut ctx.accounts.player;
        p.owner = ctx.accounts.owner.key();
        p.cards[0] = Card { token: 2, rarity: 0 }; // common SOL
        p.card_count = 1;
        ctx.accounts.table.creator = ctx.accounts.owner.key();
        Ok(())
    }

    /// Devnet SOL in, SOL chips out.
    pub fn buy_chips(ctx: Context<Cashier>, chips: u64) -> Result<()> {
        let lamports = chips.checked_mul(LAMPORTS_PER_CHIP).ok_or(GameError::Math)?;
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.owner.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                },
            ),
            lamports,
        )?;
        let p = &mut ctx.accounts.player;
        p.chips[SOL] = p.chips[SOL].checked_add(chips).ok_or(GameError::Math)?;
        Ok(())
    }

    /// Test USDT in, USDT chips out.
    pub fn buy_chips_usdt(ctx: Context<UsdtCashier>, chips: u64) -> Result<()> {
        let amount = chips.checked_mul(USDT_UNITS_PER_CHIP).ok_or(GameError::Math)?;
        token::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.owner_usdt.to_account_info(),
                    mint: ctx.accounts.usdt_mint.to_account_info(),
                    to: ctx.accounts.vault_usdt.to_account_info(),
                    authority: ctx.accounts.owner.to_account_info(),
                },
            ),
            amount,
            ctx.accounts.usdt_mint.decimals,
        )?;
        let p = &mut ctx.accounts.player;
        p.chips[USDT] = p.chips[USDT].checked_add(chips).ok_or(GameError::Math)?;
        Ok(())
    }

    /// USDT chips in, test USDT out.
    pub fn cash_out_usdt(ctx: Context<UsdtCashier>, chips: u64) -> Result<()> {
        ctx.accounts.player.spend(USDT as u8, chips)?;
        let amount = chips.checked_mul(USDT_UNITS_PER_CHIP).ok_or(GameError::Math)?;
        let bump = [ctx.bumps.vault];
        let seeds: &[&[&[u8]]] = &[&[VAULT_SEED, &bump]];
        token::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.vault_usdt.to_account_info(),
                    mint: ctx.accounts.usdt_mint.to_account_info(),
                    to: ctx.accounts.owner_usdt.to_account_info(),
                    authority: ctx.accounts.vault.to_account_info(),
                },
            )
            .with_signer(seeds),
            amount,
            ctx.accounts.usdt_mint.decimals,
        )
    }

    /// SOL chips in, devnet SOL out.
    pub fn cash_out(ctx: Context<Cashier>, chips: u64) -> Result<()> {
        ctx.accounts.player.spend(SOL as u8, chips)?;
        let lamports = chips.checked_mul(LAMPORTS_PER_CHIP).ok_or(GameError::Math)?;
        let bump = [ctx.bumps.vault];
        let seeds: &[&[&[u8]]] = &[&[VAULT_SEED, &bump]];
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.owner.to_account_info(),
                },
            )
            .with_signer(seeds),
            lamports,
        )
    }

    // ---------- moving between base layer and rollup ----------

    pub fn delegate_player(ctx: Context<DelegatePlayer>) -> Result<()> {
        ctx.accounts.delegate_player(
            &ctx.accounts.owner,
            &[PLAYER_SEED, ctx.accounts.owner.key().as_ref()],
            config(),
        )?;
        Ok(())
    }

    pub fn delegate_table(ctx: Context<DelegateTable>) -> Result<()> {
        ctx.accounts.delegate_table(
            &ctx.accounts.owner,
            &[TABLE_SEED, ctx.accounts.owner.key().as_ref()],
            config(),
        )?;
        Ok(())
    }

    /// Admin only.
    pub fn delegate_house(ctx: Context<DelegateHouse>) -> Result<()> {
        ctx.accounts
            .delegate_house(&ctx.accounts.payer, &[HOUSE_SEED], config())?;
        Ok(())
    }

    /// Leave the floor so chips can be bought or cashed out.
    pub fn leave_floor(ctx: Context<LeaveFloor>) -> Result<()> {
        require!(ctx.accounts.player.pack_pending == 0, GameError::PackPending);
        require!(ctx.accounts.table.status == Status::Empty, GameError::TableBusy);
        // A challenger who left mid-battle would make it impossible to settle.
        require!(ctx.accounts.player.escrowed == 0, GameError::CardInPlay);
        MagicIntentBundleBuilder::new(
            ctx.accounts.owner.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[
            ctx.accounts.player.to_account_info(),
            ctx.accounts.table.to_account_info(),
        ])
        .build_and_invoke()?;
        Ok(())
    }

    // ---------- card packs (VRF) ----------

    /// The chances the program gives a pack of `amount` chips, in basis points: common, rare, epic, legendary.
    /// The website asks this instead of keeping its own table. Takes no accounts and changes nothing.
    pub fn quote_pack(_ctx: Context<QuotePack>, amount: u64) -> Result<()> {
        require!(valid_pack(amount), GameError::BadPackSize);
        let o = pack_odds(amount);
        let mut out = Vec::with_capacity(8);
        for v in o {
            out.extend_from_slice(&v.to_le_bytes());
        }
        anchor_lang::solana_program::program::set_return_data(&out);
        Ok(())
    }

    /// Buys one pack for exactly `amount` chips (100 to 10,000, steps of 100). Anything else is refused, never rounded.
    pub fn open_pack(ctx: Context<OpenPack>, currency: u8, client_seed: u8, amount: u64) -> Result<()> {
        require!(valid_pack(amount), GameError::BadPackSize);
        let p = &mut ctx.accounts.player;
        require!(p.pack_pending == 0, GameError::PackPending);
        require!(p.has_room(), GameError::CollectionFull);
        p.spend(currency, amount)?;
        p.pack_pending = (amount / PACK_STEP) as u8;
        // Pack money goes to the jackpot, so the chips stay backed by the vault.
        ctx.accounts.house.jackpot[currency as usize] += amount;

        let ix = create_request_randomness_ix(RequestRandomnessParams {
            payer: ctx.accounts.payer.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: instruction::PackCallback::DISCRIMINATOR.to_vec(),
            caller_seed: [client_seed; 32],
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: ctx.accounts.player.key(),
                is_signer: false,
                is_writable: true,
            }]),
            ..Default::default()
        });
        ctx.accounts
            .invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
        Ok(())
    }

    pub fn pack_callback(ctx: Context<PackCallback>, randomness: [u8; 32]) -> Result<()> {
        let p = &mut ctx.accounts.player;
        require!(p.pack_pending != 0, GameError::NoPack);
        // 1 is a 100-chip pack, which is also what an old account's `true` means.
        let (token, rarity) = roll_card(randomness[0], unbiased_roll(&randomness[1..]), p.pack_pending);
        p.push(Card { token, rarity })?;
        p.pack_pending = 0;
        Ok(())
    }


    // ---------- the Bot ----------
    // The Bot is a player whose owner address is a PDA of this program, so no private key for it exists anywhere.
    // It never opens a table. A player asks it to take the seat at their own table, and its card and its up or
    // down call come from the VRF result, which does not exist yet when the player has already committed.

    /// Admin only, base layer. Creates the Bot's player account, stocks it with SOL chips (backed by the vault) and cards.
    pub fn init_bot(ctx: Context<InitBot>, chips: u64, cards: Vec<Card>) -> Result<()> {
        require!(cards.len() <= MAX_CARDS, GameError::CollectionFull);
        let lamports = chips.checked_mul(LAMPORTS_PER_CHIP).ok_or(GameError::Math)?;
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer { from: ctx.accounts.payer.to_account_info(), to: ctx.accounts.vault.to_account_info() },
            ),
            lamports,
        )?;
        let p = &mut ctx.accounts.bot_player;
        p.owner = ctx.accounts.bot.key();
        p.chips[SOL] = chips;
        for c in cards.iter() {
            p.push(*c)?;
        }
        Ok(())
    }

    /// Admin only.
    pub fn delegate_bot(ctx: Context<DelegateBot>) -> Result<()> {
        ctx.accounts
            .delegate_bot_player(&ctx.accounts.payer, &[PLAYER_SEED, ctx.accounts.bot.key().as_ref()], config())?;
        Ok(())
    }

    /// The player's record of battles against the Bot, which carries the per-player limits. Base layer.
    pub fn init_botlog(ctx: Context<InitBotLog>) -> Result<()> {
        ctx.accounts.botlog.owner = ctx.accounts.owner.key();
        Ok(())
    }

    pub fn delegate_botlog(ctx: Context<DelegateBotLog>) -> Result<()> {
        ctx.accounts
            .delegate_botlog(&ctx.accounts.owner, &[BOTLOG_SEED, ctx.accounts.owner.key().as_ref()], config())?;
        Ok(())
    }

    /// Ask the Bot to take the seat at your own waiting table. The table stays locked until the VRF result arrives.
    pub fn bot_challenge(ctx: Context<BotChallenge>, client_seed: u8) -> Result<()> {
        let t = &mut ctx.accounts.table;
        require!(t.status == Status::Waiting, GameError::TableBusy);
        require!(t.currency as usize == SOL, GameError::BotSolOnly);
        require!(t.stake <= BOT_MAX_STAKE, GameError::BotStake);
        let bot = &ctx.accounts.bot_player;
        require!(bot.chips[SOL] >= t.stake && bot.card_count > 0, GameError::BotBusy);
        let clock = Clock::get()?;
        let l = &mut ctx.accounts.botlog;
        if clock.unix_timestamp - l.window_start >= BOT_WINDOW_SECS {
            l.window_start = clock.unix_timestamp;
            l.battles = 0;
            l.staked = 0;
        }
        require!(l.battles < BOT_DAY_BATTLES, GameError::BotLimit);
        require!(l.staked + t.stake <= BOT_DAY_STAKE, GameError::BotLimit);
        require!(l.total < BOT_LIFETIME_BATTLES, GameError::BotLimit);
        l.battles += 1;
        l.staked += t.stake;
        l.total += 1;
        t.status = Status::BotPending;
        // The request slot is kept so a lost result can be cancelled later.
        t.ends_at = clock.slot as i64;

        let mut metas = vec![
            SerializableAccountMeta { pubkey: ctx.accounts.table.key(), is_signer: false, is_writable: true },
            SerializableAccountMeta { pubkey: ctx.accounts.bot_player.key(), is_signer: false, is_writable: true },
        ];
        for token in 0..TOKENS.len() as u8 {
            metas.push(SerializableAccountMeta { pubkey: feed_address(token), is_signer: false, is_writable: false });
        }
        let ix = create_request_randomness_ix(RequestRandomnessParams {
            payer: ctx.accounts.payer.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: instruction::BotCallback::DISCRIMINATOR.to_vec(),
            caller_seed: [client_seed; 32],
            accounts_metas: Some(metas),
            ..Default::default()
        });
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
        Ok(())
    }

    /// Called by the VRF program. The random result picks the Bot's card from its collection and its direction,
    /// then the battle starts, with both start prices read in this same transaction.
    pub fn bot_callback(ctx: Context<BotCallback>, randomness: [u8; 32]) -> Result<()> {
        let a = ctx.accounts;
        let t = &mut a.table;
        require!(t.status == Status::BotPending, GameError::NotPending);
        let bot_key = bot_key();
        let (expected, _) = Pubkey::find_program_address(&[PLAYER_SEED, bot_key.as_ref()], &ID);
        require_keys_eq!(a.bot_player.key(), expected, GameError::BadPlayer);
        let bot = &mut a.bot_player;
        require!(bot.card_count > 0, GameError::BotBusy);
        let pick = u32::from_le_bytes(randomness[2..6].try_into().unwrap()) % bot.card_count as u32;
        t.up_b = randomness[1] & 1 == 1;
        bot.spend(t.currency, t.stake)?;
        t.card_b = bot.take(pick as u8)?;
        t.challenger = bot_key;
        let feeds = [&a.feed0, &a.feed1, &a.feed2, &a.feed3, &a.feed4, &a.feed5, &a.feed6, &a.feed7];
        let clock = Clock::get()?;
        let now = clock.unix_timestamp;
        t.start_a = read_price(feeds[t.card_a.token as usize], t.card_a.token, now)?;
        t.start_b = read_price(feeds[t.card_b.token as usize], t.card_b.token, now)?;
        t.ends_at = slot_deadline(clock.slot + BATTLE_SLOTS);
        t.status = Status::Live;
        Ok(())
    }

    /// If the random result has not arrived after 30 seconds, take the table back and the player's count.
    pub fn bot_cancel(ctx: Context<BotCancel>) -> Result<()> {
        let t = &mut ctx.accounts.table;
        require!(t.status == Status::BotPending, GameError::NotPending);
        let clock = Clock::get()?;
        require!(clock.slot as i64 >= t.ends_at + BOT_CANCEL_SLOTS, GameError::TooEarly);
        let l = &mut ctx.accounts.botlog;
        l.battles = l.battles.saturating_sub(1);
        l.staked = l.staked.saturating_sub(t.stake);
        l.total = l.total.saturating_sub(1);
        t.status = Status::Waiting;
        Ok(())
    }

    // ---------- battles ----------

    /// Sit down: put up a card, a direction and the table's chip stake.
    pub fn open_table(
        ctx: Context<OpenTable>,
        currency: u8,
        tier: u8,
        card: u8,
        up: bool,
    ) -> Result<()> {
        let stake = *TABLE_STAKES.get(tier as usize).ok_or(GameError::BadTable)?;
        let t = &mut ctx.accounts.table;
        require!(t.status == Status::Empty, GameError::TableBusy);
        let p = &mut ctx.accounts.player;
        p.spend(currency, stake)?;
        t.currency = currency;
        t.card_a = p.take(card)?;
        t.up_a = up;
        t.stake = stake;
        t.status = Status::Waiting;
        Ok(())
    }

    pub fn close_table(ctx: Context<OpenTable>) -> Result<()> {
        let t = &mut ctx.accounts.table;
        require!(t.status == Status::Waiting, GameError::TableBusy);
        let p = &mut ctx.accounts.player;
        p.chips[t.currency as usize] += t.stake;
        p.give_back(t.card_a)?;
        t.status = Status::Empty;
        Ok(())
    }

    /// Challenge an open table. Both start prices are recorded now.
    pub fn challenge(ctx: Context<Challenge>, card: u8, up: bool) -> Result<()> {
        let t = &mut ctx.accounts.table;
        require!(t.status == Status::Waiting, GameError::TableBusy);
        require_keys_neq!(t.creator, ctx.accounts.owner.key(), GameError::OwnTable);
        let p = &mut ctx.accounts.player;
        p.spend(t.currency, t.stake)?;
        t.card_b = p.take(card)?;
        t.up_b = up;
        t.challenger = ctx.accounts.owner.key();
        let clock = Clock::get()?;
        let now = clock.unix_timestamp;
        t.start_a = read_price(&ctx.accounts.feed_a, t.card_a.token, now)?;
        t.start_b = read_price(&ctx.accounts.feed_b, t.card_b.token, now)?;
        // The timer is counted in rollup slots, so the end price can be fixed to the slot the battle ends in.
        t.ends_at = slot_deadline(clock.slot + BATTLE_SLOTS);
        t.status = Status::Live;
        Ok(())
    }

    /// Anyone may settle once the timer ends. The end price is a feed update written in the
    /// 30 slots after the end slot, so it does not depend on who settles or when. If no such
    /// update is there when the window closes, both sides are refunded.
    pub fn settle(ctx: Context<Settle>) -> Result<()> {
        let s = ctx.accounts;
        settle_inner(&mut s.table, &mut s.player_a, &mut s.player_b, &mut s.house, &s.feed_a, &s.feed_b, true)
    }

    /// The same as `settle`, run by MagicBlock's crank. Where `settle` would fail because it is too early
    /// or the first price has not arrived yet, this does nothing, so that the crank can try again.
    pub fn crank_settle(ctx: Context<CrankSettle>) -> Result<()> {
        let s = ctx.accounts;
        // The crank keeps firing after the battle is over, when the table no longer names a challenger.
        if s.table.status != Status::Live {
            return Ok(());
        }
        let (expected, _) = Pubkey::find_program_address(&[PLAYER_SEED, s.table.challenger.as_ref()], &ID);
        require_keys_eq!(s.player_b.key(), expected, GameError::BadPlayer);
        settle_inner(&mut s.table, &mut s.player_a, &mut s.player_b, &mut s.house, &s.feed_a, &s.feed_b, false)
    }

    /// Anyone may schedule the crank that settles a live battle at its end slot. It is a separate
    /// step from `challenge` on purpose: a failing call to the crank program cannot be caught in
    /// Solana, so it would take the challenge down with it. Without a crank the battle can still be
    /// settled by hand, or is refunded.
    pub fn schedule_settle(ctx: Context<ScheduleSettle>) -> Result<()> {
        let t = &ctx.accounts.table;
        require!(t.status == Status::Live, GameError::NotLive);
        let end = deadline_slot(t.ends_at).ok_or(GameError::OldBattle)?;
        let slot = Clock::get()?.slot;
        require!(slot < end, GameError::TooLate);
        // These checks stand in for a failure inside the crank program, which would abort the transaction.
        require_keys_eq!(ctx.accounts.feed_a.key(), feed_address(t.card_a.token), GameError::BadFeed);
        require_keys_eq!(ctx.accounts.feed_b.key(), feed_address(t.card_b.token), GameError::BadFeed);
        let fuel_info = ctx.accounts.fuel.to_account_info();
        let rent_floor = Rent::get()?.minimum_balance(fuel_info.data_len());
        require!(fuel_info.lamports() >= rent_floor + CRANK_RENT_RESERVE, GameError::FuelLow);
        let fuel_key = fuel_info.key();
        // One crank per battle: the table owner's key with the end slot mixed into its first 8 bytes.
        let mut seed = t.creator.to_bytes();
        for (i, byte) in end.to_le_bytes().iter().enumerate() {
            seed[i] ^= byte;
        }
        let (expected, _) = find_ephemeral_crank_pda(&fuel_key.to_bytes(), &seed);
        require_keys_eq!(ctx.accounts.crank.key(), Pubkey::new_from_array(expected.to_bytes()), GameError::BadCrank);

        let data = anchor_lang::InstructionData::data(&crate::instruction::CrankSettle {});
        let metas = [
            SchedMeta::writable(t.key().to_bytes()),
            SchedMeta::writable(ctx.accounts.player_a.key().to_bytes()),
            SchedMeta::writable(ctx.accounts.player_b.key().to_bytes()),
            SchedMeta::writable(ctx.accounts.house.key().to_bytes()),
            SchedMeta::readonly(ctx.accounts.feed_a.key().to_bytes()),
            SchedMeta::readonly(ctx.accounts.feed_b.key().to_bytes()),
        ];
        let scheduled = [ScheduledIx { program_id: crate::ID.to_bytes(), metas: &metas, data: &data }];
        let args = CreateArgs {
            seed,
            authority: fuel_key.to_bytes(), // only this program can cancel it
            start_slot: end,
            interval_slots: CRANK_INTERVAL_SLOTS,
            remaining: CRANK_RUNS,
            priority_tip: 0,
            cu_limit: 0,
            scheduled: &scheduled,
        };
        let bump = [ctx.accounts.fuel.bump];
        let seeds: &[&[u8]] = &[FUEL_SEED, &bump];
        hydra_cpi::create(
            &fuel_info,
            &ctx.accounts.crank.to_account_info(),
            &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.magic_program.to_account_info(),
            &args,
            &[seeds],
        )?;
        Ok(())
    }

    /// Admin only, base layer: the account that pays the rent of the cranks (about 0.0000093 SOL each).
    pub fn init_fuel(ctx: Context<InitFuel>, lamports: u64) -> Result<()> {
        ctx.accounts.fuel.bump = ctx.bumps.fuel;
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.payer.to_account_info(),
                    to: ctx.accounts.fuel.to_account_info(),
                },
            ),
            lamports,
        )
    }

    /// Admin only.
    pub fn delegate_fuel(ctx: Context<DelegateFuel>) -> Result<()> {
        ctx.accounts
            .delegate_fuel(&ctx.accounts.payer, &[FUEL_SEED], config())?;
        Ok(())
    }

    // ---------- card market ----------

    /// Creates one of the player's listing slots, on the base layer.
    pub fn create_listing(ctx: Context<CreateListing>, slot: u8) -> Result<()> {
        require!(slot < MARKET_SLOTS, GameError::BadSlot);
        let l = &mut ctx.accounts.listing;
        l.seller = ctx.accounts.owner.key();
        l.slot = slot;
        Ok(())
    }

    pub fn delegate_listing(ctx: Context<DelegateListing>, slot: u8) -> Result<()> {
        ctx.accounts.delegate_listing(
            &ctx.accounts.owner,
            &[LISTING_SEED, ctx.accounts.owner.key().as_ref(), &[slot]],
            config(),
        )?;
        Ok(())
    }

    /// The card leaves the collection while listed, so it cannot also be staked.
    /// A staked card has already left it, so it cannot be listed.
    pub fn list_card(ctx: Context<ManageListing>, _slot: u8, card: u8, currency: u8, price: u64) -> Result<()> {
        require!((currency as usize) < 2, GameError::BadCurrency);
        require!((MIN_PRICE..=MAX_PRICE).contains(&price), GameError::BadPrice);
        let l = &mut ctx.accounts.listing;
        require!(!l.active, GameError::AlreadyListed);
        l.card = ctx.accounts.player.take(card)?;
        l.currency = currency;
        l.price = price;
        l.active = true;
        Ok(())
    }

    pub fn cancel_listing(ctx: Context<ManageListing>, _slot: u8) -> Result<()> {
        let l = &mut ctx.accounts.listing;
        require!(l.active, GameError::NotListed);
        ctx.accounts.player.give_back(l.card)?;
        l.active = false;
        Ok(())
    }

    /// The buyer states what they saw. If the listing differs in any way, nothing
    /// is paid. A second buyer of the same listing finds it no longer active.
    pub fn buy_card(ctx: Context<BuyCard>, price: u64, currency: u8, token: u8, rarity: u8) -> Result<()> {
        let l = &mut ctx.accounts.listing;
        require!(l.active, GameError::NotListed);
        require_keys_neq!(l.seller, ctx.accounts.owner.key(), GameError::OwnListing);
        require!(
            l.price == price && l.currency == currency && l.card.token == token && l.card.rarity == rarity,
            GameError::PriceChanged
        );
        let buyer = &mut ctx.accounts.player;
        require!(buyer.has_room(), GameError::CollectionFull);
        buyer.spend(currency, price)?;
        buyer.push(l.card)?;

        let (payout, jackpot_cut, house_cut) = split_sale(price);
        let c = currency as usize;
        let seller = &mut ctx.accounts.seller_player;
        seller.escrowed -= 1;
        seller.chips[c] += payout;
        ctx.accounts.house.jackpot[c] += jackpot_cut;
        ctx.accounts.house.fees[c] += house_cut;
        l.active = false;
        Ok(())
    }
}

fn config() -> DelegateConfig {
    DelegateConfig {
        validator: Some(ER_VALIDATOR),
        ..Default::default()
    }
}

/// The Bot's owner address: a PDA of this program, so it has no private key.
pub fn bot_key() -> Pubkey {
    Pubkey::find_program_address(&[BOT_SEED], &ID).0
}

fn feed_address(token: u8) -> Pubkey {
    let id = TOKENS[token as usize].to_string();
    Pubkey::find_program_address(&[b"price_feed", b"pyth-lazer", id.as_bytes()], &ORACLE_PROGRAM).0
}

/// A feed's latest price and the rollup slot it was written in (the feed stores it at byte 125).
fn read_feed(feed: &UncheckedAccount, token: u8) -> Result<(i64, u64)> {
    require_keys_eq!(feed.key(), feed_address(token), GameError::BadFeed);
    let data = feed.try_borrow_data()?;
    require!(data.len() >= 133, GameError::BadFeed);
    let price = i64::from_le_bytes(data[73..81].try_into().unwrap());
    let slot = u64::from_le_bytes(data[125..133].try_into().unwrap());
    require!(price > 0, GameError::StalePrice);
    Ok((price, slot))
}

fn settle_inner(
    t: &mut Table,
    a: &mut Player,
    b: &mut Player,
    house: &mut House,
    feed_a: &UncheckedAccount,
    feed_b: &UncheckedAccount,
    strict: bool,
) -> Result<()> {
    // The crank keeps firing after the battle is settled, and then there is nothing to do.
    if t.status != Status::Live {
        return if strict { err!(GameError::NotLive) } else { Ok(()) };
    }
    let clock = Clock::get()?;
    let (sa, sb) = match deadline_slot(t.ends_at) {
        // A battle that started before the slot timer existed: the old seconds rule.
        None => {
            if !strict {
                return Ok(());
            }
            let now = clock.unix_timestamp;
            require!(now >= t.ends_at, GameError::TooEarly);
            if now > t.ends_at + SETTLE_WINDOW {
                (0, 0)
            } else {
                let end_a = read_price(feed_a, t.card_a.token, now)?;
                let end_b = read_price(feed_b, t.card_b.token, now)?;
                (
                    score(t.start_a, end_a, t.up_a, t.card_a.rarity),
                    score(t.start_b, end_b, t.up_b, t.card_b.rarity),
                )
            }
        }
        Some(end) => {
            let (end_a, slot_a) = read_feed(feed_a, t.card_a.token)?;
            let (end_b, slot_b) = read_feed(feed_b, t.card_b.token)?;
            match outcome(clock.slot, end, slot_a, slot_b) {
                Outcome::TooEarly => return if strict { err!(GameError::TooEarly) } else { Ok(()) },
                Outcome::NoPriceYet => return if strict { err!(GameError::NoFairPrice) } else { Ok(()) },
                Outcome::Refund => (0, 0),
                Outcome::Score => (
                    score(t.start_a, end_a, t.up_a, t.card_a.rarity),
                    score(t.start_b, end_b, t.up_b, t.card_b.rarity),
                ),
            }
        }
    };
    finish_battle(t, a, b, house, sa, sb)
}

/// Pays out a scored battle, or gives everything back when the scores are equal.
fn finish_battle(
    t: &mut Table,
    a: &mut Player,
    b: &mut Player,
    house: &mut House,
    sa: i64,
    sb: i64,
) -> Result<()> {
    let c = t.currency as usize;
    if sa == sb {
        a.chips[c] += t.stake;
        b.chips[c] += t.stake;
        a.give_back(t.card_a)?;
        b.give_back(t.card_b)?;
    } else {
        let vs_bot = t.challenger == bot_key();
        let (w, l) = if sa > sb { (a, b) } else { (b, a) };
        let (payout, jackpot_cut, house_cut) = split_pot(t.stake);
        // A battle against the Bot never feeds or wins the jackpot, and does not count towards streaks or records.
        if vs_bot {
            house.fees[c] += jackpot_cut + house_cut;
        } else {
            house.jackpot[c] += jackpot_cut;
            house.fees[c] += house_cut;
        }
        w.chips[c] += payout;
        // Winner keeps both cards. A full collection leaves the extra card behind.
        let own = if sa > sb { t.card_a } else { t.card_b };
        let prize = if sa > sb { t.card_b } else { t.card_a };
        w.give_back(own)?;
        l.escrowed -= 1;
        if w.has_room() {
            w.push(prize)?;
        }
        if vs_bot {
            t.status = Status::Empty;
            t.challenger = Pubkey::default();
            return Ok(());
        }
        w.wins += 1;
        w.streak += 1;
        l.streak = 0;
        l.losses += 1;
        if w.streak >= JACKPOT_STREAK {
            w.chips[c] += house.jackpot[c];
            house.jackpot[c] = 0;
            w.streak = 0;
        }
    }
    t.status = Status::Empty;
    t.challenger = Pubkey::default();
    Ok(())
}

/// Reads a MagicBlock oracle feed, checking it is the feed for this token.
fn read_price(feed: &UncheckedAccount, token: u8, now: i64) -> Result<i64> {
    require_keys_eq!(feed.key(), feed_address(token), GameError::BadFeed);
    let data = feed.try_borrow_data()?;
    require!(data.len() >= 101, GameError::BadFeed);
    let price = i64::from_le_bytes(data[73..81].try_into().unwrap());
    let published = i64::from_le_bytes(data[93..101].try_into().unwrap());
    require!(price > 0 && now - published <= 30, GameError::StalePrice);
    Ok(price)
}

// ---------- accounts ----------

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct Card {
    pub token: u8,
    pub rarity: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Player {
    pub owner: Pubkey,
    /// Chips bought with SOL and with USDT are never mixed.
    pub chips: [u64; 2],
    pub escrowed: u8,
    pub wins: u32,
    pub losses: u32,
    pub streak: u8,
    /// 0 none; otherwise the pack's price in chips divided by 100. An old `true` (1) is a 100-chip pack.
    pub pack_pending: u8,
    pub card_count: u8,
    pub cards: [Card; MAX_CARDS],
}

impl Player {
    fn spend(&mut self, currency: u8, amount: u64) -> Result<()> {
        let c = self.chips.get_mut(currency as usize).ok_or(GameError::BadCurrency)?;
        *c = c.checked_sub(amount).ok_or(GameError::NotEnoughChips)?;
        Ok(())
    }
    /// Space is reserved for staked cards so they can always come back, and for a
    /// pack still being drawn so its callback cannot fail.
    fn has_room(&self) -> bool {
        ((self.card_count + self.escrowed + (self.pack_pending != 0) as u8) as usize) < MAX_CARDS
    }
    fn give_back(&mut self, c: Card) -> Result<()> {
        self.escrowed -= 1;
        self.push(c)
    }
    fn push(&mut self, c: Card) -> Result<()> {
        let n = self.card_count as usize;
        require!(n < MAX_CARDS, GameError::CollectionFull);
        self.cards[n] = c;
        self.card_count += 1;
        Ok(())
    }
    fn take(&mut self, i: u8) -> Result<Card> {
        require!(i < self.card_count, GameError::NoCard);
        let c = self.cards[i as usize];
        self.card_count -= 1;
        self.cards[i as usize] = self.cards[self.card_count as usize];
        self.escrowed += 1;
        Ok(c)
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Default, InitSpace)]
pub enum Status {
    #[default]
    Empty,
    Waiting,
    Live,
    /// The player asked the Bot to take the seat and the random result has not arrived yet.
    BotPending,
}

#[account]
#[derive(InitSpace)]
pub struct Table {
    pub creator: Pubkey,
    pub challenger: Pubkey,
    pub stake: u64,
    pub currency: u8,
    pub status: Status,
    pub card_a: Card,
    pub card_b: Card,
    pub up_a: bool,
    pub up_b: bool,
    pub start_a: i64,
    pub start_b: i64,
    /// The end slot with `SLOT_DEADLINE` set, or unix seconds for a battle that started before the slot timer.
    pub ends_at: i64,
}

#[account]
#[derive(InitSpace)]
pub struct House {
    pub jackpot: [u64; 2],
    pub fees: [u64; 2],
    pub bump: u8,
}

/// Stays on the base layer (the House is delegated to the rollup).
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub usdt_mint: Pubkey,
    pub admin: Pubkey,
}


#[account]
#[derive(InitSpace)]
pub struct BotLog {
    pub owner: Pubkey,
    pub window_start: i64,
    pub battles: u8,
    pub staked: u64,
    pub total: u16,
}

#[derive(Accounts)]
pub struct InitBot<'info> {
    #[account(mut, address = config.admin @ GameError::NotAdmin)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    /// CHECK: the Bot's owner address, a PDA with no private key
    #[account(seeds = [BOT_SEED], bump)]
    pub bot: UncheckedAccount<'info>,
    #[account(init, payer = payer, space = 8 + Player::INIT_SPACE, seeds = [PLAYER_SEED, bot.key().as_ref()], bump)]
    pub bot_player: Account<'info, Player>,
    #[account(mut, seeds = [VAULT_SEED], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateBot<'info> {
    #[account(mut, address = config.admin @ GameError::NotAdmin)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    /// CHECK: the Bot's owner address
    #[account(seeds = [BOT_SEED], bump)]
    pub bot: UncheckedAccount<'info>,
    /// CHECK: seeds checked
    #[account(mut, del, seeds = [PLAYER_SEED, bot.key().as_ref()], bump)]
    pub bot_player: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct InitBotLog<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(init, payer = owner, space = 8 + BotLog::INIT_SPACE, seeds = [BOTLOG_SEED, owner.key().as_ref()], bump)]
    pub botlog: Account<'info, BotLog>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateBotLog<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    /// CHECK: seeds checked
    #[account(mut, del, seeds = [BOTLOG_SEED, owner.key().as_ref()], bump)]
    pub botlog: UncheckedAccount<'info>,
}

#[vrf]
#[derive(Accounts)]
pub struct BotChallenge<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, payer.key().as_ref()], bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [BOTLOG_SEED, payer.key().as_ref()], bump)]
    pub botlog: Account<'info, BotLog>,
    #[account(seeds = [PLAYER_SEED, bot.key().as_ref()], bump)]
    pub bot_player: Account<'info, Player>,
    /// CHECK: the Bot's owner address
    #[account(seeds = [BOT_SEED], bump)]
    pub bot: UncheckedAccount<'info>,
    /// CHECK: validated by the VRF program
    #[account(mut)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct BotCallback<'info> {
    #[account(mut)]
    pub table: Account<'info, Table>,
    #[account(mut)]
    pub bot_player: Account<'info, Player>,
    /// CHECK: checked against the feed address of each token in read_price
    pub feed0: UncheckedAccount<'info>,
    /// CHECK: as above
    pub feed1: UncheckedAccount<'info>,
    /// CHECK: as above
    pub feed2: UncheckedAccount<'info>,
    /// CHECK: as above
    pub feed3: UncheckedAccount<'info>,
    /// CHECK: as above
    pub feed4: UncheckedAccount<'info>,
    /// CHECK: as above
    pub feed5: UncheckedAccount<'info>,
    /// CHECK: as above
    pub feed6: UncheckedAccount<'info>,
    /// CHECK: as above
    pub feed7: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct BotCancel<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, owner.key().as_ref()], bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [BOTLOG_SEED, owner.key().as_ref()], bump)]
    pub botlog: Account<'info, BotLog>,
}

#[derive(Accounts)]
pub struct InitHouse<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(init, payer = payer, space = 8 + House::INIT_SPACE, seeds = [HOUSE_SEED], bump)]
    pub house: Account<'info, House>,
    #[account(init, payer = payer, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    pub usdt_mint: Account<'info, Mint>,
    #[account(mut, seeds = [VAULT_SEED], bump)]
    pub vault: SystemAccount<'info>,
    /// Only the wallet that can upgrade the program may set up the house.
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ GameError::NotAdmin)]
    pub program: Program<'info, crate::program::PinkSlips>,
    #[account(constraint = program_data.upgrade_authority_address == Some(payer.key()) @ GameError::NotAdmin)]
    pub program_data: Account<'info, ProgramData>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Faucet<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    #[account(mut, address = config.usdt_mint)]
    pub usdt_mint: Account<'info, Mint>,
    /// CHECK: PDA that signs as mint authority
    #[account(seeds = [FAUCET_SEED], bump)]
    pub faucet: UncheckedAccount<'info>,
    #[account(
        init_if_needed,
        payer = owner,
        associated_token::mint = usdt_mint,
        associated_token::authority = owner
    )]
    pub owner_usdt: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinCasino<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(init, payer = owner, space = 8 + Player::INIT_SPACE, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(init, payer = owner, space = 8 + Table::INIT_SPACE, seeds = [TABLE_SEED, owner.key().as_ref()], bump)]
    pub table: Account<'info, Table>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Cashier<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [VAULT_SEED], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UsdtCashier<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    #[account(address = config.usdt_mint)]
    pub usdt_mint: Account<'info, Mint>,
    #[account(seeds = [VAULT_SEED], bump)]
    pub vault: SystemAccount<'info>,
    #[account(mut, token::mint = usdt_mint, token::authority = owner)]
    pub owner_usdt: Account<'info, TokenAccount>,
    #[account(
        init_if_needed,
        payer = owner,
        associated_token::mint = usdt_mint,
        associated_token::authority = vault
    )]
    pub vault_usdt: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegatePlayer<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    /// CHECK: seeds checked
    #[account(mut, del, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateTable<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    /// CHECK: seeds checked
    #[account(mut, del, seeds = [TABLE_SEED, owner.key().as_ref()], bump)]
    pub table: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateHouse<'info> {
    #[account(mut, address = config.admin @ GameError::NotAdmin)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    /// CHECK: seeds checked
    #[account(mut, del, seeds = [HOUSE_SEED], bump)]
    pub house: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct LeaveFloor<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [TABLE_SEED, owner.key().as_ref()], bump)]
    pub table: Account<'info, Table>,
}

#[derive(Accounts)]
pub struct QuotePack {}

#[vrf]
#[derive(Accounts)]
pub struct OpenPack<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, payer.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
    /// CHECK: validated by the VRF program
    #[account(mut)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct PackCallback<'info> {
    #[account(mut)]
    pub player: Account<'info, Player>,
}

#[derive(Accounts)]
pub struct OpenTable<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [TABLE_SEED, owner.key().as_ref()], bump)]
    pub table: Account<'info, Table>,
}

#[derive(Accounts)]
pub struct Challenge<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [TABLE_SEED, table.creator.as_ref()], bump)]
    pub table: Account<'info, Table>,
    /// CHECK: address and freshness checked in read_price
    pub feed_a: UncheckedAccount<'info>,
    /// CHECK: address and freshness checked in read_price
    pub feed_b: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(mut, seeds = [TABLE_SEED, table.creator.as_ref()], bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [PLAYER_SEED, table.creator.as_ref()], bump)]
    pub player_a: Account<'info, Player>,
    #[account(mut, seeds = [PLAYER_SEED, table.challenger.as_ref()], bump)]
    pub player_b: Account<'info, Player>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
    /// CHECK: address and freshness checked in read_price
    pub feed_a: UncheckedAccount<'info>,
    /// CHECK: address and freshness checked in read_price
    pub feed_b: UncheckedAccount<'info>,
}

/// The accounts of `crank_settle`. Player B is checked in the handler while the battle is live: once it is over
/// the table no longer names a challenger, and the late firings of the crank must end quietly.
#[derive(Accounts)]
pub struct CrankSettle<'info> {
    #[account(mut, seeds = [TABLE_SEED, table.creator.as_ref()], bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [PLAYER_SEED, table.creator.as_ref()], bump)]
    pub player_a: Account<'info, Player>,
    #[account(mut)]
    pub player_b: Account<'info, Player>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
    /// CHECK: address checked in read_feed
    pub feed_a: UncheckedAccount<'info>,
    /// CHECK: address checked in read_feed
    pub feed_b: UncheckedAccount<'info>,
}

/// Pays for the cranks. A new account type, so existing accounts are unchanged.
#[account]
#[derive(InitSpace)]
pub struct Fuel {
    pub bump: u8,
}

#[derive(Accounts)]
pub struct InitFuel<'info> {
    #[account(mut, address = config.admin @ GameError::NotAdmin)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    #[account(init, payer = payer, space = 8 + Fuel::INIT_SPACE, seeds = [FUEL_SEED], bump)]
    pub fuel: Account<'info, Fuel>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateFuel<'info> {
    #[account(mut, address = config.admin @ GameError::NotAdmin)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    /// CHECK: seeds checked
    #[account(mut, del, seeds = [FUEL_SEED], bump)]
    pub fuel: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct ScheduleSettle<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [FUEL_SEED], bump = fuel.bump)]
    pub fuel: Account<'info, Fuel>,
    #[account(seeds = [TABLE_SEED, table.creator.as_ref()], bump)]
    pub table: Account<'info, Table>,
    #[account(seeds = [PLAYER_SEED, table.creator.as_ref()], bump)]
    pub player_a: Account<'info, Player>,
    #[account(seeds = [PLAYER_SEED, table.challenger.as_ref()], bump)]
    pub player_b: Account<'info, Player>,
    #[account(seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
    /// CHECK: address checked against the card's token
    pub feed_a: UncheckedAccount<'info>,
    /// CHECK: address checked against the card's token
    pub feed_b: UncheckedAccount<'info>,
    /// CHECK: derived from the fuel account and the battle, checked in the handler
    #[account(mut)]
    pub crank: UncheckedAccount<'info>,
    /// CHECK: the crank program's rent vault
    #[account(mut, address = HYDRA_VAULT)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: the magic program
    #[account(address = MAGIC_PROGRAM)]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: the crank program, needed for the call
    #[account(address = HYDRA_PROGRAM)]
    pub hydra_program: UncheckedAccount<'info>,
}

/// One listing slot. A new account type, so existing accounts are unchanged.
#[account]
#[derive(InitSpace)]
pub struct Listing {
    pub seller: Pubkey,
    pub price: u64,
    pub currency: u8,
    pub card: Card,
    pub active: bool,
    pub slot: u8,
}

#[derive(Accounts)]
#[instruction(slot: u8)]
pub struct CreateListing<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(init, payer = owner, space = 8 + Listing::INIT_SPACE, seeds = [LISTING_SEED, owner.key().as_ref(), &[slot]], bump)]
    pub listing: Account<'info, Listing>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(slot: u8)]
pub struct DelegateListing<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    /// CHECK: seeds checked
    #[account(mut, del, seeds = [LISTING_SEED, owner.key().as_ref(), &[slot]], bump)]
    pub listing: UncheckedAccount<'info>,
}

#[derive(Accounts)]
#[instruction(slot: u8)]
pub struct ManageListing<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [LISTING_SEED, owner.key().as_ref(), &[slot]], bump)]
    pub listing: Account<'info, Listing>,
}

#[derive(Accounts)]
pub struct BuyCard<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [LISTING_SEED, listing.seller.as_ref(), &[listing.slot]], bump)]
    pub listing: Account<'info, Listing>,
    #[account(mut, seeds = [PLAYER_SEED, listing.seller.as_ref()], bump)]
    pub seller_player: Account<'info, Player>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
}

#[error_code]
pub enum GameError {
    #[msg("math overflow")]
    Math,
    #[msg("not enough chips")]
    NotEnoughChips,
    #[msg("a card pack is still being drawn")]
    PackPending,
    #[msg("a pack costs 100 to 10,000 chips, in steps of 100")]
    BadPackSize,
    #[msg("no card pack was requested")]
    NoPack,
    #[msg("card collection is full")]
    CollectionFull,
    #[msg("you do not have that card")]
    NoCard,
    #[msg("unknown table tier")]
    BadTable,
    #[msg("table is busy")]
    TableBusy,
    #[msg("you cannot challenge your own table")]
    OwnTable,
    #[msg("no live battle")]
    NotLive,
    #[msg("battle timer is still running")]
    TooEarly,
    #[msg("wrong price feed")]
    BadFeed,
    #[msg("price is stale")]
    StalePrice,
    #[msg("currency must be SOL or USDT")]
    BadCurrency,
    #[msg("finish your battles and cancel your listings first")]
    CardInPlay,
    #[msg("admin only")]
    NotAdmin,
    #[msg("that card is not listed")]
    NotListed,
    #[msg("that listing slot is already in use")]
    AlreadyListed,
    #[msg("the listing changed, check the price again")]
    PriceChanged,
    #[msg("you cannot buy your own card")]
    OwnListing,
    #[msg("price must be between 20 and 1000000 chips")]
    BadPrice,
    #[msg("unknown listing slot")]
    BadSlot,
    #[msg("no end price has been published since the timer ended")]
    NoFairPrice,
    #[msg("the crank fuel account is low")]
    FuelLow,
    #[msg("this battle started before the slot timer and has no crank")]
    OldBattle,
    #[msg("the timer already ended")]
    TooLate,
    #[msg("wrong crank account")]
    BadCrank,
    #[msg("wrong player account")]
    BadPlayer,
    #[msg("the Bot only plays SOL tables")]
    BotSolOnly,
    #[msg("the Bot only plays Bronze and Silver tables")]
    BotStake,
    #[msg("the Bot is out of chips or cards right now")]
    BotBusy,
    #[msg("you have reached your limit for battles against the Bot")]
    BotLimit,
    #[msg("no Bot request is waiting")]
    NotPending,
}
