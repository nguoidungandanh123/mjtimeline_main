# Best Practices & Code Optimization Guide

## 🎯 TypeScript Best Practices

### 1. Remove `any` Types

**❌ Bad:**
```typescript
const fields = result.data.content.fields as any
const value = parseInt(fields.value, 10)
```

**✅ Good:**
```typescript
interface TimelineFields {
    post_count: string
    posts: {
        fields: {
            id: { id: string }
        }
    }
}

const fields = result.data.content.fields as TimelineFields
const value = parseInt(fields.post_count, 10)
```

### 2. Type Safety in Callbacks

**❌ Bad:**
```typescript
const handleClick = (e: any) => {
    const value = e.currentTarget.value
}
```

**✅ Good:**
```typescript
const handleClick = (e: React.FormEvent<HTMLInputElement>) => {
    const value = e.currentTarget.value
}
```

### 3. Discriminated Unions

**❌ Bad:**
```typescript
type State = {
    status: "loading" | "error" | "success"
    data?: Post[]
    error?: Error
}
```

**✅ Good:**
```typescript
type State = 
    | { status: "loading" }
    | { status: "error"; error: Error }
    | { status: "success"; data: Post[] }
```

---

## ⚡ Performance Optimizations

### 1. Memoization

**❌ Bad - Re-renders on every parent change:**
```typescript
export function PostCard({ post }: PostCardProps) {
    return <div>{post.content}</div>
}
```

**✅ Good - Only re-renders if props change:**
```typescript
export const PostCard = memo(
    function PostCard({ post }: PostCardProps) {
        return <div>{post.content}</div>
    },
    (prev, next) => prev.post.id === next.post.id
)
```

### 2. useCallback Dependency

**❌ Bad - Creates new function on every render:**
```typescript
const handleClick = () => {
    actions.fetchPosts()
}
```

**✅ Good - Function only changes when dependencies change:**
```typescript
const handleClick = useCallback(() => {
    actions.fetchPosts()
}, [actions])
```

### 3. useMemo for Expensive Calculations

**❌ Bad - Filters on every render:**
```typescript
const visiblePosts = posts.filter(p => p.timestamp > someTime)
```

**✅ Good - Only filters when dependencies change:**
```typescript
const visiblePosts = useMemo(
    () => posts.filter(p => p.timestamp > someTime),
    [posts, someTime]
)
```

### 4. Code Splitting

**❌ Bad - All code in one bundle:**
```typescript
// app/page.tsx
import heavy from "@/lib/heavy-analysis"
```

**✅ Good - Lazy load heavy modules:**
```typescript
const HeavyComponent = lazy(() => import("@/components/Heavy"))

export function Page() {
    return (
        <Suspense fallback={<Spinner />}>
            <HeavyComponent />
        </Suspense>
    )
}
```

---

## 🔐 Security Best Practices

### 1. Input Validation

**❌ Bad - Trust user input:**
```typescript
const createPost = async (content: string) => {
    await actions.createPost(content)
}
```

**✅ Good - Validate before using:**
```typescript
const validateContent = (content: string) => {
    if (!content.trim()) return { valid: false, error: "Empty" }
    if (content.length < 3) return { valid: false, error: "Too short" }
    if (content.length > 500) return { valid: false, error: "Too long" }
    return { valid: true }
}

const createPost = async (content: string) => {
    const { valid, error } = validateContent(content)
    if (!valid) throw new Error(error)
    await actions.createPost(content)
}
```

### 2. XSS Prevention

**❌ Bad - User content as HTML:**
```typescript
<div dangerouslySetInnerHTML={{ __html: post.content }} />
```

**✅ Good - Sanitize first:**
```typescript
import DOMPurify from "dompurify"

<div>{DOMPurify.sanitize(post.content)}</div>
```

### 3. Environment Variables

**❌ Bad - Hardcoded sensitive data:**
```typescript
const PACKAGE_ID = "0x123abc..."
const API_KEY = "secret_key"
```

