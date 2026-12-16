use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, MintTo, Token, TokenAccount, TransferChecked};
use ephemeral_rollups_sdk::{
    anchor::{commit, delegate, ephemeral, vrf, vrf_callback},
    cpi::DelegateConfig,
    ephem::MagicIntentBundleBuilder,
    vrf::{
        instructions::{create_request_randomness_ix, RequestRandomnessParams},
        types::SerializableAccountMeta,
    },
};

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
        require!(!ctx.accounts.player.pack_pending, GameError::PackPending);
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

    pub fn open_pack(ctx: Context<OpenPack>, currency: u8, client_seed: u8) -> Result<()> {
        let p = &mut ctx.accounts.player;
        require!(!p.pack_pending, GameError::PackPending);
        require!(p.has_room(), GameError::CollectionFull);
        p.spend(currency, PACK_PRICE)?;
        p.pack_pending = true;
        // Pack money goes to the jackpot, so the chips stay backed by the vault.
        ctx.accounts.house.jackpot[currency as usize] += PACK_PRICE;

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
        require!(p.pack_pending, GameError::NoPack);
        let (token, rarity) = roll_card(randomness[0], unbiased_roll(&randomness[1..]));
        p.push(Card { token, rarity })?;
        p.pack_pending = false;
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
        let now = Clock::get()?.unix_timestamp;
        t.start_a = read_price(&ctx.accounts.feed_a, t.card_a.token, now)?;
        t.start_b = read_price(&ctx.accounts.feed_b, t.card_b.token, now)?;
        t.ends_at = now + BATTLE_SECONDS;
        t.status = Status::Live;
        Ok(())
    }

    /// Anyone may settle once the timer ends. Too late and both sides are refunded,
    /// so nobody can sit and wait for a price they like.
    pub fn settle(ctx: Context<Settle>) -> Result<()> {
        let t = &mut ctx.accounts.table;
        let a = &mut ctx.accounts.player_a;
        let b = &mut ctx.accounts.player_b;
        require!(t.status == Status::Live, GameError::NotLive);
        let now = Clock::get()?.unix_timestamp;
        require!(now >= t.ends_at, GameError::TooEarly);

        let (sa, sb) = if now > t.ends_at + SETTLE_WINDOW {
            (0, 0)
        } else {
            let end_a = read_price(&ctx.accounts.feed_a, t.card_a.token, now)?;
            let end_b = read_price(&ctx.accounts.feed_b, t.card_b.token, now)?;
            (
                score(t.start_a, end_a, t.up_a, t.card_a.rarity),
                score(t.start_b, end_b, t.up_b, t.card_b.rarity),
            )
        };

        let c = t.currency as usize;
        if sa == sb {
            a.chips[c] += t.stake;
            b.chips[c] += t.stake;
            a.give_back(t.card_a)?;
            b.give_back(t.card_b)?;
        } else {
            let (w, l) = if sa > sb { (a, b) } else { (b, a) };
            let (payout, jackpot_cut, house_cut) = split_pot(t.stake);
            let house = &mut ctx.accounts.house;
            house.jackpot[c] += jackpot_cut;
            house.fees[c] += house_cut;
            w.chips[c] += payout;
            // Winner keeps both cards. A full collection leaves the extra card behind.
            let own = if sa > sb { t.card_a } else { t.card_b };
            let prize = if sa > sb { t.card_b } else { t.card_a };
            w.give_back(own)?;
            l.escrowed -= 1;
            if w.has_room() {
                w.push(prize)?;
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

/// Reads a MagicBlock oracle feed, checking it is the feed for this token.
fn read_price(feed: &UncheckedAccount, token: u8, now: i64) -> Result<i64> {
    let id = TOKENS[token as usize].to_string();
    let (expected, _) =
        Pubkey::find_program_address(&[b"price_feed", b"pyth-lazer", id.as_bytes()], &ORACLE_PROGRAM);
    require_keys_eq!(feed.key(), expected, GameError::BadFeed);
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
    pub pack_pending: bool,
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
        ((self.card_count + self.escrowed + self.pack_pending as u8) as usize) < MAX_CARDS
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
}
