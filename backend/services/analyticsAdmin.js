/**
 * GA4 Analytics Admin API Service
 * Uses direct HTTP fetch via the OAuth2 client so we get full error bodies
 * from GA4 — the googleapis wrapper swallows detailed error messages.
 */
const { google } = require('googleapis');

const BASE = 'https://analyticsadmin.googleapis.com/v1alpha';

class AnalyticsAdminService {
  constructor(oauth2Client) {
    this.auth = oauth2Client;
  }

  // ─── Internal HTTP helper ──────────────────────────────────────────────────

  /**
   * Make an authenticated request using the OAuth2 client's internal fetcher.
   * This gives us the raw GA4 response body on errors instead of a generic message.
   */
  async _request(method, path, body = null) {
    // Ensure credentials are fresh — refreshIfNeeded handles expiry automatically
    await this.auth.getAccessToken(); // triggers refresh if token is expired
    const credentials = this.auth.credentials;
    const token = credentials.access_token;

    if (!token) {
      const err = new Error('No access token available — please re-authenticate');
      err.status = 401;
      throw err;
    }

    const url = `${BASE}${path}`;
    const opts = {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(url, opts);

    // DELETE returns 200 with empty body
    if (method === 'DELETE') {
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        const detail = json?.error?.message || `HTTP ${res.status}`;
        console.error(`[GA4 API Error] ${method} ${url}\nStatus: ${res.status}\nBody: ${JSON.stringify(json, null, 2)}`);
        const err = new Error(detail);
        err.status = res.status;
        err.ga4Response = json;
        throw err;
      }
      return {};
    }

    const json = await res.json();

    if (!res.ok) {
      const detail = json?.error?.message || JSON.stringify(json);
      console.error(`[GA4 API Error] ${method} ${url}\nStatus: ${res.status}\nBody: ${JSON.stringify(json, null, 2)}`);
      const err = new Error(detail);
      err.status = res.status;
      err.ga4Response = json;
      throw err;
    }

    return json;
  }

  // ─── Accounts ─────────────────────────────────────────────────────────────

  async listAccounts() {
    const data = await this._request('GET', '/accounts');
    return data.accounts || [];
  }

  async listProperties(accountId) {
    const data = await this._request(
      'GET',
      `/properties?filter=parent%3Aaccounts%2F${accountId}&pageSize=200`
    );
    return data.properties || [];
  }

  // ─── Channel Groups ────────────────────────────────────────────────────────

  async listChannelGroups(propertyId, pageToken = null) {
    let path = `/properties/${propertyId}/channelGroups?pageSize=50`;
    if (pageToken) path += `&pageToken=${encodeURIComponent(pageToken)}`;
    const data = await this._request('GET', path);
    return {
      channelGroups: data.channelGroups || [],
      nextPageToken: data.nextPageToken || null,
    };
  }

  async getAllChannelGroups(propertyId) {
    let allGroups = [];
    let pageToken = null;
    do {
      const { channelGroups, nextPageToken } = await this.listChannelGroups(propertyId, pageToken);
      allGroups = allGroups.concat(channelGroups);
      pageToken = nextPageToken;
    } while (pageToken);
    return allGroups;
  }

  async getChannelGroup(propertyId, channelGroupId) {
    return this._request('GET', `/properties/${propertyId}/channelGroups/${channelGroupId}`);
  }

  async createChannelGroup(propertyId, channelGroupData) {
    return this._request('POST', `/properties/${propertyId}/channelGroups`, channelGroupData);
  }

  async updateChannelGroup(propertyId, channelGroupId, channelGroupData) {
    // GA4 PATCH requires: properties/{propertyId}/channelGroups/{groupId}
    // updateMask tells GA4 which fields to update
    const path = `/properties/${propertyId}/channelGroups/${channelGroupId}?updateMask=displayName%2Cdescription%2CgroupingRule`;
    return this._request('PATCH', path, channelGroupData);
  }

  async deleteChannelGroup(propertyId, channelGroupId) {
    await this._request('DELETE', `/properties/${propertyId}/channelGroups/${channelGroupId}`);
    return { success: true };
  }
}

module.exports = AnalyticsAdminService;
