const SectionHeading: React.FC<{
	title: string;
	lede?: string;
}> = ({ title, lede }) => {
	return (
		<div className="max-w-3xl">
			<h2 className="font-brand text-[1.5rem] leading-[1.15] font-bold tracking-[-0.02em] text-balance sm:text-[2.25rem]">
				{title}
			</h2>
			{lede && (
				<p className="mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground">
					{lede}
				</p>
			)}
		</div>
	);
};

export { SectionHeading };
