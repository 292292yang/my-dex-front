import { useMoralis, useWeb3Contract } from "react-moralis"
import {
    qiteAddresses,
    qiteDexAbi,
    qitePoolAbi,
    qitePoolTokenAbi,
} from "@/constants/qite-dex-constant"
import { useEffect, useState } from "react"
import { ethers } from "ethers"

const Swap = () => {
    const { chainId: chainIdHex, isWeb3Enabled, account } = useMoralis()
    const [selectPool, setSelectPool] = useState("")
    const [pools, setPools] = useState([])
    const [token1Address, setToken1Address] = useState("")
    const [token2Address, setToken2Address] = useState("")
    const [tokens, setTokens] = useState([])
    const [amount, setAmount] = useState("0")
    const [expectedAmountOut, setExpectedAmountOut] = useState("0")
    const [token1Balance, setToken1Balance] = useState("0")
    const [token2Balance, setToken2Balance] = useState("0")
    const [liquidityToken1Balance, setLiquidityToken1Balance] = useState("0")
    const [liquidityToken2Balance, setLiquidityToken2Balance] = useState("0")
    const qiteContractAddress =
        parseInt(chainIdHex) in qiteAddresses
            ? qiteAddresses[parseInt(chainIdHex)].qiteSwap
            : null
    const { runContractFunction: getPairs } = useWeb3Contract({
        abi: qiteDexAbi,
        contractAddress: qiteContractAddress,
        functionName: "getPairs",
    })
    const { runContractFunction: getToken1 } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "token1",
    })

    const { runContractFunction: getToken2 } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "token2",
    })

    const { runContractFunction: getExpectedAmount } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "estimateOutputAmount",
    })

    const { runContractFunction: getAllowance } = useWeb3Contract({
        abi: qitePoolTokenAbi,
        functionName: "allowance",
    })

    const { runContractFunction: approve } = useWeb3Contract({
        abi: qitePoolTokenAbi,
        functionName: "approve",
    })

    const { runContractFunction: getBalanceOf } = useWeb3Contract({
        abi: qitePoolTokenAbi,
        functionName: "balanceOf",
    })

    const { runContractFunction: swapTokens } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "swapTokens",
    })

    useEffect(() => {
        if (isWeb3Enabled) {
            const fetchPools = async () => {
                const pairs = await getPairs()
                if (pairs) {
                    setPools(pairs)
                }
            }
            fetchPools()
        }
    }, [isWeb3Enabled])
    useEffect(() => {
        if (selectPool) {
            const fetchTokens = async () => {
                const token1Address = await getToken1({
                    params: {
                        contractAddress: selectPool,
                    },
                })
                const token2Address = await getToken2({
                    params: {
                        contractAddress: selectPool,
                    },
                })
                setToken1Address(token1Address)
                setToken2Address(token2Address)
                setTokens([token1Address, token2Address])
            }
            fetchTokens()
        }
    }, [selectPool])

    useEffect(() => {
        if (token1Address && token2Address && selectPool) {
            const fetchTokenAmount = async () => {
                const balanceToken1 = await getBalanceOf({
                    params: {
                        contractAddress: token1Address,
                        params: {
                            account: account,
                        },
                    },
                })
                const balanceToken2 = await getBalanceOf({
                    params: {
                        contractAddress: token2Address,
                        params: {
                            account: account,
                        },
                    },
                })
                const lpBalanceToken1 = await getBalanceOf({
                    params: {
                        contractAddress: token1Address,
                        params: {
                            account: selectPool,
                        },
                    },
                })
                const lpBalanceToken2 = await getBalanceOf({
                    params: {
                        contractAddress: token2Address,
                        params: {
                            account: selectPool,
                        },
                    },
                })
                setToken1Balance(ethers.utils.formatEther(balanceToken1))
                setToken2Balance(ethers.utils.formatEther(balanceToken2))
                setLiquidityToken1Balance(
                    ethers.utils.formatEther(lpBalanceToken1),
                )
                setLiquidityToken2Balance(
                    ethers.utils.formatEther(lpBalanceToken2),
                )
            }
            fetchTokenAmount()
        }
    }, [token1Address])

    const handleSwap = async () => {
        try {
            const isTokenApproved = await checkAllowance(
                token1Address,
                account,
                selectPool,
                ethers.utils.parseEther(amount),
            )
            if (!isTokenApproved) {
                await requestApprovals(
                    isTokenApproved,
                    token1Address,
                    token2Address,
                    selectPool,
                    ethers.utils.parseEther(amount),
                    ethers.utils.parseEther(expectedAmountOut),
                )
            } else {
                await triggerSwap(
                    token1Address,
                    token2Address,
                    ethers.utils.parseEther(amount),
                    ethers.utils.parseEther(expectedAmountOut),
                )
            }
        } catch (error) {
            console.log(error)
        }
    }

    const checkAllowance = async (tokenAddress, owner, spender, amount) => {
        const allowance = await getAllowance({
            params: {
                contractAddress: tokenAddress,
                params: {
                    owner: owner,
                    spender: spender,
                },
            },
        })
        if (allowance.gt(amount)) {
            return true
        }
        return false
    }

    const requestApprovals = async (
        isToken1Approved,
        token1Address,
        token2Address,
        spender,
        amountToken1,
        amountToken2,
    ) => {
        try {
            if (!isToken1Approved) {
                await approve({
                    params: {
                        contractAddress: token1Address,
                        params: {
                            spender: spender,
                            value: amountToken1,
                        },
                    },
                })
            }
            await triggerSwap(
                token1Address,
                token2Address,
                amountToken1,
                amountToken2,
            )
        } catch (error) {
            console.log(error)
        }
    }

    const triggerSwap = async (
        token1Address,
        token2Address,
        amountIn,
        amountOut,
    ) => {
        try {
            await swapTokens({
                params: {
                    contractAddress: selectPool,
                    params: {
                        fromToken: token1Address,
                        toToken: token2Address,
                        amountIn: amountIn,
                        amountOut: amountOut,
                    },
                },
                onError: (e) => {
                    console.log("eee---->", e)
                },
                onSuccess: () => {
                    console.log("Swap tokens successfull")
                },
            })
        } catch (error) {
            console.log(error)
        }
    }

    return (
        <div className="mt-8 p-8 bg-white rounded-lg shadow-md max-w-lg mx-auto">
            <h2 className="test-2xl font-bold mb-4">Swap</h2>
            {isWeb3Enabled && qiteContractAddress != null ? (
                <div>
                    <p className="mb-4">Welcome, {account}</p>
                    <div className="mb-4">
                        <label className="text-sm font-bold">
                            Select Pool:
                        </label>
                        <select
                            value={selectPool}
                            onChange={(e) => {
                                console.log("e.target.value->", e.target.value)
                                setSelectPool(e.target.value)
                            }}
                            className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                        >
                            <option value="">-- Select --</option>
                            {pools.map((pool) => (
                                <option key={pool} value={pool}>
                                    {pool}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="mb-4">
                        <label className="text-sm font-bold">Token From:</label>
                        <select
                            value={token1Address}
                            onChange={(e) => {
                                if (tokens && tokens.length > 0) {
                                    setToken1Address(e.target.value)
                                    if (tokens[0] == e.target.value) {
                                        setToken2Address(tokens[1])
                                    } else {
                                        setToken2Address(tokens[0])
                                    }
                                }
                            }}
                            className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                        >
                            <option value="">-- Select --</option>
                            {tokens.map((token) => (
                                <option key={token} value={token}>
                                    {token}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="mb-4">
                        <label className="text-sm font-bold">Token To:</label>
                        <select
                            value={token2Address}
                            className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                            disabled={true}
                        >
                            <option value="">-- Select --</option>
                            {tokens.map((token) => (
                                <option key={token} value={token}>
                                    {token}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="mb-4">
                        <label className="text-sm font-bold">Amount:</label>
                        <input
                            value={amount}
                            className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                            onChange={async (e) => {
                                setAmount(e.target.value)
                                if (e.target.value > 0 && selectPool) {
                                    const estimatedAmount =
                                        await getExpectedAmount({
                                            params: {
                                                contractAddress: selectPool,
                                                params: {
                                                    amountIn:
                                                        ethers.utils.parseEther(
                                                            e.target.value,
                                                        ),
                                                    fromToken: token1Address,
                                                },
                                            },
                                        })
                                    setExpectedAmountOut(
                                        ethers.utils.formatEther(
                                            estimatedAmount,
                                        ),
                                    )
                                } else {
                                    setExpectedAmountOut(0)
                                }
                            }}
                        />
                    </div>
                    <div className="mb-4">
                        <label className="text-sm font-bold">
                            Expected Amount Out:
                        </label>
                        <input
                            value={expectedAmountOut}
                            className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                            disabled={true}
                        />
                    </div>
                    <button
                        className="bg-green-500 test-white py-2 px-4 rounded-md hover:bg-green-600 mb-4"
                        onClick={(e) => handleSwap()}
                    >
                        Swap
                    </button>
                    <div className="mb-4">
                        <p className="text-sm font-bold">
                            Token 1 Balance : {token1Balance}
                        </p>
                        <p className="text-sm font-bold">
                            Token 2 Balance : {token2Balance}
                        </p>
                        <p className="text-sm font-bold">
                            Liquidity Token 1 Balance : {liquidityToken1Balance}
                        </p>
                        <p className="text-sm font-bold">
                            Liquidity Token 2 Balance : {liquidityToken2Balance}
                        </p>
                    </div>
                </div>
            ) : (
                <div>Please Log In!</div>
            )}
        </div>
    )
}

export default Swap
