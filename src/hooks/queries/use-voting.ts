import { toast } from "sonner";
import {
  useCurrentAccount,
  useSuiClient,
  useSignAndExecuteTransaction
} from "@mysten/dapp-kit";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Transaction } from "@mysten/sui/transactions";
import type {
  VotingPoll,
  VoteCommit,
  VoteReveal,
  VotingResult,
  VotingStats,
} from "@/types/voting";
import type { NFT } from "@/types/nft";
import { VOTING_PACKAGE_ID, VOTING_REGISTRY_ID } from "@/lib/voting-const";

// Sui Clock 對象 ID (全局共享對象)
const SUI_CLOCK_OBJECT_ID = "0x6";

// 投票驗證函數
export const useValidatePoll = () => {
  const suiClient = useSuiClient();
  
  return useMutation({
    mutationFn: async (pollId: string): Promise<boolean> => {
      try {
        // 檢查投票是否存在
        const registryObject = await suiClient.getObject({
          id: VOTING_REGISTRY_ID,
          options: {
            showContent: true,
          },
        });

        if (!registryObject.data?.content || registryObject.data.content.dataType !== "moveObject") {
          throw new Error("無法訪問投票註冊表");
        }

        const content = registryObject.data.content as unknown as {
          fields: {
            polls: {
              fields: {
                id: { id: string };
              };
            };
          };
        };
        const pollsTableId = content.fields.polls.fields.id.id;
        
        // 檢查動態字段中是否存在此投票
        const dynamicFields = await suiClient.getDynamicFields({
          parentId: pollsTableId,
        });

        const pollExists = dynamicFields.data.some(field => {
          const fieldName = field.name.value as string;
          console.log(`🔍 檢查動態字段: ${fieldName} vs 目標投票 ID: ${pollId}`);
          return fieldName === pollId;
        });
        
        console.log(`🔍 投票驗證結果 - 投票 ID: ${pollId}, 存在: ${pollExists}`);
        return pollExists;
      } catch (error) {
        console.error("投票驗證失敗:", error);
        throw new Error(`無法驗證投票: ${error}`);
      }
    },
  });
};export const useGetVotingPolls = () => {
  const suiClient = useSuiClient();
  
  return useQuery({
    queryKey: ["votingPolls"],
    queryFn: async (): Promise<VotingPoll[]> => {
      try {
        // 從 VotingRegistry 獲取所有投票
        const registryObject = await suiClient.getObject({
          id: VOTING_REGISTRY_ID,
          options: {
            showContent: true,
            showType: true,
            showDisplay: true,
          },
        });

        // 僅在開發模式下輸出詳細日誌
        if (import.meta.env.DEV) {
          console.log("VotingRegistry 數據:", registryObject);
          console.log("Registry content:", registryObject.data?.content);
        }

        if (!registryObject.data?.content) {
          if (import.meta.env.DEV) {
            console.log("VotingRegistry 尚未包含任何投票");
          }
          return [];
        }

        // 解析真實的區塊鏈數據
        const content = registryObject.data.content as unknown as {
          dataType: string;
          fields: {
            id: { id: string };
            polls: {
              type: string;
              fields: {
                id: { id: string };
                size: string;
              };
            }; // Table 結構
            poll_count: string;
          };
        };

        if (import.meta.env.DEV) {
          console.log("Parsed content:", content);
          console.log("Polls field:", content.fields.polls);
          console.log("Poll count:", content.fields.poll_count);
        }

        // 如果 polls table 為空，返回空數組
        if (!content.fields.polls || content.fields.polls.fields.size === "0") {
          console.log("暫時沒有投票數據 - Table size is 0 or polls field missing");
          return [];
        }

        // 獲取 Table 中的所有投票 ID 和數據
        // Sui Table 是動態字段的集合，我們需要用 getDynamicFields 來獲取內容
        const pollsTableId = content.fields.polls.fields.id.id;
        
        if (import.meta.env.DEV) {
          console.log("正在從 Table ID 獲取動態字段:", pollsTableId);
        }
        
        const dynamicFields = await suiClient.getDynamicFields({
          parentId: pollsTableId,
        });

        if (import.meta.env.DEV) {
          console.log("動態字段數據:", dynamicFields);
          console.log("可用的投票 ID:", dynamicFields.data.map(field => field.name.value));
        }

        if (dynamicFields.data.length === 0) {
          console.log("Table 中沒有投票數據");
          return [];
        }

        // 並行獲取所有投票的詳細數據
        const pollsPromises = dynamicFields.data.map(async (field) => {
          try {
            const pollObject = await suiClient.getDynamicFieldObject({
              parentId: pollsTableId,
              name: field.name,
            });

            if (import.meta.env.DEV) {
              console.log("Poll object:", pollObject);
            }

            if (!pollObject.data?.content) {
              console.log(`投票對象 ${field.objectId} 沒有內容`);
              return null;
            }

            console.log(`投票對象 ${field.objectId} 的原始內容:`, pollObject.data.content);

            // 注意：動態字段返回的是 Field<K, V> 結構，實際數據在 value 字段中
            const fieldContent = pollObject.data.content as unknown as {
              fields: {
                value: {
                  fields: {
                    id: { id: string };
                    creator: string;
                    title: string;
                    description: string;
                    options: string[];
                    start_time: string;
                    commit_end_time: string;
                    reveal_end_time: string;
                    required_nft_type: string;
                    min_nft_count: string;
                    status: string;
                    total_votes: string;
                    results: string[];
                  };
                };
              };
            };

            console.log(`投票對象解析結果:`, {
              dynamicFieldObjectId: field.objectId,
              pollId: field.name.value,
              fieldContent: fieldContent
            });

            if (!fieldContent.fields?.value?.fields) {
              console.error(`投票對象 ${field.objectId} 的數據結構不正確`);
              return null;
            }

            const pollContent = fieldContent.fields.value.fields;

            // 將數字狀態轉換為字符串狀態
            const statusMap = {
              0: 'active' as const,
              1: 'commit_ended' as const,
              2: 'reveal_ended' as const,
              3: 'finalized' as const,
            };
            const statusNumber = parseInt(pollContent.status);
            const status = statusMap[statusNumber as keyof typeof statusMap] || 'active';

            const poll: VotingPoll = {
              id: field.name.value as string, // 使用動態字段的 key (name)，這才是真正的投票 ID
              creator: pollContent.creator,
              title: pollContent.title,
              description: pollContent.description,
              options: pollContent.options,
              startTime: parseInt(pollContent.start_time),
              commitEndTime: parseInt(pollContent.commit_end_time),
              revealEndTime: parseInt(pollContent.reveal_end_time),
              requiredNFTType: pollContent.required_nft_type,
              minNFTCount: parseInt(pollContent.min_nft_count),
              status: status,
              totalVotes: parseInt(pollContent.total_votes),
              results: pollContent.results.map(r => parseInt(r)),
            };

            // 🔍 添加時間調試信息
            const currentTime = Date.now();
            console.log(`🕒 投票 ${poll.id} 時間分析:`, {
              title: poll.title,
              currentTime,
              currentTimeFormatted: new Date(currentTime).toLocaleString(),
              startTime: poll.startTime,
              startTimeFormatted: new Date(poll.startTime).toLocaleString(),
              commitEndTime: poll.commitEndTime,
              commitEndTimeFormatted: new Date(poll.commitEndTime).toLocaleString(),
              revealEndTime: poll.revealEndTime,
              revealEndTimeFormatted: new Date(poll.revealEndTime).toLocaleString(),
              phase: currentTime < poll.commitEndTime ? 'commit' :
                     currentTime < poll.revealEndTime ? 'reveal' : 'ended',
              isCommitPhase: currentTime < poll.commitEndTime,
              isRevealPhase: currentTime >= poll.commitEndTime && currentTime < poll.revealEndTime,
              isEnded: currentTime >= poll.revealEndTime,
              status: status
            });

            return poll;
          } catch (error) {
            console.error("獲取單個投票失敗:", error);
            return null;
          }
        });

        const polls = (await Promise.all(pollsPromises)).filter(poll => poll !== null) as VotingPoll[];
        
        // 排序邏輯：創建時間較新的在前面，已結束的在後面
        const sortedPolls = polls.sort((a, b) => {
          const currentTime = Date.now();
          
          // 檢查投票狀態
          const aIsEnded = a.status === 'finalized' || currentTime > a.revealEndTime;
          const bIsEnded = b.status === 'finalized' || currentTime > b.revealEndTime;
          
          // 如果一個已結束，一個未結束，未結束的排前面
          if (aIsEnded && !bIsEnded) return 1;
          if (!aIsEnded && bIsEnded) return -1;
          
          // 如果狀態相同，按創建時間排序（新的在前）
          return b.startTime - a.startTime;
        });
        
        if (import.meta.env.DEV) {
          console.log("成功獲取投票數據 (已排序):", sortedPolls);
        }
        
        return sortedPolls;
      } catch (error) {
        if (import.meta.env.DEV) {
          console.error("獲取投票失敗:", error);
        }
        
        // 檢查是否是網路連接問題
        if (error instanceof Error && error.message.includes('fetch')) {
          console.warn("網路連接問題，請檢查網路狀態");
        }
        
        // 完全移除假資料，錯誤時返回空數組
        return [];
      }
    },
    refetchInterval: 10000, // 每10秒更新一次，更快響應變化
    staleTime: 5000, // 5秒內的數據認為是新鮮的
    gcTime: 2 * 60 * 1000, // 緩存2分鐘
    refetchOnWindowFocus: true, // 窗口聚焦時重新獲取
    retry: (failureCount, error) => {
      // 網路錯誤時重試更多次
      if (error instanceof Error && error.message.includes('fetch')) {
        return failureCount < 5;
      }
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // 指數退避，最多30秒
  });
};

export const useGetUserVotes = (userAddress?: string) => {
  const suiClient = useSuiClient();
  const { data: votingPolls = [] } = useGetVotingPolls(); // 重用投票數據
  
  return useQuery({
    queryKey: ["userVotes", userAddress],
    queryFn: async (): Promise<{ commits: VoteCommit[]; reveals: VoteReveal[] }> => {
      console.log(`🚀 開始查詢用戶投票 - 用戶: ${userAddress}, 投票數量: ${votingPolls.length}`);
      
      if (!userAddress || votingPolls.length === 0) {
        console.log("沒有用戶地址或投票數據，返回空結果");
        return { commits: [], reveals: [] };
      }
      
      try {
        console.log(`開始檢查用戶 ${userAddress} 的投票記錄，共 ${votingPolls.length} 個投票`);
        const commits: VoteCommit[] = [];
        const reveals: VoteReveal[] = [];

        // 首先獲取投票註冊表中的動態欄位，以獲取正確的對象ID
        const registryObject = await suiClient.getObject({
          id: VOTING_REGISTRY_ID,
          options: {
            showContent: true,
          },
        });

        if (!registryObject.data?.content || registryObject.data.content.dataType !== "moveObject") {
          throw new Error("無法訪問投票註冊表");
        }

        const registryContent = registryObject.data.content as unknown as {
          fields: {
            polls: {
              fields: {
                id: { id: string };
              };
            };
          };
        };
        const pollsTableId = registryContent.fields.polls.fields.id.id;

        // 獲取動態欄位以找到對象ID映射
        const dynamicFields = await suiClient.getDynamicFields({
          parentId: pollsTableId,
        });

        console.log(`獲取到 ${dynamicFields.data.length} 個動態欄位`);

        // 遍歷所有投票，檢查用戶是否參與
        for (const poll of votingPolls) {
          try {
            console.log(`檢查投票 ${poll.id} (${poll.title}) 的用戶投票記錄`);
            
            // 找到對應的動態欄位對象ID
            const dynamicField = dynamicFields.data.find(field => 
              field.name.value === poll.id
            );

            if (!dynamicField) {
              console.log(`找不到投票 ${poll.id} 對應的動態欄位`);
              continue;
            }

            const pollObject = await suiClient.getObject({
              id: dynamicField.objectId,
              options: {
                showContent: true,
              },
            });

            if (!pollObject.data?.content) {
              console.log(`投票 ${poll.id} 的動態欄位對象沒有內容數據`);
              continue;
            }

            console.log(`投票 ${poll.id} 的內容類型:`, pollObject.data.content.dataType);

            // 從動態欄位中獲取投票對象的值
            const pollContent = (pollObject.data.content as unknown as {
              fields: {
                value: {
                  fields: {
                    commits: { fields: { id: { id: string }; size: string } };
                    reveals: { fields: { id: { id: string }; size: string } };
                  };
                };
              };
            }).fields.value.fields;

            const commitsSize = parseInt(pollContent.commits.fields.size);
            const revealsSize = parseInt(pollContent.reveals.fields.size);
            console.log(`投票 ${poll.id} 的 commits 大小: ${commitsSize}, reveals 大小: ${revealsSize}`);

            // 檢查 commits
            if (commitsSize > 0) {
              const commitsTableId = pollContent.commits.fields.id.id;
              console.log(`查詢 commits table: ${commitsTableId}, 用戶地址: ${userAddress}`);
              
              try {
                console.log(`🔍 嘗試查詢用戶 ${userAddress} 在投票 ${poll.id} 中的 commit...`);
                const commitField = await suiClient.getDynamicFieldObject({
                  parentId: commitsTableId,
                  name: {
                    type: "address",
                    value: userAddress,
                  },
                });

                console.log(`commit field 查詢結果:`, commitField);

                if (commitField.data?.content) {
                  console.log(`✅ 找到用戶在投票 ${poll.id} 中的 commit`);
                  console.log(`commit 內容:`, commitField.data.content);
                  
                  const commitContent = commitField.data.content as unknown as {
                    fields: {
                      value: {
                        fields: {
                          commit_hash: number[];
                          nft_ids: string[];
                          timestamp: string;
                        };
                      };
                    };
                  };

                  // 🔧 安全驗證 objectId
                  const objectId = commitField.data.objectId;
                  console.log("🔍 檢查 commit objectId:", {
                    objectId,
                    type: typeof objectId,
                    length: String(objectId).length
                  });

                  // 驗證 objectId 格式
                  if (!objectId || typeof objectId !== 'string' || !objectId.startsWith('0x')) {
                    console.error("❌ 無效的 commit objectId:", objectId);
                    continue; // 跳過無效記錄
                  }

                  // 檢查 objectId 長度 (Sui objectId 應該是 66 字符: '0x' + 64 hex chars)
                  if (objectId.length !== 66) {
                    console.error("❌ objectId 長度異常:", {
                      objectId,
                      length: objectId.length,
                      expected: 66
                    });
                    continue; // 跳過異常記錄
                  }

                  commits.push({
                    id: objectId,
                    pollId: poll.id,
                    voter: userAddress,
                    commitHash: Array.from(new Uint8Array(commitContent.fields.value.fields.commit_hash)).map(b => b.toString(16).padStart(2, '0')).join(''),
                    timestamp: parseInt(commitContent.fields.value.fields.timestamp),
                    nftProof: commitContent.fields.value.fields.nft_ids,
                  });
                } else {
                  console.log(`❌ 投票 ${poll.id} 中沒有找到用戶的 commit，commitField:`, commitField);
                }
              } catch (error) {
                console.log(`❌ 用戶沒有在投票 ${poll.id} 中提交 commit，錯誤詳情:`, error);
                console.log(`查詢參數: parentId=${commitsTableId}, userAddress=${userAddress}`);
              }
            } else {
              console.log(`投票 ${poll.id} 沒有任何 commits (size=0)`);
            }

            // 檢查 reveals (類似的邏輯)
            if (revealsSize > 0) {
              const revealsTableId = pollContent.reveals.fields.id.id;
              
              try {
                const revealField = await suiClient.getDynamicFieldObject({
                  parentId: revealsTableId,
                  name: {
                    type: "address",
                    value: userAddress,
                  },
                });

                if (revealField.data?.content) {
                  console.log(`✅ 找到用戶在投票 ${poll.id} 中的 reveal`);
                  
                  const revealContent = revealField.data.content as unknown as {
                    fields: {
                      value: {
                        fields: {
                          option: string;
                          salt: string;
                          timestamp: string;
                        };
                      };
                    };
                  };

                  // 找對應的 commit
                  const relatedCommit = commits.find(c => c.pollId === poll.id);

                  // 安全地解析 option 值
                  let optionValue: number;
                  try {
                    const rawOption = revealContent.fields.value.fields.option;
                    console.log("🔍 解析區塊鏈 reveal option 數據:", {
                      raw: rawOption,
                      type: typeof rawOption,
                      string: String(rawOption),
                      length: String(rawOption).length
                    });
                    
                    // 檢查原始值是否合理
                    if (typeof rawOption === 'string' && rawOption.length > 10) {
                      console.warn("⚠️ 檢測到異常長的 option 字符串:", rawOption);
                      throw new Error(`Option 值異常: ${rawOption.slice(0, 20)}...`);
                    }
                    
                    optionValue = parseInt(rawOption);
                    
                    // 驗證解析結果
                    if (isNaN(optionValue) || optionValue < 0 || optionValue > 999) {
                      throw new Error(`解析的 option 值無效: ${optionValue}`);
                    }
                  } catch (error) {
                    console.error("❌ 解析 reveal option 失敗:", error);
                    console.log("原始數據:", revealContent.fields.value.fields.option);
                    // 跳過這個異常的 reveal 記錄
                    continue;
                  }

                  // 🔧 安全驗證 reveal objectId
                  const revealObjectId = revealField.data.objectId;
                  console.log("🔍 檢查 reveal objectId:", {
                    objectId: revealObjectId,
                    type: typeof revealObjectId,
                    length: String(revealObjectId).length
                  });

                  // 驗證 objectId 格式
                  if (!revealObjectId || typeof revealObjectId !== 'string' || !revealObjectId.startsWith('0x')) {
                    console.error("❌ 無效的 reveal objectId:", revealObjectId);
                    continue; // 跳過無效記錄
                  }

                  // 檢查 objectId 長度
                  if (revealObjectId.length !== 66) {
                    console.error("❌ reveal objectId 長度異常:", {
                      objectId: revealObjectId,
                      length: revealObjectId.length,
                      expected: 66
                    });
                    continue; // 跳過異常記錄
                  }

                  reveals.push({
                    id: revealObjectId,
                    commitId: relatedCommit?.id || "",
                    pollId: poll.id,
                    voter: userAddress,
                    option: optionValue,
                    salt: revealContent.fields.value.fields.salt,
                    timestamp: parseInt(revealContent.fields.value.fields.timestamp),
                  });
                } else {
                  console.log(`❌ 投票 ${poll.id} 中沒有找到用戶的 reveal`);
                }
              } catch (error) {
                console.log(`❌ 用戶沒有在投票 ${poll.id} 中提交 reveal:`, error);
              }
            }
          } catch (error) {
            console.error(`檢查投票 ${poll.id} 的用戶投票記錄失敗:`, error);
          }
        }

        console.log(`🎯 總結：找到 ${commits.length} 個 commits 和 ${reveals.length} 個 reveals`);
        console.log("commits:", commits.map(c => ({ pollId: c.pollId, timestamp: c.timestamp })));
        console.log("reveals:", reveals.map(r => ({ pollId: r.pollId, option: r.option })));
        
        return { commits, reveals };
      } catch (error) {
        console.error("獲取用戶投票記錄失敗:", error);
        return { commits: [], reveals: [] };
      }
    },
    enabled: !!userAddress && votingPolls.length > 0,
    staleTime: 10 * 1000, // 10秒後重新獲取
    gcTime: 30 * 1000, // 30秒後清除緩存
    refetchOnWindowFocus: true, // 窗口聚焦時重新獲取
  });
};

export const useCreateVotingPoll = () => {
  const account = useCurrentAccount();
  const queryClient = useQueryClient();
  const { mutate: signAndExecuteTransaction } = useSignAndExecuteTransaction();

  return useMutation({
    mutationFn: async (params: {
      title: string;
      description: string;
      options: string[];
      commitDuration: number; // 以毫秒為單位
      revealDuration: number;
      requiredNFTType?: string;
      minNFTCount?: number;
      nftProof?: string[]; // NFT 對象 ID 數組作為創建證明
    }) => {
      if (!account) throw new Error("請先連接錢包");

      return new Promise((resolve, reject) => {
        try {
          // 創建 Sui 交易
          const tx = new Transaction();

          // 調用智能合約的 create_poll 函數
          tx.moveCall({
            target: `${VOTING_PACKAGE_ID}::voting::create_poll`,
            arguments: [
              tx.object(VOTING_REGISTRY_ID),
              tx.pure.string(params.title),
              tx.pure.string(params.description),
              tx.pure.vector("string", params.options),
              tx.pure.u64(params.commitDuration), // 已經是毫秒
              tx.pure.u64(params.revealDuration), // 已經是毫秒
              tx.pure.string(params.requiredNFTType || ""), // 空字符串表示不需要特定 NFT
              tx.pure.u64(params.minNFTCount || 0), // 默認允許無 NFT 要求
              tx.pure.vector("address", params.nftProof || []), // NFT 證明向量
              tx.object("0x6"), // Sui 系統時鐘對象
            ],
          });

          // 執行交易
          signAndExecuteTransaction(
            {
              transaction: tx,
            },
            {
              onSuccess: (result) => {
                console.log("投票創建交易成功:", result);
                resolve({ success: true, pollId: result.digest });
              },
              onError: (error) => {
                console.error("區塊鏈交易失敗:", error);
                reject(new Error("無法創建投票，區塊鏈交易失敗"));
              },
            }
          );
        } catch (error) {
          reject(error);
        }
      });
    },
    onSuccess: () => {
      toast.success("投票創建成功！已自動切換到投票列表");
      // 立即重新獲取投票列表以顯示新創建的投票
      queryClient.invalidateQueries({ queryKey: ["votingPolls"] });
      queryClient.invalidateQueries({ queryKey: ["votingStats"] });
    },
    onError: (error: Error) => {
      console.error("創建投票失敗:", error);
      toast.error("創建投票失敗，請稍後重試");
    },
  });
};

export const useCommitVote = () => {
  const account = useCurrentAccount();
  const queryClient = useQueryClient();
  const suiClient = useSuiClient(); // 添加 suiClient
  const { mutate: signAndExecuteTransaction } = useSignAndExecuteTransaction();
  const validatePoll = useValidatePoll();

  return useMutation({
    mutationFn: async (params: {
      pollId: string;
      option: number;
      salt: string;
      nftIds: string[];
    }) => {
      if (!account) throw new Error("請先連接錢包");

      console.log("🔄 開始提交投票:", {
        pollId: params.pollId,
        option: params.option,
        nftIds: params.nftIds,
        registryId: VOTING_REGISTRY_ID,
        packageId: VOTING_PACKAGE_ID,
        userAddress: account.address
      });

      // 🕒 添加詳細的階段檢查
      const currentTime = Date.now();
      console.log("🕒 提交投票前的階段檢查:", {
        currentTime,
        currentTimeFormatted: new Date(currentTime).toLocaleString(),
        pollId: params.pollId
      });

      // 首先驗證投票是否存在
      try {
        const pollExists = await new Promise<boolean>((resolve, reject) => {
          validatePoll.mutate(params.pollId, {
            onSuccess: resolve,
            onError: reject,
          });
        });
        
        if (!pollExists) {
          throw new Error(`投票 ID ${params.pollId} 不存在，請刷新頁面並重試`);
        }
        
        console.log("✅ 投票存在驗證通過");
      } catch (error) {
        console.error("投票驗證失敗:", error);
        throw new Error(`投票驗證失敗: ${error}`);
      }

      // 🕒 獲取投票詳細信息進行階段檢查
      try {
        console.log("🔍 獲取投票詳細信息以檢查階段...");
        
        // 從 VotingRegistry 獲取投票對象進行時間檢查
        const registryObject = await suiClient.getObject({
          id: VOTING_REGISTRY_ID,
          options: { showContent: true },
        });

        if (!registryObject.data?.content || registryObject.data.content.dataType !== "moveObject") {
          throw new Error("無法訪問投票註冊表");
        }

        const registryContent = registryObject.data.content as unknown as {
          fields: {
            polls: { fields: { id: { id: string } } };
          };
        };
        
        const pollsTableId = registryContent.fields.polls.fields.id.id;
        const dynamicFields = await suiClient.getDynamicFields({ parentId: pollsTableId });
        
        const dynamicField = dynamicFields.data.find(field => (field.name.value as string) === params.pollId);
        if (!dynamicField) {
          throw new Error("找不到投票對應的動態欄位");
        }

        const pollObject = await suiClient.getDynamicFieldObject({
          parentId: pollsTableId,
          name: dynamicField.name,
        });

        if (!pollObject.data?.content) {
          throw new Error("無法獲取投票內容");
        }

        const pollContent = (pollObject.data.content as unknown as {
          fields: {
            value: {
              fields: {
                commit_end_time: string;
                reveal_end_time: string;
                start_time: string;
                status: string;
                title: string;
              };
            };
          };
        }).fields.value.fields;

        const commitEndTime = parseInt(pollContent.commit_end_time);
        const revealEndTime = parseInt(pollContent.reveal_end_time);
        const startTime = parseInt(pollContent.start_time);
        const status = parseInt(pollContent.status);
        
        console.log("🕒 投票時間詳細檢查:", {
          pollTitle: pollContent.title,
          currentTime,
          currentTimeFormatted: new Date(currentTime).toLocaleString(),
          startTime,
          startTimeFormatted: new Date(startTime).toLocaleString(),
          commitEndTime,
          commitEndTimeFormatted: new Date(commitEndTime).toLocaleString(),
          revealEndTime,
          revealEndTimeFormatted: new Date(revealEndTime).toLocaleString(),
          status,
          isInCommitPhase: currentTime <= commitEndTime,
          isInRevealPhase: currentTime > commitEndTime && currentTime <= revealEndTime,
          isEnded: currentTime > revealEndTime,
          timeUntilCommitEnd: commitEndTime - currentTime,
          timeUntilCommitEndFormatted: `${Math.max(0, Math.floor((commitEndTime - currentTime) / 60000))} 分鐘`,
        });

        // 檢查投票階段
        if (currentTime > commitEndTime) {
          const phase = currentTime <= revealEndTime ? "揭露階段" : "已結束";
          throw new Error(`❌ 投票不在提交階段！當前處於「${phase}」。提交階段已於 ${new Date(commitEndTime).toLocaleString()} 結束。`);
        }

        // 投票狀態檢查：0=Active, 1=Reveal phase (force advanced), 2=Force finalized, 3=Natural finalized
        // 提交投票只能在狀態 0 (Active) 時進行
        if (status !== 0) {
          const statusNames = {
            0: 'Active (活躍)',
            1: 'Reveal Phase (揭露階段)',
            2: 'Force Finalized (提前結束)',
            3: 'Natural Finalized (自然結束)'
          };
          const statusName = statusNames[status as keyof typeof statusNames] || `未知狀態 ${status}`;
          throw new Error(`❌ 無法在當前狀態下提交投票！當前狀態: ${status} (${statusName})，提交投票只能在活躍狀態下進行。`);
        }
        
        console.log("✅ 投票階段檢查通過，可以提交投票");
        
      } catch (error) {
        console.error("階段檢查失敗:", error);
        if (error instanceof Error && error.message.includes('❌')) {
          throw error; // 重新拋出我們的自定義錯誤
        }
        throw new Error(`階段檢查失敗: ${error}`);
      }

      // 生成 commit hash - 必須與 Move 合約中的實現匹配
      const { keccak256 } = await import("js-sha3");
      const { bcs } = await import("@mysten/sui/bcs");
      
      // 按照 Move 合約的方式生成哈希：
      // 1. option 進行 BCS 編碼
      // 2. salt 轉為字節
      // 3. voter 地址進行 BCS 編碼
      // 4. 拼接後進行 keccak256 哈希
      
      const optionBytes = bcs.u64().serialize(params.option).toBytes();
      const saltBytes = new TextEncoder().encode(params.salt);
      const voterBytes = bcs.Address.serialize(account.address).toBytes();
      
      // 拼接所有字節
      const combinedBytes = new Uint8Array(
        optionBytes.length + saltBytes.length + voterBytes.length
      );
      let offset = 0;
      combinedBytes.set(optionBytes, offset);
      offset += optionBytes.length;
      combinedBytes.set(saltBytes, offset);
      offset += saltBytes.length;
      combinedBytes.set(voterBytes, offset);
      
      const commitHashString = keccak256(combinedBytes);
      
      // 將十六進制字符串轉換為 bytes
      const commitHashBytes = Array.from(
        commitHashString.match(/.{1,2}/g) || []
      ).map(byte => parseInt(byte, 16));

      console.log("📝 生成的 commit hash (修正版):", {
        option: params.option,
        salt: params.salt,
        voterAddress: account.address,
        optionBytes: Array.from(optionBytes),
        saltBytes: Array.from(saltBytes.slice(0, 10)) + '...',
        voterBytes: Array.from(voterBytes),
        combinedLength: combinedBytes.length,
        hash字符串: commitHashString,
        hash字節數組: commitHashBytes
      });

      return new Promise((resolve, reject) => {
        try {
          // 創建 Sui 交易
          const tx = new Transaction();

          console.log("🔧 準備調用智能合約:", {
            target: `${VOTING_PACKAGE_ID}::voting::commit_vote`,
            arguments: {
              registry: VOTING_REGISTRY_ID,
              pollId: params.pollId,
              commitHash: commitHashBytes,
              nftIds: params.nftIds,
              clock: "0x6"
            }
          });

          // 調用智能合約的 commit_vote 函數
          tx.moveCall({
            target: `${VOTING_PACKAGE_ID}::voting::commit_vote`,
            arguments: [
              tx.object(VOTING_REGISTRY_ID),
              tx.pure.id(params.pollId), // 使用 ID 類型
              tx.pure.vector("u8", commitHashBytes), // commit_hash 是 vector<u8>
              tx.pure.vector("id", params.nftIds), // nft_ids 是 vector<ID>
              tx.object("0x6"), // Sui 系統時鐘對象
            ],
          });

          // 執行交易
          signAndExecuteTransaction(
            { transaction: tx },
            {
              onSuccess: (result) => {
                console.log("✅ 投票提交成功:", result);
                resolve({ success: true, commitHash: commitHashString, digest: result.digest });
              },
              onError: (error) => {
                console.error("❌ 投票提交失敗:", error);
                console.error("錯誤詳情:", JSON.stringify(error, null, 2));
                
                // 檢查是否是動態欄位錯誤
                if (error.message && error.message.includes('dynamic_field') && error.message.includes('borrow_child_object_mut')) {
                  reject(new Error(`投票不存在或已被移除，請刷新頁面後重試。投票 ID: ${params.pollId}`));
                } else if (error.message && error.message.includes('EAlreadyVoted')) {
                  reject(new Error(`您已經對此投票提交過了`));
                } else if (error.message && error.message.includes('EInvalidPhase')) {
                  reject(new Error(`投票階段不正確，請檢查投票是否仍在進行中`));
                } else if (error.message && error.message.includes('EInsufficientNFTs')) {
                  reject(new Error(`您沒有足夠的投票 NFT 來參與此投票`));
                } else if (error.message && error.message.includes('MoveAbort')) {
                  // 解析 MoveAbort 錯誤
                  const abortMatch = error.message.match(/MoveAbort.*?(\d+)/);
                  if (abortMatch) {
                    const errorCode = parseInt(abortMatch[1]);
                    const errorMessages = {
                      2: '投票不在正確的階段，可能已進入揭露階段或已結束（EInvalidPhase）',
                      3: '揭露驗證失敗（EInvalidReveal）',
                      4: '您已經投票過了（EAlreadyVoted）',
                      5: '您已經揭露過了（EAlreadyRevealed）',
                      6: '投票不在活躍狀態（EPollNotActive）',
                      7: '您沒有足夠的投票 NFT（EInsufficientNFTs）',
                      8: '無效的投票選項（EInvalidOption）',
                      9: '揭露截止時間已過（ERevealDeadlinePassed）'
                    };
                    const errorMsg = errorMessages[errorCode as keyof typeof errorMessages] || `未知錯誤代碼: ${errorCode}`;
                    reject(new Error(`智能合約錯誤 (${errorCode}): ${errorMsg}`));
                  } else {
                    reject(new Error(`智能合約執行失敗: ${error.message || error}`));
                  }
                } else {
                  reject(new Error(`區塊鏈交易失敗: ${error.message || error}`));
                }
              },
            }
          );
        } catch (error) {
          console.error("💥 創建交易時發生錯誤:", error);
          reject(error);
        }
      });
    },
    onSuccess: (_result, variables) => {
      toast.success("投票提交成功！請記住在揭露階段公開您的投票");
      
      // 重新獲取所有相關的查詢數據
      queryClient.invalidateQueries({ queryKey: ["userVotes"] });
      queryClient.invalidateQueries({ queryKey: ["votingStats"] });
      queryClient.invalidateQueries({ queryKey: ["votingPolls"] });
      queryClient.invalidateQueries({ queryKey: ["pollStats", variables.pollId] });
      
      // 強制重新獲取特定投票的數據
      queryClient.refetchQueries({ queryKey: ["userVotes", account?.address] });
      queryClient.refetchQueries({ queryKey: ["votingStats", account?.address] });
      
      console.log("✅ 投票提交成功，已刷新所有相關緩存");
    },
    onError: (error: Error) => {
      console.error("提交投票失敗:", error);
      toast.error("提交投票失敗，請稍後重試");
    },
  });
};

export const useForceAdvancePhase = () => {
  const queryClient = useQueryClient();
  const { mutate: signAndExecuteTransaction } = useSignAndExecuteTransaction();

  return useMutation({
    mutationFn: async (params: { pollId: string }) => {
      const txb = new Transaction();
      
      txb.moveCall({
        target: `${VOTING_PACKAGE_ID}::voting::force_advance_phase`,
        arguments: [
          txb.object(VOTING_REGISTRY_ID),
          txb.pure.id(params.pollId),
          txb.object(SUI_CLOCK_OBJECT_ID),
        ],
      });

      return new Promise((resolve, reject) => {
        signAndExecuteTransaction(
          {
            transaction: txb,
          },
          {
            onSuccess: resolve,
            onError: reject,
          }
        );
      });
    },
    onSuccess: () => {
      toast.success("投票階段已強制推進");
      queryClient.invalidateQueries({ queryKey: ["votingPolls"] });
      queryClient.invalidateQueries({ queryKey: ["votingStats"] });
    },
    onError: (error) => {
      console.error("強制推進階段失敗:", error);
      toast.error("強制推進階段失敗");
    },
  });
};

export const useRevealVote = () => {
  const account = useCurrentAccount();
  const queryClient = useQueryClient();
  const suiClient = useSuiClient(); // 添加 suiClient
  const { mutate: signAndExecuteTransaction } = useSignAndExecuteTransaction();

  return useMutation({
    mutationFn: async (params: {
      pollId: string;
      commitId: string;
      option: number;
      salt: string;
    }) => {
      if (!account) throw new Error("請先連接錢包");

      // 🕒 添加詳細的揭露階段檢查
      const currentTime = Date.now();
      console.log("🕒 揭露投票前的階段檢查:", {
        currentTime,
        currentTimeFormatted: new Date(currentTime).toLocaleString(),
        pollId: params.pollId,
        commitId: params.commitId
      });

      // 🕒 獲取投票詳細信息進行階段檢查
      try {
        console.log("🔍 獲取投票詳細信息以檢查揭露階段...");
        
        // 從 VotingRegistry 獲取投票對象進行時間檢查
        const registryObject = await suiClient.getObject({
          id: VOTING_REGISTRY_ID,
          options: { showContent: true },
        });

        if (!registryObject.data?.content || registryObject.data.content.dataType !== "moveObject") {
          throw new Error("無法訪問投票註冊表");
        }

        const registryContent = registryObject.data.content as unknown as {
          fields: {
            polls: { fields: { id: { id: string } } };
          };
        };
        
        const pollsTableId = registryContent.fields.polls.fields.id.id;
        const dynamicFields = await suiClient.getDynamicFields({ parentId: pollsTableId });
        
        const dynamicField = dynamicFields.data.find(field => (field.name.value as string) === params.pollId);
        if (!dynamicField) {
          throw new Error("找不到投票對應的動態欄位");
        }

        const pollObject = await suiClient.getDynamicFieldObject({
          parentId: pollsTableId,
          name: dynamicField.name,
        });

        if (!pollObject.data?.content) {
          throw new Error("無法獲取投票內容");
        }

        const pollContent = (pollObject.data.content as unknown as {
          fields: {
            value: {
              fields: {
                commit_end_time: string;
                reveal_end_time: string;
                start_time: string;
                status: string;
                title: string;
              };
            };
          };
        }).fields.value.fields;

        const commitEndTime = parseInt(pollContent.commit_end_time);
        const revealEndTime = parseInt(pollContent.reveal_end_time);
        const startTime = parseInt(pollContent.start_time);
        const status = parseInt(pollContent.status);
        
        console.log("🕒 投票揭露階段詳細檢查:", {
          pollTitle: pollContent.title,
          currentTime,
          currentTimeFormatted: new Date(currentTime).toLocaleString(),
          startTime,
          startTimeFormatted: new Date(startTime).toLocaleString(),
          commitEndTime,
          commitEndTimeFormatted: new Date(commitEndTime).toLocaleString(),
          revealEndTime,
          revealEndTimeFormatted: new Date(revealEndTime).toLocaleString(),
          status,
          isInCommitPhase: currentTime <= commitEndTime,
          isInRevealPhase: currentTime > commitEndTime && currentTime <= revealEndTime,
          isEnded: currentTime > revealEndTime,
          timeUntilRevealEnd: revealEndTime - currentTime,
          timeUntilRevealEndFormatted: `${Math.max(0, Math.floor((revealEndTime - currentTime) / 60000))} 分鐘`,
          canReveal: currentTime > commitEndTime && currentTime <= revealEndTime,
        });

        // 檢查揭露階段
        if (currentTime <= commitEndTime) {
          throw new Error(`❌ 投票仍在提交階段！揭露階段將於 ${new Date(commitEndTime).toLocaleString()} 開始。`);
        }

        if (currentTime > revealEndTime) {
          throw new Error(`❌ 投票揭露階段已結束！揭露階段已於 ${new Date(revealEndTime).toLocaleString()} 結束。`);
        }

        // 投票狀態檢查：0=Active, 1=Reveal phase (force advanced), 2=Force finalized, 3=Natural finalized
        if (status !== 0 && status !== 1) {
          const statusNames = {
            0: 'Active (活躍)',
            1: 'Reveal Phase (揭露階段)',
            2: 'Force Finalized (提前結束)',
            3: 'Natural Finalized (自然結束)'
          };
          const statusName = statusNames[status as keyof typeof statusNames] || `未知狀態 ${status}`;
          throw new Error(`❌ 投票已結束！當前狀態: ${status} (${statusName})`);
        }
        
        console.log("✅ 投票揭露階段檢查通過，可以揭露投票");
        
      } catch (error) {
        console.error("揭露階段檢查失敗:", error);
        if (error instanceof Error && error.message.includes('❌')) {
          throw error; // 重新拋出我們的自定義錯誤
        }
        throw new Error(`揭露階段檢查失敗: ${error}`);
      }

      // � 驗證 commitId 格式
      console.log("🔍 驗證 commitId:", {
        commitId: params.commitId,
        type: typeof params.commitId,
        length: params.commitId ? params.commitId.length : 0,
        startsWithOx: params.commitId ? params.commitId.startsWith('0x') : false
      });

      if (!params.commitId || typeof params.commitId !== 'string') {
        throw new Error(`commitId 無效: ${params.commitId} (類型: ${typeof params.commitId})`);
      }

      if (!params.commitId.startsWith('0x')) {
        throw new Error(`commitId 格式錯誤，必須以 0x 開頭: ${params.commitId}`);
      }

      if (params.commitId.length !== 66) {
        throw new Error(`commitId 長度錯誤，應為 66 字符: ${params.commitId} (長度: ${params.commitId.length})`);
      }

      // 檢查是否為有效的十六進制
      const hexPattern = /^0x[0-9a-fA-F]{64}$/;
      if (!hexPattern.test(params.commitId)) {
        throw new Error(`commitId 不是有效的十六進制格式: ${params.commitId}`);
      }

      // �🔍 數據驗證：檢查 option 值是否合理
      console.log("🔍 驗證投票揭露參數:", params);
      
      // 檢查每個參數的詳細信息
      console.log("🔍 詳細參數分析:", {
        pollId: params.pollId,
        commitId: params.commitId,
        option: {
          value: params.option,
          type: typeof params.option,
          isNumber: typeof params.option === 'number',
          isInteger: Number.isInteger(params.option),
          toString: params.option.toString(),
          stringLength: params.option.toString().length
        },
        salt: {
          value: params.salt,
          type: typeof params.salt,
          length: params.salt ? params.salt.length : 0,
          first10: params.salt ? params.salt.slice(0, 10) : '',
          last10: params.salt ? params.salt.slice(-10) : '',
          isHex: params.salt ? /^[0-9a-fA-F]+$/.test(params.salt) : false
        }
      });
      
      // 檢查 option 是否為有效數字
      if (typeof params.option !== 'number' || isNaN(params.option)) {
        throw new Error(`投票選項無效: ${params.option} (類型: ${typeof params.option})`);
      }
      
      // 檢查 option 是否為非負整數
      if (params.option < 0 || !Number.isInteger(params.option)) {
        throw new Error(`投票選項必須為非負整數: ${params.option}`);
      }
      
      // 檢查 option 是否在合理範圍內 (投票選項通常是 0-99 之間的小數字)
      if (params.option > 999) {
        console.error("🚨 檢測到異常大的投票選項值:", params.option);
        throw new Error(`投票選項值過大 (${params.option})，可能是數據錯誤。請清理本地存儲並重新投票。`);
      }
      
      // 檢查 salt 格式
      if (!params.salt || typeof params.salt !== 'string') {
        throw new Error(`Salt 值無效: ${params.salt} (類型: ${typeof params.salt})`);
      }
      
      // Salt 應該是 64 字符的十六進制字符串
      if (params.salt.length !== 64 || !/^[0-9a-fA-F]+$/i.test(params.salt)) {
        console.warn("⚠️ Salt 格式可能異常:", {
          length: params.salt.length,
          expectedLength: 64,
          isHex: /^[0-9a-fA-F]+$/i.test(params.salt),
          sample: params.salt.slice(0, 20) + '...'
        });
      }
      
      // 檢查是否在 u64 範圍內
      const MAX_U64 = BigInt('18446744073709551615');
      try {
        const optionBigInt = BigInt(params.option);
        if (optionBigInt > MAX_U64) {
          throw new Error(`投票選項值 ${params.option} 超出區塊鏈支持的數值範圍`);
        }
      } catch (error) {
        throw new Error(`投票選項值無法處理: ${params.option} - ${error}`);
      }

      // 驗證 commit hash - 必須與 Move 合約中的實現匹配
      const { keccak256 } = await import("js-sha3");
      const { bcs } = await import("@mysten/sui/bcs");
      
      // 按照 Move 合約的方式生成期望的哈希
      const optionBytes = bcs.u64().serialize(params.option).toBytes();
      const saltBytes = new TextEncoder().encode(params.salt);
      const voterBytes = bcs.Address.serialize(account.address).toBytes();
      
      // 拼接所有字節
      const combinedBytes = new Uint8Array(
        optionBytes.length + saltBytes.length + voterBytes.length
      );
      let offset = 0;
      combinedBytes.set(optionBytes, offset);
      offset += optionBytes.length;
      combinedBytes.set(saltBytes, offset);
      offset += saltBytes.length;
      combinedBytes.set(voterBytes, offset);
      
      const expectedHash = keccak256(combinedBytes);
      
      console.log("✅ 參數驗證通過，驗證 commit hash (修正版):", {
        option: params.option,
        salt: params.salt,
        voterAddress: account.address,
        optionBytes: Array.from(optionBytes),
        saltBytes: Array.from(saltBytes.slice(0, 10)) + '...',
        voterBytes: Array.from(voterBytes),
        expectedHash
      });

      return new Promise((resolve, reject) => {
        try {
          // 創建 Sui 交易
          const tx = new Transaction();

          // 🔧 安全地轉換 option 為 u64
          let optionU64: number;
          try {
            optionU64 = Math.floor(Number(params.option));
            if (optionU64 !== params.option) {
              console.warn(`⚠️ option 值已被轉換為整數: ${params.option} -> ${optionU64}`);
            }
          } catch (error) {
            throw new Error(`無法轉換投票選項為有效數值: ${params.option} - ${error}`);
          }

          console.log("🔧 準備調用智能合約 reveal_vote:", {
            pollId: params.pollId,
            commitId: params.commitId,
            option: optionU64,
            salt: params.salt
          });

          // 調用智能合約的 reveal_vote 函數
          console.log("🚀 準備發送區塊鏈交易，最終參數:", {
            pollId: params.pollId,
            commitId: params.commitId,
            option: optionU64,
            salt: params.salt,
            commitIdType: typeof params.commitId,
            commitIdLength: params.commitId.length
          });

          // 🔧 最後一次檢查 commitId
          if (params.commitId.includes('88690020328824208586904690030104065789694398357878759152905746497802104817886')) {
            console.error("🚨 發現問題的 commitId！");
            throw new Error("檢測到異常的 commitId 值");
          }

          tx.moveCall({
            target: `${VOTING_PACKAGE_ID}::voting::reveal_vote`,
            arguments: [
              tx.object(VOTING_REGISTRY_ID),  // registry
              tx.pure.id(params.pollId),      // poll_id: ID
              tx.pure.u64(optionU64),         // option: u64
              tx.pure.string(params.salt),    // salt: String
              tx.object("0x6"),               // clock: &Clock
            ],
          });

          // 執行交易
          signAndExecuteTransaction(
            { transaction: tx },
            {
              onSuccess: (result) => {
                console.log("投票揭露成功:", result);
                resolve({ success: true, digest: result.digest });
              },
              onError: (error) => {
                console.error("投票揭露失敗:", error);
                console.error("揭露錯誤詳情:", JSON.stringify(error, null, 2));
                
                // 檢查是否是特定的錯誤類型
                if (error.message && error.message.includes('dynamic_field') && error.message.includes('borrow_child_object_mut')) {
                  reject(new Error(`投票不存在或已被移除，請刷新頁面後重試。投票 ID: ${params.pollId}`));
                } else if (error.message && error.message.includes('EInvalidReveal')) {
                  reject(new Error(`揭露驗證失敗：提供的選項和鹽值與提交的承諾不匹配`));
                } else if (error.message && error.message.includes('EInvalidPhase')) {
                  reject(new Error(`投票不在揭露階段，請檢查投票的當前狀態`));
                } else if (error.message && error.message.includes('EAlreadyRevealed')) {
                  reject(new Error(`您已經揭露過此投票了`));
                } else if (error.message && error.message.includes('ERevealDeadlinePassed')) {
                  reject(new Error(`揭露截止時間已過，無法再揭露投票`));
                } else if (error.message && error.message.includes('MoveAbort')) {
                  // 解析 MoveAbort 錯誤
                  const abortMatch = error.message.match(/MoveAbort.*?(\d+)/);
                  if (abortMatch) {
                    const errorCode = parseInt(abortMatch[1]);
                    const errorMessages = {
                      2: '投票不在正確的階段（EInvalidPhase）',
                      3: '揭露驗證失敗，選項和鹽值不匹配（EInvalidReveal）',
                      4: '您已經投票過了（EAlreadyVoted）',
                      5: '您已經揭露過了（EAlreadyRevealed）',
                      6: '投票不在活躍狀態（EPollNotActive）',
                      7: '您沒有足夠的投票 NFT（EInsufficientNFTs）',
                      8: '無效的投票選項（EInvalidOption）',
                      9: '揭露截止時間已過（ERevealDeadlinePassed）'
                    };
                    const errorMsg = errorMessages[errorCode as keyof typeof errorMessages] || `未知錯誤代碼: ${errorCode}`;
                    reject(new Error(`智能合約錯誤 (${errorCode}): ${errorMsg}`));
                  } else {
                    reject(new Error(`智能合約執行失敗: ${error.message || error}`));
                  }
                } else {
                  reject(new Error(`區塊鏈交易失敗: ${error.message || error}`));
                }
              },
            }
          );
        } catch (error) {
          reject(error);
        }
      });
    },
    onSuccess: () => {
      toast.success("投票揭露成功！");
      queryClient.invalidateQueries({ queryKey: ["userVotes"] });
      queryClient.invalidateQueries({ queryKey: ["votingPolls"] });
    },
    onError: (error: Error) => {
      console.error("揭露投票失敗:", error);
      toast.error("揭露投票失敗，請稍後重試");
    },
  });
};

export const useGetVotingResults = (pollId: string) => {
  const suiClient = useSuiClient();
  
  return useQuery({
    queryKey: ["votingResults", pollId],
    queryFn: async (): Promise<VotingResult | null> => {
      if (!pollId) return null;
      
      try {
        // 從區塊鏈獲取投票對象
        const pollObject = await suiClient.getObject({
          id: pollId,
          options: {
            showContent: true,
            showType: true,
          },
        });

        if (!pollObject.data?.content) {
          return null;
        }

        const content = pollObject.data.content as unknown as {
          fields: {
            results: Record<string, string>; // option index -> count
            total_votes: string;
            penalized_voters: string[];
            status: string;
          };
        };

        // 轉換結果格式
        const optionResults: Record<number, number> = {};
        for (const [option, count] of Object.entries(content.fields.results)) {
          optionResults[parseInt(option)] = parseInt(count);
        }

        return {
          pollId,
          optionResults,
          totalVotes: parseInt(content.fields.total_votes),
          penalizedVoters: content.fields.penalized_voters,
        };
      } catch (error) {
        console.error("獲取投票結果失敗:", error);
        return null;
      }
    },
    enabled: !!pollId,
  });
};

export const useGetVotingStats = (userAddress?: string) => {
  const { data: votingPolls = [] } = useGetVotingPolls(); // 重用投票數據
  const { data: userVotes } = useGetUserVotes(userAddress); // 重用用戶投票數據
  
  console.log(`🔄 useGetVotingStats 被調用 - 用戶: ${userAddress}`);
  console.log(`📊 投票池數量: ${votingPolls.length}`);
  console.log(`👤 用戶投票數據:`, userVotes);
  
  return useQuery({
    queryKey: ["votingStats", userAddress, userVotes?.commits.length || 0], // 加入 userVotes 長度作為依賴
    queryFn: async (): Promise<VotingStats> => {
      console.log(`� 執行 useGetVotingStats queryFn - 用戶: ${userAddress}`);
      console.log(`�📊 計算投票統計 - 用戶: ${userAddress}`);
      console.log(`當前用戶投票數據:`, userVotes);
      console.log(`當前投票池:`, votingPolls);
      
      try {
        // 從已獲取的投票數據計算統計
        const totalPolls = votingPolls.length;
        const activePolls = votingPolls.filter(poll => {
          const currentTime = Date.now();
          return currentTime <= poll.revealEndTime && poll.status !== 'finalized';
        }).length;

        let userVotesCount = 0;
        let userCreatedPolls = 0;

        if (userAddress && votingPolls.length > 0) {
          // 計算用戶創建的投票數
          userCreatedPolls = votingPolls.filter(poll => 
            poll.creator.toLowerCase() === userAddress.toLowerCase()
          ).length;

          // 計算用戶參與的投票數 - 直接使用 userVotes 數據
          userVotesCount = userVotes?.commits.length || 0;
          
          console.log(`🔥 用戶 ${userAddress} 詳細統計數據:`, {
            總投票數: totalPolls,
            進行中投票: activePolls,
            用戶參與投票: userVotesCount,
            用戶創建投票: userCreatedPolls,
            commits數量: userVotes?.commits.length || 0,
            reveals數量: userVotes?.reveals.length || 0,
            userVotes對象: userVotes,
            userAddress: userAddress
          });
        } else {
          console.log(`⚠️ 統計計算條件不滿足:`, {
            userAddress: userAddress,
            votingPolls長度: votingPolls.length,
            有用戶地址: !!userAddress
          });
        }

        const stats = {
          totalPolls,
          activePolls,
          userVotes: userVotesCount,
          userCreatedPolls,
        };

        console.log("🎯 最終計算的投票統計:", stats);
        console.log("🔄 返回統計數據到組件");

        return stats;
      } catch (error) {
        console.error("獲取投票統計失敗:", error);
        return {
          totalPolls: 0,
          activePolls: 0,
          userVotes: 0,
          userCreatedPolls: 0,
        };
      }
    },
    enabled: !!userAddress,
    staleTime: 5 * 1000, // 5秒後重新獲取  
    gcTime: 30 * 1000, // 30秒後清除緩存
    refetchOnWindowFocus: true, // 窗口聚焦時重新獲取
  });
};

// 獲取單個投票的詳細統計信息
export const useGetPollStats = (pollId: string) => {
  const suiClient = useSuiClient();
  
  console.log(`🎲 useGetPollStats 被調用，投票ID: ${pollId}`);
  
  return useQuery({
    queryKey: ["pollStats", pollId],
    queryFn: async () => {
      if (!pollId) return null;
      
      try {
        console.log(`📊 獲取投票統計: ${pollId}`);
        console.log(`🔧 開始查詢投票註冊表...`);
        
        // 首先從投票註冊表獲取動態欄位對象ID
        console.log(`🔧 查詢投票註冊表: ${VOTING_REGISTRY_ID}`);
        const registryObject = await suiClient.getObject({
          id: VOTING_REGISTRY_ID,
          options: {
            showContent: true,
          },
        });

        console.log(`📋 註冊表查詢結果:`, registryObject.data ? "成功" : "失敗");

        if (!registryObject.data?.content || registryObject.data.content.dataType !== "moveObject") {
          console.error(`❌ 無法訪問投票註冊表`);
          throw new Error("無法訪問投票註冊表");
        }

        const registryContent = registryObject.data.content as unknown as {
          fields: {
            polls: {
              fields: {
                id: { id: string };
              };
            };
          };
        };
        const pollsTableId = registryContent.fields.polls.fields.id.id;

        // 獲取動態欄位以找到正確的對象ID
        const dynamicFields = await suiClient.getDynamicFields({
          parentId: pollsTableId,
        });

        // 找到對應的動態欄位對象ID
        const dynamicField = dynamicFields.data.find(field => 
          field.name.value === pollId
        );

        if (!dynamicField) {
          console.log(`找不到投票 ${pollId} 對應的動態欄位`);
          return null;
        }

        // 獲取正確的投票對象
        const pollObject = await suiClient.getObject({
          id: dynamicField.objectId,
          options: {
            showContent: true,
            showType: true,
          },
        });

        if (!pollObject.data?.content) {
          console.log(`投票 ${pollId} 沒有內容數據`);
          return null;
        }

        const pollContent = pollObject.data.content as unknown as {
          fields: {
            value: {
              fields: {
                commits: {
                  fields: { id: { id: string }; size: string };
                };
                reveals: {
                  fields: { id: { id: string }; size: string };
                };
                title: string;
                options: string[];
                results: string[];
                total_votes: string;
                status: string;
              };
            };
          };
        };

        const fields = pollContent.fields.value.fields;
        const commitsCount = parseInt(fields.commits.fields.size);
        const revealsCount = parseInt(fields.reveals.fields.size);
        const totalVotes = parseInt(fields.total_votes);
        
        console.log(`📈 投票 ${pollId} 統計解析:`, {
          commitsSize: fields.commits.fields.size,
          revealsSize: fields.reveals.fields.size,
          commitsCount,
          revealsCount,
          totalVotes
        });
        
        // 計算參與率 - 修正邏輯錯誤
        // 提交參與率 = 有效的提交數 / 預期的參與者數
        // 對於新創建的投票，如果沒有參與者，參與率應該是 0，而不是 100%
        const commitParticipationRate = 0; // 暫時設為 0，因為我們無法確定總的潛在參與者數量
        const revealParticipationRate = commitsCount > 0 ? (revealsCount / commitsCount) * 100 : 0;

        // 獲取結果數據
        const results = fields.results.map(r => parseInt(r));
        const hasResults = results.some(r => r > 0);

        const statsResult = {
          pollId,
          title: fields.title,
          options: fields.options,
          commitsCount,
          revealsCount,
          totalVotes,
          commitParticipationRate,
          revealParticipationRate,
          results: hasResults ? results : null,
          status: parseInt(fields.status),
        };

        console.log(`✅ 投票 ${pollId} 統計結果:`, statsResult);
        return statsResult;
      } catch (error) {
        console.error(`❌ 獲取投票 ${pollId} 統計失敗:`, error);
        console.error(`錯誤詳情:`, {
          pollId,
          errorMessage: error instanceof Error ? error.message : error,
          errorStack: error instanceof Error ? error.stack : undefined
        });
        return null;
        return null;
      }
    },
    enabled: !!pollId,
    refetchInterval: 10000, // 10秒更新一次，保持實時性
    staleTime: 5000, // 5秒內的數據認為是新鮮的
    retry: (failureCount, error) => {
      // 網路錯誤時重試更多次
      if (error instanceof Error && error.message.includes('fetch')) {
        return failureCount < 5;
      }
      return failureCount < 3;
    },
  });
};

// 輔助函數：驗證投票 ID 是否存在
export const useValidatePollId = (pollId: string) => {
  const suiClient = useSuiClient();
  
  return useQuery({
    queryKey: ["validatePoll", pollId],
    queryFn: async () => {
      if (!pollId) return false;
      
      try {
        console.log(`🔍 驗證投票 ID: ${pollId}`);
        
        // 嘗試獲取投票對象
        const pollObject = await suiClient.getObject({
          id: pollId,
          options: {
            showContent: true,
            showType: true,
          },
        });

        if (!pollObject.data) {
          console.error(`❌ 投票 ${pollId} 不存在或已被刪除`);
          return false;
        }

        console.log(`✅ 投票 ${pollId} 驗證成功:`, {
          type: pollObject.data.type,
          hasContent: !!pollObject.data.content,
          status: pollObject.data.content ? "活躍" : "無內容"
        });

        return true;
      } catch (error) {
        console.error(`❌ 驗證投票 ${pollId} 時發生錯誤:`, error);
        return false;
      }
    },
    enabled: !!pollId,
  });
};

// 輔助函數：生成隨機鹽值用於 commit-reveal 方案
export const generateSalt = (): string => {
  // 生成真正的隨機鹽值，每次調用都不同
  // 這對於 commit-reveal 方案的安全性是必需的
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

// 輔助函數：計算當前投票階段
export const getCurrentVotingPhase = (poll: VotingPoll): 'commit' | 'reveal' | 'ended' => {
  const now = Date.now();
  
  if (now < poll.commitEndTime) {
    return 'commit';
  } else if (now < poll.revealEndTime) {
    return 'reveal';
  } else {
    return 'ended';
  }
};

// 輔助函數：檢查用戶是否有資格投票
export const checkVotingEligibility = (
  poll: VotingPoll,
  ownedNFTs: NFT[]
): { eligible: boolean; reason?: string } => {
  if (!poll.requiredNFTType) {
    return { eligible: true };
  }

  // 檢查用戶是否持有足夠的 NFT
  const eligibleNFTCount = ownedNFTs.length;

  if (eligibleNFTCount < (poll.minNFTCount || 1)) {
    return {
      eligible: false,
      reason: `需要持有至少 ${poll.minNFTCount || 1} 個指定 NFT，您目前持有 ${eligibleNFTCount} 個`,
    };
  }

  return { eligible: true };
};
