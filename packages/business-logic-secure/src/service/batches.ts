const REQUEST_BATCH_LIMITS = { maxCount: 200, maxBytes: 3_500_000 };

const toBatches = <Item>({ items, size }: { items: Item[]; size: number }) =>
	Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
		items.slice(index * size, (index + 1) * size),
	);

const toSizedBatches = <Item>({
	items,
	maxCount,
	maxBytes,
}: {
	items: Item[];
	maxCount: number;
	maxBytes: number;
}) => {
	const batches: Item[][] = [];
	let batch: Item[] = [];
	let batchBytes = 0;

	for (const item of items) {
		const itemBytes = new TextEncoder().encode(JSON.stringify(item)).length;

		if (
			batch.length > 0 &&
			(batch.length === maxCount || batchBytes + itemBytes > maxBytes)
		) {
			batches.push(batch);
			batch = [];
			batchBytes = 0;
		}

		batch.push(item);
		batchBytes += itemBytes;
	}

	return batch.length > 0 ? [...batches, batch] : batches;
};

export { REQUEST_BATCH_LIMITS, toBatches, toSizedBatches };
