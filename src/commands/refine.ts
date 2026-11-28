import { join } from 'path';
import { existsSync, readFileSync } from 'fs';
import chalk from 'chalk';
import inquirer from 'inquirer';
import { isDeepStrictEqual } from 'util';
import * as yaml from 'js-yaml';
import { yamlScalar } from '../core/templateEngine';
import { keepReport, SpecGenerator } from '../utils/specGenerator';
import { writeError, writeInside } from '../utils/specPaths';
import { projectIdes } from '../utils/specBackfiller';
import { Logger, terminalText } from '../utils/logger';

export interface RefineOptions {
  dir: string;
  specsName: string;
  prompts: boolean;
  update: boolean;
}

/** Holds before/after content for a single file change. */
interface PendingChange {
  /** Project-relative, `/`-joined, starting with the specs folder's name (BL-130). */
  rel: string;
  label: string;
  before: string;
  after: string;
}

export async function refineCommand(description: string | undefined, options: RefineOptions) {
  const logger = new Logger();

  try {
    logger.info('📝 Refining project specifications...');

    // Get description if not provided
    let projectDescription = description;
    if (!projectDescription && options.prompts) {
      const response = await inquirer.prompt([{
        type: 'input',
        name: 'description',
        message: 'Describe what you want to build:',
        validate: (input: string) => input.length > 0 || 'Description is required'
      }]);
      projectDescription = response.description;
    }

    if (!projectDescription) {
      logger.error('❌ No description provided. Use --help for usage information.');
      process.exit(1);
    }

    // Find .specs directory
    const specsDir = join(options.dir, options.specsName);
    if (!existsSync(specsDir)) {
      logger.error(`❌ Specs directory not found: ${specsDir}`);
      logger.info('💡 Run "specpilot init" first to create the project structure.');
      process.exit(1);
    }

    // Read existing project.yaml to get current context
    const projectYamlPath = join(specsDir, 'project', 'project.yaml');
    if (!existsSync(projectYamlPath)) {
      logger.error('❌ project.yaml not found. Please ensure this is a valid SDD project.');
      process.exit(1);
    }

    const projectYaml = readFileSync(projectYamlPath, 'utf-8');
    const projectName = extractProjectName(projectYaml);
    const language = extractLanguage(projectYaml);
    const framework = extractFramework(projectYaml);

    logger.info(`🔍 Found project: ${projectName} (${language}${framework ? ` + ${framework}` : ''})`);

    // ── Collect pending changes (without writing yet) ────────────
    const pendingChanges: PendingChange[] = [];

    const requirementsPath = join(specsDir, 'project', 'requirements.md');
    if (existsSync(requirementsPath)) {
      const before = readFileSync(requirementsPath, 'utf-8');
      const after = updateRequirementsWithDescription(before, projectDescription, options.update);
      if (after !== before) {
        pendingChanges.push({ rel: `${options.specsName}/project/requirements.md`, label: 'requirements.md', before, after });
      }
    }

    const contextPath = join(specsDir, 'development', 'context.md');
    if (existsSync(contextPath)) {
      const before = readFileSync(contextPath, 'utf-8');
      const after = updateContextWithSpecification(before, projectDescription);
      if (after !== before) {
        pendingChanges.push({ rel: `${options.specsName}/development/context.md`, label: 'context.md', before, after });
      }
    }

    const promptsPath = join(specsDir, 'development', 'prompts.md');
    if (existsSync(promptsPath)) {
      const before = readFileSync(promptsPath, 'utf-8');
      const after = updatePromptsLog(before, projectDescription);
      if (after !== before) {
        pendingChanges.push({ rel: `${options.specsName}/development/prompts.md`, label: 'prompts.md', before, after });
      }
    }

    // --update: the project's description in project.yaml follows the new overview (BL-201)
    if (options.update) {
      const after = updateProjectYamlDescription(projectYaml, projectDescription);
      if (after === null) {
        logger.warn('⚠ project.yaml has no description line SpecPilot can replace, so it was left as it is.');
      } else if (after !== projectYaml) {
        pendingChanges.push({ rel: `${options.specsName}/project/project.yaml`, label: 'project.yaml', before: projectYaml, after });
      }
    }

    if (pendingChanges.length === 0) {
      logger.info('ℹ️  No changes detected — spec files are already up to date.');
      return;
    }

    // No edit is written through a link (BL-130): all of them are checked before the preview, so a refusal writes nothing.
    for (const change of pendingChanges) {
      const error = writeError(options.dir, change.rel);
      if (error) throw new Error(error);
    }

    // ── Show diff preview ────────────────────────────────────────
    console.log('');
    logger.info('📋 Proposed changes:');
    console.log('');

    for (const change of pendingChanges) {
      console.log(chalk.cyan(`── ${change.label} ──`));
      printSimpleDiff(change.before, change.after);
      console.log('');
    }

    // ── Ask for confirmation (unless --no-prompts) ───────────────
    if (options.prompts) {
      const { confirmed } = await inquirer.prompt([{
        type: 'confirm',
        name: 'confirmed',
        message: `Apply changes to ${pendingChanges.length} file(s)?`,
        default: true,
      }]);
      if (!confirmed) {
        logger.info('❌ Aborted — no files were modified.');
        return;
      }
    }

    // ── Apply changes ────────────────────────────────────────────
    for (const change of pendingChanges) {
      writeInside(options.dir, change.rel, change.after);
      logger.success(`✅ Updated ${change.label}`);
    }

    // --update: create the missing files, keep every existing one (BL-198)
    if (options.update) {
      logger.info('🔄 Creating missing spec and IDE files...');

      const specGenerator = new SpecGenerator();
      // The recorded IDEs (REQ-002.A.13): files for the first; none recorded → vscode. project.yaml is kept (BL-198).
      const ides = projectIdes(options.dir, options.specsName) ?? undefined;

      const result = await specGenerator.generateSpecs({
        projectName: projectName || 'updated-project',
        language: language || 'typescript',
        framework: framework,
        targetDir: options.dir,
        specsName: options.specsName,
        description: projectDescription,
        ide: ides?.[0],
        ides,
        keepSpecs: true,
      });

      logger.success('✅ Missing spec and IDE files created; existing files kept');
      keepReport(result).forEach(line => logger.info(line));
    }

    logger.success(`🎯 Specifications refined successfully!`);
    logger.info(`📁 Specs location: ${specsDir}`);
    logger.info(`📋 Description: "${projectDescription}"`);

    // Show next steps with logo
    const nextStepsContent = [
      chalk.blue.bold('Specifications Refined'),
      '',
      chalk.green('✅ Successfully refined project specifications'),
      chalk.white(`📁 Location: ${specsDir}`),
      chalk.white(`📋 Description: "${projectDescription}"`),
      '',
      chalk.cyan('📖 Next steps:'),
      chalk.white(`  # Review updated specifications in ${options.specsName}/`),
      chalk.white('  specpilot validate  # Validate your specifications'),
      chalk.white('  # Continue development based on the updated requirements')
    ];

    logger.displayWithLogo(nextStepsContent);

  } catch (error) {
    logger.error(`❌ Failed to refine specifications: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exit(1);
  }
}

function extractProjectName(yamlContent: string): string | undefined {
  const match = yamlContent.match(/name:\s*(.+)/);
  return match ? match[1].trim() : undefined;
}

function extractLanguage(yamlContent: string): string | undefined {
  const match = yamlContent.match(/language:\s*(.+)/);
  return match ? match[1].trim() : undefined;
}

function extractFramework(yamlContent: string): string | undefined {
  const match = yamlContent.match(/framework:\s*(.+)/);
  return match ? match[1].trim() : undefined;
}

/**
 * `content` with its top-level `description:` line (and the indented lines of a multi-line value) set to `description`,
 * quoted by `yamlScalar()`; every other byte kept, the line's own ending included. Unchanged when the description is
 * already that. Null when there is no such line, the file does not parse, or the result does not read back with only
 * `description` changed.
 */
function updateProjectYamlDescription(content: string, description: string): string | null {
  let before: unknown;
  try {
    before = yaml.load(content);
  } catch {
    return null;
  }
  if (!before || typeof before !== 'object' || Array.isArray(before)) return null;
  const doc = before as Record<string, unknown>;
  if (doc.description === description) return content;
  const line = /^description:.*(?:\r?\n[ \t]+.*)*/m;
  if (!line.test(content)) return null;
  const after = content.replace(line, () => `description: ${yamlScalar(description)}`);
  try {
    const read = yaml.load(after) as Record<string, unknown>;
    if (read?.description !== description || !isDeepStrictEqual({ ...read, description: doc.description }, doc)) return null;
  } catch {
    return null;
  }
  return after;
}

function updateRequirementsWithDescription(currentContent: string, description: string, replace: boolean = false): string {
  const descriptionSection = `## Project Overview
${description}

## Functional Requirements
`;

  if (replace || !currentContent.includes('## Project Overview')) {
    // Replace or add the project overview section
    const lines = currentContent.split('\n');
    const overviewIndex = lines.findIndex(line => line.includes('## Project Overview'));

    if (overviewIndex !== -1) {
      // Find the end of the overview section
      let endIndex = overviewIndex + 1;
      while (endIndex < lines.length && !lines[endIndex].startsWith('## ')) {
        endIndex++;
      }
      // Replace the overview section
      lines.splice(overviewIndex, endIndex - overviewIndex, ...descriptionSection.split('\n'));
    } else {
      // Add after title
      const titleIndex = lines.findIndex(line => line.startsWith('# '));
      if (titleIndex !== -1) {
        lines.splice(titleIndex + 1, 0, '', descriptionSection);
      }
    }

    return lines.join('\n');
  } else {
    // Append to existing overview
    return currentContent.replace(
      /(## Project Overview[\s\S]*?)(\n## |\n*$)/,
      `$1\n\n### Additional Context\n${description}$2`
    );
  }
}

