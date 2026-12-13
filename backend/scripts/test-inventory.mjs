import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(backendRoot, '..');

const requirementMapPath = path.join(backendRoot, 'tests', 'requirement-map.json');
const vitestResultsPath = path.join(backendRoot, '.vitest-results.json');
const reportOutputPath = path.join(repoRoot, 'test-inventory.md');
const vitestBinPath = path.join(backendRoot, 'node_modules', 'vitest', 'vitest.mjs');

const reportOnly = process.argv.includes('--report-only');

function normalizeRelPath(filePath) {
  return String(filePath).replace(/\\/g, '/').replace(/^\.\//, '').trim();
}

function makeTestKey(file, fullName) {
  return `${normalizeRelPath(file)}::${String(fullName).trim()}`;
}

function formatMappedTestLabel(entry) {
  return `\`${normalizeRelPath(entry.file)}\` -> \`${entry.fullName}\``;
}

function escapeCell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function loadRequirementMap(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('requirement-map.json must contain a JSON array');
  }
  return parsed;
}

function loadVitestResults(filePath) {
  if (!fs.existsSync(filePath)) {
    return {
      ok: false,
      reason: `Vitest JSON output file was not found at ${normalizeRelPath(path.relative(repoRoot, filePath))}.`,
      testsByKey: new Map(),
      suiteErrors: [],
      executedTests: [],
    };
  }

  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);

    if (!parsed || !Array.isArray(parsed.testResults)) {
      return {
        ok: false,
        reason: 'Vitest JSON output is missing a valid testResults array.',
        testsByKey: new Map(),
        suiteErrors: [],
        executedTests: [],
      };
    }

    const testsByKey = new Map();
    const suiteErrors = [];
    const executedTests = [];

    for (const suite of parsed.testResults) {
      const assertions = Array.isArray(suite.assertionResults)
        ? suite.assertionResults
        : [];
      const relativeFile = suite.name
        ? normalizeRelPath(path.relative(repoRoot, suite.name))
        : 'unknown';

      if (suite.status === 'failed' && assertions.length === 0) {
        suiteErrors.push(
          `${relativeFile}: ${suite.message || 'Suite failed before executing test cases'}`
        );
      }

      for (const assertion of assertions) {
        const fullName =
          typeof assertion.fullName === 'string' && assertion.fullName.trim().length > 0
            ? assertion.fullName.trim()
            : [...(assertion.ancestorTitles || []), assertion.title]
                .filter(Boolean)
                .join(' ')
                .trim();

        const key = makeTestKey(relativeFile, fullName);
        const record = {
          key,
          file: relativeFile,
          fullName,
          status: assertion.status || 'unknown',
          failureMessages: Array.isArray(assertion.failureMessages)
            ? assertion.failureMessages
            : [],
        };

        testsByKey.set(key, record);
        executedTests.push(record);
      }
    }

    return {
      ok: true,
      reason: null,
      testsByKey,
      suiteErrors,
      executedTests,
    };
  } catch (error) {
    return {
      ok: false,
      reason: `Failed to parse Vitest JSON output: ${error instanceof Error ? error.message : String(error)}`,
      testsByKey: new Map(),
      suiteErrors: [],
      executedTests: [],
    };
  }
}

