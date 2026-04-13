// renderer.js
const { ipcRenderer } = require('electron');

let mediaStream = null;
let screenshotInterval = null;
let audioContext = null;
let audioProcessor = null;
let micAudioContext = null;
let micAudioProcessor = null;
let audioBuffer = [];
const SAMPLE_RATE = 24000;
const AUDIO_CHUNK_DURATION = 0.1; // seconds
const BUFFER_SIZE = 4096; // Increased buffer size for smoother audio

let hiddenVideo = null;
let offscreenCanvas = null;
let offscreenContext = null;
const SCREEN_CAPTURE_FRAME_RATE = {
    ideal: 15,
    max: 30,
};
let currentImageQuality = 'medium'; // Store current image quality for manual screenshots
const MAX_MANUAL_BATCH_CAPTURES = 8;
let manualScreenshotBatch = [];
let isSendingManualBatch = false;
let batchMessageTimeout = null;

const isLinux = process.platform === 'linux';
const isMacOS = process.platform === 'darwin';

// ============ STORAGE API ============
// Wrapper for IPC-based storage access
const storage = {
    // Config
    async getConfig() {
        const result = await ipcRenderer.invoke('storage:get-config');
        return result.success ? result.data : {};
    },
    async setConfig(config) {
        return ipcRenderer.invoke('storage:set-config', config);
    },
    async updateConfig(key, value) {
        return ipcRenderer.invoke('storage:update-config', key, value);
    },

    // Credentials
    async getCredentials() {
        const result = await ipcRenderer.invoke('storage:get-credentials');
        return result.success ? result.data : {};
    },
    async setCredentials(credentials) {
        return ipcRenderer.invoke('storage:set-credentials', credentials);
    },
    async getApiKey() {
        const result = await ipcRenderer.invoke('storage:get-api-key');
        return result.success ? result.data : '';
    },
    async setApiKey(apiKey) {
        return ipcRenderer.invoke('storage:set-api-key', apiKey);
    },

    // Preferences
    async getPreferences() {
        const result = await ipcRenderer.invoke('storage:get-preferences');
        return result.success ? result.data : {};
    },
    async setPreferences(preferences) {
        return ipcRenderer.invoke('storage:set-preferences', preferences);
    },
    async updatePreference(key, value) {
        return ipcRenderer.invoke('storage:update-preference', key, value);
    },

    // Keybinds
    async getKeybinds() {
        const result = await ipcRenderer.invoke('storage:get-keybinds');
        return result.success ? result.data : null;
    },
    async setKeybinds(keybinds) {
        return ipcRenderer.invoke('storage:set-keybinds', keybinds);
    },

    // Sessions (History)
    async getAllSessions() {
        const result = await ipcRenderer.invoke('storage:get-all-sessions');
        return result.success ? result.data : [];
    },
    async getSession(sessionId) {
        const result = await ipcRenderer.invoke('storage:get-session', sessionId);
        return result.success ? result.data : null;
    },
    async saveSession(sessionId, data) {
        return ipcRenderer.invoke('storage:save-session', sessionId, data);
    },
    async deleteSession(sessionId) {
        return ipcRenderer.invoke('storage:delete-session', sessionId);
    },
    async deleteAllSessions() {
        return ipcRenderer.invoke('storage:delete-all-sessions');
    },

    // Clear all
    async clearAll() {
        return ipcRenderer.invoke('storage:clear-all');
    },

    // Limits
    async getTodayLimits() {
        const result = await ipcRenderer.invoke('storage:get-today-limits');
        return result.success ? result.data : { flash: { count: 0 }, flashLite: { count: 0 } };
    },

    // Screenshot artifacts
    async saveScreenshotImage(payload) {
        return ipcRenderer.invoke('storage:save-screenshot-image', payload);
    },
    async saveScreenshotLog(payload) {
        return ipcRenderer.invoke('storage:save-screenshot-log', payload);
    },
};

// Cache for preferences to avoid async calls in hot paths
let preferencesCache = null;

async function loadPreferencesCache() {
    preferencesCache = await storage.getPreferences();
    return preferencesCache;
}

// Initialize preferences cache
loadPreferencesCache();

function convertFloat32ToInt16(float32Array) {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
        // Improved scaling to prevent clipping
        const s = Math.max(-1, Math.min(1, float32Array[i]));
        int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return int16Array;
}

function arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function getQualityValue(imageQuality) {
    switch (imageQuality) {
        case 'high':
            return 0.9;
        case 'medium':
            return 0.7;
        case 'low':
            return 0.5;
        default:
            return 0.7;
    }
}

function getAppElement() {
    return document.querySelector('cheating-daddy-app');
}

function setAnalyzingScreen(isAnalyzing) {
    const appElement = getAppElement();
    if (!appElement) return;
    appElement.isAnalyzingScreen = isAnalyzing;
    appElement.requestUpdate();
}

function getBatchLabels() {
    return manualScreenshotBatch.map((capture, index) => capture.label || `S${index + 1}`);
}

async function getCurrentSessionIdForCapture() {
    const result = await ipcRenderer.invoke('get-current-session');
    if (!result.success) {
        return null;
    }

    return result.data?.sessionId || null;
}

