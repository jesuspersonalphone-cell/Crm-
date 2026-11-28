import { z } from 'zod';

// Meeting Summary Schema (R.I.S.E. Framework)
export const meetingSummarySchema = z.object({
  bullets: z.array(z.string()).length(3),
  rise: z.object({
    rapport: z.string().nullable(),
    identify: z.string().nullable(),
    solidify: z.string().nullable(),
    evaluate: z.string().nullable(),
  }),
  nextSteps: z.array(
    z.object({
      action: z.string(),
      owner: z.string(),
      dueDate: z.string().nullable(),
    })
  ),
  objections: z.array(z.string()),
  decisions: z.array(z.string()),
  commitments: z.object({
    customer: z.array(
      z.object({
        description: z.string(),
        owner: z.string(),
        dueDate: z.string().nullable(),
        status: z.string(),
      })
    ),
    rep: z.array(
      z.object({
        description: z.string(),
        owner: z.string(),
        dueDate: z.string().nullable(),
        status: z.string(),
      })
    ),
  }),
});

// Follow-Up Email Schema
export const followUpEmailSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
});

// Account Brief Schema
export const accountBriefSchema = z.object({
  companyOverview: z.object({
    description: z.string().nullable(),
    industry: z.string().nullable(),
    companySize: z.string().nullable(),
    context: z.string().nullable(),
  }),
  stakeholders: z.array(
    z.object({
      name: z.string(),
      role: z.string().nullable(),
      relationship: z.string().nullable(),
      notes: z.string().nullable(),
      integrity: z.enum(['confirmed', 'inferred', 'unavailable']),
    })
  ),
  dealStage: z.object({
    stage: z.string().nullable(),
    value: z.number().nullable(),
    closeDate: z.string().nullable(),
    forecastCategory: z.string().nullable(),
  }),
  recentActivity: z.array(
    z.object({
      type: z.string(),
      date: z.string(),
      outcome: z.string().nullable(),
    })
  ),
  openRisks: z.array(
    z.object({
      description: z.string(),
      severity: z.enum(['low', 'medium', 'high']),
      integrity: z.enum(['confirmed', 'inferred', 'unavailable']),
    })
  ),
});

// Leadership Recap Schema
export const leadershipRecapSchema = z.object({
  metrics: z.object({
    callsCompleted: z.number(),
    meetingsBooked: z.number(),
    meetingsCompleted: z.number(),
    opportunitiesCreated: z.number(),
    pipelineCreated: z.number(),
    targetAttainment: z.number(),
  }),
  narrative: z.string().max(500),
});

// Call Disposition Schema
export const callDispositionSchema = z.object({
  disposition: z.string().min(1),
  outcome: z.string().optional(),
  notes: z.string().optional(),
  followUpRequired: z.boolean(),
  nextStep: z
    .object({
      action: z.string(),
      owner: z.string(),
      dueDate: z.string().nullable(),
    })
    .optional(),
});

// Integration Schema
export const integrationSchema = z.object({
  provider: z.string(),
  status: z.enum(['connected', 'syncing', 'degraded', 'error', 'disconnected']),
  connectedAccount: z.string().optional(),
  scopes: z.array(z.string()),
  lastSyncAt: z.string().optional(),
  syncHealth: z.enum(['healthy', 'warning', 'error']),
  error: z.string().optional(),
});

// Normalized Pipeline Data Schema (camelCase aligned with Opportunity interface)
export const pipelineDataSchema = z.array(
  z.object({
    dealId: z.string(),
    account: z.string(),
    owner: z.string(),
    stage: z.string(),
    value: z.number(),
    closeDate: z.string(),
    forecastCategory: z.string(),
    lastActivityDate: z.string(),
    createdDate: z.string(),
    movement: z.string().optional(),
    risk: z.string().optional(),
  })
);

// Sales Interaction Record Schema
export const salesInteractionSchema = z
  .object({
    interactionCount: z.number().int().nonnegative(),
    interactionNotes: z.string(),
    campaign: z.string().nullable().optional(),
    dateTime: z.string().datetime(),
    companyName: z.string().min(1),
    contactName: z.string().min(1),
    isOwner: z.boolean().nullable().optional(),
    painPoint: z.string().nullable().optional(),
    contactRole: z.string().nullable().optional(),
    industry: z.string().nullable().optional(),
    typeOfService: z.string().nullable().optional(),
    serviceCalls: z.number().nullable().optional(),
    headcount: z.number().nullable().optional(),
    location: z.string().nullable().optional(),
    internalCommunicationChannel: z.string().nullable().optional(),
    activelyHiring: z.boolean().nullable().optional(),
    hiringProcess: z.string().nullable().optional(),
    pointOfInterest: z.string().nullable().optional(),
    serviceProvider: z.string().nullable().optional(),
    system: z.string().nullable().optional(),
    verifiedBy: z.string().nullable().optional(),
    lastContact: z.string().datetime().nullable().optional(),
    stepsTaken: z.array(z.string()).nullable().optional(),
    outcome: z.string().min(1),
    phone: z.string().nullable().optional(),
    email: z.string().email().nullable().optional(),
  })
  .refine((data) => Boolean(data.phone || data.email), {
    message: 'Either a valid phone number or email address is required.',
  });

// Export Request Schema
export const exportRequestSchema = z.object({
  format: z.enum(['markdown', 'json', 'csv', 'pdf']),
  data: z.any(),
  metadata: z
    .object({
      module: z.string(),
      generatedAt: z.string(),
      userId: z.string(),
    })
    .optional(),
});

// Audit Log Schema
export const auditLogSchema = z.object({
  userId: z.string(),
  action: z.string(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type AccountBriefOutput = z.infer<typeof accountBriefSchema>;
export type LeadershipRecapOutput = z.infer<typeof leadershipRecapSchema>;
export type FollowUpEmailOutput = z.infer<typeof followUpEmailSchema>;