function classifyRequirements(requirements, vitestData) {
  const mappedKeys = new Set();

  const rows = requirements.map((req) => {
    const rawMapped = Array.isArray(req.mappedTests) ? req.mappedTests : [];
    const mappedTests = rawMapped.map((entry) => ({
      file: normalizeRelPath(entry?.file ?? ''),
      fullName: String(entry?.fullName ?? '').trim(),
    }));

    const passed = [];
    const failed = [];
    const unverified = [];

    for (const entry of mappedTests) {
      if (!entry.file || !entry.fullName) {
        unverified.push({
          file: entry.file || 'missing-file',
          fullName: entry.fullName || 'missing-fullName',
          reason: 'Invalid requirement mapping entry (requires both file and fullName)',
        });
        continue;
      }

      const key = makeTestKey(entry.file, entry.fullName);
      mappedKeys.add(key);

      if (!vitestData.ok) {
        unverified.push({
          ...entry,
          reason: 'Missing or invalid Vitest JSON results',
        });
        continue;
      }

      const result = vitestData.testsByKey.get(key);
      if (!result) {
        unverified.push({
          ...entry,
          reason: 'Not found in executed Vitest results for the mapped file and title',
        });
      } else if (result.status === 'passed') {
        passed.push(result);
      } else if (result.status === 'failed') {
        failed.push(result);
      } else {
        unverified.push({
          ...entry,
          reason: `Vitest status: ${result.status}`,
        });
      }
    }

    let coverageStatus;
    if (mappedTests.length === 0) {
      coverageStatus = 'Missing Coverage';
    } else if (failed.length > 0 && unverified.length > 0) {
      coverageStatus = 'Failing & Unverified';
    } else if (failed.length > 0) {
      coverageStatus = passed.length > 0 ? 'Partial (Failing)' : 'Failing';
    } else if (unverified.length > 0) {
      coverageStatus = passed.length > 0 ? 'Partial (Unverified)' : 'Unverified';
    } else if (passed.length === mappedTests.length) {
      coverageStatus = 'Covered & Passing';
    } else {
      coverageStatus = 'Unverified';
    }

    return {
      ...req,
      mappedTests,
      passed,
      failed,
      unverified,
      coverageStatus,
    };
  });

  const unmappedExecuted = vitestData.executedTests.filter(
    (test) => !mappedKeys.has(test.key)
  );

  return { rows, unmappedExecuted };
}

