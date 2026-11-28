import {
  Account,
  Activity,
  BriefRequest,
  Contact,
  ExportFormat,
  FollowUpRequest,
  MeetingSummary,
  Opportunity,
  RecapRequest,
  SummarizeRequest,
} from '@/types';
import {
  AccountBriefOutput,
  accountBriefSchema,
  exportRequestSchema,
  FollowUpEmailOutput,
  followUpEmailSchema,
  LeadershipRecapOutput,
  leadershipRecapSchema,
  meetingSummarySchema,
} from '@/lib/schemas';
import { formatCurrency } from '@/lib/utils';

/**
 * Generates a Zod-validated R.I.S.E. framework summary from a meeting transcript.
 */
export function generateRiseMeetingSummary(req: SummarizeRequest): MeetingSummary {
  const lines = req.transcript
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const accountLabel = req.accountName?.trim() || 'Target Account';
  const repLabel = req.rep?.trim() || 'Aplus SDR';
  const baseDate = req.meetingDate
    ? new Date(req.meetingDate)
    : new Date('2026-11-21T12:00:00.000Z');
  const nextBusinessDate = new Date(baseDate.getTime() + 2 * 86400000)
    .toISOString()
    .slice(0, 10);

  const painLine =
    lines.find((l) =>
      /cost|miss|slow|manual|bottleneck|struggl|problem|issue|gap|capacity|churn|dip/i.test(
        l
      )
    ) || lines[1] || `Identified outbound pipeline consistency gaps at ${accountLabel}.`;

  const goalLine =
    lines.find((l) =>
      /target|goal|meet|week|month|book|expand|grow|hiring|walkthrough/i.test(l)
    ) || lines[lines.length - 1] || `Aligned on structured outbound qualification cadence.`;

  const objectionLine = lines.find((l) =>
    /concern|worried|tried|burn|protect|wait|approval|freeze|limit|budget/i.test(l)
  );

  const rawSummary: MeetingSummary = {
    bullets: [
      `${accountLabel} confirmed operational outbound constraints during discovery led by ${repLabel}.`,
      `Primary business driver: ${painLine.replace(/^[^:]+:\s*/, '').slice(0, 140)}`,
      `Target outcome & cadence: ${goalLine.replace(/^[^:]+:\s*/, '').slice(0, 140)}`,
    ],
    rise: {
      rapport: `Established operational alignment around ${accountLabel}'s active market territory and commercial team priorities.`,
      identify: painLine.replace(/^[^:]+:\s*/, ''),
      solidify: `Quantified cost of inaction in missed qualified buyer meetings and unworked target accounts.`,
      evaluate: goalLine.replace(/^[^:]+:\s*/, ''),
    },
    nextSteps: [
      {
        action: `Confirm target account suppression & ICP territory rules for ${accountLabel}`,
        owner: repLabel,
        dueDate: nextBusinessDate,
      },
      {
        action: 'Review scope proposal & calendar routing workflow with economic buyer',
        owner: `${accountLabel} Stakeholder`,
        dueDate: new Date(baseDate.getTime() + 4 * 86400000)
          .toISOString()
          .slice(0, 10),
      },
    ],
    objections: objectionLine
      ? [objectionLine.replace(/^[^:]+:\s*/, '')]
      : ['Standard governance validation around CRM sync & domain warm-up.'],
    decisions: [
      `Proceed with structured R.I.S.E. qualification notes synced directly to CRM.`,
    ],
    commitments: {
      customer: [
        {
          description: `Share exclusion accounts & priority metro ZIP list for ${accountLabel}`,
          owner: `${accountLabel} Lead`,
          dueDate: nextBusinessDate,
          status: 'Pending',
        },
      ],
      rep: [
        {
          description: `Deliver tailored outbound cadence brief & sample KPI scorecard`,
          owner: repLabel,
          dueDate: nextBusinessDate,
          status: 'In Progress',
        },
      ],
    },
  };

  return meetingSummarySchema.parse(rawSummary);
}

/**
 * Generates a Zod-validated Follow-Up email tailored to recipient, context, and tone.
 */
export function generateFollowUpEmail(req: FollowUpRequest): FollowUpEmailOutput {
  const recipient = req.recipientName?.trim() || 'there';
  const company = req.recipientCompany?.trim() || 'your team';
  const sender = req.senderName?.trim() || 'Jesus Valenzuela';
  const contextSnippet = req.context.trim();

  let subject = `Next steps for ${company} outbound pipeline`;
  let opener = `Hi ${recipient},`;
  let closing = `Best regards,\n${sender}\nAplus Global Outbound`;

  if (req.tone === 'executive') {
    subject = `${company} x Aplus: Pipeline Capacity Summary & Next Steps`;
    opener = `${recipient} — thank you for the focused discussion today.`;
    closing = `Regards,\n${sender}\nAplus Global Outbound`;
  } else if (req.tone === 'warm') {
    subject = `Great connecting today — ${company} follow-up`;
    opener = `Hi ${recipient},\n\nReally enjoyed our conversation earlier about where ${company} is headed this quarter.`;
    closing = `Talk soon,\n${sender}\nAplus Global Outbound`;
  } else {
    opener = `Hi ${recipient},\n\nThank you for walking me through ${company}'s current outbound workflow and capacity goals.`;
  }

  const body = `${opener}

Key takeaways from our conversation:
- Focus Area: ${contextSnippet}
- Proposed Path: Dedicated B2B SDR appointment setting with verified decision-maker targeting and R.I.S.E. discovery notes synced directly into your CRM.

Recommended Next Step:
Let's confirm your target territory exclusions and lock a 15-minute scope review this week so your estimators/AEs only spend time on qualified buyer conversations.

${closing}`;

  return followUpEmailSchema.parse({ subject, body });
}

