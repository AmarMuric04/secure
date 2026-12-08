const toBatches = <Item>({ items, size }: { items: Item[]; size: number }) =>
	Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
		items.slice(index * size, (index + 1) * size),
	);

export { toBatches };