async function persistScreenshotCapture({ base64data, type, label = '', timestamp = Date.now() }) {
    const sessionId = await getCurrentSessionIdForCapture();
    const saveResult = await storage.saveScreenshotImage({
        base64Data: base64data,
        type,
        label,
        timestamp,
        sessionId,
        extension: 'jpg',
    });

    if (!saveResult.success) {
        throw new Error(saveResult.error || 'Failed to save screenshot');
    }

    return {
        data: base64data,
        label: label || null,
        timestamp,
        filePath: saveResult.filePath,
        fileName: saveResult.fileName,
        baseName: saveResult.baseName,
        sessionId,
    };
}

function updateMultiCaptureState(message = '', error = '') {
    const appElement = getAppElement();
    if (!appElement) return;
    appElement.multiCaptureState = {
        count: manualScreenshotBatch.length,
        labels: getBatchLabels(),
        isSending: isSendingManualBatch,
        message,
        error,
    };
    appElement.requestUpdate();
}

function clearBatchMessageTimeout() {
    if (batchMessageTimeout) {
        clearTimeout(batchMessageTimeout);
        batchMessageTimeout = null;
    }
}

function scheduleBatchMessageReset(delayMs = 2000) {
    clearBatchMessageTimeout();
    batchMessageTimeout = setTimeout(() => {
        updateMultiCaptureState();
        batchMessageTimeout = null;
    }, delayMs);
}

function resetManualBatchState(message = '') {
    clearBatchMessageTimeout();
    manualScreenshotBatch = [];
    isSendingManualBatch = false;
    updateMultiCaptureState(message);
}

async function ensureCaptureSurfaceReady() {
    if (!mediaStream) {
        throw new Error('No media stream available');
    }

    const videoTracks = mediaStream.getVideoTracks();
    if (!videoTracks.length || videoTracks[0].readyState !== 'live') {
        throw new Error('Screen video track is not live');
    }

    if (!hiddenVideo) {
        hiddenVideo = document.createElement('video');
        hiddenVideo.muted = true;
        hiddenVideo.playsInline = true;
    }

    if (hiddenVideo.srcObject !== mediaStream) {
        hiddenVideo.srcObject = mediaStream;
    }

    if (hiddenVideo.paused) {
        await hiddenVideo.play();
    }

    await new Promise(resolve => {
        if (hiddenVideo.readyState >= 2 && hiddenVideo.videoWidth > 0 && hiddenVideo.videoHeight > 0) {
            return resolve();
        }
        hiddenVideo.onloadedmetadata = () => resolve();
    });

    if (!offscreenCanvas) {
        offscreenCanvas = document.createElement('canvas');
    }

    if (!offscreenContext) {
        offscreenContext = offscreenCanvas.getContext('2d');
    }

    const width = hiddenVideo.videoWidth;
    const height = hiddenVideo.videoHeight;
    if (!width || !height) {
        throw new Error('Capture surface has invalid dimensions');
    }

    if (offscreenCanvas.width !== width || offscreenCanvas.height !== height) {
        offscreenCanvas.width = width;
        offscreenCanvas.height = height;
    }

    if (hiddenVideo.readyState < 2) {
        throw new Error('Video not ready yet');
    }
}

async function captureFrameBase64(imageQuality = 'medium') {
    await ensureCaptureSurfaceReady();

    offscreenContext.drawImage(hiddenVideo, 0, 0, offscreenCanvas.width, offscreenCanvas.height);

    const qualityValue = getQualityValue(imageQuality);
    const blob = await new Promise((resolve, reject) => {
        offscreenCanvas.toBlob(
            newBlob => {
                if (!newBlob) {
                    reject(new Error('Failed to create blob from canvas'));
                    return;
                }
                resolve(newBlob);
            },
            'image/jpeg',
            qualityValue
        );
    });

    const base64data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result !== 'string') {
                reject(new Error('Invalid screenshot buffer'));
                return;
            }
            const encoded = reader.result.split(',')[1];
            if (!encoded || encoded.length < 100) {
                reject(new Error('Invalid base64 data generated'));
                return;
            }
            resolve(encoded);
        };
        reader.onerror = () => reject(new Error('Failed to read screenshot data'));
        reader.readAsDataURL(blob);
    });

    return base64data;
}

async function initializeGemini(profile = 'interview', language = 'en-US') {
    const apiKey = await storage.getApiKey();
    if (apiKey) {
        const prefs = await storage.getPreferences();
        const success = await ipcRenderer.invoke('initialize-gemini', apiKey, prefs.customPrompt || '', profile, language);
        if (success) {
            cheatingDaddy.setStatus('Live');
        } else {
            cheatingDaddy.setStatus('error');
        }
    }
}

// Listen for status updates
ipcRenderer.on('update-status', (event, status) => {
    console.log('Status update:', status);
    cheatingDaddy.setStatus(status);
});

