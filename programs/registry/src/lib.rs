use anchor_lang::prelude::*;

// Synthetic local fixtures only. No cluster deployment or custody is configured.
declare_id!("3EKkiwNLWqoUbzFkPrmKbtUB4EweE6f4STzevYUmezeL");
pub const PUBLISHER: Pubkey = pubkey!("6Ckm2BrnXxsSjyG5b17kQQRjoECVrts92RKXVGT8XeqS");

#[program]
pub mod sledge_registry {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, handle: [u8; 16], root: [u8; 32]) -> Result<()> {
        require!(root != [0; 32], RegistryError::ZeroRoot);
        ctx.accounts.head.set_inner(Head {
            schema: 1,
            bump: ctx.bumps.head,
            handle,
            authority: ctx.accounts.authority.key(),
            version: 1,
            root,
            status: Status::Open,
        });
        ctx.accounts.record.set_inner(Record {
            bump: ctx.bumps.record,
            head: ctx.accounts.head.key(),
            version: 1,
            previous: [0; 32],
            root,
        });
        Ok(())
    }

    pub fn advance(
        ctx: Context<Advance>,
        expected_version: u32,
        previous: [u8; 32],
        new_root: [u8; 32],
    ) -> Result<()> {
        let head = &mut ctx.accounts.head;
        head.check_open(ctx.bumps.head, expected_version, previous)?;
        require!(new_root != [0; 32], RegistryError::ZeroRoot);
        require!(new_root != previous, RegistryError::UnchangedRoot);
        let version = next_version(expected_version)?;
        ctx.accounts.record.set_inner(Record {
            bump: ctx.bumps.record,
            head: head.key(),
            version,
            previous,
            root: new_root,
        });
        head.version = version;
        head.root = new_root;
        Ok(())
    }

    pub fn finalize(ctx: Context<Finalize>, expected_version: u32, root: [u8; 32]) -> Result<()> {
        let head = &mut ctx.accounts.head;
        head.check_open(ctx.bumps.head, expected_version, root)?;
        head.status = Status::Final;
        Ok(())
    }
}

fn next_version(version: u32) -> Result<u32> {
    version
        .checked_add(1)
        .ok_or(error!(RegistryError::VersionOverflow))
}

#[derive(Accounts)]
#[instruction(handle: [u8; 16])]
pub struct Initialize<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(address = PUBLISHER)]
    pub authority: Signer<'info>,
    #[account(
        init, payer = payer, space = 8 + Head::INIT_SPACE,
        seeds = [b"sledge", authority.key().as_ref(), handle.as_ref()], bump
    )]
    pub head: Account<'info, Head>,
    #[account(
        init, payer = payer, space = 8 + Record::INIT_SPACE,
        seeds = [b"revision", head.key().as_ref(), &1u32.to_le_bytes()], bump
    )]
    pub record: Account<'info, Record>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(expected_version: u32)]
pub struct Advance<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(address = PUBLISHER)]
    pub authority: Signer<'info>,
    #[account(
        mut, has_one = authority,
        seeds = [b"sledge", authority.key().as_ref(), head.handle.as_ref()], bump
    )]
    pub head: Account<'info, Head>,
    #[account(
        init, payer = payer, space = 8 + Record::INIT_SPACE,
        seeds = [b"revision", head.key().as_ref(), &next_version(expected_version)?.to_le_bytes()], bump
    )]
    pub record: Account<'info, Record>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Finalize<'info> {
    #[account(address = PUBLISHER)]
    pub authority: Signer<'info>,
    #[account(
        mut, has_one = authority,
        seeds = [b"sledge", authority.key().as_ref(), head.handle.as_ref()], bump
    )]
    pub head: Account<'info, Head>,
}

#[account]
#[derive(InitSpace)]
pub struct Head {
    pub schema: u8,
    pub bump: u8,
    pub handle: [u8; 16],
    pub authority: Pubkey,
    pub version: u32,
    pub root: [u8; 32],
    pub status: Status,
}

impl Head {
    fn check_open(&self, bump: u8, version: u32, root: [u8; 32]) -> Result<()> {
        require!(
            self.schema == 1 && self.bump == bump,
            RegistryError::InvalidHead
        );
        require!(self.status == Status::Open, RegistryError::Finalized);
        require!(
            self.version == version && self.root == root,
            RegistryError::StaleHead
        );
        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum Status {
    Open,
    Final,
}

#[account]
#[derive(InitSpace)]
pub struct Record {
    pub bump: u8,
    pub head: Pubkey,
    pub version: u32,
    pub previous: [u8; 32],
    pub root: [u8; 32],
}

#[error_code]
pub enum RegistryError {
    #[msg("A commitment root cannot be zero")]
    ZeroRoot,
    #[msg("The head schema or bump is invalid")]
    InvalidHead,
    #[msg("The registry has been finalized")]
    Finalized,
    #[msg("The expected version or root is stale")]
    StaleHead,
    #[msg("An advance must change the root")]
    UnchangedRoot,
    #[msg("The version cannot be incremented")]
    VersionOverflow,
}
