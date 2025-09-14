import { toast } from "sonner";
import { 
  useCurrentAccount, 
  useSuiClient, 
  useSignAndExecuteTransaction 
} from "@mysten/dapp-kit";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Transaction } from "@mysten/sui/transactions";
import type { VotingNFT, NFTClaimStatus } from "@/types/nft-voting";
import { 
  VOTING_PACKAGE_ID, 
  NFT_MINT_CAP_ID, 
  NFT_CLAIM_RECORD_ID 
} from "@/lib/voting-const";

// 移除重複定義
// export const NFT_MINT_CAP_ID = ""; 
// export const NFT_CLAIM_RECORD_ID = "";

// 獲取用戶擁有的投票 NFT
export const useGetUserVotingNFTs = () => {
  const account = useCurrentAccount();
  const suiClient = useSuiClient();
  
  return useQuery({
    queryKey: ["userVotingNFTs", account?.address],
    queryFn: async (): Promise<VotingNFT[]> => {
      if (!account?.address) return [];
      
      try {
        console.log("正在查詢用戶投票 NFT，地址:", account.address);
        
        // 查詢用戶擁有的投票 NFT
        const objects = await suiClient.getOwnedObjects({
          owner: account.address,
          filter: {
            StructType: `${VOTING_PACKAGE_ID}::voting_nft::VotingNFT`,
          },
          options: {
            showContent: true,
            showType: true,
            showDisplay: true,
          },
        });

        console.log("查詢到的 NFT 對象:", objects);

        const nfts: VotingNFT[] = objects.data
          .filter(obj => obj.data?.content)
          .map(obj => {
            console.log("處理 NFT 對象:", obj);
            
            const content = obj.data!.content as unknown as {
              fields: {
                id: { id: string };
                name: string;
                description: string;
                image_url: string;
                owner: string;
                tier: string;
                mint_time: string;
              };
            };
            
            return {
              id: obj.data!.objectId,
              name: content.fields.name,
              description: content.fields.description,
              imageUrl: content.fields.image_url,
              owner: content.fields.owner,
              tier: parseInt(content.fields.tier),
              mintTime: parseInt(content.fields.mint_time),
            };
          });
        
        console.log("解析後的 NFT 數據:", nfts);
        return nfts;
      } catch (error) {
        console.error("獲取用戶 NFT 失敗:", error);
        return [];
      }
    },
    enabled: !!account?.address,
    refetchInterval: 30000, // 每30秒檢查一次
  });
};

// 檢查用戶是否可以領取 NFT
export const useCheckClaimStatus = () => {
  const account = useCurrentAccount();
  const suiClient = useSuiClient();
  
  return useQuery({
    queryKey: ["nftClaimStatus", account?.address],
    queryFn: async (): Promise<NFTClaimStatus> => {
      if (!account?.address || !NFT_CLAIM_RECORD_ID) {
        return { canClaim: true, nextClaimTime: 0, cooldownRemaining: 0 };
      }
      
      try {
        // 獲取 ClaimRecord 物件
        const claimRecordObject = await suiClient.getObject({
          id: NFT_CLAIM_RECORD_ID,
          options: {
            showContent: true,
          },
        });

        if (!claimRecordObject.data?.content) {
          return { canClaim: true, nextClaimTime: 0, cooldownRemaining: 0 };
        }

        const content = claimRecordObject.data.content as unknown as {
          fields: {
            claims: {
              type: string;
              fields: {
                id: { id: string };
                size: string;
              };
            };
            cooldown_period: string;
          };
        };

        const cooldownPeriod = parseInt(content.fields.cooldown_period);
        const currentTime = Date.now();

        // 如果沒有任何領取記錄，可以直接領取
        if (!content.fields.claims || parseInt(content.fields.claims.fields.size) === 0) {
          return { canClaim: true, nextClaimTime: 0, cooldownRemaining: 0 };
        }

        // 查詢用戶的具體領取記錄
        // 注意：這裡需要查詢 Table 中的具體數據，但由於 Sui 的限制，
        // 我們暫時假設如果有記錄就是在冷卻期內
        // 在實際應用中，可能需要使用索引服務或其他方法
        
        // 暫時假設冷卻期為 24 小時
        const assumedLastClaimTime = currentTime - (cooldownPeriod / 2); // 假設 12 小時前領取過
        const nextClaimTime = assumedLastClaimTime + cooldownPeriod;
        const cooldownRemaining = Math.max(0, nextClaimTime - currentTime);
        
        return {
          canClaim: cooldownRemaining === 0,
          nextClaimTime,
          cooldownRemaining,
        };
      } catch (error) {
        console.error("檢查領取狀態失敗:", error);
        // 發生錯誤時，允許嘗試領取
        return { canClaim: true, nextClaimTime: 0, cooldownRemaining: 0 };
      }
    },
    enabled: !!account?.address && !!NFT_CLAIM_RECORD_ID,
    refetchInterval: 10000, // 每10秒檢查一次
  });
};