async function startCapture(screenshotIntervalSeconds = 5, imageQuality = 'medium') {
    if (mediaStream || hiddenVideo || audioContext || micAudioContext) {
        console.log('Capture already active, resetting capture resources before restart');
        stopCapture();
    }

    // Store the image quality for manual screenshots
    currentImageQuality = imageQuality;
    resetManualBatchState();

    // Refresh preferences cache
    await loadPreferencesCache();
    const audioMode = preferencesCache.audioMode || 'speaker_only';

    try {
        if (isMacOS) {
            // On macOS, use SystemAudioDump for audio and getDisplayMedia for screen
            console.log('Starting macOS capture with SystemAudioDump...');

            // Start macOS audio capture
            const audioResult = await ipcRenderer.invoke('start-macos-audio');
            if (!audioResult.success) {
                throw new Error('Failed to start macOS audio capture: ' + audioResult.error);
            }

            // Get screen capture for screenshots
            mediaStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    frameRate: SCREEN_CAPTURE_FRAME_RATE,
                    width: { ideal: 1920 },
                    height: { ideal: 1080 },
                },
                audio: false, // Don't use browser audio on macOS
            });

            console.log('macOS screen capture started - audio handled by SystemAudioDump');

            if (audioMode === 'mic_only' || audioMode === 'both') {
                let micStream = null;
                try {
                    micStream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            sampleRate: SAMPLE_RATE,
                            channelCount: 1,
                            echoCancellation: true,
                            noiseSuppression: true,
                            autoGainControl: true,
                        },
                        video: false,
                    });
                    console.log('macOS microphone capture started');
                    setupLinuxMicProcessing(micStream);
                } catch (micError) {
                    console.warn('Failed to get microphone access on macOS:', micError);
                }
            }
        } else if (isLinux) {
            // Linux - use display media for screen capture and try to get system audio
            try {
                // First try to get system audio via getDisplayMedia (works on newer browsers)
                mediaStream = await navigator.mediaDevices.getDisplayMedia({
                    video: {
                        frameRate: SCREEN_CAPTURE_FRAME_RATE,
                        width: { ideal: 1920 },
                        height: { ideal: 1080 },
                    },
                    audio: {
                        sampleRate: SAMPLE_RATE,
                        channelCount: 1,
                        echoCancellation: false, // Don't cancel system audio
                        noiseSuppression: false,
                        autoGainControl: false,
                    },
                });

                console.log('Linux system audio capture via getDisplayMedia succeeded');

                // Setup audio processing for Linux system audio
                setupLinuxSystemAudioProcessing();
            } catch (systemAudioError) {
                console.warn('System audio via getDisplayMedia failed, trying screen-only capture:', systemAudioError);

                // Fallback to screen-only capture
                mediaStream = await navigator.mediaDevices.getDisplayMedia({
                    video: {
                        frameRate: SCREEN_CAPTURE_FRAME_RATE,
                        width: { ideal: 1920 },
                        height: { ideal: 1080 },
                    },
                    audio: false,
                });
            }

            // Additionally get microphone input for Linux based on audio mode
            if (audioMode === 'mic_only' || audioMode === 'both') {
                let micStream = null;
                try {
                    micStream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            sampleRate: SAMPLE_RATE,
                            channelCount: 1,
                            echoCancellation: true,
                            noiseSuppression: true,
                            autoGainControl: true,
                        },
                        video: false,
                    });

                    console.log('Linux microphone capture started');

                    // Setup audio processing for microphone on Linux
                    setupLinuxMicProcessing(micStream);
                } catch (micError) {
                    console.warn('Failed to get microphone access on Linux:', micError);
                    // Continue without microphone if permission denied
                }
            }

            console.log('Linux capture started - system audio:', mediaStream.getAudioTracks().length > 0, 'microphone mode:', audioMode);
        } else {
            // Windows - use display media with loopback for system audio
            mediaStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    frameRate: SCREEN_CAPTURE_FRAME_RATE,
                    width: { ideal: 1920 },
                    height: { ideal: 1080 },
                },
                audio: {
                    sampleRate: SAMPLE_RATE,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });

            console.log('Windows capture started with loopback audio');

            // Setup audio processing for Windows loopback audio only
            setupWindowsLoopbackProcessing();

            if (audioMode === 'mic_only' || audioMode === 'both') {
                let micStream = null;
                try {
                    micStream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            sampleRate: SAMPLE_RATE,
                            channelCount: 1,
                            echoCancellation: true,
                            noiseSuppression: true,
                            autoGainControl: true,
                        },
                        video: false,
                    });
                    console.log('Windows microphone capture started');
                    setupLinuxMicProcessing(micStream);
                } catch (micError) {
                    console.warn('Failed to get microphone access on Windows:', micError);
                }
            }
        }

        console.log('MediaStream obtained:', {
            hasVideo: mediaStream.getVideoTracks().length > 0,
            hasAudio: mediaStream.getAudioTracks().length > 0,
            videoTrack: mediaStream.getVideoTracks()[0]?.getSettings(),
        });

        // Manual mode only - screenshots captured on demand via shortcut
        console.log('Manual mode enabled - screenshots will be captured on demand only');
    } catch (err) {
        console.error('Error starting capture:', err);
        cheatingDaddy.setStatus('error');
    }
}

