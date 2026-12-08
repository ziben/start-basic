import { lazy, Suspense, type ReactElement } from 'react'

const enableTanStackDevtools =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_TANSTACK_DEVTOOLS === 'true'

const LazyTanStackDevtools = lazy(async () => {
  const [{ TanStackDevtools }, { ReactQueryDevtoolsPanel }, { TanStackRouterDevtoolsPanel }, { default: ClientPlugin }] =
    await Promise.all([
      import('@tanstack/react-devtools'),
      import('@tanstack/react-query-devtools'),
      import('@tanstack/react-router-devtools'),
      import('./client-plugin'),
    ])

  return {
    default: function DevtoolsInner() {
      return (
        <TanStackDevtools
          eventBusConfig={{
            debug: false,
            connectToServerBus: true,
          }}
          plugins={[
            {
              name: 'TanStack Query',
              render: <ReactQueryDevtoolsPanel />,
            },
            {
              name: 'TanStack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            {
              name: 'Client Plugin',
              render: <ClientPlugin />,
            },
          ]}
        />
      )
    },
  }
})

export default function DevtoolsExample(): ReactElement | null {
  if (!enableTanStackDevtools) return null

  return (
    <Suspense fallback={null}>
      <LazyTanStackDevtools />
    </Suspense>
  )
}
