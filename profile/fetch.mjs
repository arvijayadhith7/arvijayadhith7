import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outPath = path.join(outDir, 'github.json');

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN found; skipping GitHub fetch (sample data will be used).');
  process.exit(0);
}

const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
const username = config.username;

const query = `
query($login: String!) {
  user(login: $login) {
    followers {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': `${username}-profile-cards`,
  },
  body: JSON.stringify({ query, variables: { login: username } }),
});

if (!res.ok) {
  const text = await res.text();
  throw new Error(`GitHub GraphQL error ${res.status}: ${text}`);
}

const json = await res.json();
if (json.errors) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data?.user;
if (!user) {
  throw new Error(`GitHub user "${username}" not found.`);
}

const repos = user.repositories.nodes || [];
const totalStars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

const langMap = new Map();
for (const repo of repos) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node.name;
    const prev = langMap.get(name) || { name, color: edge.node.color || '#E1141A', size: 0 };
    prev.size += edge.size;
    langMap.set(name, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

const payload = {
  fetchedAt: new Date().toISOString(),
  username,
  followers: user.followers?.totalCount ?? 0,
  repos: user.repositories?.totalCount ?? 0,
  stars: totalStars,
  commits: user.contributionsCollection?.totalCommitContributions ?? 0,
  pullRequests: user.contributionsCollection?.totalPullRequestContributions ?? 0,
  issues: user.contributionsCollection?.totalIssueContributions ?? 0,
  calendar: user.contributionsCollection?.contributionCalendar ?? { totalContributions: 0, weeks: [] },
  languages,
};

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(outPath, JSON.stringify(payload, null, 2));
console.log(`Saved GitHub data for ${username} to ${outPath}`);
