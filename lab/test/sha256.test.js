// 실행: node --test lab/test/   (외부 의존성 없음, Node 내장 테스트 러너)
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {sha256,hmacSha256,toHex,toBase64url} from '../core/sha256.js';

test('SHA-256: NIST FIPS 180-4 예제', ()=>{
  assert.equal(toHex(sha256('')),'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(toHex(sha256('abc')),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(toHex(sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')),'248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
});

test('HMAC-SHA256: RFC 4231 테스트 케이스 1, 2, 6', ()=>{
  assert.equal(toHex(hmacSha256(new Uint8Array(20).fill(0x0b),'Hi There')),'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7');
  assert.equal(toHex(hmacSha256('Jefe','what do ya want for nothing?')),'5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  assert.equal(toHex(hmacSha256(new Uint8Array(131).fill(0xaa),'Test Using Larger Than Block-Size Key - Hash Key First')),'60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54');
});

test('node:crypto와 대조: 길이 0~300바이트, 한글, 블록 경계', ()=>{
  for(let n=0;n<=300;n++){
    const s='가'.repeat(n%7)+'x'.repeat(n);
    assert.equal(toHex(sha256(s)),crypto.createHash('sha256').update(s).digest('hex'),'sha256 len '+n);
    const key='K_ad_2026H2:'+'k'.repeat(n%90);
    assert.equal(toBase64url(hmacSha256(key,s)),crypto.createHmac('sha256',key).update(s).digest('base64url'),'hmac len '+n);
  }
});

test('base64url: Buffer와 대조 (패딩 없음)', ()=>{
  for(let n=0;n<40;n++){const b=crypto.randomBytes(n);assert.equal(toBase64url(b),b.toString('base64url'))}
});
