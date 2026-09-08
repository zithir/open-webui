import { LanguageDescription } from '@codemirror/language';
import { languages } from '@codemirror/language-data';

/** Load the CodeMirror language for a file (by name/extension), if known. */
export async function languageFor(filename: string): Promise<unknown | null> {
	const description = LanguageDescription.matchFilename(languages, filename.toLowerCase());
	if (!description) return null;
	try {
		return await description.load();
	} catch {
		return null;
	}
}
