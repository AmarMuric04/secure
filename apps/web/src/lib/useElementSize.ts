import { useLayoutEffect, useRef, useState } from "react";

const useElementSize = <TElement extends HTMLElement>() => {
	const ref = useRef<TElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });

	useLayoutEffect(() => {
		const element = ref.current;

		if (!element) {
			return;
		}

		setSize({ width: element.clientWidth, height: element.clientHeight });

		const observer = new ResizeObserver(([entry]) => {
			if (!entry) {
				return;
			}

			setSize({
				width: entry.contentRect.width,
				height: entry.contentRect.height,
			});
		});

		observer.observe(element);

		return () => observer.disconnect();
	}, []);

	return { ref, size };
};

export { useElementSize };
