import { readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';

import { getSbomUrl, renderSbomReadmeSection, setSbomReadmeSection } from './readme-section';

const DEFAULT_README = 'README.md';

export interface Options {
  /** Directory that contains package.json; README paths are relative to it. */
  path: string;
  /** One "<package name>=<README path>" per line; empty for the package in package.json. */
  packages: string;
  /** Empty for the version in package.json. */
  version: string;
}

export interface UpdatedReadme {
  file: string;
  url: string;
}

interface PackageReadme {
  name: string;
  readme: string;
}

export function parsePackages(value: string): PackageReadme[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, readme, ...rest] = line.split('=').map((part) => part.trim());
      if (!name || !readme || rest.length > 0) {
        throw new Error(`Invalid packages line "${line}". Expected "<package name>=<README path>".`);
      }
      return { name, readme };
    });
}

function readManifestField(path: string, field: 'name' | 'version'): string {
  const file = join(path, 'package.json');
  const value: unknown = JSON.parse(readFileSync(file, 'utf8'))[field];
  if (typeof value !== 'string' || !value) {
    throw new Error(`No ${field} in ${file}`);
  }
  return value;
}

function assertUniqueReadmes(path: string, targets: PackageReadme[]): void {
  const owners = new Map<string, string>();
  for (const { name, readme } of targets) {
    const file = resolve(path, readme);
    const owner = owners.get(file);
    if (owner !== undefined) {
      throw new Error(`README "${readme}" of "${name}" is already listed for "${owner}"`);
    }
    owners.set(file, name);
  }
}

export function addSbomReadmeLinks({ path, packages, version }: Options): UpdatedReadme[] {
  const listed = parsePackages(packages);
  const targets = listed.length > 0
    ? listed
    : [{ name: readManifestField(path, 'name'), readme: DEFAULT_README }];
  assertUniqueReadmes(path, targets);
  const packageVersion = version || readManifestField(path, 'version');

  // Read every README before writing any, so a wrong path changes nothing.
  const updates = targets.map(({ name, readme }) => {
    const file = join(path, readme);
    const url = getSbomUrl(name, packageVersion);
    const content = setSbomReadmeSection(readFileSync(file, 'utf8'), renderSbomReadmeSection(url));
    return { file, url, content };
  });

  return updates.map(({ file, url, content }) => {
    writeFileSync(file, content);
    return { file, url };
  });
}
