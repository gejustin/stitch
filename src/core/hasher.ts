/**
 * hasher.ts — Deterministic hashing for cache keys, specs, and file content.
 * All hashing in Stitch flows through here. SHA-256, hex output.
 */

/** SHA-256 of concatenated inputs. Returns 64-char hex string. */
export function hash(...inputs: string[]): string {
	const hasher = new Bun.CryptoHasher("sha256");
	hasher.update(inputs.join(""));
	return hasher.digest("hex");
}

/** SHA-256 of file content. Returns 64-char hex string. */
export async function hashFile(path: string): Promise<string> {
	const file = Bun.file(path);
	const content = await file.text();
	return hash(content);
}

/**
 * Deterministic hash of any value. Key-order independent for objects.
 * Recursively sorts object keys before serializing.
 */
export function hashObject(obj: unknown): string {
	return hash(stableStringify(obj));
}

/** Deterministic JSON serialization with sorted keys at every level. */
function stableStringify(value: unknown): string {
	if (value === null || value === undefined) {
		return JSON.stringify(value);
	}

	if (Array.isArray(value)) {
		const items = value.map((item) => stableStringify(item));
		return `[${items.join(",")}]`;
	}

	if (typeof value === "object") {
		const sorted = Object.keys(value as Record<string, unknown>)
			.sort()
			.map((key) => {
				const v = (value as Record<string, unknown>)[key];
				return `${JSON.stringify(key)}:${stableStringify(v)}`;
			});
		return `{${sorted.join(",")}}`;
	}

	return JSON.stringify(value);
}
