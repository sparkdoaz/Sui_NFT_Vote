import "./App.css";
import { Toaster } from "@/components/ui/sonner";
import { VotingSystem } from "./components/VotingSystemSimple";
import { NFTManagementPage } from "./components/NFTManagementPage";
import { ThemeProvider } from "./components/ThemeProvider";
import { ThemeToggle } from "./components/ThemeToggle";
import {
  createNetworkConfig,
  SuiClientProvider,
  WalletProvider,
} from "@mysten/dapp-kit";
import { getFullnodeUrl } from "@mysten/sui/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
// Config options for the networks you want to connect to
const { networkConfig } = createNetworkConfig({
  testnet: { url: getFullnodeUrl("testnet") },
});

const queryClient = new QueryClient();

function App() {
  const [currentPage, setCurrentPage] = useState<"voting" | "nft">("voting");

  return (
    <QueryClientProvider client={queryClient}>
      <SuiClientProvider networks={networkConfig} defaultNetwork="testnet">
        <WalletProvider autoConnect>
          <ThemeProvider>
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-gray-900 dark:to-slate-900 transition-all duration-300">
              <ThemeToggle />
              <div className="container mx-auto p-4">
                <h1 className="text-3xl font-bold text-center mb-4 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Sui 投票系統
                </h1>
              
              {/* 導航標籤 */}
              <div className="flex justify-center mb-8">
                <div className="flex space-x-1 bg-white/60 dark:bg-gray-800/60 p-1 rounded-xl backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 shadow-lg">
                  <button
                    onClick={() => setCurrentPage("voting")}
                    className={`px-6 py-2.5 rounded-lg font-medium transition-all duration-200 ${
                      currentPage === "voting"
                        ? "bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md transform scale-105"
                        : "text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-700/50"
                    }`}
                  >
                    投票系統
                  </button>
                  <button
                    onClick={() => setCurrentPage("nft")}
                    className={`px-6 py-2.5 rounded-lg font-medium transition-all duration-200 ${
                      currentPage === "nft"
                        ? "bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md transform scale-105"
                        : "text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-700/50"
                    }`}
                  >
                    我的 NFT
                  </button>
                </div>
              </div>

              {/* 頁面內容 */}
              {currentPage === "voting" ? <VotingSystem /> : <NFTManagementPage />}
            </div>
          </div>
          <Toaster />
          </ThemeProvider>
        </WalletProvider>
      </SuiClientProvider>
    </QueryClientProvider>
  );
}

export default App;
