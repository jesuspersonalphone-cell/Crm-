import {
  LeadStageKey,
  ObjectionScript,
  PlaybookIndustry,
  TalkTrackScript,
} from '@/types';

export const LEAD_STAGES: LeadStageKey[] = [
  'Cold Outreach',
  'Discovery',
  'Qualified',
  'Proposal',
  'Negotiation',
];

export const PLAYBOOK_INDUSTRIES: PlaybookIndustry[] = [
  'Commercial HVAC',
  'Fleet & Logistics',
  'Commercial Construction',
  'Wholesale Distribution',
  'Facility Maintenance',
  'Field Service SaaS',
  'General B2B',
];

export interface ScriptPersonalizationContext {
  contactName?: string;
  companyName?: string;
  location?: string;
  repName?: string;
  industry?: string;
}

export function resolvePlaybookIndustry(rawIndustry?: string): PlaybookIndustry {
  if (!rawIndustry) return 'General B2B';
  const normalized = rawIndustry.trim().toLowerCase();
  const matched = PLAYBOOK_INDUSTRIES.find(
    (ind) =>
      ind.toLowerCase() === normalized ||
      normalized.includes(ind.toLowerCase()) ||
      ind.toLowerCase().includes(normalized)
  );
  if (matched) return matched;
  if (normalized.includes('hvac') || normalized.includes('mechanical'))
    return 'Commercial HVAC';
  if (normalized.includes('fleet') || normalized.includes('logistics') || normalized.includes('freight'))
    return 'Fleet & Logistics';
  if (normalized.includes('roof') || normalized.includes('construct'))
    return 'Commercial Construction';
  if (normalized.includes('wholesale') || normalized.includes('supply') || normalized.includes('mro'))
    return 'Wholesale Distribution';
  if (normalized.includes('facility') || normalized.includes('maintenance'))
    return 'Facility Maintenance';
  if (normalized.includes('saas') || normalized.includes('telematics') || normalized.includes('software'))
    return 'Field Service SaaS';
  return 'General B2B';
}

export function resolveLeadStage(oppStage?: string): LeadStageKey {
  if (!oppStage) return 'Cold Outreach';
  const norm = oppStage.trim().toLowerCase();
  if (norm.includes('discovery')) return 'Discovery';
  if (norm.includes('qualified')) return 'Qualified';
  if (norm.includes('proposal')) return 'Proposal';
  if (norm.includes('negotiation')) return 'Negotiation';
  return 'Cold Outreach';
}

export function personalizeScript(
  template: string,
  ctx: ScriptPersonalizationContext
): string {
  const firstName = ctx.contactName?.trim().split(' ')[0] || 'there';
  const fullName = ctx.contactName?.trim() || 'there';
  const company = ctx.companyName?.trim() || 'your team';
  const location = ctx.location?.trim() || 'your region';
  const rep = ctx.repName?.trim() || 'Jesus';
  const industry = ctx.industry?.trim() || 'your industry';

  return template
    .replace(/\{firstName\}/g, firstName)
    .replace(/\{contactName\}/g, fullName)
    .replace(/\{companyName\}/g, company)
    .replace(/\{location\}/g, location)
    .replace(/\{repName\}/g, rep)
    .replace(/\{industry\}/g, industry);
}

