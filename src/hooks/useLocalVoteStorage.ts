import { useState, useEffect } from 'react';

interface LocalVoteData {
  pollId: string;
  option: number;
  timestamp: number;
  pollTitle: string;
  salt: string; // 添加 salt 字段 - 這對 commit-reveal 方案是必需的
}

export const useLocalVoteStorage = (userAddress?: string) => {
  const [localVotes, setLocalVotes] = useState<LocalVoteData[]>([]);

  // 加載本地投票數據
  useEffect(() => {
    if (!userAddress) {
      setLocalVotes([]);
      return;
    }

    const votes: LocalVoteData[] = [];
    
    // 遍歷 localStorage 尋找投票數據
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(`vote_`) && key.includes(userAddress)) {
        try {
          const voteData = JSON.parse(localStorage.getItem(key) || '{}');
          if (voteData.pollId) {
            votes.push(voteData);
          }
        } catch (error) {
          console.error('解析本地投票數據失敗:', key, error);
        }
      }
    }

    // 按時間戳排序（最新的在前）
    votes.sort((a, b) => b.timestamp - a.timestamp);
    setLocalVotes(votes);
  }, [userAddress]);

  // 保存投票數據
  const saveVoteData = (voteData: LocalVoteData) => {
    if (!userAddress) return;

    const voteKey = `vote_${voteData.pollId}_${userAddress}`;
    localStorage.setItem(voteKey, JSON.stringify(voteData));
    
    // 重新加載數據
    setLocalVotes(prev => {
      const filtered = prev.filter(v => v.pollId !== voteData.pollId);
      return [voteData, ...filtered].sort((a, b) => b.timestamp - a.timestamp);
    });
  };

  // 獲取特定投票的數據
  const getVoteData = (pollId: string): LocalVoteData | undefined => {
    return localVotes.find(v => v.pollId === pollId);
  };

  // 刪除投票數據（揭露後可選擇刪除）
  const removeVoteData = (pollId: string) => {
    if (!userAddress) return;

    const voteKey = `vote_${pollId}_${userAddress}`;
    localStorage.removeItem(voteKey);
    
    setLocalVotes(prev => prev.filter(v => v.pollId !== pollId));
  };

  // 清除所有過期的投票數據（可選）
  const cleanupExpiredVotes = (maxAge: number = 30 * 24 * 60 * 60 * 1000) => { // 默認 30 天
    const now = Date.now();
    const expiredKeys: string[] = [];

    localVotes.forEach(vote => {
      if (now - vote.timestamp > maxAge) {
        expiredKeys.push(`vote_${vote.pollId}_${userAddress}`);
      }
    });

    expiredKeys.forEach(key => {
      localStorage.removeItem(key);
    });

    if (expiredKeys.length > 0) {
      setLocalVotes(prev => 
        prev.filter(v => now - v.timestamp <= maxAge)
      );
    }
  };

  return {
    localVotes,
    saveVoteData,
    getVoteData,
    removeVoteData,
    cleanupExpiredVotes,
  };
};