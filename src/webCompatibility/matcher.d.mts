import type { CompatibilityResult, CompatibilityRule } from './rules';

export function createCompatibilityMatcher(rules: CompatibilityRule[]): (raw: string) => CompatibilityResult;