export const BUILTIN_TALK_TRACKS: TalkTrackScript[] = [
  // ================= COMMERCIAL HVAC =================
  {
    id: 'tt-hvac-cold',
    industry: 'Commercial HVAC',
    stage: 'Cold Outreach',
    title: 'PM Contract & Estimator Capacity Opener',
    opener:
      'Hi {firstName}, this is {repName} with Aplus Global Outbound. I noticed {companyName} runs commercial HVAC & mechanical crews out of {location}—got 30 seconds to tell you why I called?',
    valueHook:
      'When we speak with commercial HVAC owners running ServiceTitan, their estimators are buried in reactive dispatch and only get 3–4 outbound calls out a day. We build dedicated outbound pods that book 10–12 commercial preventative-maintenance walkthroughs a month directly onto your estimators’ calendars.',
    discoveryQuestions: [
      'How are your estimators currently balancing reactive service bids versus proactive commercial PM outreach?',
      'Which property types around {location}—cold storage, retail, or medical—give you the highest margin PM renewals?',
      'If you had 8–12 extra commercial site walks a month, would your current tech bench handle the volume?',
    ],
    nextStepAsk:
      'Worth a 15-minute look Thursday morning to map your {location} territory exclusions and see if the math pencils out?',
  },
  {
    id: 'tt-hvac-discovery',
    industry: 'Commercial HVAC',
    stage: 'Discovery',
    title: 'R.I.S.E. Commercial PM Bottleneck Deep Dive',
    opener:
      'Appreciate you carving out time between site walks, {firstName}. To make this concrete for {companyName}, let’s benchmark where commercial PM bids are slipping today.',
    valueHook:
      'Most 30-van mechanical contractors leave $100K+ a month in commercial PM renewals untouched simply because estimators cannot prospect while managing dispatch.',
    discoveryQuestions: [
      'Roughly how many outbound calls per day do your estimators or sales reps realistically complete right now?',
      'What is the average annual value of a commercial PM contract for {companyName}?',
      'Have you tried hiring an internal junior caller or agency before—and what broke down?',
    ],
    nextStepAsk:
      'Let’s pull a sample 25-account commercial property list around {location} and confirm which existing hospital or municipal accounts we must suppress.',
  },
  {
    id: 'tt-hvac-qualified',
    industry: 'Commercial HVAC',
    stage: 'Qualified',
    title: 'Territory Suppression & SLA Alignment',
    opener:
      'Hi {firstName}, following up on our R.I.S.E. review for {companyName}. We verified your {location} target ZIP codes and ServiceTitan dispatch constraints.',
    valueHook:
      'Before launching a single dial, we lock a strict suppression list so our callers never touch your active hospital, school, or recurring service clients.',
    discoveryQuestions: [
      'Who on your dispatch or ops team can export your active ServiceTitan customer list for suppression?',
      'Do your estimators prefer morning site-walk blocks or afternoon qualification handoffs?',
    ],
    nextStepAsk:
      'Can we lock a 15-minute scope review tomorrow to sign off on the suppression CSV and monthly meeting SLA?',
  },
  {
    id: 'tt-hvac-proposal',
    industry: 'Commercial HVAC',
    stage: 'Proposal',
    title: 'Commercial HVAC Pod ROI & Proposal Walkthrough',
    opener:
      '{firstName}, thanks for reviewing the dedicated commercial HVAC pod scope for {companyName}. Let’s align on the ROI math before final sign-off.',
    valueHook:
      'At an average commercial PM ACV of $18K, closing just 2 contracts from 12 booked walkthroughs pays for the entire outbound pod multiple times over.',
    discoveryQuestions: [
      'Does the 12-meeting monthly target and weekly disposition reporting cadence match what your leadership team expects?',
      'Is there any operational hurdle on your estimator calendar before a Monday kickoff?',
    ],
    nextStepAsk:
      'If the scope and territory rules look clean, can we target Friday at 10 AM for final signature and list kickoff?',
  },
  {
    id: 'tt-hvac-negotiation',
    industry: 'Commercial HVAC',
    stage: 'Negotiation',
    title: 'County Exclusivity & SOW Redline Close',
    opener:
      'Hi {firstName}, calling regarding the {companyName} SOW redlines. I want to make sure the county exclusivity clause and suppression safeguards are 100% locked.',
    valueHook:
      'Once we execute the exclusivity addendum, no competing commercial HVAC contractor in your protected counties can access the same dedicated calling pod or verified property-manager dataset.',
    discoveryQuestions: [
      'Are there any remaining legal or billing edits needed on the exclusivity paragraph?',
      'Once signed, should Elena send the exclusion CSV straight to our onboarding queue?',
    ],
    nextStepAsk:
      'Let’s wrap the final signature on Friday morning so our data team can begin verifying your commercial property list over the weekend.',
  },

  // ================= FLEET & LOGISTICS =================
  {
    id: 'tt-fleet-cold',
    industry: 'Fleet & Logistics',
    stage: 'Cold Outreach',
    title: 'Deadhead Mile & Shipper Contract Opener',
    opener:
      'Hi {firstName}, {repName} calling from Aplus Global Outbound. I saw {companyName} operates regional freight lanes out of {location}—do you have 30 seconds?',
    valueHook:
      'Regional carriers tell us their ops managers spend all day fighting dispatch exceptions and broker margins while direct shipper contracts go unworked. Our outbound pods book qualified supply-chain and cold-storage shipper meetings directly for your VP of Fleet or Sales.',
    discoveryQuestions: [
      'What percentage of {companyName}’s volume today comes from direct shipper contracts versus spot freight brokers?',
      'Which lanes out of {location} currently carry the highest empty deadhead miles?',
      'Who owns direct outreach to food, pharma, or manufacturing shippers right now?',
    ],
    nextStepAsk:
      'Open to a 15-minute call this week to compare how a dedicated 2-SDR shipper pod maps your priority lanes?',
  },
  {
    id: 'tt-fleet-discovery',
    industry: 'Fleet & Logistics',
    stage: 'Discovery',
    title: 'Direct Shipper Pipeline & ELD Compliance Fit',
    opener:
      '{firstName}, thanks for connecting on {companyName}’s Q1 lane expansion. Let’s diagnose where direct shipper outreach is bottlenecked today.',
    valueHook:
      'Replacing brokered spot loads with contracted regional lanes typically lifts margin by 12–18% per tractor without adding fleet capex.',
    discoveryQuestions: [
      'What compliance or safety documentation—like SOC2 or ELD telemetry—do shippers ask for before awarding lanes?',
      'How many new direct shipper lanes would fill your idle capacity out of {location}?',
    ],
    nextStepAsk:
      'Let’s loop in your safety/compliance lead for a brief technical check and size a 2-SDR pilot for those lanes.',
  },
  {
    id: 'tt-fleet-qualified',
    industry: 'Fleet & Logistics',
    stage: 'Qualified',
    title: 'Multi-Threading Safety & Operations Stakeholders',
    opener:
      'Hi {firstName}, following our fleet lane review at {companyName}. We want to make sure compliance and ops are aligned prior to proposal.',
    valueHook:
      'Every prospect meeting we book includes R.I.S.E. qualification on lane volume, cold-chain SLA requirements, and contract renewal windows.',
    discoveryQuestions: [
      'Besides yourself, does your CFO or Safety Director need to sign off on the pilot ROI model?',
      'Which TMS or dispatch fields should our SDRs log directly after each shipper call?',
    ],
    nextStepAsk:
      'Let’s confirm your CFO’s review window so we can deliver the tailored ROI proposal ahead of Monday’s leadership call.',
  },
  {
    id: 'tt-fleet-proposal',
    industry: 'Fleet & Logistics',
    stage: 'Proposal',
    title: '2-SDR Dedicated Retainer CFO Justification',
    opener:
      'Hi {firstName}, checking in on the 2-SDR cold-chain proposal we sent over for {companyName}.',
    valueHook:
      'Rather than adding fixed W-2 headcount during a hiring freeze, a variable outbound pod gives {companyName} immediate lane coverage with zero recruiting lag or ramp risk.',
    discoveryQuestions: [
      'What specific metric does your CFO need to see in the proposal to treat this as an operating efficiency rather than new headcount?',
      'Have all SOC2 and ELD integration questions from compliance been answered?',
    ],
    nextStepAsk:
      'I can send a 1-page CFO headcount-freeze comparison memo today—can we review it together Monday at 11 AM?',
  },
  {
    id: 'tt-fleet-negotiation',
    industry: 'Fleet & Logistics',
    stage: 'Negotiation',
    title: 'Lane Exclusivity & Launch Timeline Close',
    opener:
      '{firstName}, we’re ready to spin up {companyName}’s shipper outreach pod out of {location}. Let’s finalize the start-date and SLA terms.',
    valueHook:
      'Locking your target shipper list this week lets us begin dialing ahead of Q2 freight RFP renewals.',
    discoveryQuestions: [
      'Are the 60-day performance milestones and weekly disposition KPIs approved on your side?',
    ],
    nextStepAsk:
      'Let’s finalize the MSA today so we can onboard your lane target list on Wednesday.',
  },

  // ================= COMMERCIAL CONSTRUCTION =================
  {
    id: 'tt-const-cold',
    industry: 'Commercial Construction',
    stage: 'Cold Outreach',
    title: 'Industrial Park & Bid Pipeline Smoothing Opener',
    opener:
      'Hi {firstName}, {repName} with Aplus Global Outbound. I noticed {companyName} specializes in commercial builds and roofing around {location}—got a quick moment?',
    valueHook:
      'Most commercial contractors rely on municipal RFPs and referrals, which creates feast-or-famine bid cycles. We connect directly with warehouse owners, property managers, and GCs to book qualified site walkthroughs year-round.',
    discoveryQuestions: [
      'Are you currently hiring estimators, or is the bigger bottleneck getting in front of private warehouse owners before RFPs go public?',
      'What happens to {companyName}’s pipeline during off-peak quarters?',
    ],
    nextStepAsk:
      'Worth 15 minutes Wednesday morning to review how we target industrial facility directors in {location}?',
  },
  {
    id: 'tt-const-discovery',
    industry: 'Commercial Construction',
    stage: 'Discovery',
    title: 'Private Commercial Bid Access Discovery',
    opener:
      'Thanks for jumping on, {firstName}. Let’s look at how {companyName} can reduce dependence on low-margin public bid boards.',
    valueHook:
      'Direct relationships with industrial park owners and portfolio asset managers deliver higher-margin negotiated bids before competitors even see an RFP.',
    discoveryQuestions: [
      'What minimum square footage or project size makes a commercial walkthrough worth your estimator’s drive time?',
      'How are you tracking Procore or AccuLynx leads from initial outreach through bid award?',
    ],
    nextStepAsk:
      'Let’s map your top 50 industrial parks in {location} and set a target for weekly estimator walkthroughs.',
  },
  {
    id: 'tt-const-qualified',
    industry: 'Commercial Construction',
    stage: 'Qualified',
    title: 'Estimator Walkthrough Capacity & Qualification Criteria',
    opener:
      '{firstName}, confirming our qualification criteria for {companyName} ahead of scope finalization.',
    valueHook:
      'Every walkthrough we book is screened for building age, square footage, ownership authority, and capital budget timing.',
    discoveryQuestions: [
      'How many qualified commercial walkthroughs per week can your estimators realistically bid right now?',
    ],
    nextStepAsk:
      'Let’s schedule a 15-minute scope review to lock your SLA guarantee and kickoff date.',
  },
  {
    id: 'tt-const-proposal',
    industry: 'Commercial Construction',
    stage: 'Proposal',
    title: 'Commercial Bid Pod Proposal Review',
    opener:
      'Hi {firstName}, reviewing the commercial outbound proposal for {companyName}.',
    valueHook:
      'One negotiated commercial replacement contract typically covers an entire year of dedicated outbound prospecting.',
    discoveryQuestions: [
      'Do the territory boundaries around {location} and weekly estimator calendar rules look accurate?',
    ],
    nextStepAsk:
      'Ready to approve the SOW so we can start booking next week’s walkthroughs?',
  },
  {
    id: 'tt-const-negotiation',
    industry: 'Commercial Construction',
    stage: 'Negotiation',
    title: 'Territory Lock & Kickoff Close',
    opener:
      '{firstName}, finalizing the commercial construction pod agreement for {companyName}.',
    valueHook:
      'Your territory exclusivity starts the moment the agreement is countersigned.',
    discoveryQuestions: [
      'Any last adjustments to the bid-qualification checklist before we launch?',
    ],
    nextStepAsk:
      'Let’s sign off today so we can load your {location} industrial owner list tomorrow.',
  },

  // ================= WHOLESALE DISTRIBUTION =================
  {
    id: 'tt-dist-cold',
    industry: 'Wholesale Distribution',
    stage: 'Cold Outreach',
    title: 'Dormant MRO Account Reactivation Opener',
    opener:
      'Hi {firstName}, {repName} with Aplus Global Outbound. I’m calling because distributors like {companyName} often sit on hundreds of dormant plant and procurement accounts—got 30 seconds?',
    valueHook:
      'Instead of pulling your inside reps off inbound orders, we run structured reactivation sprints that dial dormant tier-2 manufacturing accounts and book qualified plant-manager reorder reviews.',
    discoveryQuestions: [
      'How many tier-2 accounts in your ERP haven’t placed an order in the last 6–9 months?',
      'What keeps your inside sales desk from consistently dialing those dormant buyers?',
    ],
    nextStepAsk:
      'Open to a 15-minute look at how a 90-day reactivation sprint works alongside Salesforce or Outreach?',
  },
  {
    id: 'tt-dist-discovery',
    industry: 'Wholesale Distribution',
    stage: 'Discovery',
    title: 'Plant Procurement Reactivation Discovery',
    opener:
      'Appreciate the time, {firstName}. Let’s quantify the dormant account opportunity inside {companyName}.',
    valueHook:
      'Reactivating just 10–15% of dormant MRO buyer accounts drives immediate recurring reorder volume without new customer acquisition friction.',
    discoveryQuestions: [
      'How many qualified plant-manager or procurement meetings per quarter do you need to hit your regional target?',
      'Which segments should stay email-only or strictly suppressed for your existing field reps?',
    ],
    nextStepAsk:
      'Let’s validate a sample batch of 100 dormant accounts and align on quarterly meeting KPIs.',
  },
  {
    id: 'tt-dist-qualified',
    industry: 'Wholesale Distribution',
    stage: 'Qualified',
    title: 'List Hygiene & Field Rep Routing Alignment',
    opener:
      '{firstName}, confirming CRM routing and list suppression rules for {companyName}.',
    valueHook:
      'Strict DNC and rep-ownership tagging prevents channel conflict between inside sales and field territory managers.',
    discoveryQuestions: [
      'Should booked plant-manager meetings route round-robin or by regional ZIP code?',
    ],
    nextStepAsk:
      'Let’s finalize the routing rules and review the sprint proposal this week.',
  },
  {
    id: 'tt-dist-proposal',
    industry: 'Wholesale Distribution',
    stage: 'Proposal',
    title: 'Reactivation Sprint Proposal Check-In',
    opener:
      'Hi {firstName}, checking in on the dormant account reactivation proposal for {companyName}.',
    valueHook:
      'We deliver clean Salesforce/HubSpot dispositions on every single dormant account—giving RevOps full visibility even on non-converters.',
    discoveryQuestions: [
      'Does the 6-month sprint cadence fit your fiscal quarter targets?',
    ],
    nextStepAsk:
      'Can we lock the MSA signature this week and import your initial account batch?',
  },
  {
    id: 'tt-dist-negotiation',
    industry: 'Wholesale Distribution',
    stage: 'Negotiation',
    title: 'MSA Execution & Account Batch Kickoff',
    opener:
      '{firstName}, we’re ready to kick off {companyName}’s Midwest/regional reactivation sprint.',
    valueHook:
      'We can have verified direct dials enriched and live dialing started within 72 hours of kickoff.',
    discoveryQuestions: [
      'Is procurement/legal ready to countersign so we can schedule the list-import kickoff?',
    ],
    nextStepAsk:
      'Let’s confirm kickoff for 2 PM tomorrow once the signed MSA lands.',
  },

  // ================= FACILITY MAINTENANCE =================
  {
    id: 'tt-fac-cold',
    industry: 'Facility Maintenance',
    stage: 'Cold Outreach',
    title: 'Pre-Renewal Property Manager Walkthrough Opener',
    opener:
      'Hi {firstName}, {repName} calling from Aplus Global Outbound. I noticed {companyName} handles commercial facility engineering in {location}—got 30 seconds?',
    valueHook:
      'Property managers rarely switch electrical or plumbing vendors mid-year unless someone reaches them 90 days ahead of budget renewal. We map Class-A property directors and book warm onsite walkthroughs onto your team’s calendar.',
    discoveryQuestions: [
      'How are you tracking vendor renewal windows across Class-A office campuses in {location} today?',
      'Do your account managers have the bandwidth—or appetite—for cold prospecting in Q4/Q1?',
    ],
    nextStepAsk:
      'Worth a 15-minute call to see how we smooth out winter pipeline troughs with pre-renewal walkthroughs?',
  },
  {
    id: 'tt-fac-discovery',
    industry: 'Facility Maintenance',
    stage: 'Discovery',
    title: 'Class-A Campus Bench Capacity & Renewal Timing',
    opener:
      '{firstName}, great speaking with you about {companyName}’s expansion in {location}.',
    valueHook:
      'Aligning outbound calls 60–90 days ahead of property budget cycles turns cold calls into timely bid invitations.',
    discoveryQuestions: [
      'How many certified tech hours or weekly walkthroughs can your {location} team absorb right now?',
      'Does your Facilities VP need to approve geographic dispatch boundaries?',
    ],
    nextStepAsk:
      'Let’s bring your Facilities VP into a quick Tuesday territory scoping session with a 25-account sample brief.',
  },
  {
    id: 'tt-fac-qualified',
    industry: 'Facility Maintenance',
    stage: 'Qualified',
    title: 'Dispatch Radius & Facilities VP Sign-Off',
    opener:
      'Hi {firstName}, preparing the Class-A corridor brief for {companyName} ahead of your VP review.',
    valueHook:
      'Every prospect is vetted for campus square footage, multi-trade needs, and upcoming contract expiration.',
    discoveryQuestions: [
      'Which submarkets around {location} are top priority for new recurring maintenance agreements?',
    ],
    nextStepAsk:
      'Let’s confirm Tuesday’s scoping call so we can lock the pilot proposal.',
  },
  {
    id: 'tt-fac-proposal',
    industry: 'Facility Maintenance',
    stage: 'Proposal',
    title: 'Pre-Renewal Walkthrough Program Proposal',
    opener:
      '{firstName}, checking in on the Class-A campus outbound proposal for {companyName}.',
    valueHook:
      'Guaranteeing 4–5 qualified facility walkthroughs per week keeps your certified tech bench utilized all winter.',
    discoveryQuestions: [
      'Any questions from your Facilities VP on dispatch boundaries or R.I.S.E. handoff notes?',
    ],
    nextStepAsk:
      'Shall we lock the start date for the first of the month?',
  },
  {
    id: 'tt-fac-negotiation',
    industry: 'Facility Maintenance',
    stage: 'Negotiation',
    title: 'Territory Boundary & Walkthrough SLA Close',
    opener:
      'Hi {firstName}, wrapping up the territory schedule for {companyName}.',
    valueHook:
      'Your dedicated SDR pod begins pre-renewal outreach immediately upon SOW sign-off.',
    discoveryQuestions: [
      'Any final edits to the Front Range / {location} property exclusion list?',
    ],
    nextStepAsk:
      'Let’s finalize signatures today so we can book your first walkthroughs next week.',
  },

  // ================= FIELD SERVICE SAAS =================
  {
    id: 'tt-saas-cold',
    industry: 'Field Service SaaS',
    stage: 'Cold Outreach',
    title: 'SDR Ramp Time vs. Dedicated Pod Opener',
    opener:
      'Hi {firstName}, {repName} with Aplus Global Outbound. I saw {companyName} sells field-service software to ops leaders—got 30 seconds?',
    valueHook:
      'VP of Operations buyers rarely reply to automated email sequences alone. We run human-led phone + R.I.S.E. discovery pods that eliminate the 4-month in-house SDR ramp and sync clean call dispositions straight into HubSpot.',
    discoveryQuestions: [
      'How long does it currently take an internal SDR at {companyName} to reach full quota productivity?',
      'What happens to AE pipeline coverage when SDRs churn or miss phone targets?',
    ],
    nextStepAsk:
      'Open to a 15-minute benchmark comparing cost-per-qualified-demo between an internal hire and an Aplus pod?',
  },
  {
    id: 'tt-saas-discovery',
    industry: 'Field Service SaaS',
    stage: 'Discovery',
    title: 'HubSpot Attribution & VP Ops Persona Discovery',
    opener:
      'Thanks for making time, {firstName}. Let’s look at how {companyName} captures VP Ops & Fleet Director demos.',
    valueHook:
      'Our SDRs log full R.I.S.E. qualification notes and webhook-synced call outcomes directly inside your HubSpot sequences.',
    discoveryQuestions: [
      'Which VP Ops pain point converts best for your AEs—compliance risk, fuel cost, or dispatch visibility?',
      'What disqualifies a demo on your AE calendars today?',
    ],
    nextStepAsk:
      'Let’s test webhook field mapping with your sales enablement lead and review pod pricing tiers.',
  },
  {
    id: 'tt-saas-qualified',
    industry: 'Field Service SaaS',
    stage: 'Qualified',
    title: 'AE Qualification Bar & Enablement Handoff',
    opener:
      '{firstName}, confirming the AE demo acceptance criteria for {companyName}.',
    valueHook:
      'You only count meetings that meet your minimum fleet-size and decision-authority threshold.',
    discoveryQuestions: [
      'Are your HubSpot disposition fields and call-recording permissions ready for sandbox testing?',
    ],
    nextStepAsk:
      'Let’s confirm the pricing tier with your CRO and schedule contract review.',
  },
  {
    id: 'tt-saas-proposal',
    industry: 'Field Service SaaS',
    stage: 'Proposal',
    title: 'Enterprise SaaS SDR Pod Pricing Review',
    opener:
      'Hi {firstName}, following up after confirming the pod pricing tier with your team at {companyName}.',
    valueHook:
      'Every meeting is backed by full R.I.S.E. context so your AEs walk into demos knowing exact pain, fleet count, and incumbent system.',
    discoveryQuestions: [
      'Did the HubSpot webhook security overview answer everything for your enablement team?',
    ],
    nextStepAsk:
      'Can we lock a 15-minute contract review tomorrow to confirm launch date?',
  },
  {
    id: 'tt-saas-negotiation',
    industry: 'Field Service SaaS',
    stage: 'Negotiation',
    title: 'CRO Contract Review & Sequence Go-Live',
    opener:
      '{firstName}, checking in ahead of our contract review for {companyName}.',
    valueHook:
      'With HubSpot webhooks already verified, our SDR pod can start dialing your VP Ops segment immediately upon signature.',
    discoveryQuestions: [
      'Any final procurement or SLA wording needed before CRO sign-off?',
    ],
    nextStepAsk:
      'Let’s execute the order form today so we launch live dials Monday morning.',
  },

  // ================= GENERAL B2B =================
  {
    id: 'tt-gen-cold',
    industry: 'General B2B',
    stage: 'Cold Outreach',
    title: 'Universal B2B Pattern-Interrupt Opener',
    opener:
      'Hi {firstName}, this is {repName} with Aplus Global Outbound. I’m calling completely out of the blue—do you have 30 seconds to tell you why I reached out to {companyName}?',
    valueHook:
      'We partner with commercial B2B teams in {industry} whose closers spend too much time chasing cold lists instead of running qualified buyer meetings. We handle targeted dialing, R.I.S.E. qualification, and calendar booking end-to-end.',
    discoveryQuestions: [
      'How is {companyName} generating net-new qualified conversations outside of referrals right now?',
      'If your team had 10 extra qualified decision-maker meetings next month, what would that mean for Q1 revenue?',
    ],
    nextStepAsk:
      'Open to a quick 15-minute working session later this week to see if this fits your pipeline goals?',
  },
  {
    id: 'tt-gen-discovery',
    industry: 'General B2B',
    stage: 'Discovery',
    title: 'Universal R.I.S.E. Discovery Blueprint',
    opener:
      'Appreciate you taking the time today, {firstName}. Let’s dig into where {companyName}’s outbound funnel is leaking.',
    valueHook:
      'Consistent top-of-funnel coverage eliminates quarterly pipeline swings and lets your senior closers focus on closing.',
    discoveryQuestions: [
      'What is the biggest bottleneck between identifying target accounts and getting decision makers on the calendar?',
      'What is your average deal size and target close cycle?',
    ],
    nextStepAsk:
      'Let’s define your ideal buyer suppression rules and map a concrete meeting target.',
  },
  {
    id: 'tt-gen-qualified',
    industry: 'General B2B',
    stage: 'Qualified',
    title: 'Scope Validation & Stakeholder Alignment',
    opener:
      'Hi {firstName}, confirming the qualification criteria and stakeholder roles at {companyName}.',
    valueHook:
      'Structured R.I.S.E. notes ensure every handoff to your team includes verified pain, budget context, and next steps.',
    discoveryQuestions: [
      'Who else weighs in before approving an outbound growth partnership?',
    ],
    nextStepAsk:
      'Let’s set a date to walk through the formal proposal and ROI projection.',
  },
  {
    id: 'tt-gen-proposal',
    industry: 'General B2B',
    stage: 'Proposal',
    title: 'Proposal Walkthrough & Decision Timeline',
    opener:
      '{firstName}, walking through the proposed outbound scope for {companyName}.',
    valueHook:
      'Clear monthly meeting SLAs, transparent disposition reporting, and zero long-term hiring overhead.',
    discoveryQuestions: [
      'What questions do we need to resolve today to feel confident moving into final review?',
    ],
    nextStepAsk:
      'Let’s set a target signature window so we can reserve your onboarding slot.',
  },
  {
    id: 'tt-gen-negotiation',
    industry: 'General B2B',
    stage: 'Negotiation',
    title: 'Final Terms & Onboarding Lock',
    opener:
      'Hi {firstName}, checking in to finalize the agreement with {companyName}.',
    valueHook:
      'Once signed, our team immediately enriches your target territory list and configures CRM sync.',
    discoveryQuestions: [
      'Are there any remaining legal or billing items holding up signature?',
    ],
    nextStepAsk:
      'Let’s confirm final signature today and schedule your kickoff call.',
  },
];

