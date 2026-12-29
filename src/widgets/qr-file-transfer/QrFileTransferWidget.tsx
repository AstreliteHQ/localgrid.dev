import { SegmentedControl } from '@/components/SegmentedControl'
import { useWidgetDirty } from '@/widgets/useWidgetDirty'
import { useWidgetState } from '@/widgets/useWidgetState'
import type { WidgetProps } from '@/widgets/types'
import { ReceivePanel } from './ReceivePanel'
import { SendPanel } from './SendPanel'
import {
  DEFAULT_FRAME_SIZE,
  DEFAULT_ROLE,
  DEFAULT_SOURCE,
  DEFAULT_SPEED,
  DEFAULT_TEXT_NAME,
  NO_FRAMES,
  type FrameSize,
  type ReceivedFile,
  type Role,
  type Source,
  type Speed,
} from './transferState'

const ROLE_OPTIONS: { label: string; value: Role }[] = [
  { label: 'Send', value: 'send' },
  { label: 'Receive', value: 'receive' },
]

export default function QrFileTransferWidget({ instanceId, mode }: WidgetProps) {
  const [role, setRole] = useWidgetState<Role>(instanceId, 'role', DEFAULT_ROLE)
  // Read here only for dirty tracking; the panels own these fields.
  const [source] = useWidgetState<Source>(instanceId, 'source', DEFAULT_SOURCE)
  const [file] = useWidgetState<File | null>(instanceId, 'file', null)
  const [text] = useWidgetState(instanceId, 'text', '')
  const [textName] = useWidgetState(instanceId, 'textName', DEFAULT_TEXT_NAME)
  const [speed] = useWidgetState<Speed>(instanceId, 'speed', DEFAULT_SPEED)
  const [frameSize] = useWidgetState<FrameSize>(instanceId, 'frameSize', DEFAULT_FRAME_SIZE)
  const [received] = useWidgetState<ReceivedFile | null>(instanceId, 'received', null)
  const [frames] = useWidgetState<readonly string[]>(instanceId, 'frames', NO_FRAMES)

  useWidgetDirty(
    instanceId,
    role !== DEFAULT_ROLE ||
      source !== DEFAULT_SOURCE ||
      file !== null ||
      text !== '' ||
      textName !== DEFAULT_TEXT_NAME ||
      speed !== DEFAULT_SPEED ||
      frameSize !== DEFAULT_FRAME_SIZE ||
      received !== null ||
      frames.length > 0,
  )

  return (
    <div className="flex h-full flex-col gap-2 text-xs">
      <SegmentedControl value={role} onChange={setRole} options={ROLE_OPTIONS} className="self-start" />
      {role === 'send' ? (
        <SendPanel instanceId={instanceId} mode={mode} />
      ) : (
        <ReceivePanel instanceId={instanceId} mode={mode} />
      )}
    </div>
  )
}