function setupLinuxMicProcessing(micStream) {
    // Setup microphone audio processing for Linux
    micAudioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    const micSource = micAudioContext.createMediaStreamSource(micStream);
    const micProcessor = micAudioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);

    let audioBuffer = [];
    const samplesPerChunk = SAMPLE_RATE * AUDIO_CHUNK_DURATION;

    micProcessor.onaudioprocess = async e => {
        const inputData = e.inputBuffer.getChannelData(0);
        audioBuffer.push(...inputData);

        // Process audio in chunks
        while (audioBuffer.length >= samplesPerChunk) {
            const chunk = audioBuffer.splice(0, samplesPerChunk);
            const pcmData16 = convertFloat32ToInt16(chunk);
            const base64Data = arrayBufferToBase64(pcmData16.buffer);

            await ipcRenderer.invoke('send-mic-audio-content', {
                data: base64Data,
                mimeType: 'audio/pcm;rate=24000',
            });
        }
    };

    micSource.connect(micProcessor);
    micProcessor.connect(micAudioContext.destination);

    // Store processor reference for cleanup
    micAudioProcessor = micProcessor;
}

function setupLinuxSystemAudioProcessing() {
    // Setup system audio processing for Linux (from getDisplayMedia)
    audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    const source = audioContext.createMediaStreamSource(mediaStream);
    audioProcessor = audioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);

    let audioBuffer = [];
    const samplesPerChunk = SAMPLE_RATE * AUDIO_CHUNK_DURATION;

    audioProcessor.onaudioprocess = async e => {
        const inputData = e.inputBuffer.getChannelData(0);
        audioBuffer.push(...inputData);

        // Process audio in chunks
        while (audioBuffer.length >= samplesPerChunk) {
            const chunk = audioBuffer.splice(0, samplesPerChunk);
            const pcmData16 = convertFloat32ToInt16(chunk);
            const base64Data = arrayBufferToBase64(pcmData16.buffer);

            await ipcRenderer.invoke('send-audio-content', {
                data: base64Data,
                mimeType: 'audio/pcm;rate=24000',
            });
        }
    };

    source.connect(audioProcessor);
    audioProcessor.connect(audioContext.destination);
}

function setupWindowsLoopbackProcessing() {
    // Setup audio processing for Windows loopback audio only
    audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    const source = audioContext.createMediaStreamSource(mediaStream);
    audioProcessor = audioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);

    let audioBuffer = [];
    const samplesPerChunk = SAMPLE_RATE * AUDIO_CHUNK_DURATION;

    audioProcessor.onaudioprocess = async e => {
        const inputData = e.inputBuffer.getChannelData(0);
        audioBuffer.push(...inputData);

        // Process audio in chunks
        while (audioBuffer.length >= samplesPerChunk) {
            const chunk = audioBuffer.splice(0, samplesPerChunk);
            const pcmData16 = convertFloat32ToInt16(chunk);
            const base64Data = arrayBufferToBase64(pcmData16.buffer);

            await ipcRenderer.invoke('send-audio-content', {
                data: base64Data,
                mimeType: 'audio/pcm;rate=24000',
            });
        }
    };

    source.connect(audioProcessor);
    audioProcessor.connect(audioContext.destination);
}

async function captureScreenshot(imageQuality = 'medium', isManual = false) {
    console.log(`Capturing ${isManual ? 'manual' : 'automated'} screenshot...`);
    if (!mediaStream) return;
    try {
        const base64data = await captureFrameBase64(imageQuality);
        const result = await ipcRenderer.invoke('send-image-content', {
            data: base64data,
        });

        if (result.success) {
            console.log(`Image sent successfully (${offscreenCanvas.width}x${offscreenCanvas.height})`);
        } else {
            console.error('Failed to send image:', result.error);
        }
    } catch (error) {
        console.error('Error while capturing screenshot:', error);
    }
}

const DEFAULT_SCREENSHOT_PROMPT = `Help me on this page, give me the answer no bs, complete answer.
So if its a code question, give me the approach in few bullet points, then the entire code. Also if theres anything else i need to know, tell me.
If its a question about the website, give me the answer no bs, complete answer.
If its a mcq question, give me the answer no bs, complete answer.`;

const SCREENSHOT_PROMPTS_BY_PROFILE = {
    coding_challenge: `Analyze the visible assignment, solution, or code for an AI-assisted coding interview.
Do NOT write a brand-new solution unless I explicitly ask for code.
I want talking points I can say out loud about the code I am showing.

Return:
1. What To Say: short first-person points I can speak immediately
2. Strengths To Mention
3. Issues / Risks To Mention
4. Follow-Up AI Prompt: one prompt I can paste into chat to get a better analysis of this exact code without asking for a rewrite

Also mention how I can describe my AI usage, including what I accepted, what I rejected, and why.`,
    code_review: `Review the visible code like I am in a code-review interview.
Do NOT rewrite the module unless I explicitly ask for code.
I want concise talking points I can say out loud.

Return:
1. What To Say: short first-person review commentary
2. Top Issues: prioritized flaws or risks with short reasoning
3. Strengths: positive design choices worth mentioning
4. Follow-Up AI Prompt: one prompt I can paste into chat to deepen the review of this exact code without asking for a rewrite

Anchor everything to the code that is visible in the screenshot.`,
};

