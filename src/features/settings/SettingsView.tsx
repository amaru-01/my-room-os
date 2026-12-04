/* Settings (PLAN Task 12): appearance, mood engine, custom colour, strip link, about. */
import { Moon, Sun } from 'lucide-react'
import { useId, useRef, type ReactNode } from 'react'
import { circularReveal } from '../../motion/circularReveal'
import { useMotionLevel, useOsReducedMotion } from '../../motion/useMotionLevel'
import { useConnection } from '../../room/useRoomState'
import type { ConnectionStatus } from '../../room/transport'
import type { Scheme } from '../../theme/color'
import type { MotionPref } from '../../theme/storage'
import { useTheme } from '../../theme/ThemeContext'
import { Segmented, type SegmentOption } from '../../ui/Segmented'
import { StatusBadge, type Tone } from '../../ui/StatusBadge'
import { Surface } from '../../ui/Surface'
import { Toggle } from '../../ui/Toggle'
import { CustomColor } from './CustomColor'
import { MoodTiles } from './MoodTiles'

const MOTION: readonly SegmentOption<MotionPref>[] = [
  { value: 'full', label: 'Full' },
  { value: 'calm', label: 'Calm' },
  { value: 'off', label: 'Off' },
]

const CONNECTION: Record<ConnectionStatus, { tone: Tone; text: string }> = {
  online: { tone: 'ok', text: 'Online' },
  connecting: { tone: 'warn', text: 'Connecting' },
  offline: { tone: 'fault', text: 'Offline' },
}

export function SettingsView() {
  return (
    <div className="mx-auto grid w-full max-w-[640px] gap-5">
      <h1 className="text-[22px] leading-7 font-semibold text-1">Settings</h1>
      <Section title="Appearance">
        <Appearance />
      </Section>
      <MoodSection />
      <Section title="Custom colour">
        <CustomColor />
      </Section>
      <Section title="Strip">
        <StripLink />
      </Section>
      <Section title="About">
        <About />
      </Section>
    </div>
  )
}

function Section({ title, children, headingId }: { title: string; children: ReactNode; headingId?: string }) {
  const fallback = useId()
  const id = headingId ?? fallback
  return (
    <Surface as="section" depth="raised" className="grid gap-4 rounded-card p-[18px]">
      <h2 id={id} className="text-[17px] leading-6 font-semibold text-1">
        {title}
      </h2>
      {children}
    </Surface>
  )
}

function Appearance() {
  const { scheme, setScheme, motionPref, setMotionPref } = useTheme()
  const level = useMotionLevel()
  const osReduced = useOsReducedMotion()
  const wrap = useRef<HTMLSpanElement>(null)
  // Taps that land while a reveal is still running toggle from the last intent, not the painted scheme (C1).
  const intent = useRef<Scheme | null>(null)

  const flip = () => {
    const next: Scheme = (intent.current ?? scheme) === 'light' ? 'dark' : 'light'
    intent.current = next
    const knob = wrap.current?.querySelector('[role="switch"]')?.getBoundingClientRect()
    const origin = knob ? { x: knob.left + knob.width / 2, y: knob.top + knob.height / 2 } : { x: 0, y: 0 }
    void circularReveal(() => setScheme(next), origin, { level }).finally(() => {
      if (intent.current === next) intent.current = null
    })
  }

  return (
    <>
      <span ref={wrap} className="flex items-center justify-between gap-3">
        <Toggle
          label="Light mode"
          checked={scheme === 'light'}
          onChange={flip}
          iconOn={<Sun size={14} strokeWidth={2.25} />}
          iconOff={<Moon size={14} strokeWidth={2.25} />}
          className="w-full justify-between"
        />
      </span>
      <div className="grid gap-2">
        <Segmented
          label="Motion"
          layoutId="settings-motion"
          value={motionPref}
          options={MOTION}
          onChange={setMotionPref}
        />
        {osReduced && (
          <p className="text-[13px] leading-5 font-medium text-2">
            Your system asks for reduced motion, so Full acts as Calm.
          </p>
        )}
      </div>
    </>
  )
}

function MoodSection() {
  const id = useId()
  return (
    <Section title="Mood" headingId={id}>
      <MoodTiles labelledBy={id} />
    </Section>
  )
}

function StripLink() {
  const { linkStrip, setLinkStrip } = useTheme()
  return (
    <div className="grid gap-1.5">
      <Toggle
        label="Match WLED strip to mood"
        checked={linkStrip}
        onChange={setLinkStrip}
        className="w-full justify-between"
      />
      <p className="text-[13px] leading-5 font-medium text-2">
        Sends the mood colour to your light strip when you change it.
      </p>
    </div>
  )
}

function About() {
  const status = CONNECTION[useConnection()]
  return (
    <dl className="grid gap-3 text-[15px] leading-[22px]">
      <div className="flex items-center justify-between gap-3">
        <dt className="font-medium text-2">Version</dt>
        <dd className="font-semibold text-1">Phase 1 · simulated devices</dd>
      </div>
      <div className="flex items-center justify-between gap-3">
        <dt className="font-medium text-2">Connection</dt>
        <dd>
          <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
        </dd>
      </div>
    </dl>
  )
}
