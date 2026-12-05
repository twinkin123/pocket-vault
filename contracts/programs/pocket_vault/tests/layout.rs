//! Prints the exact bytes the program uses for instruction names, account
//! names and sample data, so the JavaScript client can be checked against them.
use anchor_lang::prelude::*;
use anchor_lang::{AccountSerialize, Discriminator, InstructionData};
use pocket_vault::{instruction as ix, Config, Creature, Player, Species, RefInfo, Lot};

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

#[test]
fn dump_layout() {
    let mut out = vec![];
    macro_rules! disc {
        ($name:literal, $t:ty) => {
            out.push(format!("\"{}\":\"{}\"", $name, hex(<$t>::DISCRIMINATOR)));
        };
    }
    disc!("ix.initialize", ix::Initialize);
    disc!("ix.add_species", ix::AddSpecies);
    disc!("ix.update_species", ix::UpdateSpecies);
    disc!("ix.register", ix::Register);
    disc!("ix.withdraw", ix::Withdraw);
    disc!("ix.start_session", ix::StartSession);
    disc!("ix.end_session", ix::EndSession);
    disc!("ix.buy", ix::Buy);
    disc!("ix.add_value", ix::AddValue);
    disc!("ix.collect", ix::Collect);
    disc!("ix.reinvest", ix::Reinvest);
    disc!("ix.unlock", ix::Unlock);

    disc!("ix.withdraw_fees", ix::WithdrawFees);
    disc!("acct.Config", Config);
    disc!("acct.Species", Species);
    disc!("acct.Player", Player);
    disc!("acct.Creature", Creature);
    disc!("acct.RefInfo", RefInfo);
    disc!("ix.open_referrals", ix::OpenReferrals);
    disc!("ix.claim_referral", ix::ClaimReferral);

    let init = ix::Initialize { tiers_bps: [50, 100, 150, 250] };
    out.push(format!("\"data.initialize\":\"{}\"", hex(&init.data())));
    out.push(format!("\"data.add_species\":\"{}\"", hex(&ix::AddSpecies { id: 7, price: 1_000_000_000 }.data())));
    out.push(format!("\"data.add_value\":\"{}\"", hex(&ix::AddValue { amount: 123_456_789_012, from_pocket: 456_789 }.data())));
    out.push(format!("\"data.withdraw\":\"{}\"", hex(&ix::Withdraw { amount: 7 }.data())));
    out.push(format!("\"data.start_session\":\"{}\"", hex(&ix::StartSession { session_key: Pubkey::new_from_array([9u8; 32]), duration_secs: 604_800 }.data())));
    out.push(format!("\"data.buy\":\"{}\"", hex(&ix::Buy { from_pocket: 250_000_000 }.data())));

    let k = Pubkey::new_from_array([7u8; 32]);
    let mut b = vec![];
    Config { admin: k, rent_min: 890_880, tiers_bps: [50, 100, 150, 250], total_principal: 14_100_000_000, vault_bump: 254, treasury_bump: 252, bump: 251, rate_index: [1_000, 2_000, 3_000, 5_000], index_at: 1_800_000_000, total_paid: 123_456_789, players: 42 }
        .try_serialize(&mut b).unwrap();
    out.push(format!("\"sample.Config\":\"{}\"", hex(&b)));
    let mut b = vec![];
    Species { id: 12, price: 3_000_000_000, on_sale: true, bump: 250 }.try_serialize(&mut b).unwrap();
    out.push(format!("\"sample.Species\":\"{}\"", hex(&b)));
    let mut b = vec![];
    Player { owner: k, kinds_owned: 8, active_count: 4, active_value: 14_100_000_000, acc: 352_500_000, index_mark: 1_800_000_000, total_earned: 99, balance: 2_500_000_000, session_key: Pubkey::new_from_array([9u8; 32]), session_expires: 1_800_604_800, bump: 249 }
        .try_serialize(&mut b).unwrap();
    out.push(format!("\"sample.Player\":\"{}\"", hex(&b)));
    let mut b = vec![];
    Creature { owner: k, species: 12, base_price: 3_000_000_000, value: 6_000_000_000, active: true, carry: 77, bump: 248, lots: vec![Lot { amount: 3_000_000_000, pending: 11, snap: 500, ready_at: 1_799_000_000 }, Lot { amount: 3_000_000_000, pending: 22, snap: 900, ready_at: 1_799_500_000 }] }
        .try_serialize(&mut b).unwrap();
    out.push(format!("\"sample.Creature\":\"{}\"", hex(&b)));
    let mut b = vec![];
    RefInfo { owner: k, referrer: Pubkey::new_from_array([9u8; 32]), pending: 50_000_000, total: 750_000_000, friends: 3, bump: 246 }.try_serialize(&mut b).unwrap();
    out.push(format!("\"sample.RefInfo\":\"{}\"", hex(&b)));
    out.push(format!("\"data.open_referrals\":\"{}\"", hex(&ix::OpenReferrals { referrer: Pubkey::new_from_array([9u8; 32]) }.data())));
    out.push(format!("\"sample.session_key\":\"{}\"", Pubkey::new_from_array([9u8; 32])));
    out.push(format!("\"sample.key\":\"{}\"", k));
    out.push(format!("\"program_id\":\"{}\"", pocket_vault::ID));
    let out_path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../tests/layout.json");
    std::fs::write(out_path, format!("{{{}}}", out.join(","))).unwrap();
}
