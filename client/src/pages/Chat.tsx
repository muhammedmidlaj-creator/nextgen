import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, copyText, errorText, formatDate, streamChat } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { Markdown } from '../components/Markdown';
import { Icon } from '../components/Shell';
import { Badge, Button, EmptyState, ErrorNote, InfoNote, Input, LoadingBlock, Modal, Spinner, Textarea, cn, useToast } from '../components/ui';

interface Conversation {
  id: string;
  title: string;
  mode: string;
  model: string;
  pinned: boolean;
  archived: boolean;
  messageCount: number;
  preview: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model?: string;
  isDemo?: boolean;
  createdAt: string;
  attachments?: Array<{ name?: string; kind?: string }>;
  streaming?: boolean;
}

interface Attachment {
  kind: 'image' | 'text';
  name: string;
  mimeType: string;
  dataUrl?: string;
  text?: string;
}

interface AiStatus {
  provider?: string;
  model?: string;
  configured?: boolean;
  demo?: boolean;
  status?: string;
  noteEn?: string;
  noteMl?: string;
}

const SUGGESTIONS: Array<{ en: string; ml: string }> = [
  { en: 'Explain subnetting with a /26 example, step by step.', ml: '/26 ഉദാഹരണത്തോടെ സബ്‌നെറ്റിംഗ് ഘട്ടം ഘട്ടമായി വിശദീകരിക്കുക.' },
  { en: 'Why does Termux show "command not found"?', ml: 'Termux-ൽ "command not found" വരുന്നത് എന്തുകൊണ്ട്?' },
  { en: 'How do I secure my home Wi-Fi router?', ml: 'എന്റെ വീട്ടിലെ Wi-Fi റൂട്ടർ എങ്ങനെ സുരക്ഷിതമാക്കാം?' },
  { en: 'Explain SQL injection defensively with a safe code example.', ml: 'SQL injection പ്രതിരോധ കാഴ്ചപ്പടിൽ സുരക്ഷിത കോഡ് ഉദാഹരണത്തോടെ വിശദീകരിക്കുക.' },
  { en: 'Walk me through reading an SSH auth log.', ml: 'SSH auth ലോഗ് വായിക്കുന്നത് എങ്ങനെയെന്ന് പഠിപ്പിക്കുക.' },
];

