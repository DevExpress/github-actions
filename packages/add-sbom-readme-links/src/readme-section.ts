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

// Replaces an existing SBOM section (up to the next heading of the same or a
// higher level) or appends one, so a README that already has it is not doubled.
export function setSbomReadmeSection(readme: string, section: string): string {
  const lines = readme.split('\n');
  const start = lines.findIndex((line) => line.trimEnd() === SBOM_README_HEADING);
  const next = start === -1 ? -1 : lines.findIndex((line, i) => i > start && /^#{1,2} /.test(line));
  const before = (start === -1 ? readme : lines.slice(0, start).join('\n')).replace(/\s*$/, '');
  const after = next === -1 ? '' : lines.slice(next).join('\n');
  return [before, section, after].filter(Boolean).join('\n\n').replace(/\s*$/, '\n');
}
