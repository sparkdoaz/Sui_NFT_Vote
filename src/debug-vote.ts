// 調試用工具函數
export const debugUserVote = async (userAddress: string, pollId: string) => {
  console.log(`🔍 調試用戶投票 - 用戶: ${userAddress}, 投票: ${pollId}`);
  
  try {
    // 檢查投票是否存在
    const response = await fetch('https://fullnode.testnet.sui.io:443', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'sui_getObject',
        params: [
          pollId,
          {
            showContent: true,
            showType: true,
          }
        ]
      })
    });
    
    const pollData = await response.json();
    console.log('投票對象數據:', pollData);
    
    if (pollData.result?.data?.content) {
      const content = pollData.result.data.content;
      const commitsTableId = content.fields.value.fields.commits.fields.id.id;
      console.log('Commits Table ID:', commitsTableId);
      
      // 檢查用戶的 commit
      const commitResponse = await fetch('https://fullnode.testnet.sui.io:443', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'sui_getDynamicFieldObject',
          params: [
            commitsTableId,
            {
              type: "address",
              value: userAddress
            }
          ]
        })
      });
      
      const commitData = await commitResponse.json();
      console.log('用戶 Commit 數據:', commitData);
      
      if (commitData.result?.data) {
        console.log('✅ 找到用戶的投票提交！');
        return true;
      } else {
        console.log('❌ 沒有找到用戶的投票提交');
        console.log('錯誤:', commitData.error);
        return false;
      }
    }
  } catch (error) {
    console.error('調試查詢失敗:', error);
    return false;
  }
};

// 在瀏覽器控制台中使用此函數進行調試
if (typeof window !== 'undefined') {
  (window as any).debugUserVote = debugUserVote;
}