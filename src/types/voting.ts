export interface VotingPoll {
  id: string;
  creator: string;
  title: string;
  description: string;
  options: string[];
  startTime: number;
  commitEndTime: number;
  revealEndTime: number;
  status: 'active' | 'commit_ended' | 'reveal_ended' | 'finalized';
  requiredNFTType?: string; // NFT collection address requirement
  minNFTCount?: number; // minimum NFT count required
  totalVotes: number; // total votes count
  results: number[]; // vote counts for each option
}

export interface VoteCommit {
  id: string;
  pollId: string;
  voter: string;
  commitHash: string; // keccak256(option + salt + voter)
  timestamp: number;
  nftProof: string[]; // NFT IDs owned by voter
}

export interface VoteReveal {
  id: string;
  commitId: string;
  pollId: string;
  voter: string;
  option: number;
  salt: string;
  timestamp: number;
}

export interface VotingResult {
  pollId: string;
  optionResults: { [option: number]: number };
  totalVotes: number;
  penalizedVoters: string[]; // voters who didn't reveal
}

export interface VotingStats {
  totalPolls: number;
  activePolls: number;
  userVotes: number;
  userCreatedPolls: number;
}

export type VotingPhase = 'commit' | 'reveal' | 'ended';

export interface PenaltyInfo {
  voter: string;
  pollId: string;
  penaltyAmount: number;
  reason: 'no_reveal' | 'invalid_reveal';
  appliedAt: number;
}
