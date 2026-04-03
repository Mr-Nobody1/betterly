import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { resizeLayout } from '../../utils/windowResize.js';

export class CustomizeView extends LitElement {
    static styles = css`
        * {
            font-family:
                'Inter',
                -apple-system,
                BlinkMacSystemFont,
                sans-serif;
            cursor: default;
            user-select: none;
        }

        :host {
            display: block;
            height: 100%;
        }

        .settings-layout {
            display: flex;
            height: 100%;
        }

        /* Sidebar */
        .settings-sidebar {
            width: 160px;
            min-width: 160px;
            border-right: 1px solid var(--border-color);
            padding: 8px 0;
            display: flex;
            flex-direction: column;
            gap: 2px;
        }

        .sidebar-item {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 12px;
            margin: 0 8px;
            border-radius: 3px;
            font-size: 12px;
            color: var(--text-secondary);
            cursor: pointer;
            transition: all 0.1s ease;
            border: none;
            background: transparent;
            text-align: left;
            width: calc(100% - 16px);
        }

        .sidebar-item:hover {
            background: var(--hover-background);
            color: var(--text-color);
        }

        .sidebar-item.active {
            background: var(--bg-tertiary);
            color: var(--text-color);
        }

        .sidebar-item svg {
            width: 16px;
            height: 16px;
            flex-shrink: 0;
        }

        .sidebar-item.danger {
            color: var(--error-color);
        }

        .sidebar-item.danger:hover,
        .sidebar-item.danger.active {
            color: var(--error-color);
        }

        /* Main content */
        .settings-content {
            flex: 1;
            padding: 16px 0;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
        }

        .settings-content > * {
            flex-shrink: 0;
        }

        .settings-content > .profile-section {
            flex: 1;
            min-height: 0;
        }

        .settings-content::-webkit-scrollbar {
            width: 8px;
        }

        .settings-content::-webkit-scrollbar-track {
            background: transparent;
        }

        .settings-content::-webkit-scrollbar-thumb {
            background: var(--scrollbar-thumb);
            border-radius: 4px;
        }

        .settings-content::-webkit-scrollbar-thumb:hover {
            background: var(--scrollbar-thumb-hover);
        }

        .content-header {
            font-size: 16px;
            font-weight: 600;
            color: var(--text-color);
            margin-bottom: 16px;
            padding: 0 16px 12px 16px;
            border-bottom: 1px solid var(--border-color);
        }

        .settings-section {
            padding: 12px 16px;
        }

        .section-title {
            font-size: 11px;
            font-weight: 600;
            color: var(--text-muted);
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 12px;
        }

        .form-grid {
            display: grid;
            gap: 12px;
            padding: 0 16px;
        }

        .form-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            align-items: start;
        }

        @media (max-width: 600px) {
            .form-row {
                grid-template-columns: 1fr;
            }
        }

        .form-group {
            display: flex;
            flex-direction: column;
            gap: 6px;
        }

        .form-group.full-width {
            grid-column: 1 / -1;
        }

        .form-label {
            font-weight: 500;
            font-size: 12px;
            color: var(--text-color);
            display: flex;
            align-items: center;
            gap: 6px;
        }

        .form-description {
            font-size: 11px;
            color: var(--text-muted);
            line-height: 1.4;
            margin-top: 2px;
        }

        .form-control {
            background: var(--input-background);
            color: var(--text-color);
            border: 1px solid var(--border-color);
            padding: 8px 10px;
            border-radius: 3px;
            font-size: 12px;
            transition: border-color 0.1s ease;
        }

        .form-control:focus {
            outline: none;
            border-color: var(--border-default);
        }

        .form-control:hover:not(:focus) {
            border-color: var(--border-default);
        }

        select.form-control {
            cursor: pointer;
            appearance: none;
            background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b6b6b' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e");
            background-position: right 8px center;
            background-repeat: no-repeat;
            background-size: 12px;
            padding-right: 28px;
        }

        textarea.form-control {
            resize: vertical;
            min-height: 60px;
            line-height: 1.4;
            font-family: inherit;
        }

        /* Profile section with expanding textarea */
        .profile-section {
            display: flex;
            flex-direction: column;
            height: 100%;
        }

        .profile-section .form-grid {
            flex: 1;
            display: flex;
            flex-direction: column;
        }

        .profile-section .form-group.expand {
            flex: 1;
            display: flex;
            flex-direction: column;
        }

        .profile-section .form-group.expand textarea {
            flex: 1;
            resize: none;
        }

        textarea.form-control::placeholder {
            color: var(--placeholder-color);
        }

        .current-selection {
            display: inline-flex;
            align-items: center;
            font-size: 10px;
            color: var(--text-secondary);
            background: var(--bg-tertiary);
            padding: 2px 6px;
            border-radius: 3px;
            font-weight: 500;
        }

        .keybind-input {
            cursor: pointer;
            font-family: 'SF Mono', Monaco, monospace;
            text-align: center;
            letter-spacing: 0.5px;
            font-weight: 500;
        }

        .keybind-input:focus {
            cursor: text;
        }

        .keybind-input::placeholder {
            color: var(--placeholder-color);
            font-style: italic;
        }

        .reset-keybinds-button {
            background: transparent;
            color: var(--text-color);
            border: 1px solid var(--border-color);
            padding: 6px 10px;
            border-radius: 3px;
            font-size: 11px;
            font-weight: 500;
            cursor: pointer;
            transition: background 0.1s ease;
        }

        .reset-keybinds-button:hover {
            background: var(--hover-background);
        }

        .keybinds-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 8px;
        }

        .keybinds-table th,
        .keybinds-table td {
            padding: 8px 0;
            text-align: left;
            border-bottom: 1px solid var(--border-color);
        }

        .keybinds-table th {
            font-weight: 600;
            font-size: 11px;
            color: var(--text-muted);
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }

        .keybinds-table td {
            vertical-align: middle;
        }

        .keybinds-table .action-name {
            font-weight: 500;
            color: var(--text-color);
            font-size: 12px;
        }

        .keybinds-table .action-description {
            font-size: 10px;
            color: var(--text-muted);
            margin-top: 1px;
        }

        .keybinds-table .keybind-input {
            min-width: 100px;
            padding: 4px 8px;
            margin: 0;
            font-size: 11px;
        }

        .keybinds-table tr:hover {
            background: var(--hover-background);
        }

        .keybinds-table tr:last-child td {
            border-bottom: none;
        }

        .table-reset-row {
            border-top: 1px solid var(--border-color);
        }

        .table-reset-row td {
            padding-top: 10px;
            padding-bottom: 8px;
            border-bottom: none;
        }

        .table-reset-row:hover {
            background: transparent;
        }

        .settings-note {
            font-size: 11px;
            color: var(--text-muted);
            text-align: center;
            margin-top: 16px;
            padding: 12px;
            border-top: 1px solid var(--border-color);
        }

        .keybind-note {
            margin-top: 8px;
            color: var(--text-muted);
            font-size: 11px;
        }

        .checkbox-group {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px 0;
        }

        .checkbox-input {
            width: 14px;
            height: 14px;
            accent-color: var(--text-color);
            cursor: pointer;
        }

        .checkbox-label {
            font-weight: 500;
            font-size: 12px;
            color: var(--text-color);
            cursor: pointer;
            user-select: none;
        }

        /* Slider styles */
        .slider-container {
            display: flex;
            flex-direction: column;
            gap: 8px;
        }

        .slider-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .slider-value {
            font-size: 11px;
            color: var(--text-secondary);
            background: var(--bg-tertiary);
            padding: 2px 6px;
            border-radius: 3px;
            font-weight: 500;
            font-family: 'SF Mono', Monaco, monospace;
        }

        .slider-input {
            -webkit-appearance: none;
            appearance: none;
            width: 100%;
            height: 4px;
            border-radius: 2px;
            background: var(--border-color);
            outline: none;
            cursor: pointer;
        }

        .slider-input::-webkit-slider-thumb {
            -webkit-appearance: none;
            appearance: none;
            width: 14px;
            height: 14px;
            border-radius: 50%;
            background: var(--text-color);
            cursor: pointer;
            border: none;
        }

        .slider-input::-moz-range-thumb {
            width: 14px;
            height: 14px;
            border-radius: 50%;
            background: var(--text-color);
            cursor: pointer;
            border: none;
        }

        .slider-labels {
            display: flex;
            justify-content: space-between;
            margin-top: 4px;
            font-size: 10px;
            color: var(--text-muted);
        }

        /* Color picker styles */
        .color-picker-container {
            display: flex;
            align-items: center;
            gap: 10px;
        }

        .color-picker-input {
            -webkit-appearance: none;
            appearance: none;
            width: 40px;
            height: 32px;
            border: 1px solid var(--border-color);
            border-radius: 3px;
            cursor: pointer;
            padding: 2px;
            background: var(--input-background);
        }

        .color-picker-input::-webkit-color-swatch-wrapper {
            padding: 0;
        }

        .color-picker-input::-webkit-color-swatch {
            border: none;
            border-radius: 2px;
        }

        .color-hex-input {
            width: 80px;
            font-family: 'SF Mono', Monaco, monospace;
            text-transform: uppercase;
        }

        .reset-color-button {
            background: transparent;
            color: var(--text-secondary);
            border: 1px solid var(--border-color);
            padding: 6px 10px;
            border-radius: 3px;
            font-size: 11px;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.1s ease;
        }

        .reset-color-button:hover {
            background: var(--hover-background);
            color: var(--text-color);
        }

        /* Danger button and status */
        .danger-button {
            background: transparent;
            color: var(--error-color);
            border: 1px solid var(--error-color);
            padding: 8px 14px;
            border-radius: 3px;
            font-size: 11px;
            font-weight: 500;
            cursor: pointer;
            transition: background 0.1s ease;
        }

        .danger-button:hover {
            background: rgba(241, 76, 76, 0.1);
        }

        .danger-button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }

        .status-message {
            margin-top: 12px;
            padding: 8px 12px;
            border-radius: 3px;
            font-size: 11px;
            font-weight: 500;
        }

        .status-success {
            background: var(--bg-secondary);
            color: var(--success-color);
            border-left: 2px solid var(--success-color);
        }

        .status-error {
            background: var(--bg-secondary);
            color: var(--error-color);
            border-left: 2px solid var(--error-color);
        }
    `;