function getScreenshotPromptForProfile(profile, isMultiCapture = false) {
    const basePrompt = SCREENSHOT_PROMPTS_BY_PROFILE[profile] || DEFAULT_SCREENSHOT_PROMPT;

    if (!isMultiCapture) {
        return basePrompt;
    }

    return `${basePrompt}

You will receive a sequence of screenshots labeled S1, S2, S3...
Use the full sequence as one problem, reason across all screenshots, and give one final complete answer.
When useful, reference the specific screenshot label (S1/S2/...) while answering.`;
}

async function buildImagePrompt(isMultiCapture = false) {
    const prefs = await storage.getPreferences();
    preferencesCache = prefs;
    const basePrompt = getScreenshotPromptForProfile(prefs.selectedProfile, isMultiCapture);
    const customPrompt = (prefs.customPrompt || '').trim();

    if (!customPrompt) {
        return basePrompt;
    }

    return `${basePrompt}\n\nUser-provided context:\n${customPrompt}`;
}

async function captureManualScreenshot(imageQuality = null) {
    console.log('Manual screenshot triggered');
    const quality = imageQuality || currentImageQuality;

    if (!mediaStream) {
        console.error('No media stream available');
        updateMultiCaptureState('Start a session before capturing.', 'No media stream available');
        return;
    }

    setAnalyzingScreen(true);

    try {
        const timestamp = Date.now();
        const base64data = await captureFrameBase64(quality);
        const savedCapture = await persistScreenshotCapture({
            base64data,
            type: 'single',
            timestamp,
        });
        const prompt = await buildImagePrompt(false);
        const result = await ipcRenderer.invoke('send-image-content', {
            data: base64data,
            prompt: prompt,
            captureMetadata: savedCapture,
        });

        if (result.success) {
            console.log(`Image response completed from ${result.model}`);
        } else {
            throw new Error(result.error || 'Failed to get image response');
        }
    } catch (error) {
        console.error('Error during manual screenshot:', error);
        cheatingDaddy.addNewResponse(`Error: ${error.message}`);
        setAnalyzingScreen(false);
        return;
    }

    setAnalyzingScreen(false);
}

async function captureBatchScreenshot(imageQuality = null) {
    const quality = imageQuality || currentImageQuality;
    if (!mediaStream) {
        updateMultiCaptureState('Start a session before capturing.', 'No media stream available');
        return;
    }

    if (isSendingManualBatch) {
        updateMultiCaptureState('Batch is sending. Wait for completion.');
        return;
    }

    if (manualScreenshotBatch.length >= MAX_MANUAL_BATCH_CAPTURES) {
        updateMultiCaptureState(`Batch is full (${MAX_MANUAL_BATCH_CAPTURES} captures). Send it first.`);
        return;
    }

    try {
        clearBatchMessageTimeout();
        const nextLabel = `S${manualScreenshotBatch.length + 1}`;
        const timestamp = Date.now();
        const base64data = await captureFrameBase64(quality);
        const savedCapture = await persistScreenshotCapture({
            base64data,
            type: 'batch-item',
            label: nextLabel,
            timestamp,
        });
        manualScreenshotBatch.push(savedCapture);
        const labels = getBatchLabels();
        const latestLabel = labels[labels.length - 1];
        updateMultiCaptureState(`Captured ${latestLabel}. Queued: ${labels.join(', ')}`);
        cheatingDaddy.setStatus(`Captured ${latestLabel}`);
    } catch (error) {
        console.error('Error capturing batch screenshot:', error);
        updateMultiCaptureState('Failed to capture screenshot.', error.message);
    }
}

async function sendBatchScreenshots() {
    if (!mediaStream) {
        updateMultiCaptureState('Start a session before sending.', 'No media stream available');
        return;
    }

    if (isSendingManualBatch) {
        return;
    }

    if (manualScreenshotBatch.length === 0) {
        updateMultiCaptureState('No captures queued. Use the capture shortcut first.');
        return;
    }

    const queuedLabels = getBatchLabels();
    const queuedImages = manualScreenshotBatch.map(capture => capture.data);
    const queuedCaptureMetadata = manualScreenshotBatch.map(({ data, ...captureMetadata }) => captureMetadata);
    isSendingManualBatch = true;
    setAnalyzingScreen(true);
    clearBatchMessageTimeout();
    updateMultiCaptureState(`Sending ${queuedLabels.join(', ')} as one prompt...`);

    try {
        const prompt = await buildImagePrompt(true);
        const result = await ipcRenderer.invoke('send-multi-image-content', {
            images: queuedImages,
            prompt: prompt,
            captureMetadata: queuedCaptureMetadata,
        });

        if (!result.success) {
            throw new Error(result.error || 'Failed to send screenshot batch');
        }

        console.log(`Multi-screenshot response completed from ${result.model}`);
        manualScreenshotBatch = [];
        isSendingManualBatch = false;
        updateMultiCaptureState(`Sent ${queuedLabels.join(', ')} as one prompt.`);
        scheduleBatchMessageReset();
        setAnalyzingScreen(false);
    } catch (error) {
        console.error('Error sending screenshot batch:', error);
        isSendingManualBatch = false;
        setAnalyzingScreen(false);
        cheatingDaddy.addNewResponse(`Error: ${error.message}`);
        updateMultiCaptureState(`Failed to send ${queuedLabels.join(', ')}`, error.message);
    }
}

