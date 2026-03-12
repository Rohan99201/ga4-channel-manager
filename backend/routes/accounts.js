/**
 * Accounts & Properties Routes
 * GET /api/accounts             → list GA4 accounts
 * GET /api/accounts/:id/properties → list properties for account
 */
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const AnalyticsAdminService = require('../services/analyticsAdmin');
const router = express.Router();

router.use(requireAuth);

// List all GA4 accounts the user has access to
router.get('/', async (req, res, next) => {
  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    const accounts = await service.listAccounts();

    const formatted = accounts.map((a) => ({
      id: a.name.split('/')[1], // "accounts/123456" -> "123456"
      name: a.displayName,
      resourceName: a.name,
      regionCode: a.regionCode,
      createTime: a.createTime,
      updateTime: a.updateTime,
    }));

    res.json({ accounts: formatted, total: formatted.length });
  } catch (err) {
    next(err);
  }
});

// List properties for a given account
router.get('/:accountId/properties', async (req, res, next) => {
  const { accountId } = req.params;
  try {
    const service = new AnalyticsAdminService(req.oauth2Client);
    const properties = await service.listProperties(accountId);

    const formatted = properties.map((p) => ({
      id: p.name.split('/')[1], // "properties/123" -> "123"
      name: p.displayName,
      resourceName: p.name,
      parent: p.parent,
      propertyType: p.propertyType,
      industryCategory: p.industryCategory,
      timeZone: p.timeZone,
      currencyCode: p.currencyCode,
      serviceLevel: p.serviceLevel,
      createTime: p.createTime,
      updateTime: p.updateTime,
    }));

    res.json({ properties: formatted, total: formatted.length, accountId });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