    static properties = {
        selectedProfile: { type: String },
        selectedLanguage: { type: String },
        selectedImageQuality: { type: String },
        layoutMode: { type: String },
        keybinds: { type: Object },
        googleSearchEnabled: { type: Boolean },
        backgroundTransparency: { type: Number },
        fontSize: { type: Number },
        theme: { type: String },
        onProfileChange: { type: Function },
        onLanguageChange: { type: Function },
        onImageQualityChange: { type: Function },
        onLayoutModeChange: { type: Function },
        activeSection: { type: String },
        isClearing: { type: Boolean },
        clearStatusMessage: { type: String },
        clearStatusType: { type: String },
        isManagingMemory: { type: Boolean },
        memoryStatusMessage: { type: String },
        memoryStatusType: { type: String },
        responseVerbosity: { type: String },
        codeDetailLevel: { type: String },
        includeExamples: { type: Boolean },
        renderMode: { type: String },
        selectedModel: { type: String },
        keybindError: { type: String },
        interviewSkill: { type: String },
        interviewCompany: { type: String },
        interviewRoleTitle: { type: String },
        interviewStage: { type: String },
        interviewFocusAreas: { type: String },
        interviewExtraContext: { type: String },
    };

    constructor() {
        super();
        this.selectedProfile = 'interview';
        this.selectedLanguage = 'en-US';
        this.selectedImageQuality = 'medium';
        this.layoutMode = 'normal';
        this.keybinds = this.getDefaultKeybinds();
        this.onProfileChange = () => {};
        this.onLanguageChange = () => {};
        this.onImageQualityChange = () => {};
        this.onLayoutModeChange = () => {};

        // Google Search default
        this.googleSearchEnabled = true;

        // Clear data state
        this.isClearing = false;
        this.clearStatusMessage = '';
        this.clearStatusType = '';
        this.isManagingMemory = false;
        this.memoryStatusMessage = '';
        this.memoryStatusType = '';

        // Background transparency default
        this.backgroundTransparency = 0.8;

        // Font size default (in pixels)
        this.fontSize = 20;

        // Audio mode default
        this.audioMode = 'speaker_only';

        // Custom prompt
        this.customPrompt = '';

        // Active section for sidebar navigation
        this.activeSection = 'profile';

        // Theme default
        this.theme = 'dark';

        // Response Quality defaults
        this.responseVerbosity = 'balanced';
        this.codeDetailLevel = 'complete';
        this.includeExamples = true;
        this.renderMode = 'streaming';
        this.selectedModel = 'flash';
        this.keybindError = '';
        this.interviewSkill = 'software_engineer';
        this.interviewCompany = '';
        this.interviewRoleTitle = '';
        this.interviewStage = '';
        this.interviewFocusAreas = '';
        this.interviewExtraContext = '';

        this._loadFromStorage();
    }

    getThemes() {
        return cheatingDaddy.theme.getAll();
    }

    setActiveSection(section) {
        this.activeSection = section;
        this.requestUpdate();
    }

    getSidebarSections() {
        return [
            { id: 'profile', name: 'Profile', icon: 'user' },
            { id: 'quality', name: 'Response Quality', icon: 'sparkles' },
            { id: 'model', name: 'Model', icon: 'cpu' },
            { id: 'appearance', name: 'Appearance', icon: 'display' },
            { id: 'audio', name: 'Audio', icon: 'mic' },
            { id: 'language', name: 'Language', icon: 'globe' },
            { id: 'capture', name: 'Capture', icon: 'camera' },
            { id: 'keyboard', name: 'Keyboard', icon: 'keyboard' },
            { id: 'search', name: 'Search', icon: 'search' },
            { id: 'memory', name: 'Memory & History', icon: 'database' },
            { id: 'advanced', name: 'Advanced', icon: 'warning', danger: true },
        ];
    }

