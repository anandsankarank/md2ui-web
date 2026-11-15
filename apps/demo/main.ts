import '../../packages/web/src/index.js';
import { MarkdownView } from '../../packages/web/src/index.js';
import {
  defaultTheme,
  darkTheme,
  fintechTheme,
  createBrandTheme,
  applyTheme,
  themeToCssVariables,
  MarkdownTheme
} from '../../packages/web/src/index.js';

// Import CSS tokens and component styles via Vite module graph
import '../../packages/web/src/styles/tokens.css';
import '../../packages/web/src/styles/adaptive.css';
import '../../packages/web/src/styles/components.css';

// Import AI Chat Studio
import { AIChatStudio } from './aichat.js';

// Import all 8 .mdui showcase files via Vite ?raw
import albumSampleMdui from './mdui/AlbumSample.mdui?raw';
import chartsMdui from './mdui/Charts.mdui?raw';
import checkoutMdui from './mdui/Checkout.mdui?raw';
import dashboardMdui from './mdui/Dashboard.mdui?raw';
import examplesMdui from './mdui/Examples.mdui?raw';
import sampleMdui from './mdui/Sample.mdui?raw';
import showcaseMdui from './mdui/Showcase.mdui?raw';
import todoMdui from './mdui/Todo.mdui?raw';

export interface DocShowcase {
  key: string;
  filename: string;
  title: string;
  description: string;
  source: string;
  getInitialState: () => Record<string, unknown>;
  computeState?: (state: Record<string, unknown>) => Record<string, unknown>;
}

