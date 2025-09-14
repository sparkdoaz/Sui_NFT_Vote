import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VotingStatsCard } from "./VotingStatsCard";
import { VotingPhaseProgress } from "./VotingPhaseProgress";
import { useGetPollStats } from "@/hooks/queries/use-voting";
import { 
  Eye, 
  EyeOff, 
  BarChart3,
  FastForward,
  SkipForward
} from "lucide-react";
import type { VotingPoll } from "@/types/voting";
import { toast } from "sonner";

interface VotingPollCardProps {
  poll: VotingPoll;
  userCommit: any;
  userReveal: any;
  hasNFTEligibility: boolean;
  phase: 'commit' | 'reveal' | 'ended';
  setVotingPoll: (poll: VotingPoll | null) => void;
  setShowVoteDialog: (show: boolean) => void;
  getVoteData: (pollId: string) => any;
  revealVoteMutation: any;
  setSelectedPollForResults: (poll: VotingPoll) => void;
  setShowResultsDialog: (show: boolean) => void;
  forceAdvancePhaseMutation: any;
  currentUserAddress?: string;
}

export const VotingPollCard: React.FC<VotingPollCardProps> = ({ 
  poll, 
  userCommit, 
  userReveal, 
  hasNFTEligibility, 
  phase,
  setVotingPoll,
  setShowVoteDialog,
  getVoteData,
  revealVoteMutation,
  setSelectedPollForResults,
  setShowResultsDialog,
  forceAdvancePhaseMutation,
  currentUserAddress
}) => {
  const { data: pollStats } = useGetPollStats(poll.id);
  
  // 檢查當前用戶是否是投票的創建者
  const isCreator = currentUserAddress && poll.creator.toLowerCase() === currentUserAddress.toLowerCase();

  return (
    <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-2xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden">
      <div className="p-6 space-y-6">
        {/* 投票標題和基本信息 */}
        <div className="flex justify-between items-start">
          <div className="flex-1">
            <h3 className="text-xl font-semibold text-gray-800 dark:text-white mb-2">{poll.title}</h3>
            <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
              {poll.description}
            </p>
          </div>
          <div className="flex flex-col items-end gap-3 ml-4">
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
              phase === 'commit' ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white' :
              phase === 'reveal' ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white' :
              'bg-gradient-to-r from-gray-500 to-gray-600 text-white'
            }`}>
              {phase === 'commit' && '提交階段'}
              {phase === 'reveal' && '揭露階段'}
              {phase === 'ended' && '已結束'}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              <span className="text-gray-600 dark:text-gray-300">
                創建者: {poll.creator.slice(0, 6)}...{poll.creator.slice(-4)}
              </span>
              {isCreator && (
                <Badge variant="outline" className="ml-2 border-orange-500 text-orange-600 bg-orange-50">
                  您的投票
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* 投票進度組件 */}
        <VotingPhaseProgress
          poll={{
            startTime: poll.startTime,
            commitEndTime: poll.commitEndTime,
            revealEndTime: poll.revealEndTime,
          }}
          currentPhase={phase}
          commitsCount={pollStats?.commitsCount || 0}
          revealsCount={pollStats?.revealsCount || 0}
        />

        {/* 使用網格布局，左側為主要信息，右側為統計 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 主要投票信息 - 占用 2/3 的空間 */}
          <div className="lg:col-span-2 space-y-4">
            {/* 選項列表 */}
            <div>
              <h4 className="font-medium mb-2">選項:</h4>
              <div className="space-y-1">
                {poll.options.map((option, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <span className="text-sm bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                      {index + 1}
                    </span>
                    <span>{option}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 投票按鈕 */}
            <div className="flex gap-2 flex-wrap">
              {phase === 'commit' && !userCommit && hasNFTEligibility && (
                <Button 
                  onClick={() => {
                    setVotingPoll(poll);
                    setShowVoteDialog(true);
                  }}
                  className="flex items-center gap-2"
                >
                  <EyeOff className="h-4 w-4" />
                  提交投票
                </Button>
              )}
              
              {phase === 'reveal' && userCommit && !userReveal && (
                <Button 
                  onClick={() => {
                    // 🔍 調試 userCommit 數據
                    console.log("🔍 VotingPollCard 調試 userCommit:", {
                      userCommit,
                      id: userCommit?.id,
                      idType: typeof userCommit?.id,
                      idLength: userCommit?.id ? userCommit.id.length : 0,
                      idValue: userCommit?.id
                    });

                    // 檢查是否是問題的 commitId
                    if (userCommit?.id && userCommit.id.includes('88690020328824208586904690030104065789694398357878759152905746497802104817886')) {
                      console.error("🚨 在 VotingPollCard 中發現問題的 commitId！");
                      toast.error("檢測到異常的 commit ID，請聯繫技術支持");
                      return;
                    }

                    // 從本地存儲獲取投票選項和保存的 salt
                    const localVoteData = getVoteData(poll.id);
                    if (localVoteData && localVoteData.salt && userCommit && currentUserAddress) {
                      
                      console.log("🔍 準備執行 reveal，參數:", {
                        pollId: poll.id,
                        commitId: userCommit.id,
                        option: localVoteData.option,
                        salt: localVoteData.salt, // 使用保存的 salt
                        userAddress: currentUserAddress
                      });

                      // 有本地數據和保存的 salt，直接揭露
                      revealVoteMutation.mutate({
                        pollId: poll.id,
                        commitId: userCommit.id, // 使用找到的 commit ID
                        option: localVoteData.option,
                        salt: localVoteData.salt, // 使用保存的 salt 而不是重新生成
                      });
                    } else {
                      // 沒有本地數據或鹽值，提示用戶
                      const missingData = [];
                      if (!localVoteData) missingData.push("投票選項");
                      if (localVoteData && !localVoteData.salt) missingData.push("鹽值");
                      toast.error(`無法找到本地保存的${missingData.join("和")}！請確保您在同一設備上投票，或手動輸入揭露信息。`);
                    }
                  }}
                  className="flex items-center gap-2"
                  variant="secondary"
                >
                  <Eye className="h-4 w-4" />
                  揭露投票
                </Button>
              )}
              
              {(phase === 'ended' || (phase === 'reveal' && userReveal)) && (
                <Button 
                  onClick={() => {
                    setSelectedPollForResults(poll);
                    setShowResultsDialog(true);
                  }}
                  className="flex items-center gap-2"
                  variant="outline"
                >
                  <BarChart3 className="h-4 w-4" />
                  查看結果
                </Button>
              )}
              
              {/* 創建者專用的階段推進按鈕 */}
              {isCreator && (
                <>
                  {phase === 'commit' && (
                    <Button 
                      onClick={() => {
                        if (confirm('確定要提前進入揭露階段嗎？此操作無法撤銷，將立即結束提交階段。')) {
                          forceAdvancePhaseMutation.mutate({ pollId: poll.id });
                        }
                      }}
                      className="flex items-center gap-2"
                      variant="outline"
                      size="sm"
                    >
                      <FastForward className="h-4 w-4" />
                      提前揭露
                    </Button>
                  )}
                  
                  {phase === 'reveal' && (
                    <Button 
                      onClick={() => {
                        if (confirm('確定要提前進入開票階段嗎？此操作無法撤銷，將立即結束揭露階段並開始計票。')) {
                          forceAdvancePhaseMutation.mutate({ pollId: poll.id });
                        }
                      }}
                      className="flex items-center gap-2"
                      variant="outline"
                      size="sm"
                    >
                      <SkipForward className="h-4 w-4" />
                      提前開票
                    </Button>
                  )}
                </>
              )}
              
              {/* 用戶狀態顯示 */}
              <div className="flex items-center gap-2 text-sm">
                {userCommit && (
                  <Badge variant="secondary" className="bg-blue-100 text-blue-700">
                    <EyeOff className="h-3 w-3 mr-1" />
                    已提交
                  </Badge>
                )}
                {userReveal && (
                  <Badge variant="secondary" className="bg-green-100 text-green-700">
                    <Eye className="h-3 w-3 mr-1" />
                    已揭露
                  </Badge>
                )}
              </div>
              
              {!hasNFTEligibility && (
                <Badge variant="destructive">
                  需要持有 NFT
                </Badge>
              )}
            </div>
          </div>

          {/* 統計信息 - 占用 1/3 的空間 */}
          <div className="lg:col-span-1">
            <VotingStatsCard 
              pollId={poll.id} 
              phase={phase} 
              hideDetails={phase !== 'ended'}
            />
          </div>
        </div>
      </div>
    </div>
  );
};