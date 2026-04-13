const test = require('node:test');
const assert = require('node:assert/strict');

const { buildMemoryContextMessage, createEmptyMemory, getRecentTurnsForContext, rebuildSessionMemory } = require('../src/utils/memory');

test('rebuildSessionMemory creates compressed session state from context and conversation history', () => {
    const memory = rebuildSessionMemory({
        profile: 'interview',
        customPrompt: `
Tools: Codex, Claude Code, TypeScript
Workflow: Use Codex for implementation and Claude Code for codebase exploration.
Projects: Led a migration from legacy JavaScript to TypeScript.
`,
        conversationHistory: [
            {
                timestamp: 1,
                transcription: 'How do I explain my TypeScript migration project in an interview?',
                ai_response: 'Focus on scope, migration strategy, and measurable outcomes.',
            },
        ],
        screenAnalysisHistory: [
            {
                timestamp: 2,
                prompt: 'Review this React component and explain the state bug.',
                response: 'The state is derived twice and can drift.',
                model: 'gemini-3.1-pro-preview',
            },
        ],
    });

    assert.match(memory.summary, /job interview assistance/i);
    assert.ok(memory.userFacts.some(fact => fact.includes('Tools/Tech: Codex, Claude Code, TypeScript')));
    assert.ok(memory.activeTopics.some(topic => topic.includes('TypeScript migration project')));
    assert.ok(memory.openLoops.some(topic => topic.includes('state bug')));
});

test('buildMemoryContextMessage prefers compact memory plus a few recent turns', () => {
    const memory = createEmptyMemory({
        summary: 'Session is focused on interview prep.',
        userFacts: ['Tools/Tech: Codex, Claude Code'],
        activeTopics: ['React performance', 'TypeScript migration'],
        openLoops: ['Explain the migration project clearly'],
    });

    const message = buildMemoryContextMessage(memory, [
        {
            transcription: 'Tell me about your migration work.',
            ai_response: 'I led a migration from JavaScript to TypeScript and reduced defects.',
        },
    ]);

    assert.match(message, /Session summary:/);
    assert.match(message, /Stable user facts:/);
    assert.match(message, /Recent turns:/);
    assert.doesNotMatch(message, /Turn 2/);
});

test('getRecentTurnsForContext keeps only the last few valid turns', () => {
    const turns = [
        { transcription: 'one', ai_response: 'reply one' },
        { transcription: 'two', ai_response: 'reply two' },
        { transcription: 'three', ai_response: 'reply three' },
        { transcription: 'four', ai_response: 'reply four' },
    ];

    const recent = getRecentTurnsForContext(turns, 2);

    assert.equal(recent.length, 2);
    assert.equal(recent[0].transcription, 'three');
    assert.equal(recent[1].transcription, 'four');
});
