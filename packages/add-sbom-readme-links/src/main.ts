import * as core from '@actions/core';

import { addSbomReadmeLinks } from './add-sbom-readme-links';

function run(): void {
  try {
    const updated = addSbomReadmeLinks({
      path: core.getInput('path') || '.',
      packages: core.getInput('packages'),
      version: core.getInput('version'),
    });

    for (const { file, url } of updated) {
      core.info(`${file}: ${url}`);
    }
  } catch (error) {
    core.setFailed(error instanceof Error ? error.message : String(error));
  }
}

run();