const SHOWCASES: Record<string, DocShowcase> = {
  checkout: {
    key: 'checkout',
    filename: 'Checkout.mdui',
    title: '🛍️ Retail Shopping Bag & Multi-Step Checkout',
    description: 'E-commerce cart with quantity controls, dynamic totals, multi-step checkout and modal panel sheets.',
    source: checkoutMdui,
    getInitialState: () => ({
      checkoutStep: 'cart',
      shippingOption: 'shipGround',
      paymentMethod: 'payApplePay',
      headphoneQty: 1,
      headphonePrice: 199.00,
      cableQty: 1,
      cablePrice: 29.00,
      walletQty: 1,
      walletPrice: 60.00,
      fullName: 'Jane Doe',
      streetAddress: '742 Evergreen Terrace',
      city: 'Springfield',
      postalCode: '97477'
    }),
    computeState: (state) => {
      const hQty = Number(state.headphoneQty || 0);
      const cQty = Number(state.cableQty || 0);
      const wQty = Number(state.walletQty || 0);
      const hPrice = Number(state.headphonePrice || 199);
      const cPrice = Number(state.cablePrice || 29);
      const wPrice = Number(state.walletPrice || 60);

      const subtotal = hPrice * hQty + cPrice * cQty + wPrice * wQty;
      const shipOption = String(state.shippingOption || 'shipGround');
      const shippingFee = shipOption === 'shipExpress' ? 15.00 : shipOption === 'shipSameDay' ? 25.00 : 0.00;
      const tax = Math.round(subtotal * 0.0825 * 100) / 100;
      const total = Math.round((subtotal + shippingFee + tax) * 100) / 100;
      const itemCount = hQty + cQty + wQty;

      const shippingMethodName =
        shipOption === 'shipExpress'
          ? 'Express Courier (1–2 Days)'
          : shipOption === 'shipSameDay'
          ? 'Same-Day Priority Dispatch'
          : 'Standard Ground (3–5 Days)';

      return {
        ...state,
        subtotal,
        shippingFee,
        tax,
        total,
        itemCount,
        shippingMethodName
      };
    }
  },

  dashboard: {
    key: 'dashboard',
    filename: 'Dashboard.mdui',
    title: '📊 CloudPulse Analytics & Executive KPI Telemetry',
    description: 'Executive indicators, P99 latency SLA badges, split action bars and incident dispatch form.',
    source: dashboardMdui,
    getInitialState: () => ({
      incidentTitle: 'Elevated 5xx in us-east-1 replica pool',
      incidentCluster: 'us-east-1',
      escalationLead: 'Alex Rivers'
    })
  },

  charts: {
    key: 'charts',
    filename: 'Charts.mdui',
    title: '📈 CloudPulse Interactive Visualizations',
    description: 'SVG bar charts, MRR trend line charts, plan mix donut chart and regional latency meters.',
    source: chartsMdui,
    getInitialState: () => ({
      selectedChannel: 'Organic Search',
      selectedPlan: 'Enterprise',
      selectedGoal: 'Ship Analytics v2'
    })
  },

  todo: {
    key: 'todo',
    filename: 'Todo.mdui',
    title: '✅ Sprint Task Tracker & Live Formulas',
    description: 'Dynamic task management, task check/uncheck toggles, live KPI badges and arithmetic computing.',
    source: todoMdui,
    getInitialState: () => ({
      tasks: [
        { id: 'task-1', title: 'Review pull request and architecture', isCompleted: false },
        { id: 'task-2', title: 'Implement dynamic case evaluation', isCompleted: true },
        { id: 'task-3', title: 'Verify 100% test coverage', isCompleted: false }
      ],
      newTaskTitle: ''
    }),
    computeState: (state) => {
      const tasks = (state.tasks as Array<{ id: string; title: string; isCompleted: boolean }>) || [];
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter(t => t.isCompleted).length;
      const pendingTasks = totalTasks - completedTasks;
      const completionPercent = totalTasks > 0 ? Math.round((completedTasks * 100) / totalTasks) : 0;

      return {
        ...state,
        totalTasks,
        completedTasks,
        pendingTasks,
        completionPercent
      };
    }
  },

  albums: {
    key: 'albums',
    filename: 'AlbumSample.mdui',
    title: '🎵 Family Album Collection & Looped Records',
    description: 'Looped record collection with multi-member selection filtering and dynamic photo cards.',
    source: albumSampleMdui,
    getInitialState: () => ({
      albumFilter: ['filterJohn', 'filterJane', 'filterAlex', 'filterSam'],
      filterJohn: true,
      filterJane: true,
      filterAlex: true,
      filterSam: true
    })
  },

  sample: {
    key: 'sample',
    filename: 'Sample.mdui',
    title: '🛰️ High-Speed Broadband Store & Hardware Flow',
    description: 'Service address qualification, plan radio cards, hardware kits and interactive FAQ accordions.',
    source: sampleMdui,
    getInitialState: () => ({
      serviceAddress: '100 North Point St, San Francisco, CA',
      planType: 'planChoice'
    })
  },

  examples: {
    key: 'examples',
    filename: 'Examples.mdui',
    title: '🧭 Case Studies Hub & Navigation Index',
    description: 'Master directory of all case studies with direct 1-click launch navigation buttons.',
    source: examplesMdui,
    getInitialState: () => ({})
  },

  showcase: {
    key: 'showcase',
    filename: 'Showcase.mdui',
    title: '🚀 MarkdownUI Master Feature Reference Suite',
    description: 'The complete specification showcase covering all 50+ layout archetypes and form components.',
    source: showcaseMdui,
    getInitialState: () => ({
      userName: 'Jane Appleseed',
      userPhone: '(555) 019-2834',
      accountTier: 'pro',
      notifications: true,
      usageLimit: 120,
      billingCycle: 'Annually',
      storageMeter: 72,
      hasLicense: true,
      licenseNumber: 'DL-9481-204',
      environment: 'Staging',
      architecture: 'SwiftUI',
      regionSelect: 'US-East (N. Virginia)',
      deploymentTarget: 'Global Edge'
    })
  }
};

// UI Element References
const view = document.getElementById('app-view') as MarkdownView;
// Apply container padding like iOS: MarkdownView(...).markdownPadding()
view.markdownPadding();
const sourceTextarea = document.getElementById('markdown-source') as HTMLTextAreaElement;
const docSelect = document.getElementById('doc-select') as HTMLSelectElement;
const currentFilename = document.getElementById('current-filename') as HTMLElement;
const fileMeta = document.getElementById('file-meta') as HTMLElement;
const astLatency = document.getElementById('ast-latency') as HTMLElement;
const renderDocTitle = document.getElementById('render-doc-title') as HTMLElement;
const actionToast = document.getElementById('action-toast') as HTMLElement;