function buildMarkdownReport({ requirements, vitestData, unmappedExecuted, testExitCode }) {
  const generatedAt = new Date().toISOString();
  const totalReqs = requirements.length;
  const coveredPassingCount = requirements.filter((r) => r.coverageStatus === 'Covered & Passing').length;
  const failingReqCount = requirements.filter((r) => r.failed.length > 0).length;
  const unverifiedReqCount = requirements.filter(
    (r) => r.failed.length === 0 && r.unverified.length > 0
  ).length;
  const missingCoverageCount = requirements.filter((r) => r.coverageStatus === 'Missing Coverage').length;

  const totalExecuted = vitestData.executedTests.length;
  const totalPassed = vitestData.executedTests.filter((t) => t.status === 'passed').length;
  const totalFailed = vitestData.executedTests.filter((t) => t.status === 'failed').length;
  const totalOther = totalExecuted - totalPassed - totalFailed;

  const lines = [];
  lines.push('# Test Inventory Report');
  lines.push('');
  lines.push(`- **Generated At (UTC):** \`${generatedAt}\``);
  lines.push(`- **Vitest Exit Code:** \`${testExitCode === null ? 'not-executed (--report-only)' : testExitCode}\``);
  lines.push(`- **Results Source Status:** ${vitestData.ok ? 'Valid Vitest JSON report' : `WARNING — ${vitestData.reason}`}`);
  lines.push('');

  if (!vitestData.ok || vitestData.suiteErrors.length > 0) {
    lines.push('> [!WARNING]');
    if (!vitestData.ok) {
      lines.push(`> ${vitestData.reason} Mapped tests could not be verified and are marked **Unverified**.`);
    }
    for (const suiteErr of vitestData.suiteErrors) {
      lines.push(`> Suite execution error: ${suiteErr}`);
    }
    lines.push('');
  }

  lines.push('## Summary');
  lines.push('');
  lines.push('| Metric | Count |');
  lines.push('| :--- | ---: |');
  lines.push(`| Total Assessment Requirements | ${totalReqs} |`);
  lines.push(`| Covered & Passing | ${coveredPassingCount} |`);
  lines.push(`| Failing / Partial Failing Requirements | ${failingReqCount} |`);
  lines.push(`| Unverified / Partial Unverified Requirements | ${unverifiedReqCount} |`);
  lines.push(`| Missing Coverage | ${missingCoverageCount} |`);
  lines.push(`| Executed Test Cases (Vitest) | ${totalExecuted} |`);
  lines.push(`| Passed Tests | ${totalPassed} |`);
  lines.push(`| Failed Tests | ${totalFailed} |`);
  lines.push(`| Skipped / Pending / Other | ${totalOther} |`);
  lines.push(`| Unmapped Executed Tests | ${unmappedExecuted.length} |`);
  lines.push('');

  lines.push('## Requirement Coverage Matrix');
  lines.push('');
  lines.push('| ID | Priority | Assessment Requirement | Expected Behavior | Status | Mapped | Passed | Failed | Unverified | Missing Coverage |');
  lines.push('| :--- | :---: | :--- | :--- | :--- | ---: | ---: | ---: | ---: | :---: |');

  for (const req of requirements) {
    const missingFlag = req.mappedTests.length === 0 ? 'Yes' : 'No';
    lines.push(
      `| ${escapeCell(req.id)} | ${escapeCell(req.priority)} | ${escapeCell(req.requirement)} | ${escapeCell(req.expectedBehavior)} | ${escapeCell(req.coverageStatus)} | ${req.mappedTests.length} | ${req.passed.length} | ${req.failed.length} | ${req.unverified.length} | ${missingFlag} |`
    );
  }
  lines.push('');

  lines.push('## Requirement Details');
  lines.push('');

  for (const req of requirements) {
    lines.push(`### ${req.id} — ${req.requirement} (${req.priority} · ${req.coverageStatus})`);
    lines.push('');
    lines.push(`- **Expected Behavior:** ${req.expectedBehavior}`);
    lines.push(`- **Mapped Test Cases (${req.mappedTests.length}):**`);
    if (req.mappedTests.length === 0) {
      lines.push('  - _None — Missing Coverage_');
    } else {
      for (const entry of req.mappedTests) {
        lines.push(`  - ${formatMappedTestLabel(entry)}`);
      }
    }
    lines.push(
      `- **Passed Tests (${req.passed.length}):** ${
        req.passed.length === 0 ? 'None' : req.passed.map((t) => formatMappedTestLabel(t)).join('; ')
      }`
    );
    lines.push(
      `- **Failed Tests (${req.failed.length}):** ${
        req.failed.length === 0 ? 'None' : req.failed.map((t) => formatMappedTestLabel(t)).join('; ')
      }`
    );
    if (req.failed.length > 0) {
      for (const fail of req.failed) {
        const snippet = (fail.failureMessages[0] || 'Test failed').split('\n')[0];
        lines.push(`  - Failure detail (${formatMappedTestLabel(fail)}): ${snippet}`);
      }
    }
    lines.push(
      `- **Unverified Tests (${req.unverified.length}):** ${
        req.unverified.length === 0
          ? 'None'
          : req.unverified.map((u) => `${formatMappedTestLabel(u)} (${u.reason})`).join('; ')
      }`
    );
    lines.push(`- **Missing Coverage:** ${req.mappedTests.length === 0 ? 'Yes — no mapped test cases yet' : 'No'}`);
    lines.push('');
  }

  lines.push('## Unmapped Executed Tests');
  lines.push('');
  if (unmappedExecuted.length === 0) {
    lines.push('None — every executed test case is explicitly mapped.');
  } else {
    for (const test of unmappedExecuted) {
      lines.push(`- ${formatMappedTestLabel(test)} (${test.status})`);
    }
  }
  lines.push('');

  return lines.join('\n');
}

function main() {
  let testExitCode = null;

  if (!reportOnly) {
    if (fs.existsSync(vitestResultsPath)) {
      fs.unlinkSync(vitestResultsPath);
    }

    const result = spawnSync(
      process.execPath,
      [vitestBinPath, 'run', '--reporter=default', '--reporter=json', '--outputFile', vitestResultsPath],
      { cwd: backendRoot, stdio: 'inherit' }
    );

    testExitCode = typeof result.status === 'number' ? result.status : 1;
  }

  const requirements = loadRequirementMap(requirementMapPath);
  const vitestData = loadVitestResults(vitestResultsPath);
  const { rows, unmappedExecuted } = classifyRequirements(requirements, vitestData);

  const markdown = buildMarkdownReport({
    requirements: rows,
    vitestData,
    unmappedExecuted,
    testExitCode,
  });

  fs.writeFileSync(reportOutputPath, markdown, 'utf8');

  if (!reportOnly && fs.existsSync(vitestResultsPath)) {
    fs.unlinkSync(vitestResultsPath);
  }

  console.log(`\nGenerated test inventory report at: ${normalizeRelPath(path.relative(repoRoot, reportOutputPath))}`);
  process.exit(testExitCode ?? 0);
}

main();
