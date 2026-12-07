import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { JSDOM } from 'jsdom'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'
import { iamAccessApi } from '../src/features/iam/api/iamAccessApi.ts'
import { iamAccessReducer } from '../src/features/iam/model/iamAccessSlice.ts'
import {
  authReducer,
  setBootstrapping,
  setCredentials,
  startSession,
} from '../src/features/iam/model/authSlice.ts'

register('./loader.mjs', import.meta.url)

const React = (await import('react')).default
const { act } = await import('react')
const ReactDOMClient = await import('react-dom/client')
const { RouterProvider } = await import('react-router-dom')
const { Provider } = await import('react-redux')
const { createAppMemoryRouter, routeConfig } = await import('../src/app/router.tsx')

function setupDom() {
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost/',
  })
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.window = dom.window as unknown as Window & typeof globalThis
  globalThis.document = dom.window.document
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.KeyboardEvent = dom.window.KeyboardEvent
  globalThis.MouseEvent = dom.window.MouseEvent

  // @ts-expect-error mock matchMedia
  globalThis.window.matchMedia = (query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => true,
  })

  const OriginalRequest = globalThis.Request
  globalThis.Request = class extends OriginalRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      if (typeof input === 'string' && input.startsWith('/')) {
        super(`http://localhost${input}`, init)
      } else {
        super(input, init)
      }
    }
  } as unknown as typeof Request

  return { rootElement: dom.window.document.getElementById('root')! }
}

function createStore(authenticated: boolean, roles: string[] = ['SHOP_OWNER']) {
  const store = configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      [iamAccessApi.reducerPath]: iamAccessApi.reducer,
      iamAccess: iamAccessReducer,
      auth: authReducer,
    },
    middleware: (gDM) => gDM().concat(baseApi.middleware, iamAccessApi.middleware),
  })

  if (authenticated) {
    store.dispatch(startSession())
    store.dispatch(
      setCredentials({
        accessToken: 'test-token',
        user: {
          id: 'usr-report-test',
          username: 'report_user',
          email: 'report@aquasuite.vn',
          roles,
        },
        generation: 1,
      }),
    )
  }

  store.dispatch(setBootstrapping(false))
  return store
}

async function renderAt(initialUrl: string, authenticated: boolean, roles: string[] = ['SHOP_OWNER']) {
  const { rootElement } = setupDom()
  const store = createStore(authenticated, roles)
  const router = createAppMemoryRouter([initialUrl])
  const root = ReactDOMClient.createRoot(rootElement)

  await act(async () => {
    root.render(
      React.createElement(
        Provider,
        { store },
        React.createElement(RouterProvider, { router }),
      ),
    )
  })

  return { router, container: rootElement, root }
}

test('Business Reports — routeConfig registers reports/revenue and reports/inventory-valuation under /app', () => {
  const protectedWrapper = routeConfig.find(
    (r) => r.children && r.children.some((c) => c.path === '/app'),
  )
  const appRoute = protectedWrapper?.children?.find((c) => c.path === '/app')
  const childPaths = appRoute?.children?.map((c) => c.path).filter(Boolean) ?? []

  assert.ok(childPaths.includes('reports/revenue'))
  assert.ok(childPaths.includes('reports/inventory-valuation'))
})

test('Business Reports — unauthenticated access to report routes redirects to /login', async () => {
  for (const url of ['/app/reports/revenue', '/app/reports/inventory-valuation']) {
    const { router } = await renderAt(url, false)
    assert.strictEqual(router.state.location.pathname, '/login')
  }
})

test('Business Reports — SHOP_OWNER and ACCOUNTANT see report links in sidebar and can open both report pages', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ message: 'mocked' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })

  try {
    for (const role of ['SHOP_OWNER', 'ACCOUNTANT']) {
      const { router, container } = await renderAt('/app/dashboard', true, [role])
      const revenueLink = container.querySelector(
        '#desktop-sidebar-navigation a[href="/app/reports/revenue"]',
      ) as HTMLAnchorElement | null
      const valuationLink = container.querySelector(
        '#desktop-sidebar-navigation a[href="/app/reports/inventory-valuation"]',
      ) as HTMLAnchorElement | null

      assert.ok(revenueLink, `${role} must see Báo cáo doanh thu in sidebar`)
      assert.ok(valuationLink, `${role} must see Định giá tồn kho in sidebar`)

      await act(async () => {
        revenueLink.click()
      })
      assert.strictEqual(router.state.location.pathname, '/app/reports/revenue')
      assert.ok(container.innerHTML.includes('Báo cáo doanh thu'))
      assert.ok(container.innerHTML.includes('Xuất Excel'))
      assert.ok(container.innerHTML.includes('Xuất PDF'))

      await act(async () => {
        valuationLink.click()
      })
      assert.strictEqual(router.state.location.pathname, '/app/reports/inventory-valuation')
      assert.ok(container.innerHTML.includes('Báo cáo Định giá Tồn kho'))
      assert.ok(container.innerHTML.includes('Xuất Excel'))
      assert.ok(container.innerHTML.includes('Xuất PDF (Top 50)'))
    }
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('Business Reports — SALES_STAFF and SHIPPER do not see report links and get access-denied notice on direct navigation', async () => {
  for (const role of ['SALES_STAFF', 'SHIPPER']) {
    const { container } = await renderAt('/app/reports/revenue', true, [role])
    assert.strictEqual(
      container.querySelector('#desktop-sidebar-navigation a[href="/app/reports/revenue"]'),
      null,
      `${role} must NOT see revenue report link in sidebar`,
    )
    assert.strictEqual(
      container.querySelector('#desktop-sidebar-navigation a[href="/app/reports/inventory-valuation"]'),
      null,
      `${role} must NOT see inventory valuation link in sidebar`,
    )
    assert.ok(container.innerHTML.includes('Không có quyền truy cập báo cáo doanh thu'))

    const valuationRender = await renderAt('/app/reports/inventory-valuation', true, [role])
    assert.ok(
      valuationRender.container.innerHTML.includes('Không có quyền truy cập báo cáo định giá tồn kho'),
    )
  }
})
