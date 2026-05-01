import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SettingsDrawer } from './SettingsDrawer'

describe('SettingsDrawer', () => {
  it('mounts children and exposes a close button when open', () => {
    render(
      <SettingsDrawer open={true} onClose={vi.fn()}>
        <div data-testid="drawer-content">child content</div>
      </SettingsDrawer>
    )
    expect(screen.getByTestId('drawer-content')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /close settings/i })).toBeInTheDocument()
  })

  it('panel translates open vs closed via class', () => {
    const { rerender } = render(
      <SettingsDrawer open={false} onClose={vi.fn()}>
        <div />
      </SettingsDrawer>
    )
    const panel = screen.getByTestId('settings-drawer')
    expect(panel.className).toMatch(/translate-x-full/)
    rerender(
      <SettingsDrawer open={true} onClose={vi.fn()}>
        <div />
      </SettingsDrawer>
    )
    expect(panel.className).toMatch(/translate-x-0/)
  })

  it('clicking the backdrop calls onClose', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(
      <SettingsDrawer open={true} onClose={onClose}>
        <div />
      </SettingsDrawer>
    )
    await user.click(screen.getByTestId('settings-drawer-backdrop'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('clicking the close button calls onClose', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(
      <SettingsDrawer open={true} onClose={onClose}>
        <div />
      </SettingsDrawer>
    )
    await user.click(screen.getByRole('button', { name: /close settings/i }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ESC key closes the drawer when open', () => {
    const onClose = vi.fn()
    render(
      <SettingsDrawer open={true} onClose={onClose}>
        <div />
      </SettingsDrawer>
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ESC key does NOT trigger onClose when drawer is closed', () => {
    const onClose = vi.fn()
    render(
      <SettingsDrawer open={false} onClose={onClose}>
        <div />
      </SettingsDrawer>
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })
})
