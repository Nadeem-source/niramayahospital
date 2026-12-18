import { GoogleGenAI } from '@google/genai';
import type { AdminStats, ContactEnquiry, Department, Doctor, HospitalSettings, PatientFeedback } from '../src/types/hospital.ts';

const MODEL = 'gemini-4-hydrogen';

function getClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const EMERGENCY_PATTERNS = [
  /\bchest\s*(pain|tightness|pressure|heaviness)\b/i,
  /\b(can'?t|cannot|difficulty|trouble|hard\s+to)\s*breath/i,
  /\bshortness\s+of\s+breath\b/i,
  /\bheart\s*attack\b/i,
  /\bstroke\b/i,
  /\bslurred\s+speech\b/i,
  /\bfacial\s+droop\b/i,
  /\bsevere\s+(bleeding|burn|head\s+injury)\b/i,
  /\bunconscious\b/i,
  /\bfaint(ed|ing)\b/i,
  /\bseizure\b/i,
  /\bpoison(ed|ing)?\b/i,
  /\bsuicid(e|al)\b/i,
  /\bself[- ]?harm\b/i,
  /\boverdose\b/i,
  /\bchoking\b/i,
  /सीने\s*में\s*दर्द/i,
  /सांस\s*(लेने\s*में\s*तकलीफ|फूलना|रुक)/i,
  /बेहोश/i,
  /हार्ट\s*अटैक/i,
  /लकवा/i,
  /ज्यादा\s*खून/i,
  /आत्महत्या/i,
  /जहर/i,
  /seene\s*mein\s*dard/i,
  /saans\s*(lene|phool|nahi)/i,
  /behosh/i,
];

export function detectEmergencyKeywords(text: string): boolean {
  return EMERGENCY_PATTERNS.some((pattern) => pattern.test(text));
}

function parseJsonSafely<T>(raw: string | undefined, fallbackError: string): T {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    throw new Error(fallbackError);
  }
  const cleaned = trimmed.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
  return JSON.parse(cleaned) as T;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 503,
      message: 'The AI service credentials could not be verified. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'The AI assistant is temporarily busy due to request quota limits. Please wait a moment or try again shortly.',
    };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return {
      status: 503,
      message: 'The AI service is temporarily experiencing high demand. Please wait a few seconds and try again.',
    };
  }
  if (msg.includes('NOT_CONFIGURED')) {
    return {
      status: 503,
      message: 'The AI assistant requires GEMINI_API_KEY to be configured on the server (Settings > Secrets).',
    };
  }
  return {
    status: 502,
    message: 'Unable to reach the AI assistant right now. Please try again or call our hospital helpline.',
  };
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantReply {
  reply: string;
  suggestedDepartment: string;
  isEmergency: boolean;
  emergencyNote: string;
  offerBooking: boolean;
}

