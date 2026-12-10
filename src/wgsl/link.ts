/**
 * WGSL has no import mechanism, so the shader side of the library is a table
 * of named modules with declared dependencies, and this linker concatenates the
 * ones a shader needs, dependencies first, each exactly once.
 */
import { WGSL_MODULES } from '../generated/wgsl-modules.ts';
import type { WgslModule } from '../generated/wgsl-modules.ts';

export type WgslModuleName = keyof typeof WGSL_MODULES;

const table: Record<string, WgslModule> = WGSL_MODULES;

/** Every module name, sorted. */
export function wgslModuleNames(): WgslModuleName[] {
  return Object.keys(WGSL_MODULES).sort() as WgslModuleName[];
}

/** One module's own source and direct dependencies. */
export function wgslModule(name: WgslModuleName): WgslModule {
  const m = table[name];
  if (!m) throw new Error(`meta-procedural: unknown WGSL module "${name}"`);
  return m;
}

/**
 * The WGSL source for the given modules and everything they require. Prepend
 * the result to your own shader code; every identifier it declares starts with
 * `mp_`, `Mp` or `MP_`.
 */
export function wgsl(...names: WgslModuleName[]): string {
  const done = new Set<string>();
  const parts: string[] = [];
  const visit = (name: string, trail: string[]): void => {
    if (done.has(name)) return;
    if (trail.includes(name)) throw new Error(`meta-procedural: cyclic WGSL dependency ${[...trail, name].join(' -> ')}`);
    const m = table[name];
    if (!m) throw new Error(`meta-procedural: unknown WGSL module "${name}"`);
    for (const r of m.requires) visit(r, [...trail, name]);
    done.add(name);
    parts.push(`// ---- meta-procedural: ${name} ----\n${m.source}`);
  };
  for (const name of names) visit(name, []);
  return parts.join('\n');
}