// Expose functions to global scope for external access
window.captureManualScreenshot = captureManualScreenshot;
window.captureBatchScreenshot = captureBatchScreenshot;
window.sendBatchScreenshots = sendBatchScreenshots;

function stopCapture() {
    if (screenshotInterval) {
        clearInterval(screenshotInterval);
        screenshotInterval = null;
    }

    if (audioProcessor) {
        audioProcessor.disconnect();
        audioProcessor = null;
    }

    // Clean up microphone audio processor (Linux only)
    if (micAudioProcessor) {
        micAudioProcessor.disconnect();
        micAudioProcessor = null;
    }

    if (micAudioContext) {
        micAudioContext.close();
        micAudioContext = null;
    }

    if (audioContext) {
        audioContext.close();
        audioContext = null;
    }

    if (mediaStream) {
        mediaStream.getTracks().forEach(track => track.stop());
        mediaStream = null;
    }

    // Stop macOS audio capture if running
    if (isMacOS) {
        ipcRenderer.invoke('stop-macos-audio').catch(err => {
            console.error('Error stopping macOS audio:', err);
        });
    }

    // Clean up hidden elements
    if (hiddenVideo) {
        hiddenVideo.pause();
        hiddenVideo.srcObject = null;
        hiddenVideo = null;
    }
    offscreenCanvas = null;
    offscreenContext = null;
    resetManualBatchState();
}

// Send text message to Gemini
async function sendTextMessage(text) {
    if (!text || text.trim().length === 0) {
        console.warn('Cannot send empty text message');
        return { success: false, error: 'Empty message' };
    }

    try {
        const result = await ipcRenderer.invoke('send-text-message', text);
        if (result.success) {
            console.log('Text message sent successfully');
        } else {
            console.error('Failed to send text message:', result.error);
        }
        return result;
    } catch (error) {
        console.error('Error sending text message:', error);
        return { success: false, error: error.message };
    }
}

// Listen for conversation data from main process and save to storage
ipcRenderer.on('save-conversation-turn', async (event, data) => {
    try {
        await storage.saveSession(data.sessionId, {
            conversationHistory: data.fullHistory,
            memory: data.memory,
        });
        console.log('Conversation session saved:', data.sessionId);
    } catch (error) {
        console.error('Error saving conversation session:', error);
    }
});

// Listen for session context (profile info) when session starts
ipcRenderer.on('save-session-context', async (event, data) => {
    try {
        await storage.saveSession(data.sessionId, {
            profile: data.profile,
            customPrompt: data.customPrompt,
            memory: data.memory,
        });
        console.log('Session context saved:', data.sessionId, 'profile:', data.profile);
    } catch (error) {
        console.error('Error saving session context:', error);
    }
});

// Listen for screen analysis responses (from ctrl+enter)
ipcRenderer.on('save-screen-analysis', async (event, data) => {
    try {
        await storage.saveSession(data.sessionId, {
            screenAnalysisHistory: data.fullHistory,
            profile: data.profile,
            customPrompt: data.customPrompt,
            memory: data.memory,
        });
        console.log('Screen analysis saved:', data.sessionId);
    } catch (error) {
        console.error('Error saving screen analysis:', error);
    }
});

// Listen for emergency erase command from main process
ipcRenderer.on('clear-sensitive-data', async () => {
    console.log('Clearing all data...');
    await storage.clearAll();
});

// Handle shortcuts based on current view
function handleShortcut(shortcutKey) {
    const currentView = cheatingDaddy.getCurrentView();
    const normalizedShortcut = (shortcutKey || '').toLowerCase();

    if (normalizedShortcut === 'next-step' || normalizedShortcut === 'ctrl+enter' || normalizedShortcut === 'cmd+enter') {
        if (currentView === 'main') {
            cheatingDaddy.element().handleStart();
        } else {
            captureManualScreenshot();
        }
        return;
    }

    if (normalizedShortcut === 'batch-capture' || normalizedShortcut === 'ctrl+shift+s' || normalizedShortcut === 'cmd+shift+s') {
        if (currentView === 'assistant') {
            captureBatchScreenshot();
        }
        return;
    }

    if (
        normalizedShortcut === 'batch-send' ||
        normalizedShortcut === 'ctrl+shift+d' ||
        normalizedShortcut === 'cmd+shift+d' ||
        normalizedShortcut === 'ctrl+shift+enter' ||
        normalizedShortcut === 'cmd+shift+enter'
    ) {
        if (currentView === 'assistant') {
            sendBatchScreenshots();
        }
    }
}

