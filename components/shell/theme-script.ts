/**
 * Kept out of theme.tsx (a client module) so the root layout, a Server Component, can inline the
 * string. Importing a value from a 'use client' file into a Server Component yields a client
 * reference, not the value.
 */
export const THEME_STORAGE_KEY = 'theme'

/** Browser bar color per resolved theme: the page background (`--bg`) of each theme. */
export const THEME_COLORS = { dark: '#121110', light: '#f5f3f0' } as const

/**
 * Runs in <head> before first paint. Default is dark; "system" follows prefers-color-scheme.
 * Also points <meta name="theme-color"> at the resolved theme, so the browser bar matches.
 */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}');var t=p==='light'?'light':p==='system'&&window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';var d=document.documentElement;d.setAttribute('data-theme',t);d.style.colorScheme=t;var c=t==='light'?'${THEME_COLORS.light}':'${THEME_COLORS.dark}';var m=document.querySelectorAll('meta[name="theme-color"]');if(m.length===0){var n=document.createElement('meta');n.name='theme-color';document.head.appendChild(n);m=[n]}for(var i=0;i<m.length;i++){m[i].removeAttribute('media');m[i].setAttribute('content',c)}}catch(e){}})()`
