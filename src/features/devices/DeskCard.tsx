/* Desk / PC setup card (PLAN Task 10): master toggle, bias light, light cone while on (C7). */
import { Lamp, SunDim } from 'lucide-react'
import { useRoomCommand, useRoomState } from '../../room/useRoomState'
import { Slider } from '../../ui/Slider'
import { Toggle } from '../../ui/Toggle'
import { DeviceCard, type CardVariant } from './DeviceCard'

export function DeskCard({ variant }: { variant: CardVariant }) {
  const desk = useRoomState((s) => s.desk)
  const send = useRoomCommand()
  return (
    <DeviceCard
      id="desk"
      icon={Lamp}
      title="Desk Setup"
      subtitle={desk.on ? `Bias light ${desk.bias}%` : 'Off'}
      active={desk.on}
      variant={variant}
      lightCone
      action={
        <Toggle
          label="Desk Setup power"
          hideLabel
          checked={desk.on}
          onChange={(on) => send({ type: 'desk/setPower', on })}
        />
      }
    >
      <Slider
        label="Bias light"
        icon={SunDim}
        value={desk.bias}
        disabled={!desk.on}
        onChange={(v) => send({ type: 'desk/setBias', value: v })}
      />
    </DeviceCard>
  )
}
