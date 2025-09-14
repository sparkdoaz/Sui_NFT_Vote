import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCurrentAccount, useSuiClient } from "@mysten/dapp-kit";
import { useGetVotingPolls } from "@/hooks/queries/use-voting";
import { VOTING_REGISTRY_ID, VOTING_PACKAGE_ID } from "@/lib/voting-const";
import { debugLocalStorage, cleanInvalidLocalStorage, debugSpecificError, analyzeSaltPatterns } from '../debug-local-storage';
import { toast } from "sonner";

interface DiagnosticError {
  type: string;
  error: string;
  pollId?: string;
}

interface PollDiagnostic {
  id: string;
  title: string;
  creator: string;
  status: string;
  exists: boolean;
  type?: string;
  hasContent: boolean;
  version?: string;
  details?: {
    commitEndTime?: string;
    revealEndTime?: string;
    startTime?: string;
    status?: string;
    commitsSize?: number;
    revealsSize?: number;
  };
}

interface DiagnosticResults {
  timestamp: string;
  userAccount: string;
  votingRegistry: string;
  packageId: string;
  polls: PollDiagnostic[];
  registryStatus: {
    exists: boolean;
    type?: string;
    hasContent: boolean;
    version?: string;
  } | null;
  errors: DiagnosticError[];
}

