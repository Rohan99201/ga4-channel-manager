import React, { useState, useEffect, useRef, useCallback } from 'react';
import { suggestionsApi } from '../utils/api';
import toast from 'react-hot-toast';

// ─── Constants ────────────────────────────────────────────────────────────────
// Confirmed valid fieldNames for GA4 Admin API ChannelGroup rules
const FIELD_OPTIONS = [
  { value: 'eachScopeSource',              label: 'Source' },
  { value: 'eachScopeMedium',              label: 'Medium' },
  { value: 'eachScopeCampaignName',        label: 'Campaign Name' },
  { value: 'eachScopeCampaignId',          label: 'Campaign ID' },
  { value: 'eachScopeDefaultChannelGroup', label: 'Default Channel Group' },
  { value: 'eachScopeSourcePlatform',      label: 'Source Platform' },
  { value: 'eachScopeManualAdContent',     label: 'Manual Ad Content' },
];

const MATCH_TYPES = [
  { value: 'EXACT',          label: 'equals' },
  { value: 'BEGINS_WITH',    label: 'begins with' },
  { value: 'ENDS_WITH',      label: 'ends with' },
  { value: 'CONTAINS',       label: 'contains' },
  { value: 'FULL_REGEXP',    label: 'matches regex' },
  { value: 'PARTIAL_REGEXP', label: 'contains regex' },
  { value: 'IN_LIST',        label: 'is one of (comma-separated)' },
];

