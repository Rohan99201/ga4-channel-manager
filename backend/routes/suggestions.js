/**
 * Suggestions Route
 * GET /api/suggestions/source-medium?channel=paid+social
 *   → returns recommended source/medium/utm combinations
 */
const express = require('express');
const router = express.Router();

/**
 * Comprehensive source/medium suggestions database
 * Based on GA4 default channel definitions:
 * https://support.google.com/analytics/answer/9756891
 */
const CHANNEL_SUGGESTIONS = {
  'paid social': {
    description: 'Traffic from paid ads on social media platforms',
    sources: [
      {
        source: 'facebook', medium: 'paid_social', example: 'utm_source=facebook&utm_medium=paid_social',
        platform: 'Meta / Facebook Ads',
      },
      {
        source: 'instagram', medium: 'paid_social', example: 'utm_source=instagram&utm_medium=paid_social',
        platform: 'Meta / Instagram Ads',
      },
      {
        source: 'linkedin', medium: 'paid_social', example: 'utm_source=linkedin&utm_medium=paid_social',
        platform: 'LinkedIn Campaign Manager',
      },
      {
        source: 'twitter', medium: 'paid_social', example: 'utm_source=twitter&utm_medium=paid_social',
        platform: 'X (Twitter) Ads',
      },
      {
        source: 'tiktok', medium: 'paid_social', example: 'utm_source=tiktok&utm_medium=paid_social',
        platform: 'TikTok Ads Manager',
      },
      {
        source: 'pinterest', medium: 'paid_social', example: 'utm_source=pinterest&utm_medium=paid_social',
        platform: 'Pinterest Ads',
      },
      {
        source: 'snapchat', medium: 'paid_social', example: 'utm_source=snapchat&utm_medium=paid_social',
        platform: 'Snapchat Ads',
      },
      {
        source: 'reddit', medium: 'paid_social', example: 'utm_source=reddit&utm_medium=paid_social',
        platform: 'Reddit Ads',
      },
      {
        source: 'quora', medium: 'paid_social', example: 'utm_source=quora&utm_medium=paid_social',
        platform: 'Quora Ads',
      },
    ],
    gaMatchingCriteria: [
      'medium matches regex: ^(paid.social|social.paid)$',
      'OR source in list of social networks + medium = cpc/ppc',
    ],
    recommendedFilterExpression: {
      orGroup: {
        filterExpressions: [
          { filter: { fieldName: 'sessionMedium', stringFilter: { matchType: 'FULL_REGEXP', value: '^(paid.social|social.paid)$' } } },
          { filter: { fieldName: 'sessionSource', stringFilter: { matchType: 'FULL_REGEXP', value: 'facebook|instagram|linkedin|twitter|tiktok|pinterest|snapchat|reddit' } } },
        ],
      },
    },
  },

  'organic social': {
    description: 'Non-paid traffic from social media platforms',
    sources: [
      { source: 'facebook', medium: 'social', platform: 'Facebook' },
      { source: 'instagram', medium: 'social', platform: 'Instagram' },
      { source: 'twitter', medium: 'social', platform: 'Twitter / X' },
      { source: 'linkedin', medium: 'social', platform: 'LinkedIn' },
      { source: 'pinterest', medium: 'social', platform: 'Pinterest' },
      { source: 'tiktok', medium: 'social', platform: 'TikTok' },
      { source: 'youtube', medium: 'social', platform: 'YouTube (social)' },
      { source: 'reddit', medium: 'social', platform: 'Reddit' },
    ],
    gaMatchingCriteria: ['medium matches: social, social-network, social-media, sm, social network'],
  },

  'paid search': {
    description: 'Traffic from paid search engine ads',
    sources: [
      { source: 'google', medium: 'cpc', platform: 'Google Ads Search' },
      { source: 'bing', medium: 'cpc', platform: 'Microsoft Ads' },
      { source: 'yahoo', medium: 'cpc', platform: 'Yahoo Ads' },
      { source: 'baidu', medium: 'cpc', platform: 'Baidu Ads' },
      { source: 'duckduckgo', medium: 'cpc', platform: 'DuckDuckGo Ads' },
      { source: 'yandex', medium: 'cpc', platform: 'Yandex Direct' },
      { source: 'naver', medium: 'cpc', platform: 'Naver Ads' },
    ],
    gaMatchingCriteria: [
      'medium matches: cpc, ppc, paidsearch, paid-search',
      'OR Source Platform = Google Ads AND ad network = Search/Partners',
    ],
  },

  'organic search': {
    description: 'Non-paid traffic from search engines',
    sources: [
      { source: 'google', medium: 'organic', platform: 'Google Search' },
      { source: 'bing', medium: 'organic', platform: 'Bing Search' },
      { source: 'yahoo', medium: 'organic', platform: 'Yahoo Search' },
      { source: 'duckduckgo', medium: 'organic', platform: 'DuckDuckGo' },
      { source: 'baidu', medium: 'organic', platform: 'Baidu' },
      { source: 'yandex', medium: 'organic', platform: 'Yandex' },
    ],
    gaMatchingCriteria: ['medium = organic'],
  },

  'email': {
    description: 'Traffic from email marketing campaigns',
    sources: [
      { source: 'newsletter', medium: 'email', platform: 'Newsletter' },
      { source: 'mailchimp', medium: 'email', platform: 'Mailchimp' },
      { source: 'klaviyo', medium: 'email', platform: 'Klaviyo' },
      { source: 'hubspot', medium: 'email', platform: 'HubSpot Email' },
      { source: 'salesforce', medium: 'email', platform: 'Salesforce Marketing Cloud' },
      { source: 'sendgrid', medium: 'email', platform: 'SendGrid' },
    ],
    gaMatchingCriteria: ['medium matches: email, e-mail, e_mail, newsletter'],
  },

  'display': {
    description: 'Traffic from display/banner advertising',
    sources: [
      { source: 'google', medium: 'display', platform: 'Google Display Network' },
      { source: 'dv360', medium: 'display', platform: 'Display & Video 360' },
      { source: 'criteo', medium: 'display', platform: 'Criteo' },
      { source: 'taboola', medium: 'display', platform: 'Taboola' },
      { source: 'outbrain', medium: 'display', platform: 'Outbrain' },
      { source: 'adroll', medium: 'display', platform: 'AdRoll' },
      { source: 'tradedesk', medium: 'display', platform: 'The Trade Desk' },
    ],
    gaMatchingCriteria: ['medium matches: display, cpm, banner'],
  },

  'paid video': {
    description: 'Traffic from paid video ads',
    sources: [
      { source: 'youtube', medium: 'paid_video', platform: 'YouTube Ads' },
      { source: 'tiktok', medium: 'paid_video', platform: 'TikTok Ads' },
      { source: 'vimeo', medium: 'paid_video', platform: 'Vimeo Ads' },
      { source: 'facebook', medium: 'video', platform: 'Facebook Video Ads' },
      { source: 'instagram', medium: 'video', platform: 'Instagram Video Ads' },
    ],
    gaMatchingCriteria: ['medium matches: paid_video, video_ad, preroll'],
  },

  'organic video': {
    description: 'Non-paid traffic from video platforms',
    sources: [
      { source: 'youtube', medium: 'organic', platform: 'YouTube' },
      { source: 'tiktok', medium: 'organic', platform: 'TikTok' },
      { source: 'vimeo', medium: 'organic', platform: 'Vimeo' },
      { source: 'twitch', medium: 'organic', platform: 'Twitch' },
    ],
    gaMatchingCriteria: ['medium = video, organic_video', 'source in video platforms list'],
  },

  'affiliates': {
    description: 'Traffic from affiliate marketing partners',
    sources: [
      { source: 'shareasale', medium: 'affiliate', platform: 'ShareASale' },
      { source: 'cj', medium: 'affiliate', platform: 'Commission Junction (CJ)' },
      { source: 'impact', medium: 'affiliate', platform: 'Impact.com' },
      { source: 'rakuten', medium: 'affiliate', platform: 'Rakuten Advertising' },
      { source: 'awin', medium: 'affiliate', platform: 'Awin' },
      { source: 'amazon', medium: 'affiliate', platform: 'Amazon Associates' },
    ],
    gaMatchingCriteria: ['medium matches: affiliate, affiliates'],
  },

  'referral': {
    description: 'Traffic from external links on other sites',
    sources: [
      { source: 'blog.example.com', medium: 'referral', platform: 'Partner Blog' },
      { source: 'news.example.com', medium: 'referral', platform: 'News Site' },
    ],
    gaMatchingCriteria: ['medium = referral', 'source is not a search engine or social network'],
  },

  'direct': {
    description: 'Direct traffic — no referral, no UTM, no campaign',
    sources: [
      { source: '(direct)', medium: '(none)', platform: 'Type-in / Bookmarks / Unknown' },
    ],
    gaMatchingCriteria: ['source = (direct) AND medium = (none) OR (not set)'],
  },

  'sms': {
    description: 'Traffic from SMS/text message campaigns',
    sources: [
      { source: 'sms', medium: 'sms', platform: 'SMS Campaign' },
      { source: 'attentive', medium: 'sms', platform: 'Attentive' },
      { source: 'klaviyo', medium: 'sms', platform: 'Klaviyo SMS' },
      { source: 'postscript', medium: 'sms', platform: 'Postscript' },
    ],
    gaMatchingCriteria: ['medium = sms OR source = sms'],
  },

  'cross-network': {
    description: 'Traffic from Performance Max, Demand Gen, Smart campaigns',
    sources: [
      { source: 'google', medium: 'pmax', platform: 'Google Performance Max' },
      { source: 'google', medium: 'demand_gen', platform: 'Google Demand Gen' },
    ],
    gaMatchingCriteria: ['Source Platform = Google Ads AND ad network = Cross-network'],
  },

  'audio': {
    description: 'Traffic from audio ads on podcast platforms',
    sources: [
      { source: 'spotify', medium: 'audio', platform: 'Spotify Ads' },
      { source: 'pandora', medium: 'audio', platform: 'Pandora Ads' },
      { source: 'iheartradio', medium: 'audio', platform: 'iHeartRadio Ads' },
    ],
    gaMatchingCriteria: ['Source Platform = DV360 AND creative format = Audio', 'OR medium = audio'],
  },

  'paid shopping': {
    description: 'Traffic from paid shopping/product ads',
    sources: [
      { source: 'google', medium: 'shopping', platform: 'Google Shopping' },
      { source: 'bing', medium: 'shopping', platform: 'Microsoft Shopping' },
      { source: 'amazon', medium: 'sponsored', platform: 'Amazon Sponsored Products' },
      { source: 'walmart', medium: 'sponsored', platform: 'Walmart Connect' },
    ],
    gaMatchingCriteria: ['Source Platform = Google Ads AND campaign type = Shopping'],
  },

  'organic shopping': {
    description: 'Non-paid traffic from shopping comparison sites',
    sources: [
      { source: 'google', medium: 'free_listings', platform: 'Google Free Listings' },
      { source: 'amazon', medium: 'organic', platform: 'Amazon Organic' },
      { source: 'ebay', medium: 'organic', platform: 'eBay Organic' },
    ],
    gaMatchingCriteria: ['Source Platform = Shopping Free Listings'],
  },

  'mobile push notifications': {
    description: 'Traffic from mobile push notification campaigns',
    sources: [
      { source: 'push', medium: 'push', platform: 'Mobile Push' },
      { source: 'onesignal', medium: 'push', platform: 'OneSignal' },
      { source: 'firebase', medium: 'push', platform: 'Firebase Cloud Messaging' },
    ],
    gaMatchingCriteria: ['medium matches: push, mobile_push, notification'],
  },
};

