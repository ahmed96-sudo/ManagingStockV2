import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '@/test/render'

const nav = () => screen.getAllByRole('navigation', { name: 'Main navigation' })

describe('login and redirects', () => {
  it('sends signed-out users to the login page', async () => {
    renderApp('/pos')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })
  it('shows a clear error for wrong credentials', async () => {
    renderApp('/login')
    const u = userEvent.setup()
    await u.type(await screen.findByLabelText('Email'), 'admin@demo.com')
    await u.type(screen.getByLabelText('Password'), 'wrong-pass')
    await u.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
  })
  it.each([
    ['Admin', 'Dashboard'], ['Manager', 'Dashboard'], ['Finance', 'Dashboard'], ['Cashier', 'New sale'], ['Stock', 'Products'],
  ])('%s lands on the right page after login', async (role, heading) => {
    renderApp('/login')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: role }))
    await u.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })
})

describe('role-based navigation', () => {
  const labels = (el: HTMLElement) => within(el).getAllByRole('link').map((a) => a.textContent)
  const cases: [string, string[]][] = [
    ['admin@demo.com', ['Dashboard', 'New sale', 'Documents', 'Returns', 'Products', 'Suppliers', 'Clients', 'Credits', 'Cash & bank', 'Expenses', 'Users', 'Settings']],
    ['manager@demo.com', ['Dashboard', 'New sale', 'Documents', 'Returns', 'Products', 'Suppliers', 'Clients', 'Credits', 'Cash & bank', 'Expenses']],
    ['finance@demo.com', ['Dashboard', 'Documents', 'Returns', 'Products', 'Suppliers', 'Clients', 'Credits', 'Cash & bank', 'Expenses']],
    ['stock@demo.com', ['Products', 'Suppliers', 'Clients']],
    ['cashier@demo.com', ['New sale', 'Documents', 'Products', 'Clients']],
  ]
  it.each(cases)('%s sees only its sections in the sidebar', async (email, expected) => {
    renderApp(email.startsWith('cashier') ? '/pos' : email.startsWith('stock') ? '/products' : '/', email)
    await screen.findByRole('heading', { level: 1 })
    const [sidebar] = nav() // first nav is the desktop sidebar
    expect(labels(sidebar)).toEqual(expected)
  })
  it('renders both the sidebar and a bottom bar (CSS picks one by breakpoint)', async () => {
    renderApp('/', 'admin@demo.com')
    await screen.findByRole('heading', { level: 1, name: 'Dashboard' })
    expect(screen.getByTestId('bottom-bar')).toHaveClass('lg:hidden')
    expect(screen.getByTestId('bottom-bar').closest('body')).not.toBeNull()
    expect(document.querySelector('aside')).toHaveClass('hidden', 'lg:flex')
  })
  it('bottom bar keeps 4 tabs + More and moves the rest into the More sheet', async () => {
    renderApp('/', 'admin@demo.com')
    await screen.findByRole('heading', { level: 1, name: 'Dashboard' })
    const bar = screen.getByTestId('bottom-bar')
    expect(within(bar).getAllByRole('link')).toHaveLength(4)
    await userEvent.setup().click(within(bar).getByRole('button', { name: 'More' }))
    expect(within(await screen.findByRole('dialog', { name: 'More' })).getByRole('link', { name: 'Settings' })).toBeInTheDocument()
  })
})

