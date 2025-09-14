/// 投票系統專用 NFT 合約
/// 允許用戶領取投票 NFT 以參與投票系統
module voting_system::voting_nft {
    use std::string::{Self, String};
    use sui::display;
    use sui::package;
    use sui::event;
    use sui::table::{Self, Table};

    // ====== Errors ======
    const ESupplyExhausted: u64 = 2;
    const ECooldownNotMet: u64 = 3;

    // ====== Structs ======

    /// 投票 NFT 物件
    public struct VotingNFT has key, store {
        id: UID,
        name: String,
        description: String,
        image_url: String,
        owner: address,
        tier: u8, // NFT 等級 (1-5)，不同等級有不同投票權重
        mint_time: u64,
    }

    /// NFT 鑄造能力
    public struct MintCap has key {
        id: UID,
        total_supply: u64,
        max_supply: u64,
        tier_limits: vector<u64>, // 每個等級的最大供應量
    }

    /// 用戶領取記錄
    public struct ClaimRecord has key {
        id: UID,
        claims: Table<address, u64>, // address -> last_claim_time
        cooldown_period: u64, // 領取冷卻時間（毫秒）
    }

    /// One Time Witness
    public struct VOTING_NFT has drop {}

    // ====== Events ======

    public struct NFTMinted has copy, drop {
        nft_id: ID,
        recipient: address,
        tier: u8,
        mint_time: u64,
    }

    public struct NFTClaimed has copy, drop {
        recipient: address,
        nft_id: ID,
        tier: u8,
    }

    // ====== Init Function ======

    fun init(otw: VOTING_NFT, ctx: &mut TxContext) {
        let keys = vector[
            string::utf8(b"name"),
            string::utf8(b"description"),
            string::utf8(b"image_url"),
            string::utf8(b"tier"),
        ];

        let values = vector[
            string::utf8(b"{name}"),
            string::utf8(b"{description}"),
            string::utf8(b"{image_url}"),
            string::utf8(b"Tier {tier}"),
        ];

        // 創建 Display
        let publisher = package::claim(otw, ctx);
        let mut display = display::new_with_fields<VotingNFT>(
            &publisher, keys, values, ctx
        );
        display::update_version(&mut display);

        transfer::public_transfer(publisher, tx_context::sender(ctx));
        transfer::public_transfer(display, tx_context::sender(ctx));

        // 創建鑄造能力
        let mint_cap = MintCap {
            id: object::new(ctx),
            total_supply: 0,
            max_supply: 10000, // 最大供應量
            tier_limits: vector[2000, 3000, 3000, 1500, 500], // 各等級限制
        };

        // 創建領取記錄
        let claim_record = ClaimRecord {
            id: object::new(ctx),
            claims: table::new(ctx),
            cooldown_period: 24 * 60 * 60 * 1000, // 24小時冷卻
        };

        transfer::share_object(mint_cap);
        transfer::share_object(claim_record);
    }

    // ====== Public Functions ======

    /// 用戶領取免費 NFT
    public fun claim_free_nft(
        mint_cap: &mut MintCap,
        claim_record: &mut ClaimRecord,
        clock: &sui::clock::Clock,
        ctx: &mut TxContext
    ): ID {
        let sender = tx_context::sender(ctx);
        let current_time = sui::clock::timestamp_ms(clock);

        // 檢查供應量
        assert!(mint_cap.total_supply < mint_cap.max_supply, ESupplyExhausted);

        // 檢查冷卻時間
        if (table::contains(&claim_record.claims, sender)) {
            let last_claim = *table::borrow(&claim_record.claims, sender);
            assert!(current_time >= last_claim + claim_record.cooldown_period, ECooldownNotMet);
            *table::borrow_mut(&mut claim_record.claims, sender) = current_time;
        } else {
            table::add(&mut claim_record.claims, sender, current_time);
        };

        // 隨機決定 NFT 等級（簡化版本，基於地址哈希）
        let tier = determine_tier(sender);

        // 鑄造 NFT
        let nft_id = mint_nft_internal(mint_cap, sender, tier, current_time, ctx);

        event::emit(NFTClaimed {
            recipient: sender,
            nft_id,
            tier,
        });

        nft_id
    }

    /// 管理員鑄造 NFT（用於特殊獎勵）
    public fun admin_mint(
        mint_cap: &mut MintCap,
        recipient: address,
        tier: u8,
        clock: &sui::clock::Clock,
        ctx: &mut TxContext
    ): ID {
        assert!(mint_cap.total_supply < mint_cap.max_supply, ESupplyExhausted);
        let current_time = sui::clock::timestamp_ms(clock);
        mint_nft_internal(mint_cap, recipient, tier, current_time, ctx)
    }

