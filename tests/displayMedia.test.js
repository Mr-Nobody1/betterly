const test = require('node:test');
const assert = require('node:assert/strict');

const {
    getCaptureSourceTypes,
    pickBestDisplaySource,
    pickPreferredWindowSource,
    pickScreenForCursor,
    scoreWindowSource,
} = require('../src/utils/displayMedia');

test('windows capture sources include both screens and windows', () => {
    assert.deepEqual(getCaptureSourceTypes('win32'), ['screen', 'window']);
    assert.deepEqual(getCaptureSourceTypes('linux'), ['screen', 'window']);
    assert.deepEqual(getCaptureSourceTypes('darwin'), ['screen']);
});

test('preferred window source favors Microsoft Teams meeting windows', () => {
    const sources = [
        { id: 'window:1:0', name: 'Slack | Engineering' },
        { id: 'window:2:0', name: 'Microsoft Teams | Weekly Sync' },
        { id: 'window:3:0', name: 'Teams Notifications' },
    ];

    const preferred = pickPreferredWindowSource(sources);

    assert.equal(preferred?.id, 'window:2:0');
    assert.ok(scoreWindowSource(preferred) > scoreWindowSource(sources[2]));
});

test('screen selection follows the display under the cursor when available', () => {
    const sources = [
        { id: 'screen:0:0', name: 'Screen 1', display_id: '111' },
        { id: 'screen:1:0', name: 'Screen 2', display_id: '222' },
    ];

    const selected = pickScreenForCursor(sources, '222');

    assert.equal(selected?.id, 'screen:1:0');
});

test('windows platform prefers Teams window before falling back to a screen', () => {
    const sources = [
        { id: 'screen:0:0', name: 'Screen 1', display_id: '111' },
        { id: 'screen:1:0', name: 'Screen 2', display_id: '222' },
        { id: 'window:7:0', name: 'Microsoft Teams | Interview Panel' },
    ];

    const selected = pickBestDisplaySource({
        sources,
        cursorDisplayId: '222',
        platform: 'win32',
    });

    assert.equal(selected?.id, 'window:7:0');
});

test('windows platform falls back to screen when no meeting window exists', () => {
    const sources = [
        { id: 'screen:0:0', name: 'Screen 1', display_id: '111' },
        { id: 'screen:1:0', name: 'Screen 2', display_id: '222' },
        { id: 'window:7:0', name: 'storage.js - cheating-daddy - Visual Studio Code' },
    ];

    const selected = pickBestDisplaySource({
        sources,
        cursorDisplayId: '222',
        platform: 'win32',
    });

    assert.equal(selected?.id, 'screen:1:0');
});

test('non-windows platforms fall back to the cursor display screen', () => {
    const sources = [
        { id: 'screen:0:0', name: 'Screen 1', display_id: '111' },
        { id: 'screen:1:0', name: 'Screen 2', display_id: '222' },
        { id: 'window:7:0', name: 'Microsoft Teams | Interview Panel' },
    ];

    const selected = pickBestDisplaySource({
        sources,
        cursorDisplayId: '222',
        platform: 'linux',
    });

    assert.equal(selected?.id, 'screen:1:0');
});
