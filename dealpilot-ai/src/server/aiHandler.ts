import { GoogleGenAI, Type, type Schema } from '@google/genai';

export type AIToolType =
  | 'lead_scoring'
  | 'email_generator'
  | 'sales_strategy'
  | 'meeting_summary'
  | 'account_research';

export interface AIRequestBody {
  tool: AIToolType;
  payload: Record<string, unknown>;
}

export interface AIHandlerResult {
  status: number;
  body: {
    mode?: 'live' | 'demo';
    model?: string;
    notice?: string;
    result?: Record<string, unknown>;
    error?: string;
  };
}

const VALID_TOOLS: ReadonlySet<string> = new Set([
  'lead_scoring',
  'email_generator',
  'sales_strategy',
  'meeting_summary',
  'account_research',
]);

function safeStr(val: unknown, maxLen = 2500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function safeNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function isKeyConfigured(): boolean {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return key.length > 10 && key !== 'MY_GEMINI_API_KEY';
}

function buildPromptAndSchema(tool: AIToolType, payload: Record<string, unknown>): {
  systemInstruction: string;
  prompt: string;
  schema: Schema;
} {
  switch (tool) {
    case 'lead_scoring': {
      const contactName = safeStr(payload.contactName, 160);
      const companyName = safeStr(payload.companyName, 160);
      const jobTitle = safeStr(payload.jobTitle, 160);
      const industry = safeStr(payload.industry, 120);
      const companySize = safeStr(payload.companySize, 80);
      const country = safeStr(payload.country, 80);
      const estimatedValue = safeNum(payload.estimatedValue, 0);
      const currency = safeStr(payload.currency, 10) || 'INR';
      const leadSource = safeStr(payload.leadSource, 80);
      const engagementNotes = safeStr(payload.notes, 2000);

      return {
        systemInstruction:
          'You are an Enterprise B2B Revenue Operations analyst for DealPilot AI. Evaluate lead qualification rigorously using BANT/MEDDPICC criteria. Be concise, specific, and practical.',
        prompt: `Analyze this B2B sales lead and return a structured lead score (0-100), priority tier (High, Medium, or Low), key scoring factors, rationale, and recommended next action.

Lead Profile:
- Contact: ${contactName || 'Unknown'} (${jobTitle || 'Role unspecified'})
- Company: ${companyName || 'Unknown'}
- Industry: ${industry || 'Technology'}
- Company Size: ${companySize || 'Mid-Market'}
- Country: ${country || 'India'}
- Lead Source: ${leadSource || 'Inbound'}
- Estimated Deal Value: ${currency} ${estimatedValue.toLocaleString()}
- Engagement & Notes: ${engagementNotes || 'No engagement notes provided.'}`,
        schema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER, description: 'Lead score from 0 to 100' },
            priority: { type: Type.STRING, description: 'High, Medium, or Low' },
            reason: { type: Type.STRING, description: 'Clear 2-3 sentence rationale explaining the score' },
            factors: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 concise positive or risk factors',
            },
            recommendedNextAction: {
              type: Type.STRING,
              description: 'Specific, actionable next step for the sales rep',
            },
          },
          required: ['score', 'priority', 'reason', 'factors', 'recommendedNextAction'],
        },
      };
    }

    case 'email_generator': {
      const emailType = safeStr(payload.emailType, 80) || 'Cold Outreach';
      const prospectName = safeStr(payload.prospectName, 160);
      const companyName = safeStr(payload.companyName, 160);
      const jobTitle = safeStr(payload.jobTitle, 160);
      const product = safeStr(payload.product, 240);
      const objective = safeStr(payload.objective, 1200);
      const senderName = safeStr(payload.senderName, 120) || 'Sales Executive';
      const tone = safeStr(payload.tone, 60) || 'Executive & Consultative';

      return {
        systemInstruction:
          'You are an Enterprise B2B Sales Copywriter. Write crisp, persuasive, human-sounding B2B sales emails without generic fluff or cliché filler. Keep emails focused and scannable.',
        prompt: `Draft a ${emailType} B2B sales email with a compelling subject line and clean body.

Details:
- Prospect Name: ${prospectName || 'Prospect'}
- Prospect Title: ${jobTitle || 'Decision Maker'}
- Company: ${companyName || 'Target Enterprise'}
- Product / Solution: ${product || 'Enterprise Cloud & AI Platform'}
- Email Objective: ${objective || 'Schedule a 20-minute discovery briefing'}
- Tone: ${tone}
- Sender Name: ${senderName}`,
        schema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING, description: 'Concise, high-open-rate email subject line' },
            body: { type: Type.STRING, description: 'Complete editable email body with greeting and sign-off' },
            keyTalkingPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 key positioning angles used in this email',
            },
          },
          required: ['subject', 'body', 'keyTalkingPoints'],
        },
      };
    }

    case 'sales_strategy': {
      const dealTitle = safeStr(payload.dealTitle, 200);
      const companyName = safeStr(payload.companyName, 160);
      const stage = safeStr(payload.stage, 80);
      const dealValue = safeNum(payload.dealValue, 0);
      const currency = safeStr(payload.currency, 10) || 'INR';
      const winProbability = safeNum(payload.winProbability, 50);
      const contactPerson = safeStr(payload.contactPerson, 160);
      const expectedCloseDate = safeStr(payload.expectedCloseDate, 60);
      const notes = safeStr(payload.notes, 2000);

      return {
        systemInstruction:
          'You are a Chief Revenue Officer and Enterprise Deal Strategist using MEDDPICC and Value Selling methodologies. Deliver sharp, concrete deal coaching.',
        prompt: `Analyze this active B2B enterprise opportunity and generate a comprehensive deal strategy.

Opportunity Details:
- Deal Title: ${dealTitle || 'Enterprise Expansion'}
- Account: ${companyName || 'Enterprise Account'}
- Current Stage: ${stage || 'Discovery Meeting'}
- Value: ${currency} ${dealValue.toLocaleString()}
- Current Win Probability: ${winProbability}%
- Primary Contact: ${contactPerson || 'Key Sponsor'}
- Expected Close Date: ${expectedCloseDate || 'Upcoming Quarter'}
- Deal Notes & Context: ${notes || 'No extra notes provided.'}`,
        schema: {
          type: Type.OBJECT,
          properties: {
            dealStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            potentialRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
            customerRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedStrategy: { type: Type.STRING },
            suggestedNextAction: { type: Type.STRING },
            probabilityImprovements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Specific levers to raise win probability',
            },
          },
          required: [
            'dealStrengths',
            'potentialRisks',
            'customerRequirements',
            'recommendedStrategy',
            'suggestedNextAction',
            'probabilityImprovements',
          ],
        },
      };
    }

    case 'meeting_summary': {
      const meetingTitle = safeStr(payload.meetingTitle, 200);
      const accountName = safeStr(payload.accountName, 160);
      const attendees = safeStr(payload.attendees, 300);
      const notes = safeStr(payload.notes, 4000);

      return {
        systemInstruction:
          'You are an Enterprise Sales Operations Analyst. Extract clear executive summaries, customer requirements, objections, owners/action items, and a ready-to-send follow-up email strictly from the provided meeting notes.',
        prompt: `Process these B2B sales meeting notes into a structured executive readout and follow-up email.

Meeting Title: ${meetingTitle || 'Client Discovery Session'}
Account: ${accountName || 'Enterprise Prospect'}
Attendees: ${attendees || 'Client & Sales Team'}

Raw Meeting Notes:
${notes}`,
        schema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: 'Concise executive summary of the meeting' },
            clientRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
            objectionsRaised: { type: Type.ARRAY, items: { type: Type.STRING } },
            actionItems: { type: Type.ARRAY, items: { type: Type.STRING } },
            followUpEmailSubject: { type: Type.STRING },
            followUpEmailBody: { type: Type.STRING },
          },
          required: [
            'summary',
            'clientRequirements',
            'objectionsRaised',
            'actionItems',
            'followUpEmailSubject',
            'followUpEmailBody',
          ],
        },
      };
    }

    case 'account_research': {
      const companyName = safeStr(payload.companyName, 160);
      const industry = safeStr(payload.industry, 120);
      const employeeCount = safeStr(payload.employeeCount, 60);
      const annualRevenue = safeStr(payload.annualRevenue, 80);
      const techStack = safeStr(payload.techStack, 400);
      const headquarters = safeStr(payload.headquarters, 120);
      const additionalContext = safeStr(payload.context, 2000);

      return {
        systemInstruction:
          'You are an Enterprise Account Strategist. Build an account planning template strictly from the manually provided company profile. Do not fabricate live scraped web facts; frame technology needs and stakeholder roles as structured B2B strategic hypotheses.',
        prompt: `Create an enterprise account research and territory planning brief based strictly on the provided company information:

- Company Name: ${companyName || 'Target Enterprise'}
- Industry: ${industry || 'Technology & IT Services'}
- Headquarters: ${headquarters || 'Global'}
- Employee Count: ${employeeCount || '500-2,000'}
- Annual Revenue: ${annualRevenue || 'Enterprise Scale'}
- Known Technology Stack: ${techStack || 'Cloud & Enterprise SaaS'}
- Provided Context: ${additionalContext || 'Exploring digital transformation and sales productivity modernization.'}`,
        schema: {
          type: Type.OBJECT,
          properties: {
            businessOverview: { type: Type.STRING },
            potentialTechNeeds: { type: Type.ARRAY, items: { type: Type.STRING } },
            relevantDecisionMakers: { type: Type.ARRAY, items: { type: Type.STRING } },
            salesOpportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
            outreachStrategy: { type: Type.STRING },
          },
          required: [
            'businessOverview',
            'potentialTechNeeds',
            'relevantDecisionMakers',
            'salesOpportunities',
            'outreachStrategy',
          ],
        },
      };
    }
  }
}

