import { translations } from "@zxcvbn-ts/language-en";
import { getPwnedRange } from "secure-service";

import { countPasswordBreaches } from "./breachScan";

const GUESSES_PER_SECOND = 10_000;
const CRACK_TIME_THRESHOLDS = [
	{ seconds: 1, label: "instantly" },
	{ seconds: 60, label: "seconds" },
	{ seconds: 3_600, label: "minutes" },
	{ seconds: 86_400, label: "hours" },
	{ seconds: 2_592_000, label: "days" },
	{ seconds: 31_536_000, label: "months" },
	{ seconds: 3_153_600_000, label: "years" },
	{ seconds: 3_153_600_000_000, label: "centuries" },
] as const;
const STRENGTH_LABELS = ["Very weak", "Weak", "Fair", "Strong", "Very strong"];
const STRONG_SCORE = 3;
const MIN_MASTER_PASSWORD_LENGTH = 12;

const createEstimator = async () => {
	const [{ ZxcvbnFactory }, common] = await Promise.all([
		import("@zxcvbn-ts/core"),
		import("@zxcvbn-ts/language-common"),
	]);

	return new ZxcvbnFactory({
		translations,
		graphs: common.adjacencyGraphs,
		dictionary: common.dictionary,
	});
};

const estimateCrackTime = (guessesLog10: number) => {
	const seconds = 10 ** guessesLog10 / GUESSES_PER_SECOND / 2;

	return (
		CRACK_TIME_THRESHOLDS.find((threshold) => seconds < threshold.seconds)
			?.label ?? "millennia+"
	);
};

const toStrength = (
	result: ReturnType<Awaited<ReturnType<typeof createEstimator>>["check"]>,
) => ({
	score: Number(result.score),
	label: STRENGTH_LABELS[result.score] ?? "Very weak",
	entropy: Math.round(result.guessesLog10 * Math.log2(10)),
	crackTime: estimateCrackTime(result.guessesLog10),
	feedback: [result.feedback.warning, ...result.feedback.suggestions]
		.filter((message) => !!message)
		.slice(0, 3),
	isWeak: result.score <= 1,
});

let estimator: ReturnType<typeof createEstimator> | null = null;

const loadPasswordStrength = async () => {
	estimator ??= createEstimator().catch((error: unknown) => {
		estimator = null;

		throw error;
	});
	const loaded = await estimator;

	return (password: string) => toStrength(loaded.check(password));
};

const readMasterPasswordError = ({
	password,
	strength,
}: {
	password: string;
	strength: ReturnType<Awaited<ReturnType<typeof loadPasswordStrength>>>;
}) => {
	if (password.length < MIN_MASTER_PASSWORD_LENGTH) {
		return `Use at least ${MIN_MASTER_PASSWORD_LENGTH} characters`;
	}

	if (strength.score < STRONG_SCORE) {
		return `Choose a Strong or Very strong master password. ${strength.feedback[0] ?? "Add another word or a few more characters."}`;
	}

	return null;
};

const readMasterPasswordChecks = ({
	password,
	confirmation,
	strength,
	currentPassword,
}: {
	password: string;
	confirmation: string;
	strength: { score: number } | null;
	currentPassword?: string;
}) => [
	{
		label: `${MIN_MASTER_PASSWORD_LENGTH}+ characters`,
		isMet: password.length >= MIN_MASTER_PASSWORD_LENGTH,
	},
	{
		label: "Strong or better",
		isMet: !!strength && strength.score >= STRONG_SCORE,
	},
	...(currentPassword === undefined
		? []
		: [
				{
					label: "Not your current one",
					isMet: !!password && password !== currentPassword,
				},
			]),
	{
		label: "Both match",
		isMet: !!confirmation && password === confirmation,
	},
];

const assertStrongMasterPassword = async (password: string) => {
	const checkStrength = await loadPasswordStrength();
	const error = readMasterPasswordError({
		password,
		strength: checkStrength(password),
	});

	if (error) {
		throw new Error(error);
	}

	const breachCount = await countPasswordBreaches({
		password,
		fetchRange: getPwnedRange,
	});

	if (breachCount > 0) {
		throw new Error(
			`This password has appeared in ${breachCount.toLocaleString("en")} data breaches. Attackers try those first, so choose another.`,
		);
	}
};

export {
	assertStrongMasterPassword,
	loadPasswordStrength,
	MIN_MASTER_PASSWORD_LENGTH,
	readMasterPasswordChecks,
	readMasterPasswordError,
	STRENGTH_LABELS,
};
