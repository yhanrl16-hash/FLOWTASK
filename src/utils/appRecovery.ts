/** Recovery navigation must fetch a fresh document without clearing storage,
 * signing out, changing origin, or discarding local drafts. */
export function recoveryReloadUrl(href:string,now=Date.now()):string {
  const url=new URL(href);
  url.searchParams.set('ft_reload',String(now));
  return url.href;
}

export function isStorageQuotaError(error:Pick<Error,'name'|'message'>):boolean {
  return error.name==='QuotaExceededError'||error.name==='NS_ERROR_DOM_QUOTA_REACHED'||
    /exceeded the quota|quota exceeded|storage quota|quota de armazenamento/i.test(error.message);
}