    renderSidebarIcon(icon) {
        const icons = {
            user: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <path
                    d="M19 21V19C19 17.9391 18.5786 16.9217 17.8284 16.1716C17.0783 15.4214 16.0609 15 15 15H9C7.93913 15 6.92172 15.4214 6.17157 16.1716C5.42143 16.9217 5 17.9391 5 19V21"
                ></path>
                <circle cx="12" cy="7" r="4"></circle>
            </svg>`,
            mic: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                <line x1="12" y1="19" x2="12" y2="23"></line>
                <line x1="8" y1="23" x2="16" y2="23"></line>
            </svg>`,
            globe: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="2" y1="12" x2="22" y2="12"></line>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>`,
            display: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
            </svg>`,
            camera: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                <circle cx="12" cy="13" r="4"></circle>
            </svg>`,
            keyboard: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <rect x="2" y="4" width="20" height="16" rx="2" ry="2"></rect>
                <path d="M6 8h.001"></path>
                <path d="M10 8h.001"></path>
                <path d="M14 8h.001"></path>
                <path d="M18 8h.001"></path>
                <path d="M8 12h.001"></path>
                <path d="M12 12h.001"></path>
                <path d="M16 12h.001"></path>
                <path d="M7 16h10"></path>
            </svg>`,
            search: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>`,
            database: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <ellipse cx="12" cy="5" rx="8" ry="3"></ellipse>
                <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"></path>
                <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"></path>
            </svg>`,
            warning: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>`,
            sparkles: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <path
                    d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z"
                ></path>
            </svg>`,
            cpu: html`<svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect>
                <rect x="9" y="9" width="6" height="6"></rect>
                <line x1="9" y1="1" x2="9" y2="4"></line>
                <line x1="15" y1="1" x2="15" y2="4"></line>
                <line x1="9" y1="20" x2="9" y2="23"></line>
                <line x1="15" y1="20" x2="15" y2="23"></line>
                <line x1="20" y1="9" x2="23" y2="9"></line>
                <line x1="20" y1="14" x2="23" y2="14"></line>
                <line x1="1" y1="9" x2="4" y2="9"></line>
                <line x1="1" y1="14" x2="4" y2="14"></line>
            </svg>`,
        };
        return icons[icon] || '';
    }

