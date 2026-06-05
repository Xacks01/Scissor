import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { ClerkProvider, useAuth } from '@clerk/clerk-react'
import { ConvexProviderWithClerk } from 'convex/react-clerk'
import { ConvexReactClient } from 'convex/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { initMonitoring } from './services/monitoring'

// Initialize Sentry/PostHog monitoring
initMonitoring();

const convexUrl = (import.meta.env.VITE_CONVEX_URL as string) || "https://dummy-convex-url.convex.cloud"
const clerkPublishableKey = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string) || "pk_test_dummy"

const convex = new ConvexReactClient(convexUrl)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ClerkProvider publishableKey={clerkPublishableKey}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  </React.StrictMode>,
)
