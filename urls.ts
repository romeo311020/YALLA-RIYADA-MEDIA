/** Public files are served from our own domain: /media/... is proxied to storage by vercel.json. */
export const publicPath = (storagePath: string) => `/${storagePath.replace(/^\/+/, '')}`
export const publicAbsolute = (storagePath: string) => `${window.location.origin}${publicPath(storagePath)}`
