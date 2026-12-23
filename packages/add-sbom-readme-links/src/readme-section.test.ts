import { describe, expect, test } from 'vitest';
import {
  getSbomUrl,
  renderSbomReadmeSection,
  SBOM_README_HEADING,
  setSbomReadmeSection,
} from './readme-section';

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

  test.each([
    ['an indented heading', '   ## Support\n\nHelp.\n'],
    ['a heading underlined with dashes', 'Support\n-------\n\nHelp.\n'],
    ['a heading underlined with equals signs', 'Support\n=======\n\nHelp.\n'],
    ['an underlined heading of several lines', 'Support\nand help\n---\n\nHelp.\n'],
  ])('keeps %s after the replaced section', (_, rest) => {
    const readme = `# Title\n\n${renderSbomReadmeSection('https://old')}\n\n${rest}`;
    expect(setSbomReadmeSection(readme, section)).toBe(`# Title\n\n${section}\n\n${rest}`);
  });

  test('does not take a thematic break for a heading', () => {
    const readme = `# Title\n\n${renderSbomReadmeSection('https://old')}\n\n---\n\nOld.\n\n## Support\n`;
    expect(setSbomReadmeSection(readme, section)).toBe(`# Title\n\n${section}\n\n## Support\n`);
  });

  test.each([
    ['backticks', '```bash\n# install\nnpm i\n```'],
    ['tildes', '~~~\n# install\n~~~'],
    ['a longer fence around a shorter one', '````md\n```\n# install\n```\n## Usage\n````'],
    ['a fence line with an info string inside', '```\n```bash\n# install\n```'],
  ])('replaces a section with fenced code as a whole: %s', (_, code) => {
    const readme = `# Title\n\n${renderSbomReadmeSection('https://old')}\n\n${code}\n\n## Support\n`;
    expect(setSbomReadmeSection(readme, section)).toBe(`# Title\n\n${section}\n\n## Support\n`);
  });

  test('does not take an SBOM heading in fenced code for the section', () => {
    const readme = `# Title\n\n\`\`\`md\n${SBOM_README_HEADING}\n\`\`\`\n\nText.\n`;
    expect(setSbomReadmeSection(readme, section)).toBe(`${readme}\n${section}\n`);
  });

  test('replaces the real section after one shown in fenced code', () => {
    const sample = `# Title\n\n\`\`\`md\n${SBOM_README_HEADING}\n\`\`\``;
    const readme = `${sample}\n\n${renderSbomReadmeSection('https://old')}\n`;
    expect(setSbomReadmeSection(readme, section)).toBe(`${sample}\n\n${section}\n`);
  });

  test('is idempotent', () => {
    const once = setSbomReadmeSection('# Title\n\nText.\n', section);
    expect(setSbomReadmeSection(once, section)).toBe(once);
  });
});
