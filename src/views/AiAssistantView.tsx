import { useState } from 'react';
import { Bot, Send, ShieldAlert } from 'lucide-react';
import { useEduVault } from '../context/EduVaultContext';
import { calculateAcademicSummary } from '../domain/eduvaultEngine';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const STARTER_PROMPTS = [
  'What is the current status of my service requests?',
  'How do I apply for a bonafide certificate for an internship?',
  'Summarize my attendance alerts and pending fees.',
  'Which documents in my vault still need verification?',
];

export function AiAssistantView() {
  const { currentUser, academics, requests, documents, fees, workflows } = useEduVault();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hello ${currentUser.displayName}. I can help you check your request statuses, locate vault documents, review academic summaries, or guide you to the right institutional service.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myAcademics = academics.filter((a) => a.ownerId === currentUser.uid);
  const summary = calculateAcademicSummary(myAcademics);
  const myRequests = requests.filter((r) => r.ownerId === currentUser.uid);
  const myDocs = documents.filter((d) => d.ownerId === currentUser.uid);
  const pendingFeesTotal = fees
    .filter((f) => f.ownerId === currentUser.uid && f.status !== 'Paid')
    .reduce((sum, f) => sum + f.amount, 0);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
          context: {
            userRole: currentUser.role,
            userName: currentUser.displayName,
            department: currentUser.department,
            enrollmentId: currentUser.enrollmentId,
            attendancePercent: summary.overallAttendance,
            gpa: summary.gpa,
            pendingRequestsCount: myRequests.filter((r) => r.status !== 'Completed').length,
            recentRequests: myRequests.slice(0, 5).map((r) => ({
              requestCode: r.requestCode,
              serviceType: r.serviceType,
              status: r.status,
              assignedRole: r.assignedRole,
            })),
            pendingFeesTotal,
            documentCount: myDocs.length,
            availableServices: workflows.map((w) => w.serviceType),
          },
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'AI Assistant could not respond.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="max-w-4xl space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-start gap-3">
        <ShieldAlert className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs text-slate-600 leading-relaxed">
          <strong className="text-[#0F1E36]">Advisory Assistant:</strong> EduVault AI answers questions strictly from your authorized institutional context and workflow rules. Official approvals, grade changes, and document verifications are always performed by authorized staff.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-[540px]">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2.5">
          <Bot className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0F1E36]">EduVault AI Assistant</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#0F1E36] text-white'
                    : 'bg-[#F4F6FA] border border-slate-200 text-[#0F172A]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-[#F4F6FA] border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-500">
                Reviewing your EduVault context...
              </div>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
            >
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-2.5 border-t border-slate-100 flex flex-wrap gap-2">
          {STARTER_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendMessage(p)}
              disabled={loading}
              className="text-xs px-2.5 py-1 bg-[#F4F6FA] hover:bg-slate-200/70 text-slate-700 rounded border border-slate-200 transition-colors"
            >
              {p}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 flex gap-2">
          <label htmlFor="ai-chat-input" className="sr-only">
            Ask EduVault AI Assistant
          </label>
          <input
            id="ai-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about certificates, documents, attendance, fees, or procedures..."
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