function buildDemoFallback(tool: AIToolType, payload: Record<string, unknown>): Record<string, unknown> {
  switch (tool) {
    case 'lead_scoring': {
      const title = safeStr(payload.jobTitle, 100).toLowerCase();
      const val = safeNum(payload.estimatedValue, 0);
      const isExec = /vp|chief|cto|cio|ceo|cfo|head|director|svp/.test(title);
      const base = 58 + (isExec ? 20 : 8) + (val >= 2500000 ? 14 : val >= 1000000 ? 9 : 4);
      const score = Math.min(96, Math.max(42, base));
      const priority = score >= 80 ? 'High' : score >= 62 ? 'Medium' : 'Low';
      const company = safeStr(payload.companyName, 120) || 'this prospect';
      return {
        score,
        priority,
        reason: `[Offline Demo Analysis] ${company} scores ${score}/100 based on buyer seniority (${safeStr(payload.jobTitle, 80) || 'Stakeholder'}), industry alignment (${safeStr(payload.industry, 80) || 'B2B Tech'}), and estimated commercial budget.`,
        factors: [
          isExec ? 'Executive-level decision authority identified' : 'Mid-level champion — executive sponsor still needed',
          `Estimated deal value indicates ${val >= 1500000 ? 'enterprise' : 'mid-market'} commercial fit`,
          `Inbound/referral momentum via ${safeStr(payload.leadSource, 60) || 'direct channel'}`,
        ],
        recommendedNextAction:
          score >= 80
            ? `Schedule a 30-minute technical discovery call with ${safeStr(payload.contactName, 80) || 'the lead'} and prepare a tailored ROI benchmark.`
            : `Send a targeted industry case study and qualify implementation timeline and budget approval chain.`,
      };
    }

    case 'email_generator': {
      const prospect = safeStr(payload.prospectName, 120) || 'there';
      const company = safeStr(payload.companyName, 120) || 'your team';
      const emailType = safeStr(payload.emailType, 80) || 'Outreach';
      const product = safeStr(payload.product, 160) || 'DealPilot Enterprise Suite';
      const objective = safeStr(payload.objective, 300) || 'align on your upcoming revenue operations priorities';
      const sender = safeStr(payload.senderName, 100) || 'Vikram Malhotra';
      return {
        subject: `${emailType}: Accelerating ${company}'s roadmap with ${product}`,
        body: `Hi ${prospect},\n\nI hope your week is going well. Following our review of ${company}'s priorities, I wanted to reach out regarding ${product} and how we can ${objective}.\n\nEnterprise teams in your sector typically see faster onboarding, stronger pipeline governance, and clearer quarterly forecasting within the first 60 days of deployment.\n\nWould you have 20 minutes next Tuesday or Thursday for a focused briefing? Happy to share a concise architecture overview ahead of our call.\n\nBest regards,\n${sender}`,
        keyTalkingPoints: [
          `Directly ties ${product} to ${company}'s stated business objective`,
          'Anchors conversation on measurable 60-day time-to-value',
          'Low-friction calendar call-to-action with pre-read offer',
        ],
      };
    }

    case 'sales_strategy': {
      const company = safeStr(payload.companyName, 120) || 'the account';
      const stage = safeStr(payload.stage, 80) || 'Active Stage';
      const prob = safeNum(payload.winProbability, 50);
      return {
        dealStrengths: [
          `Active engagement with ${safeStr(payload.contactPerson, 100) || 'primary sponsor'} at ${company}`,
          `Clear progression into ${stage} with defined commercial scope`,
          'Strong alignment between enterprise feature set and operational pain points',
        ],
        potentialRisks: [
          'Procurement and InfoSec review cycles may slip target close date if not initiated early',
          'Potential multi-stakeholder alignment gap across IT and Finance teams',
          `Current ${prob}% win probability requires validated economic buyer sign-off`,
        ],
        customerRequirements: [
          'Enterprise-grade security compliance, SSO, and role-based access control',
          'Quantifiable ROI model justifying annual license investment',
          'Structured 30-60-90 day onboarding and integration support',
        ],
        recommendedStrategy: `[Offline Demo Strategy] Build a Mutual Action Plan (MAP) with ${company} working backward from the target go-live date. Co-author a 1-page executive business case with your champion before commercial negotiation.`,
        suggestedNextAction: `Book an executive alignment call with ${company}'s Finance/IT sponsor and share the security & compliance pack this week.`,
        probabilityImprovements: [
          'Confirm formal Mutual Action Plan dates (+10% probability)',
          'Complete technical proof-of-value sign-off with IT lead (+10% probability)',
          'Pre-clear standard MSA and redlines with legal (+5% probability)',
        ],
      };
    }

    case 'meeting_summary': {
      const account = safeStr(payload.accountName, 120) || 'Client Team';
      const title = safeStr(payload.meetingTitle, 140) || 'Client Meeting';
      return {
        summary: `[Offline Demo Summary] Productive ${title} with ${account} focused on platform scalability, deployment timelines, and commercial structure. Stakeholders expressed strong interest in moving toward a technical validation phase.`,
        clientRequirements: [
          'Seamless integration with existing ERP and identity management stack',
          'Phased multi-region rollout with dedicated implementation support',
          'Executive reporting dashboards with real-time audit visibility',
        ],
        objectionsRaised: [
          'Questions around data migration effort during peak quarter-end operations',
          'Request for flexible multi-year pricing tiers and SLA guarantees',
        ],
        actionItems: [
          'Share updated technical architecture diagram and integration checklist within 48 hours',
          'Prepare 2-tier commercial proposal with optional onboarding package',
          'Schedule security review session with client InfoSec architect next week',
        ],
        followUpEmailSubject: `Summary & Next Steps — ${title} (${account})`,
        followUpEmailBody: `Hi Team,\n\nThank you for the thorough discussion during our ${title}. We captured your core priorities around integration simplicity, security governance, and phased rollout.\n\nNext steps from our side:\n1. Send the architecture & migration checklist by Wednesday\n2. Deliver revised commercial options aligned to your rollout phases\n3. Coordinate the InfoSec review call\n\nPlease let us know if we missed anything.\n\nBest regards,\nDealPilot Sales Team`,
      };
    }

    case 'account_research': {
      const company = safeStr(payload.companyName, 120) || 'Target Account';
      const industry = safeStr(payload.industry, 100) || 'Enterprise Technology';
      return {
        businessOverview: `[Offline Demo Template] ${company} operates in the ${industry} sector (${safeStr(payload.headquarters, 80) || 'Regional HQ'}). Based on the provided profile (${safeStr(payload.employeeCount, 60) || 'enterprise'} employees), the organization is well-positioned for revenue operations standardization and cloud modernization.`,
        potentialTechNeeds: [
          'Unified CRM and revenue forecasting visibility across regional business units',
          'Automated workflow orchestration across existing tools (' + (safeStr(payload.techStack, 160) || 'cloud infrastructure') + ')',
          'Enterprise compliance, analytics governance, and AI-assisted deal coaching',
        ],
        relevantDecisionMakers: [
          'Chief Revenue Officer / VP of Enterprise Sales (Economic Buyer)',
          'Chief Information Officer / VP Engineering (Technical Evaluator)',
          'Head of Revenue Operations (Day-to-Day Champion)',
        ],
        salesOpportunities: [
          `Core platform consolidation across ${company}'s B2B commercial teams`,
          'Executive forecasting & board-ready analytics add-on module',
          'Dedicated enterprise onboarding and CRM migration services',
        ],
        outreachStrategy: `Lead with an executive benchmark tailored to ${industry} peers, emphasizing pipeline forecast accuracy and rep productivity rather than generic feature lists. Engage RevOps first while multi-threading to the VP of Sales.`,
      };
    }
  }
}

