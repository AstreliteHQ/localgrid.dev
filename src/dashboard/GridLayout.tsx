import { useMemo, useState } from 'react'
import ReactGridLayout, { useContainerWidth, verticalCompactor, type Layout } from 'react-grid-layout'
import 'react-grid-layout/css/styles.css'
import 'react-resizable/css/styles.css'
import './grid-placeholder.css'
import './widget-drop.css'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useWidgetDragStore } from '@/sidebar/useWidgetDragStore'
import { ConnectMenu } from '@/flow/ConnectMenu'
import { FlowLayer } from '@/flow/FlowLayer'
import { InputMenu } from '@/flow/InputMenu'
import { useFlowSettings } from '@/flow/useFlowSettings'
import { getWidgetDefinition } from '@/widgets/registry'
import {
  EDITABLE_BREAKPOINT,
  GRID_COLS,
  GRID_MARGIN,
  GRID_ROW_HEIGHT,
} from './gridConstants'
import { WidgetGridItem } from './WidgetGridItem'
import { useDashboardStore } from './useDashboardStore'

// Floor for the drop target height when the visible area itself is tiny.
// The grid also stretches to fill the rest of the visible area (see the
// className on ReactGridLayout below), so this only matters in very short
// windows.
const EMPTY_GRID_MIN_HEIGHT = 240

function sameGrid(a: Layout | null, b: Layout): boolean {
  return (
    a !== null &&
    a.length === b.length &&
    a.every((item, index) => {
      const other = b[index]
      return item.i === other.i && item.x === other.x && item.y === other.y && item.w === other.w && item.h === other.h
    })
  )
}

/** Menus opened from the IN and OUT tabs, in both the grid and the stack. */
function FlowMenus() {
  return (
    <>
      <InputMenu />
      <ConnectMenu />
    </>
  )
}

interface GridLayoutProps {
  dashboardId: string
}

/** Only ever mounted for the active dashboard — content no longer depends on
 * staying mounted (see WidgetGridItem/useWidgetState), so there's nothing to
 * lose by letting a tab switch really unmount this. Dashboard.tsx keys this
 * by dashboardId so switching tabs is a clean full remount. */