// Inspector Elements
const stateJson = document.getElementById('state-json') as HTMLElement;
const stateCount = document.getElementById('state-count') as HTMLElement;
const eventCount = document.getElementById('event-count') as HTMLElement;
const eventsList = document.getElementById('events-list') as HTMLElement;
const btnResetState = document.getElementById('btn-reset-state') as HTMLButtonElement;
const btnClearEvents = document.getElementById('btn-clear-events') as HTMLButtonElement;

// Toolbar Elements
const workbench = document.getElementById('workbench') as HTMLElement;
const aichatContainer = document.getElementById('aichat-container') as HTMLElement;
const viewModeToolbar = document.querySelector('.view-mode-toolbar') as HTMLElement;
const appTabBtns = document.querySelectorAll('.app-tab-btn');
const viewModeBtns = document.querySelectorAll('.btn-view-mode');
const themePresetSelect = document.getElementById('theme-preset-select') as HTMLSelectElement;
const brandColorPicker = document.getElementById('brand-color-picker') as HTMLInputElement;

// Initialize AI Chat Studio
let aiChatStudioInstance: AIChatStudio | null = null;
if (aichatContainer) {
  aiChatStudioInstance = new AIChatStudio(aichatContainer);
}

function setAppMode(mode: 'showcase' | 'aichat') {
  appTabBtns.forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-app-mode') === mode);
  });

  if (mode === 'showcase') {
    workbench.style.display = '';
    if (aichatContainer) aichatContainer.style.display = 'none';
    if (viewModeToolbar) viewModeToolbar.style.display = '';
    docSelect.value = currentDocKey;
  } else {
    workbench.style.display = 'none';
    if (aichatContainer) aichatContainer.style.display = 'flex';
    if (viewModeToolbar) viewModeToolbar.style.display = 'none';
    docSelect.value = 'aichat';
  }
}

appTabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const mode = btn.getAttribute('data-app-mode') as 'showcase' | 'aichat';
    setAppMode(mode);
    if (mode === 'aichat') {
      showToast('Switched to Live AI Agent Chat Studio');
    } else {
      showToast(`Loaded ${SHOWCASES[currentDocKey]?.filename}`);
    }
  });
});

// Brand Studio Drawer
const studioDrawer = document.getElementById('studio-drawer') as HTMLElement;
const drawerBackdrop = document.getElementById('drawer-backdrop') as HTMLElement;
const btnToggleStudio = document.getElementById('btn-toggle-studio') as HTMLButtonElement;
const btnCloseStudio = document.getElementById('btn-close-studio') as HTMLButtonElement;
const drawerCardRadius = document.getElementById('drawer-card-radius') as HTMLInputElement;
const drawerBtnRadius = document.getElementById('drawer-btn-radius') as HTMLInputElement;
const drawerWidth = document.getElementById('drawer-container-width') as HTMLInputElement;
const drawerCardRadiusVal = document.getElementById('drawer-card-radius-val') as HTMLElement;
const drawerBtnRadiusVal = document.getElementById('drawer-btn-radius-val') as HTMLElement;
const drawerWidthVal = document.getElementById('drawer-width-val') as HTMLElement;
const cssTokensPreview = document.getElementById('css-tokens-preview') as HTMLElement;

// State management
let currentDocKey = 'checkout';
let docState: Record<string, unknown> = {};
let eventLog: Array<{ time: string; type: string; desc: string }> = [];

