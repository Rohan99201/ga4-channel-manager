/**
 * Channel Groups Routes
 * GET    /api/channel-groups/:propertyId             → list all channel groups
 * GET    /api/channel-groups/:propertyId/:groupId    → get single group
 * POST   /api/channel-groups/:propertyId             → create channel group
 * PATCH  /api/channel-groups/:propertyId/:groupId    → update channel group
 * DELETE /api/channel-groups/:propertyId/:groupId    → delete channel group
 * POST   /api/channel-groups/:propertyId/:groupId/copy → copy to same or other property
 * POST   /api/channel-groups/:propertyId/bulk-copy   → copy to multiple properties
 */
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const AnalyticsAdminService = require('../services/analyticsAdmin');
const router = express.Router();

router.use(requireAuth);

// ─── GA4 expression schema transformer ───────────────────────────────────────

/**
 * Confirmed valid fieldNames for GA4 Admin API ChannelGroup rules.
 * These use the eachScope* prefix format.
 */
const VALID_FIELD_NAMES = new Set([
  'eachScopeSource',
  'eachScopeMedium',
  'eachScopeCampaignName',
  'eachScopeCampaignId',
  'eachScopeDefaultChannelGroup',
  'eachScopeSourcePlatform',
  'eachScopeManualAdContent',
]);

// Remap any legacy/wrong variants → correct eachScope* names
const FIELD_NAME_REMAP = {
  // lowercase camelCase (previous attempts)
  source:               'eachScopeSource',
  medium:               'eachScopeMedium',
  campaignName:         'eachScopeCampaignName',
  campaignId:           'eachScopeCampaignId',
  defaultChannelGroup:  'eachScopeDefaultChannelGroup',
  sourcePlatform:       'eachScopeSourcePlatform',
  adGroupName:          'eachScopeManualAdContent',
  adTerm:               'eachScopeManualAdContent',
  // UPPERCASE (previous attempt)
  SOURCE:               'eachScopeSource',
  MEDIUM:               'eachScopeMedium',
  CAMPAIGN_NAME:        'eachScopeCampaignName',
  CAMPAIGN_ID:          'eachScopeCampaignId',
  SOURCE_PLATFORM:      'eachScopeSourcePlatform',
  DEFAULT_CHANNEL_GROUP:'eachScopeDefaultChannelGroup',
  // sessionX (original attempt)
  sessionSource:        'eachScopeSource',
  sessionMedium:        'eachScopeMedium',
  sessionCampaignName:  'eachScopeCampaignName',
  sessionCampaignId:    'eachScopeCampaignId',
  sessionSourcePlatform:'eachScopeSourcePlatform',
};

function sanitizeFieldName(fieldName) {
  if (!fieldName) return 'eachScopeSource';
  if (VALID_FIELD_NAMES.has(fieldName)) return fieldName;
  if (FIELD_NAME_REMAP[fieldName]) {
    console.warn(`[ChannelGroups] Remapping fieldName "${fieldName}" → "${FIELD_NAME_REMAP[fieldName]}"`);
    return FIELD_NAME_REMAP[fieldName];
  }
  console.warn(`[ChannelGroups] Unknown fieldName "${fieldName}" — passing through`);
  return fieldName;
}

/**
 * Build a single GA4-valid leaf filter node.
 */
function buildFilterLeaf(fieldName, matchType, value) {
  return {
    filter: {
      fieldName: sanitizeFieldName(fieldName),
      stringFilter: {
        matchType: matchType || 'EXACT',
        value: value || '',
      },
    },
  };
}

function buildInListLeaf(fieldName, values) {
  return {
    filter: {
      fieldName: sanitizeFieldName(fieldName),
      inListFilter: {
        values: Array.isArray(values) ? values : [values],
      },
    },
  };
}

/**
 * Extract all flat filter leaves from any expression shape the frontend sends.
 */
