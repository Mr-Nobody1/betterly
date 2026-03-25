const test = require('node:test');
const assert = require('node:assert/strict');

const { getSystemPrompt, parseUserContext, formatContextBlock } = require('../src/utils/prompts');

test('parseUserContext buckets tool-rich workflow context into relevant sections', () => {
    const context = `
Background: Machine learning engineer working on product delivery.
Tools: Codex, Claude Code, Python, TypeScript, Docker
Workflow: I use Codex for scaffolding and repetitive implementation, Claude Code for repo exploration and refactors, and I review everything myself.
Projects: Built internal automation for data pipelines.
`;

    const parsed = parseUserContext(context);

    assert.equal(parsed.hasMeaningfulContext, true);
    assert.ok(parsed.buckets['Tools/Tech'].some(value => value.includes('Codex')));
    assert.ok(parsed.buckets.Workflows.some(value => value.includes('scaffolding')));
    assert.ok(parsed.buckets.Projects.some(value => value.includes('Built internal automation')));
});

test('formatContextBlock preserves original context while instructing selective use', () => {
    const context = `I use Codex for implementation and Claude Code for codebase exploration.`;
    const formatted = formatContextBlock(context);

    assert.match(formatted, /Use the following context selectively/i);
    assert.match(formatted, /## Tools\/Tech/);
    assert.match(formatted, /## Original Context/);
    assert.doesNotMatch(formatted, /This is WHO YOU ARE/i);
});

test('workflow prompt mentions question-first policy and shaped tool context', () => {
    const context = `
Background: Software engineer focused on AI-assisted delivery.
Tools: Codex, Claude Code, GitHub Copilot
Workflow: I use Codex to implement repetitive code paths, Claude Code to inspect unfamiliar repos, and AI tools to draft tests and refactors.
`;

    const prompt = getSystemPrompt('interview', context, false, {
        verbosity: 'balanced',
        codeDetailLevel: 'complete',
        includeExamples: true,
    });

    assert.match(prompt, /Answer the user's actual question directly before giving any background/);
    assert.match(prompt, /Question intent > Relevant context only > Formatting/);
    assert.match(prompt, /## Tools\/Tech/);
    assert.match(prompt, /Codex, Claude Code, GitHub Copilot/);
    assert.doesNotMatch(prompt, /This is WHO YOU ARE/);
});

test('behavioral interview prompt keeps candidate voice and STAR guidance', () => {
    const prompt = getSystemPrompt('interview', 'Projects: Led a migration project.', false, {
        verbosity: 'balanced',
        codeDetailLevel: 'complete',
        includeExamples: true,
    });

    assert.match(prompt, /Provide the exact words the candidate should say in first person/);
    assert.match(prompt, /use STAR only when the question clearly asks for an experience/i);
});

test('sparse context does not hallucinate named tools', () => {
    const context = 'Background: Engineer with product experience.';
    const parsed = parseUserContext(context);
    const contextBlock = formatContextBlock(parsed);
    const prompt = getSystemPrompt('interview', context, false, {
        verbosity: 'balanced',
        codeDetailLevel: 'complete',
        includeExamples: true,
    });

    assert.deepEqual(parsed.buckets['Tools/Tech'], []);
    assert.doesNotMatch(contextBlock, /## Tools\/Tech/);
    assert.match(prompt, /If the context does not support a specific claim, stay general instead of inventing details/);
    assert.match(prompt, /## Background/);
});

test('detailed verbosity still preserves the direct-answer-first rule', () => {
    const prompt = getSystemPrompt('meeting', 'Workflow: I summarize blockers directly.', false, {
        verbosity: 'detailed',
        includeExamples: true,
    });

    assert.match(prompt, /Lead with the direct answer before expanding/i);
    assert.match(prompt, /Start with the answer, status, recommendation, or decision/i);
});

test('prompt assembly is stable between repeated calls for init and refresh paths', () => {
    const input = {
        profile: 'interview',
        customPrompt: 'Tools: Codex, Claude Code\nWorkflow: Use Codex for implementation and Claude Code for repo analysis.',
        googleSearchEnabled: true,
        options: {
            verbosity: 'balanced',
            codeDetailLevel: 'snippets',
            includeExamples: false,
        },
    };

    const initialPrompt = getSystemPrompt(input.profile, input.customPrompt, input.googleSearchEnabled, input.options);
    const refreshedPrompt = getSystemPrompt(input.profile, input.customPrompt, input.googleSearchEnabled, input.options);

    assert.equal(initialPrompt, refreshedPrompt);
});