function loadDocument(key: string, preserveUserSource = false) {
  const showcase = SHOWCASES[key];
  if (!showcase) return;

  currentDocKey = key;
  docSelect.value = key;
  currentFilename.textContent = showcase.filename;
  renderDocTitle.textContent = showcase.title;

  let rawSource = showcase.source;
  if (!preserveUserSource) {
    sourceTextarea.value = rawSource;
  } else {
    rawSource = sourceTextarea.value;
  }

  // Update file metadata
  const lineCount = rawSource.split('\n').length;
  const sizeKb = (new Blob([rawSource]).size / 1024).toFixed(1);
  fileMeta.textContent = `${lineCount} lines • ${sizeKb} KB`;

  // Initialize state
  const initial = showcase.getInitialState();
  docState = showcase.computeState ? showcase.computeState(initial) : initial;

  // Measure parse latency
  const t0 = performance.now();
  view.values = docState;
  view.content = rawSource;
  const t1 = performance.now();
  astLatency.textContent = `⚡ ${(t1 - t0).toFixed(1)}ms AST`;

  updateStateInspector();
  updateCssTokens();
  applyPresetTheme(currentPresetKey, currentSurfaceMode);
}

function updateStateInspector() {
  stateJson.textContent = JSON.stringify(docState, null, 2);
  const keys = Object.keys(docState);
  stateCount.textContent = `${keys.length} keys`;
}

function logEvent(type: string, desc: string) {
  const time = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  eventLog.unshift({ time, type, desc });
  if (eventLog.length > 50) eventLog.pop();

  eventCount.textContent = `${eventLog.length} events`;

  eventsList.innerHTML = eventLog.map(item => `
    <div class="event-log-item">
      <span class="event-time">${item.time}</span>
      <span class="event-type-badge ${item.type}">${item.type}</span>
      <span class="event-desc">${escapeHtml(item.desc)}</span>
    </div>
  `).join('');
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showToast(message: string, duration = 3000) {
  actionToast.textContent = message;
  actionToast.style.borderColor = '#3b82f6';
  actionToast.style.color = '#60a5fa';
  actionToast.style.background = 'rgba(59, 130, 246, 0.2)';

  setTimeout(() => {
    actionToast.textContent = 'Ready for interaction';
    actionToast.style.borderColor = 'rgba(16, 185, 129, 0.25)';
    actionToast.style.color = '#34d399';
    actionToast.style.background = 'rgba(16, 185, 129, 0.1)';
  }, duration);
}

// Event Listeners: Document Switcher
docSelect.addEventListener('change', () => {
  if (docSelect.value === 'aichat') {
    setAppMode('aichat');
    showToast('Switched to Live AI Agent Chat Studio');
    return;
  }
  setAppMode('showcase');
  loadDocument(docSelect.value);
  showToast(`Loaded ${SHOWCASES[docSelect.value]?.filename}`);
});

// Live Textarea input
sourceTextarea.addEventListener('input', () => {
  const showcase = SHOWCASES[currentDocKey];
  const t0 = performance.now();
  view.content = sourceTextarea.value;
  const t1 = performance.now();
  astLatency.textContent = `⚡ ${(t1 - t0).toFixed(1)}ms AST`;

  const lines = sourceTextarea.value.split('\n').length;
  const sizeKb = (new Blob([sourceTextarea.value]).size / 1024).toFixed(1);
  fileMeta.textContent = `${lines} lines • ${sizeKb} KB`;
});

// View mode buttons (Split / Preview / Source)
viewModeBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    viewModeBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const mode = btn.getAttribute('data-view');
    workbench.className = `workbench-container view-${mode}`;
  });
});

// Two-way state binding listener from <a-mdui>
view.addEventListener('valuesChange', (e: Event) => {
  const customEvt = e as CustomEvent<{ key: string; value: unknown; values: Record<string, unknown> }>;
  const { key, value, values } = customEvt.detail;

  const showcase = SHOWCASES[currentDocKey];
  let newState = { ...values };
  if (showcase?.computeState) {
    newState = showcase.computeState(newState);
  }

  docState = newState;
  updateStateInspector();

  // Handle automatic checkout step transition from processing to receipt
  if (currentDocKey === 'checkout' && newState.checkoutStep === 'processing') {
    showToast('Authorizing payment with banking gateway…');
    setTimeout(() => {
      docState = {
        ...docState,
        checkoutStep: 'receipt',
        orderId: `RET-${Math.floor(10000 + Math.random() * 90000)}`
      };
      view.values = docState;
      updateStateInspector();
      logEvent('set', 'checkoutStep = "receipt" (Order Confirmed)');
      showToast('🎉 Order Successfully Confirmed!');
    }, 1500);
  }

  logEvent('set', `${key} = ${JSON.stringify(value)}`);
});