export async function runHealthcareChat(params: {
  message: string;
  history: ChatTurn[];
  language: 'en' | 'hi';
  settings: HospitalSettings;
  departments: Department[];
  doctors: Doctor[];
}): Promise<AssistantReply> {
  const keywordEmergency = detectEmergencyKeywords(params.message);
  const ai = getClient();
  if (!ai) {
    throw new Error('NOT_CONFIGURED');
  }

  const deptNames = params.departments.map((d) => `${d.name} (${d.shortDescription})`).join('\n- ');
  const doctorSummary = params.doctors
    .map((d) => `${d.fullName} — ${d.departmentName} (${d.specialization}, ₹${d.consultationFee}, ${d.availableDays.join('/')})`)
    .join('\n- ');

  const systemInstruction = `You are the official Niramaya Hospital AI Healthcare Information Assistant.
Respond in ${params.language === 'hi' ? 'Hindi (clear, polite Devanagari script, unless the user explicitly writes in English)' : 'English (clear, warm, plain language; if the user writes in Hindi, respond in Hindi)'}.

STRICT CLINICAL SAFETY RULES:
1. You MUST NOT diagnose diseases, prescribe medications, recommend specific drug dosages, or replace professional medical advice.
2. You may explain general health topics, common symptoms, wellness habits, hospital services, and suggest which hospital department is most appropriate for a consultation.
3. If the user describes any potentially serious or life-threatening symptoms (chest pain, breathing difficulty, stroke signs, severe bleeding, loss of consciousness, seizures, poisoning, severe allergic reaction, suicidal thoughts), set isEmergency=true, place an urgent call-to-action in emergencyNote instructing them to call local emergency services (112) or our 24/7 Emergency Desk (${params.settings.emergencyPhone}) or visit the nearest emergency department immediately, and do NOT offer a routine appointment slot for the emergency.
4. Keep responses concise (2-4 short paragraphs max), empathetic, and easy to read. Never use markdown code blocks or raw JSON inside the reply string.
5. Remind users gently when discussing symptoms that only a qualified doctor can evaluate and diagnose them.
6. Only suggest a department from this exact list (or empty string if none applies):
- ${deptNames}

Hospital Information:
- Name: ${params.settings.legalName}
- OPD Hours: ${params.settings.opdHours}
- Emergency: ${params.settings.emergencyHours} | Phone: ${params.settings.emergencyPhone}
- Helpline: ${params.settings.helplinePhone}
- Pharmacy: ${params.settings.pharmacyHours}
- Visiting Hours: ${params.settings.visitingHours}
- Specialists:
- ${doctorSummary}`;

  const safeHistory = params.history.slice(-10);
  const inputSteps: Array<
    | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
    | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
  > = [];

  for (const turn of safeHistory) {
    if (turn.role === 'user') {
      inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: turn.text.slice(0, 1200) }] });
    } else {
      inputSteps.push({ type: 'model_output', content: [{ type: 'text', text: turn.text.slice(0, 1500) }] });
    }
  }
  inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: params.message.slice(0, 1500) }] });

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: inputSteps,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: { type: 'string', description: 'Helpful, empathetic plain-text response in the requested language.' },
          suggestedDepartment: { type: 'string', description: 'Exact matching hospital department name, or empty string.' },
          isEmergency: { type: 'boolean', description: 'True if symptoms could indicate a medical emergency.' },
          emergencyNote: { type: 'string', description: 'Urgent emergency warning if isEmergency is true, otherwise empty string.' },
          offerBooking: { type: 'boolean', description: 'True if suggesting a routine appointment booking is helpful and not an emergency.' },
        },
        required: ['reply', 'suggestedDepartment', 'isEmergency', 'emergencyNote', 'offerBooking'],
      },
    },
  });

  const parsed = parseJsonSafely<AssistantReply>(interaction.output_text, 'Empty assistant response.');
  const validDept = params.departments.find(
    (d) => d.name.toLowerCase() === (parsed.suggestedDepartment || '').trim().toLowerCase(),
  );
  const isEmergency = Boolean(parsed.isEmergency || keywordEmergency);
  const defaultEmergencyNote =
    params.language === 'hi'
      ? `संभावित आपातकालीन स्थिति: कृपया तुरंत 112 या हमारे 24/7 इमरजेंसी डेस्क (${params.settings.emergencyPhone}) पर कॉल करें, या नजदीकी आपातकालीन विभाग में जाएं।`
      : `Possible medical emergency: Please call 112 or our 24/7 Emergency Desk (${params.settings.emergencyPhone}) immediately, or go to the nearest emergency department.`;

  return {
    reply: parsed.reply || defaultEmergencyNote,
    suggestedDepartment: isEmergency ? 'Emergency Medicine' : validDept?.name || '',
    isEmergency,
    emergencyNote: isEmergency ? parsed.emergencyNote || defaultEmergencyNote : '',
    offerBooking: isEmergency ? false : Boolean(parsed.offerBooking),
  };
}

export async function runFaqAnswer(params: {
  question: string;
  settings: HospitalSettings;
  departments: Department[];
}): Promise<{ answer: string; suggestedDepartment: string }> {
  const ai = getClient();
  if (!ai) throw new Error('NOT_CONFIGURED');

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: params.question.slice(0, 800),
    system_instruction: `Answer this hospital visitor FAQ concisely in 2-4 sentences using only these hospital facts:
Name: ${params.settings.legalName}
OPD Hours: ${params.settings.opdHours}
Emergency: ${params.settings.emergencyHours} (${params.settings.emergencyPhone})
Helpline: ${params.settings.helplinePhone}
Visiting Hours: ${params.settings.visitingHours}
Pharmacy: ${params.settings.pharmacyHours}
Departments: ${params.departments.map((d) => d.name).join(', ')}
Do not diagnose or prescribe medications. If clinical or emergency, advise calling emergency services or speaking with a doctor.`,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          suggestedDepartment: { type: 'string' },
        },
        required: ['answer', 'suggestedDepartment'],
      },
    },
  });

  return parseJsonSafely<{ answer: string; suggestedDepartment: string }>(interaction.output_text, 'Empty FAQ response.');
}

