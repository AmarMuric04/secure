import { Button } from "ui";

import { ScreenHeader } from "@/components/ScreenHeader";

const PasskeyOnlyNotice: React.FC<{ onBack: () => void }> = ({ onBack }) => {
	return (
		<div className="flex flex-1 animate-reveal flex-col">
			<ScreenHeader />

			<div className="flex flex-1 flex-col justify-center gap-4 px-6">
				<h1 className="text-lg font-medium tracking-[-0.02em]">
					Passkey required
				</h1>
				<p className="text-sm text-muted-foreground">
					Your account only has a passkey as its second step, and
					passkeys don’t work inside the extension. Add an
					authenticator app in Tessera’s security settings to sign in
					here.
				</p>
				<Button variant="outline" onClick={onBack}>
					Back
				</Button>
			</div>
		</div>
	);
};

export { PasskeyOnlyNotice };
