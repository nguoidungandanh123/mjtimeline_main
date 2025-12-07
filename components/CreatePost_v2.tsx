// ============================================================================
// OPTIMIZED CREATEPOST COMPONENT (v2)
// ============================================================================
// 
// Improvements:
// - Extracted styles to CSS modules
// - Better error handling
// - Memoization
// - Separated concerns
// - Type safety

"use client"

import { useState, useCallback, memo } from "react"
import { useTimeline } from "@/hooks/useTimeline"
import { Button, TextArea, Flex, Text, Card } from "@radix-ui/themes"
import ClipLoader from "react-spinners/ClipLoader"
import styles from "./CreatePost.module.css"

// ============================================================================
// CONSTANTS
// ============================================================================

const CONTENT_MIN_LENGTH = 3
const CONTENT_MAX_LENGTH = 500
const PLACEHOLDER_TEXT = "What's happening in your world? Share your micro-journalism... ✍️"

// ============================================================================
// VALIDATION HELPER
// ============================================================================

interface ValidationError {
    isValid: boolean
    message: string | null
}

function validateContent(content: string): ValidationError {
    const trimmed = content.trim()

    if (!trimmed) {
        return { isValid: false, message: "Content cannot be empty" }
    }

    if (trimmed.length < CONTENT_MIN_LENGTH) {
        return {
            isValid: false,
            message: `Post must be at least ${CONTENT_MIN_LENGTH} characters`,
        }
    }

    if (trimmed.length > CONTENT_MAX_LENGTH) {
        return {
            isValid: false,
            message: `Post content must be ${CONTENT_MAX_LENGTH} characters or less`,
        }
    }

    return { isValid: true, message: null }
}

// ============================================================================
// SUB-COMPONENTS (Memoized)
// ============================================================================

interface InitializePromptProps {
    isPending: boolean
    onInitialize: () => void
}

const InitializePrompt = memo(
    ({ isPending, onInitialize }: InitializePromptProps) => (
        <Card className={styles.card}>
            <Text size="4" className={styles.initText}>
                Create a new Timeline to start posting
            </Text>
            <Button
                size="3"
                onClick={onInitialize}
                disabled={isPending}
                className={`${styles.button} ${styles.primaryButton}`}
            >
                {isPending ? (
                    <Flex align="center" gap="2">
                        <ClipLoader size={16} color="white" />
                        <span>Creating Timeline...</span>
                    </Flex>
                ) : (
                    "🚀 Initialize Timeline"
                )}
            </Button>
        </Card>
    )
)

InitializePrompt.displayName = "InitializePrompt"

interface ErrorMessageProps {
    message: string
}

const ErrorMessage = memo(({ message }: ErrorMessageProps) => (
    <div className={styles.error}>
        <Text size="2" className={styles.errorText}>
            ⚠️ {message}
        </Text>
    </div>
))

ErrorMessage.displayName = "ErrorMessage"

interface SuccessMessageProps {
    hash?: string
}

const SuccessMessage = memo(({ hash }: SuccessMessageProps) => {
    if (!hash) return null

    return (
        <div className={styles.success}>
            <Text size="2" className={styles.successText}>
                ✅ Post created successfully!
            </Text>
        </div>
    )
})

SuccessMessage.displayName = "SuccessMessage"

// ============================================================================
// MAIN COMPONENT
// ============================================================================

interface CreatePostProps {
    className?: string
}

export const CreatePost = memo(({ className }: CreatePostProps) => {
    const { timelineId, state, isConnected, actions } = useTimeline()
    const [content, setContent] = useState("")
    const [localError, setLocalError] = useState<string | null>(null)

    const validation = validateContent(content)

    const handleSubmit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault()
            setLocalError(null)

            if (!timelineId) {
                setLocalError("Please initialize timeline first")
                return
            }

            if (!validation.isValid) {
                setLocalError(validation.message || "Invalid content")
                return
            }

            try {
                await actions.createPost(content.trim())
                setContent("")
            } catch (error) {
                setLocalError(
                    error instanceof Error ? error.message : "Unknown error"
                )
            }
        },
        [timelineId, validation, content, actions]
    )

    const handleInitialize = useCallback(async () => {
        setLocalError(null)
        try {
            await actions.createTimeline()
        } catch (error) {
            setLocalError(
                error instanceof Error ? error.message : "Failed to create timeline"
            )
        }
    }, [actions])

    if (!isConnected) {
        return null
    }

    if (!timelineId) {
        return (
            <InitializePrompt
                isPending={state.isPending}
                onInitialize={handleInitialize}
            />
        )
    }

    return (
        <Card className={`${styles.card} ${className || ""}`}>
            <form onSubmit={handleSubmit}>
                <TextArea
                    placeholder={PLACEHOLDER_TEXT}
                    value={content}
                    onChange={(e) => setContent(e.currentTarget.value)}
                    disabled={state.isPending}
                    className={styles.textarea}
                />

                <Flex justify="between" align="center" className={styles.footer}>
                    <Text size="1" className={styles.charCount}>
                        {content.trim().length}/{CONTENT_MAX_LENGTH} characters
                    </Text>

                    <Button
                        type="submit"
                        size="3"
                        disabled={state.isPending || !validation.isValid}
                        className={`${styles.button} ${
                            state.isPending || !validation.isValid
                                ? styles.buttonDisabled
                                : styles.primaryButton
                        }`}
                    >
                        {state.isPending ? (
                            <Flex align="center" gap="2">
                                <ClipLoader size={14} color="white" />
                                <span>Posting...</span>
                            </Flex>
                        ) : (
                            "📤 Post"
                        )}
                    </Button>
                </Flex>
            </form>

            {(localError || state.error) && (
                <ErrorMessage
                    message={
                        localError || state.error?.message || "Unknown error"
                    }
                />
            )}

            <SuccessMessage hash={state.hash} />
        </Card>
    )
})

CreatePost.displayName = "CreatePost"

export default CreatePost
