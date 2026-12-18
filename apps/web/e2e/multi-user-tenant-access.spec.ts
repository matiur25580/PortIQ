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


test('owners administer members and a second manager completes an independent cargo handover review', async ({ browser, request }) => {
  const suffix = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 7);
  const ownerEmail = 'portiq-m24-owner-' + suffix + '@example.test';
  const reviewerEmail = 'portiq-m24-reviewer-' + suffix + '@example.test';
  const viewerEmail = 'portiq-m24-viewer-' + suffix + '@example.test';

  const ownerContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();
  const ownerToken = await register(ownerPage, 'PortIQ M24 Owner', ownerEmail);
  const organizationName = 'PortIQ M24 ' + suffix;
  const createOrganizationResponse = ownerPage.waitForResponse((response) =>
    response.url().endsWith('/organizations') && response.request().method() === 'POST',
  );
  await ownerPage.getByLabel('Organization name').fill(organizationName);
  await ownerPage.getByLabel('Unique workspace slug').fill('portiq-m24-' + suffix);
  await ownerPage.getByRole('button', { name: 'Create workspace' }).click();
  const organizationResponse = await createOrganizationResponse;
  expect(organizationResponse.status()).toBe(201);
  const organizationId = (await organizationResponse.json() as { data: { organization: { id: string } } }).data.organization.id;

  const reviewerContext = await browser.newContext();
  const reviewerPage = await reviewerContext.newPage();
  const reviewerToken = await register(reviewerPage, 'PortIQ M24 Reviewer', reviewerEmail);
  const viewerContext = await browser.newContext();
  const viewerPage = await viewerContext.newPage();
  await register(viewerPage, 'PortIQ M24 Viewer', viewerEmail);

  await ownerPage.getByRole('button', { name: 'Open workspace' }).click();
  await ownerPage.getByRole('button', { name: 'Organization access' }).click();
  await ownerPage.getByLabel('Email address').fill(reviewerEmail);
  await ownerPage.getByLabel('Assigned role').selectOption('admin');
  await ownerPage.getByRole('button', { name: 'Create invitation' }).click();
  await expect(ownerPage.getByText('Invitation created.')).toBeVisible();

  await ownerPage.getByLabel('Email address').fill(viewerEmail);
  await ownerPage.getByLabel('Assigned role').selectOption('viewer');
  await ownerPage.getByRole('button', { name: 'Create invitation' }).click();
  await expect(ownerPage.locator('.organization-row').filter({ hasText: viewerEmail }).getByRole('button', { name: 'Cancel invite' })).toBeVisible();
  ownerPage.once('dialog', (dialog) => dialog.accept());
  await ownerPage.locator('.organization-row').filter({ hasText: viewerEmail }).getByRole('button', { name: 'Cancel invite' }).click();
  await expect(ownerPage.getByText('Invitation cancelled.')).toBeVisible();

  await ownerPage.getByLabel('Email address').fill(viewerEmail);
  await ownerPage.getByLabel('Assigned role').selectOption('viewer');
  await ownerPage.getByRole('button', { name: 'Create invitation' }).click();
  await expect(ownerPage.getByText('Invitation created.')).toBeVisible();
  await viewerPage.reload();
  await viewerPage.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(viewerPage.getByText('Invitation accepted. Your workspace is ready.')).toBeVisible();
  await ownerPage.getByRole('button', { name: 'Back to operations' }).click();
  await ownerPage.getByRole('button', { name: 'Organization access' }).click();
  await ownerPage.getByLabel('Role for ' + viewerEmail).selectOption('dispatcher');
  await ownerPage.getByRole('button', { name: 'Save role' }).last().click();
  await expect(ownerPage.getByText('Member role updated.')).toBeVisible();
  await ownerPage.once('dialog', (dialog) => dialog.accept());
  await ownerPage.locator('.organization-row').filter({ hasText: viewerEmail }).getByRole('button', { name: 'Suspend' }).click();
  await expect(ownerPage.getByText('Membership suspended.')).toBeVisible();

  await reviewerPage.reload();
  await expect(reviewerPage.getByRole('heading', { name: 'Organization invitations' })).toBeVisible();
  await reviewerPage.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(reviewerPage.getByText('Invitation accepted. Your workspace is ready.')).toBeVisible();
  await expect(reviewerPage.locator('.role-pill')).toHaveText('admin');

  const apiHeaders = { Authorization: 'Bearer ' + ownerToken };
  const cargoBase = apiBase + '/cargo/' + organizationId;
  const manifestResponse = await request.post(cargoBase + '/manifests', {
    headers: apiHeaders,
    data: {
      reference: 'M24-MANIFEST-' + suffix.slice(-8).toUpperCase(),
      shipper: 'Northstar Exporters', consignee: 'Harbour Importers',
      origin: 'Port Alpha', destination: 'Port Beta',
      cargoDescription: 'Packaged industrial components', packageCount: 10,
      grossWeightKg: 1200, containerIds: [],
    },
  });
  expect(manifestResponse.status()).toBe(201);
  const manifestId = (await manifestResponse.json() as { data: { item: { _id: string } } }).data.item._id;
  expect((await request.patch(cargoBase + '/manifests/' + manifestId + '/status', { headers: apiHeaders, data: { status: 'submitted' } })).status()).toBe(200);
  expect((await request.patch(cargoBase + '/manifests/' + manifestId + '/status', { headers: apiHeaders, data: { status: 'accepted' } })).status()).toBe(200);
  expect((await request.post(cargoBase + '/manifests/' + manifestId + '/inspections', {
    headers: apiHeaders,
    data: { result: 'pass', inspectionType: 'Package integrity review', findings: 'Packaging and seals passed inspection.', inspectedAt: new Date().toISOString() },
  })).status()).toBe(201);
  for (const [documentType, marker] of [['packing_list', 'a'], ['bill_of_lading', 'b']] as const) {
    const document = await request.post(cargoBase + '/manifests/' + manifestId + '/documents', {
      headers: apiHeaders,
      data: {
        documentType, fileName: documentType + '.pdf', mediaType: 'application/pdf',
        sizeBytes: 1024, sha256: marker.repeat(64), storageRef: 'vault/m24/' + suffix + '/' + documentType,
      },
    });
    expect(document.status()).toBe(201);
  }
  const release = await request.post(cargoBase + '/manifests/' + manifestId + '/release', {
    headers: apiHeaders,
    data: { releaseReference: 'M24-RELEASE-' + suffix.slice(-8).toUpperCase(), note: 'Release approved after passing inspection and document verification.' },
  });
  expect(release.status()).toBe(201);

  await ownerPage.getByRole('button', { name: 'Back to operations' }).click();
  await ownerPage.getByRole('button', { name: 'Delivery reconciliation' }).click();
  await ownerPage.getByLabel('Accepted manifest with active release').selectOption(manifestId);
  await ownerPage.getByLabel('Delivery reference').fill('M24-DELIVERY-' + suffix.slice(-8).toUpperCase());
  const scheduleResponse = ownerPage.waitForResponse((response) =>
    response.url().endsWith('/deliveries') && response.request().method() === 'POST',
  );
  await ownerPage.getByRole('button', { name: 'Schedule delivery' }).click();
  expect((await scheduleResponse).status()).toBe(201);
  await ownerPage.getByRole('button', { name: 'Open case' }).click();
  await ownerPage.getByLabel('Actual handover time').fill(new Date().toISOString().slice(0, 16));
  await ownerPage.getByLabel('Delivered package count').fill('8');
  await ownerPage.getByLabel('Recipient organization / consignee').fill('Harbour Importers');
  await ownerPage.getByLabel('Recipient role').fill('warehouse_manager');
  await ownerPage.getByLabel('Recipient reference').fill('M24-RECIPIENT-' + suffix.slice(-8));
  const handoverResponse = ownerPage.waitForResponse((response) =>
    response.url().includes('/handover') && response.request().method() === 'POST',
  );
  await ownerPage.getByRole('button', { name: 'Record final handover' }).click();
  expect((await handoverResponse).status()).toBe(201);
  await expect(ownerPage.getByText('partial', { exact: true })).toBeVisible();

  await reviewerPage.getByRole('button', { name: 'Open workspace' }).click();
  await reviewerPage.getByRole('button', { name: 'Delivery reconciliation' }).click();
  await reviewerPage.getByRole('button', { name: 'Open case' }).click();
  await expect(reviewerPage.getByRole('heading', { name: /M24-DELIVERY-/ })).toBeVisible();
  const reviewResponse = reviewerPage.waitForResponse((response) =>
    response.url().includes('/review') && response.request().method() === 'PATCH',
  );
  await reviewerPage.getByRole('button', { name: 'Accept reconciliation' }).click();
  expect((await reviewResponse).status()).toBe(200);
  await expect(reviewerPage.getByText('review accepted')).toBeVisible();

  const deliveryList = await request.get(cargoBase + '/deliveries?limit=20', { headers: { Authorization: 'Bearer ' + reviewerToken } });
  expect(deliveryList.status()).toBe(200);
  const deliveryItems = (await deliveryList.json() as { data: { items: Array<{ status: string; version: number }> } }).data.items;
  expect(deliveryItems[0]?.status).toBe('reconciled');
  expect(deliveryItems[0]?.version).toBe(3);

  await Promise.all([ownerContext.close(), reviewerContext.close(), viewerContext.close()]);
});
