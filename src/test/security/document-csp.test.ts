// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const html=readFileSync('index.html','utf8');
describe('document privacy/CSP fallback',()=>{
 it('declares a document policy before scripts without claiming meta frame-ancestor enforcement',()=>{const dom=new JSDOM(html);const meta=dom.window.document.querySelector('meta[http-equiv="Content-Security-Policy"]');expect(meta?.getAttribute('content')).toContain("object-src 'none'");expect(meta?.getAttribute('content')).toContain("worker-src 'self' blob:");expect(meta?.getAttribute('content')).toContain('https://js.stripe.com');expect(meta?.getAttribute('content')).not.toContain('frame-ancestors');dom.window.close();});
 it.each(['/platform/login','/platform/change-password','/portal?token=synthetic-link','/pay/GCP/synthetic','/quote/GCP/synthetic','/reset-password'])('suppresses trackers/referrers before scripts on %s',path=>{const dom=new JSDOM(html,{url:'https://gulfcoastpalmservices.com'+path,runScripts:'outside-only'});dom.window.eval(dom.window.document.querySelector('script[data-arborist-capture]')?.textContent??'');expect((dom.window as unknown as {__gcpNoTracking?:boolean}).__gcpNoTracking).toBe(true);expect(dom.window.document.querySelector('meta[name="referrer"]')?.getAttribute('content')).toBe('no-referrer');if(path.startsWith('/portal'))expect(dom.window.location.search).not.toContain('token=');dom.window.close();});
 it('keeps public homepage marketing eligible',()=>{const dom=new JSDOM(html,{url:'https://gulfcoastpalmservices.com/',runScripts:'outside-only'});dom.window.eval(dom.window.document.querySelector('script[data-arborist-capture]')?.textContent??'');expect((dom.window as unknown as {__gcpNoTracking?:boolean}).__gcpNoTracking).not.toBe(true);dom.window.close();});
});
