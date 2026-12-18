import { AlertTriangle, ArrowRight, MessageSquare, Send, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useUI } from '../context/UIContext';
import { useRouter } from '../hooks/useRouter';
import { ApiError, api } from '../services/api';
import type { ChatMessage } from '../types/hospital';

const STARTERS_EN = [
  'Which department handles recurring knee pain?',
  'What are your OPD and diagnostic lab hours?',
  'How do I prepare for a fasting blood test?',
];

const STARTERS_HI = [
  'लगातार सिरदर्द के लिए किस विभाग में दिखाएं?',
  'अस्पताल का ओपीडी समय क्या है?',
  'अपॉइंटमेंट कैसे बुक करें?',
];

function createWelcomeMessage(lang: 'en' | 'hi'): ChatMessage {
  return {
    id: `welcome-${lang}`,
    role: 'assistant',
    text:
      lang === 'hi'
        ? 'नमस्ते! मैं निरामया अस्पताल का AI स्वास्थ्य सहायक हूँ। मैं सामान्य स्वास्थ्य जानकारी, सही विभाग का सुझाव, अस्पताल की सेवाओं और अपॉइंटमेंट बुकिंग में आपकी मदद कर सकता हूँ। कृपया ध्यान दें कि मैं बीमारी का निदान या दवा नहीं लिख सकता।'
        : 'Hello. I am the Niramaya Hospital Health Assistant. Ask me about general symptoms, which department to visit, hospital hours, or booking an appointment. I provide general information only and cannot diagnose conditions or prescribe medicines.',
    timestamp: new Date().toISOString(),
  };
}