    async _loadFromStorage() {
        try {
            const [prefs, keybinds] = await Promise.all([cheatingDaddy.storage.getPreferences(), cheatingDaddy.storage.getKeybinds()]);

            this.googleSearchEnabled = prefs.googleSearchEnabled ?? true;
            this.backgroundTransparency = prefs.backgroundTransparency ?? 0.8;
            this.fontSize = prefs.fontSize ?? 20;
            this.audioMode = prefs.audioMode ?? 'speaker_only';
            this.customPrompt = prefs.customPrompt ?? '';
            this.theme = prefs.theme ?? 'dark';
            // Response Quality settings
            this.responseVerbosity = prefs.responseVerbosity ?? 'balanced';
            this.codeDetailLevel = prefs.codeDetailLevel ?? 'complete';
            this.includeExamples = prefs.includeExamples ?? true;
            this.renderMode = prefs.renderMode ?? 'streaming';
            this.selectedModel = prefs.selectedModel ?? 'flash';
            this.interviewSkill = prefs.interviewSkill ?? 'software_engineer';
            this.interviewCompany = prefs.interviewCompany ?? '';
            this.interviewRoleTitle = prefs.interviewRoleTitle ?? '';
            this.interviewStage = prefs.interviewStage ?? '';
            this.interviewFocusAreas = prefs.interviewFocusAreas ?? '';
            this.interviewExtraContext = prefs.interviewExtraContext ?? '';

            if (keybinds) {
                this.keybinds = this.ensureUniqueKeybinds({ ...this.getDefaultKeybinds(), ...keybinds });
            }

            this.updateBackgroundTransparency();
            this.updateFontSize();
            this.requestUpdate();
        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    connectedCallback() {
        super.connectedCallback();
        // Resize window for this view
        resizeLayout();
    }

    getProfiles() {
        return [
            {
                value: 'interview',
                name: 'Job Interview',
                description: 'Get help with answering interview questions',
            },
            {
                value: 'sales',
                name: 'Sales Call',
                description: 'Assist with sales conversations and objection handling',
            },
            {
                value: 'meeting',
                name: 'Business Meeting',
                description: 'Support for professional meetings and discussions',
            },
            {
                value: 'presentation',
                name: 'Presentation',
                description: 'Help with presentations and public speaking',
            },
            {
                value: 'negotiation',
                name: 'Negotiation',
                description: 'Guidance for business negotiations and deals',
            },
            {
                value: 'exam',
                name: 'Exam Assistant',
                description: 'Academic assistance for test-taking and exam questions',
            },
        ];
    }

    getLanguages() {
        return [
            { value: 'en-US', name: 'English (US)' },
            { value: 'en-GB', name: 'English (UK)' },
            { value: 'en-AU', name: 'English (Australia)' },
            { value: 'en-IN', name: 'English (India)' },
            { value: 'de-DE', name: 'German (Germany)' },
            { value: 'es-US', name: 'Spanish (United States)' },
            { value: 'es-ES', name: 'Spanish (Spain)' },
            { value: 'fr-FR', name: 'French (France)' },
            { value: 'fr-CA', name: 'French (Canada)' },
            { value: 'hi-IN', name: 'Hindi (India)' },
            { value: 'pt-BR', name: 'Portuguese (Brazil)' },
            { value: 'ar-XA', name: 'Arabic (Generic)' },
            { value: 'id-ID', name: 'Indonesian (Indonesia)' },
            { value: 'it-IT', name: 'Italian (Italy)' },
            { value: 'ja-JP', name: 'Japanese (Japan)' },
            { value: 'tr-TR', name: 'Turkish (Turkey)' },
            { value: 'vi-VN', name: 'Vietnamese (Vietnam)' },
            { value: 'bn-IN', name: 'Bengali (India)' },
            { value: 'gu-IN', name: 'Gujarati (India)' },
            { value: 'kn-IN', name: 'Kannada (India)' },
            { value: 'ml-IN', name: 'Malayalam (India)' },
            { value: 'mr-IN', name: 'Marathi (India)' },
            { value: 'ta-IN', name: 'Tamil (India)' },
            { value: 'te-IN', name: 'Telugu (India)' },
            { value: 'nl-NL', name: 'Dutch (Netherlands)' },
            { value: 'ko-KR', name: 'Korean (South Korea)' },
            { value: 'cmn-CN', name: 'Mandarin Chinese (China)' },
            { value: 'pl-PL', name: 'Polish (Poland)' },
            { value: 'ru-RU', name: 'Russian (Russia)' },
            { value: 'th-TH', name: 'Thai (Thailand)' },
        ];
    }

    getProfileNames() {
        return {
            interview: 'Job Interview',
            sales: 'Sales Call',
            meeting: 'Business Meeting',
            presentation: 'Presentation',
            negotiation: 'Negotiation',
            exam: 'Exam Assistant',
        };
    }

    async handleProfileSelect(e) {
        this.selectedProfile = e.target.value;
        await this.onProfileChange(this.selectedProfile);
        this._notifySettingsChanged();
    }

    getInterviewSkills() {
        return [
            {
                value: 'software_engineer',
                name: 'Software Engineer',
                description: 'Balanced coding, architecture, and delivery trade-offs',
            },
            {
                value: 'frontend',
                name: 'Frontend Engineer',
                description: 'UI architecture, performance, accessibility, and state trade-offs',
            },
            {
                value: 'backend',
                name: 'Backend Engineer',
                description: 'APIs, data modeling, reliability, and observability',
            },
            {
                value: 'fullstack',
                name: 'Fullstack Engineer',
                description: 'Cross-layer decisions across UI, services, and delivery',
            },
            {
                value: 'ml',
                name: 'ML Engineer',
                description: 'Evaluation, deployment, monitoring, and model lifecycle trade-offs',
            },
        ];
    }

    async handleInterviewSkillChange(e) {
        this.interviewSkill = e.target.value;
        await cheatingDaddy.storage.updatePreference('interviewSkill', this.interviewSkill);
        this._notifySettingsChanged();
        this.requestUpdate();
    }

    async handleInterviewFieldChange(key, value) {
        this[key] = value;
        await cheatingDaddy.storage.updatePreference(key, value);
        this._notifySettingsChanged();
        this.requestUpdate();
    }

    handleLanguageSelect(e) {
        this.selectedLanguage = e.target.value;
        this.onLanguageChange(this.selectedLanguage);
    }

    handleImageQualitySelect(e) {
        this.selectedImageQuality = e.target.value;
        this.onImageQualityChange(e.target.value);
    }

    handleLayoutModeSelect(e) {
        this.layoutMode = e.target.value;
        this.onLayoutModeChange(e.target.value);
    }

    async handleCustomPromptInput(e) {
        this.customPrompt = e.target.value;
        await cheatingDaddy.storage.updatePreference('customPrompt', e.target.value);
        this._notifySettingsChanged();
    }

    async handleAudioModeSelect(e) {
        this.audioMode = e.target.value;
        await cheatingDaddy.storage.updatePreference('audioMode', e.target.value);
        this.requestUpdate();
    }

    async handleThemeChange(e) {
        this.theme = e.target.value;
        await cheatingDaddy.theme.save(this.theme);
        this.updateBackgroundAppearance();
        this.requestUpdate();
    }

    getDefaultKeybinds() {
        const isMac = cheatingDaddy.isMacOS || navigator.platform.includes('Mac');
        return {
            moveUp: isMac ? 'Alt+Up' : 'Ctrl+Up',
            moveDown: isMac ? 'Alt+Down' : 'Ctrl+Down',
            moveLeft: isMac ? 'Alt+Left' : 'Ctrl+Left',
            moveRight: isMac ? 'Alt+Right' : 'Ctrl+Right',
            toggleVisibility: isMac ? 'Cmd+\\' : 'Ctrl+\\',
            toggleClickThrough: isMac ? 'Cmd+M' : 'Ctrl+M',
            nextStep: isMac ? 'Cmd+Enter' : 'Ctrl+Enter',
            captureBatch: isMac ? 'Cmd+Shift+S' : 'Ctrl+Shift+S',
            sendBatch: isMac ? 'Cmd+Shift+D' : 'Ctrl+Shift+D',
            previousResponse: isMac ? 'Cmd+[' : 'Ctrl+[',
            nextResponse: isMac ? 'Cmd+]' : 'Ctrl+]',
            scrollUp: isMac ? 'Cmd+Shift+Up' : 'Ctrl+Shift+Up',
            scrollDown: isMac ? 'Cmd+Shift+Down' : 'Ctrl+Shift+Down',
        };
    }

    ensureUniqueKeybinds(candidateKeybinds) {
        const defaults = this.getDefaultKeybinds();
        const normalizedSeen = new Set();
        const resolved = {};

        this.getKeybindActions().forEach(action => {
            const configured = candidateKeybinds[action.key] || defaults[action.key];
            const normalized = configured.toLowerCase();

            if (!normalizedSeen.has(normalized)) {
                resolved[action.key] = configured;
                normalizedSeen.add(normalized);
                return;
            }

            const fallback = defaults[action.key];
            const fallbackNormalized = fallback.toLowerCase();
            if (!normalizedSeen.has(fallbackNormalized)) {
                resolved[action.key] = fallback;
                normalizedSeen.add(fallbackNormalized);
                return;
            }

            resolved[action.key] = configured;
        });

        return resolved;
    }

    async saveKeybinds() {
        await cheatingDaddy.storage.setKeybinds(this.keybinds);
        // Send to main process to update global shortcuts
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.send('update-keybinds', this.keybinds);
        }
    }

    handleKeybindChange(action, value) {
        const normalizedValue = value.trim().toLowerCase();
        const conflictEntry = Object.entries(this.keybinds).find(
            ([key, keybind]) => key !== action && keybind && keybind.toLowerCase() === normalizedValue
        );

        if (conflictEntry) {
            const conflictingAction = this.getKeybindActions().find(item => item.key === conflictEntry[0]);
            const conflictingName = conflictingAction?.name || conflictEntry[0];
            this.keybindError = `"${value}" is already assigned to "${conflictingName}".`;
            this.requestUpdate();
            return false;
        }

        this.keybindError = '';
        this.keybinds = { ...this.keybinds, [action]: value };
        this.saveKeybinds();
        this.requestUpdate();
        return true;
    }

    async resetKeybinds() {
        this.keybinds = this.getDefaultKeybinds();
        this.keybindError = '';
        await cheatingDaddy.storage.setKeybinds(null);
        this.requestUpdate();
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.send('update-keybinds', this.keybinds);
        }
    }