// Action listener from <a-mdui>
view.addEventListener('action', (e: Event) => {
  const customEvt = e as CustomEvent<{
    id: string;
    label: string;
    trigger: { type: string; payload: string; assignments?: Record<string, string> };
    attributes?: Record<string, string>;
  }>;

  const { label, trigger } = customEvt.detail;

  // Handle openExample navigation trigger
  if (trigger.type === ('openExample' as any) || trigger.payload.startsWith('openExample:')) {
    const targetKey = trigger.payload.replace(/^openExample:/, '').trim();
    if (SHOWCASES[targetKey]) {
      loadDocument(targetKey);
      showToast(`Navigated to ${SHOWCASES[targetKey].filename}`);
      logEvent('action', `Navigate to ${targetKey}`);
      return;
    }
  }

  // Handle open-panel trigger
  if (trigger.type === 'open-panel') {
    showToast(`Opened Sheet: ${trigger.payload}`);
    logEvent('panel', `Opened modal panel ${trigger.payload}`);
    return;
  }

  // General action toast
  showToast(`Fired [${label}] (${trigger.type}: ${trigger.payload})`);
  logEvent('action', `[${label}] -> ${trigger.type}: ${trigger.payload}`);
});

// Form Submission listener
view.addEventListener('submit', (e: Event) => {
  const customEvt = e as CustomEvent<{ valid: boolean; values: Record<string, unknown> }>;
  if (customEvt.detail.valid) {
    if (currentDocKey === 'checkout') {
      docState = { ...docState, checkoutStep: 'processing' };
      view.values = docState;
      updateStateInspector();
    }
    showToast('✓ Form submitted successfully!');
    logEvent('submit', `Form Valid: ${JSON.stringify(customEvt.detail.values)}`);
  } else {
    showToast('⚠️ Please fill out all required fields.');
    logEvent('submit', 'Validation Failed: missing required fields');
  }
});

// Panel open event
view.addEventListener('openPanel', (e: Event) => {
  const customEvt = e as CustomEvent<{ panelId: string }>;
  logEvent('panel', `Slide sheet: ${customEvt.detail.panelId}`);
});

// Reset State
btnResetState.addEventListener('click', () => {
  const showcase = SHOWCASES[currentDocKey];
  if (showcase) {
    docState = showcase.computeState ? showcase.computeState(showcase.getInitialState()) : showcase.getInitialState();
    view.values = docState;
    updateStateInspector();
    showToast('Reset state variables to defaults');
    logEvent('set', 'Reset all state variables');
  }
});

// Copy Source Button
document.getElementById('btn-copy-src')?.addEventListener('click', () => {
  navigator.clipboard.writeText(sourceTextarea.value);
  showToast('Copied source code to clipboard!');
});

// Reset Document to original template
document.getElementById('btn-reset-doc')?.addEventListener('click', () => {
  loadDocument(currentDocKey);
  showToast('Reverted document to original template');
});

// Bottom Inspector Tab Switcher
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');

    const tab = btn.getAttribute('data-tab');
    if (tab === 'state') {
      document.getElementById('tab-state')?.classList.add('active');
      btnResetState.style.display = 'inline-block';
      btnClearEvents.style.display = 'none';
    } else if (tab === 'events') {
      document.getElementById('tab-events')?.classList.add('active');
      btnResetState.style.display = 'none';
      btnClearEvents.style.display = 'inline-block';
    }
  });
});

btnClearEvents.addEventListener('click', () => {
  eventLog = [];
  eventsList.innerHTML = '<div class="empty-events-notice">Event stream cleared.</div>';
  eventCount.textContent = '0 events';
});

// Brand Theme Presets & Configuration
interface PresetConfig {
  key: string;
  name: string;
  color: string;
}