export async function handleAIAssistantRequest(body: unknown): Promise<AIHandlerResult> {
  if (!body || typeof body !== 'object') {
    return { status: 400, body: { error: 'Invalid JSON request body.' } };
  }

  const { tool, payload } = body as Partial<AIRequestBody>;
  if (!tool || typeof tool !== 'string' || !VALID_TOOLS.has(tool)) {
    return { status: 400, body: { error: 'Unsupported AI assistant tool requested.' } };
  }

  const safePayload = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};

  if (!isKeyConfigured()) {
    return {
      status: 200,
      body: {
        mode: 'demo',
        model: 'offline-demo-template',
        notice:
          'GEMINI_API_KEY is not configured on the server. Showing clearly labelled offline demo analysis rather than live AI generation.',
        result: buildDemoFallback(tool as AIToolType, safePayload),
      },
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const { systemInstruction, prompt, schema } = buildPromptAndSchema(tool as AIToolType, safePayload);

    let rawText = '';
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: schema,
          },
        });
        rawText = (response.text ?? '').trim();
        lastError = null;
        break;
      } catch (retryErr: unknown) {
        lastError = retryErr;
        const msg = retryErr instanceof Error ? retryErr.message : '';
        const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('500');
        if (!isTransient || attempt === 2) {
          throw retryErr;
        }
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
      }
    }

    if (lastError) {
      throw lastError;
    }

    if (!rawText) {
      return {
        status: 502,
        body: { error: 'Gemini returned an empty response. Please try again.' },
      };
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    return {
      status: 200,
      body: {
        mode: 'live',
        model: 'gemini-4-hydrogen',
        result: parsed,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected Gemini API error.';
    return {
      status: 502,
      body: {
        error: `Gemini API request failed: ${message}`,
      },
    };
  }
}
