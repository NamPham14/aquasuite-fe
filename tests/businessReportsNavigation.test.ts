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
      assert.ok(container.innerHTML.includes('Xuất báo cáo'))
      assert.ok(container.innerHTML.includes('Hóa đơn &amp; Thu tiền'))

      await act(async () => {
        valuationLink.click()
      })
      assert.strictEqual(router.state.location.pathname, '/app/reports/inventory-valuation')
      assert.ok(container.innerHTML.includes('Giá trị tồn kho'))
      assert.ok(container.innerHTML.includes('Excel — toàn bộ danh sách theo bộ lọc'))
      assert.ok(container.innerHTML.includes('PDF — 50 mã có giá trị vốn cao nhất'))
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

test('revenue views retain filters and cache, reconcile invoice totals and export the loaded report', async () => {
  const originalFetch = globalThis.fetch
  const calls: URL[] = []
  let releaseChannel: () => void = () => {}
  const channelGate = new Promise<void>((resolve) => { releaseChannel = resolve })
  const responseHeaders = { 'Content-Type': 'application/json' }

  globalThis.fetch = async (request) => {
    const url = new URL(request instanceof Request ? request.url : String(request), 'http://localhost')
    if (!url.pathname.includes('/dashboard/reports/revenue')) {
      return new Response(JSON.stringify({ success: true, data: [] }), { headers: responseHeaders })
    }
    calls.push(url)
    if (url.pathname.endsWith('/export')) {
      return new Response('report', { headers: { 'Content-Disposition': 'attachment; filename="bao-cao.xlsx"' } })
    }
    const invoice = url.searchParams.get('basis') === 'INVOICE'
    const channel = url.searchParams.get('channel')
    if (channel) await channelGate
    const refundedCash = channel ? 50_000 : 0
    const revenue = invoice ? 900_000 : 1_100_000
    return new Response(JSON.stringify({
      success: true,
      data: {
        period: {
          from: url.searchParams.get('from'),
          to: url.searchParams.get('to'),
          previousFrom: '2026-01-01',
          previousTo: '2026-01-10',
          granularity: url.searchParams.get('granularity'),
          basis: url.searchParams.get('basis'),
        },
        filters: { channel, topLimit: 50 },
        summary: {
          primaryRevenue: revenue, documentCount: 2, revenueGrowthPercent: 10, documentCountGrowthPercent: 0,
          previousPrimaryRevenue: 800_000, averageDocumentValue: revenue / 2,
          grossOrderSales: 1_200_000, orderDiscountAmount: 100_000, confirmedOrderCount: 2,
          confirmedOrderRevenue: 1_100_000, collectedCash: 800_000, refundedCash, netCash: 800_000 - refundedCash,
          previousNetCash: 700_000,
        },
        trend: [{
          bucketStart: url.searchParams.get('from'), label: url.searchParams.get('from'),
          documentCount: 2, revenue, collectedCash: 800_000, refundedCash,
        }],
        byChannel: [], byCategory: [], byBrand: [], byOrderType: [], topProducts: [],
      },
    }), { headers: responseHeaders })
  }

  const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 25)) })
  try {
    const { root, container, router } = await renderAt('/app/reports/revenue', true, ['ROLE_ACCOUNTANT'])
    const report = () => container.querySelector('main') ?? container
    const button = (label: string) => {
      const result = Array.from(report().querySelectorAll('button')).find((item) => item.textContent?.trim() === label)
      assert.ok(result, label)
      return result
    }
    const click = (label: string) => act(async () => { button(label).click() })
    const footer = () => report().querySelector('tfoot')
    const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
    const totals = () => Array.from(footer()?.querySelectorAll('td') ?? [], (cell) => cell.textContent)
    const downloads: string[] = []
    document.addEventListener('click', (event) => {
      const target = event.target as HTMLAnchorElement
      if (target.tagName === 'A' && target.download) {
        event.preventDefault()
        downloads.push(target.download)
      }
    })

    await flush()
    assert.equal(button('Hóa đơn & Thu tiền').getAttribute('aria-pressed'), 'true')
    assert.ok(footer())
    assert.doesNotMatch(report().textContent ?? '', /hoàn|thuế|ISSUED|PROCESSING|COUNTER/i)
    assert.deepEqual(totals(), ['2', money(900_000), money(800_000)])

    await act(async () => { await router.navigate('/app/reports/revenue?view=sales') })
    await flush()
    assert.equal(button('Bán hàng').getAttribute('aria-pressed'), 'true')
    await click('Hóa đơn & Thu tiền')
    await flush()
    assert.equal(calls.length, 2)
    assert.equal(router.state.location.search, '?view=invoice')
    assert.ok(calls.every((url) => !url.searchParams.has('orderType') && url.searchParams.get('topLimit') === '50'))

    await click('Tháng trước')
    await flush()
    const select = report().querySelector('select')!
    await act(async () => {
      select.value = 'COUNTER'
      select.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
    assert.equal(button('Xuất báo cáo').disabled, true)
    assert.match(report().textContent ?? '', /Đang cập nhật/)
    await act(async () => { releaseChannel() })
    await flush()
    assert.match(report().textContent ?? '', /Đã trừ hoàn khách/)
    assert.deepEqual(totals(), ['2', money(900_000), money(800_000), money(50_000), money(750_000)])
    assert.equal(button('Xuất báo cáo').disabled, false)

    await click('Xuất báo cáo')
    await click('Excel')
    await flush()
    const source = calls.findLast((url) => !url.pathname.endsWith('/export'))!
    const exported = calls.findLast((url) => url.pathname.endsWith('/export'))!
    for (const key of ['from', 'to', 'basis', 'channel', 'granularity', 'topLimit']) {
      assert.equal(exported.searchParams.get(key), source.searchParams.get(key))
    }
    assert.deepEqual(downloads, ['bao-cao.xlsx'])
    await click('Bán hàng')
    await flush()
    const sales = calls.at(-1)!
    assert.equal(sales.searchParams.get('channel'), 'COUNTER')
    assert.equal(sales.searchParams.get('from'), source.searchParams.get('from'))
    const requestCount = calls.length
    await click('Hóa đơn & Thu tiền')
    await flush()
    assert.equal(calls.length, requestCount)
    await act(async () => root.unmount())
  } finally {
    releaseChannel()
    globalThis.fetch = originalFetch
  }
})
