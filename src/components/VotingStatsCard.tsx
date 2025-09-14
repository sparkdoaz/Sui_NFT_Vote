import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useGetPollStats } from "@/hooks/queries/use-voting";
import { 
  Users, 
  Eye, 
  EyeOff, 
  BarChart3, 
  TrendingUp,
  Clock,
  CheckCircle 
} from "lucide-react";

interface VotingStatsCardProps {
  pollId: string;
  phase: 'commit' | 'reveal' | 'ended';
  hideDetails?: boolean;
}

export const VotingStatsCard: React.FC<VotingStatsCardProps> = ({ 
  pollId, 
  phase,
  hideDetails = false
}) => {
  const { data: pollStats, isLoading } = useGetPollStats(pollId);

  // 添加調試信息
  React.useEffect(() => {
    console.log(`🎯 VotingStatsCard 投票 ${pollId} 統計數據:`, {
      pollStats,
      isLoading,
      commitsCount: pollStats?.commitsCount
    });
  }, [pollId, pollStats, isLoading]);

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardContent className="p-4">
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            <div className="h-2 bg-gray-200 rounded"></div>
            <div className="h-2 bg-gray-200 rounded w-3/4"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!pollStats) {
    return null;
  }

  const getPhaseIcon = () => {
    switch (phase) {
      case 'commit':
        return <EyeOff className="h-4 w-4" />;
      case 'reveal':
        return <Eye className="h-4 w-4" />;
      case 'ended':
        return <CheckCircle className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  const getPhaseName = () => {
    switch (phase) {
      case 'commit':
        return '提交階段';
      case 'reveal':
        return '揭露階段';
      case 'ended':
        return '已結束';
      default:
        return '未知';
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
            投票統計
          </span>
          <Badge variant="outline" className="flex items-center gap-1">
            {getPhaseIcon()}
            {getPhaseName()}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 參與統計 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium">已提交投票</span>
            </div>
            <span className="text-lg font-bold text-blue-600">
              {pollStats.commitsCount}
            </span>
          </div>
          
          {phase !== 'commit' && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-yellow-500" />
                <span className="text-sm font-medium">已揭露投票</span>
              </div>
              <span className="text-lg font-bold text-yellow-600">
                {pollStats.revealsCount}
              </span>
            </div>
          )}
        </div>

        {/* 進度條 */}
        {phase !== 'commit' && pollStats.commitsCount > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>揭露進度</span>
              <span>{pollStats.revealParticipationRate.toFixed(1)}%</span>
            </div>
            <Progress 
              value={pollStats.revealParticipationRate} 
              className="h-2"
            />
          </div>
        )}

        {/* 投票結果（僅在結束時顯示） */}
        {phase === 'ended' && pollStats.results && !hideDetails && (
          <div className="space-y-3 border-t pt-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium">最終投票結果</span>
            </div>
            <div className="space-y-3">
              {pollStats.options.map((option, index) => {
                const votes = pollStats.results?.[index] || 0;
                // 在結束階段，使用 totalVotes（已揭露的投票數）
                const totalForPercentage = pollStats.totalVotes;
                const percentage = totalForPercentage > 0 
                  ? (votes / totalForPercentage) * 100 
                  : 0;
                const isWinner = votes > 0 && votes === Math.max(...(pollStats.results || [0]));
                
                return (
                  <div key={index} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 flex-1">
                        <span className={`text-xs px-2 py-1 rounded ${
                          isWinner 
                            ? 'bg-green-100 text-green-700 font-bold' 
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {index + 1}
                        </span>
                        <span className={`${isWinner ? 'font-bold text-green-700' : 'text-gray-700'} truncate`}>
                          {option}
                        </span>
                        {isWinner && (
                          <div className="flex items-center gap-1">
                            <TrendingUp className="h-3 w-3 text-green-500" />
                            <span className="text-xs text-green-600 font-medium">獲勝</span>
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className={`${isWinner ? 'font-bold text-green-700' : 'text-gray-600'} text-sm`}>
                          {votes} 票
                        </div>
                        <div className={`${isWinner ? 'text-green-600' : 'text-gray-500'} text-xs`}>
                          {percentage.toFixed(1)}%
                        </div>
                      </div>
                    </div>
                    <div className="relative">
                      <Progress 
                        value={percentage} 
                        className={`h-2 ${isWinner ? 'bg-green-50' : 'bg-gray-50'}`}
                      />
                      {isWinner && (
                        <div className="absolute inset-0 bg-gradient-to-r from-green-400 to-green-500 rounded-full h-2 opacity-80"
                             style={{ width: `${percentage}%` }} />
                      )}
                    </div>
                  </div>
                );
              })}
              
              {/* 投票結果摘要 */}
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3 mt-4">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="text-gray-600 dark:text-gray-300">
                    總投票數: <span className="font-medium">{pollStats.totalVotes}</span>
                  </div>
                  <div className="text-gray-600 dark:text-gray-300">
                    揭露率: <span className="font-medium">{pollStats.revealParticipationRate.toFixed(1)}%</span>
                  </div>
                  <div className="text-gray-600 dark:text-gray-300 col-span-2">
                    獲勝選項: <span className="font-medium text-green-600">
                      {pollStats.results && pollStats.results.length > 0 
                        ? pollStats.options[pollStats.results.indexOf(Math.max(...pollStats.results))]
                        : '暂无数据'
                      }
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 摘要信息 */}
        <div className="text-xs text-gray-500 border-t pt-2">
          {/* 根據階段顯示不同的投票數統計 */}
          {phase === 'commit' 
            ? `總投票數: ${pollStats.commitsCount}` 
            : `總投票數: ${pollStats.totalVotes}`
          } | 
          階段: {getPhaseName()}
          {/* 只有當有參與者時才顯示參與率 */}
          {pollStats.commitsCount > 0 && pollStats.commitParticipationRate > 0 && (
            <> | 參與率: {pollStats.commitParticipationRate.toFixed(1)}%</>
          )}
        </div>
      </CardContent>
    </Card>
  );
};