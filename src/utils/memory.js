const { parseUserContext } = require('./prompts');

const MEMORY_VERSION = 1;
const MAX_FACTS = 8;
const MAX_TOPICS = 6;
const MAX_OPEN_LOOPS = 5;
const MAX_RECENT_TURNS = 3;

function createEmptyMemory(overrides = {}) {
    return {
        version: MEMORY_VERSION,
        summary: '',
        userFacts: [],
        activeTopics: [],
        openLoops: [],
        lastUpdated: null,
        ...overrides,
    };
}

function normalizeWhitespace(text = '') {
    return String(text || '')
        .replace(/\[[^\]]+\]:/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function truncateText(text = '', maxLength = 140) {
    const normalized = normalizeWhitespace(text);
    if (!normalized) {
        return '';
    }

    if (normalized.length <= maxLength) {
        return normalized;
    }

    return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

function pushUnique(target, value, maxItems) {
    if (!value || target.includes(value)) {
        return;
    }

    target.push(value);
    if (target.length > maxItems) {
        target.splice(0, target.length - maxItems);
    }
}

function getProfileLabel(profile = '') {
    const labels = {
        interview: 'job interview assistance',
        sales: 'sales call assistance',
        meeting: 'meeting assistance',
        presentation: 'presentation assistance',
        negotiation: 'negotiation assistance',
        exam: 'exam assistance',
    };

    return labels[profile] || 'general assistance';
}

function extractUserFacts(customPrompt = '') {
    const parsed = parseUserContext(customPrompt);
    if (!parsed.hasMeaningfulContext) {
        return [];
    }

    const facts = [];
    parsed.sections.forEach(section => {
        section.values.forEach(value => {
            const fact = section.name === 'Additional Context' ? truncateText(value, 120) : truncateText(`${section.name}: ${value}`, 120);
            pushUnique(facts, fact, MAX_FACTS);
        });
    });

    return facts;
}

function deriveTopic(text = '') {
    const normalized = truncateText(text, 90);
    if (!normalized) {
        return '';
    }

    return normalized.replace(/[.?!]+$/, '');
}

function extractActiveTopics(conversationHistory = [], screenAnalysisHistory = []) {
    const topics = [];

    conversationHistory.slice(-6).forEach(turn => {
        pushUnique(topics, deriveTopic(turn.transcription), MAX_TOPICS);
    });

    screenAnalysisHistory.slice(-4).forEach(entry => {
        pushUnique(topics, deriveTopic(entry.prompt), MAX_TOPICS);
    });

    return topics;
}

function extractOpenLoops(conversationHistory = [], screenAnalysisHistory = []) {
    const loops = [];
    const questionLike = /(\?$)|\b(how|what|why|when|where|implement|fix|debug|explain|solve|compare|design)\b/i;

    conversationHistory.slice(-5).forEach(turn => {
        const candidate = truncateText(turn.transcription, 100);
        if (candidate && questionLike.test(candidate)) {
            pushUnique(loops, candidate, MAX_OPEN_LOOPS);
        }
    });

    screenAnalysisHistory.slice(-3).forEach(entry => {
        const candidate = truncateText(entry.prompt, 100);
        if (candidate) {
            pushUnique(loops, candidate, MAX_OPEN_LOOPS);
        }
    });

    return loops;
}

function getRecentTurnsForContext(conversationHistory = [], limit = MAX_RECENT_TURNS) {
    return conversationHistory
        .filter(turn => normalizeWhitespace(turn.transcription) && normalizeWhitespace(turn.ai_response))
        .slice(-limit)
        .map(turn => ({
            transcription: truncateText(turn.transcription, 220),
            ai_response: truncateText(turn.ai_response, 220),
        }));
}

function buildSummary({ profile = '', userFacts = [], activeTopics = [], openLoops = [], screenAnalysisHistory = [] }) {
    const parts = [`Session is focused on ${getProfileLabel(profile)}.`];

    if (userFacts.length > 0) {
        parts.push(`Stable user context includes ${userFacts.slice(0, 3).join('; ')}.`);
    }

    if (activeTopics.length > 0) {
        parts.push(`Recent discussion topics: ${activeTopics.slice(-3).join('; ')}.`);
    }

    if (openLoops.length > 0) {
        parts.push(`Current asks to keep in mind: ${openLoops.slice(-2).join('; ')}.`);
    }

    if (screenAnalysisHistory.length > 0) {
        const recentScreenPrompt = truncateText(screenAnalysisHistory[screenAnalysisHistory.length - 1].prompt, 100);
        if (recentScreenPrompt) {
            parts.push(`Most recent screen analysis request: ${recentScreenPrompt}.`);
        }
    }

    return parts.join(' ');
}

function rebuildSessionMemory({ profile = '', customPrompt = '', conversationHistory = [], screenAnalysisHistory = [] }) {
    const userFacts = extractUserFacts(customPrompt);
    const activeTopics = extractActiveTopics(conversationHistory, screenAnalysisHistory);
    const openLoops = extractOpenLoops(conversationHistory, screenAnalysisHistory);

    return createEmptyMemory({
        summary: buildSummary({ profile, userFacts, activeTopics, openLoops, screenAnalysisHistory }),
        userFacts,
        activeTopics,
        openLoops,
        lastUpdated: Date.now(),
    });
}

function buildMemoryContextMessage(memory, recentTurns = []) {
    const safeMemory = memory || createEmptyMemory();
    const sections = [];

    if (safeMemory.summary) {
        sections.push(`Session summary:\n- ${safeMemory.summary}`);
    }

    if (safeMemory.userFacts?.length) {
        sections.push(`Stable user facts:\n- ${safeMemory.userFacts.join('\n- ')}`);
    }

    if (safeMemory.activeTopics?.length) {
        sections.push(`Active topics:\n- ${safeMemory.activeTopics.join('\n- ')}`);
    }

    if (safeMemory.openLoops?.length) {
        sections.push(`Current asks:\n- ${safeMemory.openLoops.join('\n- ')}`);
    }

    if (recentTurns.length) {
        const turnLines = recentTurns
            .map((turn, index) => `Turn ${index + 1}\n[User/Input]: ${turn.transcription}\n[Assistant]: ${turn.ai_response}`)
            .join('\n\n');
        sections.push(`Recent turns:\n${turnLines}`);
    }

    if (sections.length === 0) {
        return null;
    }

    return `Use this session memory to restore continuity. Treat it as compressed context, not a script.\n\n${sections.join('\n\n')}`;
}

module.exports = {
    MEMORY_VERSION,
    buildMemoryContextMessage,
    createEmptyMemory,
    extractUserFacts,
    getRecentTurnsForContext,
    rebuildSessionMemory,
};
