const { GoogleGenAI, Modality } = require('@google/genai');
const { BrowserWindow, ipcMain } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const { saveDebugAudio } = require('../audioUtils');
const { getSystemPrompt, getFormatRequirements } = require('./prompts');
const { buildMemoryContextMessage, createEmptyMemory, getRecentTurnsForContext, rebuildSessionMemory } = require('./memory');
const {
    getAvailableModel,
    incrementLimitCount,
    getApiKey,
    getPreferences,
    AVAILABLE_MODELS,
    saveScreenshotLog,
    buildScreenshotBaseName,
    saveSession,
} = require('../storage');

// Conversation tracking variables
let currentSessionId = null;
let currentTranscription = '';
let conversationHistory = [];
let screenAnalysisHistory = [];
let currentProfile = null;
let currentCustomPrompt = null;
let currentMemory = createEmptyMemory();
let isInitializingSession = false;
let currentSettings = {
    verbosity: 'balanced',
    codeDetailLevel: 'complete',
    includeExamples: true,
    googleSearchEnabled: true,
    interviewSkill: 'software_engineer',
    interviewCompany: '',
    interviewRoleTitle: '',
    interviewStage: '',
    interviewFocusAreas: '',
    interviewExtraContext: '',
};

function formatSpeakerResults(results) {
    let text = '';
    for (const result of results) {
        if (result.transcript && result.speakerId) {
            const speakerLabel = result.speakerId === 1 ? 'Interviewer' : 'Candidate';
            text += `[${speakerLabel}]: ${result.transcript}\n`;
        }
    }
    return text;
}

module.exports.formatSpeakerResults = formatSpeakerResults;

// Audio capture variables
let systemAudioProc = null;
let messageBuffer = '';
let pendingTextInput = '';

// Reconnection variables
let isUserClosing = false;
let sessionParams = null;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_DELAY = 2000;

function sendToRenderer(channel, data) {
    const windows = BrowserWindow.getAllWindows();
    if (windows.length > 0) {
        windows[0].webContents.send(channel, data);
    }
}

// Build context message for session restoration
function buildContextMessage() {
    return buildMemoryContextMessage(currentMemory, getRecentTurnsForContext(conversationHistory));
}

function rebuildCurrentMemory() {
    currentMemory = rebuildSessionMemory({
        profile: currentProfile,
        customPrompt: currentCustomPrompt || '',
        conversationHistory,
        screenAnalysisHistory,
    });
    return currentMemory;
}

function persistCurrentSessionState() {
    if (!currentSessionId) {
        return;
    }

    saveSession(currentSessionId, {
        profile: currentProfile,
        customPrompt: currentCustomPrompt || '',
        conversationHistory,
        screenAnalysisHistory,
        memory: currentMemory,
    });
}

function buildHttpMessageWithMemory(text) {
    const memoryContext = buildContextMessage();
    if (!memoryContext) {
        return text;
    }

    return `${memoryContext}\n\nCurrent user message:\n${text}`;
}

// Conversation management functions
function initializeNewSession(profile = null, customPrompt = null) {
    currentSessionId = Date.now().toString();
    currentTranscription = '';
    pendingTextInput = '';
    conversationHistory = [];
    screenAnalysisHistory = [];
    currentProfile = profile;
    currentCustomPrompt = customPrompt;
    currentMemory = rebuildSessionMemory({
        profile,
        customPrompt: customPrompt || '',
        conversationHistory,
        screenAnalysisHistory,
    });
    console.log('New conversation session started:', currentSessionId, 'profile:', profile);

    persistCurrentSessionState();

    // Save initial session with profile context
    if (profile) {
        sendToRenderer('save-session-context', {
            sessionId: currentSessionId,
            profile: profile,
            customPrompt: customPrompt || '',
            memory: currentMemory,
        });
    }
}

function saveConversationTurn(transcription, aiResponse) {
    if (!currentSessionId) {
        initializeNewSession();
    }

    const conversationTurn = {
        timestamp: Date.now(),
        transcription: transcription.trim(),
        ai_response: aiResponse.trim(),
    };

    conversationHistory.push(conversationTurn);
    rebuildCurrentMemory();
    persistCurrentSessionState();
    console.log('Saved conversation turn:', conversationTurn);

    // Send to renderer to save in IndexedDB
    sendToRenderer('save-conversation-turn', {
        sessionId: currentSessionId,
        turn: conversationTurn,
        fullHistory: conversationHistory,
        memory: currentMemory,
    });
}

