import { execFileSync } from "node:child_process";
import fs from "node:fs";

const MAX_TEXT_FILE_SIZE = 5 * 1024 * 1024;
const ENV_FILES = [".env", ".env.local", "backend/.env"];
const ALLOWED_EXAMPLES = new Set([".env.example", ".env.local.example", "backend/.env.example"]);

const providerPatterns = [
  ["Google API key", /AIza[0-9A-Za-z_-]{30,}/g],
  ["Google OAuth secret", /GOCSPX-[0-9A-Za-z_-]{20,}/g],
  ["AWS access key", /(?:AKIA|ASIA)[A-Z0-9]{16}/g],
  ["GitHub token", /(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/g],
  ["OpenAI or Anthropic key", /sk-(?:proj|ant|live|test)-[A-Za-z0-9_-]{20,}/g],
  ["Stripe secret", /sk_live_[A-Za-z0-9]{20,}/g],
  ["Slack token", /xox[baprs]-[A-Za-z0-9-]{20,}/g],
  ["Private key", /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g],
  ["JWT", /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g],
];

const placeholder = /^(?:your|replace|example|sample|dummy|placeholder|changeme|xxx|<|DB_)/i;
const secretName = /(?:API_KEY|SECRET|ACCESS_TOKEN|REFRESH_TOKEN|AUTH_TOKEN$|PASSWORD|PASSWD|PRIVATE_KEY|CREDENTIAL|SENTRY_DSN)/i;

function gitCandidateFiles() {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { encoding: "utf8" },
  ).split("\0").filter(Boolean);
}

function readText(file) {
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > MAX_TEXT_FILE_SIZE) return null;
  const content = fs.readFileSync(file);
  return content.includes(0) ? null : content.toString("utf8");
}

function localSecrets() {
  const values = [];
  for (const file of ENV_FILES) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const [, name, rawValue] = match;
      const value = rawValue.replace(/^['"]|['"]$/g, "").trim();
      const credentialUrl = /DATABASE_URL/i.test(name) && /:\/\/[^\s/:]+:[^\s/@]+@/.test(value);
      if ((!secretName.test(name) && !credentialUrl) || value.length < 8 || placeholder.test(value)) continue;
      values.push({ name, value, source: file });
    }
  }
  return values;
}

const files = gitCandidateFiles();
const exactSecrets = localSecrets();
const findings = [];

for (const file of files) {
  if ((/(^|\/)\.env(?:\.|$)/.test(file) && !ALLOWED_EXAMPLES.has(file)) ||
      /(?:credentials|service-account).*\.json$/i.test(file) ||
      /\.(?:pem|key|p12|pfx|jks)$/i.test(file)) {
    findings.push({ file, line: 1, kind: "Sensitive filename is not ignored" });
  }

  let text;
  try { text = readText(file); } catch { continue; }
  if (text === null) continue;

  for (const [kind, pattern] of providerPatterns) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text))) {
      const line = text.slice(0, match.index).split(/\r?\n/).length;
      findings.push({ file, line, kind });
    }
  }

  for (const secret of exactSecrets) {
    if (text.includes(secret.value)) {
      findings.push({ file, line: 1, kind: `${secret.name} from ${secret.source} is copied into this file` });
    }
  }
}

const unique = [...new Map(findings.map((item) => [`${item.file}:${item.line}:${item.kind}`, item])).values()];
console.log(`Scanned ${files.length} Git candidate files and compared ${exactSecrets.length} local secret values.`);
if (unique.length === 0) {
  console.log("No secrets detected in files eligible for commit.");
  process.exit(0);
}

for (const finding of unique) {
  console.error(`${finding.kind}: ${finding.file}:${finding.line}`);
}
process.exit(1);
