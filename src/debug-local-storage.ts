// u64 最大值常量
const ACTUAL_MAX_U64 = BigInt('18446744073709551615'); // 真實的 u64 最大值

// 調試特定的錯誤值
export const debugSpecificError = () => {
  const errorValue = '88690020328824208586904690030104065789694398357878759152905746497802104817886';
  console.log("=== 調試特定錯誤值 ===");
  console.log("錯誤值:", errorValue);
  console.log("錯誤值長度:", errorValue.length);
  console.log("是否為十六進制字符串:", /^[0-9a-fA-F]+$/.test(errorValue));
  console.log("是否為十進制數字:", /^[0-9]+$/.test(errorValue));
  
  // 檢查是否可能是哈希值
  console.log("可能的哈希值檢查:");
  console.log("- 是否可能是 SHA256 (64字符):", errorValue.length === 64);
  console.log("- 是否可能是 Keccak256:", errorValue.length === 64);
  
  // 嘗試將其作為十六進制解釋
  try {
    const hexBigInt = BigInt('0x' + errorValue);
    console.log("作為十六進制解釋:", hexBigInt.toString());
    console.log("是否超出 u64 範圍:", hexBigInt > ACTUAL_MAX_U64);
  } catch (error) {
    console.log("無法作為十六進制解釋:", error);
  }
  
  // 嘗試將其作為十進制解釋
  try {
    const decimalBigInt = BigInt(errorValue);
    console.log("作為十進制解釋:", decimalBigInt.toString());
    console.log("是否超出 u64 範圍:", decimalBigInt > ACTUAL_MAX_U64);
  } catch (error) {
    console.log("無法作為十進制解釋:", error);
  }
  
  // 測試 parseInt 的行為
  console.log("\n=== 測試 parseInt 行為 ===");
  console.log("parseInt(errorValue):", parseInt(errorValue));
  console.log("parseInt(errorValue) 類型:", typeof parseInt(errorValue));
  console.log("parseInt 是否產生這個值:", parseInt(errorValue).toString() === errorValue);
  
  // 檢查是否可能是哈希值的錯誤解釋
  if (errorValue.length === 77 || errorValue.length === 78) {
    console.log("⚠️ 這個值的長度符合某種哈希格式，可能是數據解析錯誤");
  }
  
  // 檢查本地存儲中是否有這個值
  console.log("\n=== 檢查本地存儲 ===");
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('vote_')) {
      try {
        const data = JSON.parse(localStorage.getItem(key) || '{}');
        const dataStr = JSON.stringify(data);
        if (dataStr.includes(errorValue) || dataStr.includes(errorValue.slice(0, 10))) {
          console.log(`🚨 在 ${key} 中找到可疑數據:`, data);
        }
      } catch (error) {
        console.log(`無法解析 ${key}:`, error);
      }
    }
  }
};

// 調試本地存儲中的投票數據
export const debugLocalStorage = () => {
  console.log("=== 調試本地存儲 ===");
  
  const voteKeys: string[] = [];
  
  // 找到所有投票相關的 key
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('vote_')) {
      voteKeys.push(key);
    }
  }
  
  console.log(`找到 ${voteKeys.length} 個投票記錄:`, voteKeys);
  
  // 檢查每個投票記錄
  voteKeys.forEach(key => {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '{}');
      console.log(`\n📝 ${key}:`, data);
      
      // 特別檢查 option 值
      if (data.option !== undefined) {
        console.log(`  - option 值: ${data.option} (類型: ${typeof data.option})`);
        console.log(`  - option 是否為數字: ${typeof data.option === 'number'}`);
        
        const optionBigInt = BigInt(data.option);
        const isInRange = optionBigInt >= 0n && optionBigInt <= ACTUAL_MAX_U64;
        console.log(`  - option 是否在 u64 範圍內: ${isInRange}`);
        
        if (!isInRange) {
          console.error(`🚨 發現問題: option 值 ${data.option} 超出 u64 範圍!`);
        }
        
        // 檢查是否為合理的投票選項索引 (通常應該是 0-10 之間的小數字)
        if (typeof data.option === 'number' && data.option > 100) {
          console.warn(`⚠️ 警告: option 值 ${data.option} 似乎過大，可能不是有效的投票選項索引`);
        }
      }
    } catch (error) {
      console.error(`❌ 解析 ${key} 失敗:`, error);
    }
  });
};

// 清理錯誤的本地存儲數據
export const cleanInvalidLocalStorage = () => {
  console.log("=== 清理無效的本地存儲數據 ===");
  
  const voteKeys: string[] = [];
  const invalidKeys: string[] = [];
  
  // 找到所有投票相關的 key
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('vote_')) {
      voteKeys.push(key);
    }
  }
  
  // 檢查並標記無效的記錄
  voteKeys.forEach(key => {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '{}');
      
      // 檢查 option 值是否有效
      if (data.option !== undefined) {
        try {
          const optionBigInt = BigInt(data.option);
          const isValidRange = optionBigInt >= 0n && optionBigInt <= ACTUAL_MAX_U64;
          const isReasonableVoteOption = Number(optionBigInt) < 1000; // 投票選項通常是小數字
          
          if (!isValidRange || !isReasonableVoteOption) {
            console.warn(`🗑️ 標記為無效: ${key} (option: ${data.option})`);
            invalidKeys.push(key);
          }
        } catch {
          console.warn(`🗑️ 標記為無效 (option 無法轉換): ${key} (option: ${data.option})`);
          invalidKeys.push(key);
        }
      }
    } catch {
      console.warn(`🗑️ 標記為無效 (解析錯誤): ${key}`);
      invalidKeys.push(key);
    }
  });
  
  // 刪除無效的記錄
  if (invalidKeys.length > 0) {
    console.log(`準備刪除 ${invalidKeys.length} 個無效記錄...`);
    invalidKeys.forEach(key => {
      localStorage.removeItem(key);
      console.log(`✅ 已刪除: ${key}`);
    });
    console.log("✅ 清理完成!");
    return invalidKeys.length;
  } else {
    console.log("✅ 沒有發現無效的本地存儲數據");
    return 0;
  }
};

// 🔍 分析 Salt 生成規律
export const analyzeSaltPatterns = () => {
  console.log("=== 分析 Salt 生成規律 ===");
  console.log("⚠️ 注意：新版本不再保存 Salt 到本地存儲");
  console.log("🔧 Salt 現在基於用戶地址動態生成，具有確定性");
  
  const voteKeys: string[] = [];
  
  // 收集所有投票記錄
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('vote_')) {
      voteKeys.push(key);
    }
  }
  
  console.log(`📝 找到 ${voteKeys.length} 個投票記錄`);
  
  if (voteKeys.length === 0) {
    console.log("⚠️ 沒有找到任何投票記錄");
    return;
  }
  
  // 分析投票記錄
  voteKeys.forEach((key, index) => {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '{}');
      console.log(`\n📝 投票記錄 ${index + 1}:`, {
        key,
        pollId: data.pollId,
        option: data.option,
        timestamp: data.timestamp,
        pollTitle: data.pollTitle,
        hasSalt: !!data.salt,
        saltValue: data.salt || "不再存儲 Salt"
      });
      
      if (data.salt) {
        console.log("⚠️ 發現舊版本的 Salt 數據，建議清理");
      }
    } catch (error) {
      console.error(`解析 ${key} 失敗:`, error);
    }
  });
  
  console.log("\n🧂 新的 Salt 生成策略:");
  console.log("- Salt 基於用戶地址和時間戳動態生成");
  console.log("- 不再存儲到本地，減少隱私風險");
  console.log("- 具有確定性，便於 Demo 演示");
};