**✅ Good - Use environment variables:**
```typescript
// .env.local
NEXT_PUBLIC_PACKAGE_ID=0x123abc...
NEXT_SECRET_API_KEY=secret_key

// In code
const packageId = process.env.NEXT_PUBLIC_PACKAGE_ID
const apiKey = process.env.NEXT_SECRET_API_KEY
```

---

## 🧪 Testing Best Practices

### 1. Unit Testing

**Setup (using Vitest):**
```bash
npm install -D vitest @testing-library/react
```

**Example:**
```typescript
import { describe, it, expect } from "vitest"
import { validateContent } from "@/lib/validation"

describe("validateContent", () => {
    it("should reject empty content", () => {
        const result = validateContent("")
        expect(result.valid).toBe(false)
    })

    it("should accept valid content", () => {
        const result = validateContent("Hello world")
        expect(result.valid).toBe(true)
    })

    it("should reject content > 500 chars", () => {
        const result = validateContent("a".repeat(501))
        expect(result.valid).toBe(false)
    })
})
```

### 2. Integration Testing

```typescript
import { render, screen, fireEvent } from "@testing-library/react"
import { CreatePost } from "@/components/CreatePost"

describe("CreatePost Component", () => {
    it("should submit form with valid content", async () => {
        render(<CreatePost />)
        
        const input = screen.getByPlaceholderText(/What's happening/)
        fireEvent.change(input, { target: { value: "Hello" } })
        
        const button = screen.getByRole("button", { name: /Post/ })
        fireEvent.click(button)
        
        // Assert submission happened
        expect(screen.getByText(/success/i)).toBeInTheDocument()
    })
})
```

### 3. E2E Testing (Playwright)

```bash
npm install -D @playwright/test
```

```typescript
import { test, expect } from "@playwright/test"

test("create and view post", async ({ page }) => {
    await page.goto("http://localhost:3000")
    
    // Connect wallet
    await page.click("button:has-text('Connect Wallet')")
    
    // Create timeline
    await page.click("button:has-text('Initialize Timeline')")
    await page.waitForLoadState("networkidle")
    
    // Create post
    await page.fill("textarea", "Hello world!")
    await page.click("button:has-text('Post')")
    await page.waitForLoadState("networkidle")
    
    // Verify post appears
    expect(await page.textContent("body")).toContain("Hello world!")
})
```

---

## 📦 Dependencies Management

### 1. Check for Updates

```bash
npm outdated
npm update
npm audit
npm audit fix
```

### 2. Clean Dependencies

```bash
# Remove unused dependencies
npm prune

# Check what's in node_modules
npm ls
```

### 3. Tree-Shaking

```typescript
// ❌ Bad - Imports entire module
import * as utils from "@/lib/utils"
utils.validateContent(text)

// ✅ Good - Only imports needed function
import { validateContent } from "@/lib/utils"
validateContent(text)
```

---

## 🚀 Build Optimization

### 1. Next.js Config

```typescript
// next.config.ts
const config: NextConfig = {
    reactStrictMode: true,
    compress: true,
    swcMinify: true,
    optimizeFonts: true,
    images: {
        formats: ["image/avif", "image/webp"],
    },
}
```

### 2. Code Splitting

```typescript
// Automatically split at route level
export const dynamic = "force-dynamic" // Disable static generation if needed
```

### 3. Bundle Analysis

```bash
npm install -D @next/bundle-analyzer

// next.config.ts
const withBundleAnalyzer = require("@next/bundle-analyzer")({
    enabled: process.env.ANALYZE === "true",
})

module.exports = withBundleAnalyzer(config)
```

```bash
ANALYZE=true npm run build
```

---

## 🔄 Error Handling Patterns

### 1. Error Boundaries

```typescript
interface ErrorBoundaryProps {
    children: React.ReactNode
    fallback?: React.ReactNode
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps> {
    state = { hasError: false, error: null }

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error }
    }

    render() {
        if (this.state.hasError) {
            return this.props.fallback || <ErrorFallback error={this.state.error} />
        }
        return this.props.children
    }
}

// Usage
<ErrorBoundary fallback={<div>Something went wrong</div>}>
    <MyComponent />
</ErrorBoundary>
```