const PRESET_CONFIGS: Record<string, PresetConfig> = {
  default: { key: 'default', name: 'Default Indigo', color: '#2563eb' },
  dark: { key: 'dark', name: 'Cyberpunk Dark', color: '#3b82f6' },
  fintech: { key: 'fintech', name: 'Fintech Emerald', color: '#059669' },
  sunset: { key: 'sunset', name: 'Sunset Coral', color: '#f97316' },
  nordic: { key: 'nordic', name: 'Nordic Slate', color: '#475569' },
  amethyst: { key: 'amethyst', name: 'Royal Amethyst', color: '#8b5cf6' }
};

let currentPresetKey = 'dark';
let currentSurfaceMode: 'dark' | 'light' = 'dark';

function resolveTheme(key: string, surface: 'dark' | 'light', customPrimary?: string): MarkdownTheme {
  const isDark = surface === 'dark';
  const cfg = PRESET_CONFIGS[key] || PRESET_CONFIGS['default'];
  const primaryColor = customPrimary || cfg.color;

  if (key === 'default') {
    return isDark ? createBrandTheme(primaryColor, true) : defaultTheme;
  }
  if (key === 'dark') {
    return isDark ? darkTheme : createBrandTheme(primaryColor, false);
  }
  if (key === 'fintech') {
    return isDark ? createBrandTheme(primaryColor, true) : fintechTheme;
  }
  return createBrandTheme(primaryColor, isDark);
}

function applyPresetTheme(key: string, surfaceMode: 'dark' | 'light' = currentSurfaceMode) {
  currentPresetKey = key;
  currentSurfaceMode = surfaceMode;

  themePresetSelect.value = key;
  document.querySelectorAll('.preset-chip').forEach(c => {
    c.classList.toggle('active', c.getAttribute('data-preset') === key);
  });

  document.querySelectorAll('input[name="surface-mode"]').forEach(radio => {
    (radio as HTMLInputElement).checked = (radio as HTMLInputElement).value === surfaceMode;
  });

  const isDark = surfaceMode === 'dark';
  if (isDark) {
    document.body.classList.remove('theme-light');
    document.body.classList.add('theme-dark');
  } else {
    document.body.classList.remove('theme-dark');
    document.body.classList.add('theme-light');
  }

  const theme = resolveTheme(key, surfaceMode);
  view.theme = theme;

  const vars = themeToCssVariables(theme);
  const previewCanvasWrapper = document.getElementById('preview-canvas-wrapper');
  const previewPane = document.getElementById('preview-pane');
  const bg = vars['--mdui-color-background'] || (isDark ? '#090d16' : '#ffffff');
  const textCol = vars['--mdui-color-text'] || (isDark ? '#f8fafc' : '#0f172a');

  if (previewCanvasWrapper) {
    previewCanvasWrapper.style.setProperty('--mdui-color-background', bg);
    previewCanvasWrapper.style.setProperty('--mdui-color-text', textCol);
    previewCanvasWrapper.style.backgroundColor = bg;
  }
  if (previewPane) {
    previewPane.style.setProperty('--mdui-color-background', bg);
    previewPane.style.setProperty('--mdui-color-text', textCol);
    previewPane.style.backgroundColor = bg;
  }
  view.style.setProperty('--mdui-color-background', bg);
  view.style.setProperty('--mdui-color-text', textCol);
  view.style.backgroundColor = 'transparent';

  const color = PRESET_CONFIGS[key]?.color || '#3b82f6';
  brandColorPicker.value = color;

  document.documentElement.style.setProperty('--primary-color', color);
  document.documentElement.style.setProperty('--primary-hover', color);
  document.documentElement.style.setProperty('--mdui-color-primary', color);
  document.documentElement.style.setProperty('--mdui-color-primary-hover', color);

  updateCssTokens();
}

