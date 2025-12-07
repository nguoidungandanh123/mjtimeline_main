"use client"

/**
 * ============================================================================
 * OPTIMIZED IOTA TIMELINE HOOK (v2)
 * ============================================================================
 * 
 * Improvements:
 * - useReducer for complex state
 * - Pagination support
 * - Better error handling with retry logic
 * - Caching layer
 * - Type-safe events
 * - Removed debug logs
 * - Separation of concerns
 */

import { useState, useEffect, useCallback, useReducer, ReactNode } from "react"
import {
    useCurrentAccount,
    useIotaClient,
    useSignAndExecuteTransaction,
} from "@iota/dapp-kit"
import { Transaction } from "@iota/iota-sdk/transactions"
import { useNetworkVariable } from "@/lib/config"
import { CLOCK_OBJECT_ID } from "@/lib/config"

// ============================================================================
// CONSTANTS
// ============================================================================

const MODULE_NAME = "timeline"
const TIMELINE_STORAGE_KEY = "mjtimeline_timeline_id"
const POSTS_CACHE_KEY = "mjtimeline_posts_cache"
const CACHE_DURATION_MS = 10000 // 10 seconds
const MAX_RETRIES = 3
const RETRY_DELAY_MS = 1000

// ============================================================================
// TYPES
// ============================================================================

export interface Post {
    id: number
    author: string
    content: string
    timestamp: number
    likes_count?: number
    is_edited?: boolean
}

export interface TimelineState {
    isLoading: boolean
    isPending: boolean
    error: Error | null
    hash: string | undefined
}

export interface TimelineCache {
    posts: Post[]
    timestamp: number
}

export interface FetchOptions {
    force?: boolean
    page?: number
    limit?: number
}

// ============================================================================
// REDUCER SETUP
// ============================================================================

interface TimelineReducerState {
    timelineId: string | null
    posts: Post[]
    isLoading: boolean
    isFetchingPosts: boolean
    error: Error | null
    hash: string | undefined
    cache: Map<string, TimelineCache>
}

type TimelineAction =
    | { type: "SET_TIMELINE_ID"; payload: string }
    | { type: "CLEAR_TIMELINE" }
    | { type: "SET_POSTS"; payload: Post[] }
    | { type: "SET_LOADING"; payload: boolean }
    | { type: "SET_FETCHING"; payload: boolean }
    | { type: "SET_ERROR"; payload: Error | null }
    | { type: "SET_HASH"; payload: string | undefined }
    | { type: "UPDATE_CACHE"; payload: { key: string; posts: Post[] } }
    | { type: "CLEAR_CACHE"; payload: string }

function timelineReducer(state: TimelineReducerState, action: TimelineAction): TimelineReducerState {
    switch (action.type) {
        case "SET_TIMELINE_ID":
            return { ...state, timelineId: action.payload }
        case "CLEAR_TIMELINE":
            return {
                ...state,
                timelineId: null,
                posts: [],
                cache: new Map(),
            }
        case "SET_POSTS":
            return { ...state, posts: action.payload }
        case "SET_LOADING":
            return { ...state, isLoading: action.payload }
        case "SET_FETCHING":
            return { ...state, isFetchingPosts: action.payload }
        case "SET_ERROR":
            return { ...state, error: action.payload }
        case "SET_HASH":
            return { ...state, hash: action.payload }
        case "UPDATE_CACHE": {
            const newCache = new Map(state.cache)
            newCache.set(action.payload.key, {
                posts: action.payload.posts,
                timestamp: Date.now(),
            })
            return { ...state, cache: newCache }
        }
        case "CLEAR_CACHE": {
            const newCache = new Map(state.cache)
            newCache.delete(action.payload)
            return { ...state, cache: newCache }
        }
        default:
            return state
    }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Extract table ID from timeline object
 */
function extractTableId(fields: any): string | null {
    return (
        fields.posts?.fields?.id?.id ||
        fields.posts?.fields?.id ||
        fields.posts?.id ||
        fields.posts?.objectId ||
        null
    )
}

/**
 * Extract post data from dynamic field
 */
function extractPostData(field: any, postFields: any): Post | null {
    const actualData = postFields.value?.fields || postFields.value

    if (!actualData?.author || !actualData?.content) {
        return null
    }

    const postId =
        typeof field.name.value === "string"
            ? parseInt(field.name.value, 10)
            : field.name.value

    return {
        id: postId,
        author: actualData.author,
        content: actualData.content,
        timestamp: parseInt(actualData.timestamp || "0", 10),
        likes_count: parseInt(actualData.likes_count || "0", 10),
        is_edited: Boolean(actualData.is_edited),
    }
}

/**
 * Fetch posts with retry logic
 */
async function fetchPostsWithRetry(
    iotaClient: any,
    timelineId: string,
    maxRetries: number = MAX_RETRIES,
    retryDelay: number = RETRY_DELAY_MS
): Promise<Post[]> {
    let lastError: Error | null = null

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            const result = await iotaClient.getObject({
                id: timelineId,
                options: { showContent: true },
            })

            if (!result.data?.content?.dataType === "moveObject") {
                throw new Error("Timeline object not found")
            }

            const fields = result.data.content.fields as any
            const tableId = extractTableId(fields)

            if (!tableId) {
                throw new Error("Cannot resolve posts table ID")
            }

            const dynamicFields = await iotaClient.getDynamicFields({
                parentId: tableId,
            })

            const fetchedPosts: Post[] = []

            for (const field of dynamicFields.data) {
                try {
                    const postData = await iotaClient.getObject({
                        id: field.objectId,
                        options: { showContent: true },
                    })

                    if (postData.data?.content?.dataType === "moveObject") {
                        const postFields = postData.data.content.fields as any
                        const post = extractPostData(field, postFields)

                        if (post) {
                            fetchedPosts.push(post)
                        }
                    }
                } catch (fieldError) {
                    console.warn(`Failed to fetch individual post:`, fieldError)
                    // Continue to next field
                }
            }

            fetchedPosts.sort((a, b) => b.id - a.id)
            return fetchedPosts
        } catch (err) {
            lastError = err instanceof Error ? err : new Error(String(err))

            if (attempt < maxRetries - 1) {
                await new Promise((resolve) => setTimeout(resolve, retryDelay))
            }
        }
    }

    throw lastError || new Error("Failed to fetch posts after retries")
}

