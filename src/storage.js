const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_VERSION = 1;

// Default values
const DEFAULT_CONFIG = {
    configVersion: CONFIG_VERSION,
    onboarded: false,
    layout: 'normal',
};

const DEFAULT_CREDENTIALS = {
    apiKey: '',
};

const DEFAULT_PREFERENCES = {
    customPrompt: '',
    selectedProfile: 'interview',
    interviewSkill: 'software_engineer',
    interviewCompany: '',
    interviewRoleTitle: '',
    interviewStage: '',
    interviewFocusAreas: '',
    interviewExtraContext: '',
    selectedLanguage: 'en-US',
    selectedScreenshotInterval: '5',
    selectedImageQuality: 'medium',
    advancedMode: false,
    audioMode: 'speaker_only',
    fontSize: 'medium',
    backgroundTransparency: 0.8,
    googleSearchEnabled: false,
    // Response Quality Settings (Phase 1)
    responseVerbosity: 'balanced', // 'concise' | 'balanced' | 'detailed'
    codeDetailLevel: 'complete', // 'logic' | 'snippets' | 'complete'
    includeExamples: true,
    // Response Rendering Settings (Phase 3)
    renderMode: 'streaming', // 'streaming' | 'batch'
    // Model Selection Settings (Phase 2)
    selectedModel: 'flash', // 'flash' | 'pro'
};

// Available Gemini models for realtime audio
const AVAILABLE_MODELS = {
    flash: {
        name: 'Gemini 3.1 Flash',
        id: 'gemini-3.1-flash-live-preview',
        tier: 'free',
        dailyLimit: 20,
        description: 'Fast, optimized for speed. Free tier: 20 sessions/day',
    },
    pro: {
        name: 'Gemini 3.1 Pro',
        id: 'gemini-3.1-flash-live-preview',
        tier: 'paid',
        dailyLimit: null,
        description: 'Most capable. Requires paid API key, no daily limit',
    },
};

const DEFAULT_KEYBINDS = null; // null means use system defaults

const DEFAULT_LIMITS = {
    data: [], // Array of { date: 'YYYY-MM-DD', flash: { count: 0 }, flashLite: { count: 0 } }
};

// Get the config directory path based on OS
function getConfigDir() {
    const platform = os.platform();
    let configDir;

    if (platform === 'win32') {
        configDir = path.join(os.homedir(), 'AppData', 'Roaming', 'betterly-config');
    } else if (platform === 'darwin') {
        configDir = path.join(os.homedir(), 'Library', 'Application Support', 'betterly-config');
    } else {
        configDir = path.join(os.homedir(), '.config', 'betterly-config');
    }

    return configDir;
}

// File paths
function getConfigPath() {
    return path.join(getConfigDir(), 'config.json');
}

function getCredentialsPath() {
    return path.join(getConfigDir(), 'credentials.json');
}

function getPreferencesPath() {
    return path.join(getConfigDir(), 'preferences.json');
}

function getKeybindsPath() {
    return path.join(getConfigDir(), 'keybinds.json');
}

function getLimitsPath() {
    return path.join(getConfigDir(), 'limits.json');
}

function getHistoryDir() {
    return path.join(getConfigDir(), 'history');
}

function getScreenshotsDir() {
    return path.join(getConfigDir(), 'screenshots');
}

function ensureDir(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
}

