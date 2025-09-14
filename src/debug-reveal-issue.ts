// 調試揭露投票問題的工具
import { keccak256 } from "js-sha3";

export const debugRevealIssue = () => {
  console.log("=== 🔍 調試揭露投票問題 ===");
  
  // 1. 檢查本地存儲中的投票數據
  console.log("\n1. 本地存儲投票數據:");
  const voteKeys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('vote_')) {
      voteKeys.push(key);
      try {
        const data = JSON.parse(localStorage.getItem(key) || '{}');
        console.log(`${key}:`, data);
        
        // 檢查是否有 salt 字段
        if (!data.salt) {
          console.warn(`❌ ${key} 缺少 salt 字段！`);
        } else {
          console.log(`✅ ${key} 有 salt 字段:`, data.salt.slice(0, 10) + '...');
        }
      } catch (error) {
        console.error(`解析 ${key} 失敗:`, error);
      }
    }
  }
  
  if (voteKeys.length === 0) {
    console.log("沒有找到投票數據");
  }
  
  // 2. 測試哈希生成
  console.log("\n2. 哈希生成測試:");
  const testCases = [
    {
      option: 0,
      salt: "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
      address: "0x1234567890abcdef1234567890abcdef12345678"
    },
    {
      option: 1,
      salt: "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
      address: "0x1234567890abcdef1234567890abcdef12345678"
    }
  ];
  
  testCases.forEach((testCase, index) => {
    const { option, salt, address } = testCase;
    const inputString = option.toString() + salt + address;
    const hash = keccak256(inputString);
    
    console.log(`測試案例 ${index + 1}:`);
    console.log(`  Option: ${option}`);
    console.log(`  Salt: ${salt}`);
    console.log(`  Address: ${address}`);
    console.log(`  輸入字符串: ${inputString}`);
    console.log(`  哈希: ${hash}`);
    console.log(`  哈希長度: ${hash.length}`);
  });
  
  // 3. 檢查當前用戶的投票狀態
  console.log("\n3. 需要手動檢查的項目:");
  console.log("- 確保您使用的是相同的錢包地址");
  console.log("- 檢查投票是否真的在揭露階段");
  console.log("- 確認本地保存的 option 值是正確的");
  console.log("- 驗證 salt 值是 64 位十六進制字符串");
  
  return {
    voteKeys,
    localStorageData: voteKeys.map(key => ({
      key,
      data: JSON.parse(localStorage.getItem(key) || '{}')
    }))
  };
};

export const testHashGeneration = (option: number, salt: string, address: string) => {
  const inputString = option.toString() + salt + address;
  const hash = keccak256(inputString);
  
  console.log("=== 🧪 測試哈希生成 ===");
  console.log("輸入參數:");
  console.log(`  Option: ${option} (type: ${typeof option})`);
  console.log(`  Salt: ${salt} (length: ${salt.length})`);
  console.log(`  Address: ${address}`);
  console.log(`  拼接字符串: "${inputString}"`);
  console.log(`  拼接字符串長度: ${inputString.length}`);
  console.log(`生成結果:`);
  console.log(`  哈希: ${hash}`);
  console.log(`  哈希長度: ${hash.length}`);
  
  return hash;
};

export const clearAllVoteData = () => {
  console.log("=== 🧹 清除所有投票數據 ===");
  
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('vote_')) {
      keysToRemove.push(key);
    }
  }
  
  console.log(`找到 ${keysToRemove.length} 個投票數據項目:`);
  keysToRemove.forEach(key => {
    console.log(`  - ${key}`);
    localStorage.removeItem(key);
  });
  
  console.log("✅ 所有投票數據已清除");
  return keysToRemove.length;
};

// 在瀏覽器控制台中使用：
// window.debugRevealIssue = debugRevealIssue;
// window.testHashGeneration = testHashGeneration;
// window.clearAllVoteData = clearAllVoteData;
if (typeof window !== 'undefined') {
  (window as any).debugRevealIssue = debugRevealIssue;
  (window as any).testHashGeneration = testHashGeneration;
  (window as any).clearAllVoteData = clearAllVoteData;
}