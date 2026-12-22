import { describe, expect, test } from 'vitest';
import { getSbomUrl, renderSbomReadmeSection, setSbomReadmeSection } from './readme-section';

const section = renderSbomReadmeSection('https://sbom.devexpress.com/npm/devextreme/26.2.3');

describe('getSbomUrl', () => {
  test('builds the URL from the unscoped package name and the version', () => {
    expect(getSbomUrl('devextreme-quill', '1.8.0')).toBe(
      'https://sbom.devexpress.com/npm/devextreme-quill/1.8.0',
    );
    expect(getSbomUrl('@devexpress/devextreme-vue', '26.2.3')).toBe(
      'https://sbom.devexpress.com/npm/devextreme-vue/26.2.3',
    );
  });
});

describe('setSbomReadmeSection', () => {
  test('appends the section after one blank line, ending with a newline', () => {
    expect(setSbomReadmeSection('# Title\n\nText.', section)).toBe(
      `# Title\n\nText.\n\n${section}\n`,
    );
    expect(setSbomReadmeSection('# Title\n\nText.\n\n\n', section)).toBe(
      `# Title\n\nText.\n\n${section}\n`,
    );
  });

  test('replaces an existing section at the end', () => {
    const readme = `# Title\n\nText.\n\n${renderSbomReadmeSection('https://old')}\n`;
    expect(setSbomReadmeSection(readme, section)).toBe(`# Title\n\nText.\n\n${section}\n`);
  });

  test('replaces an existing section in the middle, keeping the headings after it', () => {
    const readme = `# Title\n\n${renderSbomReadmeSection('https://old')}\n### Detail\n\nOld.\n\n## Support\n\nHelp.\n`;
    expect(setSbomReadmeSection(readme, section)).toBe(
      `# Title\n\n${section}\n\n## Support\n\nHelp.\n`,
    );
  });

  test('is idempotent', () => {
    const once = setSbomReadmeSection('# Title\n\nText.\n', section);
    expect(setSbomReadmeSection(once, section)).toBe(once);
  });
});
