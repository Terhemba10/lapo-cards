use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::{
    anchor::{delegate, ephemeral},
    cpi::DelegateConfig,
    crank::hydra::{ephemeral as hydra_cpi, find_ephemeral_crank_pda, require_hydra_crank, CreateArgs},
};
use hydra_api::instruction::{SchedMeta, ScheduledIx};

declare_id!("11111111111111111111111111111111");

const INSTRUCTIONS_ID: Pubkey = pubkey!("Sysvar1nstructions1111111111111111111111111");
const PROBE_SEED: &[u8] = b"probe";
const ER_VALIDATOR: Pubkey = pubkey!("MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57");

#[ephemeral]
#[program]
pub mod crank_probe {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, extra_lamports: u64) -> Result<()> {
        let p = &mut ctx.accounts.probe;
        p.owner = ctx.accounts.owner.key();
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.owner.to_account_info(),
                    to: ctx.accounts.probe.to_account_info(),
                },
            ),
            extra_lamports,
        )?;
        Ok(())
    }

    pub fn delegate_probe(ctx: Context<DelegateProbe>) -> Result<()> {
        ctx.accounts.delegate_probe(
            &ctx.accounts.owner,
            &[PROBE_SEED, ctx.accounts.owner.key().as_ref()],
            DelegateConfig { validator: Some(ER_VALIDATOR), ..Default::default() },
        )?;
        Ok(())
    }

    /// Schedules one crank `delay_slots` from now. With `break_it` the crank request is invalid on purpose,
    /// to see whether the caller can survive a failing schedule.
    pub fn schedule(ctx: Context<Schedule>, seed: [u8; 32], delay_slots: u64, interval: u64, remaining: u64, break_it: bool) -> Result<()> {
        let clock = Clock::get()?;
        let probe_key = ctx.accounts.probe.key();
        let (expected, _) = find_ephemeral_crank_pda(&probe_key.to_bytes(), &seed);
        require_keys_eq!(ctx.accounts.crank.key(), Pubkey::new_from_array(expected.to_bytes()));
        {
            let p = &mut ctx.accounts.probe;
            p.seed = seed;
            p.sched_slot = clock.slot;
            p.sched_unix = clock.unix_timestamp;
            p.target_slot = clock.slot + delay_slots;
            p.fired = false;
            p.fired_slot = 0;
            p.fired_unix = 0;
            p.schedule_failed = false;
            p.count = 0;
            p.last_slot = 0;
        }
        let data = anchor_lang::InstructionData::data(&crate::instruction::Fire {});
        let metas = [
            SchedMeta::writable(probe_key.to_bytes()),
            SchedMeta::readonly(INSTRUCTIONS_ID.to_bytes()),
        ];
        let scheduled = [ScheduledIx { program_id: crate::ID.to_bytes(), metas: &metas, data: &data }];
        let args = CreateArgs {
            seed,
            authority: [0u8; 32],
            start_slot: clock.slot + delay_slots,
            interval_slots: interval,
            remaining,
            priority_tip: 0,
            cu_limit: if break_it { 2_000_000 } else { 0 },
            scheduled: &scheduled,
        };
        let owner = ctx.accounts.owner.key();
        let bump = [ctx.bumps.probe];
        let seeds: &[&[u8]] = &[PROBE_SEED, owner.as_ref(), &bump];
        let result = hydra_cpi::create(
            &ctx.accounts.probe.to_account_info(),
            &ctx.accounts.crank.to_account_info(),
            &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.magic_program.to_account_info(),
            &args,
            &[seeds],
        );
        if result.is_err() {
            msg!("schedule failed, carrying on");
            ctx.accounts.probe.schedule_failed = true;
        }
        Ok(())
    }

    /// Run by the crank.
    pub fn fire(ctx: Context<Fire>) -> Result<()> {
        let (expected, _) = find_ephemeral_crank_pda(&ctx.accounts.probe.key().to_bytes(), &ctx.accounts.probe.seed);
        require_hydra_crank(
            &ctx.accounts.instructions.to_account_info(),
            &Pubkey::new_from_array(expected.to_bytes()),
            0,
        )?;
        let clock = Clock::get()?;
        let p = &mut ctx.accounts.probe;
        if !p.fired {
            p.fired = true;
            p.fired_slot = clock.slot;
            p.fired_unix = clock.unix_timestamp;
        }
        p.count += 1;
        p.last_slot = clock.slot;
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct Probe {
    pub owner: Pubkey,
    pub seed: [u8; 32],
    pub sched_slot: u64,
    pub sched_unix: i64,
    pub target_slot: u64,
    pub fired: bool,
    pub fired_slot: u64,
    pub fired_unix: i64,
    pub schedule_failed: bool,
    pub count: u32,
    pub last_slot: u64,
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(init, payer = owner, space = 8 + Probe::INIT_SPACE, seeds = [PROBE_SEED, owner.key().as_ref()], bump)]
    pub probe: Account<'info, Probe>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateProbe<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    /// CHECK: seeds checked
    #[account(mut, del, seeds = [PROBE_SEED, owner.key().as_ref()], bump)]
    pub probe: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Schedule<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PROBE_SEED, owner.key().as_ref()], bump)]
    pub probe: Account<'info, Probe>,
    /// CHECK: derived from the probe and the seed, checked in the handler
    #[account(mut)]
    pub crank: UncheckedAccount<'info>,
    /// CHECK: hydra's rent vault
    #[account(mut, address = pubkey!("MagicVau1t999999999999999999999999999999999"))]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: the magic program
    #[account(address = pubkey!("Magic11111111111111111111111111111111111111"))]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: the hydra program, needed for the call
    #[account(address = pubkey!("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf"))]
    pub hydra_program: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Fire<'info> {
    #[account(mut)]
    pub probe: Account<'info, Probe>,
    /// CHECK: the instructions sysvar
    #[account(address = INSTRUCTIONS_ID)]
    pub instructions: UncheckedAccount<'info>,
}
