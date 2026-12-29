import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await (await import('node:fs/promises')).readFile(`${here}/config.json`, 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set. Skipping live GitHub data fetch; the renderer will use clearly labelled sample data.');
  process.exit(0);
}

const query = `query ProfileData($login: String!) {
  user(login: $login) {
    login name followers { totalCount }
    contributionsCollection {
      totalCommitContributions restrictedContributionsCount
      totalPullRequestContributions totalIssueContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount nodes { name url description stargazerCount forkCount primaryLanguage { name color }
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } }
        defaultBranchRef { target { ... on Commit { history(first: 5) { nodes { oid messageHeadline committedDate } } } } }
      }
    }
    pullRequests(first: 100, states: [OPEN, CLOSED, MERGED]) { totalCount }
    issues(first: 100, states: [OPEN, CLOSED]) { totalCount }
  }
}`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query, variables: { login: config.githubUsername } })
});
if (!response.ok) throw new Error(`GitHub GraphQL returned ${response.status}: ${await response.text()}`);
const payload = await response.json();
if (payload.errors?.length) throw new Error(payload.errors.map(e => e.message).join('\n'));
const user = payload.data?.user;
if (!user) throw new Error(`GitHub user ${config.githubUsername} was not found or is inaccessible.`);

const repos = user.repositories.nodes;
const languageBytes = {};
for (const repo of repos) for (const edge of repo.languages.edges) {
  languageBytes[edge.node.name] = (languageBytes[edge.node.name] || 0) + edge.size;
}
const languages = Object.entries(languageBytes).sort((a,b) => b[1]-a[1]).map(([name, bytes]) => ({ name, bytes, percent: 0 }));
const totalBytes = languages.reduce((sum, item) => sum + item.bytes, 0) || 1;
for (const language of languages) language.percent = Math.round(language.bytes / totalBytes * 1000) / 10;
const commits = repos.flatMap(repo => (repo.defaultBranchRef?.target?.history?.nodes || []).map(c => ({ ...c, repository: repo.name }))).sort((a,b) => b.committedDate.localeCompare(a.committedDate)).slice(0, 20);
const data = {
  source: 'github', fetchedAt: new Date().toISOString(),
  profile: { login: user.login, name: user.name, followers: user.followers.totalCount },
  stats: {
    commits: user.contributionsCollection.totalCommitContributions + user.contributionsCollection.restrictedContributionsCount,
    prs: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    stars: repos.reduce((sum, repo) => sum + repo.stargazerCount, 0),
    repos: user.repositories.totalCount
  },
  calendar: user.contributionsCollection.contributionCalendar,
  languages, repos: repos.map(r => ({ name: r.name, url: r.url, description: r.description, stars: r.stargazerCount, language: r.primaryLanguage?.name || 'Other' })),
  commits
};
const out = `${here}/data/github.json`;
await mkdir(dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(data, null, 2));
console.log(`Saved live GitHub data to ${out}`);