/**
 * Synthesizes a structured Account Brief validated by accountBriefSchema.
 */
export function generateAccountBrief(
  req: BriefRequest,
  account: Account | undefined,
  contacts: Contact[],
  opportunities: Opportunity[],
  activities: Activity[]
): AccountBriefOutput {
  const primaryOpp = opportunities[0];
  const rawBrief: AccountBriefOutput = {
    companyOverview: {
      description:
        account?.overview ||
        req.notes ||
        `Target commercial account in outbound coverage for ${req.accountName}.`,
      industry: account?.industry ?? null,
      companySize:
        account?.companySize ??
        (account?.headcount ? `${account.headcount} employees` : null),
      context:
        req.crmData ||
        (account?.location
          ? `Headquartered in ${account.location}. Verified active outbound target.`
          : 'CRM location enrichment pending.'),
    },
    stakeholders:
      contacts.length > 0
        ? contacts.map((c) => ({
            name: c.name,
            role: c.title || c.role || null,
            relationship: c.relationship || (c.isOwner ? 'Owner / Final Signer' : null),
            notes: c.notes || (c.doNotCall ? 'Marked Do Not Call — Email only.' : null),
            integrity: c.consentStatus ? 'confirmed' : 'inferred',
          }))
        : [
            {
              name: 'Unmapped Economic Buyer',
              role: 'VP Operations / Owner',
              relationship: 'Target Decision Maker',
              notes: 'Run prospect enrichment in Contacts view to verify direct dial.',
              integrity: 'unavailable',
            },
          ],
    dealStage: {
      stage: primaryOpp?.stage ?? null,
      value: primaryOpp?.value ?? null,
      closeDate: primaryOpp?.closeDate ?? null,
      forecastCategory: primaryOpp?.forecastCategory ?? null,
    },
    recentActivity: activities.slice(0, 5).map((a) => ({
      type: a.type,
      date: a.date,
      outcome: a.outcome || a.notes || null,
    })),
    openRisks: [
      ...(primaryOpp?.riskReason
        ? [
            {
              description: primaryOpp.riskReason,
              severity: 'high' as const,
              integrity: 'confirmed' as const,
            },
          ]
        : []),
      ...(contacts.some((c) => c.doNotCall)
        ? [
            {
              description:
                'At least one stakeholder is flagged Do Not Call; enforce email-only cadence.',
              severity: 'medium' as const,
              integrity: 'confirmed' as const,
            },
          ]
        : []),
      ...(contacts.length < 2
        ? [
            {
              description:
                'Single-threaded account coverage; identify a secondary operational evaluator.',
              severity: 'medium' as const,
              integrity: 'inferred' as const,
            },
          ]
        : []),
    ],
  };

  return accountBriefSchema.parse(rawBrief);
}

/**
 * Generates a Zod-validated Leadership Recap (narrative <= 500 chars).
 */
export function generateLeadershipRecap(req: RecapRequest): LeadershipRecapOutput {
  const callAttainment =
    req.targets.callTarget > 0
      ? (req.metrics.callsCompleted / req.targets.callTarget) * 100
      : 0;
  const meetingAttainment =
    req.targets.meetingTarget > 0
      ? (req.metrics.meetingsBooked / req.targets.meetingTarget) * 100
      : 0;
  const pipelineAttainment =
    req.targets.pipelineTarget > 0
      ? (req.metrics.pipelineCreated / req.targets.pipelineTarget) * 100
      : 0;

  const targetAttainment = Math.round(
    (callAttainment + meetingAttainment + pipelineAttainment) / 3
  );

  const narrativeRaw = `Team completed ${req.metrics.callsCompleted}/${req.targets.callTarget} outbound dials and booked ${req.metrics.meetingsBooked}/${req.targets.meetingTarget} qualified meetings (${req.metrics.meetingsCompleted} held). Created ${req.metrics.opportunitiesCreated} opportunities totaling ${formatCurrency(req.metrics.pipelineCreated)} in pipeline (${targetAttainment}% blended attainment). Priority focus: accelerate proposal conversion on late-stage commercial accounts.`;

  return leadershipRecapSchema.parse({
    metrics: {
      ...req.metrics,
      targetAttainment,
    },
    narrative: narrativeRaw.slice(0, 495),
  });
}

/**
 * Triggers a browser file download for validated CSV, JSON, or Markdown exports.
 */
export function downloadExportFile(
  filename: string,
  format: ExportFormat,
  content: string,
  moduleName: string,
  userId: string
): void {
  exportRequestSchema.parse({
    format,
    data: content,
    metadata: {
      module: moduleName,
      generatedAt: new Date().toISOString(),
      userId,
    },
  });

  const mimeMap: Record<ExportFormat, string> = {
    csv: 'text/csv;charset=utf-8;',
    json: 'application/json;charset=utf-8;',
    markdown: 'text/markdown;charset=utf-8;',
    pdf: 'text/plain;charset=utf-8;',
  };

  const blob = new Blob([content], { type: mimeMap[format] });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