// Helper to read JSON file safely
function readJsonFile(filePath, defaultValue) {
    try {
        if (fs.existsSync(filePath)) {
            const data = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.warn(`Error reading ${filePath}:`, error.message);
    }
    return defaultValue;
}

// Helper to write JSON file safely
function writeJsonFile(filePath, data) {
    try {
        const dir = path.dirname(filePath);
        ensureDir(dir);
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error(`Error writing ${filePath}:`, error.message);
        return false;
    }
}

// Check if we need to reset (no configVersion or wrong version)
function needsReset() {
    const configPath = getConfigPath();
    if (!fs.existsSync(configPath)) {
        return true;
    }

    try {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        return !config.configVersion || config.configVersion !== CONFIG_VERSION;
    } catch {
        return true;
    }
}

// Wipe and reinitialize the config directory
function resetConfigDir() {
    const configDir = getConfigDir();

    console.log('Resetting config directory...');

    // Remove existing directory if it exists
    if (fs.existsSync(configDir)) {
        fs.rmSync(configDir, { recursive: true, force: true });
    }

    // Create fresh directory structure
    ensureDir(configDir);
    ensureDir(getHistoryDir());
    ensureDir(getScreenshotsDir());

    // Initialize with defaults
    writeJsonFile(getConfigPath(), DEFAULT_CONFIG);
    writeJsonFile(getCredentialsPath(), DEFAULT_CREDENTIALS);
    writeJsonFile(getPreferencesPath(), DEFAULT_PREFERENCES);

    console.log('Config directory initialized with defaults');
}

// Initialize storage - call this on app startup
function initializeStorage() {
    if (needsReset()) {
        resetConfigDir();
    } else {
        // Ensure history directory exists
        ensureDir(getHistoryDir());
        ensureDir(getScreenshotsDir());
    }
}

// ============ CONFIG ============

function getConfig() {
    return readJsonFile(getConfigPath(), DEFAULT_CONFIG);
}

function setConfig(config) {
    const current = getConfig();
    const updated = { ...current, ...config, configVersion: CONFIG_VERSION };
    return writeJsonFile(getConfigPath(), updated);
}

function updateConfig(key, value) {
    const config = getConfig();
    config[key] = value;
    return writeJsonFile(getConfigPath(), config);
}

// ============ CREDENTIALS ============

function getCredentials() {
    return readJsonFile(getCredentialsPath(), DEFAULT_CREDENTIALS);
}

function setCredentials(credentials) {
    const current = getCredentials();
    const updated = { ...current, ...credentials };
    return writeJsonFile(getCredentialsPath(), updated);
}

function getApiKey() {
    return getCredentials().apiKey || '';
}

function setApiKey(apiKey) {
    return setCredentials({ apiKey });
}

// ============ PREFERENCES ============

function getPreferences() {
    const saved = readJsonFile(getPreferencesPath(), {});
    return { ...DEFAULT_PREFERENCES, ...saved };
}

function setPreferences(preferences) {
    const current = getPreferences();
    const updated = { ...current, ...preferences };
    return writeJsonFile(getPreferencesPath(), updated);
}

function updatePreference(key, value) {
    const preferences = getPreferences();
    preferences[key] = value;
    return writeJsonFile(getPreferencesPath(), preferences);
}

// ============ KEYBINDS ============

function getKeybinds() {
    return readJsonFile(getKeybindsPath(), DEFAULT_KEYBINDS);
}

function setKeybinds(keybinds) {
    return writeJsonFile(getKeybindsPath(), keybinds);
}

// ============ LIMITS (Rate Limiting) ============

function getLimits() {
    return readJsonFile(getLimitsPath(), DEFAULT_LIMITS);
}

function setLimits(limits) {
    return writeJsonFile(getLimitsPath(), limits);
}

function getTodayDateString() {
    const now = new Date();
    return now.toISOString().split('T')[0]; // YYYY-MM-DD
}

function getTodayLimits() {
    const limits = getLimits();
    const today = getTodayDateString();

    // Find today's entry
    const todayEntry = limits.data.find(entry => entry.date === today);

    if (todayEntry) {
        return todayEntry;
    }

    // No entry for today - clean old entries and create new one
    limits.data = limits.data.filter(entry => entry.date === today);
    const newEntry = {
        date: today,
        flash: { count: 0 },
        flashLite: { count: 0 },
    };
    limits.data.push(newEntry);
    setLimits(limits);

    return newEntry;
}

function incrementLimitCount(model) {
    const limits = getLimits();
    const today = getTodayDateString();

    // Find or create today's entry
    let todayEntry = limits.data.find(entry => entry.date === today);

    if (!todayEntry) {
        // Clean old entries and create new one
        limits.data = [];
        todayEntry = {
            date: today,
            flash: { count: 0 },
            flashLite: { count: 0 },
        };
        limits.data.push(todayEntry);
    } else {
        // Clean old entries, keep only today
        limits.data = limits.data.filter(entry => entry.date === today);
    }

    // Increment the appropriate model count
    if (model === 'gemini-2.5-flash') {
        todayEntry.flash.count++;
    } else if (model === 'gemini-2.5-flash-lite') {
        todayEntry.flashLite.count++;
    }

    setLimits(limits);
    return todayEntry;
}

function getAvailableModel() {
    const todayLimits = getTodayLimits();

    // RPD limits: flash = 20, flash-lite = 20
    // After both exhausted, fall back to flash (for paid API users)
    if (todayLimits.flash.count < 20) {
        return 'gemini-2.5-flash';
    } else if (todayLimits.flashLite.count < 20) {
        return 'gemini-2.5-flash-lite';
    }

    return 'gemini-2.5-flash'; // Default to flash for paid API users
}

// ============ HISTORY ============

function getSessionPath(sessionId) {
    return path.join(getHistoryDir(), `${sessionId}.json`);
}

function saveSession(sessionId, data) {
    const sessionPath = getSessionPath(sessionId);

    // Load existing session to preserve metadata
    const existingSession = readJsonFile(sessionPath, null);

    const hasOwn = key => Object.prototype.hasOwnProperty.call(data, key);

    const sessionData = {
        sessionId,
        createdAt: existingSession?.createdAt || parseInt(sessionId),
        lastUpdated: Date.now(),
        // Profile context - set once when session starts
        profile: hasOwn('profile') ? data.profile : existingSession?.profile || null,
        customPrompt: hasOwn('customPrompt') ? data.customPrompt : existingSession?.customPrompt || null,
        // Conversation data
        conversationHistory: hasOwn('conversationHistory') ? data.conversationHistory : existingSession?.conversationHistory || [],
        screenAnalysisHistory: hasOwn('screenAnalysisHistory') ? data.screenAnalysisHistory : existingSession?.screenAnalysisHistory || [],
        memory: hasOwn('memory') ? data.memory : existingSession?.memory || null,
    };
    return writeJsonFile(sessionPath, sessionData);
}

function getSession(sessionId) {
    return readJsonFile(getSessionPath(sessionId), null);
}

function getAllSessions() {
    const historyDir = getHistoryDir();

    try {
        if (!fs.existsSync(historyDir)) {
            return [];
        }

        const files = fs
            .readdirSync(historyDir)
            .filter(f => f.endsWith('.json'))
            .sort((a, b) => {
                // Sort by timestamp descending (newest first)
                const tsA = parseInt(a.replace('.json', ''));
                const tsB = parseInt(b.replace('.json', ''));
                return tsB - tsA;
            });

        return files
            .map(file => {
                const sessionId = file.replace('.json', '');
                const data = readJsonFile(path.join(historyDir, file), null);
                if (data) {
                    return {
                        sessionId,
                        createdAt: data.createdAt,
                        lastUpdated: data.lastUpdated,
                        messageCount: data.conversationHistory?.length || 0,
                        screenAnalysisCount: data.screenAnalysisHistory?.length || 0,
                        profile: data.profile || null,
                        customPrompt: data.customPrompt || null,
                    };
                }
                return null;
            })
            .filter(Boolean);
    } catch (error) {
        console.error('Error reading sessions:', error.message);
        return [];
    }
}

function deleteSession(sessionId) {
    const sessionPath = getSessionPath(sessionId);
    try {
        if (fs.existsSync(sessionPath)) {
            fs.unlinkSync(sessionPath);
            return true;
        }
    } catch (error) {
        console.error('Error deleting session:', error.message);
    }
    return false;
}

function deleteAllSessions() {
    const historyDir = getHistoryDir();
    try {
        if (fs.existsSync(historyDir)) {
            const files = fs.readdirSync(historyDir).filter(f => f.endsWith('.json'));
            files.forEach(file => {
                fs.unlinkSync(path.join(historyDir, file));
            });
        }
        return true;
    } catch (error) {
        console.error('Error deleting all sessions:', error.message);
        return false;
    }
}

// ============ SCREENSHOT ARTIFACTS ============

function sanitizeFilenamePart(value, fallback = 'capture') {
    const sanitized = String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);

    return sanitized || fallback;
}