// Fuzzy matching — normalize input and find best matches
function findSuggestions(channelInput) {
  if (!channelInput) return null;

  const normalized = channelInput.toLowerCase().trim();

  // Exact match
  if (CHANNEL_SUGGESTIONS[normalized]) {
    return { channel: normalized, ...CHANNEL_SUGGESTIONS[normalized] };
  }

  // Partial/fuzzy match
  const keys = Object.keys(CHANNEL_SUGGESTIONS);
  const matches = keys.filter(
    (key) => key.includes(normalized) || normalized.includes(key) || normalized.includes(key.split(' ')[0])
  );

  if (matches.length === 0) {
    // Try word-by-word
    const words = normalized.split(/[\s_-]+/);
    const wordMatches = keys.filter((key) => words.some((w) => key.includes(w) && w.length > 2));
    if (wordMatches.length > 0) {
      return wordMatches.map((match) => ({ channel: match, ...CHANNEL_SUGGESTIONS[match] }));
    }
    return null;
  }

  if (matches.length === 1) {
    return { channel: matches[0], ...CHANNEL_SUGGESTIONS[matches[0]] };
  }

  return matches.map((match) => ({ channel: match, ...CHANNEL_SUGGESTIONS[match] }));
}

// GET /api/suggestions/source-medium?channel=paid+social
router.get('/source-medium', (req, res) => {
  const { channel } = req.query;

  if (!channel) {
    return res.status(400).json({
      error: 'channel query parameter is required',
      example: '/api/suggestions/source-medium?channel=paid+social',
    });
  }

  const result = findSuggestions(channel);

  if (!result) {
    return res.json({
      channel,
      found: false,
      message: 'No suggestions found for this channel name.',
      availableChannels: Object.keys(CHANNEL_SUGGESTIONS),
    });
  }

  res.json({
    query: channel,
    found: true,
    suggestions: Array.isArray(result) ? result : [result],
  });
});

