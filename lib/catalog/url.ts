import type { Category } from './types'

/** Where the browser gets a category's rows ("all": the whole catalog). See app/api/catalog. */
export const catalogUrl = (key: Category | 'all') => `/api/catalog/${key}`