export function GridLayout({ dashboardId }: GridLayoutProps) {
  const widgets = useDashboardStore(
    (state) => state.dashboards.find((dashboard) => dashboard.id === dashboardId)?.widgets ?? [],
  )
  const removeWidget = useDashboardStore((state) => state.removeWidget)
  const applyLayoutUpdate = useDashboardStore((state) => state.applyLayoutUpdate)
  const addWidgetAt = useDashboardStore((state) => state.addWidgetAt)
  const isEditable = useMediaQuery(EDITABLE_BREAKPOINT)
  const flowEnabled = useFlowSettings((state) => state.enabled)
  const { width, containerRef, mounted } = useContainerWidth()
  // What the grid actually shows, which link wires are routed on. It
  // differs from the stored layout mid drag or resize, and after the grid
  // compacts on its own (e.g. widgets moving up once one is removed), which
  // is never written back to the store (see onDragStop below). Only used to
  // draw wires, never fed back into the grid, so it can't loop. Only updated
  // when a grid cell changes, not on every pointer move.
  const [renderedLayout, setRenderedLayout] = useState<Layout | null>(null)
  const trackLayout = (next: Layout) =>
    setRenderedLayout((current) => (sameGrid(current, next) ? current : next))

  const layout: Layout = useMemo(
    () =>
      widgets.map((widget) => ({
        i: widget.instanceId,
        x: widget.x,
        y: widget.y,
        w: widget.w,
        h: widget.h,
      })),
    [widgets],
  )

  // Mobile: static, non-draggable vertical stack in saved order. Same
  // underlying layout data as the grid, just a different CSS arrangement.
  // Expand-to-fullscreen still works here — it isn't a "layout edit", and
  // there's no drag-to-add from the sidebar either (it's hidden on mobile).
  if (!isEditable) {
    return widgets.length === 0 ? (
      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-input">
        <p className="text-muted-foreground">
          No widgets yet — add one to get started.
        </p>
      </div>
    ) : (
      <div className="flex flex-1 flex-col gap-4">
        {[...widgets]
          .sort((a, b) => a.y - b.y || a.x - b.x)
          .map((instance) => (
            <div key={instance.instanceId} className="relative h-64">
              <WidgetGridItem
                dashboardId={dashboardId}
                instance={instance}
                onRemove={() => removeWidget(dashboardId, instance.instanceId)}
                editable={false}
              />
            </div>
          ))}
        {flowEnabled && <FlowMenus />}
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative flex flex-1 flex-col">
      {mounted && flowEnabled && (
        <FlowLayer
          layout={renderedLayout ?? layout}
          width={width}
          cols={GRID_COLS}
          rowHeight={GRID_ROW_HEIGHT}
          margin={GRID_MARGIN[0]}
        />
      )}
      {flowEnabled && <FlowMenus />}
      {mounted && (
        <ReactGridLayout
          // The grid element is the only drop target, and react-grid-layout
          // sizes it to its content (autoSize). Without this it stops at the
          // bottom of the last widget row, so dropping lower on the page (or
          // anywhere but the top of an empty dashboard) did nothing. Growing
          // it to fill the visible area makes all of it droppable; the
          // compactor then moves the widget up to the nearest free spot.
          // shrink-0 keeps its content height when that is taller.
          className="grow shrink-0"
          layout={layout}
          width={width}
          gridConfig={{
            cols: GRID_COLS,
            rowHeight: GRID_ROW_HEIGHT,
            margin: GRID_MARGIN,
            // Otherwise defaults to matching `margin`, stacking another 16px
            // on top of the content column's own padding above — one source
            // of truth for the outer gap is enough.
            containerPadding: [0, 0],
          }}
          dragConfig={{ handle: '.widget-drag-handle', cancel: '[data-flow-port]' }}
          dropConfig={{
            enabled: true,
            onDragOver: (event) => {
              const { draggingWidgetId } = useWidgetDragStore.getState()
              if (!draggingWidgetId) return false
              const widget = getWidgetDefinition(draggingWidgetId)
              if (!widget) return false
              // Pin the cursor to "this will work" for the whole hover —
              // left unset, the icon falls back to browser/OS heuristics
              // and can flicker to a "not allowed" badge.
              if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
              return { w: widget.defaultSize.w, h: widget.defaultSize.h }
            },
          }}
          // Persist from the gesture-end callbacks (fire once, with the
          // final settled layout), not onLayoutChange. That one also fires
          // reactively off react-grid-layout's own internal resync, and its
          // compactor isn't a stable fixed point for every arrangement, so
          // writing it straight back to the store can bounce between two
          // layouts forever (Maximum update depth exceeded).
          // Also track the settled layout here: onDrag reports the raw,
          // uncompacted position under the pointer, and when the compactor
          // puts the widget back where the gesture started, react-grid-layout
          // skips onLayoutChange, so wires would stay at the drop point.
          onDragStop={(layout) => {
            trackLayout(layout)
            applyLayoutUpdate(dashboardId, layout)
          }}
          onResizeStop={(layout) => {
            trackLayout(layout)
            applyLayoutUpdate(dashboardId, layout)
          }}
          onLayoutChange={trackLayout}
          onDrag={trackLayout}
          onResize={trackLayout}
          onDrop={(layout, item) => {
            const { draggingWidgetId } = useWidgetDragStore.getState()
            // `item` is only defined if onDragOver above accepted the drag.
            if (!draggingWidgetId || !item) return
            // The dropping item's row is set on the first drag-over and only
            // compacted once the pointer moves, so a drop low on the page
            // can still carry a row far below the content. Compact here so
            // the saved row matches where the grid shows the widget (mobile
            // order and share links read the saved row).
            const settled = verticalCompactor.compact(layout, GRID_COLS)
            const dropped = settled.find((entry) => entry.i === item.i) ?? item
            // Persist the collision-resolved positions from the drop
            // preview, or pushed-aside widgets snap back.
            applyLayoutUpdate(dashboardId, settled)
            addWidgetAt(dashboardId, draggingWidgetId, {
              x: dropped.x,
              y: dropped.y,
              w: dropped.w,
              h: dropped.h,
            })
          }}
          style={
            widgets.length === 0
              ? { minHeight: EMPTY_GRID_MIN_HEIGHT }
              : undefined
          }
        >
          {widgets.map((instance) => (
            <div key={instance.instanceId}>
              <WidgetGridItem
                dashboardId={dashboardId}
                instance={instance}
                onRemove={() => removeWidget(dashboardId, instance.instanceId)}
                editable
              />
            </div>
          ))}
        </ReactGridLayout>
      )}
      {widgets.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg border border-dashed border-input">
          <p className="text-muted-foreground">
            No widgets yet — drag a tool in from the sidebar, or add tools above.
          </p>
        </div>
      )}
    </div>
  )
}
