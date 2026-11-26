export interface SidebarOrder {
  main?: string[];
  workspace?: string[];
}

export function orderSidebarItems<T extends { id: string }>(items: readonly T[], order: readonly string[] = []): T[] {
  const remaining = new Map(items.map(item => [item.id, item]));
  const ordered: T[] = [];
  for (const id of order) {
    const item = remaining.get(id);
    if (item) {
      ordered.push(item);
      remaining.delete(id);
    }
  }
  return [...ordered, ...remaining.values()];
}

export function sidebarOrderKey(userId: string): string {
  return 'flowtask:sidebar-order:v1:' + encodeURIComponent(userId);
}

export function readSidebarOrder(userId: string): SidebarOrder {
  try {
    const value = JSON.parse(localStorage.getItem(sidebarOrderKey(userId)) || '{}');
    return {
      main: Array.isArray(value?.main) ? value.main.filter((id: unknown) => typeof id === 'string') : undefined,
      workspace: Array.isArray(value?.workspace) ? value.workspace.filter((id: unknown) => typeof id === 'string') : undefined,
    };
  } catch {
    return {};
  }
}
