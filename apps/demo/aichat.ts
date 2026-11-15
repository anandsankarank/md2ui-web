/**
 * A-MarkdownUI AI Chat Studio (Web)
 * Complete feature parity with iOS AIChatView.swift and Android AIChatScreen.kt
 */

export interface LLMProviderConfig {
  id: string;
  label: string;
  defaultModel: string;
  requiresKey: boolean;
  keyPlaceholder: string;
  storageKey?: string;
}

export const LLM_PROVIDERS: Record<string, LLMProviderConfig> = {
  simulated: {
    id: 'simulated',
    label: '⚡ Simulated Agent (No Key)',
    defaultModel: 'amdui-sim-v1',
    requiresKey: false,
    keyPlaceholder: 'No API Key Required'
  },
  gemini: {
    id: 'gemini',
    label: '✨ Google Gemini',
    defaultModel: 'gemini-3.8-flash',
    requiresKey: true,
    keyPlaceholder: 'Gemini API Key (AIzaSy...)',
    storageKey: 'amdui_key_gemini'
  },
  claude: {
    id: 'claude',
    label: '🎭 Anthropic Claude',
    defaultModel: 'claude-sonnet-4-20250514',
    requiresKey: true,
    keyPlaceholder: 'Claude API Key (sk-ant-...)',
    storageKey: 'amdui_key_claude'
  },
  openai: {
    id: 'openai',
    label: '🧠 ChatGPT (OpenAI)',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    keyPlaceholder: 'OpenAI API Key (sk-...)',
    storageKey: 'amdui_key_openai'
  },
  ollama: {
    id: 'ollama',
    label: '🦙 Local Ollama',
    defaultModel: 'llama3.2',
    requiresKey: false,
    keyPlaceholder: 'Ollama Base URL (http://localhost:11434)',
    storageKey: 'amdui_ollama_url'
  }
};

export const COMPACT_SYSTEM_PROMPT = `You are an AI UI agent that responds exclusively in raw A-MarkdownUI (.mdui) markup (never wrap your entire response in \`\`\`mdui code fences).
In addition to standard Markdown (# headings, **bold**, lists, | tables |), use these 6 A-MarkdownUI directives to build interactive native UIs:

1. STATE (@key): Declare reactive variables at the top of the document:
   @cabin("economy")  @passengers(2)  @items([{"id":"1","name":"Pro Plan","price":49}])
2. INTERPOLATION ({{ }}): Inline variables, math, fallbacks, filters, and styles:
   {{ passengers * 199 | 0 | currency }{.bold, #38bdf8}} (Filters: currency, percent, date, relativeTime, countdown, uppercase)
3. CONTAINERS (:::): Wrap sections in ::: card, ::: grid (auto-responsive for side-by-side cards), ::: row, ::: flow (for buttons & tags), ::: auto, ::: hero, or ::: barChart / ::: lineChart / ::: pieChart (with a pipe table inside). Close every container with :::. Stack mutually exclusive conditional views directly (never wrap conditional tabs inside ::: grid). Add conditionals via ::: card if: @cabin == "business".
4. INPUTS (???): Interactive form controls bound to @id:
   ??? cabin
   typeOf: segmented
   options: ["economy", "business", "first"]
   label: Select Cabin Class
   ???
   (Supported typeOf: text, email, password, number, phone, picker, segmented, toggle, slider, date)
   Add validation: /// email: empty -> "Email is required" or /// confirm: != @password -> "Must match"
5. CONDITIONALS (|||) & LOOPS (~~~):
   - Prefer conditional containers: ::: card if: @cabin == "business" ... :::
   - Or conditional blocks (always close EVERY ||| block with its own |||; use else: inside):
     ||| @cabin == "business"
     Lie-flat suite
     else:
     Standard seat
     |||
   - Loops: ~~~ items as item ... {{ item.name }} ... ~~~
6. ACTIONS:
   - Local state mutation: [+ Passenger](action:set:passengers={{passengers+1}}){secondary} or [Toggle](action:toggle:vip){ghost}
   - Submit / Agent turn trigger: [Confirm Booking](action:submit){primary} or [Select](action:selectFlight){primary}

When the user clicks a submit/named action button, you will receive:
[USER_UI_ACTION] {"action":"...","state":{...}}
Respond with the next interactive .mdui screen reflecting their submitted state.`;

export const STARTER_PROMPTS: Array<{ label: string; prompt: string }> = [
  {
    label: '✈️ Flight Booking',
    prompt: 'Book a flight to Tokyo (HND) for 2 passengers in Business class with seat selection'
  },
  {
    label: '🛍️ Tech Store',
    prompt: 'Tech hardware store with headphones, keyboard, quantity slider, and instant order total'
  },
  {
    label: '🩺 Doctor Appointment',
    prompt: 'Cardiology consultation appointment booking wizard with doctor picker, date, and time slot'
  },
  {
    label: '🔮 Natal Chart',
    prompt: 'Astrological reading intake form asking for place of birth and date of birth'
  },
  {
    label: '📊 KPI Dashboard',
    prompt: 'Cloud infrastructure executive telemetry dashboard with P99 latency, CPU, and incident alerts'
  }
];

export interface ChatMessage {
  id: string;
  isUser: boolean;
  content: string;
  isActionTurn?: boolean;
  displayMode: 'ui' | 'raw';
  telemetry: string;
  state: Record<string, unknown>;
  timestamp: string;
  isRead?: boolean;
}

export class AIChatStudio {
  private container: HTMLElement;
  private messages: ChatMessage[] = [];
  private activeProviderId: string = 'simulated';
  private modelName: string = LLM_PROVIDERS.simulated.defaultModel;
  private isStreaming: boolean = false;
  private messageCounter: number = 0;
  private unreadObserver: IntersectionObserver | null = null;
  private unreadTimers: Map<string, number> = new Map();

