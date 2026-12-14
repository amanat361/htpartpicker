/**
 * Kept out of theme.tsx (a client module) so the root layout, a Server Component, can inline the
 * string. Importing a value from a 'use client' file into a Server Component yields a client
 * reference, not the value.
 */
export const THEME_STORAGE_KEY = 'theme'

/** Runs in <head> before first paint. Default is dark; "system" follows prefers-color-scheme. */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}');var t=p==='light'?'light':p==='system'&&window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';var d=document.documentElement;d.setAttribute('data-theme',t);d.style.colorScheme=t}catch(e){}})()`
