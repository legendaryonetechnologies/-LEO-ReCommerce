import { useMemo, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  PackageCheck,
  ReceiptIndianRupee,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { getRoleMeta, hasPermission, ROLES } from '../../domain/permissions';
import type { PermissionKey } from '../../domain/types';
import { BrandLogo } from '../ui/BrandLogo';
import { ToastContainer } from '../ui/ToastContainer';
import { cn, formatDateTime } from '../../utils/format';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: PermissionKey;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { to: '/orders', label: 'Order References', icon: ShoppingBag, permission: 'orders:read', group: 'Returns Pipeline' },
  { to: '/rmas', label: 'Return Requests & RMA', icon: RotateCcw, permission: 'rmas:read', group: 'Returns Pipeline' },
  { to: '/inbound', label: 'Inbound Returns', icon: PackageCheck, permission: 'inbound:read', group: 'Returns Pipeline' },
  { to: '/inspections', label: 'Inspection & Grading', icon: ClipboardCheck, permission: 'inspections:read', group: 'Returns Pipeline' },
  { to: '/restock', label: 'Restock & Exchange', icon: Boxes, permission: 'restock:read', group: 'Fulfilment & Finance' },
  { to: '/refunds', label: 'Refund Records', icon: ReceiptIndianRupee, permission: 'refunds:read', group: 'Fulfilment & Finance' },
  { to: '/reports', label: 'Reports & Insights', icon: BarChart3, permission: 'reports:read', group: 'Analytics & System' },
  { to: '/settings', label: 'Settings & Data', icon: Settings, group: 'Analytics & System' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const {
    currentRole,
    currentActorName,
    setRole,
    selectedBranchFilter,
    setBranchFilter,
    branches,
    settings,
    toggleTheme,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    orders,
    rmas,
    inboundReceipts,
    inspections,
    restocks,
    refunds,
  } = useAppStore();

  const roleMeta = getRoleMeta(currentRole);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => !item.permission || hasPermission(currentRole, item.permission)),
    [currentRole]
  );

  const groups = useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const item of visibleNav) {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group)!.push(item);
    }
    return Array.from(map.entries());
  }, [visibleNav]);

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const results: { label: string; sub: string; type: string; to: string }[] = [];

    for (const o of orders) {
      if (
        o.orderId.toLowerCase().includes(q) ||
        o.sku.toLowerCase().includes(q) ||
        o.customerAlias.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q)
      ) {
        results.push({ label: `${o.orderId} · ${o.sku}`, sub: `${o.customerAlias} — ${o.productName}`, type: 'Order', to: `/orders/${o.id}` });
      }
    }
    for (const r of rmas) {
      if (r.rmaNumber.toLowerCase().includes(q) || r.reason.toLowerCase().includes(q)) {
        results.push({ label: r.rmaNumber, sub: `${r.status} · ${r.reason}`, type: 'RMA', to: `/rmas/${r.id}` });
      }
    }
    for (const i of inboundReceipts) {
      if (i.referenceId.toLowerCase().includes(q) || i.packageRef.toLowerCase().includes(q)) {
        results.push({ label: i.referenceId, sub: `Package ${i.packageRef} · ${i.status}`, type: 'Inbound', to: `/inbound/${i.id}` });
      }
    }
    for (const ins of inspections) {
      if (ins.referenceId.toLowerCase().includes(q) || ins.sku.toLowerCase().includes(q)) {
        results.push({ label: ins.referenceId, sub: `${ins.grade} · ${ins.disposition}`, type: 'Inspect', to: `/inspections/${ins.id}` });
      }
    }
    for (const rs of restocks) {
      if (rs.referenceId.toLowerCase().includes(q) || rs.destinationBin.toLowerCase().includes(q)) {
        results.push({ label: rs.referenceId, sub: `${rs.actionType} → ${rs.destinationBin}`, type: 'Restock', to: `/restock/${rs.id}` });
      }
    }
    for (const rf of refunds) {
      if (rf.referenceId.toLowerCase().includes(q) || rf.paymentLabel.toLowerCase().includes(q)) {
        results.push({ label: rf.referenceId, sub: `${rf.status} · ${rf.paymentLabel}`, type: 'Refund', to: `/refunds/${rf.id}` });
      }
    }
    return results.slice(0, 8);
  }, [globalQuery, orders, rmas, inboundReceipts, inspections, restocks, refunds]);

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#181A22] text-charcoal-100">
      <div className={cn('flex h-16 items-center border-b border-white/10 px-4', collapsed && !isMobile ? 'justify-center px-2' : 'justify-between')}>
        <NavLink to="/" onClick={() => setMobileOpen(false)}>
          <BrandLogo collapsed={collapsed && !isMobile} darkBg />
        </NavLink>
        {isMobile && (
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-charcoal-300 hover:bg-white/10 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 scrollbar-thin">
        {groups.map(([groupName, items]) => (
          <div key={groupName} className="mb-5">
            {(!collapsed || isMobile) && (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-charcoal-400">
                {groupName}
              </div>
            )}
            <div className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={cn(
                      'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all',
                      isActive
                        ? 'bg-coral-500 text-white shadow-sm'
                        : 'text-charcoal-300 hover:bg-white/8 hover:text-white',
                      collapsed && !isMobile && 'justify-center px-2'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive ? 'text-white' : 'text-lilac-300/75 group-hover:text-white'
                      )}
                    />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        {(!collapsed || isMobile) && (
          <div className="mb-2.5 rounded-lg bg-white/5 px-2.5 py-2 text-[11px] text-charcoal-300">
            <div className="flex items-center gap-1.5 font-semibold text-lilac-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Local Demo Mode
            </div>
            <div className="mt-0.5 text-[10px] leading-snug text-charcoal-400">
              Browser-persisted synthetic data. No live payments or external APIs.
            </div>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {(!collapsed || isMobile) && (
            <span className="truncate text-[10px] text-charcoal-500">
              Powered by Legendary One
            </span>
          )}
          {!isMobile && (
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="ml-auto flex h-7 w-7 items-center justify-center rounded-md bg-white/5 text-charcoal-300 hover:bg-white/15 hover:text-white"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F5F9] dark:bg-[#111218]">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'no-print sticky top-0 hidden h-screen shrink-0 transition-all duration-200 lg:block',
          collapsed ? 'w-[68px]' : 'w-60'
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-charcoal-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64 shadow-2xl">{sidebarContent(true)}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E5E3EE] bg-white/90 px-4 backdrop-blur-md dark:border-[#2C2F3D] dark:bg-[#161821]/90 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-charcoal-600 hover:bg-charcoal-100 lg:hidden dark:text-charcoal-300 dark:hover:bg-charcoal-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            <div className="relative hidden w-full max-w-md sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-400" />
              <input
                type="search"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search Order ID, SKU, RMA, package, refund…"
                className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-[#F6F5F9] pl-9 pr-3 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-coral-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-coral-500/20 dark:border-[#2C2F3D] dark:bg-[#1E202B] dark:text-white"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-xl border border-[#E5E3EE] bg-white shadow-panel dark:border-[#2C2F3D] dark:bg-[#1B1D26]">
                  {searchResults.map((res) => (
                    <button
                      key={`${res.type}-${res.to}`}
                      onMouseDown={() => {
                        navigate(res.to);
                        setGlobalQuery('');
                      }}
                      className="flex w-full items-center justify-between gap-2 border-b border-[#F2EFFA] px-3.5 py-2.5 text-left text-xs last:border-b-0 hover:bg-lilac-50 dark:border-[#262836] dark:hover:bg-charcoal-800"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-charcoal-900 dark:text-white">{res.label}</div>
                        <div className="truncate text-[11px] text-charcoal-500 dark:text-charcoal-400">{res.sub}</div>
                      </div>
                      <span className="shrink-0 rounded-full bg-lilac-100 px-2 py-0.5 text-[10px] font-semibold text-lilac-800 dark:bg-lilac-500/20 dark:text-lilac-300">
                        {res.type}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Branch Filter */}
            <div className="hidden items-center gap-1.5 rounded-lg border border-[#E5E3EE] bg-[#F8F7FC] px-2.5 py-1.5 md:flex dark:border-[#2C2F3D] dark:bg-[#1E202B]">
              <MapPin className="h-3.5 w-3.5 text-coral-500" />
              <select
                value={selectedBranchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                aria-label="Filter by hub"
                className="bg-transparent text-xs font-medium text-charcoal-800 focus:outline-none dark:text-charcoal-100"
              >
                <option value="ALL">All Hubs (TN)</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3EE] text-charcoal-600 transition-colors hover:bg-charcoal-100 dark:border-[#2C2F3D] dark:text-charcoal-300 dark:hover:bg-charcoal-800"
              aria-label="Toggle color theme"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setRoleOpen(false);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3EE] text-charcoal-600 transition-colors hover:bg-charcoal-100 dark:border-[#2C2F3D] dark:text-charcoal-300 dark:hover:bg-charcoal-800"
                aria-label="Open notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-coral-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 overflow-hidden rounded-xl border border-[#E5E3EE] bg-white shadow-panel dark:border-[#2C2F3D] dark:bg-[#1B1D26]">
                  <div className="flex items-center justify-between border-b border-[#E5E3EE] px-3.5 py-2.5 dark:border-[#2C2F3D]">
                    <span className="text-xs font-bold text-charcoal-900 dark:text-white">Alerts &amp; Work Queue</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-coral-600 hover:underline dark:text-coral-400"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto scrollbar-thin">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-charcoal-500">All caught up.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={cn(
                            'block w-full border-b border-[#F2EFFA] px-3.5 py-2.5 text-left transition-colors last:border-b-0 hover:bg-lilac-50 dark:border-[#262836] dark:hover:bg-charcoal-800',
                            !n.read && 'bg-coral-50/40 dark:bg-coral-500/5'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-charcoal-900 dark:text-white">{n.title}</span>
                            {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-coral-500" />}
                          </div>
                          <p className="mt-0.5 text-[11px] text-charcoal-500 dark:text-charcoal-300">{n.message}</p>
                          <span className="mt-1 block text-[10px] text-charcoal-400">{formatDateTime(n.timestamp)}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Role Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setRoleOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-[#E5E3EE] bg-[#F8F7FC] px-2.5 py-1.5 text-left transition-colors hover:bg-lilac-50 dark:border-[#2C2F3D] dark:bg-[#1E202B] dark:hover:bg-charcoal-800"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-charcoal-900 text-[11px] font-bold text-white dark:bg-coral-500">
                  {currentActorName
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div className="hidden leading-tight xl:block">
                  <div className="text-xs font-semibold text-charcoal-900 dark:text-white">{currentActorName}</div>
                  <div className="text-[10px] font-medium text-charcoal-500 dark:text-charcoal-400">{roleMeta.shortLabel} (Demo)</div>
                </div>
              </button>
              {roleOpen && (
                <div className="absolute right-0 top-11 z-40 w-72 overflow-hidden rounded-xl border border-[#E5E3EE] bg-white shadow-panel dark:border-[#2C2F3D] dark:bg-[#1B1D26]">
                  <div className="border-b border-[#E5E3EE] bg-lilac-50/70 px-3.5 py-2.5 dark:border-[#2C2F3D] dark:bg-[#14151C]">
                    <div className="text-xs font-bold text-charcoal-900 dark:text-white">Simulated Role Switcher</div>
                    <div className="text-[10px] text-charcoal-500 dark:text-charcoal-400">Frontend demo control — not real auth</div>
                  </div>
                  <div className="p-1.5">
                    {ROLES.map((r) => {
                      const active = r.id === currentRole;
                      return (
                        <button
                          key={r.id}
                          onClick={() => {
                            setRole(r.id);
                            setRoleOpen(false);
                          }}
                          className={cn(
                            'flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors',
                            active
                              ? 'bg-coral-50 text-coral-900 dark:bg-coral-500/15 dark:text-coral-200'
                              : 'hover:bg-charcoal-50 dark:hover:bg-charcoal-800'
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold">{r.label}</span>
                            {active && (
                              <span className="rounded bg-coral-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                Active
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-charcoal-500 dark:text-charcoal-400">{r.actorName} · {r.description}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>

        <footer className="no-print border-t border-[#E5E3EE] bg-white/60 px-6 py-3 text-center text-[11px] text-charcoal-500 dark:border-[#2C2F3D] dark:bg-[#14151C]/60 dark:text-charcoal-400">
          <span className="font-semibold text-charcoal-700 dark:text-charcoal-200">LEO ReCommerce</span> · Powered by{' '}
          <a
            href="https://www.legendaryone.in"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-coral-600 hover:underline dark:text-coral-400"
          >
            Legendary One
          </a>{' '}
          — {settings.tagline} · Demonstration software using synthetic local browser data.
        </footer>
      </div>

      <ToastContainer />
    </div>
  );
}
