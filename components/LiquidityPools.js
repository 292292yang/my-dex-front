import { useMoralis, useWeb3Contract } from "react-moralis"
import {
    qiteAddresses,
    qiteDexAbi,
    qitePoolAbi,
    qitePoolTokenAbi,
} from "@/constants/qite-dex-constant"
import { useEffect, useState } from "react"
import CreateModal from "./CreateModal"
import { ethers } from "ethers"

const LiquidityPools = () => {
    const { chainId: chainIdHex, isWeb3Enabled, account } = useMoralis()
    const [isModalOpen, setIdModalOpen] = useState(false)
    const [pools, setPools] = useState([])
    const [selectPool, setSelectPool] = useState("")
    const [liquidityAmountToken1, setLiquidityAmountToken1] = useState("0")
    const [liquidityAmountToken2, setLiquidityAmountToken2] = useState("0")
    const [liquidityAmount, setLiquidityAmount] = useState("0")
    const [liquidityToRemove, setLiquidityToRemove] = useState("0")
    const qiteContractAddress =
        parseInt(chainIdHex) in qiteAddresses
            ? qiteAddresses[parseInt(chainIdHex)].qiteSwap
            : null
    const { runContractFunction: createLiquidityPool } = useWeb3Contract({
        abi: qiteDexAbi,
        contractAddress: qiteContractAddress,
        functionName: "createPairs",
    })

    const { runContractFunction: getPairs } = useWeb3Contract({
        abi: qiteDexAbi,
        contractAddress: qiteContractAddress,
        functionName: "getPairs",
    })

    const { runContractFunction: addLiquidity } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "addLiquidity",
    })

    const { runContractFunction: getLiquidityToken } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "liquidityToken",
    })

    const { runContractFunction: removeLiquidityToken } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "removeLiquidity",
    })

    const { runContractFunction: getToken1 } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "token1",
    })

    const { runContractFunction: getToken2 } = useWeb3Contract({
        abi: qitePoolAbi,
        functionName: "token2",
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
            const fetchLiquidityAmount = async () => {
                const liquidityToken = await getLiquidityToken({
                    params: {
                        contractAddress: selectPool,
                    },
                })
                if (liquidityToken) {
                    const balance = await getBalanceOf({
                        params: {
                            contractAddress: liquidityToken,
                            params: {
                                account: account,
                            },
                        },
                    })
                    setLiquidityAmount(ethers.utils.formatEther(balance))
                }
            }
            fetchLiquidityAmount()
        }
    }, [selectPool])

    const handleCloseModal = () => {
        setIdModalOpen(false)
    }

    const handleConfirmModal = async (
        token1,
        token2,
        token1Name,
        token2Name,
    ) => {
        try {
            console.log("Create liquidity pool for ", token1, token2)
            await createLiquidityPool({
                params: {
                    params: {
                        token1: token1,
                        token2: token2,
                        token1Name: token1Name,
                        token2Name: token2Name,
                    },
                },
                onSuccess: (tx) => {
                    console.log("Liquidity pool created successfully ", tx)
                },
                onError: (err) => {
                    console.log("Liquidity pool created failed,err is: ", err)
                },
            })
            setIdModalOpen(false)
        } catch (error) {
            console.log("Error when creating liquidity pool:", error)
        }
    }

    const handleAddLiquidity = async () => {
        console.log("selectPool->", selectPool)
        try {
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
            const isToken1Approved = await checkAllowance(
                token1Address,
                account,
                selectPool,
                ethers.utils.parseEther(liquidityAmountToken1),
            )
            const isToken2Approved = await checkAllowance(
                token2Address,
                account,
                selectPool,
                ethers.utils.parseEther(liquidityAmountToken2),
            )
            if (!isToken1Approved || !isToken2Approved) {
                await requestApprovals(
                    isToken1Approved,
                    token1Address,
                    isToken2Approved,
                    token2Address,
                    selectPool,
                    ethers.utils.parseEther(liquidityAmountToken1),
                    ethers.utils.parseEther(liquidityAmountToken2),
                )
            } else {
                await triggerLiquidity(
                    ethers.utils.parseEther(liquidityAmountToken1),
                    ethers.utils.parseEther(liquidityAmountToken2),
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
        isToken2Approved,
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
            if (!isToken2Approved) {
                await approve({
                    params: {
                        contractAddress: token2Address,
                        params: {
                            spender: spender,
                            value: amountToken2,
                        },
                    },
                })
            }
            await triggerLiquidity(amountToken1, amountToken2)
        } catch (error) {
            console.log(error)
        }
    }
    const triggerLiquidity = async (amount1, amount2) => {
        try {
            await addLiquidity({
                params: {
                    contractAddress: selectPool,
                    params: {
                        amountToken1: amount1,
                        amountToken2: amount2,
                    },
                },
                onError: (err) => {
                    console.log(err)
                },
                onSuccess: (tx) => {
                    console.log("Add Liquidity successfull")
                },
            })
        } catch (error) {
            console.log(error)
        }
    }

    const handleRemoveLiquidity = async () => {
        try {
            await removeLiquidityToken({
                params: {
                    contractAddress: selectPool,
                    params: {
                        amountOfLiquidity:
                            ethers.utils.parseEther(liquidityToRemove),
                    },
                },
            })
        } catch (error) {
            console.log(error)
        }
    }

    return (
        <div className="mt-8 p-8 bg-white rounded-lg shadow-md max-w-lg mx-auto">
            <h2 className="test-2xl font-bold mb-4">Liquidity Pools</h2>
            {isWeb3Enabled && qiteContractAddress != null ? (
                <div>
                    <p className="mb-4">Welcome, {account}</p>
                    <button
                        className="bg-green-500 test-white py-2 px-4 rounded-md hover:bg-green-600 mb-4"
                        onClick={(e) => setIdModalOpen(true)}
                    >
                        Create Liquidity Pool
                    </button>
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
                        <label className="text-sm font-bold">
                            Liquidity Token1 Amount:
                        </label>
                        <input
                            type="text"
                            value={liquidityAmountToken1}
                            onChange={(e) => {
                                setLiquidityAmountToken1(e.target.value)
                            }}
                            className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                        />
                    </div>
                    <div className="mb-4">
                        <label className="text-sm font-bold">
                            Liquidity Token2 Amount:
                        </label>
                        <input
                            type="text"
                            value={liquidityAmountToken2}
                            onChange={(e) => {
                                setLiquidityAmountToken2(e.target.value)
                            }}
                            className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                        />
                    </div>
                    <button
                        className="bg-green-500 text-white py-2 px-4 rounded-md hover:gb-green-600 mb-4"
                        onClick={(e) => {
                            handleAddLiquidity()
                        }}
                    >
                        Add Liquidity
                    </button>
                    <p className="text-sm font-bold mb-4">
                        Liquidity Amount : {liquidityAmount}
                    </p>
                    {liquidityAmount > 0 ? (
                        <div>
                            <div className="mb-4">
                                <label className="text-sm font-bold">
                                    Liquidity Amount to remove:
                                </label>
                                <input
                                    type="text"
                                    value={liquidityToRemove}
                                    onChange={(e) => {
                                        setLiquidityToRemove(e.target.value)
                                    }}
                                    className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                                />
                            </div>
                            <button
                                className="bg-red-500 text-white py-2 px-4 rounded-md hover:gb-green-600 mb-4"
                                onClick={(e) => {
                                    handleRemoveLiquidity()
                                }}
                            >
                                Remove Liquidity
                            </button>
                        </div>
                    ) : null}
                    <CreateModal
                        isOpen={isModalOpen}
                        onClose={handleCloseModal}
                        onConfirm={handleConfirmModal}
                    />
                </div>
            ) : (
                <div>Please Log In!</div>
            )}
        </div>
    )
}

export default LiquidityPools
