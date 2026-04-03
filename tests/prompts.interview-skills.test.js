const test = require('node:test');
const assert = require('node:assert/strict');

const { getSystemPrompt } = require('../src/utils/prompts');

test('interview skill injects frontend guidance', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'frontend',
    });

    assert.match(prompt, /Selected interview skill: Frontend Engineer \(frontend\)/);
    assert.match(prompt, /accessibility \(WCAG\), performance budgets, and resilient state management/i);
});

test('interview skill injects backend guidance', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'backend',
    });

    assert.match(prompt, /Selected interview skill: Backend Engineer \(backend\)/);
    assert.match(prompt, /SLOs, p95 latency, queueing, schema evolution, fault isolation/);
});

test('interview skill injects fullstack guidance', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'fullstack',
    });

    assert.match(prompt, /Selected interview skill: Fullstack Engineer \(fullstack\)/);
    assert.match(prompt, /contract-first APIs, integration boundaries, end-to-end tracing, release safety/);
});

test('interview skill injects software engineer guidance by default', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'software_engineer',
    });

    assert.match(prompt, /Selected interview skill: Software Engineer \(software_engineer\)/);
    assert.match(prompt, /decomposition, abstractions, complexity, observability, regression risk/);
});

test('interview skill injects ml guidance', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'ml',
    });

    assert.match(prompt, /Selected interview skill: Machine Learning Engineer \(ml\)/);
    assert.match(prompt, /precision\/recall, calibration, drift, serving pipeline, experiment tracking/);
});

test('unknown interview skill falls back to software engineer guidance', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'platform_engineer',
    });

    assert.match(prompt, /Selected interview skill: Software Engineer \(software_engineer\)/);
});

test('structured interview context fields are included when provided', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'frontend',
        interviewCompany: 'Vercel',
        interviewRoleTitle: 'Senior Frontend Engineer',
        interviewStage: 'Frontend Architecture Round',
        interviewFocusAreas: 'Accessibility, rendering performance',
        interviewExtraContext: 'Interviewer cares about bundle strategy',
    });

    assert.match(prompt, /# UPCOMING INTERVIEW CONTEXT/);
    assert.match(prompt, /Company: Vercel/);
    assert.match(prompt, /Role Title: Senior Frontend Engineer/);
    assert.match(prompt, /Interview Stage: Frontend Architecture Round/);
    assert.match(prompt, /Focus Areas: Accessibility, rendering performance/);
    assert.match(prompt, /Extra Notes: Interviewer cares about bundle strategy/);
});

test('structured interview context omits empty values and keeps meaningful entries', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'backend',
        interviewCompany: 'Acme',
        interviewRoleTitle: '',
        interviewStage: '',
        interviewFocusAreas: 'Reliability',
        interviewExtraContext: '',
    });

    assert.match(prompt, /Company: Acme/);
    assert.match(prompt, /Focus Areas: Reliability/);
    assert.doesNotMatch(prompt, /Role Title:/);
    assert.doesNotMatch(prompt, /Interview Stage:/);
    assert.doesNotMatch(prompt, /Extra Notes:/);
});

test('missing structured interview fields produce explicit no-context marker', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'software_engineer',
    });

    assert.match(prompt, /No structured upcoming interview details were supplied\./);
});

test('search-enabled interview prompt includes latest-practice search guidance', () => {
    const prompt = getSystemPrompt('interview', '', true, {
        interviewSkill: 'ml',
    });

    assert.match(prompt, /LATEST BEST-PRACTICE POLICY \(SEARCH ENABLED\)/);
    assert.match(prompt, /use Google Search before answering/i);
    assert.match(prompt, /official documentation, engineering blogs/i);
});

test('search-disabled interview prompt includes conservative latest-practice fallback', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'backend',
    });

    assert.match(prompt, /LATEST BEST-PRACTICE POLICY \(SEARCH DISABLED\)/);
    assert.match(prompt, /Do not claim real-time awareness/i);
    assert.match(prompt, /avoid fabricating fresh facts/i);
});

test('interview prompt includes natural spoken style section with selected skill label', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'frontend',
    });

    assert.match(prompt, /# NATURAL SPOKEN RESPONSE STYLE/);
    assert.match(prompt, /NATURAL SPOKEN RESPONSE STYLE \(FRONTEND ENGINEER\)/);
});

test('interview prompt enforces conversational spoken output over article formatting by default', () => {
    const prompt = getSystemPrompt('interview', '', false, {
        interviewSkill: 'software_engineer',
    });

    assert.match(prompt, /Do not use headings, section labels, or bullet lists in interview answers unless the user explicitly asks for structured formatting/);
    assert.match(prompt, /Default to short spoken flow \(2-5 sentences\) unless the user explicitly asks for depth/);
});
