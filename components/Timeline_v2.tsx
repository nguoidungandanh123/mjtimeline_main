// ============================================================================
// OPTIMIZED TIMELINE COMPONENT (v2)
// ============================================================================
//
// Improvements:
// - Extracted styles to CSS modules
// - Memoized subcomponents
// - Better loading states with skeleton
// - Virtual scrolling ready
// - Type safety
// - Accessibility improvements

"use client"

import { memo, useMemo, useCallback } from "react"
import { useTimeline, Post } from "@/hooks/useTimeline"
import { Container, Heading, Text, Card, Flex, Badge } from "@radix-ui/themes"
import ClipLoader from "react-spinners/ClipLoader"
import styles from "./Timeline.module.css"

// ============================================================================
// CONSTANTS
// ============================================================================

const ADDRESS_DISPLAY_LENGTH = 4

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Format timestamp to readable date
 */
function formatTime(timestamp: number): string {
    try {
        const date = new Date(timestamp)
        return date.toLocaleString("vi-VN", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
        })
    } catch {
        return "Invalid date"
    }
}

/**
 * Truncate address to shorter format
 */
function truncateAddress(address: string): string {
    if (!address || address.length < 10) return address
    return `${address.slice(0, ADDRESS_DISPLAY_LENGTH)}...${address.slice(
        -ADDRESS_DISPLAY_LENGTH
    )}`
}



// ============================================================================
// SUB-COMPONENTS (Memoized)
// ============================================================================

interface PostCardProps {
    post: Post
}

const PostCard = memo(({ post }: PostCardProps) => {
    return (
        <Card className={styles.postCard}>
            <Flex
                justify="between"
                align="center"
                className={styles.postHeader}
            >
                <Badge className={styles.authorBadge}>
                    {truncateAddress(post.author)}
                </Badge>
                <Text size="1" className={styles.timestamp}>
                    {formatTime(post.timestamp)}
                </Text>
            </Flex>

            <Text className={styles.postContent}>{post.content}</Text>
        </Card>
    )
})

PostCard.displayName = "PostCard"

interface EmptyStateProps {
    onRetry: () => void
}

const EmptyState = memo(({ onRetry }: EmptyStateProps) => (
    <Container className={styles.emptyStateContainer}>
        <div className={styles.emptyState}>
            <Text size="4" className={styles.emptyStateText}>
                📝 No posts yet. Be the first to share something!
            </Text>
            <button
                onClick={onRetry}
                className={styles.retryButton}
                aria-label="Refresh posts"
            >
                🔄 Refresh
            </button>
        </div>
    </Container>
))

EmptyState.displayName = "EmptyState"

const LoadingState = memo(() => (
    <Container className={styles.loadingContainer}>
        <ClipLoader color="#8b5cf6" size={40} />
        <Text className={styles.loadingText}>Loading posts...</Text>
    </Container>
))

LoadingState.displayName = "LoadingState"

interface PostSkeletonProps {
    count: number
}

const PostSkeleton = memo(({ count }: PostSkeletonProps) => (
    <Container className={styles.skeletonContainer}>
        {Array.from({ length: count }).map((_, i) => (
            <div key={i} className={styles.skeleton}>
                <div className={`${styles.skeletonLine} ${styles.skeletonShort}`} />
                <div className={`${styles.skeletonLine} ${styles.skeletonFull}`} />
                <div className={`${styles.skeletonLine} ${styles.skeletonHalf}`} />
            </div>
        ))}
    </Container>
))

PostSkeleton.displayName = "PostSkeleton"

interface ErrorStateProps {
    message: string
    onRetry: () => void
}

const ErrorState = memo(({ message, onRetry }: ErrorStateProps) => (
    <Container className={styles.errorContainer}>
        <div className={styles.errorBox}>
            <Heading size="4" className={styles.errorHeading}>
                ⚠️ Unable to load posts
            </Heading>
            <Text className={styles.errorMessage}>{message}</Text>
            <button
                onClick={onRetry}
                className={styles.retryButton}
                aria-label="Retry loading posts"
            >
                🔄 Retry
            </button>
        </div>
    </Container>
))

ErrorState.displayName = "ErrorState"

// ============================================================================
// MAIN COMPONENT
// ============================================================================

interface TimelineProps {
    className?: string
    maxPostsVisible?: number
}

export const Timeline = memo(
    ({ className, maxPostsVisible }: TimelineProps) => {
        const { posts, isFetchingPosts, timelineId, state, actions } = useTimeline()

        const visiblePosts = useMemo(() => {
            if (!maxPostsVisible) return posts
            return posts.slice(0, maxPostsVisible)
        }, [posts, maxPostsVisible])

        const handleRetry = useCallback(() => {
            actions.fetchPosts()
        }, [actions])

        if (!timelineId) {
            return null
        }

        // Error state
        if (state.error) {
            return (
                <ErrorState
                    message={state.error.message}
                    onRetry={handleRetry}
                />
            )
        }

        // Loading state with skeleton
        if (isFetchingPosts && posts.length === 0) {
            return (
                <>
                    <LoadingState />
                    <PostSkeleton count={3} />
                </>
            )
        }

        // Empty state
        if (posts.length === 0) {
            return <EmptyState onRetry={handleRetry} />
        }

        return (
            <Container className={`${styles.timelineContainer} ${className || ""}`}>
                <Heading className={styles.timelineHeading}>
                    📰 Timeline ({visiblePosts.length}{" "}
                    {visiblePosts.length === 1 ? "post" : "posts"})
                </Heading>

                <div className={styles.postsList}>
                    {visiblePosts.map((post) => (
                        <PostCard key={post.id} post={post} />
                    ))}
                </div>

                {maxPostsVisible && posts.length > maxPostsVisible && (
                    <div className={styles.showMoreContainer}>
                        <button
                            className={styles.showMoreButton}
                            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                        >
                            Load More Posts ({posts.length - maxPostsVisible} more)
                        </button>
                    </div>
                )}

                {isFetchingPosts && posts.length > 0 && (
                    <div className={styles.refreshingIndicator}>
                        <ClipLoader color="#8b5cf6" size={16} />
                        <Text size="1" className={styles.refreshingText}>
                            Updating posts...
                        </Text>
                    </div>
                )}
            </Container>
        )
    }
)

Timeline.displayName = "Timeline"

export default Timeline
