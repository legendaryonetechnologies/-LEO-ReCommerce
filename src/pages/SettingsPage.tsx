import { useState } from 'react';
import {
  Building2,
  Database,
  Download,
  History,
  RotateCcw,
  Shield,
  Sliders,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission, ROLE_PERMISSIONS, ROLES } from '../domain/permissions';
import { exportToJSON, formatDateTime } from '../utils/format';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';

type TabKey = 'profile' | 'branches' | 'roles' | 'rules' | 'backup' | 'activity';

export function SettingsPage() {
  const state = useAppStore();
  const {
    settings,
    branches,
    policies,
    activities,
    currentRole,
    setRole,
    updateSettings,
    addBranch,
    updatePolicy,
    validateAndRestoreBackup,
    resetDemoData,
    addToast,
  } = state;

  const canManage = hasPermission(currentRole, 'settings:manage');
  const [tab, setTab] = useState<TabKey>('profile');

  const [profile, setProfile] = useState({
    companyName: settings.companyName,
    legalEntity: settings.legalEntity,
    gstPlaceholder: settings.gstPlaceholder,
    supportEmail: settings.supportEmail,
    supportPhone: settings.supportPhone,
    address: settings.address,
    cityState: settings.cityState,
    printFooterNote: settings.printFooterNote,
    workingHours: settings.workingHours,
    currency: settings.currency,
    dateFormat: settings.dateFormat,
  });

  const [newBranch, setNewBranch] = useState({ code: '', name: '', city: '', state: 'Tamil Nadu', address: '', contactAlias: '' });
  const [backupPreviewError, setBackupPreviewError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(profile);
    addToast({ title: 'Business profile saved', message: 'Changes now apply to printable notes and exports.', type: 'success' });
  };

  const handleBackupDownload = () => {
    const snapshot = {
      schemaVersion: state.schemaVersion,
      lastUpdated: state.lastUpdated,
      currentRole: state.currentRole,
      currentActorName: state.currentActorName,
      selectedBranchFilter: state.selectedBranchFilter,
      branches: state.branches,
      policies: state.policies,
      orders: state.orders,
      rmas: state.rmas,
      inboundReceipts: state.inboundReceipts,
      inspections: state.inspections,
      restocks: state.restocks,
      stockMovements: state.stockMovements,
      refunds: state.refunds,
      activities: state.activities,
      notifications: state.notifications,
      settings: state.settings,
    };
    exportToJSON(`leo-recommerce-backup-${new Date().toISOString().slice(0, 10)}.json`, snapshot);
    addToast({ title: 'JSON backup exported', message: 'Saved local snapshot of all collections.', type: 'success' });
  };

  const handleBackupRestore = (file: File) => {
    setBackupPreviewError('');
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = validateAndRestoreBackup(text);
      if (!res.ok) {
        setBackupPreviewError(res.error ?? 'Backup validation failed.');
        addToast({ title: 'Restore blocked', message: res.error, type: 'error' });
      } else {
        addToast({
          title: 'Backup restored',
          message: `Restored ${res.data!.orders} order(s) and ${res.data!.rmas} RMA(s).`,
          type: 'success',
        });
      }
    };
    reader.readAsText(file);
  };

  const tabs: { key: TabKey; label: string; icon: typeof Building2 }[] = [
    { key: 'profile', label: 'Business Profile', icon: Building2 },
    { key: 'branches', label: 'Hubs & Policies', icon: Sliders },
    { key: 'roles', label: 'Roles & Matrix', icon: Shield },
    { key: 'rules', label: 'Rules & Theme', icon: Sliders },
    { key: 'backup', label: 'Backup & Reset', icon: Database },
    { key: 'activity', label: 'Activity Log', icon: History },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings, Roles & Data"
        subtitle="Configure business profile, hubs, return policies, simulated role permissions, and local browser backups."
        badge={<Badge tone="lilac">Frontend Storage Only</Badge>}
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                tab === t.key
                  ? 'border-coral-500 bg-coral-500 text-white'
                  : 'border-[#E5E3EE] bg-white text-charcoal-700 hover:bg-lilac-50 dark:border-[#2C2F3D] dark:bg-[#1B1D26] dark:text-charcoal-200 dark:hover:bg-charcoal-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'profile' && (
        <Card className="p-6">
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Company Name</label>
                <input disabled={!canManage} value={profile.companyName} onChange={(e) => setProfile({ ...profile, companyName: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Legal Entity (Demo)</label>
                <input disabled={!canManage} value={profile.legalEntity} onChange={(e) => setProfile({ ...profile, legalEntity: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">GST Placeholder</label>
                <input disabled={!canManage} value={profile.gstPlaceholder} onChange={(e) => setProfile({ ...profile, gstPlaceholder: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm font-mono disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Working Hours</label>
                <input disabled={!canManage} value={profile.workingHours} onChange={(e) => setProfile({ ...profile, workingHours: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Address</label>
                <input disabled={!canManage} value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">City &amp; State</label>
                <input disabled={!canManage} value={profile.cityState} onChange={(e) => setProfile({ ...profile, cityState: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Currency</label>
                <select disabled={!canManage} value={profile.currency} onChange={(e) => setProfile({ ...profile, currency: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]">
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($ — Demo)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Date Format</label>
                <select disabled={!canManage} value={profile.dateFormat} onChange={(e) => setProfile({ ...profile, dateFormat: e.target.value as typeof profile.dateFormat })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]">
                  <option value="dd MMM yyyy">26 Dec 2026</option>
                  <option value="yyyy-MM-dd">2026-12-26</option>
                  <option value="dd/MM/yyyy">26/12/2026</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Printable Document Footer Note</label>
                <input disabled={!canManage} value={profile.printFooterNote} onChange={(e) => setProfile({ ...profile, printFooterNote: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm disabled:opacity-60 dark:border-[#2C2F3D] dark:bg-[#14151C]" />
              </div>
            </div>
            {canManage ? (
              <div className="flex justify-end">
                <Button type="submit" variant="primary">Save Business Profile</Button>
              </div>
            ) : (
              <p className="text-xs text-amber-700 dark:text-amber-300">Switch to Operations Manager to edit business settings.</p>
            )}
          </form>
        </Card>
      )}

      {tab === 'branches' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-bold">Configured Tamil Nadu Hubs ({branches.length})</h2>
            {branches.map((b) => (
              <div key={b.id} className="rounded-lg border border-[#E5E3EE] p-3 text-xs dark:border-[#2C2F3D]">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{b.name}</span>
                  <span className="font-mono text-[11px] text-coral-600">{b.code}</span>
                </div>
                <div className="mt-0.5 text-charcoal-500">{b.address}</div>
              </div>
            ))}
            {canManage && (
              <div className="border-t border-[#E5E3EE] pt-3 space-y-2 dark:border-[#2C2F3D]">
                <div className="text-xs font-bold">Add Hub / Site</div>
                <div className="grid grid-cols-2 gap-2">
                  <input placeholder="Code (e.g. TRY-01)" value={newBranch.code} onChange={(e) => setNewBranch({ ...newBranch, code: e.target.value })} className="h-8 rounded-lg border border-[#E5E3EE] px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]" />
                  <input placeholder="City" value={newBranch.city} onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })} className="h-8 rounded-lg border border-[#E5E3EE] px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]" />
                </div>
                <input placeholder="Hub Name" value={newBranch.name} onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })} className="h-8 w-full rounded-lg border border-[#E5E3EE] px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]" />
                <Button
                  size="sm"
                  variant="lilac"
                  onClick={() => {
                    if (!newBranch.code || !newBranch.name) return;
                    addBranch({ ...newBranch, active: true });
                    setNewBranch({ code: '', name: '', city: '', state: 'Tamil Nadu', address: '', contactAlias: '' });
                    addToast({ title: 'Hub added', type: 'success' });
                  }}
                >
                  Add Hub
                </Button>
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-bold">Return Policy Snapshots ({policies.length})</h2>
            {policies.map((p) => (
              <div key={p.id} className="rounded-lg border border-[#E5E3EE] p-3 text-xs space-y-2 dark:border-[#2C2F3D]">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{p.name}</span>
                  <span className="font-mono text-[11px] text-lilac-700 dark:text-lilac-300">{p.code}</span>
                </div>
                <p className="text-charcoal-500">{p.description}</p>
                <div className="flex flex-wrap gap-3 text-[11px]">
                  <span>Window: <strong>{p.returnWindowDays}d</strong></span>
                  <span>Restock fee: <strong>{p.restockingFeePct}%</strong></span>
                  <span>Damage ded.: <strong>{p.damageDeductionPct}%</strong></span>
                  <span>Missing fee: <strong>₹{p.missingItemFeeInr}</strong></span>
                </div>
                {canManage && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => updatePolicy(p.id, { returnWindowDays: p.returnWindowDays + 1 })}>
                      +1 Day
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => updatePolicy(p.id, { returnWindowDays: Math.max(1, p.returnWindowDays - 1) })}>
                      -1 Day
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'roles' && (
        <Card className="p-5 space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            Simulated frontend controls only. Switching roles immediately updates navigation and action guards for demonstration — this is not production authentication.
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {ROLES.map((r) => (
              <div
                key={r.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  r.id === currentRole
                    ? 'border-coral-500 bg-coral-50/50 dark:bg-coral-500/10'
                    : 'border-[#E5E3EE] dark:border-[#2C2F3D]'
                }`}
              >
                <div className="font-bold">{r.label}</div>
                <div className="text-[11px] text-charcoal-500">{r.actorName}</div>
                <p className="mt-1.5 text-[11px] text-charcoal-600 dark:text-charcoal-300">{r.description}</p>
                <div className="mt-2.5">
                  <Button
                    size="sm"
                    variant={r.id === currentRole ? 'primary' : 'outline'}
                    onClick={() => setRole(r.id)}
                    className="w-full"
                  >
                    {r.id === currentRole ? 'Active Role' : 'Switch To'}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9FD] dark:bg-[#151720]">
                <tr>
                  <th className="px-3 py-2">Permission</th>
                  {ROLES.map((r) => <th key={r.id} className="px-3 py-2 text-center">{r.shortLabel}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
                {['orders:write', 'orders:import', 'rmas:approve', 'inbound:exception', 'inspections:approve', 'restock:write', 'refunds:approve', 'refunds:reverse', 'reports:export', 'settings:manage'].map((perm) => (
                  <tr key={perm}>
                    <td className="px-3 py-2 font-mono">{perm}</td>
                    {ROLES.map((r) => (
                      <td key={r.id} className="px-3 py-2 text-center">
                        {ROLE_PERMISSIONS[r.id].includes(perm as never) ? (
                          <span className="font-bold text-emerald-600">✓</span>
                        ) : (
                          <span className="text-charcoal-300">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'rules' && (
        <Card className="p-6 space-y-4">
          <h2 className="text-sm font-bold">Workflow Rules &amp; Appearance</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-[#E5E3EE] p-4 dark:border-[#2C2F3D]">
              <div className="font-bold">Color Theme</div>
              <p className="mt-1 text-charcoal-500">Current: {settings.theme === 'dark' ? 'Charcoal Dark' : 'Light Lilac Surface'}</p>
              <Button size="sm" variant="lilac" className="mt-3" onClick={state.toggleTheme}>
                Toggle Light / Dark Mode
              </Button>
            </div>
            <div className="rounded-lg border border-[#E5E3EE] p-4 dark:border-[#2C2F3D]">
              <div className="font-bold">Numbering Prefixes</div>
              <div className="mt-1.5 space-y-1 font-mono text-[11px] text-charcoal-600 dark:text-charcoal-300">
                <div>RMA: {settings.numbering.rmaPrefix}-#### (next {settings.numbering.nextSeq.rma})</div>
                <div>Inbound: {settings.numbering.inboundPrefix}-#### (next {settings.numbering.nextSeq.inbound})</div>
                <div>Inspection: {settings.numbering.inspectionPrefix}-#### (next {settings.numbering.nextSeq.inspection})</div>
                <div>Refund: {settings.numbering.refundPrefix}-#### (next {settings.numbering.nextSeq.refund})</div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {tab === 'backup' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-bold">JSON Backup &amp; Validated Restore</h2>
            <p className="text-xs text-charcoal-500">
              Export your complete browser database as JSON. Restores are schema-validated before applying; invalid files will never overwrite existing data.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={handleBackupDownload}>
                <Download className="h-3.5 w-3.5" /> Export JSON Backup
              </Button>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E3EE] bg-white px-3 text-xs font-medium hover:bg-lilac-50 dark:border-[#2C2F3D] dark:bg-[#14151C]">
                <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleBackupRestore(f);
                  }}
                />
              </label>
            </div>
            {backupPreviewError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {backupPreviewError}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3 border-rose-200 dark:border-rose-500/30">
            <h2 className="text-sm font-bold text-rose-700 dark:text-rose-400">Reset Demo Data</h2>
            <p className="text-xs text-charcoal-500">
              Restores the initial synthetic Tamil Nadu dataset and clears all local edits, imported orders, RMAs, and refund entries.
            </p>
            {!confirmReset ? (
              <Button size="sm" variant="danger" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="danger" onClick={() => { resetDemoData(); setConfirmReset(false); }}>
                  Confirm Permanent Reset
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirmReset(false)}>Cancel</Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'activity' && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold">Audit &amp; Activity History ({activities.length})</h2>
          <div className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
            {activities.map((a) => (
              <div key={a.id} className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-semibold">{a.action}</span>{' '}
                  <span className="font-mono text-coral-600">{a.entityRef}</span>
                  <div className="text-charcoal-500">{a.summary}</div>
                </div>
                <div className="text-right text-[11px] text-charcoal-400">
                  {a.actor} ({a.module}) · {formatDateTime(a.timestamp)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
