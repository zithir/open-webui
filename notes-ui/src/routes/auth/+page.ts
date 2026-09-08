import { getAuthFeatures } from '$ui/stores/session';

export const ssr = false;

export async function load() {
	return { features: await getAuthFeatures() };
}