// Create reference to the main app element
const cheatingDaddyApp = document.querySelector('cheating-daddy-app');

// ============ THEME SYSTEM ============
const theme = {
    themes: {
        dark: {
            background: '#1e1e1e',
            text: '#e0e0e0',
            textSecondary: '#a0a0a0',
            textMuted: '#6b6b6b',
            border: '#333333',
            accent: '#ffffff',
            btnPrimaryBg: '#ffffff',
            btnPrimaryText: '#000000',
            btnPrimaryHover: '#e0e0e0',
            tooltipBg: '#1a1a1a',
            tooltipText: '#ffffff',
            keyBg: 'rgba(255,255,255,0.1)',
        },
        light: {
            background: '#ffffff',
            text: '#1a1a1a',
            textSecondary: '#555555',
            textMuted: '#888888',
            border: '#e0e0e0',
            accent: '#000000',
            btnPrimaryBg: '#1a1a1a',
            btnPrimaryText: '#ffffff',
            btnPrimaryHover: '#333333',
            tooltipBg: '#1a1a1a',
            tooltipText: '#ffffff',
            keyBg: 'rgba(0,0,0,0.1)',
        },
        midnight: {
            background: '#0d1117',
            text: '#c9d1d9',
            textSecondary: '#8b949e',
            textMuted: '#6e7681',
            border: '#30363d',
            accent: '#58a6ff',
            btnPrimaryBg: '#58a6ff',
            btnPrimaryText: '#0d1117',
            btnPrimaryHover: '#79b8ff',
            tooltipBg: '#161b22',
            tooltipText: '#c9d1d9',
            keyBg: 'rgba(88,166,255,0.15)',
        },
        sepia: {
            background: '#f4ecd8',
            text: '#5c4b37',
            textSecondary: '#7a6a56',
            textMuted: '#998875',
            border: '#d4c8b0',
            accent: '#8b4513',
            btnPrimaryBg: '#5c4b37',
            btnPrimaryText: '#f4ecd8',
            btnPrimaryHover: '#7a6a56',
            tooltipBg: '#5c4b37',
            tooltipText: '#f4ecd8',
            keyBg: 'rgba(92,75,55,0.15)',
        },
        nord: {
            background: '#2e3440',
            text: '#eceff4',
            textSecondary: '#d8dee9',
            textMuted: '#4c566a',
            border: '#3b4252',
            accent: '#88c0d0',
            btnPrimaryBg: '#88c0d0',
            btnPrimaryText: '#2e3440',
            btnPrimaryHover: '#8fbcbb',
            tooltipBg: '#3b4252',
            tooltipText: '#eceff4',
            keyBg: 'rgba(136,192,208,0.15)',
        },
        dracula: {
            background: '#282a36',
            text: '#f8f8f2',
            textSecondary: '#bd93f9',
            textMuted: '#6272a4',
            border: '#44475a',
            accent: '#ff79c6',
            btnPrimaryBg: '#ff79c6',
            btnPrimaryText: '#282a36',
            btnPrimaryHover: '#ff92d0',
            tooltipBg: '#44475a',
            tooltipText: '#f8f8f2',
            keyBg: 'rgba(255,121,198,0.15)',
        },
        abyss: {
            background: '#0a0a0a',
            text: '#d4d4d4',
            textSecondary: '#808080',
            textMuted: '#505050',
            border: '#1a1a1a',
            accent: '#ffffff',
            btnPrimaryBg: '#ffffff',
            btnPrimaryText: '#0a0a0a',
            btnPrimaryHover: '#d4d4d4',
            tooltipBg: '#141414',
            tooltipText: '#d4d4d4',
            keyBg: 'rgba(255,255,255,0.08)',
        },
    },

    current: 'dark',

    get(name) {
        return this.themes[name] || this.themes.dark;
    },

    getAll() {
        const names = {
            dark: 'Dark',
            light: 'Light',
            midnight: 'Midnight Blue',
            sepia: 'Sepia',
            nord: 'Nord',
            dracula: 'Dracula',
            abyss: 'Abyss',
        };
        return Object.keys(this.themes).map(key => ({
            value: key,
            name: names[key] || key,
            colors: this.themes[key],
        }));
    },

    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result
            ? {
                  r: parseInt(result[1], 16),
                  g: parseInt(result[2], 16),
                  b: parseInt(result[3], 16),
              }
            : { r: 30, g: 30, b: 30 };
    },

    lightenColor(rgb, amount) {
        return {
            r: Math.min(255, rgb.r + amount),
            g: Math.min(255, rgb.g + amount),
            b: Math.min(255, rgb.b + amount),
        };
    },

    darkenColor(rgb, amount) {
        return {
            r: Math.max(0, rgb.r - amount),
            g: Math.max(0, rgb.g - amount),
            b: Math.max(0, rgb.b - amount),
        };
    },

    applyBackgrounds(backgroundColor, alpha = 0.8) {
        const root = document.documentElement;
        const baseRgb = this.hexToRgb(backgroundColor);

        // For light themes, darken; for dark themes, lighten
        const isLight = (baseRgb.r + baseRgb.g + baseRgb.b) / 3 > 128;
        const adjust = isLight ? this.darkenColor.bind(this) : this.lightenColor.bind(this);

        const secondary = adjust(baseRgb, 7);
        const tertiary = adjust(baseRgb, 15);
        const hover = adjust(baseRgb, 20);

        root.style.setProperty('--header-background', `rgba(${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b}, ${alpha})`);
        root.style.setProperty('--main-content-background', `rgba(${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b}, ${alpha})`);
        root.style.setProperty('--bg-primary', `rgba(${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b}, ${alpha})`);
        root.style.setProperty('--bg-secondary', `rgba(${secondary.r}, ${secondary.g}, ${secondary.b}, ${alpha})`);
        root.style.setProperty('--bg-tertiary', `rgba(${tertiary.r}, ${tertiary.g}, ${tertiary.b}, ${alpha})`);
        root.style.setProperty('--bg-hover', `rgba(${hover.r}, ${hover.g}, ${hover.b}, ${alpha})`);
        root.style.setProperty('--input-background', `rgba(${tertiary.r}, ${tertiary.g}, ${tertiary.b}, ${alpha})`);
        root.style.setProperty('--input-focus-background', `rgba(${tertiary.r}, ${tertiary.g}, ${tertiary.b}, ${alpha})`);
        root.style.setProperty('--hover-background', `rgba(${hover.r}, ${hover.g}, ${hover.b}, ${alpha})`);
        root.style.setProperty('--scrollbar-background', `rgba(${baseRgb.r}, ${baseRgb.g}, ${baseRgb.b}, ${alpha})`);
    },

    apply(themeName, alpha = 0.8) {
        const colors = this.get(themeName);
        this.current = themeName;
        const root = document.documentElement;

        // Text colors
        root.style.setProperty('--text-color', colors.text);
        root.style.setProperty('--text-secondary', colors.textSecondary);
        root.style.setProperty('--text-muted', colors.textMuted);
        // Border colors
        root.style.setProperty('--border-color', colors.border);
        root.style.setProperty('--border-default', colors.accent);
        // Misc
        root.style.setProperty('--placeholder-color', colors.textMuted);
        root.style.setProperty('--scrollbar-thumb', colors.border);
        root.style.setProperty('--scrollbar-thumb-hover', colors.textMuted);
        root.style.setProperty('--key-background', colors.keyBg);
        // Primary button
        root.style.setProperty('--btn-primary-bg', colors.btnPrimaryBg);
        root.style.setProperty('--btn-primary-text', colors.btnPrimaryText);
        root.style.setProperty('--btn-primary-hover', colors.btnPrimaryHover);
        // Start button (same as primary)
        root.style.setProperty('--start-button-background', colors.btnPrimaryBg);
        root.style.setProperty('--start-button-color', colors.btnPrimaryText);
        root.style.setProperty('--start-button-hover-background', colors.btnPrimaryHover);
        // Tooltip
        root.style.setProperty('--tooltip-bg', colors.tooltipBg);
        root.style.setProperty('--tooltip-text', colors.tooltipText);
        // Error color (stays constant)
        root.style.setProperty('--error-color', '#f14c4c');
        root.style.setProperty('--success-color', '#4caf50');

        // Also apply background colors from theme
        this.applyBackgrounds(colors.background, alpha);
    },

    async load() {
        try {
            const prefs = await storage.getPreferences();
            const themeName = prefs.theme || 'dark';
            const alpha = prefs.backgroundTransparency ?? 0.8;
            this.apply(themeName, alpha);
            return themeName;
        } catch (err) {
            this.apply('dark');
            return 'dark';
        }
    },

    async save(themeName) {
        await storage.updatePreference('theme', themeName);
        this.apply(themeName);
    },
};