// ─── Filter Condition ─────────────────────────────────────────────────────────
function FilterCondition({ condition, onChange, onRemove, isOnly }) {
  return (
    <div className="filter-condition">
      <select
        className="form-select"
        value={condition.fieldName}
        onChange={(e) => onChange({ ...condition, fieldName: e.target.value })}
      >
        {FIELD_OPTIONS.map((f) => (
          <option key={f.value} value={f.value}>{f.label}</option>
        ))}
      </select>

      <select
        className="form-select"
        value={condition.matchType}
        onChange={(e) => onChange({ ...condition, matchType: e.target.value })}
      >
        {MATCH_TYPES.map((m) => (
          <option key={m.value} value={m.value}>{m.label}</option>
        ))}
      </select>

      <input
        className="form-input"
        placeholder="Value (e.g. facebook, cpc)"
        value={condition.value}
        onChange={(e) => onChange({ ...condition, value: e.target.value })}
      />

      <button
        className="btn btn-ghost btn-icon btn-sm"
        onClick={onRemove}
        disabled={isOnly}
        title={isOnly ? 'At least one condition required' : 'Remove condition'}
        style={{ color: 'var(--accent-red)', opacity: isOnly ? 0.3 : 1 }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 6L6 18M6 6l12 12"/>
        </svg>
      </button>
    </div>
  );
}

/**
 * Converts a flat condition object { fieldName, matchType, value }
 * into the GA4 ChannelGroupFilterExpression leaf node shape:
 *   { filter: { fieldName, stringFilter: { matchType, value } } }
 */
function conditionToFilterExpr(cond) {
  // IN_LIST: split comma-separated values into an inListFilter
  if (cond.matchType === 'IN_LIST') {
    const values = cond.value.split(',').map((v) => v.trim()).filter(Boolean);
    return {
      filter: {
        fieldName: cond.fieldName,
        inListFilter: { values },
      },
    };
  }
  // Standard string filter
  return {
    filter: {
      fieldName: cond.fieldName,
      stringFilter: {
        matchType: cond.matchType,
        value: cond.value,
        // NOTE: caseSensitive is NOT valid in GA4 ChannelGroup StringFilter
      },
    },
  };
}

/**
 * Reads GA4 ChannelGroupFilterExpression and returns flat condition array.
 * Handles both andGroup.filterExpressions (API shape) and
 * andGroup.expressions (legacy frontend shape).
 */
function filterExprToConditions(expression) {
  if (!expression) return [{ fieldName: 'eachScopeSource', matchType: 'EXACT', value: '' }];

  // GA4 API returns: andGroup → [ orGroup → [ filter ], orGroup → [ filter ], ... ]
  // Must unwrap BOTH levels to reach the actual filter leaves.
  const andItems =
    expression.andGroup?.filterExpressions ||
    expression.andGroup?.expressions ||
    [];

  const conditions = [];

  for (const item of andItems) {
    // Each andGroup child is an orGroup wrapper — unwrap it
    const orItems =
      item.orGroup?.filterExpressions ||
      item.orGroup?.expressions ||
      (item.filter ? [item] : []);

    for (const leaf of orItems) {
      const f = leaf.filter;
      if (!f) continue;

      if (f.inListFilter?.values?.length) {
        conditions.push({
          fieldName: f.fieldName || 'eachScopeSource',
          matchType: 'IN_LIST',
          value: f.inListFilter.values.join(', '),
        });
      } else if (f.stringFilter) {
        conditions.push({
          fieldName: f.fieldName || 'eachScopeSource',
          matchType: f.stringFilter.matchType || 'EXACT',
          value: f.stringFilter.value || '',
        });
      }
    }
  }

  // Fallback: direct filter (shouldn't happen but be safe)
  if (conditions.length === 0 && expression.filter?.stringFilter) {
    const f = expression.filter;
    conditions.push({
      fieldName: f.fieldName || 'eachScopeSource',
      matchType: f.stringFilter.matchType || 'EXACT',
      value: f.stringFilter.value || '',
    });
  }

  return conditions.length > 0
    ? conditions
    : [{ fieldName: 'eachScopeSource', matchType: 'EXACT', value: '' }];
}

// ─── Rule Row ─────────────────────────────────────────────────────────────────
function RuleRow({ rule, index, onChange, onRemove, isOnly }) {
  // Always read conditions from filterExpressions (correct API shape)
  const conditions = filterExprToConditions(rule.expression);

  const buildExpression = (conds) => ({
    andGroup: {
      filterExpressions: conds.map(conditionToFilterExpr),
    },
  });

  const addCondition = () => {
    const newConds = [
      ...conditions,
      { fieldName: 'eachScopeSource', matchType: 'EXACT', value: '' },
    ];
    onChange({ ...rule, expression: buildExpression(newConds) });
  };

  const updateCondition = (condIdx, updated) => {
    const newConds = conditions.map((c, i) => (i === condIdx ? updated : c));
    onChange({ ...rule, expression: buildExpression(newConds) });
  };

  const removeCondition = (condIdx) => {
    const newConds = conditions.filter((_, i) => i !== condIdx);
    onChange({ ...rule, expression: buildExpression(newConds) });
  };

  return (
    <div className="rule-row">
      <div className="rule-row-header">
        <div className="rule-row-title">
          <span className="rule-row-num">{index + 1}</span>
          <input
            className="form-input"
            style={{ flex: 1, maxWidth: 240 }}
            placeholder="Channel name (e.g. Paid Social)"
            value={rule.displayName || ''}
            onChange={(e) => onChange({ ...rule, displayName: e.target.value })}
          />
        </div>

        <button
          className="btn btn-ghost btn-sm"
          onClick={onRemove}
          disabled={isOnly}
          style={{ color: 'var(--accent-red)' }}
          title="Remove rule"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>
          </svg>
          Remove
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {conditions.map((cond, ci) => (
          <React.Fragment key={ci}>
            {ci > 0 && (
              <div style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-muted)', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>
                AND
              </div>
            )}
            <FilterCondition
              condition={cond}
              onChange={(updated) => updateCondition(ci, updated)}
              onRemove={() => removeCondition(ci)}
              isOnly={conditions.length === 1}
            />
          </React.Fragment>
        ))}
      </div>

      <button className="add-condition-btn" onClick={addCondition}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 5v14M5 12h14"/>
        </svg>
        Add AND condition
      </button>
    </div>
  );
}