function formatTimestampForFilename(timestamp = Date.now()) {
    const isoString = new Date(timestamp).toISOString();
    return isoString.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function buildScreenshotBaseName({ type = 'single', timestamp = Date.now(), label = '', sessionId = '' }) {
    const normalizedType = sanitizeFilenamePart(type, 'capture');
    const normalizedLabel = label ? `-${sanitizeFilenamePart(label, 'item')}` : '';
    const normalizedSession = sessionId ? `-session-${sanitizeFilenamePart(sessionId, 'unknown')}` : '';
    return `${normalizedType}-${formatTimestampForFilename(timestamp)}${normalizedLabel}${normalizedSession}`;
}

function saveScreenshotImage({ base64Data, type = 'single', timestamp = Date.now(), label = '', sessionId = '', extension = 'jpg' }) {
    try {
        if (!base64Data || typeof base64Data !== 'string') {
            throw new Error('Invalid screenshot data');
        }

        const baseName = buildScreenshotBaseName({ type, timestamp, label, sessionId });
        const dateFolder = new Date(timestamp).toISOString().split('T')[0];
        const targetDir = path.join(getScreenshotsDir(), dateFolder);
        ensureDir(targetDir);

        const fileName = `${baseName}.${sanitizeFilenamePart(extension, 'jpg')}`;
        const filePath = path.join(targetDir, fileName);
        fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

        return {
            success: true,
            fileName,
            filePath,
            baseName,
            timestamp,
            type,
            label: label || null,
            sessionId: sessionId || null,
        };
    } catch (error) {
        console.error('Error saving screenshot image:', error.message);
        return { success: false, error: error.message };
    }
}

function saveScreenshotLog({
    baseName,
    timestamp = Date.now(),
    type = 'single',
    sessionId = '',
    prompt = '',
    response = '',
    model = '',
    captures = [],
    metadata = {},
}) {
    try {
        if (!baseName) {
            throw new Error('Missing screenshot log base name');
        }

        const dateFolder = new Date(timestamp).toISOString().split('T')[0];
        const targetDir = path.join(getScreenshotsDir(), dateFolder);
        ensureDir(targetDir);

        const filePath = path.join(targetDir, `${baseName}.json`);
        const payload = {
            type,
            baseName,
            sessionId: sessionId || null,
            timestamp,
            createdAt: new Date(timestamp).toISOString(),
            model: model || null,
            prompt: prompt || '',
            response: response || '',
            captures,
            metadata,
        };

        writeJsonFile(filePath, payload);
        return { success: true, filePath };
    } catch (error) {
        console.error('Error saving screenshot log:', error.message);
        return { success: false, error: error.message };
    }
}

// ============ CLEAR ALL DATA ============

function clearAllData() {
    resetConfigDir();
    return true;
}

module.exports = {
    // Initialization
    initializeStorage,
    getConfigDir,
    getScreenshotsDir,

    // Config
    getConfig,
    setConfig,
    updateConfig,

    // Credentials
    getCredentials,
    setCredentials,
    getApiKey,
    setApiKey,

    // Preferences
    getPreferences,
    setPreferences,
    updatePreference,

    // Keybinds
    getKeybinds,
    setKeybinds,

    // Limits (Rate Limiting)
    getLimits,
    setLimits,
    getTodayLimits,
    incrementLimitCount,
    getAvailableModel,

    // History
    saveSession,
    getSession,
    getAllSessions,
    deleteSession,
    deleteAllSessions,

    // Screenshot artifacts
    saveScreenshotImage,
    saveScreenshotLog,
    buildScreenshotBaseName,

    // Clear all
    clearAllData,

    // Constants
    AVAILABLE_MODELS,
};