    getKeybindActions() {
        return [
            {
                key: 'moveUp',
                name: 'Move Window Up',
                description: 'Move the application window up',
            },
            {
                key: 'moveDown',
                name: 'Move Window Down',
                description: 'Move the application window down',
            },
            {
                key: 'moveLeft',
                name: 'Move Window Left',
                description: 'Move the application window left',
            },
            {
                key: 'moveRight',
                name: 'Move Window Right',
                description: 'Move the application window right',
            },
            {
                key: 'toggleVisibility',
                name: 'Toggle Window Visibility',
                description: 'Show/hide the application window',
            },
            {
                key: 'toggleClickThrough',
                name: 'Toggle Click-through Mode',
                description: 'Enable/disable click-through functionality',
            },
            {
                key: 'nextStep',
                name: 'Ask Next Step',
                description: 'Take screenshot and ask AI for the next step suggestion',
            },
            {
                key: 'captureBatch',
                name: 'Capture Screenshot (Batch)',
                description: 'Capture screenshot into S1/S2/S3 queue without sending',
            },
            {
                key: 'sendBatch',
                name: 'Send Screenshot Batch',
                description: 'Send all queued screenshots together as one prompt',
            },
            {
                key: 'previousResponse',
                name: 'Previous Response',
                description: 'Navigate to the previous AI response',
            },
            {
                key: 'nextResponse',
                name: 'Next Response',
                description: 'Navigate to the next AI response',
            },
            {
                key: 'scrollUp',
                name: 'Scroll Response Up',
                description: 'Scroll the AI response content up',
            },
            {
                key: 'scrollDown',
                name: 'Scroll Response Down',
                description: 'Scroll the AI response content down',
            },
        ];
    }

    handleKeybindFocus(e) {
        e.target.placeholder = 'Press key combination...';
        e.target.select();
    }