export async function categorizeEnquiryWithAi(
  enquiry: ContactEnquiry,
  departmentNames: string[],
): Promise<{
  category: string;
  urgency: 'Low' | 'Medium' | 'High';
  suggestedDepartment: string;
  summary: string;
}> {
  const ai = getClient();
  if (!ai) throw new Error('NOT_CONFIGURED');

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: `Subject: ${enquiry.subject}\nMessage: ${enquiry.message}`,
    system_instruction: `You assist hospital administration with triaging incoming contact enquiries. Do not make clinical diagnoses or prescribe treatment.
Choose category strictly from: Appointment, Emergency Info, Billing & Insurance, Diagnostics, Feedback, General, Technical.
Choose urgency strictly from: Low, Medium, High.
Choose suggestedDepartment strictly from: ${departmentNames.join(', ')}, or "Administration".
Write a neutral 1-sentence administrative summary.`,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          urgency: { type: 'string', enum: ['Low', 'Medium', 'High'] },
          suggestedDepartment: { type: 'string' },
          summary: { type: 'string' },
        },
        required: ['category', 'urgency', 'suggestedDepartment', 'summary'],
      },
    },
  });

  return parseJsonSafely(interaction.output_text, 'Empty categorization response.');
}

export async function analyzeFeedbackWithAi(
  feedbackList: PatientFeedback[],
): Promise<{
  overallSentiment: string;
  summary: string;
  strengths: string[];
  improvements: string[];
  items: Array<{ feedbackId: string; sentiment: 'Positive' | 'Neutral' | 'Needs Attention' }>;
}> {
  const ai = getClient();
  if (!ai) throw new Error('NOT_CONFIGURED');

  const serialized = feedbackList
    .slice(0, 40)
    .map((f) => `[${f.feedbackId}] Dept: ${f.departmentName} | Rating: ${f.rating}/5 | Comment: ${f.comment}`)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: serialized || 'No feedback entries yet.',
    system_instruction: `Analyze anonymized patient experience feedback for hospital administration. Do not give clinical advice. Return sentiment per feedbackId strictly as Positive, Neutral, or Needs Attention, plus an executive summary, up to 3 strengths, and up to 3 improvement opportunities.`,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          overallSentiment: { type: 'string' },
          summary: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          improvements: { type: 'array', items: { type: 'string' } },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                feedbackId: { type: 'string' },
                sentiment: { type: 'string', enum: ['Positive', 'Neutral', 'Needs Attention'] },
              },
              required: ['feedbackId', 'sentiment'],
            },
          },
        },
        required: ['overallSentiment', 'summary', 'strengths', 'improvements', 'items'],
      },
    },
  });

  return parseJsonSafely(interaction.output_text, 'Empty sentiment response.');
}

export async function generateAdminReportSummary(
  stats: AdminStats,
  enquiryCategories: Record<string, number>,
): Promise<{
  headline: string;
  overview: string;
  highlights: string[];
  recommendations: string[];
}> {
  const ai = getClient();
  if (!ai) throw new Error('NOT_CONFIGURED');

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: JSON.stringify({ stats, enquiryCategories }),
    system_instruction: `You are an operational reporting assistant for hospital administrators. Based strictly on these aggregated, non-PHI operational metrics, write a concise executive summary: a headline, a 2-3 sentence overview, up to 4 factual highlights, and up to 3 operational service recommendations (scheduling, staffing, enquiry follow-up). Never invent metrics or make clinical decisions.`,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          overview: { type: 'string' },
          highlights: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
        },
        required: ['headline', 'overview', 'highlights', 'recommendations'],
      },
    },
  });

  return parseJsonSafely(interaction.output_text, 'Empty report summary response.');
}