// GET /api/suggestions/channels — return full list of known channels
router.get('/channels', (req, res) => {
  const channels = Object.keys(CHANNEL_SUGGESTIONS).map((key) => ({
    name: key,
    displayName: key.replace(/\b\w/g, (c) => c.toUpperCase()),
    description: CHANNEL_SUGGESTIONS[key].description,
    sourcesCount: CHANNEL_SUGGESTIONS[key].sources.length,
  }));
  res.json({ channels });
});

// GET /api/suggestions/filter-templates?channel=paid+social
// Returns a ready-made GA4 filter expression
router.get('/filter-templates', (req, res) => {
  const { channel } = req.query;
  if (!channel) return res.status(400).json({ error: 'channel is required' });

  const normalized = channel.toLowerCase().trim();
  const suggestion = CHANNEL_SUGGESTIONS[normalized];

  if (!suggestion) {
    return res.json({ found: false, message: 'No template for this channel.' });
  }

  // Build a GA4-compatible filter expression based on source/medium pairs
  const sourceValues = suggestion.sources.map((s) => s.source);
  const mediumValues = [...new Set(suggestion.sources.map((s) => s.medium))];

  const filterTemplate = {
    displayName: channel.replace(/\b\w/g, (c) => c.toUpperCase()),
    expression: {
      orGroup: {
        filterExpressions: [
          {
            andGroup: {
              filterExpressions: [
                {
                  filter: {
                    fieldName: 'sessionSource',
                    stringFilter: {
                      matchType: 'FULL_REGEXP',
                      value: sourceValues.join('|'),
                    },
                  },
                },
                {
                  filter: {
                    fieldName: 'sessionMedium',
                    stringFilter: {
                      matchType: 'FULL_REGEXP',
                      value: mediumValues.join('|'),
                    },
                  },
                },
              ],
            },
          },
        ],
      },
    },
  };

  res.json({ channel: normalized, filterTemplate });
});

module.exports = router;
