import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useGetPollStats } from "@/hooks/queries/use-voting";
import { 
  TrendingUp, 
  Award, 
  Users, 
  BarChart3,
  Eye,
  PieChart,
  Calendar 
} from "lucide-react";

interface VotingResultsDetailProps {
  pollId: string;
  poll: {
    title: string;
    description: string;
    creator: string;
    startTime: number;
    commitEndTime: number;
    revealEndTime: number;
    options: string[];
  };
}

export const VotingResultsDetail: React.FC<VotingResultsDetailProps> = ({ 
  pollId, 
  poll 
}) => {
  const { data: pollStats, isLoading } = useGetPollStats(pollId);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            <div className="space-y-2">
              <div className="h-8 bg-gray-200 rounded"></div>
              <div className="h-8 bg-gray-200 rounded"></div>
              <div className="h-8 bg-gray-200 rounded"></div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!pollStats) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <div className="space-y-4">
            <div className="text-gray-500">
              <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium">無法獲取投票數據</p>
              <p className="text-sm">請稍後重試或檢查網路連接</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 檢查是否有人參與投票
  const hasParticipants = pollStats.commitsCount > 0;
  const hasResults = pollStats.results && pollStats.results.some(r => r > 0);
  
  // 根據當前時間判斷投票階段
  const currentTime = Date.now();
  const isCommitPhase = currentTime <= poll.commitEndTime;
  
  // 根據階段決定顯示的投票數
  const displayVoteCount = isCommitPhase ? pollStats.commitsCount : pollStats.totalVotes;

  // 如果沒有人參與投票的情況
  if (!hasParticipants) {
    return (
      <div className="space-y-6">
        {/* 投票基本信息 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-gray-400" />
              投票結果 - {poll.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <Users className="h-8 w-8 text-gray-400" />
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">總投票數</p>
                  <p className="text-2xl font-bold text-gray-400">0</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <Eye className="h-8 w-8 text-gray-400" />
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">參與率</p>
                  <p className="text-2xl font-bold text-gray-400">0%</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <PieChart className="h-8 w-8 text-gray-400" />
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">選項數量</p>
                  <p className="text-2xl font-bold text-gray-400">{poll.options.length}</p>
                </div>
              </div>
            </div>

            {/* 投票時間線 */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                投票時間線
              </h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>投票開始:</span>
                  <span>{new Date(poll.startTime).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>提交截止:</span>
                  <span>{new Date(poll.commitEndTime).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>揭露截止:</span>
                  <span>{new Date(poll.revealEndTime).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 無人參與的說明 */}
        <Card>
          <CardContent className="p-8 text-center">
            <div className="space-y-4">
              <div className="w-20 h-20 mx-auto bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
                <Users className="h-10 w-10 text-gray-400" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  此次投票無人參與
                </h3>
                <p className="text-gray-500 dark:text-gray-400 mb-4">
                  在投票期間內，沒有符合條件的用戶提交投票。
                </p>
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-4">
                  <h4 className="font-medium text-blue-800 dark:text-blue-200 mb-2">可能的原因：</h4>
                  <ul className="text-sm text-blue-700 dark:text-blue-300 space-y-1 text-left">
                    <li>• 投票門檻設置過高（需要特定 NFT）</li>
                    <li>• 投票時間設置不當</li>
                    <li>• 社群參與度較低</li>
                    <li>• 投票主題關注度不高</li>
                  </ul>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 顯示所有選項（但沒有投票結果） */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-gray-400" />
              投票選項
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {poll.options.map((option, index) => (
                <div key={index} className="p-4 rounded-lg border-2 border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-white bg-gray-400">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium text-gray-700 dark:text-gray-300">
                          {option}
                        </h3>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-gray-400">0</p>
                      <p className="text-sm text-gray-400">0%</p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Progress value={0} className="h-3 bg-gray-200" />
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>0 票</span>
                      <span>0.00%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            {/* 統計摘要 */}
            <div className="mt-6 bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <h4 className="font-medium mb-3">統計摘要</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-600 dark:text-gray-300">投票期間</p>
                  <p className="font-medium">
                    {Math.ceil((poll.revealEndTime - poll.startTime) / (1000 * 60 * 60 * 24))} 天
                  </p>
                </div>
                <div>
                  <p className="text-gray-600 dark:text-gray-300">提交階段</p>
                  <p className="font-medium">0 人參與</p>
                </div>
                <div>
                  <p className="text-gray-600 dark:text-gray-300">揭露階段</p>
                  <p className="font-medium">0 人完成</p>
                </div>
                <div>
                  <p className="text-gray-600 dark:text-gray-300">最終結果</p>
                  <p className="font-medium">無結果</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 如果有人參與但沒有結果（可能在等待揭露階段）
  if (!hasResults) {
    return (
      <div className="space-y-6">
        {/* 投票基本信息 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-yellow-500" />
              投票結果 - {poll.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <Users className="h-8 w-8 text-blue-500" />
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">已提交投票</p>
                  <p className="text-2xl font-bold text-blue-600">{pollStats.commitsCount}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                <Eye className="h-8 w-8 text-yellow-500" />
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">已揭露投票</p>
                  <p className="text-2xl font-bold text-yellow-600">{pollStats.revealsCount}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <PieChart className="h-8 w-8 text-purple-500" />
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">揭露率</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {pollStats.revealParticipationRate.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 等待揭露的提示 */}
        <Card>
          <CardContent className="p-8 text-center">
            <div className="space-y-4">
              <div className="w-20 h-20 mx-auto bg-yellow-100 dark:bg-yellow-900/20 rounded-full flex items-center justify-center">
                <Eye className="h-10 w-10 text-yellow-500" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  等待投票者揭露結果
                </h3>
                <p className="text-gray-500 dark:text-gray-400 mb-4">
                  有 {pollStats.commitsCount} 人提交了投票，但只有 {pollStats.revealsCount} 人完成了揭露。
                </p>
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-lg p-4">
                  <p className="text-sm text-yellow-700 dark:text-yellow-300">
                    最終結果將在更多投票者完成揭露後顯示，或等待揭露期結束後由系統計算。
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 正常的有結果情況 - 這裡已經確認 pollStats.results 不為 null
  const maxVotes = Math.max(...pollStats.results!);
  const winners = pollStats.results!
    .map((votes, index) => ({ index, votes, option: poll.options[index] }))
    .filter(item => item.votes === maxVotes);

  return (
    <div className="space-y-6">
      {/* 投票基本信息 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-5 w-5 text-yellow-500" />
            投票結果 - {poll.title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <Users className="h-8 w-8 text-blue-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-300">總投票數</p>
                <p className="text-2xl font-bold text-blue-600">{displayVoteCount}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <Eye className="h-8 w-8 text-green-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-300">揭露率</p>
                <p className="text-2xl font-bold text-green-600">
                  {pollStats.revealParticipationRate.toFixed(1)}%
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
              <PieChart className="h-8 w-8 text-purple-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-300">選項數量</p>
                <p className="text-2xl font-bold text-purple-600">{poll.options.length}</p>
              </div>
            </div>
          </div>

          {/* 投票時間線 */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
            <h4 className="font-medium mb-3 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              投票時間線
            </h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>投票開始:</span>
                <span>{new Date(poll.startTime).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>提交截止:</span>
                <span>{new Date(poll.commitEndTime).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>揭露截止:</span>
                <span>{new Date(poll.revealEndTime).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 獲勝結果展示 */}
      {winners.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-600">
              <TrendingUp className="h-5 w-5" />
              {winners.length === 1 ? '獲勝選項' : '並列獲勝選項'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {winners.map((winner) => (
                <div key={winner.index} className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-200 dark:border-green-700 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-green-500 text-white rounded-full flex items-center justify-center font-bold">
                        {winner.index + 1}
                      </div>
                      <div>
                        <h3 className="font-semibold text-green-800 dark:text-green-200">
                          {winner.option}
                        </h3>
                        <p className="text-sm text-green-600 dark:text-green-300">
                          {displayVoteCount > 0 ? ((winner.votes / displayVoteCount) * 100).toFixed(1) : '0.0'}% 得票率
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-green-600">{winner.votes}</p>
                      <p className="text-sm text-green-500">票</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 詳細投票結果 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            詳細投票分析
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {poll.options.map((option, index) => {
              const votes = pollStats.results?.[index] || 0;
              const percentage = displayVoteCount > 0 ? (votes / displayVoteCount) * 100 : 0;
              const isWinner = votes === maxVotes && votes > 0;
              const isLoser = pollStats.results && votes === Math.min(...pollStats.results.filter(v => v >= 0));
              
              return (
                <div key={index} className={`p-4 rounded-lg border-2 transition-all ${
                  isWinner 
                    ? 'border-green-300 bg-green-50 dark:bg-green-900/20' 
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${
                        isWinner ? 'bg-green-500' : 
                        isLoser ? 'bg-gray-400' : 'bg-blue-500'
                      }`}>
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <h3 className={`font-medium ${
                          isWinner ? 'text-green-800 dark:text-green-200' : 'text-gray-800 dark:text-gray-200'
                        }`}>
                          {option}
                        </h3>
                        {isWinner && (
                          <Badge variant="outline" className="text-green-600 border-green-300 mt-1">
                            <Award className="h-3 w-3 mr-1" />
                            獲勝選項
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-xl font-bold ${
                        isWinner ? 'text-green-600' : 'text-gray-700 dark:text-gray-300'
                      }`}>
                        {votes}
                      </p>
                      <p className={`text-sm ${
                        isWinner ? 'text-green-500' : 'text-gray-500'
                      }`}>
                        {percentage.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Progress 
                      value={percentage} 
                      className={`h-3 ${isWinner ? 'bg-green-100' : 'bg-gray-100'}`}
                    />
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>{votes} 票</span>
                      <span>{percentage.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          
          {/* 統計摘要 */}
          <div className="mt-6 bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
            <h4 className="font-medium mb-3">統計摘要</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-gray-600 dark:text-gray-300">投票期間</p>
                <p className="font-medium">
                  {Math.ceil((poll.revealEndTime - poll.startTime) / (1000 * 60 * 60 * 24))} 天
                </p>
              </div>
              <div>
                <p className="text-gray-600 dark:text-gray-300">提交階段</p>
                <p className="font-medium">{pollStats.commitsCount} 人參與</p>
              </div>
              <div>
                <p className="text-gray-600 dark:text-gray-300">揭露階段</p>
                <p className="font-medium">{pollStats.revealsCount} 人完成</p>
              </div>
              <div>
                <p className="text-gray-600 dark:text-gray-300">最高得票</p>
                <p className="font-medium">{maxVotes} 票</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};