export const VotingDiagnostics: React.FC = () => {
  const account = useCurrentAccount();
  const suiClient = useSuiClient();
  const { data: votingPolls = [], isLoading, error } = useGetVotingPolls();
  const [diagnostics, setDiagnostics] = React.useState<DiagnosticResults | null>(null);

  const testVoteSubmission = async () => {
    if (!account || !diagnostics?.polls.length) return;
    
    const firstPoll = diagnostics.polls[0];
    console.log("🧪 測試投票提交...", {
      pollId: firstPoll.id,
      pollTitle: firstPoll.title,
      userAddress: account.address
    });

    try {
      // 檢查投票對象的詳細狀態
      const pollObject = await suiClient.getObject({
        id: firstPoll.id,
        options: {
          showContent: true,
          showType: true,
        },
      });

      console.log("📊 投票對象詳細信息:", pollObject);

      // 檢查用戶是否已經投票
      if (pollObject.data?.content) {
        const content = pollObject.data.content as { 
          fields?: { 
            value?: { 
              fields?: {
                commits?: { fields?: { id?: { id?: string } } };
                reveals?: { fields?: { id?: { id?: string } } };
                commit_end_time?: string;
                reveal_end_time?: string;
                start_time?: string;
                status?: string;
              }
            } 
          } 
        };

        if (content.fields?.value?.fields) {
          const fields = content.fields.value.fields;
          
          // 檢查時間
          const currentTime = Date.now();
          const commitEndTime = fields.commit_end_time ? parseInt(String(fields.commit_end_time)) : 0;
          const revealEndTime = fields.reveal_end_time ? parseInt(String(fields.reveal_end_time)) : 0;
          
          console.log("⏰ 時間檢查:", {
            現在時間: currentTime,
            現在時間格式化: new Date(currentTime).toLocaleString(),
            提交截止時間: commitEndTime,
            提交截止格式化: new Date(commitEndTime).toLocaleString(),
            揭露截止時間: revealEndTime,
            揭露截止格式化: new Date(revealEndTime).toLocaleString(),
            是否在提交期: currentTime <= commitEndTime,
            投票狀態: fields.status
          });

          // 檢查是否已經投票
          if (fields.commits?.fields?.id?.id) {
            const commitsTableId = fields.commits.fields.id.id;
            console.log("🔍 檢查是否已經投票，commits table ID:", commitsTableId);
            
            try {
              const existingVote = await suiClient.getDynamicFieldObject({
                parentId: commitsTableId,
                name: {
                  type: "address",
                  value: account.address,
                },
              });

              if (existingVote.data?.content) {
                console.log("❌ 發現已存在的投票:", existingVote);
                console.log("🚫 錯誤原因：您已經在這個投票中投過票了！");
                return;
              } else {
                console.log("✅ 尚未投票，可以進行投票");
              }
            } catch (err) {
              console.log("✅ 檢查投票記錄時出錯（可能表示尚未投票）:", err);
            }
          }

          // 檢查投票階段
          if (currentTime > commitEndTime) {
            console.log("❌ 錯誤原因：投票的提交階段已經結束");
            return;
          }

          if (String(fields.status) !== "0") {
            console.log("❌ 錯誤原因：投票不在活躍狀態，當前狀態:", fields.status);
            return;
          }

          console.log("✅ 所有檢查通過，應該可以進行投票");
        }
      }

      // 嘗試獲取當前時間和投票時間限制
      const currentTime = Date.now();
      console.log("⏰ 當前時間:", currentTime, new Date(currentTime).toLocaleString());

      console.log("✅ 測試準備完成，建議檢查以上信息");
      
    } catch (error) {
      console.error("❌ 測試投票時發生錯誤:", error);
    }
  };

  const runDiagnostics = async () => {
    console.log("🔧 開始運行投票系統診斷...");
    
    const results: DiagnosticResults = {
      timestamp: new Date().toISOString(),
      userAccount: account?.address || "未連接",
      votingRegistry: VOTING_REGISTRY_ID,
      packageId: VOTING_PACKAGE_ID,
      polls: [],
      registryStatus: null,
      errors: []
    };

    try {
      // 1. 檢查投票註冊表
      console.log("📋 檢查投票註冊表...");
      const registryObject = await suiClient.getObject({
        id: VOTING_REGISTRY_ID,
        options: {
          showContent: true,
          showType: true,
        },
      });

      results.registryStatus = {
        exists: !!registryObject.data,
        type: registryObject.data?.type || undefined,
        hasContent: !!registryObject.data?.content,
        version: registryObject.data?.version,
      };

      // 2. 檢查每個投票
      console.log(`🗳️ 檢查 ${votingPolls.length} 個投票...`);
      for (const poll of votingPolls) {
        try {
          console.log(`正在檢查投票: ${poll.title} (${poll.id})`);
          
          const pollObject = await suiClient.getObject({
            id: poll.id,
            options: {
              showContent: true,
              showType: true,
              showDisplay: true,
            },
          });

          // 獲取投票的詳細內容
          let pollDetails: {
            commitEndTime?: string;
            revealEndTime?: string;
            startTime?: string;
            status?: string;
            commitsSize?: number;
            revealsSize?: number;
          } | undefined = undefined;
          
          if (pollObject.data?.content) {
            try {
              const content = pollObject.data.content as { 
                fields?: { 
                  value?: { 
                    fields?: Record<string, unknown>
                  } 
                } 
              };
              console.log(`投票 ${poll.id} 的完整內容:`, content);
              
              // 檢查投票階段和時間
              if (content.fields?.value?.fields) {
                const fields = content.fields.value.fields;
                pollDetails = {
                  commitEndTime: String(fields.commit_end_time || ''),
                  revealEndTime: String(fields.reveal_end_time || ''),
                  startTime: String(fields.start_time || ''),
                  status: String(fields.status || ''),
                  commitsSize: Number(String(fields.commits).match(/size.*?(\d+)/)?.[1] || 0),
                  revealsSize: Number(String(fields.reveals).match(/size.*?(\d+)/)?.[1] || 0),
                };
                console.log(`投票 ${poll.id} 詳細信息:`, pollDetails);
              }
            } catch (err) {
              console.log(`解析投票 ${poll.id} 內容時出錯:`, err);
            }
          }

          results.polls.push({
            id: poll.id,
            title: poll.title,
            creator: poll.creator,
            status: poll.status,
            exists: !!pollObject.data,
            type: pollObject.data?.type || undefined,
            hasContent: !!pollObject.data?.content,
            version: pollObject.data?.version,
            details: pollDetails,
          });
        } catch (err) {
          console.error(`檢查投票 ${poll.id} 時出錯:`, err);
          results.errors.push({
            type: "poll_check",
            pollId: poll.id,
            error: err instanceof Error ? err.message : String(err)
          });
        }
      }

      console.log("✅ 診斷完成:", results);
      setDiagnostics(results);
    } catch (err) {
      console.error("❌ 診斷過程中發生錯誤:", err);
      results.errors.push({
        type: "diagnostic_error",
        error: err instanceof Error ? err.message : String(err)
      });
      setDiagnostics(results);
    }
  };

  const PollStatusBadge = ({ poll }: { poll: PollDiagnostic }) => {
    if (!poll.exists) {
      return <Badge variant="destructive">不存在</Badge>;
    }
    if (!poll.hasContent) {
      return <Badge variant="secondary">無內容</Badge>;
    }
    return <Badge variant="default">正常</Badge>;
  };

  return (
    <div className="space-y-6">
    <Card className="w-full">{/* 現有的診斷卡片 */}
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          🔧 投票系統診斷
        </CardTitle>
        <CardDescription>
          診斷投票系統的狀態和潛在問題
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button onClick={runDiagnostics} disabled={isLoading}>
            {isLoading ? "加載中..." : "運行診斷"}
          </Button>
          <Button 
            onClick={testVoteSubmission} 
            variant="outline"
            disabled={!account || diagnostics?.polls.length === 0}
          >
            測試投票提交
          </Button>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <h4 className="font-medium text-red-800">加載錯誤</h4>
            <p className="text-red-600">{error.message}</p>
          </div>
        )}

        {diagnostics && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h4 className="font-medium">基本信息</h4>
                <div className="text-sm space-y-1">
                  <p>用戶地址: {diagnostics.userAccount}</p>
                  <p>註冊表 ID: {diagnostics.votingRegistry}</p>
                  <p>包 ID: {diagnostics.packageId}</p>
                  <p>診斷時間: {new Date(diagnostics.timestamp).toLocaleString()}</p>
                </div>
              </div>
              
              <div>
                <h4 className="font-medium">註冊表狀態</h4>
                <div className="text-sm space-y-1">
                  <p>存在: {diagnostics.registryStatus?.exists ? "✅" : "❌"}</p>
                  <p>有內容: {diagnostics.registryStatus?.hasContent ? "✅" : "❌"}</p>
                  <p>版本: {diagnostics.registryStatus?.version || "N/A"}</p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-medium mb-2">投票狀態 ({diagnostics.polls.length})</h4>
              <div className="space-y-2">
                {diagnostics.polls.map((poll: PollDiagnostic) => (
                  <div key={poll.id} className="flex items-center justify-between p-2 border rounded">
                    <div className="flex-1">
                      <p className="font-medium">{poll.title}</p>
                      <p className="text-sm text-gray-600">{poll.id}</p>
                      <div className="text-xs text-gray-500 mt-1">
                        <span>創建者: {poll.creator}</span> | 
                        <span className="ml-1">狀態: {poll.status}</span>
                        {poll.version && <span className="ml-1">| 版本: {poll.version}</span>}
                      </div>
                    </div>
                    <PollStatusBadge poll={poll} />
                  </div>
                ))}
              </div>
              
              {/* 添加詳細的投票信息 */}
              {diagnostics.polls.length > 0 && (
                <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <h5 className="font-medium text-blue-800 dark:text-blue-200 mb-2">投票詳細信息</h5>
                  {diagnostics.polls.map((poll: PollDiagnostic) => (
                    <div key={poll.id} className="text-sm space-y-1">
                      <p><strong>標題:</strong> {poll.title}</p>
                      <p><strong>ID:</strong> {poll.id}</p>
                      <p><strong>創建者:</strong> {poll.creator}</p>
                      <p><strong>是否是您創建:</strong> {poll.creator.toLowerCase() === diagnostics.userAccount.toLowerCase() ? "✅ 是" : "❌ 否"}</p>
                      <p><strong>對象狀態:</strong> {poll.exists ? "存在" : "不存在"} | {poll.hasContent ? "有內容" : "無內容"}</p>
                      {poll.type && <p><strong>對象類型:</strong> {poll.type}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {diagnostics.errors.length > 0 && (
              <div>
                <h4 className="font-medium mb-2 text-red-600">錯誤 ({diagnostics.errors.length})</h4>
                <div className="space-y-2">
                  {diagnostics.errors.map((error: DiagnosticError, index: number) => (
                    <div key={index} className="p-2 bg-red-50 border border-red-200 rounded">
                      <p className="font-medium">{error.type}</p>
                      <p className="text-sm">{error.error}</p>
                      {error.pollId && <p className="text-xs text-gray-600">投票 ID: {error.pollId}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>

    {/* 本地存儲調試工具 */}
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="h-2 w-2 bg-orange-500 rounded-full"></span>
          本地存儲調試
        </CardTitle>
        <CardDescription>
          檢查和清理瀏覽器本地存儲中的投票數據，解決可能的數據問題
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <h4 className="font-medium text-yellow-800 dark:text-yellow-200 mb-2">
              🚨 投票揭露失敗問題修復
            </h4>
            <p className="text-yellow-700 dark:text-yellow-300 text-sm mb-3">
              如果您遇到"Invalid u64 value"錯誤，特別是數值 88690020328824208586904690030104065789694398357878759152905746497802104817886，這通常是數據解析錯誤。
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  console.log("=== 開始調試本地存儲 ===");
                  debugLocalStorage();
                  toast.success("本地存儲調試信息已輸出到控制台");
                }}
                className="border-yellow-300 text-yellow-700 hover:bg-yellow-100 dark:border-yellow-600 dark:text-yellow-300 dark:hover:bg-yellow-900/30"
              >
                🔍 檢查本地數據
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  console.log("=== 調試特定錯誤值 ===");
                  debugSpecificError();
                  toast.success("特定錯誤值分析已輸出到控制台");
                }}
                className="border-purple-300 text-purple-700 hover:bg-purple-100 dark:border-purple-600 dark:text-purple-300 dark:hover:bg-purple-900/30"
              >
                🐛 分析錯誤值
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  console.log("=== 開始清理無效的本地存儲數據 ===");
                  const cleanedCount = cleanInvalidLocalStorage();
                  if (cleanedCount > 0) {
                    toast.success(`已清理 ${cleanedCount} 個無效的本地存儲記錄`);
                  } else {
                    toast.info("沒有發現需要清理的無效數據");
                  }
                }}
                className="border-red-300 text-red-700 hover:bg-red-100 dark:border-red-600 dark:text-red-300 dark:hover:bg-red-900/30"
              >
                🗑️ 清理無效數據
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  console.log("=== 分析 Salt 生成規律 ===");
                  analyzeSaltPatterns();
                  toast.success("Salt 分析結果已輸出到控制台");
                }}
                className="border-blue-300 text-blue-700 hover:bg-blue-100 dark:border-blue-600 dark:text-blue-300 dark:hover:bg-blue-900/30"
              >
                🧂 分析 Salt 規律
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  console.log("=== 🔍 調試揭露投票問題 ===");
                  
                  // 檢查本地存儲中的投票數據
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
                    toast.info("沒有找到本地投票數據");
                  } else {
                    console.log(`\n發現 ${voteKeys.length} 個投票數據項目`);
                    toast.success(`分析了 ${voteKeys.length} 個投票記錄，結果已輸出到控制台`);
                  }
                }}
                className="border-orange-300 text-orange-700 hover:bg-orange-100 dark:border-orange-600 dark:text-orange-300 dark:hover:bg-orange-900/30"
              >
                🔍 調試揭露問題
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const keys = [];
                  for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key?.startsWith('vote_')) {
                      keys.push(key);
                    }
                  }
                  
                  if (keys.length === 0) {
                    toast.info("沒有找到投票相關的本地存儲數據");
                    return;
                  }
                  
                  if (confirm(`確定要清除所有 ${keys.length} 個投票記錄嗎？這將刪除所有保存的投票salt，您將無法揭露之前的投票。`)) {
                    keys.forEach(key => localStorage.removeItem(key));
                    toast.success(`已清除所有 ${keys.length} 個投票記錄`);
                    console.log("已清除的投票記錄:", keys);
                  }
                }}
                className="border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-900/30"
              >
                🧹 清除所有投票記錄
              </Button>
            </div>
          </div>
          
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <h4 className="font-medium text-blue-800 dark:text-blue-200 mb-2">
              💡 使用說明
            </h4>
            <ul className="text-blue-700 dark:text-blue-300 text-sm space-y-1">
              <li>• <strong>檢查本地數據</strong>：在瀏覽器控制台查看詳細的存儲數據信息</li>
              <li>• <strong>清理無效數據</strong>：自動刪除可能導致錯誤的異常數據</li>
              <li>• <strong>清除所有記錄</strong>：重置所有投票記錄（⚠️ 會丟失揭露信息）</li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
    </div>
  );
};