function extractFilterLeaves(expr) {
  if (!expr || typeof expr !== 'object') return [];

  const andList = expr.andGroup?.filterExpressions || expr.andGroup?.expressions || null;
  if (andList) return andList.flatMap(extractFilterLeaves);

  const orList = expr.orGroup?.filterExpressions || expr.orGroup?.expressions || null;
  if (orList) return orList.flatMap(extractFilterLeaves);

  if (expr.filter?.fieldName) {
    const f = expr.filter;
    if (f.stringFilter) return [buildFilterLeaf(f.fieldName, f.stringFilter.matchType, f.stringFilter.value)];
    if (f.inListFilter?.values) return [buildInListLeaf(f.fieldName, f.inListFilter.values)];
  }

  return [];
}

/**
 * GA4 requires strict 2-level nesting:
 *   andGroup → [ orGroup → [filter], orGroup → [filter], ... ]
 */
function normaliseExpression(expr) {
  if (!expr || typeof expr !== 'object') return null;
  const leaves = extractFilterLeaves(expr);
  if (leaves.length === 0) return null;
  return {
    andGroup: {
      filterExpressions: leaves.map((leaf) => ({
        orGroup: { filterExpressions: [leaf] },
      })),
    },
  };
}

function normaliseGroupingRules(rules) {
  if (!Array.isArray(rules)) return [];
  return rules
    .map((rule) => ({
      displayName: rule.displayName,
      expression: normaliseExpression(rule.expression),
    }))
    .filter((r) => r.displayName && r.expression);
}

// ─── Validation helpers ──────────────────────────────────────────────────────

function validateChannelGroup(body) {
  const errors = [];
  if (!body.displayName || body.displayName.trim().length === 0) errors.push('displayName is required');
  if (body.displayName && body.displayName.length > 255) errors.push('displayName must be under 255 characters');
  if (!body.groupingRule || !Array.isArray(body.groupingRule) || body.groupingRule.length === 0) {
    errors.push('groupingRule must be a non-empty array');
  }
  if (body.groupingRule) {
    body.groupingRule.forEach((rule, idx) => {
      if (!rule.displayName) errors.push(`groupingRule[${idx}].displayName is required`);
      if (!rule.expression) errors.push(`groupingRule[${idx}].expression is required`);
    });
  }
  return errors;
}

/**
 * Extract numeric group ID from either:
 *   - "13888133562"                               (plain ID)
 *   - "properties/494014341/channelGroups/13888133562"  (full resource name)
 */
function extractGroupId(raw) {
  if (!raw) return null;
  if (raw.includes('/')) return raw.split('/').pop();
  return raw;
}

// ─── Routes ─────────────────────────────────────────────────────────────────

// List channel groups — extracts the numeric ID from the resource name for easy use
router.get('/:propertyId', async (req, res, next) => {
  const { propertyId } = req.params;
  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    const channelGroups = await service.getAllChannelGroups(propertyId);

    // Normalise each group: add a plain `id` field extracted from the resource name
    const normalised = channelGroups.map((g) => ({
      ...g,
      id: g.name ? g.name.split('/').pop() : null,
    }));

    res.json({ channelGroups: normalised, total: normalised.length, propertyId });
  } catch (err) {
    next(err);
  }
});

// Get a single channel group
router.get('/:propertyId/:groupId', async (req, res, next) => {
  const { propertyId } = req.params;
  const groupId = extractGroupId(req.params.groupId);
  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    const channelGroup = await service.getChannelGroup(propertyId, groupId);
    res.json({ ...channelGroup, id: groupId });
  } catch (err) {
    next(err);
  }
});

// Create a channel group
router.post('/:propertyId', async (req, res, next) => {
  const { propertyId } = req.params;
  const errors = validateChannelGroup(req.body);
  if (errors.length > 0) return res.status(400).json({ error: 'Validation failed', details: errors });

  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    const payload = {
      displayName: req.body.displayName.trim(),
      description: req.body.description?.trim() || '',
      groupingRule: normaliseGroupingRules(req.body.groupingRule),
    };

    console.log('[ChannelGroups] Create payload:', JSON.stringify(payload, null, 2));
    const created = await service.createChannelGroup(propertyId, payload);
    console.log(`[ChannelGroups] Created "${payload.displayName}" on property ${propertyId}`);
    res.status(201).json({ ...created, id: created.name ? created.name.split('/').pop() : null });
  } catch (err) {
    console.error('[ChannelGroups] Create error:', err.message);
    return res.status(err.status || 400).json({ error: err.message, ga4Detail: err.ga4Response || null });
  }
});