  // DOM Elements
  private messagesListEl!: HTMLElement;
  private composerInputEl!: HTMLInputElement;
  private sendBtnEl!: HTMLButtonElement;
  private providerSelectEl!: HTMLSelectElement;
  private modelInputEl!: HTMLInputElement;
  private configModalEl!: HTMLElement;
  private btnFirstUnreadEl!: HTMLButtonElement;

  constructor(container: HTMLElement) {
    this.container = container;
    this.loadSettings();
    this.renderLayout();
    this.bindEvents();
    this.initDefaultWelcome();
  }

  private loadSettings() {
    this.activeProviderId = localStorage.getItem('amdui_llm_provider') || 'simulated';
    const provider = LLM_PROVIDERS[this.activeProviderId] || LLM_PROVIDERS.simulated;
    this.modelName = localStorage.getItem('amdui_llm_model') || provider.defaultModel;
  }

  private saveSettings() {
    localStorage.setItem('amdui_llm_provider', this.activeProviderId);
    localStorage.setItem('amdui_llm_model', this.modelName);
  }

  private getApiKey(providerId: string): string {
    const p = LLM_PROVIDERS[providerId];
    if (!p?.storageKey) return '';
    return (localStorage.getItem(p.storageKey) || '').trim();
  }

  private setApiKey(providerId: string, key: string) {
    const p = LLM_PROVIDERS[providerId];
    if (p?.storageKey) {
      localStorage.setItem(p.storageKey, key.trim());
    }
  }

  private renderLayout() {
    this.container.innerHTML = `
      <div class="aichat-workbench">
        <!-- AI Chat Top Control Bar -->
        <div class="aichat-toolbar">
          <div class="aichat-toolbar-left">
            <div class="provider-pill-wrapper">
              <span class="provider-icon">🤖</span>
              <select id="aichat-provider-select" class="aichat-provider-select" title="Active LLM Provider">
                ${Object.values(LLM_PROVIDERS).map(p => `
                  <option value="${p.id}" ${p.id === this.activeProviderId ? 'selected' : ''}>${p.label}</option>
                `).join('')}
              </select>
            </div>

            <div class="model-badge-wrapper">
              <span class="model-label">Model:</span>
              <input type="text" id="aichat-model-input" class="aichat-model-input" value="${this.modelName}" spellcheck="false" title="Model Identifier">
            </div>

            <button type="button" id="aichat-btn-keys" class="btn-chat-tool" title="Configure API Keys & System Prompt">
              🔑 API Keys
            </button>
          </div>

          <div class="aichat-toolbar-right">
            <button type="button" id="aichat-btn-clear" class="btn-chat-tool" title="Clear Chat History">
              🗑️ Clear Chat
            </button>
          </div>
        </div>

        <!-- Horizontal Starter Prompt Chips -->
        <div class="aichat-starters-scroll">
          <div class="aichat-starters-list">
            <span class="starters-label">Try Prompt:</span>
            ${STARTER_PROMPTS.map((s, idx) => `
              <button type="button" class="starter-chip" data-starter-idx="${idx}">
                ${s.label}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Chat Stream Scroll View -->
        <div class="aichat-viewport-wrapper">
          <div class="aichat-messages-viewport" id="aichat-messages-viewport">
            <div class="aichat-messages-stream" id="aichat-messages-stream"></div>
          </div>
          <button type="button" id="aichat-btn-first-unread" class="btn-first-unread" style="display: none;" title="Scroll to first unread message">
            <span class="unread-icon">↑</span>
            <span>First Unread</span>
          </button>
        </div>

        <!-- Composer Bar -->
        <div class="aichat-composer-bar">
          <div class="composer-inner">
            <input type="text" id="aichat-composer-input" class="aichat-composer-input" placeholder="Ask agent to generate any .mdui screen or trigger an action..." spellcheck="false" autocomplete="off">
            <button type="button" id="aichat-btn-send" class="btn-composer-send">
              <span class="send-label">Send</span>
            </button>
          </div>
        </div>

        <!-- API Keys & Config Modal -->
        <div class="aichat-modal-backdrop" id="aichat-config-modal" style="display: none;">
          <div class="aichat-modal-box">
            <div class="modal-header">
              <div class="modal-title">
                <span>🔑</span>
                <h3>LLM Provider API Keys & Settings</h3>
              </div>
              <button type="button" id="aichat-modal-close" class="btn-close-modal">&times;</button>
            </div>

            <div class="modal-body">
              <div class="config-field-group">
                <label>Active Provider:</label>
                <div class="provider-radio-cards">
                  ${Object.values(LLM_PROVIDERS).map(p => `
                    <label class="provider-card-label ${p.id === this.activeProviderId ? 'active' : ''}">
                      <input type="radio" name="modal-provider" value="${p.id}" ${p.id === this.activeProviderId ? 'checked' : ''}>
                      <span class="provider-card-title">${p.label}</span>
                    </label>
                  `).join('')}
                </div>
              </div>

              <div class="config-field-group">
                <label for="cfg-gemini-key">Google Gemini API Key:</label>
                <input type="password" id="cfg-gemini-key" class="cfg-input" placeholder="AIzaSy..." value="${this.getApiKey('gemini')}">
                <span class="cfg-hint">Stored securely in your local browser storage.</span>
              </div>

              <div class="config-field-group">
                <label for="cfg-claude-key">Anthropic Claude API Key:</label>
                <input type="password" id="cfg-claude-key" class="cfg-input" placeholder="sk-ant-..." value="${this.getApiKey('claude')}">
                <span class="cfg-hint">Uses browser direct-access mode.</span>
              </div>

              <div class="config-field-group">
                <label for="cfg-openai-key">OpenAI / ChatGPT API Key:</label>
                <input type="password" id="cfg-openai-key" class="cfg-input" placeholder="sk-..." value="${this.getApiKey('openai')}">
              </div>

              <div class="config-field-group">
                <label for="cfg-ollama-url">Local Ollama Base URL:</label>
                <input type="text" id="cfg-ollama-url" class="cfg-input" placeholder="http://localhost:11434" value="${localStorage.getItem('amdui_ollama_url') || 'http://localhost:11434'}">
              </div>

              <div class="config-field-group">
                <label for="cfg-system-prompt">Agent System Prompt (A-MDUI Delta Grammar):</label>
                <textarea id="cfg-system-prompt" class="cfg-textarea" rows="6">${localStorage.getItem('amdui_system_prompt') || COMPACT_SYSTEM_PROMPT}</textarea>
                <button type="button" id="cfg-btn-reset-prompt" class="btn-mini-link">Reset Prompt to Standard</button>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" id="aichat-modal-save" class="btn-modal-primary">Save & Apply</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.messagesListEl = this.container.querySelector('#aichat-messages-stream') as HTMLElement;
    this.composerInputEl = this.container.querySelector('#aichat-composer-input') as HTMLInputElement;
    this.sendBtnEl = this.container.querySelector('#aichat-btn-send') as HTMLButtonElement;
    this.providerSelectEl = this.container.querySelector('#aichat-provider-select') as HTMLSelectElement;
    this.modelInputEl = this.container.querySelector('#aichat-model-input') as HTMLInputElement;
    this.configModalEl = this.container.querySelector('#aichat-config-modal') as HTMLElement;
    this.btnFirstUnreadEl = this.container.querySelector('#aichat-btn-first-unread') as HTMLButtonElement;
  }

