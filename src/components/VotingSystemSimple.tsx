import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ConnectButton,
  useCurrentAccount,
} from "@mysten/dapp-kit";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetVotingPolls,
  useGetUserVotes,
  useCreateVotingPoll,
  useCommitVote,
  useRevealVote,
  useGetVotingStats,
  useForceAdvancePhase,
  generateSalt,
} from "@/hooks/queries/use-voting";
import { useGetUserVotingNFTs } from "@/hooks/queries/use-voting-nft";
import { useLocalVoteStorage } from "@/hooks/useLocalVoteStorage";
import { VotingDiagnostics } from "./VotingDiagnostics";
import { VotingResultsDetail } from "./VotingResultsDetail";
import { VotingPollCard } from "./VotingPollCard";
import { 
  Vote, 
  Plus, 
  Clock, 
  Award,
  Users,
  BarChart3,
  AlertTriangle,
  RefreshCw
} from "lucide-react";
import type { VotingPoll } from "@/types/voting";
import { toast } from "sonner";

export function VotingSystem() {
  const account = useCurrentAccount();
  const queryClient = useQueryClient();
  
  const { data: votingPolls = [] } = useGetVotingPolls();
  const { data: userVotes } = useGetUserVotes(account?.address);
  const { data: votingStats } = useGetVotingStats(account?.address);
  const { saveVoteData, getVoteData } = useLocalVoteStorage(account?.address);

  // 手動刷新數據的函數
  const refreshData = () => {
    if (account?.address) {
      console.log("🔄 手動刷新投票數據...");
      queryClient.invalidateQueries({ queryKey: ["userVotes"] });
      queryClient.invalidateQueries({ queryKey: ["votingStats"] });
      queryClient.invalidateQueries({ queryKey: ["votingPolls"] });
      toast.info("正在刷新數據...");
    }
  };

  // 添加調試輸出
  React.useEffect(() => {
    if (account?.address) {
      console.log("� VotingSystemSimple 組件調試信息:", {
        用戶地址: account.address,
        投票統計: votingStats,
        用戶投票數據: userVotes,
        投票總數: votingPolls.length,
        統計中的用戶投票數: votingStats?.userVotes,
        實際commits數量: userVotes?.commits.length || 0
      });
    }
  }, [account?.address, votingStats, userVotes, votingPolls.length]);

  const createPollMutation = useCreateVotingPoll();
  const commitVoteMutation = useCommitVote();
  const revealVoteMutation = useRevealVote();
  const forceAdvancePhaseMutation = useForceAdvancePhase();

  // 工具函數
  const getCurrentVotingPhase = (poll: VotingPoll): 'commit' | 'reveal' | 'ended' => {
    const currentTime = Date.now();
    if (currentTime <= poll.commitEndTime) {
      return 'commit';
    } else if (currentTime <= poll.revealEndTime) {
      return 'reveal';
    } else {
      return 'ended';
    }
  };

  const [selectedOption, setSelectedOption] = useState<number>(-1);
  
  // 創建投票的狀態
  const [newPollTitle, setNewPollTitle] = useState("");
  const [newPollDescription, setNewPollDescription] = useState("");
  const [newPollOptions, setNewPollOptions] = useState<string[]>(["", ""]);
  const [commitDuration, setCommitDuration] = useState(5); // 5分鐘
  const [revealDuration, setRevealDuration] = useState(5); // 5分鐘
  const [timeUnit, setTimeUnit] = useState<'minutes' | 'hours'>('minutes'); // 時間單位選擇
  const [showVoteDialog, setShowVoteDialog] = useState(false);
  const [votingPoll, setVotingPoll] = useState<VotingPoll | null>(null);
  
  // 詳細結果對話框的狀態
  const [showResultsDialog, setShowResultsDialog] = useState(false);
  const [selectedPollForResults, setSelectedPollForResults] = useState<VotingPoll | null>(null);
  
  // 控制標籤頁的狀態
  const [activeTab, setActiveTab] = useState("polls");

  // 獲取用戶的投票 NFT
  const { data: userVotingNFTs = [] } = useGetUserVotingNFTs();
  const hasNFTEligibility = userVotingNFTs.length > 0; // 改為基於實際的投票 NFT 數量

  const handleCreatePoll = async () => {
    if (!newPollTitle || !newPollDescription || newPollOptions.some(opt => !opt.trim())) {
      toast.error("請填寫所有必要欄位");
      return;
    }

    // 使用投票 NFT 作為創建證明
    if (userVotingNFTs.length === 0) {
      toast.error("您需要擁有投票 NFT 才能創建投票，請先到 '我的 NFT' 頁面領取");
      return;
    }
    
    await createPollMutation.mutateAsync({
      title: newPollTitle,
      description: newPollDescription,
      options: newPollOptions.filter(opt => opt.trim()),
      commitDuration: commitDuration * (timeUnit === 'hours' ? 60 * 60 * 1000 : 60 * 1000), // 分鐘或小時轉換為毫秒
      revealDuration: revealDuration * (timeUnit === 'hours' ? 60 * 60 * 1000 : 60 * 1000),
      requiredNFTType: "", // 空字符串表示不要求特定類型的 NFT
      minNFTCount: 1, // 至少需要1個投票 NFT
      nftProof: [userVotingNFTs[0].id], // 使用第一個投票 NFT 作為證明
    });

    // 重置表單
    setNewPollTitle("");
    setNewPollDescription("");
    setNewPollOptions(["", ""]);
    setCommitDuration(5);
    setRevealDuration(5);
    
    // 切換到所有投票標籤頁
    setActiveTab("polls");
  };

  const handleCommitVote = async () => {
    if (!votingPoll) return;
    
    if (selectedOption === -1) {
      toast.error("請選擇一個選項");
      return;
    }

    const salt = generateSalt();

    // 檢查用戶是否有投票 NFT
    if (userVotingNFTs.length === 0) {
      toast.error("您需要擁有投票 NFT 才能投票，請先到 '我的 NFT' 頁面領取");
      return;
    }

    try {
      await commitVoteMutation.mutateAsync({
        pollId: votingPoll.id,
        option: selectedOption,
        salt,
        nftIds: [userVotingNFTs[0].id], // 使用真實的投票 NFT ID
      });

      // 投票成功後，保存投票記錄到本地存儲
      if (account?.address) {
        const voteData = {
          pollId: votingPoll.id,
          option: selectedOption,
          timestamp: Date.now(),
          pollTitle: votingPoll.title,
          salt // 保存 salt 值用於後續揭露
        };
        saveVoteData(voteData);
        
        toast.success("投票提交成功！投票記錄已保存到本地。");
        
        // 立即刷新數據以顯示最新狀態
        setTimeout(() => {
          refreshData();
        }, 1000); // 1秒後刷新，確保區塊鏈交易已被處理
      }

      setSelectedOption(-1);
      setShowVoteDialog(false);
      setVotingPoll(null);
    } catch (error) {
      console.error("投票提交失敗:", error);
      toast.error("投票提交失敗，請重試");
    }
  };

  // TODO: 實現投票揭示功能
  // const handleRevealVote = async (pollId: string, commitId: string, option: number, salt: string) => {
  //   await revealVoteMutation.mutateAsync({ 
  //     pollId, 
  //     commitId, 
  //     option, 
  //     salt 
  //   });
  // };

  const addOption = () => {
    setNewPollOptions([...newPollOptions, ""]);
  };

  const removeOption = (index: number) => {
    if (newPollOptions.length > 2) {
      setNewPollOptions(newPollOptions.filter((_, i) => i !== index));
    }
  };

  // TODO: 實現時間格式化功能
  // const formatTimeRemaining = (timestamp: number) => {
  //   const now = Date.now();
  //   const remaining = timestamp - now;
  //   
  //   if (remaining <= 0) return "已結束";
  //   
  //   const hours = Math.floor(remaining / (1000 * 60 * 60));
  //   const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
  //   
  //   if (hours > 24) {
  //     const days = Math.floor(hours / 24);
  //     return `${days} 天 ${hours % 24} 小時`;
  //   }
  //   
  //   return `${hours} 小時 ${minutes} 分鐘`;
  // };

  // TODO: 實現階段顏色功能
  // const getPhaseColor = (phase: string) => {
  //   switch (phase) {
  //     case 'commit': return 'bg-blue-500';
  //     case 'reveal': return 'bg-yellow-500';
  //     case 'ended': return 'bg-gray-500';
  //     default: return 'bg-gray-500';
  //   }
  // };

  if (!account) {
    return (
      <div className="container mx-auto p-6">
        <Card className="max-w-md mx-auto">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2">
              <Vote className="h-6 w-6" />
              NFT 投票系統
            </CardTitle>
            <CardDescription>
              請連接您的錢包以參與 NFT 持有者投票
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <ConnectButton />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="mb-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
              <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-500 rounded-xl">
                <Vote className="h-8 w-8 text-white" />
              </div>
              <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                NFT 投票系統
              </span>
            </h1>
            <p className="text-gray-600 dark:text-gray-300 text-lg">
              基於 commit-reveal 機制的去中心化投票系統，僅限 NFT 持有者參與
            </p>
          </div>
          
          {/* 用戶錢包資訊卡片 */}
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-4 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg min-w-80">
            <div className="text-sm">
              <div className="font-medium text-gray-700 dark:text-gray-300">錢包地址</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 font-mono mt-1 break-all">{account.address}</div>
              <div className="mt-3 flex items-center justify-between">
                <span className="font-medium text-gray-700 dark:text-gray-300">已連接錢包</span>
                <span className="text-green-500 dark:text-green-400 font-semibold">✓ 已連接</span>
              </div>
            </div>
          </div>
        </div>
        
        {/* NFT 持有狀態提示 */}
        <div className="mb-6">
          {hasNFTEligibility ? (
            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white px-4 py-2 rounded-lg shadow-md">
              <div className="w-2 h-2 bg-white rounded-full"></div>
              您具備投票資格 ({userVotingNFTs.length} 個投票 NFT)
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-orange-500 to-red-500 text-white px-4 py-2 rounded-lg shadow-md">
              <AlertTriangle className="h-4 w-4" />
              需要持有投票 NFT 才能參與投票 (當前: {userVotingNFTs.length} 個)
            </div>
          )}
        </div>

        {/* 統計資訊 */}
        {votingStats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-4 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">總投票數</p>
                  <p className="text-2xl font-bold text-gray-800 dark:text-white">{votingStats.totalPolls}</p>
                </div>
                <div className="p-2 bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg">
                  <BarChart3 className="h-6 w-6 text-white" />
                </div>
              </div>
            </div>
            
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-4 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">進行中</p>
                  <p className="text-2xl font-bold text-gray-800 dark:text-white">{votingStats.activePolls}</p>
                </div>
                <div className="p-2 bg-gradient-to-r from-green-500 to-green-600 rounded-lg">
                  <Clock className="h-6 w-6 text-white" />
                </div>
              </div>
            </div>
            
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-4 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">我的投票</p>
                  <p className="text-2xl font-bold text-gray-800 dark:text-white">{votingStats.userVotes}</p>
                </div>
                <div className="p-2 bg-gradient-to-r from-purple-500 to-purple-600 rounded-lg">
                  <Users className="h-6 w-6 text-white" />
                </div>
              </div>
            </div>
            
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-4 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">我創建的</p>
                  <p className="text-2xl font-bold text-gray-800 dark:text-white">{votingStats.userCreatedPolls}</p>
                </div>
                <div className="p-2 bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg">
                  <Award className="h-6 w-6 text-white" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex justify-center mb-6">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-1 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
            <TabsList className="grid w-full grid-cols-4 bg-transparent gap-1 h-auto">
              <TabsTrigger 
                value="polls" 
                className="data-[state=active]:!bg-gradient-to-r data-[state=active]:!from-blue-500 data-[state=active]:!to-purple-500 data-[state=active]:!text-white data-[state=active]:!shadow-lg transition-all duration-200 rounded-lg px-6 py-3 h-auto text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-700/50"
              >
                所有投票
              </TabsTrigger>
              <TabsTrigger 
                value="my-votes"
                className="data-[state=active]:!bg-gradient-to-r data-[state=active]:!from-blue-500 data-[state=active]:!to-purple-500 data-[state=active]:!text-white data-[state=active]:!shadow-lg transition-all duration-200 rounded-lg px-6 py-3 h-auto text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-700/50"
              >
                我的投票
              </TabsTrigger>
              <TabsTrigger 
                value="create"
                className="data-[state=active]:!bg-gradient-to-r data-[state=active]:!from-blue-500 data-[state=active]:!to-purple-500 data-[state=active]:!text-white data-[state=active]:!shadow-lg transition-all duration-200 rounded-lg px-6 py-3 h-auto text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-700/50"
              >
                創建投票
              </TabsTrigger>
              <TabsTrigger 
                value="diagnostics"
                className="data-[state=active]:!bg-gradient-to-r data-[state=active]:!from-red-500 data-[state=active]:!to-orange-500 data-[state=active]:!text-white data-[state=active]:!shadow-lg transition-all duration-200 rounded-lg px-6 py-3 h-auto text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-700/50"
              >
                診斷
              </TabsTrigger>
            </TabsList>
          </div>

          {/* 刷新按鈕 */}
          <div className="flex justify-end">
            <Button
              onClick={refreshData}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              刷新數據
            </Button>
          </div>
        </div>

        <TabsContent value="polls" className="space-y-4">
          <div className="grid gap-4">
            {votingPolls.map((poll) => {
              const phase = getCurrentVotingPhase(poll);
              const userCommit = userVotes?.commits.find(c => c.pollId === poll.id);
              const userReveal = userVotes?.reveals.find(r => r.pollId === poll.id);
              
              return (
                <VotingPollCard
                  key={poll.id}
                  poll={poll}
                  userCommit={userCommit}
                  userReveal={userReveal}
                  hasNFTEligibility={hasNFTEligibility}
                  phase={phase}
                  setVotingPoll={setVotingPoll}
                  setShowVoteDialog={setShowVoteDialog}
                  getVoteData={getVoteData}
                  revealVoteMutation={revealVoteMutation}
                  setSelectedPollForResults={setSelectedPollForResults}
                  setShowResultsDialog={setShowResultsDialog}
                  forceAdvancePhaseMutation={forceAdvancePhaseMutation}
                  currentUserAddress={account?.address}
                />
              );
            })}
            
            
            {votingPolls.length === 0 && (
              <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-2xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
                <div className="text-center py-12">
                  <div className="mb-4">
                    <div className="w-16 h-16 bg-gradient-to-r from-gray-400 to-gray-500 rounded-full flex items-center justify-center mx-auto">
                      <Vote className="h-8 w-8 text-white" />
                    </div>
                  </div>
                  <p className="text-gray-500 dark:text-gray-400 text-lg">目前沒有進行中的投票</p>
                  <p className="text-gray-400 dark:text-gray-500 text-sm mt-2">您可以創建第一個投票來開始</p>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="my-votes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>我的投票記錄</CardTitle>
              <CardDescription>
                查看您參與過的所有投票
              </CardDescription>
            </CardHeader>
            <CardContent>
              {userVotes?.commits.length === 0 ? (
                <p className="text-gray-500 text-center py-4">您還沒有參與任何投票</p>
              ) : (
                <div className="space-y-4">
                  {userVotes?.commits.map((commit) => {
                    const poll = votingPolls.find(p => p.id === commit.pollId);
                    const reveal = userVotes?.reveals.find(r => r.commitId === commit.id);
                    
                    return (
                      <div key={commit.id} className="border rounded-lg p-4">
                        <h4 className="font-medium">{poll?.title || commit.pollId}</h4>
                        <div className="flex justify-between items-center mt-2">
                          <span className="text-sm text-gray-600">
                            提交時間: {new Date(commit.timestamp).toLocaleString()}
                          </span>
                          <Badge variant={reveal ? "default" : "secondary"}>
                            {reveal ? "已揭露" : "待揭露"}
                          </Badge>
                        </div>
                        
                        {reveal && (
                          <div className="mt-2 text-sm">
                            <span className="text-gray-600">投票選項: </span>
                            <span className="font-medium">
                              {poll?.options[reveal.option] || `選項 ${reveal.option + 1}`}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="create" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5" />
                創建新投票
              </CardTitle>
              <CardDescription>
                創建一個新的投票提案，只有 NFT 持有者可以參與投票
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!hasNFTEligibility ? (
                <div className="text-center py-8">
                  <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
                  <p className="text-gray-600 mb-4">您需要持有 NFT 才能創建投票</p>
                  <p className="text-sm text-gray-500">
                    請先在 NFT 市場購買或獲得 NFT
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="poll-title">投票標題 *</Label>
                    <Input
                      id="poll-title"
                      placeholder="輸入投票標題"
                      value={newPollTitle}
                      onChange={(e) => setNewPollTitle(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="poll-description">投票描述 *</Label>
                    <textarea
                      id="poll-description"
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none"
                      rows={4}
                      placeholder="描述投票的詳細內容..."
                      value={newPollDescription}
                      onChange={(e) => setNewPollDescription(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label>投票選項 *</Label>
                    <div className="space-y-2 mt-2">
                      {newPollOptions.map((option, index) => (
                        <div key={index} className="flex gap-2">
                          <Input
                            placeholder={`選項 ${index + 1}`}
                            value={option}
                            onChange={(e) => {
                              const newOptions = [...newPollOptions];
                              newOptions[index] = e.target.value;
                              setNewPollOptions(newOptions);
                            }}
                          />
                          {newPollOptions.length > 2 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => removeOption(index)}
                            >
                              移除
                            </Button>
                          )}
                        </div>
                      ))}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={addOption}
                        className="w-full"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        添加選項
                      </Button>
                    </div>
                  </div>

                  <div>
                    <Label>時間單位</Label>
                    <div className="flex gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => setTimeUnit('minutes')}
                        className={`px-3 py-1 rounded text-sm ${
                          timeUnit === 'minutes' 
                            ? 'bg-blue-500 text-white' 
                            : 'bg-gray-200 text-gray-700'
                        }`}
                      >
                        分鐘
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimeUnit('hours')}
                        className={`px-3 py-1 rounded text-sm ${
                          timeUnit === 'hours' 
                            ? 'bg-blue-500 text-white' 
                            : 'bg-gray-200 text-gray-700'
                        }`}
                      >
                        小時
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="commit-duration">
                        提交期限 ({timeUnit === 'hours' ? '小時' : '分鐘'})
                      </Label>
                      <Input
                        id="commit-duration"
                        type="number"
                        min="1"
                        max={timeUnit === 'hours' ? "168" : "1440"}
                        value={commitDuration}
                        onChange={(e) => setCommitDuration(Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="reveal-duration">
                        揭露期限 ({timeUnit === 'hours' ? '小時' : '分鐘'})
                      </Label>
                      <Input
                        id="reveal-duration"
                        type="number"
                        min="1"
                        max={timeUnit === 'hours' ? "168" : "1440"}
                        value={revealDuration}
                        onChange={(e) => setRevealDuration(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <Button 
                    onClick={handleCreatePoll}
                    disabled={createPollMutation.isPending}
                    className="w-full"
                  >
                    {createPollMutation.isPending ? "創建中..." : "創建投票"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="diagnostics" className="space-y-4">
          <VotingDiagnostics />
        </TabsContent>
      </Tabs>

      {/* 投票對話框 */}
      <Dialog open={showVoteDialog} onOpenChange={setShowVoteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>提交投票 - {votingPoll?.title}</DialogTitle>
            <DialogDescription>
              選擇您的投票選項。此階段您的選擇會被加密，需要在揭露階段公開。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>選擇選項:</Label>
              <div className="space-y-2 mt-2">
                {votingPoll?.options.map((option, index) => (
                  <label key={index} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="vote-option"
                      value={index}
                      checked={selectedOption === index}
                      onChange={() => setSelectedOption(index)}
                      className="radio"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </div>
            <Button 
              onClick={handleCommitVote}
              disabled={selectedOption === -1 || commitVoteMutation.isPending}
              className="w-full"
            >
              {commitVoteMutation.isPending ? "提交中..." : "確認提交投票"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 詳細投票結果對話框 */}
      <Dialog open={showResultsDialog} onOpenChange={setShowResultsDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              投票結果詳情
            </DialogTitle>
            <DialogDescription>
              查看投票的詳細結果和統計分析
            </DialogDescription>
          </DialogHeader>
          {selectedPollForResults && (
            <VotingResultsDetail 
              pollId={selectedPollForResults.id}
              poll={selectedPollForResults}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