// Update a channel group
// The GA4 Admin API requires the full resource name: properties/{propertyId}/channelGroups/{groupId}
router.patch('/:propertyId/:groupId', async (req, res, next) => {
  const { propertyId } = req.params;
  const groupId = extractGroupId(req.params.groupId);
  const errors = validateChannelGroup(req.body);
  if (errors.length > 0) return res.status(400).json({ error: 'Validation failed', details: errors });

  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    const payload = {
      // Include the full resource name in the body as required by GA4 PATCH
      name: `properties/${propertyId}/channelGroups/${groupId}`,
      displayName: req.body.displayName.trim(),
      description: req.body.description?.trim() || '',
      groupingRule: normaliseGroupingRules(req.body.groupingRule),
    };
    console.log('[ChannelGroups] Update payload:', JSON.stringify(payload, null, 2));
    const updated = await service.updateChannelGroup(propertyId, groupId, payload);
    console.log(`[ChannelGroups] Updated "${payload.displayName}" on property ${propertyId}`);
    res.json({ ...updated, id: groupId });
  } catch (err) {
    console.error('[ChannelGroups] Update error:', err.message);
    return res.status(err.status || 400).json({ error: err.message, ga4Detail: err.ga4Response || null });
  }
});

// Delete a channel group
router.delete('/:propertyId/:groupId', async (req, res, next) => {
  const { propertyId } = req.params;
  const groupId = extractGroupId(req.params.groupId);
  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    await service.deleteChannelGroup(propertyId, groupId);
    console.log(`[ChannelGroups] Deleted group ${groupId} from property ${propertyId}`);
    res.json({ success: true, message: 'Channel group deleted successfully' });
  } catch (err) {
    next(err);
  }
});

// Copy channel group to another property
router.post('/:propertyId/:groupId/copy', async (req, res, next) => {
  const { propertyId } = req.params;
  const groupId = extractGroupId(req.params.groupId);
  const { targetPropertyId, newName } = req.body;

  if (!targetPropertyId) return res.status(400).json({ error: 'targetPropertyId is required' });

  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    const source = await service.getChannelGroup(propertyId, groupId);
    const payload = {
      displayName: newName || `${source.displayName} (Copy)`,
      description: source.description || '',
      groupingRule: normaliseGroupingRules(source.groupingRule || []),
    };
    const created = await service.createChannelGroup(targetPropertyId, payload);
    console.log(`[ChannelGroups] Copied "${source.displayName}" to property ${targetPropertyId}`);
    res.status(201).json({ success: true, created, sourcePropertyId: propertyId, targetPropertyId });
  } catch (err) {
    next(err);
  }
});

// Bulk copy channel group to multiple properties
router.post('/:propertyId/:groupId/bulk-copy', async (req, res, next) => {
  const { propertyId } = req.params;
  const groupId = extractGroupId(req.params.groupId);
  const { targetPropertyIds, nameTemplate } = req.body;

  if (!targetPropertyIds || !Array.isArray(targetPropertyIds) || targetPropertyIds.length === 0) {
    return res.status(400).json({ error: 'targetPropertyIds must be a non-empty array' });
  }

  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    const source = await service.getChannelGroup(propertyId, groupId);

    const results = await Promise.allSettled(
      targetPropertyIds.map(async (targetId) => {
        const payload = {
          displayName: nameTemplate
            ? nameTemplate.replace('{original}', source.displayName)
            : `${source.displayName} (Copy)`,
          description: source.description || '',
          groupingRule: normaliseGroupingRules(source.groupingRule || []),
        };
        const created = await service.createChannelGroup(targetId, payload);
        return { propertyId: targetId, created };
      })
    );

    const summary = results.map((r, i) => ({
      propertyId: targetPropertyIds[i],
      status: r.status,
      data: r.status === 'fulfilled' ? r.value.created : null,
      error: r.status === 'rejected' ? r.reason?.message : null,
    }));

    const successCount = summary.filter((s) => s.status === 'fulfilled').length;
    console.log(`[ChannelGroups] Bulk copy: ${successCount}/${targetPropertyIds.length} succeeded`);
    res.json({ summary, successCount, failCount: targetPropertyIds.length - successCount });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
