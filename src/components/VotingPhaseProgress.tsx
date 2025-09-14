import React from "react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { 
  Eye, 
  EyeOff, 
  CheckCircle,
  Calendar,
  Timer 
} from "lucide-react";

interface VotingPhaseProgressProps {
  poll: {
    startTime: number;
    commitEndTime: number;
    revealEndTime: number;
  };
  currentPhase: 'commit' | 'reveal' | 'ended';
  commitsCount?: number;
  revealsCount?: number;
}

export const VotingPhaseProgress: React.FC<VotingPhaseProgressProps> = ({
  poll,
  currentPhase,
  commitsCount = 0,
  revealsCount = 0
}) => {
  const currentTime = Date.now();
  
  // 計算總時間和階段進度
  const totalDuration = poll.revealEndTime - poll.startTime;
  const commitDuration = poll.commitEndTime - poll.startTime;
  const revealDuration = poll.revealEndTime - poll.commitEndTime;
  
  // 計算當前進度百分比
  const getOverallProgress = () => {
    if (currentTime <= poll.startTime) return 0;
    if (currentTime >= poll.revealEndTime) return 100;
    
    const elapsed = currentTime - poll.startTime;
    return Math.min((elapsed / totalDuration) * 100, 100);
  };
  
  // 計算階段內進度
  const getPhaseProgress = () => {
    if (currentPhase === 'commit') {
      if (currentTime <= poll.startTime) return 0;
      if (currentTime >= poll.commitEndTime) return 100;
      const elapsed = currentTime - poll.startTime;
      return (elapsed / commitDuration) * 100;
    } else if (currentPhase === 'reveal') {
      if (currentTime <= poll.commitEndTime) return 0;
      if (currentTime >= poll.revealEndTime) return 100;
      const elapsed = currentTime - poll.commitEndTime;
      return (elapsed / revealDuration) * 100;
    }
    return 100;
  };

  // 格式化剩餘時間
  const formatTimeRemaining = (endTime: number) => {
    const remaining = Math.max(0, endTime - currentTime);
    if (remaining === 0) return "已結束";
    
    const days = Math.floor(remaining / (1000 * 60 * 60 * 24));
    const hours = Math.floor((remaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    
    if (days > 0) return `${days}天${hours}小時`;
    if (hours > 0) return `${hours}小時${minutes}分鐘`;
    if (minutes > 0) return `${minutes}分鐘`;
    return "即將結束";
  };

  const overallProgress = getOverallProgress();
  const phaseProgress = getPhaseProgress();

  return (
    <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-700">
      <div className="space-y-4">
        {/* 投票階段標題 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2">
              {currentPhase === 'commit' && <EyeOff className="h-5 w-5 text-blue-500" />}
              {currentPhase === 'reveal' && <Eye className="h-5 w-5 text-yellow-500" />}
              {currentPhase === 'ended' && <CheckCircle className="h-5 w-5 text-green-500" />}
              <h3 className="font-semibold text-lg">
                {currentPhase === 'commit' && '提交階段'}
                {currentPhase === 'reveal' && '揭露階段'}  
                {currentPhase === 'ended' && '投票已結束'}
              </h3>
            </div>
            <Badge variant={currentPhase === 'ended' ? 'default' : 'secondary'}>
              {currentPhase === 'commit' && '進行中'}
              {currentPhase === 'reveal' && '揭露中'}
              {currentPhase === 'ended' && '已完成'}
            </Badge>
          </div>
          
          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            <Timer className="h-4 w-4" />
            {currentPhase === 'commit' && formatTimeRemaining(poll.commitEndTime)}
            {currentPhase === 'reveal' && formatTimeRemaining(poll.revealEndTime)}
            {currentPhase === 'ended' && '已結束'}
          </div>
        </div>

        {/* 總體進度條 */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="font-medium">投票總進度</span>
            <span>{overallProgress.toFixed(1)}%</span>
          </div>
          <Progress value={overallProgress} className="h-3" />
          
          {/* 階段時間點標記 */}
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>開始</span>
            <span>提交截止</span>
            <span>揭露截止</span>
          </div>
        </div>

        {/* 當前階段進度 */}
        {currentPhase !== 'ended' && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="font-medium">
                {currentPhase === 'commit' ? '提交階段進度' : '揭露階段進度'}
              </span>
              <span>{phaseProgress.toFixed(1)}%</span>
            </div>
            <Progress 
              value={phaseProgress} 
              className={`h-2 ${currentPhase === 'commit' ? 'bg-blue-100' : 'bg-yellow-100'}`}
            />
          </div>
        )}

        {/* 參與統計 */}
        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-blue-200 dark:border-blue-700">
          <div className="flex items-center gap-2">
            <EyeOff className="h-4 w-4 text-blue-500" />
            <div className="text-sm">
              <span className="text-gray-600 dark:text-gray-300">已提交: </span>
              <span className="font-semibold">{commitsCount}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-yellow-500" />
            <div className="text-sm">
              <span className="text-gray-600 dark:text-gray-300">已揭露: </span>
              <span className="font-semibold">{revealsCount}</span>
            </div>
          </div>
        </div>

        {/* 時間線信息 */}
        <div className="bg-white/50 dark:bg-gray-800/50 rounded-md p-3 text-sm">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="h-4 w-4" />
            <span className="font-medium">重要時間點</span>
          </div>
          <div className="space-y-1 text-xs">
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
      </div>
    </div>
  );
};