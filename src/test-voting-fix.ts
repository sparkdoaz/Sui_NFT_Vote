// 測試修復的投票揭露功能
// 您可以在瀏覽器控制台中運行這些函數來測試修復

// 模擬一個大數值錯誤
export const simulateU64Error = () => {
  const badValue = BigInt('11197657098133673753879504202957219159970736820251256763559573469800315147979');
  console.log("🚨 模擬的錯誤值:", badValue.toString());
  console.log("這個值超出了 u64 範圍嗎？", badValue > BigInt('18446744073709551615'));
  
  // 模擬錯誤的本地存儲數據
  const badVoteData = {
    pollId: "test_poll_123",
    option: Number(badValue.toString().slice(0, 10)), // 截取一部分以避免溢出
    salt: "test_salt_123",
    timestamp: Date.now(),
    pollTitle: "測試投票"
  };
  
  console.log("🗂️ 模擬的錯誤投票數據:", badVoteData);
  
  // 保存到本地存儲以測試清理功能
  localStorage.setItem('vote_test_poll_123_test_user', JSON.stringify(badVoteData));
  console.log("✅ 已保存測試數據到本地存儲");
};

// 測試數據驗證功能
export const testDataValidation = () => {
  console.log("=== 測試數據驗證功能 ===");
  
  const testCases = [
    { option: 0, valid: true, description: "正常的選項 0" },
    { option: 1, valid: true, description: "正常的選項 1" },
    { option: 5, valid: true, description: "正常的選項 5" },
    { option: 999, valid: true, description: "邊界值 999" },
    { option: 1000, valid: false, description: "過大的選項值 1000" },
    { option: -1, valid: false, description: "負數選項" },
    { option: 1.5, valid: false, description: "小數選項" },
    { option: "abc", valid: false, description: "字符串選項" },
    { option: null, valid: false, description: "null 選項" },
    { option: undefined, valid: false, description: "undefined 選項" },
  ];
  
  testCases.forEach((test, index) => {
    console.log(`\n--- 測試案例 ${index + 1}: ${test.description} ---`);
    console.log("輸入值:", test.option, "(類型:", typeof test.option, ")");
    
    try {
      // 模擬驗證邏輯
      const isValidType = typeof test.option === 'number' && !isNaN(test.option);
      const isValidRange = typeof test.option === 'number' && test.option >= 0 && Number.isInteger(test.option);
      const isReasonableSize = typeof test.option === 'number' && test.option < 1000;
      
      const isValid = isValidType && isValidRange && isReasonableSize;
      
      console.log("驗證結果:", {
        isValidType,
        isValidRange,
        isReasonableSize,
        overall: isValid
      });
      
      if (isValid === test.valid) {
        console.log("✅ 測試通過");
      } else {
        console.log("❌ 測試失敗 - 預期:", test.valid, "實際:", isValid);
      }
    } catch (error) {
      console.log("💥 驗證過程中發生錯誤:", error);
      if (!test.valid) {
        console.log("✅ 錯誤符合預期");
      } else {
        console.log("❌ 意外錯誤");
      }
    }
  });
};

// 檢查瀏覽器環境
if (typeof window !== 'undefined') {
  // 在瀏覽器中可用
  (window as unknown as { simulateU64Error: typeof simulateU64Error; testDataValidation: typeof testDataValidation }).simulateU64Error = simulateU64Error;
  (window as unknown as { simulateU64Error: typeof simulateU64Error; testDataValidation: typeof testDataValidation }).testDataValidation = testDataValidation;
  
  console.log("🔧 測試函數已添加到全局範圍:");
  console.log("- simulateU64Error() - 模擬錯誤數據");
  console.log("- testDataValidation() - 測試驗證邏輯");
}