describe('route guards', () => {
  it('blocks a cashier from admin and finance pages', async () => {
    renderApp('/users', 'cashier@demo.com')
    expect(await screen.findByRole('alert')).toHaveTextContent('You do not have access')
  })
  it('redirects a stock user away from the dashboard', async () => {
    renderApp('/', 'stock@demo.com')
    expect(await screen.findByRole('heading', { level: 1, name: 'Products' })).toBeInTheDocument()
  })
  it('hides write actions from read-only roles (cashier on Products)', async () => {
    renderApp('/products', 'cashier@demo.com')
    await screen.findAllByText('Claw Hammer 16oz')
    expect(screen.queryByRole('button', { name: 'Add product' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Restock/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Cost')).not.toBeInTheDocument()
  })
  it('shows write actions to stock staff', async () => {
    renderApp('/products', 'stock@demo.com')
    await screen.findAllByText('Claw Hammer 16oz')
    expect(screen.getByRole('button', { name: 'Add product' })).toBeInTheDocument()
  })
  it('shows a 404 page for unknown routes', async () => {
    renderApp('/nope', 'admin@demo.com')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})

describe('POS flow', () => {
  const setup = async (email = 'cashier@demo.com') => {
    renderApp('/pos', email)
    const u = userEvent.setup()
    const scan = await screen.findByLabelText('Barcode, reference or name')
    return { u, scan }
  }
  it('scans a barcode, completes a cash sale and shows the saved document', async () => {
    const { u, scan } = await setup()
    await u.click(await screen.findByRole('tab', { name: 'Sale without invoice' }))
    await u.type(scan, 'HT-001{Enter}')
    expect(await screen.findByText('Claw Hammer 16oz')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Full cash' }))
    const submit = screen.getByRole('button', { name: /Complete sale/ })
    await waitFor(() => expect(submit).toBeEnabled())
    await u.click(submit)
    const dialog = await screen.findByRole('dialog', { name: 'Sale saved' })
    expect(within(dialog).getByText(/UNV-\d{4}-\d{4}/)).toBeInTheDocument()
  })
  it('blocks an invoice without a client and explains why', async () => {
    const { u, scan } = await setup('manager@demo.com')
    await u.type(scan, 'HT-001{Enter}')
    await screen.findByText('Claw Hammer 16oz')
    expect(screen.getByText('An invoice needs a client.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Complete sale/ })).toBeDisabled()
  })
  it('requires a client to leave a balance on credit', async () => {
    const { u, scan } = await setup()
    await u.click(await screen.findByRole('tab', { name: 'Sale without invoice' }))
    await u.type(scan, 'HT-001{Enter}')
    await screen.findByText('Claw Hammer 16oz')
    expect(await screen.findByText('Choose a client to leave the rest on credit.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Complete sale/ })).toBeDisabled()
  })
  it('warns when the quantity is higher than stock', async () => {
    const { u, scan } = await setup()
    await u.click(await screen.findByRole('tab', { name: 'Sale without invoice' }))
    await u.type(scan, 'HT-002{Enter}') // 6 in stock
    const qty = await screen.findByLabelText('Qty Screwdriver Set 12pc')
    await u.clear(qty); await u.type(qty, '50')
    expect(await screen.findByText('Only 6 in stock.')).toBeInTheDocument()
  })
  it('shows a not-found message for an unknown code', async () => {
    const { u, scan } = await setup()
    await u.type(scan, 'zzz-unknown{Enter}')
    expect(await screen.findByText('No product matches "zzz-unknown"')).toBeInTheDocument()
  })
})

describe('demo mode', () => {
  it('shows the Demo mode badge and demo role buttons on the login page', async () => {
    renderApp('/login')
    expect((await screen.findAllByText('Demo mode')).length).toBeGreaterThanOrEqual(1)
    expect(await screen.findByRole('button', { name: 'Cashier' })).toBeInTheDocument()
  })
  it('shows the badge inside the app and a Quote price label on draft lines', async () => {
    renderApp('/pos', 'manager@demo.com')
    const u = userEvent.setup()
    expect(await screen.findByTitle('Sample data in your browser. Nothing is sent to a server.')).toBeInTheDocument()
    await u.click(await screen.findByRole('tab', { name: 'Draft quote' }))
    await u.type(await screen.findByLabelText('Barcode, reference or name'), 'HT-002{Enter}') // quote price differs from selling price
    expect(await screen.findByText('Quote price')).toBeInTheDocument()
  })
})
