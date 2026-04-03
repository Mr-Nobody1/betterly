const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const testConfigDir = path.join(os.tmpdir(), `betterly-config-tests-${Date.now()}`);
const originalConfigDir = process.env.BETTERLY_CONFIG_DIR;
process.env.BETTERLY_CONFIG_DIR = testConfigDir;

// Ensure fresh module instance with isolated config directory
delete require.cache[require.resolve('../src/storage')];
const storage = require('../src/storage');

const preferencesPath = path.join(storage.getConfigDir(), 'preferences.json');

test.before(() => {
    storage.initializeStorage();
});

test.after(() => {
    if (fs.existsSync(testConfigDir)) {
        fs.rmSync(testConfigDir, { recursive: true, force: true });
    }

    if (originalConfigDir !== undefined) {
        process.env.BETTERLY_CONFIG_DIR = originalConfigDir;
    } else {
        delete process.env.BETTERLY_CONFIG_DIR;
    }
});

test('new interview preference defaults are present', () => {
    // Reset prefs file to force defaults for this assertion
    if (fs.existsSync(preferencesPath)) {
        fs.rmSync(preferencesPath, { force: true });
    }
    storage.initializeStorage();

    const prefs = storage.getPreferences();

    assert.equal(prefs.interviewSkill, 'software_engineer');
    assert.equal(prefs.interviewCompany, '');
    assert.equal(prefs.interviewRoleTitle, '');
    assert.equal(prefs.interviewStage, '');
    assert.equal(prefs.interviewFocusAreas, '');
    assert.equal(prefs.interviewExtraContext, '');
});

test('legacy preferences receive interview defaults via merge', () => {
    const legacyPreferences = {
        customPrompt: 'legacy payload',
        selectedProfile: 'interview',
        selectedLanguage: 'en-US',
    };

    fs.writeFileSync(preferencesPath, JSON.stringify(legacyPreferences, null, 2), 'utf8');

    const merged = storage.getPreferences();

    assert.equal(merged.customPrompt, 'legacy payload');
    assert.equal(merged.interviewSkill, 'software_engineer');
    assert.equal(merged.interviewCompany, '');
    assert.equal(merged.interviewRoleTitle, '');
    assert.equal(merged.interviewStage, '');
    assert.equal(merged.interviewFocusAreas, '');
    assert.equal(merged.interviewExtraContext, '');
});
