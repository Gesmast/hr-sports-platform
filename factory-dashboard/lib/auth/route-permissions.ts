const ROUTE_ROLES: Array<{ prefix: string; roles: string[] }> = [
  { prefix: '/analytics', roles: ['owner'] },
  { prefix: '/attendance-report', roles: ['owner'] },
  { prefix: '/website-management', roles: ['owner', 'viewer', 'content_manager'] },
  { prefix: '/accounts', roles: ['owner', 'umair'] },
  { prefix: '/store', roles: ['owner', 'aamir', 'store', 'mubasher'] },
  { prefix: '/coordinator', roles: ['owner'] },
  { prefix: '/design-desk', roles: ['owner', 'usman'] },
  { prefix: '/orders/pending', roles: ['owner', 'hamza', 'usman', 'viewer'] },
  { prefix: '/promotions', roles: ['owner', 'content_manager'] },
  { prefix: '/inquiries', roles: ['owner', 'hamza', 'usman', 'umair', 'viewer'] },
  { prefix: '/jobs', roles: ['owner', 'hamza', 'usman', 'mubasher', 'umair', 'viewer'] },
  { prefix: '/stations/cutting', roles: ['owner', 'mubasher', 'supervisor', 'cutter'] },
  { prefix: '/stations/printing', roles: ['owner', 'usman', 'mubasher', 'printer'] },
  { prefix: '/stations/heat-transfer', roles: ['owner', 'usman', 'mubasher', 'heatpress', 'heat_transfer'] },
  { prefix: '/stations/stitching', roles: ['owner', 'mubasher', 'supervisor'] },
  { prefix: '/stations/qc', roles: ['owner', 'ashfaq', 'mubasher'] },
  { prefix: '/stations/packing', roles: ['owner', 'mubasher'] },
  { prefix: '/stations/dispatch', roles: ['owner', 'mubasher', 'umair'] },
];

export function canRoleAccessPath(role: string | undefined | null, pathname: string | null): boolean {
  const r = String(role || '').toLowerCase();
  if (r === 'owner') return true;
  if (!pathname || pathname === '/' || pathname.startsWith('/notifications')) return true;

  const matched = ROUTE_ROLES.find((rule) => pathname.startsWith(rule.prefix));
  if (!matched) return true;

  return matched.roles.includes(r);
}
