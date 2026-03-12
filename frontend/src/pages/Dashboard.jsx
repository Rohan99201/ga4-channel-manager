import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { accountsApi, channelGroupsApi } from '../utils/api';
import ChannelGroupForm from '../components/ChannelGroupForm';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getGroupId(name) {
  return name?.split('/').pop();
}

function getPropertyId(name) {
  return name?.split('/')[1];
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
function Sidebar({ user, activeView, onNavigate, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="40" height="40" rx="10" fill="url(#sg)"/>
            <path d="M9 29L20 11L31 29H9Z" fill="white" opacity="0.9"/>
            <circle cx="20" cy="23" r="4" fill="#fbbc04"/>
            <defs>
              <linearGradient id="sg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1a73e8"/>
                <stop offset="100%" stopColor="#4f46e5"/>
              </linearGradient>
            </defs>
          </svg>
          <div>
            <div className="sidebar-logo-text">GA4 Channels</div>
            <div className="sidebar-logo-sub">Manager</div>
          </div>
        </div>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-label">Navigation</div>
        {[
          { id: 'accounts', label: 'Accounts & Properties', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg> },
          { id: 'channel-groups', label: 'Channel Groups', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg> },
        ].map((item) => (
          <div
            key={item.id}
            className={`sidebar-item ${activeView === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            <span className="icon">{item.icon}</span>
            {item.label}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <div className="user-card">
          {user?.picture ? (
            <img src={user.picture} alt="" className="user-avatar" referrerPolicy="no-referrer" />
          ) : (
            <div className="user-avatar-placeholder">
              {user?.name?.[0]?.toUpperCase() || '?'}
            </div>
          )}
          <div className="user-info">
            <div className="user-name">{user?.name || 'User'}</div>
            <div className="user-email">{user?.email || ''}</div>
          </div>
        </div>
        <button
          className="btn btn-ghost btn-sm w-full"
          style={{ marginTop: 8, justifyContent: 'flex-start', gap: 8 }}
          onClick={onLogout}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>
          </svg>
          Sign Out
        </button>
      </div>
    </aside>
  );
}

// ─── Delete Confirm Modal ─────────────────────────────────────────────────────
function DeleteModal({ group, onConfirm, onCancel, loading }) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-title" style={{ color: 'var(--accent-red)' }}>Delete Channel Group</div>
            <div className="modal-subtitle">This action cannot be undone</div>
          </div>
        </div>
        <div className="modal-body">
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Are you sure you want to delete <strong style={{ color: 'var(--text-primary)' }}>"{group?.displayName}"</strong>?
            This will permanently remove it from GA4 and cannot be recovered.
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>Cancel</button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={loading}>
            {loading ? <><span className="loading-spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Deleting...</> : 'Delete Group'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Copy Modal ───────────────────────────────────────────────────────────────
function CopyModal({ group, properties, currentPropertyId, onConfirm, onCancel, loading }) {
  const [targetPropertyId, setTargetPropertyId] = useState(currentPropertyId);
  const [newName, setNewName] = useState(`${group?.displayName} (Copy)`);
  const [mode, setMode] = useState('single');
  const [selectedIds, setSelectedIds] = useState([]);

  const toggleId = (id) => {
    setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const handleConfirm = () => {
    if (mode === 'single') {
      onConfirm({ mode: 'single', targetPropertyId, newName });
    } else {
      onConfirm({ mode: 'bulk', targetPropertyIds: selectedIds, nameTemplate: newName });
    }
  };

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-title">Copy Channel Group</div>
            <div className="modal-subtitle">Copy "{group?.displayName}" to another property</div>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onCancel}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div className="modal-body">
          <div className="tab-bar" style={{ marginBottom: 16 }}>
            <div className={`tab-item ${mode === 'single' ? 'active' : ''}`} onClick={() => setMode('single')}>Single Property</div>
            <div className={`tab-item ${mode === 'bulk' ? 'active' : ''}`} onClick={() => setMode('bulk')}>Bulk Copy</div>
          </div>

          <div className="form-group">
            <label className="form-label form-label-required">New Group Name</label>
            <input className="form-input" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>

          {mode === 'single' ? (
            <div className="form-group">
              <label className="form-label form-label-required">Target Property</label>
              <select className="form-select" value={targetPropertyId} onChange={(e) => setTargetPropertyId(e.target.value)}>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.id}) {p.id === currentPropertyId ? '← current' : ''}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label">Select Target Properties</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, padding: 8 }}>
                {properties.map((p) => (
                  <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', cursor: 'pointer', borderRadius: 6, background: selectedIds.includes(p.id) ? 'rgba(59,130,246,0.1)' : 'transparent', border: `1px solid ${selectedIds.includes(p.id) ? 'rgba(59,130,246,0.3)' : 'transparent'}`, transition: 'var(--transition)' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={() => toggleId(p.id)}
                      style={{ accentColor: 'var(--accent-blue)' }}
                    />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Property {p.id}</div>
                    </div>
                    {p.id === currentPropertyId && <span className="badge badge-blue" style={{ marginLeft: 'auto' }}>Current</span>}
                  </label>
                ))}
              </div>
              {selectedIds.length > 0 && (
                <div className="form-hint">{selectedIds.length} propert{selectedIds.length === 1 ? 'y' : 'ies'} selected</div>
              )}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={loading || (mode === 'bulk' && selectedIds.length === 0)}
          >
            {loading ? <><span className="loading-spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Copying...</> : (
              <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg> Copy Group</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Channel Group Card ───────────────────────────────────────────────────────
function ChannelGroupCard({ group, onEdit, onDelete, onCopy }) {
  const groupId = getGroupId(group.name);
  const rules = group.groupingRule || [];

  return (
    <div className="channel-group-card">
      <div className="channel-group-header">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="channel-group-title">{group.displayName}</div>
          {group.description && <div className="channel-group-desc">{group.description}</div>}
          <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge-blue">{rules.length} rule{rules.length !== 1 ? 's' : ''}</span>
            {group.systemDefined && <span className="badge badge-yellow">System Default</span>}
          </div>
        </div>
        <div className="channel-group-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => onCopy(group)} title="Copy to another property">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
            </svg>
            Copy
          </button>
          {!group.systemDefined && (
            <>
              <button className="btn btn-secondary btn-sm" onClick={() => onEdit(group)} title="Edit group">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
                Edit
              </button>
              <button className="btn btn-danger btn-sm" onClick={() => onDelete(group)} title="Delete group">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      {rules.length > 0 && (
        <div className="channel-group-rules">
          {rules.map((rule, i) => {
      // GA4 returns andGroup → [orGroup → [filter]] — must unwrap both levels
            const andItems = rule.expression?.andGroup?.filterExpressions ||
                             rule.expression?.andGroup?.expressions || [];
            const condSummary = andItems.flatMap((item) => {
              const orItems = item.orGroup?.filterExpressions ||
                              item.orGroup?.expressions ||
                              (item.filter ? [item] : []);
              return orItems.map((leaf) => {
                const f = leaf.filter;
                if (!f) return '';
                const fieldLabel = f.fieldName?.replace('eachScope', '') || f.fieldName || '';
                if (f.inListFilter?.values?.length) {
                  return `${fieldLabel} is one of [${f.inListFilter.values.join(', ')}]`;
                }
                if (f.stringFilter) {
                  const mt = f.stringFilter.matchType?.toLowerCase().replace('_', ' ') || '';
                  return `${fieldLabel} ${mt} "${f.stringFilter.value}"`;
                }
                return '';
              });
            }).filter(Boolean).join(' AND ');

            return (
              <div key={i} className="rule-chip">
                <span className="rule-row-num" style={{ minWidth: 20 }}>{i + 1}</span>
                <span className="rule-name">{rule.displayName || 'Unnamed'}</span>
                <span className="rule-filter" title={condSummary}>{condSummary || 'No conditions'}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="channel-group-footer">
        <span className="channel-group-meta">ID: {groupId}</span>
        <span className="channel-group-meta">Updated: {formatDate(group.updateTime)}</span>
      </div>
    </div>
  );
}

// ─── Accounts View ────────────────────────────────────────────────────────────
function AccountsView({ onSelectProperty }) {
  const [accounts, setAccounts] = useState([]);
  const [properties, setProperties] = useState({});
  const [expandedAccount, setExpandedAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingProps, setLoadingProps] = useState({});

  useEffect(() => {
    const load = async () => {
      try {
        const data = await accountsApi.listAccounts();
        setAccounts(data.accounts || []);
      } catch (err) {
        toast.error(err.error || 'Failed to load accounts');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const loadProperties = async (accountId) => {
    if (properties[accountId]) { setExpandedAccount(accountId); return; }
    setLoadingProps((p) => ({ ...p, [accountId]: true }));
    try {
      const data = await accountsApi.listProperties(accountId);
      setProperties((p) => ({ ...p, [accountId]: data.properties }));
      setExpandedAccount(accountId);
    } catch (err) {
      toast.error(err.error || 'Failed to load properties');
    } finally {
      setLoadingProps((p) => ({ ...p, [accountId]: false }));
    }
  };

  const toggleAccount = (accountId) => {
    if (expandedAccount === accountId) { setExpandedAccount(null); return; }
    loadProperties(accountId);
  };

  if (loading) {
    return (
      <div className="content">
        <div className="grid-auto">
          {[1,2,3].map((i) => <div key={i} className="skeleton skeleton-card" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="content">
      <div className="page-header">
        <div>
          <h1 className="page-title">Accounts & Properties</h1>
          <p className="page-subtitle">Select a property to manage its channel groups</p>
        </div>
        <span className="badge badge-blue" style={{ fontSize: 13, padding: '4px 12px' }}>
          {accounts.length} account{accounts.length !== 1 ? 's' : ''}
        </span>
      </div>

      {accounts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>
          </div>
          <div className="empty-title">No accounts found</div>
          <div className="empty-desc">Your Google account doesn't have access to any GA4 accounts yet.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {accounts.map((account) => (
            <div key={account.id} className="card">
              <div
                className="card-header"
                style={{ cursor: 'pointer' }}
                onClick={() => toggleAccount(account.id)}
              >
                <div className="card-title">
                  <div className="account-icon" style={{ width: 32, height: 32, fontSize: 13, marginBottom: 0, borderRadius: 8 }}>
                    {account.name?.[0]?.toUpperCase() || 'A'}
                  </div>
                  {account.name}
                  <span className="text-muted font-mono text-sm">#{account.id}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {loadingProps[account.id] && <span className="loading-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />}
                  {properties[account.id] && (
                    <span className="badge badge-gray">{properties[account.id].length} properties</span>
                  )}
                  <svg
                    width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    style={{ color: 'var(--text-muted)', transform: expandedAccount === account.id ? 'rotate(180deg)' : 'none', transition: 'var(--transition)' }}
                  >
                    <path d="M6 9l6 6 6-6"/>
                  </svg>
                </div>
              </div>

              {expandedAccount === account.id && properties[account.id] && (
                <div className="card-body" style={{ paddingTop: 12 }}>
                  <div className="grid-auto">
                    {properties[account.id].map((prop) => (
                      <div
                        key={prop.id}
                        className="account-card"
                        onClick={() => onSelectProperty(prop, account)}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
                          <div className="account-icon">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>
                            </svg>
                          </div>
                          <span className="badge badge-blue">{prop.propertyType?.replace('PROPERTY_TYPE_', '') || 'GA4'}</span>
                        </div>
                        <div className="account-name">{prop.name}</div>
                        <div className="account-id">Property {prop.id}</div>
                        {prop.timeZone && <div className="account-id" style={{ marginTop: 2 }}>{prop.timeZone}</div>}
                        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-accent)', fontSize: 12, fontWeight: 600 }}>
                          Manage Channel Groups
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M5 12h14M12 5l7 7-7 7"/>
                          </svg>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Channel Groups View ──────────────────────────────────────────────────────
function ChannelGroupsView({ property, account, allProperties, onBack }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // 'create' | 'edit' | 'delete' | 'copy'
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const data = await channelGroupsApi.list(property.id);
      setGroups(data.channelGroups || []);
    } catch (err) {
      toast.error(err.error || 'Failed to load channel groups');
    } finally {
      setLoading(false);
    }
  }, [property.id]);

  useEffect(() => { loadGroups(); }, [loadGroups]);

  const handleCreate = async (data) => {
    setSaving(true);
    try {
      await channelGroupsApi.create(property.id, data);
      toast.success('Channel group created successfully!');
      setModal(null);
      loadGroups();
    } catch (err) {
      toast.error(err.error || 'Failed to create channel group');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (data) => {
    setSaving(true);
    try {
      const groupId = getGroupId(selectedGroup.name);
      await channelGroupsApi.update(property.id, groupId, data);
      toast.success('Channel group updated successfully!');
      setModal(null);
      loadGroups();
    } catch (err) {
      toast.error(err.error || 'Failed to update channel group');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      const groupId = getGroupId(selectedGroup.name);
      await channelGroupsApi.delete(property.id, groupId);
      toast.success('Channel group deleted');
      setModal(null);
      setSelectedGroup(null);
      loadGroups();
    } catch (err) {
      toast.error(err.error || 'Failed to delete channel group');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async ({ mode, targetPropertyId, targetPropertyIds, newName }) => {
    setSaving(true);
    const groupId = getGroupId(selectedGroup.name);
    try {
      if (mode === 'single') {
        await channelGroupsApi.copy(property.id, groupId, targetPropertyId, newName);
        toast.success('Channel group copied successfully!');
      } else {
        const result = await channelGroupsApi.bulkCopy(property.id, groupId, targetPropertyIds, newName);
        toast.success(`Copied to ${result.successCount}/${targetPropertyIds.length} properties`);
        if (result.failCount > 0) toast.error(`Failed on ${result.failCount} properties`);
      }
      setModal(null);
      if (mode === 'single' && targetPropertyId === property.id) loadGroups();
    } catch (err) {
      toast.error(err.error || 'Copy failed');
    } finally {
      setSaving(false);
    }
  };

  const filteredGroups = groups.filter((g) =>
    !searchQuery || g.displayName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const customGroups = filteredGroups.filter((g) => !g.systemDefined);
  const systemGroups = filteredGroups.filter((g) => g.systemDefined);

  return (
    <div className="content">
      {/* Header */}
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={onBack} style={{ gap: 4 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 12H5M12 5l-7 7 7 7"/>
              </svg>
              Back
            </button>
            <span className="text-muted">·</span>
            <span className="text-muted text-sm">{account?.name}</span>
          </div>
          <h1 className="page-title">{property.name}</h1>
          <p className="page-subtitle font-mono" style={{ fontSize: 12 }}>Property {property.id} · {property.timeZone}</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setSelectedGroup(null); setModal('create'); }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          Create Channel Group
        </button>
      </div>

      {/* Stats */}
      <div className="stats-bar">
        <div className="stat-item"><div className="stat-value">{groups.length}</div><div className="stat-label">Total Groups</div></div>
        <div className="stat-item"><div className="stat-value">{customGroups.length}</div><div className="stat-label">Custom</div></div>
        <div className="stat-item"><div className="stat-value">{systemGroups.length}</div><div className="stat-label">System</div></div>
      </div>

      {/* Search */}
      <div style={{ position: 'relative', maxWidth: 360, marginBottom: 20 }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
        >
          <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
        </svg>
        <input
          className="form-input"
          style={{ paddingLeft: 34 }}
          placeholder="Search channel groups..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="grid-auto">
          {[1,2,3].map((i) => <div key={i} className="skeleton skeleton-card" />)}
        </div>
      ) : groups.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
              <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
            </svg>
          </div>
          <div className="empty-title">No channel groups yet</div>
          <div className="empty-desc">Create your first custom channel group to start classifying traffic sources for this property.</div>
          <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => setModal('create')}>
            Create Channel Group
          </button>
        </div>
      ) : (
        <>
          {customGroups.length > 0 && (
            <>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 }}>
                Custom Groups ({customGroups.length})
              </div>
              <div className="grid-auto" style={{ marginBottom: 24 }}>
                {customGroups.map((group) => (
                  <ChannelGroupCard
                    key={group.name}
                    group={group}
                    onEdit={(g) => { setSelectedGroup(g); setModal('edit'); }}
                    onDelete={(g) => { setSelectedGroup(g); setModal('delete'); }}
                    onCopy={(g) => { setSelectedGroup(g); setModal('copy'); }}
                  />
                ))}
              </div>
            </>
          )}

          {systemGroups.length > 0 && (
            <>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 }}>
                System Default Groups ({systemGroups.length}) — read-only
              </div>
              <div className="grid-auto">
                {systemGroups.map((group) => (
                  <ChannelGroupCard
                    key={group.name}
                    group={group}
                    onEdit={() => toast.error('System groups cannot be edited')}
                    onDelete={() => toast.error('System groups cannot be deleted')}
                    onCopy={(g) => { setSelectedGroup(g); setModal('copy'); }}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* Create/Edit Modal */}
      {(modal === 'create' || modal === 'edit') && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="modal-title">{modal === 'create' ? 'Create Channel Group' : 'Update Channel Group'}</div>
                <div className="modal-subtitle">Property: {property.name} ({property.id})</div>
              </div>
              <button className="btn btn-ghost btn-icon" onClick={() => setModal(null)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12"/>
                </svg>
              </button>
            </div>
            <div className="modal-body">
              <ChannelGroupForm
                initialData={modal === 'edit' ? selectedGroup : null}
                onSubmit={modal === 'create' ? handleCreate : handleUpdate}
                onCancel={() => setModal(null)}
                loading={saving}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {modal === 'delete' && selectedGroup && (
        <DeleteModal
          group={selectedGroup}
          onConfirm={handleDelete}
          onCancel={() => setModal(null)}
          loading={saving}
        />
      )}

      {/* Copy Modal */}
      {modal === 'copy' && selectedGroup && (
        <CopyModal
          group={selectedGroup}
          properties={allProperties}
          currentPropertyId={property.id}
          onConfirm={handleCopy}
          onCancel={() => setModal(null)}
          loading={saving}
        />
      )}
    </div>
  );
}

// ─── Dashboard Root ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user, logout } = useAuth();
  const [activeView, setActiveView] = useState('accounts');
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [allProperties, setAllProperties] = useState([]);

  const handleSelectProperty = useCallback((property, account) => {
    setSelectedProperty(property);
    setSelectedAccount(account);
    setActiveView('channel-groups');

    // Load all properties for copy modal (all accounts)
    accountsApi.listProperties(account.id)
      .then((data) => setAllProperties(data.properties || []))
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await logout();
  };

  return (
    <div className="layout">
      <Sidebar
        user={user}
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view === 'accounts') { setSelectedProperty(null); setSelectedAccount(null); }
        }}
        onLogout={handleLogout}
      />

      <div className="main">
        {activeView === 'accounts' && (
          <AccountsView onSelectProperty={handleSelectProperty} />
        )}

        {activeView === 'channel-groups' && selectedProperty ? (
          <ChannelGroupsView
            property={selectedProperty}
            account={selectedAccount}
            allProperties={allProperties}
            onBack={() => setActiveView('accounts')}
          />
        ) : activeView === 'channel-groups' && (
          <div className="content">
            <div className="empty-state">
              <div className="empty-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                  <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
                </svg>
              </div>
              <div className="empty-title">No property selected</div>
              <div className="empty-desc">Please go to Accounts & Properties and click a property to manage its channel groups.</div>
              <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => setActiveView('accounts')}>
                Browse Accounts
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