function saveScreenAnalysis(prompt, response, model) {
    if (!currentSessionId) {
        initializeNewSession();
    }

    const analysisEntry = {
        timestamp: Date.now(),
        prompt: prompt,
        response: response.trim(),
        model: model,
    };

    screenAnalysisHistory.push(analysisEntry);
    rebuildCurrentMemory();
    persistCurrentSessionState();
    console.log('Saved screen analysis:', analysisEntry);

    // Send to renderer to save
    sendToRenderer('save-screen-analysis', {
        sessionId: currentSessionId,
        analysis: analysisEntry,
        fullHistory: screenAnalysisHistory,
        profile: currentProfile,
        customPrompt: currentCustomPrompt,
        memory: currentMemory,
    });
}

function buildScreenshotCaptureLogEntries(captures = []) {
    return captures.map((capture, index) => ({
        index: index + 1,
        label: capture.label || `S${index + 1}`,
        timestamp: capture.timestamp || null,
        savedAt: capture.timestamp ? new Date(capture.timestamp).toISOString() : null,
        fileName: capture.filePath ? path.basename(capture.filePath) : null,
        filePath: capture.filePath || null,
    }));
}

function persistScreenshotOutputLog({ type, prompt, response, model, sessionId, captures = [], metadata = {} }) {
    const primaryCapture = captures[0] || {};
    const baseName =
        metadata.baseName ||
        primaryCapture.baseName ||
        buildScreenshotBaseName({
            type,
            timestamp: primaryCapture.timestamp || Date.now(),
            sessionId,
        });

    return saveScreenshotLog({
        baseName,
        timestamp: primaryCapture.timestamp || Date.now(),
        type,
        sessionId,
        prompt,
        response,
        model,
        captures: buildScreenshotCaptureLogEntries(captures),
        metadata,
    });
}

function getCurrentSessionData() {
    return {
        sessionId: currentSessionId,
        history: conversationHistory,
        memory: currentMemory,
    };
}

function getInterviewPromptOptions(preferences = {}) {
    return {
        interviewSkill: preferences.interviewSkill ?? 'software_engineer',
        interviewCompany: preferences.interviewCompany ?? '',
        interviewRoleTitle: preferences.interviewRoleTitle ?? '',
        interviewStage: preferences.interviewStage ?? '',
        interviewFocusAreas: preferences.interviewFocusAreas ?? '',
        interviewExtraContext: preferences.interviewExtraContext ?? '',
    };
}

async function getEnabledTools() {
    const tools = [];

    // Check if Google Search is enabled (default: true)
    const googleSearchEnabled = getStoredSetting('googleSearchEnabled', true);
    console.log('Google Search enabled:', googleSearchEnabled);

    if (googleSearchEnabled) {
        tools.push({ googleSearch: {} });
        console.log('Added Google Search tool');
    } else {
        console.log('Google Search tool disabled');
    }

    return tools;
}

function normalizeBoolean(value, defaultValue = false) {
    if (value === undefined || value === null) {
        return defaultValue;
    }
    if (typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'string') {
        return value.toLowerCase() === 'true';
    }
    return Boolean(value);
}

function coerceSettingValue(value, defaultValue) {
    if (defaultValue === undefined) {
        return value;
    }
    if (typeof defaultValue === 'boolean') {
        return normalizeBoolean(value, defaultValue);
    }
    if (typeof defaultValue === 'number') {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : defaultValue;
    }
    return value;
}

function getStoredSetting(key, defaultValue) {
    try {
        const preferences = getPreferences();
        const value = preferences[key];
        if (value !== undefined && value !== null) {
            return coerceSettingValue(value, defaultValue);
        }
    } catch (error) {
        console.error('Error getting stored setting for', key, ':', error.message);
    }
    return defaultValue;
}

function getSelectedModelId() {
    const modelKey = getStoredSetting('selectedModel', 'flash');
    const modelConfig = AVAILABLE_MODELS[modelKey];
    if (modelConfig) {
        console.log(`Using model: ${modelConfig.name} (${modelConfig.id})`);
        return modelConfig.id;
    }
    // Fallback to Flash if invalid key
    console.warn(`Invalid model key '${modelKey}', falling back to Flash`);
    return AVAILABLE_MODELS.flash.id;
}

