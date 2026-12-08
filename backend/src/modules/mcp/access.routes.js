/** Owner-only, used by the admin panel: switch AI access, approve and remove connections. */
import { Router } from 'express';
import { z } from 'zod';
import { confirmPassword } from '../../middlewares/auth.js';
import { secretLimiter } from '../../middlewares/security.js';
import { ensureId, validate } from '../../middlewares/validate.js';
import { ApiError, notFound } from '../../utils/ApiError.js';
import { getMcpSettings, McpActivity, McpGrant } from './mcp.model.js';
import { decide, describeRequest, OAuthFailure, RESOURCE, revokeAll, revokeGrant } from './oauth.service.js';

const router = Router();
router.param('id', ensureId);

async function overview(admin) {
  const [settings, grants, activity] = await Promise.all([
    getMcpSettings(),
    // a password change ends older connections, so they are not listed
    McpGrant.find({ admin: admin._id, tokenVersion: admin.tokenVersion, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }),
    McpActivity.find().sort({ createdAt: -1 }).limit(50),
  ]);
  return {
    enabled: settings.enabled,
    readOnly: settings.readOnly,
    url: RESOURCE,
    connections: grants.map((grant) => ({
      id: grant.id,
      name: grant.clientName,
      redirectHost: grant.redirectHost,
      access: grant.access,
      connectedAt: grant.createdAt,
      lastUsedAt: grant.lastUsedAt,
    })),
    activity: activity.map((item) => ({
      id: item.id,
      app: item.clientName,
      tool: item.tool,
      detail: item.detail,
      ok: item.ok,
      at: item.createdAt,
    })),
  };
}

const respond = async (req, res) => res.json({ success: true, data: await overview(req.admin) });

router.get('/', respond);

router.patch(
  '/',
  validate(z.object({ enabled: z.boolean().optional(), readOnly: z.boolean().optional() })),
  async (req, res) => {
    const settings = await getMcpSettings();
    settings.set(req.body);
    await settings.save();
    await respond(req, res);
  },
);

router.delete('/connections', async (req, res) => {
  await revokeAll();
  await respond(req, res);
});

router.delete('/connections/:id', async (req, res) => {
  if (!(await McpGrant.exists({ _id: req.params.id }))) throw notFound('Connection');
  await revokeGrant(req.params.id);
  await respond(req, res);
});

const asApiError = (error) =>
  error instanceof OAuthFailure ? new ApiError(400, error.message, { code: 'AI_REQUEST' }) : error;

const assertEnabled = async () => {
  if (!(await getMcpSettings()).enabled) {
    throw new ApiError(403, 'Turn AI access on first', { code: 'AI_OFF' });
  }
};

router.get('/consent', async (req, res) => {
  await assertEnabled();
  try {
    res.json({ success: true, data: await describeRequest(req.query.request) });
  } catch (error) {
    throw asApiError(error);
  }
});

const decisionSchema = z.object({
  request: z.string().min(1).max(200),
  allow: z.boolean(),
  access: z.enum(['read', 'write']).default('read'),
  currentPassword: z.string().max(200).optional(),
});

router.post('/consent', secretLimiter, validate(decisionSchema), async (req, res) => {
  await assertEnabled();
  // an unattended, signed-in browser must not be enough to hand out access
  if (req.body.allow) await confirmPassword(req, res);
  try {
    const redirectUrl = await decide(req.body.request, req.admin, req.body);
    res.json({ success: true, data: { redirectUrl } });
  } catch (error) {
    throw asApiError(error);
  }
});

export default router;
