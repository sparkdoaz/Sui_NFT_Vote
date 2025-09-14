// NFT 相關類型定義
export interface VotingNFT {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  owner: string;
  tier: number;
  mintTime: number;
}

export interface NFTMintCap {
  id: string;
  totalSupply: number;
  maxSupply: number;
  tierLimits: number[];
}

export interface ClaimRecord {
  id: string;
  cooldownPeriod: number;
}

export interface NFTClaimStatus {
  canClaim: boolean;
  nextClaimTime: number;
  cooldownRemaining: number;
}

// NFT 等級定義
export const NFTTier = {
  COMMON: 1,
  GOOD: 2,
  RARE: 3,
  EPIC: 4,
  LEGENDARY: 5,
} as const;

export type NFTTierType = typeof NFTTier[keyof typeof NFTTier];

// NFT 等級對應的元數據
export const NFT_TIER_METADATA = {
  [NFTTier.COMMON]: {
    name: "投票者 - 普通",
    description: "擁有基本投票權的公民 NFT",
    rarity: "普通",
    probability: "39.2%",
    color: "bg-gray-500",
  },
  [NFTTier.GOOD]: {
    name: "投票者 - 良好", 
    description: "活躍參與治理的良好公民 NFT",
    rarity: "良好",
    probability: "31.4%",
    color: "bg-green-500",
  },
  [NFTTier.RARE]: {
    name: "投票者 - 稀有",
    description: "具有影響力的稀有公民 NFT", 
    rarity: "稀有",
    probability: "19.6%",
    color: "bg-blue-500",
  },
  [NFTTier.EPIC]: {
    name: "投票者 - 史詩",
    description: "社區領袖等級的史詩公民 NFT",
    rarity: "史詩", 
    probability: "7.8%",
    color: "bg-purple-500",
  },
  [NFTTier.LEGENDARY]: {
    name: "投票者 - 傳說",
    description: "極其珍貴的傳說級公民 NFT",
    rarity: "傳說",
    probability: "2.0%",
    color: "bg-yellow-500",
  },
};