export function AIAssistantWidget() {
  const { assistantOpen, assistantPrompt, openAssistant, closeAssistant, clearAssistantPrompt, openEmergency } = useUI();
  const { catalog } = useHospital();
  const { navigate } = useRouter();
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage('en')]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, assistantOpen]);

  useEffect(() => {
    if (assistantOpen && assistantPrompt) {
      setInput(assistantPrompt);
      clearAssistantPrompt();
    }
  }, [assistantOpen, assistantPrompt, clearAssistantPrompt]);

  useEffect(() => {
    if (!assistantOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAssistant();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [assistantOpen, closeAssistant]);

  const switchLanguage = (nextLang: 'en' | 'hi') => {
    setLanguage(nextLang);
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id.startsWith('welcome-')) {
        return [createWelcomeMessage(nextLang)];
      }
      return prev;
    });
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;
    setErrorText(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    const history = messages
      .filter((m) => !m.id.startsWith('welcome-'))
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await api.aiChat({ message: trimmed, language, history });
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        suggestedDepartment: res.suggestedDepartment,
        isEmergency: res.isEmergency,
        emergencyNote: res.emergencyNote,
        offerBooking: res.offerBooking,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      if (err instanceof ApiError && err.payload?.isEmergency) {
        const phone = String(err.payload.emergencyPhone || catalog?.settings.emergencyPhone || '112');
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text:
              language === 'hi'
                ? 'आपके संदेश में संभावित आपातकालीन लक्षण दिख रहे हैं। कृपया तुरंत चिकित्सा सहायता लें।'
                : 'Your message mentions symptoms that may require urgent emergency care.',
            isEmergency: true,
            emergencyNote: `Call 112 or our 24/7 Emergency Desk (${phone}) immediately, or visit the nearest emergency department.`,
            timestamp: new Date().toISOString(),
          },
        ]);
      } else {
        setErrorText(err instanceof Error ? err.message : 'Unable to reach the assistant right now.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleBookDepartment = (departmentName: string) => {
    const match = catalog?.departments.find((d) => d.name.toLowerCase() === departmentName.toLowerCase());
    closeAssistant();
    navigate('/book', match ? { departmentId: match.departmentId } : undefined);
  };

  if (!assistantOpen) {
    return (
      <button
        type="button"
        onClick={() => openAssistant()}
        aria-label="Open AI Health Assistant"
        className="fixed right-4 bottom-4 z-40 inline-flex h-12 items-center gap-2.5 rounded-xl border border-clinical-700 bg-clinical-600 px-4 text-sm font-medium text-white shadow-lg transition-colors hover:bg-clinical-700 sm:right-6 sm:bottom-6"
      >
        <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">Health Assistant</span>
      </button>
    );
  }

  const starters = language === 'hi' ? STARTERS_HI : STARTERS_EN;

  return (
    <aside
      aria-label="AI Healthcare Assistant"
      className="fixed right-3 bottom-3 z-50 flex h-[min(600px,calc(100vh-5.5rem))] w-[min(410px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-line-200 bg-white shadow-2xl sm:right-6 sm:bottom-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-line-200 bg-clinical-700 px-4 py-3.5 text-white">
        <div className="min-w-0">
          <h2 className="truncate font-display text-sm font-semibold">Health Assistant</h2>
          <p className="truncate text-xs text-clinical-100">
            {language === 'hi' ? 'सामान्य जानकारी · निदान नहीं' : 'General guidance · Not a diagnosis'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex rounded-lg bg-clinical-800/80 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => switchLanguage('en')}
              className={`rounded-md px-2 py-1 font-medium transition-colors ${
                language === 'en' ? 'bg-white text-clinical-800' : 'text-clinical-100 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => switchLanguage('hi')}
              className={`rounded-md px-2 py-1 font-medium transition-colors ${
                language === 'hi' ? 'bg-white text-clinical-800' : 'text-clinical-100 hover:text-white'
              }`}
            >
              हिंदी
            </button>
          </div>
          <button
            type="button"
            onClick={closeAssistant}
            aria-label="Close Health Assistant"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-clinical-100 hover:bg-clinical-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto bg-surface-50 p-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-clinical-600 text-white'
                  : 'border border-line-200 bg-white text-ink-900'
              }`}
            >
              {msg.isEmergency && msg.emergencyNote && (
                <div className="mb-2.5 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    <p className="font-medium leading-snug">{msg.emergencyNote}</p>
                  </div>
                  <button
                    type="button"
                    onClick={openEmergency}
                    className="mt-2 font-semibold text-red-800 underline underline-offset-2"
                  >
                    {language === 'hi' ? 'आपातकालीन संपर्क देखें' : 'Open Emergency Contacts'}
                  </button>
                </div>
              )}

              <p className="whitespace-pre-line">{msg.text}</p>

              {!msg.isEmergency && (msg.suggestedDepartment || msg.offerBooking) && (
                <div className="mt-3 border-t border-line-200 pt-2.5 text-xs">
                  {msg.suggestedDepartment && (
                    <p className="text-ink-600">
                      {language === 'hi' ? 'सुझाया गया विभाग: ' : 'Suggested department: '}
                      <span className="font-semibold text-ink-900">{msg.suggestedDepartment}</span>
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => handleBookDepartment(msg.suggestedDepartment || '')}
                    className="mt-1.5 inline-flex items-center gap-1 font-medium text-clinical-700 hover:underline"
                  >
                    <span>{language === 'hi' ? 'अपॉइंटमेंट बुक करें' : 'Book Appointment'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex items-start">
            <div className="rounded-xl border border-line-200 bg-white px-3.5 py-2.5 text-xs text-ink-500">
              {language === 'hi' ? 'उत्तर तैयार किया जा रहा है…' : 'Preparing response…'}
            </div>
          </div>
        )}

        {errorText && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {errorText}
          </div>
        )}

        {messages.length === 1 && !sending && (
          <div className="space-y-1.5 pt-1">
            <p className="text-xs text-ink-500">{language === 'hi' ? 'सामान्य प्रश्न:' : 'Common questions:'}</p>
            {starters.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="block w-full rounded-lg border border-line-200 bg-white px-3 py-2 text-left text-xs text-ink-700 transition-colors hover:border-clinical-200 hover:bg-clinical-50 hover:text-clinical-800"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t border-line-200 bg-white p-3">
        <div className="flex items-center gap-2">
          <label htmlFor="ai-chat-input" className="sr-only">
            Ask a healthcare question
          </label>
          <input
            id="ai-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={language === 'hi' ? 'अपना सवाल लिखें…' : 'Ask about symptoms, doctors, or hours…'}
            disabled={sending}
            maxLength={1000}
            className="w-full rounded-lg border border-line-200 bg-surface-50 px-3 py-2 text-sm text-ink-900 placeholder:text-ink-500 focus:border-clinical-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-clinical-600 text-white hover:bg-clinical-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-ink-500">
          {language === 'hi'
            ? 'चिकित्सा आपातकाल में 112 पर कॉल करें। यह डॉक्टर की सलाह का विकल्प नहीं है।'
            : 'For emergencies call 112. Not a substitute for licensed medical care.'}
        </p>
      </form>
    </aside>
  );
}
