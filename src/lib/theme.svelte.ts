import { browser } from '$app/env';

// The theme choice. src/app.html applies it before first paint; this module keeps the
// toggle in sync and persists the choice. "system" follows the operating system.
export type ThemePreference = 'light' | 'dark' | 'system';

const KEY = 'theme';

function stored(): ThemePreference {
	try {
		const value = localStorage.getItem(KEY);
		return value === 'light' || value === 'dark' ? value : 'system';
	} catch {
		return 'system';
	}
}

class Theme {
	preference = $state<ThemePreference>(browser ? stored() : 'system');

	set = (value: ThemePreference) => {
		this.preference = value;
		try {
			if (value === 'system') localStorage.removeItem(KEY);
			else localStorage.setItem(KEY, value);
		} catch {
			// Storage can be blocked (private windows); the choice then lasts for this page only.
		}
		window.__theme.apply(value);
	};
}

export const theme = new Theme();
