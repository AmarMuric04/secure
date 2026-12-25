import { secure } from "business-logic-secure";
import { FormError } from "components-secure";
import { useState } from "react";
import { Button, Input, PasswordInput } from "ui";

import { ScreenHeader } from "@/components/ScreenHeader";

import { MfaStep } from "./MfaStep";

const SignInScreen: React.FC = () => {
	const login = secure.auth.useLogin();

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");

	const mfaToken = login.data?.status === "mfa" ? login.data.mfaToken : null;

	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		login.mutate({ email, password });
	};

	if (mfaToken) {
		return <MfaStep mfaToken={mfaToken} onCancel={() => login.reset()} />;
	}

	return (
		<div className="flex flex-1 animate-reveal flex-col">
			<ScreenHeader />

			<form
				onSubmit={handleSubmit}
				className="flex flex-1 flex-col justify-center gap-4 px-6"
			>
				<h1 className="text-lg font-medium tracking-[-0.02em]">
					Sign in to Tessera
				</h1>

				<Input
					label="Email"
					type="email"
					autoComplete="username"
					autoFocus
					value={email}
					onChange={(event) => setEmail(event.target.value)}
				/>

				<PasswordInput
					label="Master password"
					autoComplete="off"
					value={password}
					onChange={(event) => setPassword(event.target.value)}
				/>

				<FormError message={login.error?.message} />

				<Button
					type="submit"
					size="lg"
					disabled={!email || !password}
					isLoading={login.isPending}
				>
					Sign in
				</Button>
			</form>

			<p className="px-6 pb-5 text-xs text-subtle">
				Accounts that sign in with Google can’t use the extension yet.
			</p>
		</div>
	);
};

export { SignInScreen };