    handleKeybindInput(e) {
        e.preventDefault();

        const modifiers = [];

        // Check modifiers
        if (e.ctrlKey) modifiers.push('Ctrl');
        if (e.metaKey) modifiers.push('Cmd');
        if (e.altKey) modifiers.push('Alt');
        if (e.shiftKey) modifiers.push('Shift');

        // Get the main key
        let mainKey = e.key;

        // Handle special keys
        switch (e.code) {
            case 'ArrowUp':
                mainKey = 'Up';
                break;
            case 'ArrowDown':
                mainKey = 'Down';
                break;
            case 'ArrowLeft':
                mainKey = 'Left';
                break;
            case 'ArrowRight':
                mainKey = 'Right';
                break;
            case 'Enter':
                mainKey = 'Enter';
                break;
            case 'Space':
                mainKey = 'Space';
                break;
            case 'Backslash':
                mainKey = '\\';
                break;
            case 'KeyS':
                if (e.shiftKey) mainKey = 'S';
                break;
            case 'KeyM':
                mainKey = 'M';
                break;
            default:
                if (e.key.length === 1) {
                    mainKey = e.key.toUpperCase();
                }
                break;
        }

        // Skip if only modifier keys are pressed
        if (['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) {
            return;
        }

        // Construct keybind string
        const keybind = [...modifiers, mainKey].join('+');

        // Get the action from the input's data attribute
        const action = e.target.dataset.action;

        // Update the keybind
        const updated = this.handleKeybindChange(action, keybind);

        if (updated) {
            // Update the input value
            e.target.value = keybind;
            e.target.blur();
        } else {
            e.target.select();
        }
    }

    async handleGoogleSearchChange(e) {
        this.googleSearchEnabled = e.target.checked;
        await cheatingDaddy.storage.updatePreference('googleSearchEnabled', this.googleSearchEnabled);

        // Notify main process if available
        if (window.require) {
            try {
                const { ipcRenderer } = window.require('electron');
                await ipcRenderer.invoke('update-google-search-setting', this.googleSearchEnabled);
            } catch (error) {
                console.error('Failed to notify main process:', error);
            }
        }

        this.requestUpdate();
    }

    async clearLocalData() {
        if (this.isClearing) return;

        this.isClearing = true;
        this.clearStatusMessage = '';
        this.clearStatusType = '';
        this.requestUpdate();

        try {
            await cheatingDaddy.storage.clearAll();

            this.clearStatusMessage = 'Successfully cleared all local data';
            this.clearStatusType = 'success';
            this.requestUpdate();

            // Close the application after a short delay
            setTimeout(() => {
                this.clearStatusMessage = 'Closing application...';
                this.requestUpdate();
                setTimeout(async () => {
                    if (window.require) {
                        const { ipcRenderer } = window.require('electron');
                        await ipcRenderer.invoke('quit-application');
                    }
                }, 1000);
            }, 2000);
        } catch (error) {
            console.error('Error clearing data:', error);
            this.clearStatusMessage = `Error clearing data: ${error.message}`;
            this.clearStatusType = 'error';
        } finally {
            this.isClearing = false;
            this.requestUpdate();
        }
    }

    async handleResetCurrentMemory() {
        if (this.isManagingMemory || !window.require) return;

        this.isManagingMemory = true;
        this.memoryStatusMessage = '';
        this.memoryStatusType = '';
        this.requestUpdate();

        try {
            const { ipcRenderer } = window.require('electron');
            const result = await ipcRenderer.invoke('reset-current-memory');
            if (!result.success) {
                throw new Error(result.error || 'Failed to reset current memory');
            }

            this.memoryStatusMessage = 'Current session memory reset.';
            this.memoryStatusType = 'success';
        } catch (error) {
            console.error('Error resetting current memory:', error);
            this.memoryStatusMessage = `Error resetting memory: ${error.message}`;
            this.memoryStatusType = 'error';
        } finally {
            this.isManagingMemory = false;
            this.requestUpdate();
        }
    }

    async handleStartFreshHistory() {
        if (this.isManagingMemory || !window.require) return;

        this.isManagingMemory = true;
        this.memoryStatusMessage = '';
        this.memoryStatusType = '';
        this.requestUpdate();

        try {
            const { ipcRenderer } = window.require('electron');
            const result = await ipcRenderer.invoke('restart-session-with-fresh-history');
            if (!result.success) {
                throw new Error(result.error || 'Failed to start a fresh session');
            }

            this.memoryStatusMessage = 'Started a fresh session with empty history.';
            this.memoryStatusType = 'success';
        } catch (error) {
            console.error('Error starting fresh history:', error);
            this.memoryStatusMessage = `Error starting fresh history: ${error.message}`;
            this.memoryStatusType = 'error';
        } finally {
            this.isManagingMemory = false;
            this.requestUpdate();
        }
    }

    async handleDeleteSavedHistory() {
        if (this.isManagingMemory) return;

        this.isManagingMemory = true;
        this.memoryStatusMessage = '';
        this.memoryStatusType = '';
        this.requestUpdate();

        try {
            await cheatingDaddy.storage.deleteAllSessions();
            this.memoryStatusMessage = 'Saved session history deleted.';
            this.memoryStatusType = 'success';
        } catch (error) {
            console.error('Error deleting saved history:', error);
            this.memoryStatusMessage = `Error deleting history: ${error.message}`;
            this.memoryStatusType = 'error';
        } finally {
            this.isManagingMemory = false;
            this.requestUpdate();
        }
    }

    async handleBackgroundTransparencyChange(e) {
        this.backgroundTransparency = parseFloat(e.target.value);
        await cheatingDaddy.storage.updatePreference('backgroundTransparency', this.backgroundTransparency);
        this.updateBackgroundAppearance();
        this.requestUpdate();
    }

    updateBackgroundAppearance() {
        // Use theme's background color
        const colors = cheatingDaddy.theme.get(this.theme);
        cheatingDaddy.theme.applyBackgrounds(colors.background, this.backgroundTransparency);
    }

    // Keep old function name for backwards compatibility
    updateBackgroundTransparency() {
        this.updateBackgroundAppearance();
    }

    async handleFontSizeChange(e) {
        this.fontSize = parseInt(e.target.value, 10);
        await cheatingDaddy.storage.updatePreference('fontSize', this.fontSize);
        this.updateFontSize();
        this.requestUpdate();
    }

    updateFontSize() {
        const root = document.documentElement;
        root.style.setProperty('--response-font-size', `${this.fontSize}px`);
    }

    // Response Quality handlers
    async handleVerbosityChange(e) {
        this.responseVerbosity = e.target.value;
        await cheatingDaddy.storage.updatePreference('responseVerbosity', this.responseVerbosity);
        this._notifySettingsChanged();
        this.requestUpdate();
    }

    async handleCodeDetailChange(e) {
        this.codeDetailLevel = e.target.value;
        await cheatingDaddy.storage.updatePreference('codeDetailLevel', this.codeDetailLevel);
        this._notifySettingsChanged();
        this.requestUpdate();
    }

    async handleIncludeExamplesChange(e) {
        this.includeExamples = e.target.checked;
        await cheatingDaddy.storage.updatePreference('includeExamples', this.includeExamples);
        this._notifySettingsChanged();
        this.requestUpdate();
    }

    _notifySettingsChanged() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.invoke('update-ai-settings');
        }
    }

    renderInterviewProfileFields() {
        if (this.selectedProfile !== 'interview') {
            return '';
        }

        const interviewSkills = this.getInterviewSkills();
        const selectedSkill = interviewSkills.find(skill => skill.value === this.interviewSkill) || interviewSkills[0];

        return html`
            <div class="form-group">
                <label class="form-label">
                    Interview Skill
                    <span class="current-selection">${selectedSkill?.name || 'Software Engineer'}</span>
                </label>
                <select class="form-control" .value=${this.interviewSkill} @change=${this.handleInterviewSkillChange}>
                    ${interviewSkills.map(
                        skill => html`
                            <option value=${skill.value} ?selected=${this.interviewSkill === skill.value}>${skill.name} - ${skill.description}</option>
                        `
                    )}
                </select>
                <div class="form-description">Align interview responses to the role you are targeting.</div>
            </div>

            <div class="form-row">
                <div class="form-group">
                    <label class="form-label">Company</label>
                    <input
                        class="form-control"
                        type="text"
                        placeholder="e.g. Stripe"
                        .value=${this.interviewCompany}
                        @input=${e => this.handleInterviewFieldChange('interviewCompany', e.target.value)}
                    />
                </div>
                <div class="form-group">
                    <label class="form-label">Role Title</label>
                    <input
                        class="form-control"
                        type="text"
                        placeholder="e.g. Senior Frontend Engineer"
                        .value=${this.interviewRoleTitle}
                        @input=${e => this.handleInterviewFieldChange('interviewRoleTitle', e.target.value)}
                    />
                </div>
            </div>

            <div class="form-group">
                <label class="form-label">Interview Stage</label>
                <input
                    class="form-control"
                    type="text"
                    placeholder="e.g. System design round"
                    .value=${this.interviewStage}
                    @input=${e => this.handleInterviewFieldChange('interviewStage', e.target.value)}
                />
                <div class="form-description">Mention if this is recruiter, coding, system design, panel, or final round.</div>
            </div>

            <div class="form-group">
                <label class="form-label">Focus Areas</label>
                <input
                    class="form-control"
                    type="text"
                    placeholder="e.g. React performance, API design, leadership"
                    .value=${this.interviewFocusAreas}
                    @input=${e => this.handleInterviewFieldChange('interviewFocusAreas', e.target.value)}
                />
            </div>

            <div class="form-group">
                <label class="form-label">Extra Interview Notes</label>
                <textarea
                    class="form-control"
                    placeholder="Anything specific to this interview: products, interviewer background, priorities, constraints..."
                    .value=${this.interviewExtraContext}
                    @input=${e => this.handleInterviewFieldChange('interviewExtraContext', e.target.value)}
                ></textarea>
                <div class="form-description">These notes are additive and separate from your general custom instructions below.</div>
            </div>
        `;
    }

    async handleRenderModeChange(e) {
        this.renderMode = e.target.value;
        await cheatingDaddy.storage.updatePreference('renderMode', this.renderMode);

        // Dispatch event for parent app to sync renderMode immediately
        this.dispatchEvent(
            new CustomEvent('render-mode-changed', {
                bubbles: true,
                composed: true,
                detail: { renderMode: this.renderMode },
            })
        );

        this.requestUpdate();
    }

    async handleModelChange(e) {
        this.selectedModel = e.target.value;
        await cheatingDaddy.storage.updatePreference('selectedModel', this.selectedModel);
        this.requestUpdate();
    }

    renderModelSection() {
        // Get available models from storage
        const models = {
            flash: {
                name: 'Gemini 2.5 Flash',
                tier: 'Free',
                limit: '20 sessions/day',
                description: 'Fast, optimized for speed',
            },
            pro: {
                name: 'Gemini 2.5 Pro',
                tier: 'Paid',
                limit: 'Unlimited',
                description: 'Most capable, requires paid API key',
            },
        };

        const currentModel = models[this.selectedModel] || models.flash;

        return html`
            <div class="content-header">Model Settings</div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">
                        AI Model
                        <span class="current-selection">${currentModel.name}</span>
                    </label>
                    <select class="form-control" .value=${this.selectedModel} @change=${this.handleModelChange}>
                        ${Object.entries(models).map(
                            ([key, model]) => html`
                                <option value=${key} ?selected=${this.selectedModel === key}>${model.name} - ${model.tier} (${model.limit})</option>
                            `
                        )}
                    </select>
                    <div class="form-description">
                        ${currentModel.description}. ${currentModel.tier === 'Paid' ? 'Requires paid Gemini API key.' : ''}
                    </div>
                </div>
            </div>

            <div class="settings-note">Model changes apply to new sessions.</div>
        `;
    }

    renderQualitySection() {
        const verbosityOptions = [
            { value: 'concise', name: 'Concise', description: 'Short, direct answers (1-3 sentences)' },
            { value: 'balanced', name: 'Balanced', description: 'Moderate detail with examples (3-6 sentences)' },
            { value: 'detailed', name: 'Detailed', description: 'Comprehensive answers with thorough explanations' },
        ];

        const codeDetailOptions = [
            { value: 'logic', name: 'Logic Only', description: 'Pseudocode and approach explanation' },
            { value: 'snippets', name: 'Key Snippets', description: 'Core logic without boilerplate' },
            { value: 'complete', name: 'Complete Code', description: 'Full working implementations' },
        ];

        return html`
            <div class="content-header">Response Quality</div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">
                        Response Verbosity
                        <span class="current-selection">${verbosityOptions.find(v => v.value === this.responseVerbosity)?.name || 'Balanced'}</span>
                    </label>
                    <select class="form-control" .value=${this.responseVerbosity} @change=${this.handleVerbosityChange}>
                        ${verbosityOptions.map(
                            option => html`
                                <option value=${option.value} ?selected=${this.responseVerbosity === option.value}>
                                    ${option.name} - ${option.description}
                                </option>
                            `
                        )}
                    </select>
                    <div class="form-description">Controls how detailed the AI responses should be.</div>
                </div>

                <div class="form-group">
                    <label class="form-label">
                        Code Detail Level
                        <span class="current-selection">${codeDetailOptions.find(c => c.value === this.codeDetailLevel)?.name || 'Complete'}</span>
                    </label>
                    <select class="form-control" .value=${this.codeDetailLevel} @change=${this.handleCodeDetailChange}>
                        ${codeDetailOptions.map(
                            option => html`
                                <option value=${option.value} ?selected=${this.codeDetailLevel === option.value}>
                                    ${option.name} - ${option.description}
                                </option>
                            `
                        )}
                    </select>
                    <div class="form-description">For programming questions, controls how much code to show.</div>
                </div>

                <div class="form-group">
                    <div class="checkbox-group">
                        <input
                            type="checkbox"
                            id="includeExamples"
                            class="checkbox-input"
                            .checked=${this.includeExamples}
                            @change=${this.handleIncludeExamplesChange}
                        />
                        <label for="includeExamples" class="checkbox-label">Include Examples</label>
                    </div>
                    <div class="form-description">When enabled, AI will include example inputs/outputs for code solutions.</div>
                </div>

                <div class="form-group">
                    <label class="form-label">
                        Render Mode
                        <span class="current-selection">${this.renderMode === 'batch' ? 'Batch' : 'Streaming'}</span>
                    </label>
                    <select class="form-control" .value=${this.renderMode} @change=${this.handleRenderModeChange}>
                        <option value="streaming" ?selected=${this.renderMode === 'streaming'}>Streaming - Show response as it generates</option>
                        <option value="batch" ?selected=${this.renderMode === 'batch'}>Batch - Show complete response at once</option>
                    </select>
                    <div class="form-description">Streaming shows text progressively. Batch waits for the full response before displaying.</div>
                </div>
            </div>

            <div class="settings-note">Changes apply immediately to the current session.</div>
        `;
    }

    renderProfileSection() {
        const profiles = this.getProfiles();
        const profileNames = this.getProfileNames();
        const currentProfile = profiles.find(p => p.value === this.selectedProfile);

        return html`
            <div class="profile-section">
                <div class="content-header">AI Profile</div>
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">
                            Profile Type
                            <span class="current-selection">${currentProfile?.name || 'Unknown'}</span>
                        </label>
                        <select class="form-control" .value=${this.selectedProfile} @change=${this.handleProfileSelect}>
                            ${profiles.map(
                                profile => html`
                                    <option value=${profile.value} ?selected=${this.selectedProfile === profile.value}>${profile.name}</option>
                                `
                            )}
                        </select>
                    </div>

                    ${this.renderInterviewProfileFields()}

                    <div class="form-group expand">
                        <label class="form-label">Custom AI Instructions</label>
                        <textarea
                            class="form-control"
                            placeholder="Add specific instructions for how you want the AI to behave during ${profileNames[this.selectedProfile] ||
                            'this interaction'}..."
                            .value=${this.customPrompt}
                            @input=${this.handleCustomPromptInput}
                        ></textarea>
                        <div class="form-description">Personalize the AI's behavior with specific instructions</div>
                    </div>
                </div>
            </div>
        `;
    }

    renderAudioSection() {
        return html`
            <div class="content-header">Audio Settings</div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">Audio Mode</label>
                    <select class="form-control" .value=${this.audioMode} @change=${this.handleAudioModeSelect}>
                        <option value="speaker_only">Speaker Only (Interviewer)</option>
                        <option value="mic_only">Microphone Only (Me)</option>
                        <option value="both">Both Speaker & Microphone</option>
                    </select>
                    <div class="form-description">Choose which audio sources to capture for the AI.</div>
                </div>
            </div>
        `;
    }

    renderLanguageSection() {
        const languages = this.getLanguages();
        const currentLanguage = languages.find(l => l.value === this.selectedLanguage);

        return html`
            <div class="content-header">Language</div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">
                        Speech Language
                        <span class="current-selection">${currentLanguage?.name || 'Unknown'}</span>
                    </label>
                    <select class="form-control" .value=${this.selectedLanguage} @change=${this.handleLanguageSelect}>
                        ${languages.map(
                            language => html`
                                <option value=${language.value} ?selected=${this.selectedLanguage === language.value}>${language.name}</option>
                            `
                        )}
                    </select>
                    <div class="form-description">Language for speech recognition and AI responses</div>
                </div>
            </div>
        `;
    }

    renderAppearanceSection() {
        const themes = this.getThemes();
        const currentTheme = themes.find(t => t.value === this.theme);

        return html`
            <div class="content-header">Appearance</div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">
                        Theme
                        <span class="current-selection">${currentTheme?.name || 'Dark'}</span>
                    </label>
                    <select class="form-control" .value=${this.theme} @change=${this.handleThemeChange}>
                        ${themes.map(theme => html` <option value=${theme.value} ?selected=${this.theme === theme.value}>${theme.name}</option> `)}
                    </select>
                    <div class="form-description">Choose a color theme for the interface</div>
                </div>

                <div class="form-group">
                    <label class="form-label">
                        Layout Mode
                        <span class="current-selection">${this.layoutMode === 'compact' ? 'Compact' : 'Normal'}</span>
                    </label>
                    <select class="form-control" .value=${this.layoutMode} @change=${this.handleLayoutModeSelect}>
                        <option value="normal" ?selected=${this.layoutMode === 'normal'}>Normal</option>
                        <option value="compact" ?selected=${this.layoutMode === 'compact'}>Compact</option>
                    </select>
                    <div class="form-description">
                        ${this.layoutMode === 'compact' ? 'Smaller window with reduced padding' : 'Standard layout with comfortable spacing'}
                    </div>
                </div>

                <div class="form-group">
                    <div class="slider-container">
                        <div class="slider-header">
                            <label class="form-label">Background Transparency</label>
                            <span class="slider-value">${Math.round(this.backgroundTransparency * 100)}%</span>
                        </div>
                        <input
                            type="range"
                            class="slider-input"
                            min="0"
                            max="1"
                            step="0.01"
                            .value=${this.backgroundTransparency}
                            @input=${this.handleBackgroundTransparencyChange}
                        />
                        <div class="slider-labels">
                            <span>Transparent</span>
                            <span>Opaque</span>
                        </div>
                    </div>
                </div>

                <div class="form-group">
                    <div class="slider-container">
                        <div class="slider-header">
                            <label class="form-label">Response Font Size</label>
                            <span class="slider-value">${this.fontSize}px</span>
                        </div>
                        <input
                            type="range"
                            class="slider-input"
                            min="12"
                            max="32"
                            step="1"
                            .value=${this.fontSize}
                            @input=${this.handleFontSizeChange}
                        />
                        <div class="slider-labels">
                            <span>12px</span>
                            <span>32px</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    renderCaptureSection() {
        return html`
            <div class="content-header">Screen Capture</div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">
                        Image Quality
                        <span class="current-selection"
                            >${this.selectedImageQuality.charAt(0).toUpperCase() + this.selectedImageQuality.slice(1)}</span
                        >
                    </label>
                    <select class="form-control" .value=${this.selectedImageQuality} @change=${this.handleImageQualitySelect}>
                        <option value="high" ?selected=${this.selectedImageQuality === 'high'}>High Quality</option>
                        <option value="medium" ?selected=${this.selectedImageQuality === 'medium'}>Medium Quality</option>
                        <option value="low" ?selected=${this.selectedImageQuality === 'low'}>Low Quality</option>
                    </select>
                    <div class="form-description">
                        ${this.selectedImageQuality === 'high'
                            ? 'Best quality, uses more tokens'
                            : this.selectedImageQuality === 'medium'
                              ? 'Balanced quality and token usage'
                              : 'Lower quality, uses fewer tokens'}
                    </div>
                </div>
            </div>
        `;
    }

    renderKeyboardSection() {
        return html`
            <div class="content-header">Keyboard Shortcuts</div>
            <div class="form-grid">
                <table class="keybinds-table">
                    <thead>
                        <tr>
                            <th>Action</th>
                            <th>Shortcut</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.getKeybindActions().map(
                            action => html`
                                <tr>
                                    <td>
                                        <div class="action-name">${action.name}</div>
                                        <div class="action-description">${action.description}</div>
                                    </td>
                                    <td>
                                        <input
                                            type="text"
                                            class="form-control keybind-input"
                                            .value=${this.keybinds[action.key]}
                                            placeholder="Press keys..."
                                            data-action=${action.key}
                                            @keydown=${this.handleKeybindInput}
                                            @focus=${this.handleKeybindFocus}
                                            readonly
                                        />
                                    </td>
                                </tr>
                            `
                        )}
                        <tr class="table-reset-row">
                            <td colspan="2">
                                <button class="reset-keybinds-button" @click=${this.resetKeybinds}>Reset to Defaults</button>
                            </td>
                        </tr>
                    </tbody>
                </table>
                ${this.keybindError ? html` <div class="status-message status-error">${this.keybindError}</div> ` : ''}
                <div class="keybind-note">Each action must use a unique shortcut.</div>
            </div>
        `;
    }

    renderSearchSection() {
        return html`
            <div class="content-header">Search</div>
            <div class="form-grid">
                <div class="checkbox-group">
                    <input
                        type="checkbox"
                        class="checkbox-input"
                        id="google-search-enabled"
                        .checked=${this.googleSearchEnabled}
                        @change=${this.handleGoogleSearchChange}
                    />
                    <label for="google-search-enabled" class="checkbox-label">Enable Google Search</label>
                </div>
                <div class="form-description" style="margin-left: 24px; margin-top: -8px;">
                    Allow the AI to search Google for up-to-date information during conversations.
                    <br /><strong>Note:</strong> Changes take effect when starting a new AI session.
                </div>
            </div>
        `;
    }

    renderMemorySection() {
        return html`
            <div class="content-header">Memory & History</div>
            <div class="form-grid">
                <div class="form-group full-width">
                    <label class="form-label">Session Memory Controls</label>
                    <div class="form-description" style="margin-bottom: 12px;">
                        The assistant stores a compressed memory summary instead of replaying long raw history. Use these controls to clear that
                        memory, force a brand-new session, or remove saved history files without touching your API key and preferences.
                    </div>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button class="reset-keybinds-button" @click=${this.handleResetCurrentMemory} ?disabled=${this.isManagingMemory}>
                            Reset Current Memory
                        </button>
                        <button class="reset-keybinds-button" @click=${this.handleStartFreshHistory} ?disabled=${this.isManagingMemory}>
                            Start New Session
                        </button>
                        <button class="danger-button" @click=${this.handleDeleteSavedHistory} ?disabled=${this.isManagingMemory}>
                            Delete Saved History
                        </button>
                    </div>
                    <div class="form-description" style="margin-top: 12px;">
                        <code>Reset Current Memory</code> clears the compressed summary for the active session. <code>Start New Session</code> creates
                        a fresh session id and empty live history. <code>Delete Saved History</code> clears the History view entries stored on disk.
                    </div>
                    ${this.memoryStatusMessage
                        ? html`
                              <div class="status-message ${this.memoryStatusType === 'success' ? 'status-success' : 'status-error'}">
                                  ${this.memoryStatusMessage}
                              </div>
                          `
                        : ''}
                </div>
            </div>
        `;
    }

    renderAdvancedSection() {
        return html`
            <div class="content-header" style="color: var(--error-color);">Advanced</div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label" style="color: var(--error-color);">Data Management</label>
                    <div class="form-description" style="margin-bottom: 12px;">
                        <strong>Warning:</strong> This action will permanently delete all local data including API keys, preferences, and session
                        history. This cannot be undone.
                    </div>
                    <button class="danger-button" @click=${this.clearLocalData} ?disabled=${this.isClearing}>
                        ${this.isClearing ? 'Clearing...' : 'Clear All Local Data'}
                    </button>
                    ${this.clearStatusMessage
                        ? html`
                              <div class="status-message ${this.clearStatusType === 'success' ? 'status-success' : 'status-error'}">
                                  ${this.clearStatusMessage}
                              </div>
                          `
                        : ''}
                </div>
            </div>
        `;
    }

    renderSectionContent() {
        switch (this.activeSection) {
            case 'profile':
                return this.renderProfileSection();
            case 'quality':
                return this.renderQualitySection();
            case 'model':
                return this.renderModelSection();
            case 'appearance':
                return this.renderAppearanceSection();
            case 'audio':
                return this.renderAudioSection();
            case 'language':
                return this.renderLanguageSection();
            case 'capture':
                return this.renderCaptureSection();
            case 'keyboard':
                return this.renderKeyboardSection();
            case 'search':
                return this.renderSearchSection();
            case 'memory':
                return this.renderMemorySection();
            case 'advanced':
                return this.renderAdvancedSection();
            default:
                return this.renderProfileSection();
        }
    }

    render() {
        const sections = this.getSidebarSections();

        return html`
            <div class="settings-layout">
                <nav class="settings-sidebar">
                    ${sections.map(
                        section => html`
                            <button
                                class="sidebar-item ${this.activeSection === section.id ? 'active' : ''} ${section.danger ? 'danger' : ''}"
                                @click=${() => this.setActiveSection(section.id)}
                            >
                                ${this.renderSidebarIcon(section.icon)}
                                <span>${section.name}</span>
                            </button>
                        `
                    )}
                </nav>
                <div class="settings-content">${this.renderSectionContent()}</div>
            </div>
        `;
    }
}

customElements.define('customize-view', CustomizeView);