function applyCustomColor(color: string) {
  const isDark = currentSurfaceMode === 'dark';
  const theme = createBrandTheme(color, isDark);
  view.theme = theme;

  const vars = themeToCssVariables(theme);
  const previewCanvasWrapper = document.getElementById('preview-canvas-wrapper');
  const previewPane = document.getElementById('preview-pane');
  const bg = vars['--mdui-color-background'] || (isDark ? '#090d16' : '#ffffff');
  const textCol = vars['--mdui-color-text'] || (isDark ? '#f8fafc' : '#0f172a');

  if (previewCanvasWrapper) {
    previewCanvasWrapper.style.setProperty('--mdui-color-background', bg);
    previewCanvasWrapper.style.setProperty('--mdui-color-text', textCol);
    previewCanvasWrapper.style.backgroundColor = bg;
  }
  if (previewPane) {
    previewPane.style.setProperty('--mdui-color-background', bg);
    previewPane.style.setProperty('--mdui-color-text', textCol);
    previewPane.style.backgroundColor = bg;
  }
  view.style.setProperty('--mdui-color-background', bg);
  view.style.setProperty('--mdui-color-text', textCol);
  view.style.backgroundColor = 'transparent';

  document.documentElement.style.setProperty('--primary-color', color);
  document.documentElement.style.setProperty('--primary-hover', color);
  document.documentElement.style.setProperty('--mdui-color-primary', color);
  document.documentElement.style.setProperty('--mdui-color-primary-hover', color);

  updateCssTokens();
}

themePresetSelect.addEventListener('change', () => {
  const key = themePresetSelect.value;
  if (key === 'dark') {
    currentSurfaceMode = 'dark';
  }
  applyPresetTheme(key, currentSurfaceMode);
});

// Brand Hue Color Picker
brandColorPicker.addEventListener('input', () => {
  applyCustomColor(brandColorPicker.value);
});

// Brand Studio Drawer
btnToggleStudio.addEventListener('click', () => {
  studioDrawer.classList.toggle('open');
  drawerBackdrop.classList.toggle('active');
});

btnCloseStudio.addEventListener('click', () => {
  studioDrawer.classList.remove('open');
  drawerBackdrop.classList.remove('active');
});

drawerBackdrop.addEventListener('click', () => {
  studioDrawer.classList.remove('open');
  drawerBackdrop.classList.remove('active');
});

// Preset Chips inside Drawer
document.querySelectorAll('.preset-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const preset = chip.getAttribute('data-preset');
    if (preset) {
      if (preset === 'dark') {
        currentSurfaceMode = 'dark';
      }
      applyPresetTheme(preset, currentSurfaceMode);
    }
  });
});

// Surface Mode (Dark / Light)
document.querySelectorAll('input[name="surface-mode"]').forEach(radio => {
  radio.addEventListener('change', (e) => {
    const val = (e.target as HTMLInputElement).value as 'dark' | 'light';
    applyPresetTheme(currentPresetKey, val);
  });
});

// Geometry Sliders
drawerCardRadius.addEventListener('input', () => {
  const val = `${drawerCardRadius.value}px`;
  drawerCardRadiusVal.textContent = val;
  view.style.setProperty('--mdui-radius-card', val);
  updateCssTokens();
});

drawerBtnRadius.addEventListener('input', () => {
  const val = `${drawerBtnRadius.value}px`;
  drawerBtnRadiusVal.textContent = val;
  view.style.setProperty('--mdui-radius-button', val);
  updateCssTokens();
});

drawerWidth.addEventListener('input', () => {
  const val = `${drawerWidth.value}px`;
  drawerWidthVal.textContent = val;
  view.style.setProperty('--mdui-resolved-container-width', val);
  view.style.setProperty('--mdui-max-paragraph-width', val);
  updateCssTokens();
});

function updateCssTokens() {
  const primary = brandColorPicker.value;
  const cardRad = `${drawerCardRadius.value}px`;
  const btnRad = `${drawerBtnRadius.value}px`;
  const maxW = `${drawerWidth.value}px`;

  cssTokensPreview.textContent = `:root {
  --mdui-color-primary: ${primary};
  --mdui-radius-card: ${cardRad};
  --mdui-radius-button: ${btnRad};
  --mdui-max-paragraph-width: ${maxW};
}`;
}

// Initial application boot
loadDocument('checkout');
applyPresetTheme('dark', 'dark');