    /// 內部鑄造函數
    fun mint_nft_internal(
        mint_cap: &mut MintCap,
        recipient: address,
        tier: u8,
        mint_time: u64,
        ctx: &mut TxContext
    ): ID {
        let nft_id = object::new(ctx);
        let nft_id_copy = object::uid_to_inner(&nft_id);

        let (name, description, image_url) = get_nft_metadata(tier);

        let nft = VotingNFT {
            id: nft_id,
            name,
            description,
            image_url,
            owner: recipient,
            tier,
            mint_time,
        };

        mint_cap.total_supply = mint_cap.total_supply + 1;

        transfer::public_transfer(nft, recipient);

        event::emit(NFTMinted {
            nft_id: nft_id_copy,
            recipient,
            tier,
            mint_time,
        });

        nft_id_copy
    }

    /// 決定 NFT 等級（基於地址哈希的偽隨機）
    fun determine_tier(addr: address): u8 {
        let addr_bytes = sui::address::to_bytes(addr);
        let hash_byte = *vector::borrow(&addr_bytes, 0);
        
        // 基於概率分配等級
        if (hash_byte < 100) { 1 }      // 39.2% - 普通
        else if (hash_byte < 180) { 2 } // 31.4% - 良好
        else if (hash_byte < 230) { 3 } // 19.6% - 稀有
        else if (hash_byte < 250) { 4 } // 7.8% - 史詩
        else { 5 }                      // 2.0% - 傳說
    }

    /// 根據等級獲取 NFT 元數據
    fun get_nft_metadata(tier: u8): (String, String, String) {
        if (tier == 1) {
            (
                string::utf8(b"投票者 - 普通"),
                string::utf8(b"擁有基本投票權的公民 NFT"),
                string::utf8(b"https://example.com/nft/common.png")
            )
        } else if (tier == 2) {
            (
                string::utf8(b"投票者 - 良好"),
                string::utf8(b"活躍參與治理的良好公民 NFT"),
                string::utf8(b"https://example.com/nft/good.png")
            )
        } else if (tier == 3) {
            (
                string::utf8(b"投票者 - 稀有"),
                string::utf8(b"具有影響力的稀有公民 NFT"),
                string::utf8(b"https://example.com/nft/rare.png")
            )
        } else if (tier == 4) {
            (
                string::utf8(b"投票者 - 史詩"),
                string::utf8(b"社區領袖等級的史詩公民 NFT"),
                string::utf8(b"https://example.com/nft/epic.png")
            )
        } else {
            (
                string::utf8(b"投票者 - 傳說"),
                string::utf8(b"極其珍貴的傳說級公民 NFT"),
                string::utf8(b"https://example.com/nft/legendary.png")
            )
        }
    }

    // ====== View Functions ======

    /// 獲取 NFT 信息
    public fun get_nft_info(nft: &VotingNFT): (String, String, String, address, u8, u64) {
        (nft.name, nft.description, nft.image_url, nft.owner, nft.tier, nft.mint_time)
    }

    /// 獲取總供應量
    public fun get_total_supply(mint_cap: &MintCap): u64 {
        mint_cap.total_supply
    }

    /// 獲取最大供應量
    public fun get_max_supply(mint_cap: &MintCap): u64 {
        mint_cap.max_supply
    }

    /// 檢查用戶是否可以領取
    public fun can_claim(
        claim_record: &ClaimRecord,
        _user: address,
        _clock: &sui::clock::Clock
    ): bool {
        let current_time = sui::clock::timestamp_ms(_clock);
        
        if (!table::contains(&claim_record.claims, _user)) {
            true
        } else {
            let last_claim = *table::borrow(&claim_record.claims, _user);
            current_time >= last_claim + claim_record.cooldown_period
        }
    }

    /// 獲取下次可領取時間
    public fun next_claim_time(
        claim_record: &ClaimRecord,
        _user: address
    ): u64 {
        if (!table::contains(&claim_record.claims, _user)) {
            0
        } else {
            let last_claim = *table::borrow(&claim_record.claims, _user);
            last_claim + claim_record.cooldown_period
        }
    }

    // ====== Test Functions ======
    #[test_only]
    public fun test_init(ctx: &mut TxContext) {
        let otw = VOTING_NFT {};
        init(otw, ctx);
    }
}
