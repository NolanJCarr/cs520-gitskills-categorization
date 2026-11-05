import { redirect } from '@sveltejs/kit';

// The Analysis page became Checks; keep old links working.
export function load() {
	redirect(308, '/checks');
}
