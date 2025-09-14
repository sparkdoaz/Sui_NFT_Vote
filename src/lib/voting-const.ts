// 自動生成的投票系統常量
export const VOTING_PACKAGE_ID = "0xa7a6c0f303962cb3a4a050fc1806686b2c57d12c91e35c3a535621b3b40f870e";
export const VOTING_REGISTRY_ID = "0xe5e227c430fe1d57cade9383bcebc48d20750f26ac1166a258a16aae9ebff228";
export const NFT_CLAIM_RECORD_ID = "0xf5520b842a4db0fadcfd61116176c0e1e09fcb301e9824a52d63bde882eb5ac4";
export const NFT_MINT_CAP_ID = "0x71a32880fc30405e296ff9ecdd2e389c536d6adbe70a4be8735d12f9c140515d";

// 部署信息
export const DEPLOYMENT_INFO = {
  network: "testnet",
  deployedAt: "2025-09-15T02:45:00Z",
  deployer: "0x39f043bf0ebfb57a2e494224c20d00b0d4dbd8aa06c7a1b314dcc58526968420",
  transactionDigest: "97zoSStQ4YtGUHN48Hw6R1aAZR3pwtzwjCLHQFTrjsQG"
};

// NFT 稀有度等級
export const NFT_TIERS = {
  COMMON: 0,
  UNCOMMON: 1, 
  RARE: 2,
  EPIC: 3,
  LEGENDARY: 4
} as const;

// 投票系統常量
export const VOTING_CONSTANTS = {
  // 預設投票時間（毫秒）
  DEFAULT_VOTING_DURATION: 86400000, // 24 小時
  DEFAULT_REVEAL_DURATION: 86400000,  // 24 小時
  
  // NFT 相關
  NFT_CLAIM_COOLDOWN: 86400000, // 24 小時
  
  // 投票階段
  PHASES: {
    SETUP: 0,
    VOTING: 1,
    REVEAL: 2,
    COMPLETED: 3
  }
} as const;