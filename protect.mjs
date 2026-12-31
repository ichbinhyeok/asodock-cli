// Adapted from ASODock Fastlane Rank Check 3b7bb88. See LICENSE-fastlane.
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const fields = ['title', 'subtitle', 'keywordField'];

const readJson = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/u, ''));
const words = value => value.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];

const fastlaneNames = { title: 'name.txt', subtitle: 'subtitle.txt', keywordField: 'keywords.txt' };

function git(args, maxBuffer = 64 * 1024) {
  return execFileSync('git', ['--literal-pathspecs', ...args], { encoding: 'utf8', timeout: 5000, maxBuffer,
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', GIT_NO_REPLACE_OBJECTS: '1' },
    stdio: ['ignore', 'pipe', 'pipe'] });
}

function readFastlaneMetadata(commit, settings) {
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/iu.test(commit)) {
    throw new Error('Fastlane mode requires full Git commit IDs.');
  }
  git(['rev-parse', '--verify', '--end-of-options', commit + '^{commit}']);
  const { locale = 'en-US', metadataPath = 'fastlane/metadata' } = settings ?? {};
  const root = typeof metadataPath === 'string' ? metadataPath.replace(/\/+$/u, '') : '';
  if (typeof locale !== 'string' || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/iu.test(locale) ||
      typeof metadataPath !== 'string' || /[:\\\x00-\x1f]/u.test(root) ||
      root.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error('Use a Fastlane locale and a repository-relative metadata directory.');
  }
  const options = Object.entries(fastlaneNames).map(([field, filename]) =>
    [field, [root + '/' + locale + '/' + filename, root + '/default/' + filename]]);
  const paths = options.flatMap(([, candidates]) => candidates);
  const entries = git(['ls-tree', '-rz', '--full-tree', commit, '--', ...paths]).split('\0').filter(Boolean);
  const modes = new Map(entries.map(entry => {
    const [metadata, path] = entry.split('\t');
    return [path, metadata.split(' ')[0]];
  }));
  return Object.fromEntries(options.map(([field, candidates]) => {
    const file = candidates.find(path => modes.has(path));
    if (!file) throw new Error('Fastlane metadata is incomplete at ' + commit.slice(0,12) + ': ' + candidates[0]);
    if (!['100644','100755'].includes(modes.get(file))) throw new Error('Expected a committed text file at ' + file);
    return [field, git(['show', commit + ':' + file]).trim()];
  }));
}

function metadataTokens(metadata) {
  if (!fields.every(field => typeof metadata?.[field] === 'string')) {
    throw new Error('Metadata must supply title, subtitle and keywordField as strings.');
  }
  return new Set(fields.flatMap(field => words(metadata[field])));
}

export async function protect([beforePath,afterPath,scopePath,flag,evidencePath,...opts]){
  if(!beforePath || !afterPath || !scopePath || flag!=='--evidence' || !evidencePath ||
     opts.length>1 || (opts.length && opts[0]!=='--fastlane'))
    throw new Error('Usage: asodock protect BEFORE AFTER SCOPE.json --evidence SAVED.json [--fastlane]');
  const fastlane=opts.includes('--fastlane');
  const scope = await readJson(scopePath);
  const [before,after] = fastlane
    ? [readFastlaneMetadata(beforePath,scope.fastlane),readFastlaneMetadata(afterPath,scope.fastlane)]
    : await Promise.all([readJson(beforePath),readJson(afterPath)]);
  const app = new URL(scope.appUrl);
  const appId = /\/id(\d+)\/?$/.exec(app.pathname)?.[1];
  const { country, protectedKeywords } = scope;
  if (app.protocol !== 'https:' || app.host !== 'apps.apple.com' || app.username || app.password || !appId ||
      typeof country !== 'string' || !/^[A-Z]{2}$/.test(country)) {
    throw new Error('Use a public iOS App Store URL and a two-letter uppercase country.');
  }
  if (!Array.isArray(protectedKeywords) || protectedKeywords.length < 1 || protectedKeywords.length > 5 ||
      !protectedKeywords.every(term => typeof term === 'string' && term === term.trim() && term.length <= 80 &&
        !/[\r\n]/u.test(term) && words(term).length)) {
    throw new Error('Provide one to five trimmed, nonempty exact phrases in protectedKeywords.');
  }
  const baseline = metadataTokens(before);
  const proposal = metadataTokens(after);
  const checks = [...new Set(protectedKeywords.map(term => term.toLowerCase()))].flatMap(keyword => {
    const tokens = words(keyword);
    const missingTokens = [...new Set(tokens.filter(word => !proposal.has(word)))];
    return tokens.every(word => baseline.has(word)) && missingTokens.length ? [{ keyword, missingTokens }] : [];
  });
  if(!checks.length) return {result:'no-covered-term-lost',appId,country,checks:[]};
  const evidence=await readJson(evidencePath);
  if(evidence?.id!==appId || evidence?.store!=='ios' || evidence?.country!==country || !Array.isArray(evidence.observations))
    throw new Error('Saved evidence must match the protected app, country and store.');
  const results=checks.map(check=>{
    const rows=evidence.observations.filter(r=>typeof r?.keyword==='string' && r.keyword.toLowerCase()===check.keyword);
    const r=rows[0];
    const valid=rows.length===1 && r.dataStatus==='observed' && r.id===appId && r.store==='ios' && r.country===country &&
      Number.isSafeInteger(r.rank) && r.rank>0 && Number.isSafeInteger(r.observedDepth) && r.observedDepth>=r.rank &&
      typeof r.source==='string' && r.source.trim() && typeof r.checkedAt==='string' && Number.isFinite(Date.parse(r.checkedAt));
    if(!valid)return {...check,rank:null,state:'needs-evidence'};
    return {...check,rank:r.rank,depth:r.observedDepth,checkedAt:r.checkedAt,source:r.source,state:'saved-observation'};
  });
  return {result:results.some(r=>r.rank!==null)?'ranked-term-needs-review':'ranking-evidence-needs-review',
    appId,country,evidence:'saved',checks:results};
}

export function reviewExitCode(review){
  if(!review.checks.length)return 0;
  return review.checks.some(r=>r.rank===null)?2:1;
}