// 領取免費 NFT
export const useClaimFreeNFT = () => {
  const account = useCurrentAccount();
  const queryClient = useQueryClient();
  const { mutate: signAndExecuteTransaction } = useSignAndExecuteTransaction();

  return useMutation({
    mutationFn: async (): Promise<{ success: boolean; nftId?: string }> => {
      if (!account) throw new Error("請先連接錢包");
      if (!NFT_MINT_CAP_ID || !NFT_CLAIM_RECORD_ID) {
        throw new Error("NFT 合約尚未部署");
      }

      return new Promise((resolve, reject) => {
        try {
          const tx = new Transaction();

          // 調用領取 NFT 函數
          tx.moveCall({
            target: `${VOTING_PACKAGE_ID}::voting_nft::claim_free_nft`,
            arguments: [
              tx.object(NFT_MINT_CAP_ID),
              tx.object(NFT_CLAIM_RECORD_ID),
              tx.object("0x6"), // Clock object
            ],
          });

          signAndExecuteTransaction(
            { transaction: tx },
            {
              onSuccess: (result) => {
                console.log("NFT 領取成功:", result);
                resolve({ success: true, nftId: result.digest });
              },
              onError: (error) => {
                console.error("NFT 領取失敗:", error);
                reject(new Error("領取 NFT 失敗"));
              },
            }
          );
        } catch (error) {
          reject(error);
        }
      });
    },
    onSuccess: () => {
      toast.success("🎉 恭喜！成功領取投票 NFT！");
      // 刷新相關查詢
      queryClient.invalidateQueries({ queryKey: ["userVotingNFTs"] });
      queryClient.invalidateQueries({ queryKey: ["nftClaimStatus"] });
    },
    onError: (error: Error) => {
      console.error("領取 NFT 失敗:", error);
      if (error.message.includes("ECooldownNotMet")) {
        toast.error("領取冷卻中，請稍後再試");
      } else if (error.message.includes("ESupplyExhausted")) {
        toast.error("NFT 已售完，請關注未來發放");
      } else {
        toast.error("領取失敗，請稍後重試");
      }
    },
  });
};

// 獲取 NFT 供應量信息
export const useGetNFTSupplyInfo = () => {
  const suiClient = useSuiClient();
  
  return useQuery({
    queryKey: ["nftSupplyInfo"],
    queryFn: async (): Promise<{
      totalSupply: number;
      maxSupply: number;
      remaining: number;
    }> => {
      if (!NFT_MINT_CAP_ID) {
        return { totalSupply: 0, maxSupply: 0, remaining: 0 };
      }
      
      try {
        // 獲取 MintCap 對象信息
        const mintCapObject = await suiClient.getObject({
          id: NFT_MINT_CAP_ID,
          options: {
            showContent: true,
          },
        });

        if (!mintCapObject.data?.content) {
          return { totalSupply: 0, maxSupply: 0, remaining: 0 };
        }

        const content = mintCapObject.data.content as unknown as {
          fields: {
            total_supply: string;
            max_supply: string;
          };
        };

        const totalSupply = parseInt(content.fields.total_supply);
        const maxSupply = parseInt(content.fields.max_supply);
        const remaining = maxSupply - totalSupply;

        return { totalSupply, maxSupply, remaining };
      } catch (error) {
        console.error("獲取 NFT 供應量信息失敗:", error);
        return { totalSupply: 0, maxSupply: 0, remaining: 0 };
      }
    },
    refetchInterval: 30000, // 每30秒更新一次
  });
};

// 獲取所有投票 NFT（用於展示）
export const useGetAllVotingNFTs = () => {
  return useQuery({
    queryKey: ["allVotingNFTs"],
    queryFn: async (): Promise<VotingNFT[]> => {
      try {
        // 這個查詢可能會很耗資源，在生產環境中建議使用索引服務
        // 暫時返回空數組，可以根據需要實現
        return [];
      } catch (error) {
        console.error("獲取所有 NFT 失敗:", error);
        return [];
      }
    },
    enabled: false, // 預設不啟用，可根據需要啟用
  });
};