function updateContextWithSpecification(currentContent: string, description: string): string {
  const specEntry = `### Latest Specification Update
**Date**: ${new Date().toISOString().split('T')[0]}
**Description**: ${description}
**Source**: specpilot refine command

`;

  // Add to the Project Memory section
  if (currentContent.includes('## Project Memory')) {
    return currentContent.replace(
      /(## Project Memory[\s\S]*?)(\n## |\n*$)/,
      `$1\n${specEntry}$2`
    );
  } else {
    // Add new section
    return currentContent + '\n\n## Project Memory\n' + specEntry;
  }
}

function updatePromptsLog(currentContent: string, description: string): string {
  const promptEntry = `### Specification Update (${new Date().toISOString().split('T')[0]})

#### Prompt: Project Specification
**Prompt**: "${description}"

**Context**: User provided specification description via specpilot refine command

**Response**: 
- Updated requirements.md with project description
- Updated context.md with specification details
- Logged interaction in prompts.md

**Files Modified**: requirements.md, context.md, prompts.md

**Next Actions**: Review and validate updated specifications

---

`;

  // Add to the Latest Entries section
  if (currentContent.includes('## Latest Entries')) {
    return currentContent.replace(
      /(## Latest Entries[\s\S]*?)(\n## |\n*$)/,
      `$1\n${promptEntry}$2`
    );
  } else {
    // Add after Overview
    return currentContent.replace(
      /(## Overview[\s\S]*?)(\n## |\n*$)/,
      `$1\n\n## Latest Entries\n${promptEntry}$2`
    );
  }
}

/**
 * Print a simple line-level diff between two strings.
 * Added lines are green with "+", removed lines are red with "−".
 * Only changed regions (with 2 lines of context) are shown.
 */
function printSimpleDiff(before: string, after: string): void {
  const oldLines = before.split('\n');
  const newLines = after.split('\n');
  const maxLen = Math.max(oldLines.length, newLines.length);
  const CONTEXT = 2;

  // Find which line indices have changes
  const changedIndices = new Set<number>();
  for (let i = 0; i < maxLen; i++) {
    if (oldLines[i] !== newLines[i]) {
      changedIndices.add(i);
    }
  }

  if (changedIndices.size === 0) return;

  // Expand to include context lines
  const visibleIndices = new Set<number>();
  for (const idx of changedIndices) {
    for (let c = idx - CONTEXT; c <= idx + CONTEXT; c++) {
      if (c >= 0 && c < maxLen) visibleIndices.add(c);
    }
  }

  const sortedIndices = [...visibleIndices].sort((a, b) => a - b);
  let lastPrinted = -2;

  for (const i of sortedIndices) {
    if (i > lastPrinted + 1) {
      console.log(chalk.gray('  ...'));
    }
    lastPrinted = i;

    const ol = oldLines[i];
    const nl = newLines[i];

    if (ol === nl) {
      // Context line — unchanged
      console.log(chalk.gray(`  ${terminalText(ol ?? '')}`));
    } else {
      if (ol !== undefined) {
        console.log(chalk.red(`- ${terminalText(ol)}`));
      }
      if (nl !== undefined) {
        console.log(chalk.green(`+ ${terminalText(nl)}`));
      }
    }
  }
}