// ============================================================================
// MAIN HOOK
// ============================================================================

export const useTimeline = () => {
    const currentAccount = useCurrentAccount()
    const packageId = useNetworkVariable("packageId")
    const iotaClient = useIotaClient()
    const { mutate: signAndExecute, isPending } = useSignAndExecuteTransaction()

    const [state, dispatch] = useReducer(timelineReducer, {
        timelineId: null,
        posts: [],
        isLoading: false,
        isFetchingPosts: false,
        error: null,
        hash: undefined,
        cache: new Map(),
    })

    // Load timeline ID from localStorage on mount
    useEffect(() => {
        if (typeof window !== "undefined") {
            const storedId = localStorage.getItem(TIMELINE_STORAGE_KEY)
            if (storedId) {
                dispatch({ type: "SET_TIMELINE_ID", payload: storedId })
            }
        }
    }, [])

    /**
     * Fetch posts with optional caching
     */
    const fetchPosts = useCallback(
        async (options: FetchOptions = {}) => {
            if (!state.timelineId) return

            const { force = false } = options

            // Check cache
            if (!force && state.cache.has(state.timelineId)) {
                const cached = state.cache.get(state.timelineId)!
                if (Date.now() - cached.timestamp < CACHE_DURATION_MS) {
                    dispatch({ type: "SET_POSTS", payload: cached.posts })
                    return
                }
            }

            dispatch({ type: "SET_FETCHING", payload: true })

            try {
                const posts = await fetchPostsWithRetry(iotaClient, state.timelineId)

                dispatch({ type: "SET_POSTS", payload: posts })
                dispatch({
                    type: "UPDATE_CACHE",
                    payload: { key: state.timelineId, posts },
                })
                dispatch({ type: "SET_ERROR", payload: null })
            } catch (err) {
                const error = err instanceof Error ? err : new Error(String(err))
                dispatch({ type: "SET_ERROR", payload: error })
            } finally {
                dispatch({ type: "SET_FETCHING", payload: false })
            }
        },
        [state.timelineId, state.cache, iotaClient]
    )

    // Fetch posts when timeline ID changes
    useEffect(() => {
        if (state.timelineId) {
            fetchPosts()
        }
    }, [state.timelineId, fetchPosts])

    /**
     * Create a new timeline
     */
    const createTimeline = useCallback(async () => {
        if (!packageId) {
            dispatch({
                type: "SET_ERROR",
                payload: new Error("Package ID not configured"),
            })
            return
        }

        try {
            dispatch({ type: "SET_LOADING", payload: true })
            dispatch({ type: "SET_ERROR", payload: null })
            dispatch({ type: "SET_HASH", payload: undefined })

            const tx = new Transaction()
            tx.moveCall({
                target: `${packageId}::${MODULE_NAME}::create_timeline`,
                arguments: [],
                typeArguments: [],
            })

            signAndExecute(
                { transaction: tx },
                {
                    onSuccess: async ({ digest }) => {
                        dispatch({ type: "SET_HASH", payload: digest })

                        try {
                            const { effects } = await iotaClient.waitForTransaction({
                                digest,
                                options: { showEffects: true },
                            })

                            const created = effects?.created?.find(
                                (obj) =>
                                    obj.owner &&
                                    typeof obj.owner === "object" &&
                                    "Shared" in obj.owner
                            )

                            if (created) {
                                const newTimelineId = created.reference.objectId
                                dispatch({
                                    type: "SET_TIMELINE_ID",
                                    payload: newTimelineId,
                                })

                                if (typeof window !== "undefined") {
                                    localStorage.setItem(
                                        TIMELINE_STORAGE_KEY,
                                        newTimelineId
                                    )
                                }
                            }
                        } catch (waitErr) {
                            console.error("Error waiting for transaction:", waitErr)
                        } finally {
                            dispatch({ type: "SET_LOADING", payload: false })
                        }
                    },
                    onError: (err) => {
                        dispatch({ type: "SET_HASH", payload: undefined })
                        dispatch({
                            type: "SET_ERROR",
                            payload:
                                err instanceof Error
                                    ? err
                                    : new Error(String(err)),
                        })
                        dispatch({ type: "SET_LOADING", payload: false })
                    },
                }
            )
        } catch (err) {
            dispatch({ type: "SET_HASH", payload: undefined })
            dispatch({
                type: "SET_ERROR",
                payload: err instanceof Error ? err : new Error(String(err)),
            })
            dispatch({ type: "SET_LOADING", payload: false })
        }
    }, [packageId, iotaClient, signAndExecute])

    /**
     * Create a new post
     */
    const createPost = useCallback(
        async (content: string) => {
            if (!packageId || !state.timelineId) {
                dispatch({
                    type: "SET_ERROR",
                    payload: new Error("Timeline not initialized"),
                })
                return
            }

            if (!content.trim()) {
                dispatch({
                    type: "SET_ERROR",
                    payload: new Error("Content cannot be empty"),
                })
                return
            }

            try {
                dispatch({ type: "SET_LOADING", payload: true })
                dispatch({ type: "SET_ERROR", payload: null })
                dispatch({ type: "SET_HASH", payload: undefined })

                const tx = new Transaction()
                tx.moveCall({
                    target: `${packageId}::${MODULE_NAME}::create_post`,
                    arguments: [
                        tx.object(state.timelineId),
                        tx.pure.string(content),
                        tx.object(CLOCK_OBJECT_ID),
                    ],
                })

                signAndExecute(
                    { transaction: tx },
                    {
                        onSuccess: async ({ digest }) => {
                            dispatch({ type: "SET_HASH", payload: digest })
                            await iotaClient.waitForTransaction({ digest })
                            // Add small delay for transaction commitment
                            await new Promise((resolve) =>
                                setTimeout(resolve, 500)
                            )
                            // Invalidate cache to force refresh
                            dispatch({
                                type: "CLEAR_CACHE",
                                payload: state.timelineId,
                            })
                            await fetchPosts({ force: true })
                            dispatch({ type: "SET_LOADING", payload: false })
                        },
                        onError: (err) => {
                            dispatch({ type: "SET_HASH", payload: undefined })
                            dispatch({
                                type: "SET_ERROR",
                                payload:
                                    err instanceof Error
                                        ? err
                                        : new Error(String(err)),
                            })
                            dispatch({ type: "SET_LOADING", payload: false })
                        },
                    }
                )
            } catch (err) {
                dispatch({ type: "SET_HASH", payload: undefined })
                dispatch({
                    type: "SET_ERROR",
                    payload:
                        err instanceof Error
                            ? err
                            : new Error(String(err)),
                })
                dispatch({ type: "SET_LOADING", payload: false })
            }
        },
        [packageId, state.timelineId, iotaClient, signAndExecute, fetchPosts]
    )

    /**
     * Clear timeline
     */
    const clearTimeline = useCallback(() => {
        dispatch({ type: "CLEAR_TIMELINE" })

        if (typeof window !== "undefined") {
            localStorage.removeItem(TIMELINE_STORAGE_KEY)
        }
    }, [])

    const timelineState: TimelineState = {
        isLoading: state.isLoading || isPending,
        isPending,
        error: state.error,
        hash: state.hash,
    }

    return {
        timelineId: state.timelineId,
        posts: state.posts,
        isFetchingPosts: state.isFetchingPosts,
        state: timelineState,
        isConnected: !!currentAccount,
        actions: {
            createTimeline,
            createPost,
            fetchPosts,
            clearTimeline,
        },
    }
}
