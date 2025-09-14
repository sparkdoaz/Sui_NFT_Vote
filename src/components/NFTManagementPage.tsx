import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCurrentAccount } from "@mysten/dapp-kit";
import {
  useGetUserVotingNFTs,
  useCheckClaimStatus,
  useClaimFreeNFT,
  useGetNFTSupplyInfo,
} from "@/hooks/queries/use-voting-nft";
import { NFT_TIER_METADATA } from "@/types/nft-voting";
import {
  Gift,
  Crown,
  Timer,
  Users,
  Sparkles,
  Award,
  Clock,
} from "lucide-react";
import { toast } from "sonner";

export function NFTManagementPage() {
  const account = useCurrentAccount();
  const [selectedNFT, setSelectedNFT] = useState<string | null>(null);

  // Hooks
  const { data: userNFTs = [], isLoading: nftsLoading } = useGetUserVotingNFTs();
  const { data: claimStatus } = useCheckClaimStatus();
  const { data: supplyInfo } = useGetNFTSupplyInfo();
  const claimMutation = useClaimFreeNFT();

  const formatTimeRemaining = (milliseconds: number): string => {
    const hours = Math.floor(milliseconds / (1000 * 60 * 60));
    const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours} 小時 ${minutes} 分鐘`;
    }
    return `${minutes} 分鐘`;
  };

  const handleClaimNFT = async () => {
    if (!account) {
      toast.error("請先連接錢包");
      return;
    }

    if (!claimStatus?.canClaim) {
      toast.error("目前無法領取 NFT");
      return;
    }

    try {
      await claimMutation.mutateAsync();
    } catch {
      // 錯誤處理在 mutation 中已經處理
    }
  };

  if (!account) {
    return (
      <div className="container mx-auto p-6">
        <Card className="text-center">
          <CardContent className="py-8">
            <Crown className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h2 className="text-xl font-semibold mb-2">請連接錢包</h2>
            <p className="text-gray-500">
              您需要連接錢包才能查看和管理您的投票 NFT
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-8">
      {/* 頁面標題 */}
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-4 flex items-center justify-center gap-3">
          <div className="p-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl">
            <Crown className="h-8 w-8 text-white" />
          </div>
          <span className="bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
            我的投票 NFT
          </span>
        </h1>
        <p className="text-gray-600 dark:text-gray-300 text-lg">
          管理您的投票 NFT，獲得參與治理的權利
        </p>
      </div>

      {/* 統計概覽 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-6 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg">
              <Crown className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">我的投票 NFT</p>
              <p className="text-2xl font-bold text-gray-800 dark:text-white">{userNFTs.length}</p>
              {userNFTs.length === 0 && (
                <p className="text-xs text-orange-500 dark:text-orange-400 mt-1">
                  需要投票 NFT 才能參與投票
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-6 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gradient-to-r from-green-500 to-green-600 rounded-lg">
              <Users className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">已發放</p>
              <p className="text-2xl font-bold text-gray-800 dark:text-white">
                {supplyInfo?.totalSupply ?? 0}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm p-6 rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gradient-to-r from-purple-500 to-purple-600 rounded-lg">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">剩餘</p>
              <p className="text-2xl font-bold text-gray-800 dark:text-white">
                {supplyInfo?.remaining ?? 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 領取 NFT 區域 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Gift className="h-6 w-6" />
            <span>領取免費 NFT</span>
          </CardTitle>
          <CardDescription>
            每 24 小時可以免費領取一個投票 NFT，不同稀有度擁有不同的投票權重
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {claimStatus?.canClaim ? (
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-200">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <Gift className="h-6 w-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-medium text-green-800">可以領取！</h3>
                    <p className="text-sm text-green-600">
                      點擊按鈕領取您的免費投票 NFT
                    </p>
                  </div>
                </div>
                <Button
                  onClick={handleClaimNFT}
                  disabled={claimMutation.isPending}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {claimMutation.isPending ? "領取中..." : "領取 NFT"}
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                    <Timer className="h-6 w-6 text-gray-400" />
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-800">冷卻中</h3>
                    <p className="text-sm text-gray-600">
                      {claimStatus?.cooldownRemaining
                        ? `剩餘時間: ${formatTimeRemaining(claimStatus.cooldownRemaining)}`
                        : "請稍後再試"}
                    </p>
                  </div>
                </div>
                <Button disabled variant="outline">
                  <Clock className="h-4 w-4 mr-2" />
                  等待中
                </Button>
              </div>
            )}

            {/* NFT 稀有度說明 */}
            <div className="mt-6">
              <h4 className="font-medium mb-3">NFT 稀有度說明</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(NFT_TIER_METADATA).map(([tier, metadata]) => (
                  <div
                    key={tier}
                    className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg"
                  >
                    <div className={`w-4 h-4 rounded ${metadata.color}`} />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{metadata.rarity}</p>
                      <p className="text-xs text-gray-500">{metadata.probability}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 我的 NFT 集合 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Award className="h-6 w-6" />
            <span>我的 NFT 集合</span>
          </CardTitle>
          <CardDescription>
            您擁有的所有投票 NFT，可用於創建和參與投票
          </CardDescription>
        </CardHeader>
        <CardContent>
          {nftsLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-500 mt-2">載入中...</p>
            </div>
          ) : userNFTs.length === 0 ? (
            <div className="text-center py-8">
              <Crown className="mx-auto h-12 w-12 text-gray-300 mb-4" />
              <p className="text-gray-500">您還沒有任何投票 NFT</p>
              <p className="text-sm text-gray-400 mt-1">
                領取您的第一個 NFT 開始參與投票！
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {userNFTs.map((nft) => {
                const tierMetadata = NFT_TIER_METADATA[nft.tier as keyof typeof NFT_TIER_METADATA];
                return (
                  <Card
                    key={nft.id}
                    className={`cursor-pointer transition-all hover:shadow-lg ${
                      selectedNFT === nft.id ? "ring-2 ring-blue-500" : ""
                    }`}
                    onClick={() => setSelectedNFT(nft.id)}
                  >
                    <CardContent className="p-6">
                      <div className="space-y-3">
                        {/* NFT 圖片區域 */}
                        <div className="w-full h-32 bg-gradient-to-br from-blue-100 to-purple-100 rounded-lg flex items-center justify-center">
                          <Crown className={`h-12 w-12 ${tierMetadata.color.replace('bg-', 'text-')}`} />
                        </div>

                        {/* NFT 信息 */}
                        <div>
                          <h3 className="font-semibold">{nft.name}</h3>
                          <p className="text-sm text-gray-600 mt-1">
                            {nft.description}
                          </p>
                        </div>

                        {/* 稀有度標籤 */}
                        <div className="flex items-center justify-between">
                          <Badge 
                            variant="secondary"
                            className={tierMetadata.color}
                          >
                            {tierMetadata.rarity}
                          </Badge>
                          <span className="text-xs text-gray-500">
                            ID: {nft.id.slice(0, 8)}...
                          </span>
                        </div>

                        {/* 鑄造時間 */}
                        <div className="text-xs text-gray-400">
                          鑄造於: {new Date(nft.mintTime).toLocaleDateString()}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
