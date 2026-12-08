import { SectionHeading } from "../SectionHeading";

const LIMITS = [
	{
		statement: "We can’t read your vault.",
		detail: "Our database holds ciphertext like the line in the demo above. It can still see which category an entry is in, when it was added, changed or trashed, how many entries you have and roughly how long each one is.",
	},
	{
		statement: "We can’t change what an entry says.",
		detail: "Each entry is sealed to its own id, so an edited or swapped entry won’t open. A server that wanted to could still hide entries, move them between categories or bring back an older copy of one.",
	},
	{
		statement: "We can’t reset your master password.",
		detail: "No recovery key exists on our side. If you forget it, the vault stays sealed, so choose one you’ll remember.",
	},
];

const LimitsSection: React.FC = () => {
	return (
		<section
			id="by-design"
			className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-28 sm:px-8 lg:pt-40"
		>
			<SectionHeading title="Some things we simply can’t do for you." />

			<ol className="mt-14 sm:mt-16">
				{LIMITS.map((limit) => (
					<li
						key={limit.statement}
						className="grid gap-x-16 gap-y-2 border-t border-foreground/15 py-7 last:border-b md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
					>
						<p className="text-xl font-medium tracking-tight sm:text-2xl">
							{limit.statement}
						</p>
						<p className="text-[15px] leading-relaxed text-pretty text-muted-foreground md:pt-1">
							{limit.detail}
						</p>
					</li>
				))}
			</ol>
		</section>
	);
};

export { LimitsSection };
