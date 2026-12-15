import assert from 'node:assert/strict';
import test from 'node:test';
import type { Contact } from '@/types';
import { generateAccountBrief } from './crm-generators';

const request = { accountName: 'Acme' };

test('account brief flags Do Not Call stakeholders as an email-only risk', () => {
  const contact: Contact = {
    id: 'contact-1',
    accountId: 'account-1',
    name: 'Alex Example',
    doNotCall: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const brief = generateAccountBrief(request, undefined, [contact], [], []);

  assert.ok(
    brief.openRisks.some(
      (risk) =>
        risk.description.includes('Do Not Call') &&
        risk.description.includes('email-only') &&
        risk.severity === 'medium' &&
        risk.integrity === 'confirmed'
    )
  );
});

test('account brief uses an unavailable stakeholder when there are no contacts', () => {
  const brief = generateAccountBrief(request, undefined, [], [], []);

  assert.equal(brief.stakeholders.length, 1);
  assert.equal(brief.stakeholders[0].integrity, 'unavailable');
  assert.equal(brief.stakeholders[0].name, 'Unmapped Economic Buyer');
});
