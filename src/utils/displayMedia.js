const MEETING_SOURCE_PATTERNS = [
    /\bmicrosoft teams\b/i,
    /\bteams\b/i,
    /\bzoom\b/i,
    /\bgoogle meet\b/i,
    /\bmeet\b/i,
    /\bwebex\b/i,
    /\bdiscord\b/i,
    /\bslack\b/i,
];

const MEETING_CONTEXT_PATTERNS = [/\bmeeting\b/i, /\bcall\b/i, /\binterview\b/i];
const NOISY_WINDOW_PATTERNS = [/\bnotification\b/i, /\bsettings\b/i, /\bchat\b/i, /\bcalendar\b/i];

function getCaptureSourceTypes(platform = process.platform) {
    if (platform === 'darwin') {
        return ['screen'];
    }

    return ['screen', 'window'];
}

function getDisplaySourceKind(source) {
    if (!source?.id) {
        return 'unknown';
    }

    if (source.id.startsWith('screen:')) {
        return 'screen';
    }

    if (source.id.startsWith('window:')) {
        return 'window';
    }

    return 'unknown';
}

function scoreWindowSource(source) {
    const name = (source?.name || '').trim();
    if (!name) {
        return Number.NEGATIVE_INFINITY;
    }

    const hasMeetingSource = MEETING_SOURCE_PATTERNS.some(pattern => pattern.test(name));
    const hasMeetingContext = MEETING_CONTEXT_PATTERNS.some(pattern => pattern.test(name));

    // On Windows, generic window capture can become unstable and reuse stale frames.
    // Restrict window preference to meeting-like windows only; otherwise prefer screens.
    if (!hasMeetingSource && !hasMeetingContext) {
        return Number.NEGATIVE_INFINITY;
    }

    let score = 0;

    if (hasMeetingSource) {
        score += 100;
    }

    if (hasMeetingContext) {
        score += 25;
    }

    if (NOISY_WINDOW_PATTERNS.some(pattern => pattern.test(name))) {
        score -= 40;
    }

    score += Math.min(name.length, 40);

    return score;
}

function pickPreferredWindowSource(sources) {
    const windows = (sources || []).filter(source => getDisplaySourceKind(source) === 'window');
    if (!windows.length) {
        return null;
    }

    const rankedWindows = windows
        .map(source => ({ source, score: scoreWindowSource(source) }))
        .filter(entry => Number.isFinite(entry.score) && entry.score > 0)
        .sort((left, right) => right.score - left.score);

    return rankedWindows[0]?.source || null;
}

function pickScreenForCursor(sources, cursorDisplayId = '') {
    if (!cursorDisplayId) {
        return null;
    }

    return (
        (sources || []).find(source => getDisplaySourceKind(source) === 'screen' && String(source.display_id || '') === String(cursorDisplayId)) ||
        null
    );
}

function pickBestDisplaySource({ sources, cursorDisplayId = '', platform = process.platform }) {
    if (!Array.isArray(sources) || !sources.length) {
        return null;
    }

    if (platform === 'win32') {
        const preferredWindow = pickPreferredWindowSource(sources);
        if (preferredWindow) {
            return preferredWindow;
        }
    }

    const cursorScreen = pickScreenForCursor(sources, cursorDisplayId);
    if (cursorScreen) {
        return cursorScreen;
    }

    const firstScreen = sources.find(source => getDisplaySourceKind(source) === 'screen');
    if (firstScreen) {
        return firstScreen;
    }

    return sources[0] || null;
}

module.exports = {
    getCaptureSourceTypes,
    getDisplaySourceKind,
    pickBestDisplaySource,
    pickPreferredWindowSource,
    pickScreenForCursor,
    scoreWindowSource,
};
