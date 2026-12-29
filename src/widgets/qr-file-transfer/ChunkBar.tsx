import { cn } from '@/lib/utils'
import { CHUNK_DECODED, CHUNK_PARTIAL } from './fountain'

// Above this many segments the 1px gaps would eat the whole bar.
const MAX_GAPPED_SEGMENTS = 100

const SEGMENT_CLASS = ['bg-muted-foreground/20', 'bg-primary/40', 'bg-primary']

/** One segment per chunk, so the gaps show which data is still missing. */
export function ChunkBar({ states }: { states: Uint8Array }) {
  const total = states.length
  let decoded = 0
  let partial = 0
  for (const state of states) {
    if (state === CHUNK_DECODED) decoded += 1
    else if (state === CHUNK_PARTIAL) partial += 1
  }
  const missing = total - decoded - partial
  const percent = total > 0 ? Math.floor(((decoded + partial) / total) * 100) : 0

  return (
    <div className="flex flex-col gap-1">
      <div
        role="progressbar"
        aria-label="Chunks received"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={total > 0 ? `${decoded} of ${total} chunks decoded, ${missing} missing` : 'Waiting for data'}
        className={cn(
          'flex h-2.5 w-full overflow-hidden rounded-sm bg-muted-foreground/10',
          total <= MAX_GAPPED_SEGMENTS && 'gap-px',
        )}
      >
        {Array.from(states, (state, index) => (
          <div key={index} className={cn('min-w-0 flex-1 transition-colors', SEGMENT_CLASS[state])} />
        ))}
      </div>
      {total > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
          <Legend className={SEGMENT_CLASS[CHUNK_DECODED]} label={`${decoded} decoded`} />
          {partial > 0 && <Legend className={SEGMENT_CLASS[CHUNK_PARTIAL]} label={`${partial} partly known`} />}
          <Legend className={SEGMENT_CLASS[0]} label={`${missing} missing`} />
        </div>
      )}
    </div>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden="true" className={cn('size-2 rounded-[2px]', className)} />
      {label}
    </span>
  )
}
