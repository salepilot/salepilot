import { CP_PERMISSIONS, CP_ROLES } from '@salepilot/auth-rbac';
import { describe, expect, it } from 'vitest';
import { loadContract } from '../../../http/contract/loader.js';
import { listOperations } from '../../../http/contract/operations.js';

describe('contrato del Control Plane y packages/auth-rbac', () => {
  const doc = loadContract();
  const enumOf = (name: string): unknown => {
    const schema: unknown = doc.components.schemas[name];
    return typeof schema === 'object' && schema !== null && 'enum' in schema ? schema.enum : undefined;
  };

  it('CpRole y CpPermission del contrato son los de auth-rbac', () => {
    expect(enumOf('CpRole')).toEqual([...CP_ROLES]);
    expect(enumOf('CpPermission')).toEqual([...CP_PERMISSIONS]);
  });

  it('toda operación /cp/* declara un permiso del catálogo, `public` o `session`', () => {
    const allowed = new Set<string>([...CP_PERMISSIONS, 'public', 'session']);
    const control = listOperations(doc).filter((operation) => operation.plane === 'control');
    expect(control.length).toBeGreaterThan(0);
    for (const operation of control) {
      expect(allowed.has(operation.cpPermission ?? '')).toBe(true);
      expect(operation.roles).toEqual([]);
    }
  });
});
