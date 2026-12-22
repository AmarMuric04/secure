import { secure } from "business-logic-secure";
import { FormError } from "components-secure";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { Button, PasswordInput } from "ui";

import { ScreenHeader } from "@/components/ScreenHeader";

const UnlockScreen: React.FC = () => {
	const session = secure.auth.useSession();
	const unlockVault = secure.vault.useUnlockVault();
	const logout = secure.auth.useLogout();

	const [password, setPassword] = useState("");

	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		unlockVault.mutate(password);
	};

	return (
		<div className="flex flex-1 animate-reveal flex-col">
			<ScreenHeader>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Sign out"
					title="Sign out"
					isLoading={logout.isPending}
					onClick={() => logout.mutate()}
				>
					<LogOut />
				</Button>
			</ScreenHeader>

			<form
				onSubmit={handleSubmit}
				className="flex flex-1 flex-col justify-center gap-4 px-6"
			>
				<div>
					<h1 className="text-lg font-medium tracking-[-0.02em]">
						Unlock your vault
					</h1>
					<p className="mt-1 truncate text-sm text-muted-foreground">
						{session.data?.email}
					</p>
				</div>

				<PasswordInput
					label="Master password"
					autoComplete="off"
					autoFocus
					value={password}
					onChange={(event) => setPassword(event.target.value)}
				/>

				<FormError message={unlockVault.error?.message} />

				<Button
					type="submit"
					size="lg"
					disabled={!password}
					isLoading={unlockVault.isPending}
				>
					Unlock
				</Button>
			</form>

			<p className="px-6 pb-5 text-xs text-subtle">
				Your master password never leaves this device.
			</p>
		</div>
	);
};

export { UnlockScreen };