// Consolidated cheatingDaddy object - all functions in one place
const cheatingDaddy = {
    // App version
    getVersion: async () => ipcRenderer.invoke('get-app-version'),

    // Element access
    element: () => cheatingDaddyApp,
    e: () => cheatingDaddyApp,

    // App state functions - access properties directly from the app element
    getCurrentView: () => cheatingDaddyApp.currentView,
    getLayoutMode: () => cheatingDaddyApp.layoutMode,

    // Status and response functions
    setStatus: text => cheatingDaddyApp.setStatus(text),
    addNewResponse: response => cheatingDaddyApp.addNewResponse(response),
    updateCurrentResponse: response => cheatingDaddyApp.updateCurrentResponse(response),

    // Core functionality
    initializeGemini,
    startCapture,
    stopCapture,
    sendTextMessage,
    handleShortcut,
    captureBatchScreenshot,
    sendBatchScreenshots,

    // Storage API
    storage,

    // Theme API
    theme,

    // Refresh preferences cache (call after updating preferences)
    refreshPreferencesCache: loadPreferencesCache,

    // Platform detection
    isLinux: isLinux,
    isMacOS: isMacOS,
};

// Make it globally available
window.cheatingDaddy = cheatingDaddy;

// Load theme after DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => theme.load());
} else {
    theme.load();
}
