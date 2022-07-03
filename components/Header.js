import { useEffect } from "react"
import { ConnectButton } from "@web3uikit/web3"
import { useRouter } from "next/router"

const SEPOLIA_CHAIN_ID = "0xaa36a7" // 11155111

export default function Header() {
    useEffect(() => {
        async function ensureSepolia() {
            if (!window.ethereum) return

            const currentChain = await window.ethereum.request({
                method: "eth_chainId",
            })

            if (currentChain !== SEPOLIA_CHAIN_ID) {
                try {
                    // 尝试切换到 Sepolia
                    await window.ethereum.request({
                        method: "wallet_switchEthereumChain",
                        params: [{ chainId: SEPOLIA_CHAIN_ID }],
                    })
                } catch (error) {
                    // 如果用户还没添加 Sepolia
                    if (error.code === 4902) {
                        await window.ethereum.request({
                            method: "wallet_addEthereumChain",
                            params: [
                                {
                                    chainId: SEPOLIA_CHAIN_ID,
                                    chainName: "Sepolia Test Network",
                                    nativeCurrency: {
                                        name: "Sepolia ETH",
                                        symbol: "ETH",
                                        decimals: 18,
                                    },
                                    rpcUrls: ["https://rpc.sepolia.org"],
                                    blockExplorerUrls: [
                                        "https://sepolia.etherscan.io",
                                    ],
                                },
                            ],
                        })
                    }
                }
            }
        }

        ensureSepolia()

        // 当用户手动切链时，重新校验
        window.ethereum?.on("chainChanged", ensureSepolia)

        return () => {
            window.ethereum?.removeListener("chainChanged", ensureSepolia)
        }
    }, [])
    const router = useRouter()
    return (
        <nav className="p-5 border-b border-gray-700 flex items-center">
            <h1
                className="text-white text-2xl font-bold"
                onClick={() => {
                    router.push("/")
                }}
            >
                My Dex Front End
            </h1>

            <div className="ml-auto py-2 px-4">
                {/* 余额由 ConnectButton 自己显示（Sepolia） */}
                <ConnectButton />
            </div>
        </nav>
    )
}
