import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { MotionPref } from '../theme/storage'
import { DEFAULT_APPEARANCE, STORAGE_KEY } from '../theme/storage'
import { ThemeProvider } from '../theme/ThemeContext'
import { IconButton } from './IconButton'
import { LiveAnnouncerProvider, useAnnounce } from './LiveAnnouncer'
import { Num } from './Num'
import { Segmented } from './Segmented'
import { Slider } from './Slider'
import { StatusBadge } from './StatusBadge'
import { Surface } from './Surface'
import { Toggle } from './Toggle'

function renderAt(ui: ReactNode, motion: MotionPref = 'full') {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_APPEARANCE, motion }))
  return render(
    <ThemeProvider>
      <LiveAnnouncerProvider>{ui}</LiveAnnouncerProvider>
    </ThemeProvider>,
  )
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.useRealTimers()
  document.documentElement.removeAttribute('data-scheme')
  document.documentElement.removeAttribute('style')
})

/* ---------- Toggle ---------- */

function ControlledToggle({ onChange }: { onChange: (v: boolean) => void }) {
  const [on, setOn] = useState(false)
  return (
    <Toggle
      label="Desk lamp"
      checked={on}
      onChange={(v) => {
        setOn(v)
        onChange(v)
      }}
    />
  )
}

test('Toggle role=switch toggles', async () => {
  const onChange = vi.fn()
  renderAt(<ControlledToggle onChange={onChange} />)
  const sw = screen.getByRole('switch', { name: 'Desk lamp' })
  expect(sw).toHaveAttribute('aria-checked', 'false')

  await userEvent.click(sw)
  expect(onChange).toHaveBeenLastCalledWith(true)
  expect(sw).toHaveAttribute('aria-checked', 'true')

  sw.focus()
  await userEvent.keyboard(' ')
  expect(onChange).toHaveBeenLastCalledWith(false)
  expect(sw).toHaveAttribute('aria-checked', 'false')
})

test('Toggle hideLabel keeps the accessible name', () => {
  renderAt(<Toggle label="Light mode" hideLabel checked onChange={() => {}} />)
  expect(screen.getByRole('switch', { name: 'Light mode' })).toBeInTheDocument()
  expect(screen.queryByText('Light mode')).toBeNull()
})

/* ---------- Segmented ---------- */

type Effect = 'solid' | 'aurora' | 'breathe' | 'chase'
const EFFECTS = [
  { value: 'solid', label: 'Solid' },
  { value: 'aurora', label: 'Aurora' },
  { value: 'breathe', label: 'Breathe' },
  { value: 'chase', label: 'Chase' },
] as const satisfies readonly { value: Effect; label: string }[]

function ControlledSegmented({ layout }: { layout?: 'row' | 'grid-2x2' }) {
  const [v, setV] = useState<Effect>('solid')
  return <Segmented label="Effect" value={v} options={EFFECTS} onChange={setV} layout={layout} layoutId="fx" />
}

test('Segmented arrows move selection', async () => {
  renderAt(<ControlledSegmented />)
  const group = screen.getByRole('radiogroup', { name: 'Effect' })
  expect(group).toBeInTheDocument()
  const solid = screen.getByRole('radio', { name: 'Solid' })
  expect(solid).toHaveAttribute('aria-checked', 'true')
  expect(solid).toHaveAttribute('tabindex', '0')
  expect(screen.getByRole('radio', { name: 'Aurora' })).toHaveAttribute('tabindex', '-1')

  solid.focus()
  await userEvent.keyboard('{ArrowRight}')
  const aurora = screen.getByRole('radio', { name: 'Aurora' })
  expect(aurora).toHaveAttribute('aria-checked', 'true')
  expect(aurora).toHaveFocus()

  await userEvent.keyboard('{ArrowLeft}{ArrowLeft}') // wraps to the end
  expect(screen.getByRole('radio', { name: 'Chase' })).toHaveAttribute('aria-checked', 'true')

  await userEvent.keyboard('{Home}')
  expect(screen.getByRole('radio', { name: 'Solid' })).toHaveAttribute('aria-checked', 'true')
})

test('Segmented grid-2x2: up/down move by a row', async () => {
  renderAt(<ControlledSegmented layout="grid-2x2" />)
  screen.getByRole('radio', { name: 'Solid' }).focus()
  await userEvent.keyboard('{ArrowDown}')
  expect(screen.getByRole('radio', { name: 'Breathe' })).toHaveAttribute('aria-checked', 'true')
  await userEvent.keyboard('{ArrowRight}')
  expect(screen.getByRole('radio', { name: 'Chase' })).toHaveAttribute('aria-checked', 'true')
  await userEvent.keyboard('{ArrowUp}')
  expect(screen.getByRole('radio', { name: 'Aurora' })).toHaveAttribute('aria-checked', 'true')
})

