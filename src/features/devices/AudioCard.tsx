/* Room audio card (PLAN Task 10, DESIGN §6.3 C12): one slider driven by a Volume / FX speed switch. */
import { AudioLines, Gauge, Moon, Speaker, Volume2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SliderMode } from '../../room/types'
import { useRoomCommand, useRoomState } from '../../room/useRoomState'
import { cx } from '../../ui/cx'
import { Segmented, type SegmentOption } from '../../ui/Segmented'
import { Slider } from '../../ui/Slider'
import { Toggle } from '../../ui/Toggle'
import { DeviceCard, type CardVariant } from './DeviceCard'
import { Spectrum } from './Spectrum'

const MODES: readonly SegmentOption<SliderMode>[] = [
  { value: 'volume', label: 'Volume' },
  { value: 'speed', label: 'FX speed' },
]

export function AudioCard({ variant }: { variant: CardVariant }) {
  const audio = useRoomState((s) => s.audio)
  const speed = useRoomState((s) => s.wled.speed)
  const send = useRoomCommand()
  const volumeMode = audio.sliderMode === 'volume'

  return (
    <DeviceCard
      id="audio"
      icon={Speaker}
      title="Room Audio"
      subtitle={audio.on ? `Volume ${audio.volume}%${audio.nightMode ? ' · Night' : ''}` : 'Off'}
      active={audio.on}
      variant={variant}
      action={
        <Toggle
          label="Room Audio power"
          hideLabel
          checked={audio.on}
          onChange={(on) => send({ type: 'audio/setPower', on })}
        />
      }
    >
      <Spectrum volume={audio.volume} on={audio.on} />
      <Segmented
        label="Slider controls"
        layoutId={`audio-mode-${variant}`}
        value={audio.sliderMode}
        options={MODES}
        onChange={(mode) => send({ type: 'audio/setSliderMode', mode })}
      />
      {volumeMode ? (
        <Slider
          key="volume"
          label="Volume"
          icon={Volume2}
          value={audio.volume}
          onChange={(v) => send({ type: 'audio/setVolume', value: v })}
        />
      ) : (
        <Slider
          key="speed"
          label="FX speed"
          icon={Gauge}
          value={speed}
          onChange={(v) => send({ type: 'wled/setSpeed', value: v })}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <Chip
          label="Light sync"
          icon={AudioLines}
          pressed={audio.lightSync}
          onPress={() => send({ type: 'audio/setLightSync', on: !audio.lightSync })}
        />
        <Chip
          label="Night"
          icon={Moon}
          pressed={audio.nightMode}
          onPress={() => send({ type: 'audio/setNightMode', on: !audio.nightMode })}
        />
      </div>
    </DeviceCard>
  )
}

function Chip({
  label,
  icon: Icon,
  pressed,
  onPress,
}: {
  label: string
  icon: LucideIcon
  pressed: boolean
  onPress(): void
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className={cx(
        'chip inline-flex min-h-11 cursor-pointer touch-manipulation items-center gap-2 rounded-full px-4',
        'text-[13px] leading-5 font-semibold transition-colors duration-200',
        pressed
          ? 'neu-inset bg-accent-tint text-accent-text'
          : 'neu neu-face neu-raised-sm neu-press text-2 hover:text-1',
      )}
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
      {label}
    </button>
  )
}