// ─── Suggestions Panel ────────────────────────────────────────────────────────
function SuggestionsPanel({ channelName, onApply }) {
  const [suggestions, setSuggestions] = useState(null);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (!channelName || channelName.length < 3) {
      setSuggestions(null);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await suggestionsApi.getSourceMedium(channelName);
        if (data.found) setSuggestions(data.suggestions);
        else setSuggestions(null);
      } catch {
        setSuggestions(null);
      } finally {
        setLoading(false);
      }
    }, 400);
  }, [channelName]);

  if (!channelName || channelName.length < 3) return null;
  if (loading) return (
    <div className="suggestions-panel">
      <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Looking up suggestions...</p>
    </div>
  );
  if (!suggestions) return null;

  const allSources = suggestions.flatMap((s) => s.sources || []).slice(0, 8);

  return (
    <div className="suggestions-panel">
      <div className="suggestions-title">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/>
        </svg>
        Smart suggestions for "{channelName}"
      </div>

      {suggestions[0]?.description && (
        <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 8 }}>
          {suggestions[0].description}
        </p>
      )}

      <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', minWidth: 120, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Source</span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', minWidth: 100, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Medium</span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Platform</span>
      </div>

      {allSources.map((s, i) => (
        <div
          key={i}
          className="suggestion-item"
          onClick={() => onApply(s)}
          title={`Click to add ${s.source} / ${s.medium} as a condition`}
        >
          <span className="suggestion-source">{s.source}</span>
          <span className="suggestion-medium">{s.medium}</span>
          <span className="suggestion-platform">{s.platform}</span>
          <span style={{ fontSize: 10, color: 'var(--accent-blue)' }}>+ Add</span>
        </div>
      ))}

      {suggestions[0]?.gaMatchingCriteria && (
        <div style={{ marginTop: 10, padding: '8px 10px', background: 'var(--bg-card)', borderRadius: 6, fontSize: 11 }}>
          <div style={{ color: 'var(--text-muted)', marginBottom: 4, fontWeight: 600 }}>GA4 Default Match Criteria:</div>
          {suggestions[0].gaMatchingCriteria.map((c, i) => (
            <div key={i} style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: 10, padding: '1px 0' }}>• {c}</div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Channel Group Form ──────────────────────────────────────────────────
export default function ChannelGroupForm({ initialData, onSubmit, onCancel, loading }) {
  const [displayName, setDisplayName] = useState(initialData?.displayName || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [rules, setRules] = useState(
    initialData?.groupingRule?.length > 0
      ? initialData.groupingRule
      : [
          {
            displayName: '',
            expression: {
              andGroup: {
                filterExpressions: [
                  { filter: { fieldName: 'eachScopeSource', stringFilter: { matchType: 'EXACT', value: '' } } },
                ],
              },
            },
          },
        ]
  );
  const [activeRuleIdx, setActiveRuleIdx] = useState(null);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const errs = {};
    if (!displayName.trim()) errs.displayName = 'Group name is required';
    if (rules.length === 0) errs.rules = 'At least one channel rule is required';
    rules.forEach((r, i) => {
      if (!r.displayName?.trim()) errs[`rule_${i}`] = `Rule ${i + 1} needs a channel name`;

      // Unwrap andGroup → orGroup → filter (GA4 API shape) to validate actual values
      const andItems = r.expression?.andGroup?.filterExpressions ||
                       r.expression?.andGroup?.expressions || [];
      let condIdx = 0;
      andItems.forEach((item) => {
        // Each item is either an orGroup wrapper or a direct filter
        const orItems = item.orGroup?.filterExpressions ||
                        item.orGroup?.expressions ||
                        (item.filter ? [item] : []);
        orItems.forEach((leaf) => {
          const f = leaf.filter;
          const val = f?.stringFilter?.value ?? f?.inListFilter?.values?.join('') ?? '';
          if (!val.trim()) {
            errs[`rule_${i}_cond_${condIdx}`] = `Rule ${i + 1}, condition ${condIdx + 1} needs a value`;
          }
          condIdx++;
        });
      });

      // If no conditions at all after unwrapping, flag the rule
      if (condIdx === 0) {
        errs[`rule_${i}_cond_0`] = `Rule ${i + 1} needs at least one condition`;
      }
    });
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) {
      toast.error('Please fix validation errors');
      return;
    }
    onSubmit({ displayName: displayName.trim(), description: description.trim(), groupingRule: rules });
  };

  const addRule = () => {
    setRules((r) => [
      ...r,
      {
        displayName: '',
        expression: {
          andGroup: {
            filterExpressions: [
              { filter: { fieldName: 'eachScopeSource', stringFilter: { matchType: 'EXACT', value: '' } } },
            ],
          },
        },
      },
    ]);
    setActiveRuleIdx(rules.length);
  };

  const applySuggestion = useCallback((suggestion, ruleIdx) => {
    setRules((prev) => {
      const updated = [...prev];
      const rule = { ...updated[ruleIdx] };
      const existing = rule.expression?.andGroup?.filterExpressions || [];
      rule.expression = {
        andGroup: {
          filterExpressions: [
            ...existing,
            { filter: { fieldName: 'eachScopeSource', stringFilter: { matchType: 'EXACT', value: suggestion.source } } },
            { filter: { fieldName: 'eachScopeMedium', stringFilter: { matchType: 'EXACT', value: suggestion.medium } } },
          ],
        },
      };
      updated[ruleIdx] = rule;
      return updated;
    });
    toast.success(`Added ${suggestion.source} / ${suggestion.medium}`);
  }, []);

  return (
    <div>
      {/* Group Info */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <span className="card-title">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
              <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
            </svg>
            Channel Group Details
          </span>
        </div>
        <div className="card-body">
          <div className="grid-2" style={{ gap: 16 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label form-label-required">Group Name</label>
              <input
                className="form-input"
                placeholder="e.g. Custom Traffic Sources"
                value={displayName}
                onChange={(e) => { setDisplayName(e.target.value); setErrors((e2) => ({ ...e2, displayName: null })); }}
              />
              {errors.displayName && <div className="form-error">{errors.displayName}</div>}
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Description (optional)</label>
              <input
                className="form-input"
                placeholder="What does this group track?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Rules Builder */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <span className="card-title">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18"/>
            </svg>
            Channel Rules
            <span className="badge badge-blue" style={{ marginLeft: 4 }}>{rules.length}</span>
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Rules are evaluated in order. First match wins.</span>
        </div>
        <div className="card-body">
          {errors.rules && <div className="form-error" style={{ marginBottom: 12 }}>{errors.rules}</div>}

          <div className="rule-builder">
            {rules.map((rule, idx) => (
              <div key={idx}>
                <div
                  style={{ cursor: 'pointer', marginBottom: 6, padding: '2px 0' }}
                  onClick={() => setActiveRuleIdx(activeRuleIdx === idx ? null : idx)}
                >
                  {activeRuleIdx !== idx ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'var(--bg-raised)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', cursor: 'pointer', transition: 'var(--transition)' }}
                      className="rule-collapsed"
                    >
                      <span className="rule-row-num">{idx + 1}</span>
                      <span style={{ flex: 1, fontWeight: 600, fontSize: 13, color: rule.displayName ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                        {rule.displayName || 'Unnamed Rule — click to expand'}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {(rule.expression?.andGroup?.filterExpressions || []).length} condition(s)
                      </span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--text-muted)' }}>
                        <path d="M6 9l6 6 6-6"/>
                      </svg>
                    </div>
                  ) : null}
                </div>

                {activeRuleIdx === idx && (
                  <>
                    <RuleRow
                      rule={rule}
                      index={idx}
                      onChange={(updated) => setRules((prev) => prev.map((r, i) => i === idx ? updated : r))}
                      onRemove={() => {
                        setRules((prev) => prev.filter((_, i) => i !== idx));
                        setActiveRuleIdx(null);
                      }}
                      isOnly={rules.length === 1}
                    />
                    <SuggestionsPanel
                      channelName={rule.displayName}
                      onApply={(suggestion) => applySuggestion(suggestion, idx)}
                    />
                  </>
                )}

                {errors[`rule_${idx}`] && (
                  <div className="form-error" style={{ paddingLeft: 4 }}>{errors[`rule_${idx}`]}</div>
                )}
              </div>
            ))}

            <button className="add-rule-btn" onClick={addRule}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14"/>
              </svg>
              Add Channel Rule
            </button>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>
          Cancel
        </button>
        <button className="btn btn-primary" onClick={handleSubmit} disabled={loading}>
          {loading ? (
            <>
              <span className="loading-spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
              Saving...
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
              </svg>
              {initialData ? 'Update Channel Group' : 'Create Channel Group'}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