/* ---------- Slider ---------- */

test('Slider exposes role=slider with name and value', () => {
  const onChange = vi.fn()
  renderAt(<Slider label="Volume" value={60} onChange={onChange} />)
  const s = screen.getByRole('slider', { name: 'Volume' })
  expect(s).toHaveValue('60')
  expect(s).toHaveAttribute('aria-valuetext', '60%')

  fireEvent.change(s, { target: { value: '75' } })
  expect(onChange).toHaveBeenCalledWith(75)
})

test('Slider format and disabled', () => {
  renderAt(<Slider label="Limit" value={300} min={50} max={600} step={10} format={(v) => `${v} W`} disabled onChange={() => {}} />)
  const s = screen.getByRole('slider', { name: 'Limit' })
  expect(s).toHaveAttribute('aria-valuetext', '300 W')
  expect(s).toBeDisabled()
})

/* ---------- IconButton ---------- */

test('IconButton repeat: 1 + floor((1000-400)/120) calls after 1000ms hold', () => {
  vi.useFakeTimers()
  const onPress = vi.fn()
  renderAt(<IconButton label="Brighter" icon={Plus} onPress={onPress} repeat />)
  const btn = screen.getByRole('button', { name: 'Brighter' })

  fireEvent.pointerDown(btn)
  act(() => vi.advanceTimersByTime(1000))
  fireEvent.pointerUp(btn)
  fireEvent.click(btn) // the click that follows a pointer press must not double-fire
  expect(onPress).toHaveBeenCalledTimes(1 + Math.floor((1000 - 400) / 120))

  act(() => vi.advanceTimersByTime(1000))
  expect(onPress).toHaveBeenCalledTimes(6) // stopped on release
})

test('IconButton keyboard press fires once; active sets aria-pressed', async () => {
  const onPress = vi.fn()
  renderAt(<IconButton label="Mute" icon={Plus} onPress={onPress} active />)
  const btn = screen.getByRole('button', { name: 'Mute' })
  expect(btn).toHaveAttribute('aria-pressed', 'true')
  btn.focus()
  await userEvent.keyboard('{Enter}')
  expect(onPress).toHaveBeenCalledOnce()
})

/* ---------- Num ---------- */

test('Num renders plain text when motion level is off', () => {
  const { container } = renderAt(<Num value={72} suffix="%" />, 'off')
  expect(container).toHaveTextContent('72%')
  expect(container.querySelector('number-flow-react')).toBeNull()
})

test('Num keeps an sr-only value when animated', () => {
  const { container } = renderAt(<Num value={72} suffix="%" />, 'full')
  expect(container.querySelector('.sr-only')).toHaveTextContent('72%')
})

/* ---------- StatusBadge ---------- */

test('StatusBadge pulse disabled unless level=full', () => {
  const calm = renderAt(<StatusBadge tone="live" pulse>Cooling Active</StatusBadge>, 'calm')
  expect(screen.getByText('Cooling Active').closest('[data-tone]')).not.toHaveAttribute('data-pulse')
  calm.unmount()

  renderAt(<StatusBadge tone="live" pulse>Cooling Active</StatusBadge>, 'full')
  const badge = screen.getByText('Cooling Active').closest('[data-tone]')
  expect(badge).toHaveAttribute('data-tone', 'live')
  expect(badge).toHaveAttribute('data-pulse')
})

/* ---------- Surface ---------- */

test('Surface renders the requested element and depth', () => {
  renderAt(
    <Surface as="section" depth="inset" className="p-4">
      body
    </Surface>,
  )
  const el = screen.getByText('body')
  expect(el.tagName).toBe('SECTION')
  expect(el).toHaveClass('neu-inset', 'p-4')
})

/* ---------- LiveAnnouncer ---------- */

function Announcer() {
  const announce = useAnnounce()
  return (
    <>
      <button onClick={() => announce('Desk on')}>a</button>
      <button onClick={() => announce('Desk off')}>b</button>
    </>
  )
}

test('useAnnounce debounces into one polite region (last message wins)', () => {
  vi.useFakeTimers()
  renderAt(<Announcer />)
  const region = screen.getByRole('status')
  expect(region).toHaveAttribute('aria-live', 'polite')

  fireEvent.click(screen.getByText('a'))
  fireEvent.click(screen.getByText('b'))
  expect(region).toHaveTextContent('')
  act(() => vi.advanceTimersByTime(500))
  expect(region).toHaveTextContent('Desk off')
})
