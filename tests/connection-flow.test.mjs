import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { registerHooks } from "node:module";
import test from "node:test";

const fakeStore = "data:text/javascript," + encodeURIComponent(`
  export const store = {value:null};
  export const get = async () => { if (store.failed) throw new Error(); return !store.value ? null :
    {statusCode:200, blob:{size:store.value.length}, stream:new Response(store.value).body} };
  export const put = async (_path, bytes) => { store.value = Buffer.from(bytes) };
`);
const hooks = registerHooks({
  resolve(id, context, next) {
    if (id === "@vercel/blob") return next(fakeStore, context);
    if (id.startsWith("@/")) return next(new URL("../src/"+id.slice(2)+".ts", import.meta.url).href, context);
    if (id.startsWith("./") && context.parentURL?.endsWith(".ts")) return next(id+".ts", context);
    return next(id, context);
  },
});
const { store } = await import(fakeStore);
const { GET, POST } = await import("../src/app/connect-calendar/route.ts");
const { GET: privacy } = await import("../src/app/connect-calendar/privacy/route.ts");
const { GET: finish } = await import("../src/app/api/calendar/callback/route.ts");
hooks.deregister();

const site = "https://www.juliostrength.com";
const landing = site + "/connect-calendar";
const callback = site + "/api/calendar/callback";
const cookie = r => r.headers.get("set-cookie").split(";")[0];
const start = (origin=site) => POST(new Request(landing, {method:"POST",headers:{origin}}));
const visit = (url, prior) => new Request(url, {headers:{cookie:cookie(prior)}});

test.beforeEach(() => {
  Object.assign(process.env, {
    VERCEL_ENV:"production", GOOGLE_CLIENT_ID:"client", GOOGLE_CLIENT_SECRET:"secret",
    GOOGLE_CALENDAR_ID:"coach@example.com", GOOGLE_TOKEN_ENCRYPTION_KEY:randomBytes(32).toString("base64url"),
    BLOB_STORE_ID:"store_test",
  });
  store.value=null;
  store.failed=false;
});

test("no preview or cross-site grants, missing storage fails before redirecting to Google", async () => {
  assert.equal((await start("https://example.com")).status,403);
  assert.equal(GET(new Request("https://example.com/connect-calendar")).status,503);
  store.failed=true;
  assert.equal((await start()).status,503);
  process.env.VERCEL_ENV="preview";
  assert.equal(GET(new Request(landing)).status,503);
  assert.equal((await start()).status,503);
});

test("calendar policy is accessible without connecting or reading a credential", async () => {
  delete process.env.GOOGLE_CLIENT_SECRET;
  store.failed = true;
  const response = privacy();
  assert.equal(response.status, 200);
  assert.equal(response.headers.has("set-cookie"), false);
  const body = await response.text();
  assert.match(body, /JulioStrength Booking privacy policy/);
  assert.match(body, /myaccount.google.com\/connections/);
  assert.match(body, /request deletion/);
  assert.doesNotMatch(body, /<form/);
});

test("owner consent, one-use cookie, encrypted storage and clean result page", async t => {
  const initial=GET(new Request(landing));
  assert.match(initial.headers.get("cache-control"),/no-store/);
  assert.equal(initial.headers.get("referrer-policy"),"same-origin");
  assert.match(initial.headers.get("x-robots-tag"),/noindex/);
  const html = await initial.text();
  assert.doesNotMatch(html,/name="referrer"/);
  assert.match(html,/Continue to Google/);
  assert.match(html,/href="\/connect-calendar\/privacy"/);
  const first=await start();
  assert.equal(first.status,303);
  assert.match(first.headers.get("set-cookie"),/HttpOnly; Secure; SameSite=Lax/);
  const url=new URL(first.headers.get("location"));
  assert.equal(url.origin,"https://accounts.google.com");
  assert.equal(url.searchParams.get("redirect_uri"),callback);
  const state=url.searchParams.get("state");
  const fake = t.mock.method(globalThis,"fetch",async urlString=>Response.json(
    urlString.endsWith("/token") ? {access_token:"access",refresh_token:"mock-refresher",scope:url.searchParams.get("scope")} :
      {email:"coach@example.com",email_verified:true}));
  const target=callback+"?code=test-code&state="+state;
  const done=await finish(visit(target,first));
  assert.equal(done.headers.get("location"),landing);
  assert.equal(fake.mock.callCount(),2);
  assert.ok(store.value && !store.value.includes("mock-refresher"));
  const result=GET(visit(landing,done));
  assert.match(result.headers.get("set-cookie"),/Max-Age=0/);
  const success = await result.text();
  assert.match(success,/Calendar connected/);
  assert.doesNotMatch(success,/seven days/i);
  assert.doesNotMatch(JSON.stringify([...done.headers]),/test-code|mock-refresher/);
  assert.match(cookie(await finish(visit(target,done))),/=failed/);
});

test("refused, stale or mismatched requests cannot reach token exchange", async t => {
  t.mock.timers.enable({apis:["Date"],now:1000});
  const fake=t.mock.method(globalThis,"fetch",async()=>{throw Error()});
  const first=await start();
  const state=new URL(first.headers.get("location")).searchParams.get("state");
  for(const q of ["error=access_denied&state="+state, "code=a&state=wrong","code=a&state="+state+"&state=b"]){
    assert.match(cookie(await finish(visit(callback+"?"+q,first))),/=failed/);
  }
  t.mock.timers.tick(601000);
  assert.match(cookie(await finish(visit(callback+"?code=b&state="+state,first))),/=failed/);
  assert.equal(fake.mock.callCount(),0);
  assert.equal(store.value,null);
});
