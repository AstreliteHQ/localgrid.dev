import { useEffect, useState, type CSSProperties } from 'react'
import { CopyPlus, Move } from 'lucide-react'
import { WidgetShell } from '@/widget-shell/WidgetShell'
import { GridPositionDialog } from '@/widget-shell/GridPositionDialog'
import { WidgetDataIndicator } from '@/widget-shell/WidgetDataIndicator'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { WIDGET_REGISTRY } from '@/widgets/registry'
import { useOverlayStore } from '@/overlay/useOverlayStore'
import { useWidgetResetNonce } from '@/widgets/useWidgetDirty'
import { FlowInstanceContext } from '@/flow/flowContext'
import { FlowPort } from '@/flow/FlowPort'
import { useFlowSettings } from '@/flow/useFlowSettings'
import type { DashboardWidgetInstance } from '@/types/layout'
import { GRID_COLS, GRID_MAX_ROW_SPAN } from './gridConstants'
import { isWidgetNew, markWidgetSeen } from './newWidgets'
import { useDashboardStore } from './useDashboardStore'

/** How much bigger a widget starts its drop. Wider widgets grow by a smaller
 * share, so they all lift by about the same number of pixels and stay within
 * the page padding (past it, the page would flash a horizontal scrollbar). */
function dropScale(w: number): number {
  return 1 + 0.12 / Math.max(w, 3)
}

interface WidgetGridItemProps {
  /** Which dashboard this instance belongs to — store actions take an
   * explicit dashboard id rather than assuming "the active one". */
  dashboardId: string
  instance: DashboardWidgetInstance
  onRemove: () => void
  /** Whether the surrounding grid is in its draggable/resizable form
   * (desktop/tablet) — the keyboard move/resize dialog is offered here too,
   * as the documented accessible alternative to dragging. On the read-only
   * mobile stack there's no layout to edit, so it's hidden. */
  editable: boolean
}

/** Renders one pinned widget's chrome + content. Content itself lives in
 * `useWidgetState`'s store keyed by instanceId, so this component doesn't
 * need to stay mounted to avoid losing anything — expanding just mounts a
 * second, independent copy in `WidgetOverlay` reading the same instanceId;
 * collapsing lets this one keep showing it. While expanded, this cell shows
 * a placeholder instead of a live second copy, purely to avoid double
 * rendering the same widget on screen at once. */
export function WidgetGridItem({ dashboardId, instance, onRemove, editable }: WidgetGridItemProps) {
  const widget = WIDGET_REGISTRY[instance.widgetId]
  const [positionDialogOpen, setPositionDialogOpen] = useState(false)
  const overlayTarget = useOverlayStore((state) => state.target)
  const expandPinned = useOverlayStore((state) => state.expandPinned)
  const closeOverlay = useOverlayStore((state) => state.close)
  const setWidgetPosition = useDashboardStore((state) => state.setWidgetPosition)
  const duplicateWidget = useDashboardStore((state) => state.duplicateWidget)
  const resetNonce = useWidgetResetNonce(instance.instanceId)
  const showFlow = useFlowSettings((state) => state.enabled)
  // Read once on mount, then cleared in an effect rather than during render,
  // since StrictMode renders twice.
  const [isNew] = useState(() => isWidgetNew(instance.instanceId))
  useEffect(() => markWidgetSeen(instance.instanceId), [instance.instanceId])

  const isExpanded = overlayTarget?.kind === 'pinned' && overlayTarget.instanceId === instance.instanceId

  if (!widget) return null

  const WidgetComponent = widget.component
  const showMoveControl = editable && !isExpanded
  const flow = showFlow && !isExpanded ? widget.flow : undefined
  const inputs = flow?.inputs?.length ? flow.inputs : undefined

  return (
    <FlowInstanceContext.Provider value={showFlow ? instance.instanceId : null}>
      {/* Its own element: react-grid-layout positions the grid item with a
          transform, which this animation would override. */}
      <div
        className={cn('relative h-full', isNew && 'widget-drop')}
        style={isNew ? ({ '--drop-scale': dropScale(instance.w) } as CSSProperties) : undefined}
      >
        <WidgetShell
          instanceId={instance.instanceId}
          title={widget.name}
          icon={widget.icon}
          dragHandleClassName={isExpanded ? undefined : 'widget-drag-handle cursor-move'}
          headerClassName={cn(inputs && 'pl-7', flow?.output && 'pr-7')}
          isExpanded={isExpanded}
          onToggleExpand={() => (isExpanded ? closeOverlay() : expandPinned(instance.instanceId, widget.id))}
          onRemove={isExpanded ? undefined : onRemove}
          extraActions={
            !isExpanded && (
              <>
                <WidgetDataIndicator instanceId={instance.instanceId} title={widget.name} />
                {showMoveControl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setPositionDialogOpen(true)}
                    aria-label={`Move or resize ${widget.name}`}
                    title="Move or resize with the keyboard"
                    className="text-muted-foreground"
                  >
                    <Move className="size-3.5" />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => duplicateWidget(dashboardId, instance.instanceId)}
                  aria-label={`Duplicate ${widget.name}`}
                  title="Duplicate, including its current content"
                  className="text-muted-foreground"
                >
                  <CopyPlus className="size-3.5" />
                </Button>
              </>
            )
          }
        >
          {isExpanded ? (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-input text-xs text-muted-foreground">
              Expanded
            </div>
          ) : (
            <WidgetComponent
              key={`${instance.instanceId}-${resetNonce}`}
              instanceId={instance.instanceId}
              mode="grid"
            />
          )}
        </WidgetShell>
        {inputs && <FlowPort instanceId={instance.instanceId} kind="input" inputs={inputs} />}
        {flow?.output && <FlowPort instanceId={instance.instanceId} kind="output" draggable={editable} />}
      </div>
      {showMoveControl && positionDialogOpen && (
        <GridPositionDialog
          onClose={() => setPositionDialogOpen(false)}
          title={widget.name}
          position={{
            x: instance.x,
            y: instance.y,
            w: instance.w,
            h: instance.h,
          }}
          minSize={widget.minSize ?? { w: 1, h: 1 }}
          maxSize={widget.maxSize ?? { w: GRID_COLS, h: GRID_MAX_ROW_SPAN }}
          cols={GRID_COLS}
          onApply={(next) => setWidgetPosition(dashboardId, instance.instanceId, next)}
        />
      )}
    </FlowInstanceContext.Provider>
  )
}
