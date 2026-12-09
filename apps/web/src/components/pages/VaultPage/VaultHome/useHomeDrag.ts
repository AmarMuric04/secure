import {
	closestCenter,
	type CollisionDetection,
	type DragEndEvent,
	type DragMoveEvent,
	type DragStartEvent,
	KeyboardSensor,
	MouseSensor,
	pointerWithin,
	TouchSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { useEffect, useRef, useState } from "react";

const ARM_DELAY_MS = 400;
const LEAVE_FOLDER_DELAY_MS = 350;
const CLICK_GUARD_MS = 250;
const EDGE_RATIO = 0.3;
const KEYBOARD_CODES = {
	start: ["Space"],
	cancel: ["Escape"],
	end: ["Space", "Enter"],
};

const detectCollisions: CollisionDetection = (args) =>
	args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

const readStartPoint = (event: Event) => {
	if (event instanceof MouseEvent) {
		return { x: event.clientX, y: event.clientY };
	}

	if (event instanceof TouchEvent) {
		const touch = event.touches[0] ?? event.changedTouches[0];

		return touch ? { x: touch.clientX, y: touch.clientY } : null;
	}

	return null;
};

const readPoint = ({
	start,
	event,
}: {
	start: { x: number; y: number } | null;
	event: DragMoveEvent;
}) => {
	if (start) {
		return { x: start.x + event.delta.x, y: start.y + event.delta.y };
	}

	const rect = event.active.rect.current.translated;

	return rect
		? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
		: null;
};

const readZone = ({
	x,
	rect,
}: {
	x: number;
	rect: { left: number; width: number };
}) => {
	const ratio = (x - rect.left) / rect.width;

	if (ratio < EDGE_RATIO) {
		return "before" as const;
	}

	if (ratio > 1 - EDGE_RATIO) {
		return "after" as const;
	}

	return "center" as const;
};

const isTile = (id: string) =>
	id.startsWith("entry:") || id.startsWith("folder:");

const useHomeDrag = ({
	onDrop,
	onLeaveFolder,
	isPlacementOff,
}: {
	onDrop: (drop: {
		activeId: string;
		over: { id: string; zone: "before" | "after" | "center" } | null;
		placement: { id: string; side: "before" | "after" } | null;
		isArmed: boolean;
	}) => void;
	onLeaveFolder: () => void;
	isPlacementOff: boolean;
}) => {
	const sensors = useSensors(
		useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
		useSensor(TouchSensor, {
			activationConstraint: { delay: 250, tolerance: 8 },
		}),
		useSensor(KeyboardSensor, { keyboardCodes: KEYBOARD_CODES }),
	);

	const [activeId, setActiveId] = useState<string | null>(null);
	const [armedId, setArmedId] = useState<string | null>(null);
	const [target, setTarget] = useState<{
		id: string;
		zone: "before" | "after" | "center";
	} | null>(null);
	const [placement, setPlacement] = useState<{
		id: string;
		side: "before" | "after";
	} | null>(null);
	const startRef = useRef<{ x: number; y: number } | null>(null);
	const placementRef = useRef(placement);
	const targetRef = useRef(target);
	const armedRef = useRef<string | null>(null);
	const armTimerRef = useRef<number | undefined>(undefined);
	const leaveTimerRef = useRef<number | undefined>(undefined);
	const endedAtRef = useRef(0);

	useEffect(
		() => () => {
			window.clearTimeout(armTimerRef.current);
			window.clearTimeout(leaveTimerRef.current);
		},
		[],
	);

	const disarm = () => {
		window.clearTimeout(armTimerRef.current);
		armTimerRef.current = undefined;
		armedRef.current = null;
		setArmedId(null);
	};

	const arm = (id: string) => {
		armTimerRef.current = window.setTimeout(() => {
			armedRef.current = id;
			setArmedId(id);
		}, ARM_DELAY_MS);
	};

	const updateArming = ({
		active,
		next,
	}: {
		active: string;
		next: { id: string; zone: "before" | "after" | "center" } | null;
	}) => {
		const canArm =
			active.startsWith("entry:") &&
			next?.zone === "center" &&
			next.id.startsWith("entry:") &&
			next.id !== active;

		if (!canArm) {
			disarm();

			return;
		}

		const isSameTarget = targetRef.current?.id === next.id;

		if (isSameTarget && targetRef.current?.zone === "center") {
			return;
		}

		disarm();
		arm(next.id);
	};

	const updatePlacement = (
		next: { id: string; zone: "before" | "after" | "center" } | null,
	) => {
		if (!next || next.zone === "center" || isPlacementOff) {
			return;
		}

		const current = placementRef.current;

		if (current?.id === next.id && current.side === next.zone) {
			return;
		}

		placementRef.current = { id: next.id, side: next.zone };
		setPlacement(placementRef.current);
	};

	const clearPlacement = () => {
		placementRef.current = null;
		setPlacement(null);
	};

	const handleLeaveFolder = () => {
		clearPlacement();
		onLeaveFolder();
	};

	const updateLeaving = (overId: string | null) => {
		if (overId !== "outside") {
			window.clearTimeout(leaveTimerRef.current);
			leaveTimerRef.current = undefined;

			return;
		}

		if (leaveTimerRef.current === undefined) {
			leaveTimerRef.current = window.setTimeout(
				handleLeaveFolder,
				LEAVE_FOLDER_DELAY_MS,
			);
		}
	};

	const reset = () => {
		disarm();
		window.clearTimeout(leaveTimerRef.current);
		leaveTimerRef.current = undefined;
		startRef.current = null;
		targetRef.current = null;
		setTarget(null);
		clearPlacement();
		setActiveId(null);
		endedAtRef.current = Date.now();
	};

	const handleDragStart = ({ active, activatorEvent }: DragStartEvent) => {
		startRef.current = readStartPoint(activatorEvent);
		setActiveId(String(active.id));
	};

	const handleDragMove = (event: DragMoveEvent) => {
		const overId = event.over ? String(event.over.id) : null;

		updateLeaving(overId);

		if (overId === event.active.id) {
			return;
		}

		const point = readPoint({ start: startRef.current, event });
		const next =
			overId && event.over && point
				? {
						id: overId,
						zone:
							isTile(overId) && !isPlacementOff
								? readZone({
										x: point.x,
										rect: event.over.rect,
									})
								: ("center" as const),
					}
				: null;

		updateArming({ active: String(event.active.id), next });
		updatePlacement(next);

		if (
			next?.id === targetRef.current?.id &&
			next?.zone === targetRef.current?.zone
		) {
			return;
		}

		targetRef.current = next;
		setTarget(next);
	};

	const handleDragEnd = ({ active }: DragEndEvent) => {
		const over = targetRef.current;

		onDrop({
			activeId: String(active.id),
			over,
			placement: placementRef.current,
			isArmed: !!over && armedRef.current === over.id,
		});
		reset();
	};

	const wasJustDragged = () =>
		Date.now() - endedAtRef.current < CLICK_GUARD_MS;

	return {
		sensors,
		collisionDetection: detectCollisions,
		activeId,
		armedId,
		target: target && target.id !== activeId ? target : null,
		placement,
		handleDragStart,
		handleDragMove,
		handleDragEnd,
		handleDragCancel: reset,
		wasJustDragged,
	};
};

export { useHomeDrag };