### 2. Retry Logic

```typescript
async function retryWithExponentialBackoff<T>(
    fn: () => Promise<T>,
    maxRetries = 3,
    baseDelay = 1000
): Promise<T> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            return await fn()
        } catch (error) {
            if (attempt === maxRetries - 1) throw error
            
            const delay = baseDelay * Math.pow(2, attempt)
            await new Promise(resolve => setTimeout(resolve, delay))
        }
    }
    throw new Error("Max retries exceeded")
}

// Usage
const posts = await retryWithExponentialBackoff(
    () => fetchPosts(),
    3,
    1000
)
```

### 3. Error Recovery

```typescript
interface AsyncState<T> {
    status: "idle" | "pending" | "success" | "error"
    data: T | null
    error: Error | null
}

type AsyncAction<T> =
    | { type: "PENDING" }
    | { type: "SUCCESS"; payload: T }
    | { type: "ERROR"; payload: Error }
    | { type: "RETRY" }

function asyncReducer<T>(state: AsyncState<T>, action: AsyncAction<T>): AsyncState<T> {
    switch (action.type) {
        case "PENDING":
            return { ...state, status: "pending", error: null }
        case "SUCCESS":
            return { status: "success", data: action.payload, error: null }
        case "ERROR":
            return { ...state, status: "error", error: action.payload }
        case "RETRY":
            return { ...state, status: "pending" }
        default:
            return state
    }
}
```

---

## 🎨 CSS Best Practices

### 1. CSS Modules

```typescript
// ✅ Good - Type-safe, scoped
import styles from "./Button.module.css"

export function Button() {
    return <button className={styles.primary}>Click me</button>
}
```

```css
/* Button.module.css */
.primary {
    background: linear-gradient(135deg, #6366f1, #8b5cf6);
    color: white;
    padding: 0.5rem 1rem;
    border-radius: 0.5rem;
}
```

### 2. Responsive Design

```css
/* Mobile first */
.container {
    padding: 1rem;
    font-size: 0.875rem;
}

@media (min-width: 640px) {
    .container {
        padding: 2rem;
        font-size: 1rem;
    }
}

@media (min-width: 1024px) {
    .container {
        padding: 3rem;
        font-size: 1.125rem;
    }
}
```

### 3. Performance

```typescript
// ❌ Bad - Generates CSS every render
<div style={{ background: `hsl(${hue}, 100%, 50%)` }} />

// ✅ Good - Pre-computed or CSS variable
<div style={{ "--hue": hue } as CSSProperties} className={styles.element} />
```

```css
/* styles.css */
.element {
    background: hsl(var(--hue), 100%, 50%);
}
```

---

## 📊 Monitoring & Analytics

### 1. Performance Monitoring

```typescript
// Web Vitals
import { getCLS, getFID, getFCP, getLCP, getTTFB } from "web-vitals"

export function reportWebVitals(metric: any) {
    console.log(metric)
    // Send to analytics service
}

getCLS(reportWebVitals)
getFID(reportWebVitals)
getFCP(reportWebVitals)
getLCP(reportWebVitals)
getTTFB(reportWebVitals)
```

### 2. Error Tracking

```typescript
import * as Sentry from "@sentry/nextjs"

Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NODE_ENV,
    integrations: [new Sentry.Replay()],
})

export default Sentry.withSentryConfig(app, {
    // Your options...
})
```

---

## ✅ Checklist untuk Production

- [ ] TypeScript strict mode enabled
- [ ] No `any` types
- [ ] All functions have types
- [ ] Error boundaries implemented
- [ ] Loading states added
- [ ] Error messages user-friendly
- [ ] Mobile responsive
- [ ] Accessibility (a11y) tested
- [ ] Performance optimized
- [ ] Security audited
- [ ] Tests written
- [ ] CI/CD setup
- [ ] Monitoring configured
- [ ] Documentation updated
- [ ] Changelog prepared

---

*Continuous improvement is the key to great code!*
