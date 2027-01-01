import { withoutRemovedVariables } from "../../shared/subprocess-env.ts";

// Claude Code checks each part of a name and also checks the ends of
// compound names such as SYSTEM_ACCESSTOKEN.
const SECRET_WORDS = new Set([
  "KEY",
  "KEYS",
  "AUTH",
  "COOKIE",
  "PAT",
  "DSN",
  "WEBHOOK",
  "CREDENTIAL",
  "CREDENTIALS",
  "CREDS",
  "APIKEY",
  "ACCESSKEY",
  "SECRETKEY",
  "ACCOUNTKEY",
  "PRIVATEKEY",
  "AUTHKEY",
  "SSHKEY",
  "SIGNINGKEY",
  "MASTERKEY",
  "DEPLOYKEY",
  "ENCRYPTIONKEY",
  "SSHPASS",
  "SECRETS",
  "PASSWORDS",
]);
const SECRET_SUFFIX = /(?:_(?:PWD|PASS|JWT)|TOKEN|SECRET|PASSWORD|PASSWD|PASSPHRASE)(?=$|[_0-9])/;

function secretName(name: string): boolean {
  return (
    SECRET_SUFFIX.test(name) ||
    name.split("_").some((part) => SECRET_WORDS.has(part.split(/\d/, 1).join("")))
  );
}

const GITHUB_TOKEN_PATTERN = /^(?:GH|GITHUB)(?:_ENTERPRISE)?_TOKEN$/;
const KEEP = /^(?:(?:HTTP|HTTPS|ALL|NO)_PROXY|GIT_CONFIG_(?:COUNT|KEY_\d+|VALUE_\d+))$/;
const REGISTRY =
  /^(?:PIP_(?:EXTRA_INDEX_URL|INDEX_URL|FIND_LINKS)|UV_(?:INDEX|DEFAULT_INDEX|EXTRA_INDEX_URL|INDEX_URL|FIND_LINKS)|(?:NPM_CONFIG|YARN|BUN_CONFIG)_REGISTRY|TWINE_REPOSITORY_URL|FLIT_INDEX_URL)$/;
const PRIVATE_VALUES = [
  /:\/\/[^\s:]*:[^\s@]*@/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /^\s*x-api-key\s*:/i,
  /(?:^|[?&\s])\w*(?:token|password|secret|api_?key|access_?key)\s*=/i,
];

const CREDENTIAL_SETTINGS = new Set([
  "AWS_CONFIG_FILE",
  "AWS_SHARED_CREDENTIALS_FILE",
  "AZURE_CLIENT_CERTIFICATE_PATH",
  "AZURE_CONFIG_DIR",
  "CARGO_HOME",
  "CLAUDE_CONFIG_DIR",
  "COMPOSER_HOME",
  "DOCKER_CONFIG",
  "FLIT_USERNAME",
  "GH_CONFIG_DIR",
  "GIT_ASKPASS",
  "GIT_CONFIG_GLOBAL",
  "GIT_CONFIG_SYSTEM",
  "GRADLE_USER_HOME",
  "HATCH_INDEX_USER",
  "HELM_CONFIG_HOME",
  "KUBECONFIG",
  "MATCH_GIT_BASIC_AUTHORIZATION",
  "NETRC",
  "NPM_CONFIG_PREFIX",
  "NPM_CONFIG_USERCONFIG",
  "PIP_CONFIG_FILE",
  "SSH_AGENT_PID",
  "SSH_ASKPASS",
  "SSH_AUTH_SOCK",
  "TWINE_USERNAME",
  "UV_PUBLISH_USERNAME",
  "XDG_CACHE_HOME",
  "XDG_CONFIG_DIRS",
  "XDG_CONFIG_HOME",
]);

function credential(name: string, text: string): boolean {
  return (
    CREDENTIAL_SETTINGS.has(name) ||
    /^(?:INPUT_)?(?:POETRY_HTTP_BASIC_|CONAN_LOGIN_USERNAME_)/.test(name) ||
    (secretName(name) && !GITHUB_TOKEN_PATTERN.test(name)) ||
    PRIVATE_VALUES.some((pattern) => pattern.test(text))
  );
}

/** Returns the variables that the hook inherits before Pi adds plugin options. */
export function inheritedHookEnv(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform,
): NodeJS.ProcessEnv {
  const inherited = withoutRemovedVariables(env, platform);
  const scrub = /^(?:1|true)$/i.test(env.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB ?? "");
  for (const [key, text] of Object.entries(inherited)) {
    const name = key.toUpperCase();

    if ((platform === "win32" ? name : key) === "ANTHROPIC_OAUTH_TOKEN") {
      Reflect.deleteProperty(inherited, key);
      continue;
    }

    if (!scrub || text === undefined || KEEP.test(name)) {
      continue;
    }

    const cleaned = REGISTRY.test(name) ? text.replaceAll(/:\/\/[^\s/@]+@/g, "://") : text;
    if (credential(name, cleaned)) {
      Reflect.deleteProperty(inherited, key);
    } else {
      inherited[key] = cleaned;
    }
  }

  return inherited;
}
