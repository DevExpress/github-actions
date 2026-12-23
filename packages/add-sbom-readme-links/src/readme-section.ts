const SBOM_BASE_URL = 'https://sbom.devexpress.com/npm';

export const SBOM_README_HEADING = '## Software Bill of Materials (SBOM)';

export function getSbomUrl(packageName: string, version: string): string {
  return `${SBOM_BASE_URL}/${packageName.replace(/^@devexpress\//, '')}/${version}`;
}

export function renderSbomReadmeSection(url: string): string {
  return [
    SBOM_README_HEADING,
    '',
    `[Download the SBOM file for this package](${url})`,
    '',
    'Refer to the following help topic for additional information: [Software Bill of Materials (SBOM) for DevExpress .NET assemblies/NuGet packages, JavaScript, VCL and other redistributable artifacts](https://www.devexpress.com/go/DevExpress_Security_SBOM.aspx).',
    '',
    'See Also: [Information Security](https://www.devexpress.com/support/information-security.xml) | [Security - What You Need to Know](https://docs.devexpress.com/GeneralInformation/403365/security/security)',
  ].join('\n');
}

const ATX_HEADING = /^ {0,3}#{1,2}(?:\s|$)/;
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)\s*$/;

function blankFencedCode(lines: string[]): string[] {
  let fence = '';
  return lines.map((line) => {
    if (!fence) {
      fence = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/.exec(line)?.[1] ?? '';
      return fence ? '' : line;
    }
    const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1];
    if (closing?.startsWith(fence)) fence = '';
    return '';
  });
}

function findNextHeading(lines: string[], from: number): number {
  for (let i = from; i < lines.length; i++) {
    if (ATX_HEADING.test(lines[i])) return i;
    if (i > from && SETEXT_UNDERLINE.test(lines[i]) && lines[i - 1].trim()) {
      // The title is the whole paragraph above the underline.
      let title = i - 1;
      while (title > from && lines[title - 1].trim()) title--;
      return title;
    }
  }
  return -1;
}

// Replaces an existing SBOM section (up to the next heading of the same or a
// higher level) or appends one, so a README that already has it is not doubled.
export function setSbomReadmeSection(readme: string, section: string): string {
  const lines = readme.split('\n');
  const scanned = blankFencedCode(lines);
  const start = scanned.findIndex((line) => line.trimEnd() === SBOM_README_HEADING);
  const next = start === -1 ? -1 : findNextHeading(scanned, start + 1);
  const before = (start === -1 ? readme : lines.slice(0, start).join('\n')).replace(/\s*$/, '');
  const after = next === -1 ? '' : lines.slice(next).join('\n');
  return [before, section, after].filter(Boolean).join('\n\n').replace(/\s*$/, '\n');
}
