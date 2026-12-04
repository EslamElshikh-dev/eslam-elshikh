import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateRegistry, selectSites, makePlan, runPortfolio } from "./seo-portfolio.mjs";

const fixture = () => ({version:1, sites:[{id:"first",origin:"https://first.example",sitemapUrl:"https://first.example/sitemap.xml",property:"sc-domain:first.example",mode:"require_gsc",inspectionLimit:10,inspectionDelayMs:250,priorityUrls:["/"]},{id:"second",origin:"https://second.example",sitemapUrl:"https://second.example/sitemap.xml",property:"https://second.example/",mode:"require_gsc",inspectionLimit:10,inspectionDelayMs:250,priorityUrls:["/","/story/"]}]});

test("registry rejects property leakage, unsafe paths, duplicates and secrets", () => {
  const wrongProperty=fixture(); wrongProperty.sites[1].property="sc-domain:first.example";
  assert.throws(()=>validateRegistry(wrongProperty),/cover/);
  const wrongPriority=fixture(); wrongPriority.sites[1].priorityUrls=["https://first.example/"];
  assert.throws(()=>validateRegistry(wrongPriority),/stay on/);
  const wrongId=fixture(); wrongId.sites[1].id="../first";
  assert.throws(()=>validateRegistry(wrongId),/identifiers/);
  const duplicate=fixture(); duplicate.sites[1]={...duplicate.sites[0],id:"copy"};
  assert.throws(()=>validateRegistry(duplicate),/Duplicate origin/);
  const secret=fixture(); secret.sites[0].credentials="do-not-store-secrets";
  assert.throws(()=>validateRegistry(secret),/Unsupported registry key/);
  const rootSecret=fixture(); rootSecret.credentials="do-not-store-secrets";
  assert.throws(()=>validateRegistry(rootSecret),/Unsupported registry root key/);
  const write=fixture(); write.sites[0].submitSitemap=true;
  assert.throws(()=>validateRegistry(write),/Unsupported registry key/);
  const relative=fixture(); relative.sites[1].property="/";
  assert.throws(()=>validateRegistry(relative),/absolute HTTPS/);
});

test("registry enforces Google inspection budget and minimum pacing",()=>{
  for(const limit of [0,-1,2001,2.5]) { const f=fixture();f.sites[0].inspectionLimit=limit;assert.throws(()=>validateRegistry(f),/inspectionLimit/); }
  const f=fixture();f.sites[0].inspectionDelayMs=35;assert.throws(()=>validateRegistry(f),/inspectionDelayMs/);
  const valid=validateRegistry(fixture());assert.equal(valid[1].priorityUrls[1],"https://second.example/story/");
});

test("selection and plan are explicit and contain no Google writes",()=>{
  const sites=validateRegistry(fixture());
  assert.throws(()=>selectSites(sites,["missing"]),/Unknown/);
  assert.throws(()=>selectSites(sites,["first","first"]),/twice/);
  const plan=makePlan(selectSites(sites,["second"]),"public_only");
  assert.equal(plan.status,"PLAN_ONLY");assert.equal(plan.makesNetworkRequests,false);assert.equal(plan.submitsSitemaps,false);assert.equal(plan.sendsIndexingRequests,false);
  assert.equal(plan.sites[0].mode,"public_only");assert.equal(plan.sites[0].property,"https://second.example/");
});

test("a failing site does not stop another site and no sitemap write is enabled",async()=>{
  const sites=validateRegistry(fixture());const calls=[];
  const report=await runPortfolio(sites,{mode:"public_only"},async(options)=>{
    calls.push(options);
    if(options.id==="first") throw new Error("provider-secret-must-not-appear");
    return {status:"PUBLIC_ONLY",summary:{mode:"public_only",public200:1,sitemapUrls:1,highIssues:0,gscStatus:"SKIPPED"},searchConsole:{configured:false,status:"SKIPPED"},issues:[]};
  });
  assert.equal(calls.length,2);assert.equal(calls[1].origin,"https://second.example");assert.equal(calls[1].priorityUrls[1],"https://second.example/story/");
  assert.ok(calls.every(call=>call.submitSitemap===false&&call.mode==="public_only"));
  assert.equal(report.failedSites,1);assert.equal(report.sites[1].exitCode,0);assert.equal(report.status,"ATTENTION_REQUIRED");
  assert.doesNotMatch(JSON.stringify(report),/provider-secret/);
});

test("missing required Google connection remains failed in persisted portfolio output",async()=>{
  const directory=await mkdtemp(join(tmpdir(),"seo-portfolio-"));
  try {
    const report=await runPortfolio(validateRegistry(fixture()),{outputDir:directory},async()=>({status:"INCOMPLETE",summary:{mode:"require_gsc",public200:2,sitemapUrls:2,highIssues:0,gscStatus:"NOT_CONFIGURED"},searchConsole:{configured:false,status:"NOT_CONFIGURED",counts:{available:2,requested:0,succeeded:0,failed:0,deferred:2}},issues:[]}));
    assert.equal(report.failedSites,2);
    const disk=JSON.parse(await readFile(join(directory,"portfolio.json"),"utf8"));assert.equal(disk.status,"ATTENTION_REQUIRED");
    const md=await readFile(join(directory,"portfolio.md"),"utf8");assert.match(md,/NOT_CONFIGURED/);assert.match(md,/selected sample only/);
  } finally { await rm(directory,{recursive:true,force:true}); }
});

test("shipped registry is a two-site starter, with no embedded credentials",async()=>{
  const document=JSON.parse(await readFile(new URL("../ops/seo-control-center/sites.json",import.meta.url),"utf8"));
  const sites=validateRegistry(document);
  assert.equal(sites.length,2);assert.ok(sites.every(site=>site.mode==="require_gsc"));
  assert.equal(sites.find(site=>site.id==="naqada-directory").property,"https://naqada-directory.vercel.app/");
});

test("a site report write failure preserves the next site's execution and the aggregate evidence",async()=>{
  const directory=await mkdtemp(join(tmpdir(),"seo-portfolio-storage-"));
  try {
    await mkdir(join(directory,"first.json"));
    const calls=[];
    const report=await runPortfolio(validateRegistry(fixture()),{outputDir:directory,mode:"public_only"},async(options)=>{
      calls.push(options.id);
      return {status:"PUBLIC_ONLY",summary:{mode:"public_only",public200:1,sitemapUrls:1,highIssues:0,gscStatus:"SKIPPED"},searchConsole:{configured:false,status:"SKIPPED"},issues:[]};
    });
    assert.deepEqual(calls,["first","second"]);assert.equal(report.failedSites,1);
    assert.equal(report.sites[0].status,"REPORT_WRITE_FAILED");assert.equal(report.sites[1].exitCode,0);
    const disk=JSON.parse(await readFile(join(directory,"portfolio.json"),"utf8"));assert.equal(disk.sites[0].status,"REPORT_WRITE_FAILED");
    assert.match(await readFile(join(directory,"portfolio.md"),"utf8"),/REPORT_WRITE_FAILED/);
  } finally { await rm(directory,{recursive:true,force:true}); }
});
