import { CopyButton } from "@/components/shared/CopyButton";
import { PasswordGenerator } from "@/components/shared/PasswordGenerator";

import { SectionHeading } from "../SectionHeading";

const GeneratorPanel: React.FC = () => {
	const renderCopyButton = (value: string | null) => (
		<CopyButton
			value={value ?? ""}
			label="Password"
			variant="default"
			size="sm"
			text="Copy"
			disabled={!value}
		/>
	);

	return (
		<section className="mx-auto max-w-6xl px-5 pt-28 sm:px-8 lg:pt-40">
			<SectionHeading
				title="Need a better one? Make it here."
				lede="The same generator the vault uses, running on your device. Nothing on this page is saved or sent."
			/>

			<div className="mt-14 max-w-xl rounded-xl bg-card p-3 ring-1 ring-border sm:mt-16">
				<PasswordGenerator renderAction={renderCopyButton} />
			</div>
		</section>
	);
};

export { GeneratorPanel };
