import { expect, test, type Page } from '@playwright/test';

const apiBase = 'http://127.0.0.1:4000/api/v1';
const password = 'PortIQ-E2E-Workflow-Password-2026';

async function register(page: Page, displayName: string, email: string) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await page.getByRole('button', { name: 'Create an account' }).click();
  const responsePromise = page.waitForResponse((response) =>
    response.url().endsWith('/auth/register') && response.request().method() === 'POST',
  );
  await page.getByLabel('Full name').fill(displayName);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(201);
  const payload = await response.json() as { data: { accessToken: string } };
  await expect(page.getByRole('heading', { name: 'Organizations' })).toBeVisible();
  return payload.data.accessToken;
}

test('multiple users can accept organization access without crossing tenant boundaries', async ({ browser, request }) => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ownerEmail = `portiq-owner-${suffix}@example.test`;
  const memberEmail = `portiq-member-${suffix}@example.test`;
  const outsiderEmail = `portiq-outsider-${suffix}@example.test`;
  const organizationName = `PortIQ E2E ${suffix}`;
  const organizationSlug = `portiq-e2e-${suffix}`;

  const ownerContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();
  const ownerToken = await register(ownerPage, 'PortIQ E2E Owner', ownerEmail);

  const organizationResponsePromise = ownerPage.waitForResponse((response) =>
    response.url().endsWith('/organizations') && response.request().method() === 'POST',
  );
  await ownerPage.getByLabel('Organization name').fill(organizationName);
  await ownerPage.getByLabel('Unique workspace slug').fill(organizationSlug);
  await ownerPage.getByRole('button', { name: 'Create workspace' }).click();
  const organizationResponse = await organizationResponsePromise;
  expect(organizationResponse.status()).toBe(201);
  const organizationPayload = await organizationResponse.json() as {
    data: { organization: { id: string } };
  };
  const organizationId = organizationPayload.data.organization.id;
  await expect(ownerPage.getByText(organizationName)).toBeVisible();

  const memberContext = await browser.newContext();
  const memberPage = await memberContext.newPage();
  const memberToken = await register(memberPage, 'PortIQ E2E Member', memberEmail);

  const invite = await request.post(`${apiBase}/organizations/${organizationId}/invitations`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: { email: memberEmail, role: 'viewer' },
  });
  expect(invite.status()).toBe(201);

  await memberPage.reload();
  await expect(memberPage.getByRole('heading', { name: 'Organization invitations' })).toBeVisible();
  await memberPage.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(memberPage.getByText('Invitation accepted. Your workspace is ready.')).toBeVisible();
  await memberPage.getByRole('button', { name: 'Open workspace' }).click();
  await expect(memberPage.getByRole('heading', { name: /Port operations/ })).toBeVisible();

  const outsiderContext = await browser.newContext();
  const outsiderPage = await outsiderContext.newPage();
  const outsiderToken = await register(outsiderPage, 'PortIQ E2E Outsider', outsiderEmail);
  const forbidden = await request.get(`${apiBase}/organizations/${organizationId}`, {
    headers: { Authorization: `Bearer ${outsiderToken}` },
  });
  expect(forbidden.status()).toBe(404);
  await expect(outsiderPage.getByText('No organization memberships yet.')).toBeVisible();

  await Promise.all([ownerContext.close(), memberContext.close(), outsiderContext.close()]);
  expect(memberToken).toBeTruthy();
});


test('all organization roles can accept invitations and see the assigned role in their workspace', async ({ browser, request }) => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ownerContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();
  const ownerToken = await register(ownerPage, 'PortIQ Role Matrix Owner', `portiq-role-owner-${suffix}@example.test`);
  const createResponse = await ownerPage.request.post(`${apiBase}/organizations`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: { name: `PortIQ Role Matrix ${suffix}`, slug: `portiq-role-matrix-${suffix}` },
  });
  expect(createResponse.status()).toBe(201);
  const organizationId = (await createResponse.json() as { data: { organization: { id: string } } }).data.organization.id;

  for (const role of ['admin', 'operations_manager', 'dispatcher', 'viewer'] as const) {
    const email = `portiq-role-${role}-${suffix}@example.test`;
    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    await register(memberPage, `PortIQ ${role}`, email);
    const invitation = await request.post(`${apiBase}/organizations/${organizationId}/invitations`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
      data: { email, role },
    });
    expect(invitation.status()).toBe(201);
    await memberPage.reload();
    await expect(memberPage.getByRole('heading', { name: 'Organization invitations' })).toBeVisible();
    await memberPage.getByRole('button', { name: 'Accept invitation' }).click();
    await expect(memberPage.locator('.role-pill')).toHaveText(role.replaceAll('_', ' '));
    await memberContext.close();
  }

  await ownerContext.close();
});