export const BUILTIN_OBJECTIONS: ObjectionScript[] = [
  {
    id: 'obj-inhouse',
    industry: 'All Industries',
    stage: 'Cold Outreach',
    objection: '"We already have an in-house team / estimators handling calls."',
    acknowledge:
      'That makes total sense—most teams we speak with already have strong closers or estimators internally.',
    response:
      'What owners at {companyName}’s size usually tell us is that their best people get pulled into servicing active clients or quoting inbound jobs, so cold dialing drops to 3 or 4 calls a day. We don’t replace your team—we feed their calendars with qualified R.I.S.E. appointments so they stay focused on closing.',
    pivotQuestion:
      'Roughly how many net-new cold conversations did your internal team realistically have time for last week?',
  },
  {
    id: 'obj-email',
    industry: 'All Industries',
    stage: 'Cold Outreach',
    objection: '"Just send me an email / info packet."',
    acknowledge:
      'Happy to send a brief note right over so you have it in writing, {firstName}.',
    response:
      'So I don’t clutter your inbox with generic fluff—are you more focused right now on adding recurring maintenance contracts or filling immediate estimator/AE pipeline gaps in {location}?',
    pivotQuestion:
      'If I include a 2-minute sample territory brief for {location}, would Tuesday or Thursday morning work better for a 10-minute look?',
  },
  {
    id: 'obj-burned',
    industry: 'Commercial HVAC',
    stage: 'Discovery',
    objection: '"We hired a junior caller / agency before and they burned our list."',
    acknowledge:
      'I hear that a lot—unstructured high-volume callers can damage local market reputation fast.',
    response:
      'That’s exactly why we enforce mandatory account suppression lists (like active healthcare or municipal clients) before a single call is placed, and every conversation follows our R.I.S.E. framework with full call disposition visibility.',
    pivotQuestion:
      'If you had full veto power over the exclusion list and weekly call recordings, would that address the list-burn risk?',
  },
  {
    id: 'obj-hvac-dispatch',
    industry: 'Commercial HVAC',
    stage: 'Qualified',
    objection: '"We can’t risk calling existing ServiceTitan commercial clients."',
    acknowledge:
      '100% agree—protecting your active commercial accounts is non-negotiable.',
    response:
      'Our onboarding blocks your entire exported ServiceTitan customer CSV and hospital/school exclusion rules at the dialer queue level so those numbers cannot even be dialed.',
    pivotQuestion:
      'Can your dispatch lead export that suppression CSV ahead of our Friday SOW review?',
  },
  {
    id: 'obj-cfo-freeze',
    industry: 'Fleet & Logistics',
    stage: 'Proposal',
    objection: '"CFO has a Q1 headcount / budget freeze right now."',
    acknowledge:
      'Completely understand—finance teams are scrutinizing fixed payroll additions closely.',
    response:
      'Because this is a flexible outsourced pod rather than W-2 headcount, there are zero payroll taxes, benefits, or 4-month recruiting ramp costs. Closing two contracted shipper lanes typically covers the quarterly retainer.',
    pivotQuestion:
      'Would a 1-page CFO comparison showing cost-per-booked-shipper vs. an internal hire help clear that review?',
  },
  {
    id: 'obj-soc2',
    industry: 'Fleet & Logistics',
    stage: 'Qualified',
    objection: '"Safety / Compliance needs SOC2 and ELD integration specs first."',
    acknowledge:
      'Smart move looping compliance in early—cold chain and ELD data security matter.',
    response:
      'We keep prospect outreach cleanly separated from live ELD telemetry and can send our SOC2 bridge summary and data-handling controls directly to your Compliance Director today.',
    pivotQuestion:
      'If compliance signs off on the security spec this week, are we clear to move forward with the 2-SDR lane scope?',
  },
  {
    id: 'obj-referrals',
    industry: 'Commercial Construction',
    stage: 'Cold Outreach',
    objection: '"We get enough business from referrals and repeat GCs."',
    acknowledge:
      'That’s a great testament to {companyName}’s reputation around {location}.',
    response:
      'The contractors who partner with us aren’t struggling for work today—they want predictable control over private industrial and warehouse bids before seasonal RFPs slow down, rather than waiting on inbound referrals.',
    pivotQuestion:
      'When referral volume dips in Q1/Q4, what is your backup lever for keeping estimators booked?',
  },
  {
    id: 'obj-vp-approval',
    industry: 'Facility Maintenance',
    stage: 'Discovery',
    objection: '"Need our Facilities VP to validate dispatch limits before scoping."',
    acknowledge:
      'Absolutely—no sense booking walkthroughs outside your certified tech coverage radius.',
    response:
      'Let’s bring your Facilities VP onto a focused 15-minute territory call with a 25-account Class-A sample brief already mapped to your ZIP codes so they can approve or trim boundaries on the spot.',
    pivotQuestion:
      'Does Tuesday morning work to include your Facilities VP on that 15-minute map review?',
  },
  {
    id: 'obj-hubspot-sync',
    industry: 'Field Service SaaS',
    stage: 'Proposal',
    objection: '"Outsourced SDRs never log clean data in our HubSpot."',
    acknowledge:
      'Poor CRM hygiene defeats the whole purpose of outbound—AEs shouldn’t have to chase context.',
    response:
      'We map bi-directional HubSpot disposition fields and log structured R.I.S.E. notes (pain point, fleet size, incumbent tool, next step) automatically on every completed call.',
    pivotQuestion:
      'If your Enablement Manager tests our webhook payload in your sandbox this week, would that remove the data-quality concern?',
  },
  {
    id: 'obj-legal-redlines',
    industry: 'All Industries',
    stage: 'Negotiation',
    objection: '"Legal is still reviewing territory exclusivity / MSA redlines."',
    acknowledge:
      'Completely normal at this stage—getting exclusivity language right protects both sides.',
    response:
      'To keep your launch window intact while legal finishes redlines, we can verify your target account list and configure your suppression rules in parallel so zero dial days are lost once signed.',
    pivotQuestion:
      'Which specific clause is legal reviewing, and can we confirm Friday morning for final sign-off?',
  },
];