export function ChatPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const { settings } = useAuth();
  const { t, pick, mode, aiLanguage } = useI18n();
  const { push } = useToast();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [listOpen, setListOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const result = await api<{ conversations: Conversation[] }>('/conversations');
      setConversations(result.conversations ?? []);
    } catch (err) {
      setError(errorText(err, mode));
    } finally {
      setLoadingList(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    api<AiStatus>('/ai/status')
      .then(setStatus)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      return;
    }
    let active = true;
    setLoadingThread(true);
    setError(null);
    api<{ messages: ChatMessage[] }>(`/conversations/${conversationId}`)
      .then((result) => {
        if (active) setMessages(result.messages ?? []);
      })
      .catch((err) => {
        if (active) setError(errorText(err, mode));
      })
      .finally(() => {
        if (active) setLoadingThread(false);
      });
    return () => {
      active = false;
    };
  }, [conversationId, mode]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, streaming]);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === conversationId) ?? null,
    [conversations, conversationId],
  );

  const send = async (text: string, options: { regenerate?: boolean } = {}) => {
    const trimmed = text.trim();
    if (streaming) return;
    if (!options.regenerate && trimmed.length === 0 && attachments.length === 0) return;

    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;

    if (!options.regenerate) {
      setMessages((prev) => [
        ...prev,
        { id: `local-${Date.now()}`, role: 'user', content: trimmed, createdAt: new Date().toISOString() },
        { id: `pending-${Date.now()}`, role: 'assistant', content: '', createdAt: new Date().toISOString(), streaming: true },
      ]);
      setInput('');
    } else {
      setMessages((prev) => {
        const lastAssistant = [...prev].reverse().find((message) => message.role === 'assistant');
        const filtered = lastAssistant ? prev.filter((message) => message.id !== lastAssistant.id) : prev;
        return [...filtered, { id: `pending-${Date.now()}`, role: 'assistant', content: '', createdAt: new Date().toISOString(), streaming: true }];
      });
    }

    const sentAttachments = options.regenerate ? [] : attachments;
    if (!options.regenerate) setAttachments([]);
    setStreaming(true);

    let accumulated = '';
    let newConversationId: string | null = null;

    await streamChat(
      {
        conversationId: conversationId ?? null,
        message: options.regenerate ? '' : trimmed,
        regenerate: options.regenerate === true,
        language: aiLanguage,
        style: settings.aiStyle,
        mode: 'assistant',
        attachments: sentAttachments,
      },
      {
        onEvent: (event) => {
          if (event.type === 'meta') {
            if (typeof event.conversationId === 'string') newConversationId = event.conversationId;
            if (typeof event.model === 'string') setStatus((prev) => ({ ...(prev ?? {}), model: event.model as string }));
          }
          if (event.type === 'delta' && typeof event.text === 'string') {
            accumulated += event.text;
            setMessages((prev) =>
              prev.map((message) => (message.streaming ? { ...message, content: accumulated } : message)),
            );
          }
          if (event.type === 'error') {
            setError(mode === 'en' ? event.messageEn ?? 'AI error' : mode === 'ml' ? event.messageMl ?? 'AI പിശക്' : `${event.messageEn} / ${event.messageMl}`);
          }
          if (event.type === 'done') {
            setMessages((prev) =>
              prev.map((message) =>
                message.streaming
                  ? {
                      ...message,
                      id: String(event.messageId ?? message.id),
                      content: accumulated || message.content,
                      streaming: false,
                      isDemo: Boolean(event.demo),
                      model: event.model,
                    }
                  : message,
              ),
            );
          }
        },
        onError: (err) => setError(errorText(err, mode)),
        onFinish: () => {
          setStreaming(false);
          abortRef.current = null;
          if (newConversationId && newConversationId !== conversationId) {
            navigate(`/app/chat/${newConversationId}`, { replace: true });
          }
          void loadConversations();
        },
      },
      controller.signal,
    );
  };

  const stop = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setMessages((prev) => prev.map((message) => (message.streaming ? { ...message, streaming: false } : message)));
  };

  const onPickFiles = async (files: FileList | null) => {
    if (!files) return;
    const next: Attachment[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      if (file.size > 1_500_000) {
        push(t('File is too large (max 1.2 MB per file).', 'ഫയൽ വളരെ വലുതാണ് (പരമാവധി 1.2 MB).'), 'error');
        continue;
      }
      if (file.type.startsWith('image/')) {
        const dataUrl = await readAsDataUrl(file);
        if (dataUrl) next.push({ kind: 'image', name: file.name, mimeType: file.type, dataUrl });
      } else {
        const text = await file.text();
        next.push({ kind: 'text', name: file.name, mimeType: file.type || 'text/plain', text });
      }
    }
    setAttachments((prev) => [...prev, ...next].slice(0, 4));
  };

  const createNew = () => {
    setMessages([]);
    setInput('');
    setAttachments([]);
    setError(null);
    setListOpen(false);
    navigate('/app/chat');
    textareaRef.current?.focus();
  };

  const removeConversation = async (conversation: Conversation) => {
    if (!window.confirm(t('Delete this conversation?', 'ഈ സംഭാഷണം ഇല്ലാതാക്കണോ?'))) return;
    try {
      await api(`/conversations/${conversation.id}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((item) => item.id !== conversation.id));
      if (conversation.id === conversationId) navigate('/app/chat');
      push(t('Conversation deleted.', 'സംഭാഷണം ഇല്ലാതാക്കി.'), 'success');
    } catch (err) {
      push(errorText(err, mode), 'error');
    }
  };

  const saveRename = async () => {
    if (!renameTarget) return;
    const title = renameValue.trim();
    if (title.length < 2) return;
    try {
      await api(`/conversations/${renameTarget.id}`, { method: 'PATCH', body: { title } });
      setConversations((prev) => prev.map((item) => (item.id === renameTarget.id ? { ...item, title } : item)));
      setRenameTarget(null);
      push(t('Conversation renamed.', 'സംഭാഷണം പേരുമാറ്റി.'), 'success');
    } catch (err) {
      push(errorText(err, mode), 'error');
    }
  };

  const clearConversation = async () => {
    if (!conversationId) return;
    if (!window.confirm(t('Clear all messages in this conversation?', 'ഈ സംഭാഷണത്തിലെ എല്ലാ സന്ദേശങ്ങളും മായ്ക്കണോ?'))) return;
    try {
      await api(`/conversations/${conversationId}/messages`, { method: 'DELETE' });
      setMessages([]);
      push(t('Conversation cleared.', 'സംഭാഷണം മായ്ച്ചു.'), 'success');
      void loadConversations();
    } catch (err) {
      push(errorText(err, mode), 'error');
    }
  };

  const demo = Boolean(status?.demo || status?.configured === false);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="p-2">
        <Button className="w-full" onClick={createNew}>
          <Icon name="spark" size={16} /> {t('New chat', 'പുതിയ ചാറ്റ്')}
        </Button>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto px-2 pb-2">
        {loadingList ? (
          <div className="space-y-2 p-1">
            <div className="skeleton h-9 w-full" />
            <div className="skeleton h-9 w-full" />
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-2 py-3 text-xs text-[var(--muted)]">{t('No conversations yet.', 'സംഭാഷണങ്ങൾ ഇല്ല.')}</p>
        ) : (
          conversations.map((conversation) => (
            <div
              key={conversation.id}
              className={cn(
                'group mb-1 rounded-lg border px-2 py-1.5 transition-colors',
                conversation.id === conversationId
                  ? 'border-[var(--accent)]/40 bg-[var(--accent)]/10'
                  : 'border-transparent hover:border-[var(--line)] hover:bg-[var(--surface-2)]',
              )}
            >
              <Link to={`/app/chat/${conversation.id}`} className="block" onClick={() => setListOpen(false)}>
                <p className="line-clamp-2 text-[0.82rem] font-medium text-[var(--ink)]">{conversation.title}</p>
                <p className="text-[0.68rem] text-[var(--muted)]">
                  {conversation.messageCount} {t('messages', 'സന്ദേശങ്ങൾ')}
                </p>
              </Link>
              <div className="mt-1 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setRenameTarget(conversation);
                    setRenameValue(conversation.title);
                  }}
                  aria-label={t('Rename conversation', 'പേരുമാറ്റുക')}
                >
                  ✎
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeConversation(conversation)} aria-label={t('Delete conversation', 'ഇല്ലാതാക്കുക')}>
                  🗑
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="fade-in">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[var(--ink)]">{t('AI Assistant', 'AI അസിസ്റ്റന്റ്')}</h1>
          <p className="text-xs text-[var(--muted)]">
            {status?.model ? `${status.provider ?? 'AI'} · ${status.model}` : t('Checking AI connection…', 'AI കണക്ഷൻ പരിശോധിക്കുന്നു…')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {demo ? <Badge tone="warn">{t('Demo mode', 'ഡെമോ മോഡ്')}</Badge> : <Badge tone="accent">{t('AI connected', 'AI ബന്ധിപ്പിച്ചു')}</Badge>}
          <button type="button" className="btn btn-outline btn-sm lg:hidden" onClick={() => setListOpen(true)}>
            {t('Chats', 'ചാറ്റുകൾ')}
          </button>
          {conversationId ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearConversation}>
              {t('Clear', 'മായ്ക്കുക')}
            </button>
          ) : null}
        </div>
      </div>

      {demo ? (
        <div className="mb-3">
          <InfoNote>
            {pick(
              'No AI provider key is configured on the server, so answers come from the built-in learning knowledge base. Add GEMINI_API_KEY in the environment settings to enable live Gemini responses.',
              'സെർവറിൽ AI പ്രൊവൈഡർ കീ ക്രമീകരിച്ചിട്ടില്ല, അതിനാൽ ഉത്തരങ്ങൾ അന്തർനിർമ്മിത പഠന വിജ്ഞാനകോശത്തിൽ നിന്നാണ്. ലൈവ് Gemini മറുപടികൾക്ക് GEMINI_API_KEY ചേർക്കുക.',
            )}
          </InfoNote>
        </div>
      ) : null}

      {listOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setListOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[80vw] max-w-xs border-r border-[var(--line)] bg-[var(--surface)]">{sidebar}</div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <aside className="hidden max-h-[calc(100vh-11rem)] overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]/70 lg:block">{sidebar}</aside>

        <section className="flex min-h-[calc(100vh-11rem)] flex-col rounded-xl border border-[var(--line)] bg-[var(--surface)]/70">
          <div className="scroll-thin flex-1 overflow-y-auto px-3 py-4 sm:px-5">
            {loadingThread ? (
              <LoadingBlock rows={4} label={t('Loading conversation…', 'സംഭാഷണം ലോഡ് ചെയ്യുന്നു…')} />
            ) : messages.length === 0 ? (
              <div className="mx-auto max-w-2xl py-6">
                <div className="mb-4 text-center">
                  <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--accent)]/12 text-[var(--accent)]">
                    <Icon name="chat" size={24} />
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--ink)]">{t('Ask anything about cybersecurity', 'സൈബർ സുരക്ഷയെക്കുറിച്ച് എന്തും ചോദിക്കാം')}</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {pick(
                      'Networking, Linux, Termux, Python, web security and defensive practice — explained in your selected language.',
                      'നെറ്റ്‌വർക്കിംഗ്, Linux, Termux, Python, വെബ് സുരക്ഷ, പ്രതിരോധ പ്രാക്ടീസ് — നിങ്ങളുടെ ഭാഷയിൽ.',
                    )}
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion.en}
                      type="button"
                      className="panel p-3 text-left text-sm text-[var(--ink-soft)] transition-colors hover:border-[var(--accent)]/40"
                      onClick={() => {
                        setInput(pick(suggestion.en, suggestion.ml));
                        textareaRef.current?.focus();
                      }}
                    >
                      {pick(suggestion.en, suggestion.ml)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-4">
                {messages.map((message) => (
                  <MessageBubble key={message.id} message={message} onRegenerate={() => void send('', { regenerate: true })} canRegenerate={!streaming} />
                ))}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {error ? (
            <div className="px-3 pb-2 sm:px-5">
              <ErrorNote>{error}</ErrorNote>
            </div>
          ) : null}

          <div className="border-t border-[var(--line)] p-3 sm:p-4">
            {attachments.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-2">
                {attachments.map((attachment, index) => (
                  <span key={`${attachment.name}-${index}`} className="badge badge-cyan">
                    {attachment.kind === 'image' ? '🖼' : '📄'} {attachment.name}
                    <button type="button" className="ml-1 text-[var(--muted)]" onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== index))} aria-label="Remove attachment">
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
            <div className="flex items-end gap-2">
              <label className="btn btn-ghost btn-sm shrink-0 cursor-pointer" title={t('Attach screenshot or code file', 'സ്ക്രീൻഷോട്ട് അല്ലെങ്കിൽ കോഡ് ഫയൽ ചേർക്കുക')}>
                <Icon name="spark" size={16} />
                <input type="file" className="hidden" accept="image/png,image/jpeg,image/webp,image/gif,.txt,.md,.py,.js,.ts,.sql,.json,.html,.css,.sh,.log" multiple onChange={(event) => void onPickFiles(event.target.files)} />
              </label>
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                placeholder={pick('Ask a question… (Shift+Enter for a new line)', 'ഒരു ചോദ്യം ചോദിക്കുക… (പുതിയ വരിക്ക് Shift+Enter)')}
                className="max-h-40 min-h-[44px]"
                rows={2}
                aria-label={t('Message', 'സന്ദേശം')}
              />
              {streaming ? (
                <Button variant="outline" onClick={stop} className="shrink-0">
                  {t('Stop', 'നിർത്തുക')}
                </Button>
              ) : (
                <Button onClick={() => void send(input)} disabled={input.trim().length === 0 && attachments.length === 0} className="shrink-0">
                  {t('Send', 'അയക്കുക')}
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-[0.68rem] text-[var(--muted)]">
              {pick(
                'Educational guidance only. Commands shown are never executed on this server.',
                'പഠന സഹായം മാത്രം. കാണിക്കുന്ന കമാൻഡുകൾ ഈ സെർവറിൽ പ്രവർത്തിപ്പിക്കുന്നില്ല.',
              )}
            </p>
          </div>
        </section>
      </div>

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title={t('Rename conversation', 'സംഭാഷണം പേരുമാറ്റുക')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRenameTarget(null)}>
              {t('Cancel', 'റദ്ദാക്കുക')}
            </Button>
            <Button onClick={saveRename}>{t('Save', 'സേവ്')}</Button>
          </>
        }
      >
        <Input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} maxLength={120} autoFocus />
      </Modal>

      {activeConversation ? (
        <p className="mt-2 text-center text-[0.68rem] text-[var(--muted)]">
          {t('Last updated', 'അവസാനം അപ്ഡേറ്റ് ചെയ്തത്')}: {formatDate(activeConversation.updatedAt, mode === 'ml' ? 'ml' : 'en')}
        </p>
      ) : null}
    </div>
  );
}

function MessageBubble({ message, onRegenerate, canRegenerate }: { message: ChatMessage; onRegenerate: () => void; canRegenerate: boolean }) {
  const { t } = useI18n();
  const { push } = useToast();
  const isUser = message.role === 'user';

  return (
    <div className={cn('flex gap-2.5', isUser ? 'flex-row-reverse' : 'flex-row')}>
      <div
        className={cn(
          'mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[0.7rem] font-bold',
          isUser ? 'bg-[var(--surface-3)] text-[var(--ink)]' : 'bg-[var(--accent)]/15 text-[var(--accent)]',
        )}
        aria-hidden="true"
      >
        {isUser ? 'You' : <Icon name="shield" size={16} />}
      </div>
      <div className={cn('min-w-0 max-w-full flex-1', isUser && 'flex flex-col items-end')}>
        <div
          className={cn(
            'w-full rounded-xl border px-3.5 py-2.5',
            isUser ? 'border-[var(--line-strong)] bg-[var(--surface-2)]' : 'border-[var(--line)] bg-[var(--surface)]',
          )}
        >
          {message.content ? <Markdown content={message.content} /> : message.streaming ? <span className="inline-flex items-center gap-2 text-sm text-[var(--muted)]"><Spinner size={14} /> {t('Thinking…', 'ചിന്തിക്കുന്നു…')}</span> : null}
        </div>
        <div className={cn('mt-1 flex items-center gap-2', isUser ? 'justify-end' : 'justify-start')}>
          {!isUser ? (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyText(message.content).then((ok) => push(ok ? t('Copied.', 'പകർത്തി.') : t('Copy failed.', 'പകർത്താനായില്ല.'), ok ? 'success' : 'error'))}>
                {t('Copy', 'പകർത്തുക')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onRegenerate} disabled={!canRegenerate || message.streaming}>
                {t('Regenerate', 'വീണ്ടും ഉണ്ടാക്കുക')}
              </button>
              {message.isDemo ? <Badge tone="warn">{t('Demo', 'ഡെമോ')}</Badge> : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function readAsDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}