async function initializeGeminiSession(apiKey, customPrompt = '', profile = 'interview', language = 'en-US', isReconnect = false) {
    if (isInitializingSession) {
        console.log('Session initialization already in progress');
        return false;
    }

    isInitializingSession = true;
    if (!isReconnect) {
        sendToRenderer('session-initializing', true);
    }

    // Store params for reconnection
    if (!isReconnect) {
        sessionParams = { apiKey, customPrompt, profile, language };
        reconnectAttempts = 0;
    }

    const client = new GoogleGenAI({
        vertexai: false,
        apiKey: apiKey,
        httpOptions: { apiVersion: 'v1alpha' },
    });

    // Get enabled tools first to determine Google Search status
    const enabledTools = await getEnabledTools();
    const googleSearchEnabled = enabledTools.some(tool => tool.googleSearch);
    const preferences = getPreferences();
    const interviewPromptOptions = getInterviewPromptOptions(preferences);

    // Get response quality settings
    currentSettings = {
        verbosity: getStoredSetting('responseVerbosity', 'balanced'),
        codeDetailLevel: getStoredSetting('codeDetailLevel', 'complete'),
        includeExamples: getStoredSetting('includeExamples', true),
        googleSearchEnabled: googleSearchEnabled,
        ...interviewPromptOptions,
    };

    console.log('Response quality settings:', currentSettings);

    const systemPrompt = getSystemPrompt(profile, customPrompt, googleSearchEnabled, {
        verbosity: currentSettings.verbosity,
        codeDetailLevel: currentSettings.codeDetailLevel,
        includeExamples: currentSettings.includeExamples,
        ...interviewPromptOptions,
    });

    currentProfile = profile;
    currentCustomPrompt = customPrompt;

    console.log('--- SYSTEM INSTRUCTION (INITIAL) ---');
    console.log(systemPrompt);
    console.log('------------------------------------');

    // Initialize new conversation session only on first connect
    if (!isReconnect) {
        initializeNewSession(profile, customPrompt);
    }

    try {
        const session = await client.live.connect({
            model: getSelectedModelId(),
            callbacks: {
                onopen: function () {
                    sendToRenderer('update-status', 'Live session connected');
                },
                onmessage: function (message) {
                    console.log('----------------', message);

                    // Handle input transcription (what was spoken)
                    if (message.serverContent?.inputTranscription?.results) {
                        currentTranscription += formatSpeakerResults(message.serverContent.inputTranscription.results);
                    } else if (message.serverContent?.inputTranscription?.text) {
                        const text = message.serverContent.inputTranscription.text;
                        if (text.trim() !== '') {
                            currentTranscription += text;
                        }
                    }

                    // Handle AI model response via output transcription (native audio model)
                    if (message.serverContent?.outputTranscription?.text) {
                        const text = message.serverContent.outputTranscription.text;
                        if (text.trim() === '') return; // Ignore empty transcriptions
                        const isNewResponse = messageBuffer === '';
                        messageBuffer += text;
                        sendToRenderer(isNewResponse ? 'new-response' : 'update-response', messageBuffer);
                    }

                    if (message.serverContent?.generationComplete) {
                        // Only send/save if there's actual content
                        if (messageBuffer.trim() !== '') {
                            sendToRenderer('update-response', messageBuffer);
                            sendToRenderer('generation-complete', null);

                            // Save conversation turn when we have both transcription and AI response
                            if (currentTranscription || pendingTextInput) {
                                saveConversationTurn(currentTranscription || pendingTextInput, messageBuffer);
                                currentTranscription = ''; // Reset for next turn
                                pendingTextInput = '';
                            }
                        }
                        messageBuffer = '';
                    }

                    if (message.serverContent?.turnComplete) {
                        sendToRenderer('update-status', 'Listening...');
                    }
                },
                onerror: function (e) {
                    console.log('Session error:', e.message);
                    sendToRenderer('update-status', 'Error: ' + e.message);
                },
                onclose: function (e) {
                    console.log('Session closed:', e.reason);

                    // Don't reconnect if user intentionally closed
                    if (isUserClosing) {
                        isUserClosing = false;
                        sendToRenderer('update-status', 'Session closed');
                        return;
                    }

                    // Attempt reconnection
                    if (sessionParams && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
                        attemptReconnect();
                    } else {
                        sendToRenderer('update-status', 'Session closed');
                    }
                },
            },
            config: {
                responseModalities: [Modality.AUDIO],
                proactivity: { proactiveAudio: true },
                outputAudioTranscription: {},
                tools: enabledTools,
                // Enable speaker diarization
                inputAudioTranscription: {
                    enableSpeakerDiarization: true,
                    minSpeakerCount: 2,
                    maxSpeakerCount: 2,
                },
                contextWindowCompression: { slidingWindow: {} },
                speechConfig: { languageCode: language },
                systemInstruction: {
                    parts: [{ text: systemPrompt }],
                },
            },
        });

        isInitializingSession = false;
        if (!isReconnect) {
            sendToRenderer('session-initializing', false);
        }
        return session;
    } catch (error) {
        console.error('Failed to initialize Gemini session:', error);
        isInitializingSession = false;
        if (!isReconnect) {
            sendToRenderer('session-initializing', false);
        }
        return null;
    }
}

