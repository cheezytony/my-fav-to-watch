import { useRef, useState } from 'react';
import type { DragMove } from '@/components/schedule/draggable-event';
import { canDrag, type DropTarget, dropTarget } from '@/features/schedule/drag';
import type { WatchEvent } from '@/types';

/** A tap that comes this soon after a drag is the drag's own let-go, not a tap. */
const AFTER_DRAG_MS = 400;

export type CalendarDrag = { event: WatchEvent; target: DropTarget };

type DragHandlers = {
  enabled: boolean;
  onStart: () => void;
  onMove: (move: DragMove) => void;
  onEnd: (move: DragMove | null) => void;
};

export type CalendarDragResult = {
  /** The watch being dragged and where it would land, or null. */
  drag: CalendarDrag | null;
  /** What a DraggableEvent needs for this watch. */
  handlersFor: (event: WatchEvent) => DragHandlers;
  /** Wraps a tap handler so the let-go at the end of a drag doesn't also open or pick something. */
  guard: <T>(handler: (value: T) => void) => (value: T) => void;
};

/**
 * The drag state one calendar view shares between its watches. `locate` turns how far a watch was
 * dragged into the start it lands on, or null where it can't land; `onDrop` saves a drop that moves it.
 */
export const useCalendarDrag = (
  locate: (event: WatchEvent, move: DragMove) => Date | null,
  onDrop?: (event: WatchEvent, target: DropTarget) => void,
): CalendarDragResult => {
  const [drag, setDrag] = useState<CalendarDrag | null>(null);
  const endedAt = useRef(0);

  const targetFor = (event: WatchEvent, move: DragMove): DropTarget =>
    dropTarget(event, locate(event, move) ?? new Date(event.startsAt));

  const handlersFor = (event: WatchEvent): DragHandlers => ({
    enabled: Boolean(onDrop) && canDrag(event),
    onStart: () => setDrag({ event, target: dropTarget(event, new Date(event.startsAt)) }),
    onMove: (move) => {
      const target = targetFor(event, move);

      setDrag((current) =>
        current && current.event.id === event.id && current.target.startsAt.getTime() === target.startsAt.getTime() ? current : { event, target },
      );
    },
    onEnd: (move) => {
      endedAt.current = Date.now();
      setDrag(null);

      if (!move) {
        return;
      }

      const target = targetFor(event, move);

      if (target.changed && !target.past) {
        onDrop?.(event, target);
      }
    },
  });

  const guard =
    <T>(handler: (value: T) => void) =>
    (value: T): void => {
      if (Date.now() - endedAt.current < AFTER_DRAG_MS) {
        return;
      }

      handler(value);
    };

  return { drag, handlersFor, guard };
};
