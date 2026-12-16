// work/cf-build/node_modules/@noble/hashes/_u64.js
var fromNumH = (n) => n / 2 ** 32 | 0;
var fromNumL = (n) => n >>> 0;

// work/cf-build/node_modules/@noble/hashes/utils.js
function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
}
var atitle = (title) => title ? `"${title}" ` : "";
var hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function anumber(n, title = "") {
  if (typeof n !== "number")
    throw new TypeError(atitle(title) + "expected number, got " + typeof n);
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError(atitle(title) + "expected integer >= 0, got " + n);
  return n;
}
function _checkOutputLength(length, title = "outputLen") {
  anumber(length, title);
  if (length >= 2 ** 29)
    throw new RangeError(atitle(title) + "expected fewer than 2^29 bytes");
  return length;
}
function abytes(value, length, title = "") {
  if (isBytes(value) && (length === void 0 || value.length === length))
    return value;
  if (length !== void 0)
    anumber(length, "length");
  const bytes = isBytes(value);
  const ofLen = length !== void 0 ? ` of length ${length}` : "";
  const got = bytes ? `length=${value.length}` : `type=${typeof value}`;
  const message = atitle(title) + "expected Uint8Array" + ofLen + ", got " + got;
  if (!bytes)
    throw new TypeError(message);
  throw new RangeError(message);
}
function copyBytes(bytes) {
  return Uint8Array.from(abytes(bytes));
}
var aobject = (value, label) => {
  if (value === null || typeof value !== "object" || Array.isArray(value) || Object.prototype.toString.call(value) !== "[object Object]")
    throw new TypeError(atitle(label === "object" ? "" : label) + "expected object, got type=" + typeof value);
};
var aopts = (value, label) => {
  aobject(value, label);
  if (ArrayBuffer.isView(value))
    throw new TypeError(`"${label}" expected object, got ArrayBuffer view`);
  if (hasOwn(value, "__proto__"))
    throw new TypeError(`"${label}.__proto__" is not allowed`);
};
function aexists(instance, checkFinished = true) {
  if (checkFinished !== true && checkFinished !== false)
    throw new TypeError('"checkFinished" expected boolean, got type=' + typeof checkFinished);
  if (instance.destroyed)
    throw new Error("hash was destroyed");
  if (checkFinished && instance.finished)
    throw new Error("digest() was already called");
}
function aoutput(out, instance) {
  abytes(out, void 0, "output");
  const min = instance.outputLen;
  if (!(out.length >= min)) {
    throw new RangeError('"output" expected length >= ' + min);
  }
}
function u8(arr) {
  return new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
}
function u32(arr) {
  return new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
}
function clean(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
var isLE = /* @__PURE__ */ (() => new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68)();
function byteSwap(word) {
  return word << 24 & 4278190080 | word << 8 & 16711680 | word >>> 8 & 65280 | word >>> 24 & 255;
}
var swap8IfBE = isLE ? (n) => n : (n) => byteSwap(n) >>> 0;
function byteSwap32(arr) {
  for (let i = 0; i < arr.length; i++) {
    arr[i] = byteSwap(arr[i]);
  }
  return arr;
}
var swap32IfBE = isLE ? (u) => u : byteSwap32;
function checkOpts(defaults, opts, title = "opts", keys = []) {
  aopts(defaults, "defaults");
  if (opts !== void 0)
    aopts(opts, title);
  const merged = Object.assign(/* @__PURE__ */ Object.create(null), defaults, opts);
  if (opts === void 0)
    return merged;
  const proto = Object.getPrototypeOf(opts);
  if ((proto === Object.prototype || proto === null) && Object.getOwnPropertyNames(opts).length === Object.keys(opts).length)
    return merged;
  for (const k of keys.concat(Object.keys(defaults))) {
    if (hasOwn(opts, k)) {
      if (!Object.prototype.propertyIsEnumerable.call(opts, k))
        merged[k] = opts[k];
    } else if (k in opts) {
      for (let p = proto; p !== null; p = Object.getPrototypeOf(p)) {
        if (!hasOwn(p, k))
          continue;
        if (p === Object.prototype)
          break;
        throw new TypeError(`"${k}" option must be an own property`);
      }
    }
  }
  return merged;
}
function _hashOnce(hash, message) {
  try {
    _checkOutputLength(hash.outputLen);
    return hash.update(message).digest();
  } catch (error) {
    hash.destroy();
    throw error;
  }
}
function _digestOutput(hash) {
  let out;
  try {
    out = new Uint8Array(_checkOutputLength(hash.outputLen));
    hash.digestInto(out);
    return out;
  } catch (error) {
    if (out)
      clean(out);
    hash.destroy();
    throw error;
  }
}
function _wrapShortHash(stateful, maxLen, direct, onlyDefaultOpts = false) {
  const U8_PROTOTYPE = Uint8Array.prototype;
  const GET_PROTOTYPE = Object.getPrototypeOf;
  const IS_VIEW = ArrayBuffer.isView;
  const HAS_OWN = Object.prototype.hasOwnProperty;
  const GET_TAG = Object.getOwnPropertyDescriptor(GET_PROTOTYPE(U8_PROTOTYPE), Symbol.toStringTag).get;
  const oneShot = (msg, opts) => (
    // These intrinsic checks cannot invoke input-controlled code: Proxies fail isView before
    // getPrototypeOf, while subclasses, Buffer, cross-realm views, and forged metadata stay on the
    // stateful path. Passing all checks guarantees a plain Uint8Array, so abytes(msg) is skipped.
    onlyDefaultOpts && opts !== void 0 || !IS_VIEW(msg) || GET_PROTOTYPE(msg) !== U8_PROTOTYPE || GET_TAG.call(msg) !== "Uint8Array" || HAS_OWN.call(msg, "length") || HAS_OWN.call(msg, "buffer") || HAS_OWN.call(msg, "byteOffset") || HAS_OWN.call(msg, "byteLength") || msg.length > maxLen ? stateful(msg, opts) : direct(msg, msg.length)
  );
  return Object.freeze(Object.assign(oneShot, stateful));
}
function _initHasher(hashC, hashCons, info) {
  const tmp = hashCons(void 0);
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.canXOF = tmp.canXOF;
  hashC.create = (opts) => hashCons(opts);
  if (info)
    Object.assign(hashC, info);
  return Object.freeze(hashC);
}
function _createXOFHasher(hashCons, info) {
  const hashC = (msg, opts) => _hashOnce(hashCons(opts), msg);
  return _initHasher(hashC, hashCons, info);
}

// work/cf-build/node_modules/@noble/hashes/_md.js
function _primeRoots(out, fn, check) {
  let h = 0;
  for (let p = 2, i = 0; i < out.length; p++) {
    let d = 2;
    while (p % d)
      d++;
    if (d === p) {
      const w = fn(p) % 1 * 2 ** 32 | 0;
      out[i++] = w;
      h = (h << 5) - h + w | 0;
    }
  }
  if (h !== check)
    throw new Error("invalid SHA2 constants");
  return out;
}
var SHA256_IV = /* @__PURE__ */ _primeRoots(
  /* @__PURE__ */ new Uint32Array(8),
  Math.sqrt,
  -1516613119
);

// work/cf-build/node_modules/@noble/hashes/blake2.js
var swapWordsIfBE = swap32IfBE;
var _BLAKE2 = class {
  S;
  buffer;
  buffer32;
  words;
  finished = false;
  destroyed = false;
  length = 0;
  pos = 0;
  blockLen;
  outputLen;
  canXOF = false;
  constructor(blockLen, outputLen, words) {
    anumber(blockLen);
    anumber(outputLen);
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.buffer = new Uint8Array(blockLen);
    this.words = words || Uint32Array;
    this.buffer32 = new this.words(this.buffer.buffer, 0, blockLen >>> 2);
  }
  update(data) {
    aexists(this);
    abytes(data);
    const { blockLen, buffer, buffer32 } = this;
    const len = data.length;
    const offset = data.byteOffset;
    const buf = data.buffer;
    for (let pos = 0; pos < len; ) {
      if (this.pos === blockLen) {
        swapWordsIfBE(buffer32);
        this.compress(buffer32, 0, false);
        swapWordsIfBE(buffer32);
        this.pos = 0;
      }
      const take = Math.min(blockLen - this.pos, len - pos);
      const dataOffset = offset + pos;
      if (take === blockLen && !(dataOffset % 4) && pos + take < len) {
        const data32 = new this.words(buf, dataOffset, Math.floor((len - pos) / 4));
        swapWordsIfBE(data32);
        for (let pos32 = 0; pos + blockLen < len; pos32 += buffer32.length, pos += blockLen) {
          this.length += blockLen;
          this.compress(data32, pos32, false);
        }
        swapWordsIfBE(data32);
        continue;
      }
      buffer.set(pos === 0 && take === len ? data : data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      this.length += take;
      pos += take;
    }
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    if (out.byteOffset & 3)
      throw new RangeError('"output" expected 4-byte aligned byteOffset, got ' + out.byteOffset);
    const { pos, buffer32 } = this;
    this.finished = true;
    this.buffer.fill(0, pos);
    swapWordsIfBE(buffer32);
    this.compress(buffer32, 0, true);
    swapWordsIfBE(buffer32);
    const state = this.get();
    const out32 = out === this.buffer ? buffer32 : u32(out);
    const full = Math.floor(this.outputLen / 4);
    for (let i = 0; i < full; i++)
      out32[i] = swap8IfBE(state[i]);
    const tail = this.outputLen % 4;
    if (!tail)
      return;
    const off = full * 4;
    const word = state[full];
    for (let i = 0; i < tail; i++)
      out[off + i] = word >>> 8 * i;
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneInto(to) {
    const { buffer, length, finished, destroyed, outputLen, pos } = this;
    to ||= new this.constructor({ dkLen: outputLen });
    if (this.S)
      to.S.set(this.S);
    to.buffer.set(buffer);
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length;
    to.pos = pos;
    to.outputLen = outputLen;
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};

// work/cf-build/node_modules/@noble/hashes/blake3.js
var B3_Flags = {
  CHUNK_START: 1,
  CHUNK_END: 2,
  PARENT: 4,
  ROOT: 8,
  KEYED_HASH: 16,
  DERIVE_KEY_CONTEXT: 32,
  DERIVE_KEY_MATERIAL: 64
};
var B3_IV = /* @__PURE__ */ SHA256_IV.slice();
var B3_IV32 = /* @__PURE__ */ new Int32Array(B3_IV);
var B3_KEYS = ["dkLen", "key", "context"];
var swapWordsIfBE2 = swap32IfBE;
function b3Compress(msg, offset, cv, dst, t0, t1, blockLen, flags, full) {
  offset |= 0;
  t0 |= 0;
  t1 |= 0;
  blockLen |= 0;
  flags |= 0;
  let v0 = cv[0] | 0, v1 = cv[1] | 0, v2 = cv[2] | 0, v3 = cv[3] | 0;
  let v4 = cv[4] | 0, v5 = cv[5] | 0, v6 = cv[6] | 0, v7 = cv[7] | 0;
  let v8 = 1779033703, v9 = -1150833019, v10 = 1013904242, v11 = -1521486534;
  let v12 = t0, v13 = t1, v14 = blockLen, v15 = flags;
  let m0 = msg[offset] | 0, m1 = msg[offset + 1] | 0, m2 = msg[offset + 2] | 0, m3 = msg[offset + 3] | 0;
  let m4 = msg[offset + 4] | 0, m5 = msg[offset + 5] | 0, m6 = msg[offset + 6] | 0, m7 = msg[offset + 7] | 0;
  let m8 = msg[offset + 8] | 0, m9 = msg[offset + 9] | 0, m10 = msg[offset + 10] | 0, m11 = msg[offset + 11] | 0;
  let m12 = msg[offset + 12] | 0, m13 = msg[offset + 13] | 0, m14 = msg[offset + 14] | 0, m15 = msg[offset + 15] | 0;
  for (let i = 0, t = 0; i < 4; i++) {
    v0 = (v0 + m0 | 0) + v4 | 0;
    v1 = (v1 + m2 | 0) + v5 | 0;
    v2 = (v2 + m4 | 0) + v6 | 0;
    v3 = (v3 + m6 | 0) + v7 | 0;
    v12 ^= v0;
    v12 = v12 >>> 16 | v12 << 16;
    v13 ^= v1;
    v13 = v13 >>> 16 | v13 << 16;
    v14 ^= v2;
    v14 = v14 >>> 16 | v14 << 16;
    v15 ^= v3;
    v15 = v15 >>> 16 | v15 << 16;
    v8 = v8 + v12 | 0;
    v9 = v9 + v13 | 0;
    v10 = v10 + v14 | 0;
    v11 = v11 + v15 | 0;
    v4 ^= v8;
    v4 = v4 >>> 12 | v4 << 20;
    v5 ^= v9;
    v5 = v5 >>> 12 | v5 << 20;
    v6 ^= v10;
    v6 = v6 >>> 12 | v6 << 20;
    v7 ^= v11;
    v7 = v7 >>> 12 | v7 << 20;
    v0 = (v0 + m1 | 0) + v4 | 0;
    v1 = (v1 + m3 | 0) + v5 | 0;
    v2 = (v2 + m5 | 0) + v6 | 0;
    v3 = (v3 + m7 | 0) + v7 | 0;
    v12 ^= v0;
    v12 = v12 >>> 8 | v12 << 24;
    v13 ^= v1;
    v13 = v13 >>> 8 | v13 << 24;
    v14 ^= v2;
    v14 = v14 >>> 8 | v14 << 24;
    v15 ^= v3;
    v15 = v15 >>> 8 | v15 << 24;
    v8 = v8 + v12 | 0;
    v9 = v9 + v13 | 0;
    v10 = v10 + v14 | 0;
    v11 = v11 + v15 | 0;
    v4 ^= v8;
    v4 = v4 >>> 7 | v4 << 25;
    v5 ^= v9;
    v5 = v5 >>> 7 | v5 << 25;
    v6 ^= v10;
    v6 = v6 >>> 7 | v6 << 25;
    v7 ^= v11;
    v7 = v7 >>> 7 | v7 << 25;
    v0 = (v0 + m8 | 0) + v5 | 0;
    v1 = (v1 + m10 | 0) + v6 | 0;
    v2 = (v2 + m12 | 0) + v7 | 0;
    v3 = (v3 + m14 | 0) + v4 | 0;
    v15 ^= v0;
    v15 = v15 >>> 16 | v15 << 16;
    v12 ^= v1;
    v12 = v12 >>> 16 | v12 << 16;
    v13 ^= v2;
    v13 = v13 >>> 16 | v13 << 16;
    v14 ^= v3;
    v14 = v14 >>> 16 | v14 << 16;
    v10 = v10 + v15 | 0;
    v11 = v11 + v12 | 0;
    v8 = v8 + v13 | 0;
    v9 = v9 + v14 | 0;
    v5 ^= v10;
    v5 = v5 >>> 12 | v5 << 20;
    v6 ^= v11;
    v6 = v6 >>> 12 | v6 << 20;
    v7 ^= v8;
    v7 = v7 >>> 12 | v7 << 20;
    v4 ^= v9;
    v4 = v4 >>> 12 | v4 << 20;
    v0 = (v0 + m9 | 0) + v5 | 0;
    v1 = (v1 + m11 | 0) + v6 | 0;
    v2 = (v2 + m13 | 0) + v7 | 0;
    v3 = (v3 + m15 | 0) + v4 | 0;
    v15 ^= v0;
    v15 = v15 >>> 8 | v15 << 24;
    v12 ^= v1;
    v12 = v12 >>> 8 | v12 << 24;
    v13 ^= v2;
    v13 = v13 >>> 8 | v13 << 24;
    v14 ^= v3;
    v14 = v14 >>> 8 | v14 << 24;
    v10 = v10 + v15 | 0;
    v11 = v11 + v12 | 0;
    v8 = v8 + v13 | 0;
    v9 = v9 + v14 | 0;
    v5 ^= v10;
    v5 = v5 >>> 7 | v5 << 25;
    v6 ^= v11;
    v6 = v6 >>> 7 | v6 << 25;
    v7 ^= v8;
    v7 = v7 >>> 7 | v7 << 25;
    v4 ^= v9;
    v4 = v4 >>> 7 | v4 << 25;
    if (i < 3) {
      v0 = (v0 + m2 | 0) + v4 | 0;
      v1 = (v1 + m3 | 0) + v5 | 0;
      v2 = (v2 + m7 | 0) + v6 | 0;
      v3 = (v3 + m4 | 0) + v7 | 0;
      v12 ^= v0;
      v12 = v12 >>> 16 | v12 << 16;
      v13 ^= v1;
      v13 = v13 >>> 16 | v13 << 16;
      v14 ^= v2;
      v14 = v14 >>> 16 | v14 << 16;
      v15 ^= v3;
      v15 = v15 >>> 16 | v15 << 16;
      v8 = v8 + v12 | 0;
      v9 = v9 + v13 | 0;
      v10 = v10 + v14 | 0;
      v11 = v11 + v15 | 0;
      v4 ^= v8;
      v4 = v4 >>> 12 | v4 << 20;
      v5 ^= v9;
      v5 = v5 >>> 12 | v5 << 20;
      v6 ^= v10;
      v6 = v6 >>> 12 | v6 << 20;
      v7 ^= v11;
      v7 = v7 >>> 12 | v7 << 20;
      v0 = (v0 + m6 | 0) + v4 | 0;
      v1 = (v1 + m10 | 0) + v5 | 0;
      v2 = (v2 + m0 | 0) + v6 | 0;
      v3 = (v3 + m13 | 0) + v7 | 0;
      v12 ^= v0;
      v12 = v12 >>> 8 | v12 << 24;
      v13 ^= v1;
      v13 = v13 >>> 8 | v13 << 24;
      v14 ^= v2;
      v14 = v14 >>> 8 | v14 << 24;
      v15 ^= v3;
      v15 = v15 >>> 8 | v15 << 24;
      v8 = v8 + v12 | 0;
      v9 = v9 + v13 | 0;
      v10 = v10 + v14 | 0;
      v11 = v11 + v15 | 0;
      v4 ^= v8;
      v4 = v4 >>> 7 | v4 << 25;
      v5 ^= v9;
      v5 = v5 >>> 7 | v5 << 25;
      v6 ^= v10;
      v6 = v6 >>> 7 | v6 << 25;
      v7 ^= v11;
      v7 = v7 >>> 7 | v7 << 25;
      v0 = (v0 + m1 | 0) + v5 | 0;
      v1 = (v1 + m12 | 0) + v6 | 0;
      v2 = (v2 + m9 | 0) + v7 | 0;
      v3 = (v3 + m15 | 0) + v4 | 0;
      v15 ^= v0;
      v15 = v15 >>> 16 | v15 << 16;
      v12 ^= v1;
      v12 = v12 >>> 16 | v12 << 16;
      v13 ^= v2;
      v13 = v13 >>> 16 | v13 << 16;
      v14 ^= v3;
      v14 = v14 >>> 16 | v14 << 16;
      v10 = v10 + v15 | 0;
      v11 = v11 + v12 | 0;
      v8 = v8 + v13 | 0;
      v9 = v9 + v14 | 0;
      v5 ^= v10;
      v5 = v5 >>> 12 | v5 << 20;
      v6 ^= v11;
      v6 = v6 >>> 12 | v6 << 20;
      v7 ^= v8;
      v7 = v7 >>> 12 | v7 << 20;
      v4 ^= v9;
      v4 = v4 >>> 12 | v4 << 20;
      v0 = (v0 + m11 | 0) + v5 | 0;
      v1 = (v1 + m5 | 0) + v6 | 0;
      v2 = (v2 + m14 | 0) + v7 | 0;
      v3 = (v3 + m8 | 0) + v4 | 0;
      v15 ^= v0;
      v15 = v15 >>> 8 | v15 << 24;
      v12 ^= v1;
      v12 = v12 >>> 8 | v12 << 24;
      v13 ^= v2;
      v13 = v13 >>> 8 | v13 << 24;
      v14 ^= v3;
      v14 = v14 >>> 8 | v14 << 24;
      v10 = v10 + v15 | 0;
      v11 = v11 + v12 | 0;
      v8 = v8 + v13 | 0;
      v9 = v9 + v14 | 0;
      v5 ^= v10;
      v5 = v5 >>> 7 | v5 << 25;
      v6 ^= v11;
      v6 = v6 >>> 7 | v6 << 25;
      v7 ^= v8;
      v7 = v7 >>> 7 | v7 << 25;
      v4 ^= v9;
      v4 = v4 >>> 7 | v4 << 25;
      t = m0;
      m0 = m3;
      m3 = m12;
      m12 = m11;
      m11 = t;
      t = m1;
      m1 = m4;
      m4 = m13;
      m13 = m15;
      m15 = t;
      t = m2;
      m2 = m10;
      m10 = m9;
      m9 = m5;
      m5 = t;
      t = m6;
      m6 = m7;
      m7 = m14;
      m14 = m8;
      m8 = t;
    }
  }
  if (full) {
    dst[8] = v8 ^ cv[0];
    dst[9] = v9 ^ cv[1];
    dst[10] = v10 ^ cv[2];
    dst[11] = v11 ^ cv[3];
    dst[12] = v12 ^ cv[4];
    dst[13] = v13 ^ cv[5];
    dst[14] = v14 ^ cv[6];
    dst[15] = v15 ^ cv[7];
  }
  dst[0] = v0 ^ v8;
  dst[1] = v1 ^ v9;
  dst[2] = v2 ^ v10;
  dst[3] = v3 ^ v11;
  dst[4] = v4 ^ v12;
  dst[5] = v5 ^ v13;
  dst[6] = v6 ^ v14;
  dst[7] = v7 ^ v15;
}
var B3_CHUNK_WORDS = /* @__PURE__ */ new Int32Array(24);
var b3ChunkBusy = false;
function b3LoadBlock(input, inputOffset, blockLen, w) {
  let pos = 0;
  let i = 8;
  for (; pos + 4 <= blockLen; pos += 4, i++) {
    const o = inputOffset + pos;
    w[i] = input[o] | input[o + 1] << 8 | input[o + 2] << 16 | input[o + 3] << 24;
  }
  if (pos < blockLen) {
    let word = 0;
    for (let shift = 0; pos < blockLen; pos++, shift += 8)
      word |= input[inputOffset + pos] << shift;
    w[i++] = word;
  }
  for (; i < 24; i++)
    w[i] = 0;
}
function b3HashChunkCore(input, len, w) {
  let flags = B3_Flags.CHUNK_START;
  let cv = B3_IV32;
  let offset = 0;
  if (isLE && len > 64 && !(input.byteOffset & 3)) {
    const input32 = new Int32Array(input.buffer, input.byteOffset, len >>> 2);
    for (; len - offset > 64; offset += 64, flags = 0, cv = w)
      b3Compress(input32, offset >>> 2, cv, w, 0, 0, 64, flags, false);
  } else {
    for (; len - offset > 64; offset += 64, flags = 0, cv = w) {
      b3LoadBlock(input, offset, 64, w);
      b3Compress(w, 8, cv, w, 0, 0, 64, flags, false);
    }
  }
  const blockLen = len - offset;
  b3LoadBlock(input, offset, blockLen, w);
  b3Compress(w, 8, cv, w, 0, 0, blockLen, flags | B3_Flags.CHUNK_END | B3_Flags.ROOT, false);
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    const word = w[i];
    const pos = i * 4;
    out[pos] = word;
    out[pos + 1] = word >>> 8;
    out[pos + 2] = word >>> 16;
    out[pos + 3] = word >>> 24;
  }
  return out;
}
function b3HashChunk(input, len) {
  const shared = !b3ChunkBusy;
  const w = shared ? B3_CHUNK_WORDS : new Int32Array(24);
  if (shared)
    b3ChunkBusy = true;
  try {
    return b3HashChunkCore(input, len, w);
  } finally {
    for (let i = 0; i < 24; i++)
      w[i] = 0;
    if (shared)
      b3ChunkBusy = false;
  }
}
var _BLAKE3 = class __BLAKE3 extends _BLAKE2 {
  canXOF = true;
  chunkPos = 0;
  // Position of current block in chunk
  // How many chunks we already have; exact while this stays within
  // JS's safe-integer range.
  chunksDone = 0;
  flags = 0 | 0;
  IV;
  state;
  stack = [];
  // Output
  posOut = 0;
  bufferOut32 = new Int32Array(16);
  bufferOut;
  // Index of output chunk; exact while this stays within JS's
  // safe-integer range.
  chunkOut = 0;
  enableXOF = true;
  constructor(opts, flags = 0) {
    const o = opts === void 0 ? void 0 : checkOpts({}, opts, "opts", B3_KEYS);
    super(64, o === void 0 || o.dkLen === void 0 ? 32 : o.dkLen, Int32Array);
    const key = o?.key;
    const context = o?.context;
    const hasContext = context !== void 0;
    if (key !== void 0) {
      if (hasContext)
        throw new Error('cannot use both "key" and "context"');
      abytes(key, 32, "key");
      const k = copyBytes(key);
      this.IV = u32(k);
      swap32IfBE(this.IV);
      this.flags = flags | B3_Flags.KEYED_HASH;
    } else if (hasContext) {
      abytes(context, void 0, "context");
      const ctx = context;
      const contextKey = new __BLAKE3({ dkLen: 32 }, B3_Flags.DERIVE_KEY_CONTEXT).update(ctx).digest();
      this.IV = u32(contextKey);
      swap32IfBE(this.IV);
      this.flags = flags | B3_Flags.DERIVE_KEY_MATERIAL;
    } else {
      this.IV = B3_IV;
      this.flags = flags;
    }
    this.state = new Int32Array(8);
    this.state.set(this.IV);
    this.bufferOut = u8(this.bufferOut32);
  }
  // _BLAKE2's scalar-state hooks are unused here: BLAKE3 keeps its tree/XOF state in arrays and
  // copies it directly in _cloneInto().
  get() {
    return [];
  }
  set() {
  }
  compress(buf, bufPos = 0, isLast = false) {
    let flags = this.flags;
    if (!this.chunkPos)
      flags |= B3_Flags.CHUNK_START;
    if (this.chunkPos === 15 || isLast)
      flags |= B3_Flags.CHUNK_END;
    if (!isLast)
      this.pos = this.blockLen;
    const counter = this.chunksDone;
    b3Compress(buf, bufPos, this.state, this.state, fromNumL(counter), fromNumH(counter), this.pos, flags, false);
    this.chunkPos += 1;
    if (this.chunkPos === 16 || isLast) {
      const { IV, stack, buffer32 } = this;
      const chunk = this.state;
      let spare;
      for (let chunks = this.chunksDone + 1; isLast || !(chunks & 1); chunks = Math.floor(chunks / 2)) {
        const left = stack.pop();
        if (!left)
          break;
        buffer32.set(left, 0);
        buffer32.set(chunk, 8);
        chunk.set(IV);
        b3Compress(buffer32, 0, chunk, chunk, 0, 0, 64, this.flags | B3_Flags.PARENT, false);
        if (spare)
          clean(spare);
        spare = left;
      }
      this.chunksDone++;
      this.chunkPos = 0;
      stack.push(chunk);
      const next = spare || new Int32Array(8);
      next.set(IV);
      this.state = next;
    }
    this.pos = 0;
  }
  // Overriding hides _BLAKE2's flat implementation, which would otherwise be inherited
  // and silently miss the tree state (CV stack, chunk counters; get()/set() are stubs here).
  _cloneInto(to) {
    const staleOutput = !!to && to.finished && !to.destroyed;
    to = super._cloneInto(to);
    const { IV, flags, state, chunkPos, posOut, chunkOut, stack, chunksDone } = this;
    to.state.set(state);
    to.stack = stack.map((i) => Int32Array.from(i));
    if (IV === B3_IV) {
      if (to.IV !== B3_IV)
        clean(to.IV);
      to.IV = B3_IV;
    } else if (to.IV === B3_IV) {
      to.IV = IV.slice();
    } else {
      to.IV.set(IV);
    }
    to.flags = flags;
    to.chunkPos = chunkPos;
    to.chunksDone = chunksDone;
    to.posOut = posOut;
    to.chunkOut = chunkOut;
    to.enableXOF = this.enableXOF;
    if (this.finished) {
      to.bufferOut32.set(this.bufferOut32);
    } else if (staleOutput) {
      clean(to.bufferOut32);
    }
    return to;
  }
  destroy() {
    this.destroyed = true;
    clean(this.state, this.buffer32, this.bufferOut32);
    if (this.IV !== B3_IV)
      clean(this.IV);
    clean(...this.stack);
  }
  // Root/XOF compression: rerun the same ROOT inputs with incrementing output
  // counter `t` and materialize all 16 output words.
  b2CompressOut() {
    const { state: s, pos, flags, buffer32, bufferOut32: out32 } = this;
    const outCounter = this.chunkOut++;
    const t0 = fromNumL(outCounter);
    const t1 = fromNumH(outCounter);
    swapWordsIfBE2(buffer32);
    b3Compress(buffer32, 0, s, out32, t0, t1, pos, flags, true);
    swapWordsIfBE2(buffer32);
    swapWordsIfBE2(out32);
    this.posOut = 0;
  }
  finish() {
    if (this.finished)
      return;
    this.finished = true;
    this.buffer.fill(0, this.pos);
    let flags = this.flags | B3_Flags.ROOT;
    if (this.stack.length) {
      flags |= B3_Flags.PARENT;
      swapWordsIfBE2(this.buffer32);
      this.compress(this.buffer32, 0, true);
      swapWordsIfBE2(this.buffer32);
      this.chunksDone = 0;
      this.pos = this.blockLen;
    } else {
      flags |= (!this.chunkPos ? B3_Flags.CHUNK_START : 0) | B3_Flags.CHUNK_END;
    }
    this.flags = flags;
    this.posOut = this.blockLen;
  }
  writeInto(out) {
    aexists(this, false);
    abytes(out);
    this.finish();
    const { blockLen, bufferOut } = this;
    for (let pos = 0, len = out.length; pos < len; ) {
      if (this.posOut >= blockLen)
        this.b2CompressOut();
      const take = Math.min(blockLen - this.posOut, len - pos);
      if (this.posOut === 0 && take === blockLen)
        out.set(bufferOut, pos);
      else
        for (let i = 0; i < take; i++)
          out[pos + i] = bufferOut[this.posOut + i];
      this.posOut += take;
      pos += take;
    }
    return out;
  }
  xofInto(out) {
    if (!this.enableXOF)
      throw new Error("no XOF after digest()");
    return this.writeInto(out);
  }
  xof(bytes) {
    return this.xofInto(new Uint8Array(_checkOutputLength(bytes, "bytes")));
  }
  digestInto(out) {
    aoutput(out, this);
    if (this.finished)
      throw new Error("digest() was already called");
    this.enableXOF = false;
    this.writeInto(out.length === this.outputLen ? out : out.subarray(0, this.outputLen));
    this.destroy();
  }
  digest() {
    aexists(this);
    return _digestOutput(this);
  }
};
var blake3 = /* @__PURE__ */ _wrapShortHash(
  /* @__PURE__ */ _createXOFHasher((opts) => new _BLAKE3(opts)),
  1024,
  b3HashChunk,
  true
);
export {
  blake3
};
