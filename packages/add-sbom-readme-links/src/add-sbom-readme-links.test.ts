import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { addSbomReadmeLinks, parsePackages } from './add-sbom-readme-links';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'sbom-readme-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function write(file: string, content: string): void {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), content);
}

function read(file: string): string {
  return readFileSync(join(dir, file), 'utf8');
}

describe('parsePackages', () => {
  test('reads one package per line, ignoring blank lines and spaces', () => {
    expect(parsePackages('\n a=README.md \r\n@devexpress/b = packages/b/README.md\n\n')).toEqual([
      { name: 'a', readme: 'README.md' },
      { name: '@devexpress/b', readme: 'packages/b/README.md' },
    ]);
  });

  test.each(['a', 'a=', '=README.md', 'a=b=c'])('rejects "%s"', (line) => {
    expect(() => parsePackages(line)).toThrow(`Invalid packages line "${line}"`);
  });
});

describe('addSbomReadmeLinks', () => {
  test('updates README.md of the package in package.json by default', () => {
    write('package.json', JSON.stringify({ name: 'devextreme-quill', version: '1.8.0' }));
    write('README.md', '# Quill\n');

    const url = 'https://sbom.devexpress.com/npm/devextreme-quill/1.8.0';
    expect(addSbomReadmeLinks({ path: dir, packages: '', version: '' })).toEqual([
      { file: join(dir, 'README.md'), url },
    ]);
    expect(read('README.md')).toMatch(/^# Quill\n\n## Software Bill of Materials \(SBOM\)\n/);
    expect(read('README.md')).toContain(`(${url})`);
  });

  test('updates every listed package with the root version', () => {
    write('package.json', JSON.stringify({ name: 'monorepo', version: '26.2.3' }));
    write('README.md', '# DevExtreme\n');
    write('packages/react/README.md', '# React\n');

    addSbomReadmeLinks({
      path: dir,
      packages: 'devextreme=README.md\ndevextreme-react=packages/react/README.md',
      version: '',
    });

    expect(read('README.md')).toContain('/npm/devextreme/26.2.3)');
    expect(read('packages/react/README.md')).toContain('/npm/devextreme-react/26.2.3)');
  });

  test('prefers the given version to the one in package.json', () => {
    write('package.json', JSON.stringify({ name: 'a', version: '1.0.0' }));
    write('README.md', '# A\n');

    addSbomReadmeLinks({ path: dir, packages: '', version: '2.0.0' });

    expect(read('README.md')).toContain('/npm/a/2.0.0)');
  });

  test('changes nothing when one README is missing', () => {
    write('package.json', JSON.stringify({ version: '1.0.0' }));
    write('README.md', '# A\n');

    expect(() =>
      addSbomReadmeLinks({ path: dir, packages: 'a=README.md\nb=missing.md', version: '' }),
    ).toThrow('ENOENT');
    expect(read('README.md')).toBe('# A\n');
  });

  test.each(['README.md', './README.md', 'docs/../README.md'])(
    'changes nothing when README.md is listed again as "%s"',
    (duplicate) => {
      write('package.json', JSON.stringify({ version: '1.0.0' }));
      write('README.md', '# A\n');

      expect(() =>
        addSbomReadmeLinks({ path: dir, packages: `a=README.md\nb=${duplicate}`, version: '' }),
      ).toThrow(`README "${duplicate}" of "b" is already listed for "a"`);
      expect(read('README.md')).toBe('# A\n');
    },
  );

  test('fails when package.json has no version', () => {
    write('package.json', JSON.stringify({ name: 'a' }));
    write('README.md', '# A\n');

    expect(() => addSbomReadmeLinks({ path: dir, packages: '', version: '' })).toThrow(
      /No version in .*package\.json/,
    );
  });
});
