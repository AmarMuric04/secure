import { Link } from "@tanstack/react-router";
import {
	areChecksMet,
	isEmailAddress,
	MIN_MASTER_PASSWORD_LENGTH,
	readMasterPasswordChecks,
	secure,
} from "business-logic-secure";
import { AnimatePresence } from "motion/react";
import { useState } from "react";

import { AuthDivider } from "@/components/shared/AuthDivider";
import { AuthStep } from "@/components/shared/AuthStep";
import { BreachCheckNote } from "@/components/shared/BreachCheckNote";
import { FieldChecklist } from "@/components/shared/FieldChecklist";
import { FormError } from "@/components/shared/FormError";
import { GoogleButton } from "@/components/shared/GoogleButton";
import { PasswordStrengthMeter } from "@/components/shared/PasswordStrengthMeter";
import { Button, Checkbox, Input, PasswordInput } from "@/components/ui";

import { VerifyEmailStep } from "./VerifyEmailStep";

const RegisterPage: React.FC = () => {
	const register = secure.auth.useRegister();

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirmation, setConfirmation] = useState("");
	const [hasAgreed, setHasAgreed] = useState(false);

	const { strength } = secure.vault.usePasswordStrength(password);

	const checks = readMasterPasswordChecks({
		password,
		confirmation,
		strength,
	});
	const isReady = isEmailAddress(email) && areChecksMet(checks) && hasAgreed;

	const handleEmailChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		setEmail(event.target.value);
		register.reset();
	};

	const handlePasswordChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setPassword(event.target.value);
		register.reset();
	};

	const handleConfirmationChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setConfirmation(event.target.value);
		register.reset();
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!isReady) {
			return;
		}

		register.mutate(
			{ email, password },
			{
				onSuccess: () => {
					setPassword("");
					setConfirmation("");
				},
			},
		);
	};

	return (
		<AnimatePresence mode="wait" initial={false}>
			{register.data ? (
				<VerifyEmailStep
					key="verify"
					token={register.data.token}
					email={register.data.email}
					onBack={register.reset}
				/>
			) : (
				<AuthStep
					key="details"
					title="Create your vault"
					description="Every entry is encrypted in this browser before it reaches our server."
				>
					<GoogleButton />

					<AuthDivider label="or sign up with email" />

					<form
						className="flex flex-col gap-4"
						onSubmit={handleSubmit}
					>
						<Input
							type="email"
							label="Email"
							autoComplete="username"
							placeholder="you@example.com"
							required
							value={email}
							onChange={handleEmailChange}
						/>
						<PasswordInput
							label="Master password"
							autoComplete="new-password"
							placeholder={`At least ${MIN_MASTER_PASSWORD_LENGTH} characters`}
							required
							minLength={MIN_MASTER_PASSWORD_LENGTH}
							value={password}
							onChange={handlePasswordChange}
						/>
						<PasswordStrengthMeter
							password={password}
							isAlwaysVisible
						/>
						<PasswordInput
							label="Confirm master password"
							autoComplete="new-password"
							placeholder="Type it again"
							required
							minLength={MIN_MASTER_PASSWORD_LENGTH}
							value={confirmation}
							onChange={handleConfirmationChange}
						/>
						<FieldChecklist checks={checks} />
						<label className="mt-1 flex cursor-pointer items-start gap-3 border-t border-foreground/15 pt-5 text-sm">
							<Checkbox
								checked={hasAgreed}
								className="mt-0.5 data-[state=checked]:border-foreground data-[state=checked]:bg-foreground data-[state=checked]:text-background"
								onCheckedChange={(checked) =>
									setHasAgreed(checked === true)
								}
							/>
							<span className="leading-relaxed text-muted-foreground">
								I understand my master password encrypts my
								vault on this device, and that Tessera can’t
								reset it if I forget it.
							</span>
						</label>
						<FormError message={register.error?.message} />
						<Button
							type="submit"
							variant="ink"
							size="lg"
							className="h-11 w-full"
							disabled={!isReady}
							isLoading={register.isPending}
						>
							Check & create account
						</Button>
						<BreachCheckNote />
					</form>

					<p className="text-sm text-muted-foreground">
						Already have an account?{" "}
						<Link
							to="/login"
							className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
						>
							Sign in
						</Link>
					</p>
				</AuthStep>
			)}
		</AnimatePresence>
	);
};

export { RegisterPage };