  private bindEvents() {
    // Send message on Enter or button click
    this.composerInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.submitComposer();
      }
    });

    this.sendBtnEl.addEventListener('click', () => {
      this.submitComposer();
    });

    // Provider select
    this.providerSelectEl.addEventListener('change', () => {
      this.activeProviderId = this.providerSelectEl.value;
      const p = LLM_PROVIDERS[this.activeProviderId];
      if (p) {
        this.modelName = p.defaultModel;
        this.modelInputEl.value = this.modelName;
        this.saveSettings();
      }
    });

    // Model name edit
    this.modelInputEl.addEventListener('input', () => {
      this.modelName = this.modelInputEl.value.trim();
      this.saveSettings();
    });

    // Clear chat
    this.container.querySelector('#aichat-btn-clear')?.addEventListener('click', () => {
      if (confirm('Clear chat history?')) {
        this.messages = [];
        this.messagesListEl.innerHTML = '';
        this.unreadTimers.forEach(t => clearTimeout(t));
        this.unreadTimers.clear();
        this.initDefaultWelcome();
        this.updateUnreadButtonVisibility();
      }
    });

    // First unread scroll button
    this.btnFirstUnreadEl?.addEventListener('click', () => {
      this.scrollToLatestUnread(false);
    });

    this.setupUnreadObserver();

    // Starter chips
    this.container.querySelectorAll('.starter-chip').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const idx = parseInt(target.getAttribute('data-starter-idx') || '0', 10);
        const starter = STARTER_PROMPTS[idx];
        if (starter && !this.isStreaming) {
          this.sendTurn(starter.prompt);
        }
      });
    });

    // Config modal open/close
    this.container.querySelector('#aichat-btn-keys')?.addEventListener('click', () => {
      this.openConfigModal();
    });
    this.container.querySelector('#aichat-modal-close')?.addEventListener('click', () => {
      this.configModalEl.style.display = 'none';
    });
    this.configModalEl.addEventListener('click', (e) => {
      if (e.target === this.configModalEl) {
        this.configModalEl.style.display = 'none';
      }
    });

    // Save modal config
    this.container.querySelector('#aichat-modal-save')?.addEventListener('click', () => {
      const selectedRadio = this.configModalEl.querySelector('input[name="modal-provider"]:checked') as HTMLInputElement;
      if (selectedRadio) {
        this.activeProviderId = selectedRadio.value;
        this.providerSelectEl.value = this.activeProviderId;
        const p = LLM_PROVIDERS[this.activeProviderId];
        if (p) {
          this.modelName = p.defaultModel;
          this.modelInputEl.value = this.modelName;
        }
      }

      this.setApiKey('gemini', (this.configModalEl.querySelector('#cfg-gemini-key') as HTMLInputElement).value);
      this.setApiKey('claude', (this.configModalEl.querySelector('#cfg-claude-key') as HTMLInputElement).value);
      this.setApiKey('openai', (this.configModalEl.querySelector('#cfg-openai-key') as HTMLInputElement).value);
      localStorage.setItem('amdui_ollama_url', (this.configModalEl.querySelector('#cfg-ollama-url') as HTMLInputElement).value.trim());

      const customPrompt = (this.configModalEl.querySelector('#cfg-system-prompt') as HTMLTextAreaElement).value.trim();
      localStorage.setItem('amdui_system_prompt', customPrompt);

      this.saveSettings();
      this.configModalEl.style.display = 'none';
    });

    this.container.querySelector('#cfg-btn-reset-prompt')?.addEventListener('click', () => {
      (this.configModalEl.querySelector('#cfg-system-prompt') as HTMLTextAreaElement).value = COMPACT_SYSTEM_PROMPT;
    });

    // Radio button changes in modal
    this.configModalEl.querySelectorAll('input[name="modal-provider"]').forEach(radio => {
      radio.addEventListener('change', () => {
        this.configModalEl.querySelectorAll('.provider-card-label').forEach(lbl => lbl.classList.remove('active'));
        radio.closest('.provider-card-label')?.classList.add('active');
      });
    });
  }

  private openConfigModal() {
    const geminiInput = this.configModalEl.querySelector('#cfg-gemini-key') as HTMLInputElement;
    const claudeInput = this.configModalEl.querySelector('#cfg-claude-key') as HTMLInputElement;
    const openaiInput = this.configModalEl.querySelector('#cfg-openai-key') as HTMLInputElement;
    const ollamaInput = this.configModalEl.querySelector('#cfg-ollama-url') as HTMLInputElement;

    if (geminiInput) geminiInput.value = this.getApiKey('gemini');
    if (claudeInput) claudeInput.value = this.getApiKey('claude');
    if (openaiInput) openaiInput.value = this.getApiKey('openai');
    if (ollamaInput) ollamaInput.value = localStorage.getItem('amdui_ollama_url') || 'http://localhost:11434';

    this.configModalEl.querySelectorAll('input[name="modal-provider"]').forEach(r => {
      const radio = r as HTMLInputElement;
      radio.checked = (radio.value === this.activeProviderId);
      radio.closest('.provider-card-label')?.classList.toggle('active', radio.checked);
    });

    this.configModalEl.style.display = 'flex';
  }

  private setupUnreadObserver() {
    const viewport = this.container.querySelector('#aichat-messages-viewport') as HTMLElement;
    if (!viewport || typeof IntersectionObserver === 'undefined') return;

    this.unreadObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const msgId = entry.target.getAttribute('data-msg-id');
        if (!msgId) continue;

        if (entry.isIntersecting) {
          if (!this.unreadTimers.has(msgId)) {
            const timer = window.setTimeout(() => {
              const msg = this.messages.find(m => m.id === msgId);
              if (msg && !msg.isRead) {
                msg.isRead = true;
                this.updateUnreadButtonVisibility();
              }
              this.unreadTimers.delete(msgId);
            }, 2500);
            this.unreadTimers.set(msgId, timer);
          }
        } else {
          const timer = this.unreadTimers.get(msgId);
          if (timer) {
            window.clearTimeout(timer);
            this.unreadTimers.delete(msgId);
          }
        }
      }
    }, {
      root: viewport,
      threshold: 0.1,
    });
  }

  private updateUnreadButtonVisibility() {
    if (!this.btnFirstUnreadEl) return;
    const hasUnread = this.messages.some(m => !m.isUser && !m.isRead);
    this.btnFirstUnreadEl.style.display = hasUnread ? 'inline-flex' : 'none';
  }

  private initDefaultWelcome() {
    const welcomeMdui = `::: card
### 🤖 Welcome to A-MDUI AI Agent Studio
I am an autonomous generative UI assistant powered by the **A-MarkdownUI Protocol**. I speak directly in native, interactive UI components — including reactive forms, cards, progress bars, live timers, and tables.

#### What you can do:
- **Click any action button** in my responses to test the real-time \`[USER_UI_ACTION]\` turn cycle.
- **Select an LLM Provider** above (Google Gemini, Anthropic Claude, ChatGPT, Local Ollama, or Simulated).
- **Try starter prompts** or type any UI workflow request below.
:::`;

    const msg = this.appendAssistantMessage(welcomeMdui, '108 tok · 425 B');
    msg.isRead = true;
    this.updateUnreadButtonVisibility();
  }

  private submitComposer() {
    const text = this.composerInputEl.value.trim();
    if (!text || this.isStreaming) return;
    this.composerInputEl.value = '';
    this.sendTurn(text);
  }

  public async sendTurn(userText: string, actionPayload?: { action: string; state: Record<string, string> }) {
    if (this.isStreaming) return;

    if (actionPayload && (!userText || userText.trim() === '')) {
      userText = AIChatStudio.generateMeaningfulIntent(actionPayload.action, actionPayload.state);
    }

    this.isStreaming = true;
    this.updateStreamingUI(true);

    const isAction = Boolean(actionPayload);
    const promptString = actionPayload
      ? `User Intent: ${userText}\n[USER_UI_ACTION] ${JSON.stringify(actionPayload)}`
      : userText;

    // Append User Message
    this.appendUserMessage(userText, isAction, actionPayload);

    // Append streaming Assistant Placeholder
    const assistantMsg = this.appendAssistantMessage('', 'Streaming...');
    const startTime = performance.now();

    try {
      let finalContent = '';

      if (this.activeProviderId === 'simulated') {
        const fullSimulated = this.getSimulatedResponse(userText, actionPayload);
        const lines = fullSimulated.split('\n');
        let accumulated = '';
        for (let i = 0; i < lines.length; i++) {
          accumulated += (i === 0 ? '' : '\n') + lines[i];
          assistantMsg.content = accumulated;
          const tok = Math.max(1, Math.floor(accumulated.length / 4));
          assistantMsg.telemetry = `${tok} tok · ${new TextEncoder().encode(accumulated).length} B`;
          this.updateMessageDOM(assistantMsg);
          if (i === 0 || i % 8 === 0 || i === lines.length - 1) {
            this.scrollToLatestUnread(false);
          }
          await new Promise(r => setTimeout(r, 18));
        }
        finalContent = accumulated;
      } else {
        finalContent = await this.fetchCloudResponse(promptString, (partial) => {
          assistantMsg.content = partial;
          const tok = Math.max(1, Math.floor(partial.length / 4));
          assistantMsg.telemetry = `Streaming · ${tok} tok · ${new TextEncoder().encode(partial).length} B`;
          this.updateMessageDOM(assistantMsg);
          this.scrollToLatestUnread(false);
        });
      }

      const elapsed = Math.round(performance.now() - startTime);
      const tok = Math.max(1, Math.floor(finalContent.length / 4));
      const bytes = new TextEncoder().encode(finalContent).length;
      assistantMsg.content = finalContent;
      assistantMsg.telemetry = `✓ ${tok} tok · ${bytes} B · ⚡ ${elapsed}ms`;
      assistantMsg.isRead = false;
      this.updateMessageDOM(assistantMsg);
      this.updateUnreadButtonVisibility();
      this.scrollToLatestUnread(false);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      assistantMsg.content = `::: callout [type: error]
#### ⚠️ LLM Request Failed
${errMsg}
:::`;
      assistantMsg.telemetry = 'Error';
      assistantMsg.isRead = false;
      this.updateMessageDOM(assistantMsg);
      this.updateUnreadButtonVisibility();
      this.scrollToLatestUnread(false);
    } finally {
      this.isStreaming = false;
      this.updateStreamingUI(false);
    }
  }

  private async fetchCloudResponse(prompt: string, onPartial: (partial: string) => void): Promise<string> {
    const key = this.getApiKey(this.activeProviderId);
    const provider = LLM_PROVIDERS[this.activeProviderId];

    if (provider.requiresKey && !key) {
      throw new Error(`Missing API Key for ${provider.label}. Click '🔑 API Keys' in the toolbar to enter your key.`);
    }

    const systemPrompt = localStorage.getItem('amdui_system_prompt') || COMPACT_SYSTEM_PROMPT;

    switch (this.activeProviderId) {
      case 'gemini': {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:generateContent?key=${key}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] }
          })
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message || 'Gemini error');
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleaned = this.stripOuterFence(rawText);
        onPartial(cleaned);
        return cleaned;
      }

      case 'openai': {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${key}`
          },
          body: JSON.stringify({
            model: this.modelName,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: prompt }
            ]
          })
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message || 'OpenAI error');
        const rawText = data.choices?.[0]?.message?.content || '';
        const cleaned = this.stripOuterFence(rawText);
        onPartial(cleaned);
        return cleaned;
      }

      case 'claude': {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': key,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
          },
          body: JSON.stringify({
            model: this.modelName,
            max_tokens: 2048,
            system: systemPrompt,
            messages: [{ role: 'user', content: prompt }]
          })
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message || 'Claude error');
        const rawText = data.content?.[0]?.text || '';
        const cleaned = this.stripOuterFence(rawText);
        onPartial(cleaned);
        return cleaned;
      }

      case 'ollama': {
        const baseUrl = localStorage.getItem('amdui_ollama_url') || 'http://localhost:11434';
        const res = await fetch(`${baseUrl}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: this.modelName,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: prompt }
            ]
          })
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message || 'Ollama error');
        const rawText = data.choices?.[0]?.message?.content || '';
        const cleaned = this.stripOuterFence(rawText);
        onPartial(cleaned);
        return cleaned;
      }

      default:
        throw new Error(`Unsupported provider: ${this.activeProviderId}`);
    }
  }

  private stripOuterFence(text: string): string {
    let str = text.trim();
    if (str.startsWith('```')) {
      const firstNewline = str.indexOf('\n');
      if (firstNewline !== -1) {
        str = str.substring(firstNewline + 1);
      }
      const lastFence = str.lastIndexOf('```');
      if (lastFence !== -1) {
        str = str.substring(0, lastFence);
      }
    }
    return str.trim();
  }

  public static generateMeaningfulIntent(
    action: string,
    state: Record<string, string>,
    label?: string
  ): string {
    const act = (action || '').toLowerCase();
    const lbl = (label || '').toLowerCase();

    // 1. Flight Search & Booking
    if (act === 'searchflights' || act.includes('flight') || lbl.includes('flight')) {
      const dest = state['destination'] || state['to'] || 'Tokyo (HND)';
      const pax = state['passengers'] || state['pax'] || '2';
      const rawCabin = state['cabin'] || state['class'] || 'business';
      const cabin = rawCabin.charAt(0).toUpperCase() + rawCabin.slice(1);
      return `Search available flights to ${dest} for ${pax} passenger(s) in ${cabin} class.`;
    }

    // 2. Boarding Pass
    if (act === 'issueboardingpass' || act.includes('boarding') || lbl.includes('boarding')) {
      const flight = state['selectedFlight'] || state['flight'] || 'NH-107';
      const seat = state['seatPref'] || state['seat'] || 'Window';
      return `Issue instant boarding pass for flight ${flight} with ${seat} seat preference.`;
    }

    // 3. Checkout / Place Order / Store
    if (
      act === 'checkout' ||
      act === 'placeorder' ||
      act === 'confirmorder' ||
      lbl.includes('order') ||
      lbl.includes('checkout') ||
      lbl.includes('buy')
    ) {
      const total = state['total'] || state['grandTotal'] || state['price'];
      const prod = state['selectedProduct'] || state['product'] || state['item'];
      const qty = state['qty'] || state['quantity'] || '1';
      if (prod) {
        const totalStr = total ? ` (Total: ${total.startsWith('$') ? total : '$' + total})` : '';
        return `Order ${qty}x ${prod}${totalStr}.`;
      }
      if (total) {
        return `Proceed to checkout and place order (Total: ${total}).`;
      }
      return 'Proceed to checkout with selected order items.';
    }

    // 4. Doctor / Medical Appointment
    if (act.includes('appointment') || lbl.includes('appointment') || state['doctor'] || state['appointmentDate']) {
      const doc = state['doctor'] || 'Physician';
      const date = state['appointmentDate'] || state['date'] || 'upcoming date';
      return `Confirm medical consultation with ${doc} on ${date}.`;
    }

    // 5. Signup / Registration
    if (
      act === 'signup' ||
      act === 'register' ||
      act === 'createaccount' ||
      lbl.includes('sign up') ||
      lbl.includes('register')
    ) {
      const role = state['role'] || state['accountType'] || '';
      const email = state['email'] || state['step1Email'] || '';
      if (role && email) {
        return `Submit ${role} account registration for ${email}.`;
      }
      return role ? `Submit ${role} account registration.` : 'Submit account registration.';
    }

    // 6. Astrological Details
    if (state['dob'] || state['place_of_birth'] || act.includes('astrolog') || lbl.includes('birth')) {
      const dob = state['dob'] || '1995-08-15';
      const place = state['place_of_birth'] || 'Chennai, India';
      return `Calculate natal chart for birth on ${dob} in ${place}.`;
    }

    // 7. General Submit / Continue
    if (act === 'submit' || act === 'continue' || act.startsWith('action_') || act === 'form') {
      const pairs = Object.entries(state)
        .filter(([k, v]) => !k.startsWith('_') && v && String(v).trim() !== '')
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`)
        .join(', ');

      const actionTitle = label && label.trim() !== '' && !label.includes('→') ? label.trim() : 'Submitted';
      return pairs ? `${actionTitle} (${pairs})` : `Continue with submitted options.`;
    }

    // 8. Generic Default Action
    const cleanLabel = (label || action)
      .replace(/→/g, '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_-]/g, ' ')
      .trim()
      .replace(/\b\w/g, c => c.toUpperCase());

    const relevantPairs = Object.entries(state)
      .filter(([k, v]) => !k.startsWith('_') && v && String(v).trim() !== '')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}: ${v}`)
      .join(', ');

    return relevantPairs ? `${cleanLabel} (${relevantPairs})` : cleanLabel;
  }

  private getSimulatedResponse(userText: string, actionPayload?: { action: string; state: Record<string, string> }): string {
    if (actionPayload) {
      const act = actionPayload.action;
      const st = actionPayload.state || {};

      if (act === 'searchFlights') {
        const dest = st.destination || 'Tokyo (HND)';
        const cabin = (st.cabin || 'business').toUpperCase();
        const pax = st.passengers || '2';
        return `@selectedFlight("NH-107")
@seatPref("Window")
@passengers(${pax})

::: card
### ✈️ Select Outbound Flight to ${dest}
Showing availability for **${pax} traveler(s)** in **${cabin}** class.

??? selectedFlight
typeOf: segmented
options: ["NH-107", "JL-005", "UA-837"]
label: Select Flight
???

??? seatPref
typeOf: segmented
options: ["Window", "Aisle", "Suite Pair"]
label: Seat Preference
???

[Issue Instant Boarding Pass](action:issueBoardingPass){primary}
:::`;
      }

      if (act === 'issueBoardingPass') {
        const flight = st.selectedFlight || 'NH-107';
        const seat = st.seatPref || 'Window';
        return `@gateCountdown(1800)
::: callout [type: success, announce: "Boarding pass issued for flight ${flight}"]
### ✅ Boarding Pass Issued · ${flight}
Seat: **${seat}** · Priority Group 1 · Gate Closes In: **{{ gateCountdown | countdown }}**
:::`;
      }

      if (st.selectedProduct || act === 'checkout' || act === 'placeOrder' || act.includes('order')) {
        const prod = st.selectedProduct || 'Pro Wireless Headphones';
        const qty = st.qty || '1';
        const price = st.price || '299';
        const total = st.total || `$${Number(qty) * Number(price)}`;
        return `@orderId("ORD-98421")
::: callout [type: success, announce: "Order placed successfully!"]
### 🛍️ Order Confirmed · {{ orderId }}
Thank you for your order! Your items have been confirmed and queued for fulfillment.
:::

::: card
### 📦 Order Summary
- **Product**: **${prod}**
- **Quantity**: ${qty}
- **Unit Price**: $${price}
- **Total Paid**: **${total}**
- **Estimated Delivery**: 2 business days via Express Tracked

[View Live Tracking](action:track){secondary} [Shop More Gear](action:shopAgain){primary}
:::`;
      }

      if (st.doctor || st.appointmentDate || act.includes('appointment')) {
        const doc = st.doctor || 'Dr. Sarah Chen, MD (Cardiology)';
        const date = st.appointmentDate || '2026-11-20';
        return `@bookingRef("MED-7719")
::: callout [type: success, announce: "Appointment confirmed!"]
### 🩺 Appointment Confirmed · {{ bookingRef }}
Your consultation has been scheduled with **${doc}**.
:::

::: card
### 📋 Consultation Details
- **Attending Physician**: **${doc}**
- **Scheduled Date**: ${date} at 10:00 AM EST
- **Format**: Video Telehealth / Clinical Suite
- **Pre-visit Instructions**: Please have your recent medical history ready.

[Add to Calendar](action:calendar){secondary} [Reschedule](action:reschedule){primary}
:::`;
      }

      if (st.dob || st.place_of_birth) {
        const dob = st.dob || '1995-08-15';
        const place = st.place_of_birth || 'Chennai, India';
        return `# 🔮 Astrological Reading

::: callout [type: success]
### 🌟 Natal Chart Calculated
- **Date of Birth**: ${dob}
- **Place of Birth**: ${place}
- **Sun Sign**: **Leo ♌** (The Sovereign · Fire Element)
- **Rising / Ascendant**: **Scorpio ♏**
- **Moon Sign**: **Aries ♈**
:::

::: card
### 🪐 Cosmic Insights & Planetary Houses
| Planetary Body | House Position | Influence |
|---|---|---|
| Sun | 10th House (Career) | Natural authority, visionary leadership |
| Jupiter | 9th House (Wisdom) | Exceptional fortune in cross-border learning |
| Saturn | 6th House (Daily Work) | Relentless dedication to mastery and discipline |
:::

::: row
[✨ Generate Daily Horoscope](action:horoscope){secondary} [🪐 View Planetary Transits](action:transits){primary}
:::`;
      }

      const summary = Object.entries(st).map(([k, v]) => `- **${k}**: \`${v}\``).join('\n');
      return `::: callout [type: success]
### ✅ Action Received by Agent: \`${act}\`
${summary || '- Confirmed'}
:::`;
    }

    const lower = userText.toLowerCase();

    if (lower.includes('flight') || lower.includes('tokyo') || lower.includes('airline')) {
      return `@destination("Tokyo (HND)")
@cabin("business")
@passengers("2")

::: card
### ✈️ Flight Search & Reservation
Find flights to international destinations with instant booking.

??? destination
typeOf: text
label: Destination Airport
placeholder: Tokyo (HND)
???

??? cabin
typeOf: segmented
options: ["economy", "business", "first"]
label: Cabin Class
???

??? passengers
typeOf: slider
min: 1
max: 5
label: Passengers (@passengers)
???

[Find Available Flights →](action:searchFlights){primary}
:::`;
    }

    if (lower.includes('dob') || lower.includes('birth') || lower.includes('astrolog') || lower.includes('natal')) {
      return `@dob("1995-08-15")
@place_of_birth("Chennai, India")

# Personal Details
Please enter your birth information below to generate your astrological natal chart.

::: card
### Birth Information

Place of Birth
??? place_of_birth
typeOf: text
label: Place of Birth
placeholder: e.g. Chennai, India
???

Date of Birth
??? dob
typeOf: date
label: Date of Birth
???

[Continue →](action:submit){primary}
:::`;
    }

    if (lower.includes('store') || lower.includes('product') || lower.includes('hardware')) {
      return `@selectedProduct("Pro Wireless Headphones")
@qty(1)
@price(299)

::: card
# 🛍️ Tech Store & Express Checkout
??? selectedProduct
typeOf: segmented
options: ["Pro Wireless Headphones", "Mechanical Keyboard 75%", "4K OLED Monitor"]
label: Select Hardware
???

??? qty
typeOf: slider
min: 1
max: 5
label: Quantity (@qty)
???

Total: **{{ qty * price | currency }}**

[Order Now](action:submit){primary}
:::`;
    }

    if (lower.includes('doctor') || lower.includes('appointment') || lower.includes('medical') || lower.includes('clinic')) {
      return `@doctor("Dr. Sarah Chen, MD (Cardiology)")
@appointmentDate("2026-11-20")

::: card
### 🩺 Doctor Consultation Booking
Select your physician and preferred appointment date.

??? doctor
typeOf: picker
options: ["Dr. Sarah Chen, MD (Cardiology)", "Dr. Marcus Vance, MD (Neurology)", "Dr. Elena Rostova, MD (Dermatology)"]
label: Attending Physician
???

??? appointmentDate
typeOf: date
label: Preferred Consultation Date
???

[Confirm Appointment](action:submit){primary}
:::`;
    }

    // Generic default
    return `::: card
### 📊 Interactive Dashboard Generator
Generated screen responding to: **"${userText}"**

@metricA(142)
@metricB(99.4)

- **Total Requests**: {{ metricA * 10 }}
- **Service SLA**: {{ metricB }}%

[Refresh Live Metrics](action:refresh){secondary} [Generate Report](action:report){primary}
:::`;
  }

  private appendUserMessage(text: string, isAction: boolean, actionPayload?: { action: string; state: Record<string, string> }): ChatMessage {
    const id = `msg-${++this.messageCounter}`;
    const msg: ChatMessage = {
      id,
      isUser: true,
      content: text,
      isActionTurn: isAction,
      displayMode: 'ui',
      telemetry: '',
      state: {},
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    this.messages.push(msg);

    const msgEl = document.createElement('div');
    msgEl.className = 'aichat-msg-row msg-user';
    msgEl.id = `chat-msg-${id}`;

    if (isAction && actionPayload) {
      const statePairs = Object.entries(actionPayload.state || {})
        .filter(([k, v]) => !k.startsWith('_') && v !== undefined && v !== null && String(v).trim() !== '');

      const stateChipsHtml = statePairs.length > 0
        ? `<div class="action-state-chips">
            ${statePairs.map(([k, v]) => `
              <span class="action-state-chip">
                <span class="chip-key">${this.escapeHtml(k)}:</span>
                <span class="chip-val">${this.escapeHtml(String(v))}</span>
              </span>
            `).join('')}
          </div>`
        : '';

      msgEl.innerHTML = `
        <div class="user-msg-bubble action-bubble">
          <div class="action-bubble-badge">
            <span class="action-icon">⚡</span>
            <span class="action-title">ACTION: ${this.escapeHtml(actionPayload.action)}</span>
          </div>
          <div class="msg-text action-intent-text">${this.escapeHtml(text)}</div>
          ${stateChipsHtml}
        </div>
      `;
    } else {
      msgEl.innerHTML = `
        <div class="user-msg-bubble">
          <div class="msg-text">${this.escapeHtml(text)}</div>
        </div>
      `;
    }

    this.messagesListEl.appendChild(msgEl);
    this.scrollToLatestUnread(true);
    return msg;
  }

  private appendAssistantMessage(content: string, telemetry: string): ChatMessage {
    const id = `msg-${++this.messageCounter}`;
    const msg: ChatMessage = {
      id,
      isUser: false,
      content,
      displayMode: 'ui',
      telemetry,
      state: {},
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isRead: false
    };
    this.messages.push(msg);

    const msgEl = document.createElement('div');
    msgEl.className = 'aichat-msg-row msg-assistant';
    msgEl.id = `chat-msg-${id}`;
    msgEl.setAttribute('data-msg-id', id);

    const provider = LLM_PROVIDERS[this.activeProviderId] || LLM_PROVIDERS.simulated;

    msgEl.innerHTML = `
      <div class="assistant-msg-card">
        <!-- Message Header -->
        <div class="msg-header">
          <div class="msg-header-left">
            <div class="assistant-avatar">✦</div>
            <div class="assistant-info">
              <span class="assistant-name">A-MDUI Agent</span>
              <span class="assistant-meta">${provider.id} · ${this.modelName}</span>
            </div>
          </div>

          <div class="msg-header-right">
            <span class="telemetry-badge" style="${telemetry ? '' : 'display:none;'}">${telemetry}</span>
            <div class="msg-mode-toggle">
              <button type="button" class="btn-mode active" data-mode="ui">UI</button>
              <button type="button" class="btn-mode" data-mode="raw">Raw</button>
            </div>
            <button type="button" class="btn-copy-msg" title="Copy raw markdown">📋</button>
          </div>
        </div>

        <!-- Message Body -->
        <div class="msg-body">
          <div class="msg-ui-container">
            <a-mdui markdown-padding></a-mdui>
          </div>
          <div class="msg-raw-container" style="display:none;">
            <pre><code></code></pre>
          </div>
        </div>
      </div>
    `;

    this.messagesListEl.appendChild(msgEl);

    // Setup action listener on <a-mdui> ONCE
    const mduiEl = msgEl.querySelector('a-mdui') as HTMLElement & {
      content: string;
      values?: Record<string, unknown>;
      markdownPadding: () => void;
    };
    if (mduiEl) {
      if (typeof mduiEl.markdownPadding === 'function') {
        mduiEl.markdownPadding();
      }

      let lastDispatched = 0;
      const dispatchAction = (actionName: string, stateValues: Record<string, unknown>, label?: string) => {
        const now = Date.now();
        if (now - lastDispatched < 80) return;
        lastDispatched = now;

        const stateDict: Record<string, string> = {};
        for (const [k, v] of Object.entries(stateValues || {})) {
          if (k.startsWith('_')) continue;
          if (typeof v === 'object' && v !== null) {
            stateDict[k] = JSON.stringify(v);
          } else if (v !== undefined && v !== null) {
            stateDict[k] = String(v);
          }
        }
        const intentText = AIChatStudio.generateMeaningfulIntent(actionName, stateDict, label);
        this.sendTurn(intentText, { action: actionName, state: stateDict });
      };

      // Listen for form submit event
      mduiEl.addEventListener('submit', ((e: CustomEvent) => {
        const detail = e.detail || {};
        const act = detail.formId || detail.id || detail.action?.id || 'submit';
        const vals = detail.values || mduiEl.values || {};
        const label = detail.action?.label || '';
        dispatchAction(act, vals, label);
      }) as EventListener);

      // Listen for general action event
      mduiEl.addEventListener('action', ((e: CustomEvent) => {
        const detail = e.detail || {};
        const trType = detail.trigger?.type || detail.type;
        if (trType === 'submit') {
          return;
        }
        const act = detail.trigger?.payload || detail.id || detail.name || detail.action || 'action';
        const vals = (mduiEl as any).values || detail.values || {};
        const label = detail.label || detail.action?.label || '';
        dispatchAction(act, vals, label);
      }) as EventListener);
    }

    // Setup copy button ONCE
    msgEl.querySelector('.btn-copy-msg')?.addEventListener('click', () => {
      navigator.clipboard.writeText(msg.content);
      const btn = msgEl.querySelector('.btn-copy-msg') as HTMLElement;
      if (btn) {
        const oldText = btn.textContent;
        btn.textContent = '✓ Copied';
        setTimeout(() => { btn.textContent = oldText; }, 1500);
      }
    });

    // Setup UI/Raw toggle ONCE
    msgEl.querySelectorAll('.btn-mode').forEach(b => {
      b.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const mode = target.getAttribute('data-mode') as 'ui' | 'raw';
        if (mode && mode !== msg.displayMode) {
          msg.displayMode = mode;
          msgEl.querySelectorAll('.btn-mode').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-mode') === mode));
          const uiContainer = msgEl.querySelector('.msg-ui-container') as HTMLElement;
          const rawContainer = msgEl.querySelector('.msg-raw-container') as HTMLElement;
          if (uiContainer && rawContainer) {
            uiContainer.style.display = mode === 'ui' ? '' : 'none';
            rawContainer.style.display = mode === 'raw' ? '' : 'none';
          }
        }
      });
    });

    if (content) {
      this.updateMessageDOM(msg);
    }

    if (this.unreadObserver) {
      this.unreadObserver.observe(msgEl);
    }
    this.updateUnreadButtonVisibility();

    this.scrollToLatestUnread(false);
    return msg;
  }

  private updateMessageDOM(msg: ChatMessage) {
    const el = document.getElementById(`chat-msg-${msg.id}`);
    if (!el) return;

    // Update telemetry badge
    const telemetryBadge = el.querySelector('.telemetry-badge') as HTMLElement;
    if (telemetryBadge) {
      telemetryBadge.textContent = msg.telemetry;
      telemetryBadge.style.display = msg.telemetry ? '' : 'none';
    }

    // Update Raw pre/code block
    const codeEl = el.querySelector('.msg-raw-container code');
    if (codeEl) {
      codeEl.textContent = msg.content;
    }

    // Update UI element content
    const mduiEl = el.querySelector('a-mdui') as HTMLElement & { content: string };
    if (mduiEl && (mduiEl.content !== msg.content)) {
      mduiEl.content = msg.content;
    }
  }

  private updateStreamingUI(streaming: boolean) {
    this.sendBtnEl.disabled = streaming;
    this.sendBtnEl.innerHTML = streaming
      ? '<span class="spinner-dot"></span><span>Streaming...</span>'
      : '<span class="send-label">Send</span>';
  }

  public scrollToLatestUnread(forceBottom: boolean = false) {
    const viewport = this.container.querySelector('#aichat-messages-viewport') as HTMLElement;
    if (!viewport) return;

    if (!forceBottom) {
      const firstUnread = this.messages.find(m => !m.isUser && !m.isRead);
      if (firstUnread) {
        const el = document.getElementById(`chat-msg-${firstUnread.id}`);
        if (el) {
          const viewportRect = viewport.getBoundingClientRect();
          const elRect = el.getBoundingClientRect();
          const targetScrollTop = viewport.scrollTop + (elRect.top - viewportRect.top) - 16;
          viewport.scrollTo({
            top: Math.max(0, targetScrollTop),
            behavior: 'smooth'
          });
          this.updateUnreadButtonVisibility();
          return;
        }
      }
    }

    viewport.scrollTo({
      top: viewport.scrollHeight,
      behavior: 'smooth'
    });
    this.updateUnreadButtonVisibility();
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
