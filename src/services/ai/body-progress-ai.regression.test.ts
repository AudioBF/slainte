import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildMealPlanPrompt } from './prompts/meal-plan.prompt';

const FORBIDDEN = [
  'heightCm',
  'targetWeightKg',
  'targetDirection',
  'waistCm',
  'chestCm',
  'hipsCm',
  'armCm',
  'thighCm',
  'bodyProgress',
  'startingWeight',
  'currentWeightKg',
  'weightKg',
];

const AI_FILES = [
  'generate-meal-plan.ts',
  'generate-recipe.ts',
  'analyze-meal-photo.ts',
  'prompts/meal-plan.prompt.ts',
  'prompts/shopping-list.prompt.ts',
  'prompts/analyze-meal.prompt.ts',
  'edge-client.ts',
];

describe('IA — dados corporais não entram no Gemini', () => {
  it('prompts e geradores não mencionam campos de evolução corporal', () => {
    const dir = path.join(process.cwd(), 'src/services/ai');
    for (const rel of AI_FILES) {
      const src = readFileSync(path.join(dir, rel), 'utf8');
      for (const token of FORBIDDEN) {
        expect(src, `${rel} contém ${token}`).not.toContain(token);
      }
    }
  });

  it('prompt V1 só interpola goal, restrictions e dailyGoals', () => {
    const prompt = buildMealPlanPrompt({
      goal: 'maintain',
      restrictions: 'sem amendoim',
      dailyGoals: { calories: 2100, protein: 140, carbs: 239, fat: 65 },
    });
    expect(prompt).toContain('manutenção de peso');
    expect(prompt).toContain('sem amendoim');
    expect(prompt.toLowerCase()).not.toContain('cintura');
    expect(prompt.toLowerCase()).not.toContain('altura');
    expect(prompt).not.toContain('kg corporal');
  });
});