async function attemptReconnect() {
    reconnectAttempts++;
    console.log(`Reconnection attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}`);

    // Clear stale buffers
    messageBuffer = '';
    currentTranscription = '';

    sendToRenderer('update-status', `Reconnecting... (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);

    // Wait before attempting
    await new Promise(resolve => setTimeout(resolve, RECONNECT_DELAY));

    try {
        const session = await initializeGeminiSession(
            sessionParams.apiKey,
            sessionParams.customPrompt,
            sessionParams.profile,
            sessionParams.language,
            true // isReconnect
        );

        if (session && global.geminiSessionRef) {
            global.geminiSessionRef.current = session;

            // Restore context from conversation history via text message
            const contextMessage = buildContextMessage();
            if (contextMessage) {
                try {
                    console.log('Restoring conversation context...');
                    await session.sendRealtimeInput({ text: contextMessage });
                } catch (contextError) {
                    console.error('Failed to restore context:', contextError);
                    // Continue without context - better than failing
                }
            }

            // Don't reset reconnectAttempts here - let it reset on next fresh session
            sendToRenderer('update-status', 'Reconnected! Listening...');
            console.log('Session reconnected successfully');
            return true;
        }
    } catch (error) {
        console.error(`Reconnection attempt ${reconnectAttempts} failed:`, error);
    }

    // If we still have attempts left, try again
    if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        return attemptReconnect();
    }

    // Max attempts reached - notify frontend
    console.log('Max reconnection attempts reached');
    sendToRenderer('reconnect-failed', {
        message: 'Tried 3 times to reconnect. Must be upstream/network issues. Try restarting or download updated app from site.',
    });
    sessionParams = null;
    return false;
}

function killExistingSystemAudioDump() {
    return new Promise(resolve => {
        console.log('Checking for existing SystemAudioDump processes...');

        // Kill any existing SystemAudioDump processes
        const killProc = spawn('pkill', ['-f', 'SystemAudioDump'], {
            stdio: 'ignore',
        });

        killProc.on('close', code => {
            if (code === 0) {
                console.log('Killed existing SystemAudioDump processes');
            } else {
                console.log('No existing SystemAudioDump processes found');
            }
            resolve();
        });

        killProc.on('error', err => {
            console.log('Error checking for existing processes (this is normal):', err.message);
            resolve();
        });

        // Timeout after 2 seconds
        setTimeout(() => {
            killProc.kill();
            resolve();
        }, 2000);
    });
}

async function startMacOSAudioCapture(geminiSessionRef) {
    if (process.platform !== 'darwin') return false;

    // Kill any existing SystemAudioDump processes first
    await killExistingSystemAudioDump();

    console.log('Starting macOS audio capture with SystemAudioDump...');

    const { app } = require('electron');
    const path = require('path');

    let systemAudioPath;
    if (app.isPackaged) {
        systemAudioPath = path.join(process.resourcesPath, 'SystemAudioDump');
    } else {
        systemAudioPath = path.join(__dirname, '../assets', 'SystemAudioDump');
    }

    console.log('SystemAudioDump path:', systemAudioPath);

    const spawnOptions = {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
            ...process.env,
        },
    };

    systemAudioProc = spawn(systemAudioPath, [], spawnOptions);

    if (!systemAudioProc.pid) {
        console.error('Failed to start SystemAudioDump');
        return false;
    }

    console.log('SystemAudioDump started with PID:', systemAudioProc.pid);

    const CHUNK_DURATION = 0.1;
    const SAMPLE_RATE = 24000;
    const BYTES_PER_SAMPLE = 2;
    const CHANNELS = 2;
    const CHUNK_SIZE = SAMPLE_RATE * BYTES_PER_SAMPLE * CHANNELS * CHUNK_DURATION;

    let audioBuffer = Buffer.alloc(0);

    systemAudioProc.stdout.on('data', data => {
        audioBuffer = Buffer.concat([audioBuffer, data]);

        while (audioBuffer.length >= CHUNK_SIZE) {
            const chunk = audioBuffer.slice(0, CHUNK_SIZE);
            audioBuffer = audioBuffer.slice(CHUNK_SIZE);

            const monoChunk = CHANNELS === 2 ? convertStereoToMono(chunk) : chunk;
            const base64Data = monoChunk.toString('base64');
            sendAudioToGemini(base64Data, geminiSessionRef);

            if (process.env.DEBUG_AUDIO) {
                console.log(`Processed audio chunk: ${chunk.length} bytes`);
                saveDebugAudio(monoChunk, 'system_audio');
            }
        }

        const maxBufferSize = SAMPLE_RATE * BYTES_PER_SAMPLE * 1;
        if (audioBuffer.length > maxBufferSize) {
            audioBuffer = audioBuffer.slice(-maxBufferSize);
        }
    });

    systemAudioProc.stderr.on('data', data => {
        console.error('SystemAudioDump stderr:', data.toString());
    });

    systemAudioProc.on('close', code => {
        console.log('SystemAudioDump process closed with code:', code);
        systemAudioProc = null;
    });

    systemAudioProc.on('error', err => {
        console.error('SystemAudioDump process error:', err);
        systemAudioProc = null;
    });

    return true;
}

function convertStereoToMono(stereoBuffer) {
    const samples = stereoBuffer.length / 4;
    const monoBuffer = Buffer.alloc(samples * 2);

    for (let i = 0; i < samples; i++) {
        const leftSample = stereoBuffer.readInt16LE(i * 4);
        monoBuffer.writeInt16LE(leftSample, i * 2);
    }

    return monoBuffer;
}

function stopMacOSAudioCapture() {
    if (systemAudioProc) {
        console.log('Stopping SystemAudioDump...');
        systemAudioProc.kill('SIGTERM');
        systemAudioProc = null;
    }
}

async function sendAudioToGemini(base64Data, geminiSessionRef) {
    if (!geminiSessionRef.current) return;

    try {
        process.stdout.write('.');
        await geminiSessionRef.current.sendRealtimeInput({
            audio: {
                data: base64Data,
                mimeType: 'audio/pcm;rate=24000',
            },
        });
    } catch (error) {
        console.error('Error sending audio to Gemini:', error);
    }
}

// HTTP API fallback for text messages when realtime session is unavailable or slow
async function sendTextToGeminiHttp(text) {
    const model = getAvailableModel();

    const apiKey = getApiKey();
    if (!apiKey) {
        return { success: false, error: 'No API key configured' };
    }

    try {
        const ai = new GoogleGenAI({ apiKey: apiKey });

        // Get current preferences for system prompt
        const preferences = getPreferences();
        const googleSearchEnabled = normalizeBoolean(preferences.googleSearchEnabled, true);
        const verbosity = preferences.responseVerbosity ?? 'balanced';
        const codeDetailLevel = preferences.codeDetailLevel ?? 'complete';
        const includeExamples = normalizeBoolean(preferences.includeExamples, true);
        const profile = preferences.selectedProfile ?? 'interview';
        const customPrompt = preferences.customPrompt ?? '';
        const interviewPromptOptions = getInterviewPromptOptions(preferences);

        const systemPrompt = getSystemPrompt(profile, customPrompt, googleSearchEnabled, {
            verbosity,
            codeDetailLevel,
            includeExamples,
            ...interviewPromptOptions,
        });

        const contextualizedText = buildHttpMessageWithMemory(text);

        console.log(`Sending text to ${model} (streaming via HTTP)...`);
        const response = await ai.models.generateContentStream({
            model: model,
            systemInstruction: systemPrompt,
            contents: [{ text: contextualizedText }],
        });

        // Increment count after successful call
        incrementLimitCount(model);

        // Stream the response
        let fullText = '';
        let isFirst = true;
        for await (const chunk of response) {
            const chunkText = chunk.text;
            if (chunkText) {
                fullText += chunkText;
                // Send to renderer - new response for first chunk, update for subsequent
                sendToRenderer(isFirst ? 'new-response' : 'update-response', fullText);
                isFirst = false;
            }
        }

        console.log(`Text response completed from ${model}`);

        saveConversationTurn(text, fullText);

        return { success: true, text: fullText, model: model, method: 'http' };
    } catch (error) {
        console.error('Error sending text to Gemini HTTP:', error);
        return { success: false, error: error.message };
    }
}

async function sendImageToGeminiHttp(base64Data, prompt, captureMetadata = null) {
    const model = 'gemini-3.1-pro-preview';

    const apiKey = getApiKey();
    if (!apiKey) {
        return { success: false, error: 'No API key configured' };
    }

    try {
        const ai = new GoogleGenAI({ apiKey: apiKey });

        const { screenshotSystemPrompt } = require('./prompts');

        const contents = [
            {
                inlineData: {
                    mimeType: 'image/jpeg',
                    data: base64Data,
                },
            },
            { text: prompt },
        ];

        console.log(`Sending image to ${model} (streaming)...`);
        const response = await ai.models.generateContentStream({
            model: model,
            systemInstruction: screenshotSystemPrompt,
            contents: contents,
        });

        // Increment count after successful call
        incrementLimitCount(model);

        // Stream the response
        let fullText = '';
        let isFirst = true;
        for await (const chunk of response) {
            const chunkText = chunk.text;
            if (chunkText) {
                fullText += chunkText;
                // Send to renderer - new response for first chunk, update for subsequent
                sendToRenderer(isFirst ? 'new-response' : 'update-response', fullText);
                isFirst = false;
            }
        }

        console.log(`Image response completed from ${model}`);

        // Save screen analysis to history
        saveScreenAnalysis(prompt, fullText, model);

        const screenshotLog = persistScreenshotOutputLog({
            type: 'single',
            prompt,
            response: fullText,
            model,
            sessionId: currentSessionId,
            captures: captureMetadata ? [captureMetadata] : [],
            metadata: {
                captureMode: 'single',
            },
        });

        return { success: true, text: fullText, model: model, screenshotLog };
    } catch (error) {
        console.error('Error sending image to Gemini HTTP:', error);
        return { success: false, error: error.message };
    }
}

async function sendMultiImageToGeminiHttp(base64Images, prompt, captureMetadataList = []) {
    const model = 'gemini-3.1-pro-preview';

    const apiKey = getApiKey();
    if (!apiKey) {
        return { success: false, error: 'No API key configured' };
    }

    try {
        const ai = new GoogleGenAI({ apiKey: apiKey });
        const { screenshotSystemPrompt } = require('./prompts');

        const contents = [{ text: prompt }];
        base64Images.forEach((base64Data, index) => {
            contents.push({ text: `Screenshot S${index + 1}` });
            contents.push({
                inlineData: {
                    mimeType: 'image/jpeg',
                    data: base64Data,
                },
            });
        });

        console.log(`Sending ${base64Images.length} images to ${model} (streaming)...`);
        const response = await ai.models.generateContentStream({
            model: model,
            systemInstruction: screenshotSystemPrompt,
            contents: contents,
        });

        incrementLimitCount(model);

        let fullText = '';
        let isFirst = true;
        for await (const chunk of response) {
            const chunkText = chunk.text;
            if (chunkText) {
                fullText += chunkText;
                sendToRenderer(isFirst ? 'new-response' : 'update-response', fullText);
                isFirst = false;
            }
        }

        console.log(`Multi-image response completed from ${model}`);
        saveScreenAnalysis(`${prompt}\n\n[Batch screenshots: ${base64Images.length}]`, fullText, model);

        const batchTimestamp = captureMetadataList[0]?.timestamp || Date.now();
        const screenshotLog = persistScreenshotOutputLog({
            type: 'batch',
            prompt,
            response: fullText,
            model,
            sessionId: currentSessionId,
            captures: captureMetadataList,
            metadata: {
                captureMode: 'batch',
                batchSize: base64Images.length,
                baseName: buildScreenshotBaseName({
                    type: 'batch',
                    timestamp: batchTimestamp,
                    sessionId: currentSessionId,
                }),
            },
        });

        return { success: true, text: fullText, model: model, screenshotLog };
    } catch (error) {
        console.error('Error sending multi-image content to Gemini HTTP:', error);
        return { success: false, error: error.message };
    }
}

function setupGeminiIpcHandlers(geminiSessionRef) {
    // Store the geminiSessionRef globally for reconnection access
    global.geminiSessionRef = geminiSessionRef;

    ipcMain.handle('initialize-gemini', async (event, apiKey, customPrompt, profile = 'interview', language = 'en-US') => {
        const session = await initializeGeminiSession(apiKey, customPrompt, profile, language);
        if (session) {
            geminiSessionRef.current = session;
            return true;
        }
        return false;
    });

    ipcMain.handle('send-audio-content', async (event, { data, mimeType }) => {
        if (!geminiSessionRef.current) return { success: false, error: 'No active Gemini session' };
        try {
            process.stdout.write('.');
            await geminiSessionRef.current.sendRealtimeInput({
                audio: { data: data, mimeType: mimeType },
            });
            return { success: true };
        } catch (error) {
            console.error('Error sending system audio:', error);
            return { success: false, error: error.message };
        }
    });

    // Handle microphone audio on a separate channel
    ipcMain.handle('send-mic-audio-content', async (event, { data, mimeType }) => {
        if (!geminiSessionRef.current) return { success: false, error: 'No active Gemini session' };
        try {
            process.stdout.write(',');
            await geminiSessionRef.current.sendRealtimeInput({
                audio: { data: data, mimeType: mimeType },
            });
            return { success: true };
        } catch (error) {
            console.error('Error sending mic audio:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('send-image-content', async (event, { data, prompt, captureMetadata }) => {
        try {
            if (!data || typeof data !== 'string') {
                console.error('Invalid image data received');
                return { success: false, error: 'Invalid image data' };
            }

            const buffer = Buffer.from(data, 'base64');

            if (buffer.length < 1000) {
                console.error(`Image buffer too small: ${buffer.length} bytes`);
                return { success: false, error: 'Image buffer too small' };
            }

            process.stdout.write('!');

            // Use HTTP API instead of realtime session
            const result = await sendImageToGeminiHttp(data, prompt, captureMetadata || null);
            return result;
        } catch (error) {
            console.error('Error sending image:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('send-multi-image-content', async (event, { images, prompt, captureMetadata }) => {
        try {
            if (!Array.isArray(images) || images.length === 0) {
                return { success: false, error: 'No images provided' };
            }

            if (images.length > 8) {
                return { success: false, error: 'Too many images in one batch (max 8)' };
            }

            for (const imageData of images) {
                if (!imageData || typeof imageData !== 'string') {
                    return { success: false, error: 'Invalid image data in batch' };
                }

                const buffer = Buffer.from(imageData, 'base64');
                if (buffer.length < 1000) {
                    return { success: false, error: 'One or more images are too small' };
                }
            }

            process.stdout.write('!');
            const result = await sendMultiImageToGeminiHttp(images, prompt || '', Array.isArray(captureMetadata) ? captureMetadata : []);
            return result;
        } catch (error) {
            console.error('Error sending multi-image batch:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('send-text-message', async (event, text) => {
        if (!text || typeof text !== 'string' || text.trim().length === 0) {
            return { success: false, error: 'Invalid text message' };
        }

        const trimmedText = text.trim();
        console.log('Sending text message:', trimmedText);

        // Try realtime session first with a timeout
        if (geminiSessionRef.current) {
            try {
                pendingTextInput = trimmedText;

                // Create a promise that rejects after timeout
                const timeoutPromise = new Promise((_, reject) => {
                    setTimeout(() => reject(new Error('Realtime session timeout')), 10000);
                });

                // Race between sending and timeout
                await Promise.race([geminiSessionRef.current.sendRealtimeInput({ text: trimmedText }), timeoutPromise]);

                console.log('Text message sent via realtime session');
                return { success: true, method: 'realtime' };
            } catch (realtimeError) {
                console.warn('Realtime session failed or timed out, falling back to HTTP API:', realtimeError.message);
                pendingTextInput = '';
                // Fall through to HTTP API fallback
            }
        }

        // Fallback to HTTP API for text-only messages
        try {
            console.log('Using HTTP API fallback for text message...');
            const result = await sendTextToGeminiHttp(trimmedText);
            return result;
        } catch (httpError) {
            console.error('HTTP API also failed:', httpError);
            return { success: false, error: httpError.message };
        }
    });

    ipcMain.handle('start-macos-audio', async event => {
        if (process.platform !== 'darwin') {
            return {
                success: false,
                error: 'macOS audio capture only available on macOS',
            };
        }

        try {
            const success = await startMacOSAudioCapture(geminiSessionRef);
            return { success };
        } catch (error) {
            console.error('Error starting macOS audio capture:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('stop-macos-audio', async event => {
        try {
            stopMacOSAudioCapture();
            return { success: true };
        } catch (error) {
            console.error('Error stopping macOS audio capture:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('close-session', async event => {
        try {
            stopMacOSAudioCapture();

            // Set flag to prevent reconnection attempts
            isUserClosing = true;
            sessionParams = null;

            // Cleanup session
            if (geminiSessionRef.current) {
                await geminiSessionRef.current.close();
                geminiSessionRef.current = null;
            }

            return { success: true };
        } catch (error) {
            console.error('Error closing session:', error);
            return { success: false, error: error.message };
        }
    });

    // Conversation history IPC handlers
    ipcMain.handle('get-current-session', async event => {
        try {
            return { success: true, data: getCurrentSessionData() };
        } catch (error) {
            console.error('Error getting current session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('start-new-session', async event => {
        try {
            const preferences = getPreferences();
            initializeNewSession(preferences.selectedProfile || currentProfile || 'interview', preferences.customPrompt || currentCustomPrompt || '');
            return { success: true, sessionId: currentSessionId };
        } catch (error) {
            console.error('Error starting new session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('reset-current-memory', async event => {
        try {
            if (!currentSessionId) {
                const preferences = getPreferences();
                initializeNewSession(preferences.selectedProfile || 'interview', preferences.customPrompt || '');
            }

            currentMemory = createEmptyMemory({ lastUpdated: Date.now() });
            persistCurrentSessionState();
            return { success: true, data: currentMemory };
        } catch (error) {
            console.error('Error resetting current memory:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('restart-session-with-fresh-history', async event => {
        try {
            const preferences = getPreferences();
            const profile = preferences.selectedProfile || currentProfile || 'interview';
            const customPrompt = preferences.customPrompt || currentCustomPrompt || '';
            const language = preferences.selectedLanguage || sessionParams?.language || 'en-US';
            const apiKey = getApiKey();

            if (!apiKey) {
                initializeNewSession(profile, customPrompt);
                return { success: true, data: { sessionId: currentSessionId, restartedLiveSession: false } };
            }

            if (geminiSessionRef.current) {
                isUserClosing = true;
                await geminiSessionRef.current.close();
                geminiSessionRef.current = null;
            }

            const session = await initializeGeminiSession(apiKey, customPrompt, profile, language, false);
            if (!session) {
                throw new Error('Failed to initialize a fresh live session');
            }

            geminiSessionRef.current = session;

            return {
                success: true,
                data: {
                    sessionId: currentSessionId,
                    restartedLiveSession: true,
                },
            };
        } catch (error) {
            console.error('Error restarting session with fresh history:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('update-google-search-setting', async (event, enabled) => {
        try {
            console.log('Google Search setting updated to:', enabled);
            currentSettings.googleSearchEnabled = enabled;
            await refreshSystemPrompt(geminiSessionRef);
            return { success: true };
        } catch (error) {
            console.error('Error updating Google Search setting:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('update-ai-settings', async event => {
        try {
            console.log('Refreshing AI settings/instructions...');
            const success = await refreshSystemPrompt(geminiSessionRef);
            return { success };
        } catch (error) {
            console.error('Error updating AI settings:', error);
            return { success: false, error: error.message };
        }
    });
}

async function refreshSystemPrompt(geminiSessionRef) {
    if (!geminiSessionRef.current) {
        console.log('No active session to refresh instructions for.');
        return false;
    }

    console.log('Constructing updated system instruction for active session...');

    // Get latest preferences
    const preferences = getPreferences();
    const interviewPromptOptions = getInterviewPromptOptions(preferences);
    currentSettings = {
        verbosity: preferences.responseVerbosity || 'balanced',
        codeDetailLevel: preferences.codeDetailLevel || 'complete',
        includeExamples: normalizeBoolean(preferences.includeExamples, true),
        googleSearchEnabled: normalizeBoolean(preferences.googleSearchEnabled, true),
        ...interviewPromptOptions,
    };

    const profile = preferences.selectedProfile || 'interview';
    const customPrompt = preferences.customPrompt || '';
    currentProfile = profile;
    currentCustomPrompt = customPrompt;
    rebuildCurrentMemory();
    persistCurrentSessionState();

    const newSystemPrompt = getSystemPrompt(profile, customPrompt, currentSettings.googleSearchEnabled, {
        verbosity: currentSettings.verbosity,
        codeDetailLevel: currentSettings.codeDetailLevel,
        includeExamples: currentSettings.includeExamples,
        ...interviewPromptOptions,
    });

    console.log('--- NEW SYSTEM INSTRUCTION (SENT TO MODEL) ---');
    console.log(newSystemPrompt);
    console.log('----------------------------------------------');

    // Forceful directive to adopt new instructions
    const controlMessage = `### !SYSTEM OVERRIDE: ATTENTION REQUIRED! ###
THE USER HAS CHANGED YOUR CORE OUTPUT SETTINGS. YOU MUST COMPLY IMMEDIATELY.

1. **NEW VERBOSITY RULE**: ${currentSettings.verbosity.toUpperCase()}
${getFormatRequirements(currentSettings.verbosity)}

2. **FULL UPDATED PROTOCOL**:
${newSystemPrompt}

DO NOT ACKNOWLEDGE THIS OVERRIDE. SIMPLY APPLY THESE NEW CONSTRAINTS TO YOUR VERY NEXT RESPONSE.`;

    try {
        await geminiSessionRef.current.sendRealtimeInput({ text: controlMessage });
        console.log('Instruction update sent to model successfully.');
        return true;
    } catch (error) {
        console.error('Failed to update instructions in the live session:', error);
        return false;
    }
}

module.exports = {
    initializeGeminiSession,
    getEnabledTools,
    getStoredSetting,
    getInterviewPromptOptions,
    sendToRenderer,
    initializeNewSession,
    saveConversationTurn,
    getCurrentSessionData,
    killExistingSystemAudioDump,
    startMacOSAudioCapture,
    convertStereoToMono,
    stopMacOSAudioCapture,
    sendAudioToGemini,
    sendImageToGeminiHttp,
    setupGeminiIpcHandlers,
    formatSpeakerResults,
};
