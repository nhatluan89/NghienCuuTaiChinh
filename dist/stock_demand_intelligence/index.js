var HTTPException = class extends Error {
  res;
  status;
  /**
  * Creates an instance of `HTTPException`.
  * @param status - HTTP status code for the exception. Defaults to 500.
  * @param options - Additional options for the exception.
  */
  constructor(status = 500, options) {
    super(options?.message, { cause: options?.cause });
    this.res = options?.res;
    this.status = status;
  }
  /**
  * Returns the response object associated with the exception.
  * If a response object is not provided, a new response is created with the error message and status code.
  * @returns The response object.
  */
  getResponse() {
    if (this.res) return new Response(this.res.body, {
      status: this.status,
      headers: this.res.headers
    });
    return new Response(this.message, { status: this.status });
  }
};
const GET_MATCH_RESULT = /* @__PURE__ */ Symbol();
const bufferToFormData = (arrayBuffer, contentType) => {
  return new Response(arrayBuffer, { headers: { "Content-Type": contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
};
const MAX_NESTED_OBJECTS = 1e4;
const isRawRequest = (request) => "headers" in request;
const parseBody = async (request, options = /* @__PURE__ */ Object.create(null)) => {
  const { all = false, dot = false } = options;
  const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded") return parseFormData(request, {
    all,
    dot
  });
  return {};
};
async function parseFormData(request, options) {
  if (!isRawRequest(request) && request.bodyCache.formData) return convertFormDataToBodyData(await request.bodyCache.formData, options);
  const headers = isRawRequest(request) ? request.headers : request.raw.headers;
  const arrayBuffer = await request.arrayBuffer();
  const formDataPromise = bufferToFormData(arrayBuffer, headers.get("Content-Type") || "");
  if (!isRawRequest(request)) request.bodyCache.formData = formDataPromise;
  const formData = await formDataPromise;
  if (formData) return convertFormDataToBodyData(formData, options);
  return {};
}
function convertFormDataToBodyData(formData, options) {
  const form = /* @__PURE__ */ Object.create(null);
  const nestingState = { count: 0 };
  formData.forEach((value, key) => {
    if (!(options.all || key.endsWith("[]"))) form[key] = value;
    else handleParsingAllValues(form, key, value);
  });
  if (options.dot) Object.entries(form).forEach(([key, value]) => {
    if (key.includes(".")) {
      handleParsingNestedValues(form, key, value, nestingState);
      delete form[key];
    }
  });
  return form;
}
const handleParsingAllValues = (form, key, value) => {
  if (form[key] !== void 0) {
    if (Array.isArray(form[key])) form[key].push(value);
    else form[key] = [form[key], value];
  } else if (!key.endsWith("[]")) form[key] = value;
  else form[key] = [value];
};
const handleParsingNestedValues = (form, key, value, state) => {
  if (/(?:^|\.)(?:__proto__|constructor\.prototype)\./.test(key)) return;
  let nestedForm = form;
  const keys = key.split(".", 34);
  if (keys.length > 33) throwNestingLimitExceeded();
  keys.forEach((key2, index) => {
    if (index === keys.length - 1) nestedForm[key2] = value;
    else {
      if (!nestedForm[key2] || typeof nestedForm[key2] !== "object" || Array.isArray(nestedForm[key2]) || nestedForm[key2] instanceof File) {
        if (state.count++ >= MAX_NESTED_OBJECTS) throwNestingLimitExceeded();
        nestedForm[key2] = /* @__PURE__ */ Object.create(null);
      }
      nestedForm = nestedForm[key2];
    }
  });
};
const throwNestingLimitExceeded = () => {
  throw new Error("Nesting limit exceeded");
};
const splitPath = (path) => {
  const paths = path.split("/");
  if (paths[0] === "") paths.shift();
  return paths;
};
const splitRoutingPath = (routePath2) => {
  const { groups, path } = extractGroupsFromPath(routePath2);
  const paths = splitPath(path);
  return replaceGroupMarks(paths, groups);
};
const extractGroupsFromPath = (path) => {
  const groups = [];
  path = path.replace(/\{[^}]+\}/g, (match2, index) => {
    const mark = `@${index}`;
    groups.push([mark, match2]);
    return mark;
  });
  return {
    groups,
    path
  };
};
const replaceGroupMarks = (paths, groups) => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i];
    for (let j = paths.length - 1; j >= 0; j--) if (paths[j].includes(mark)) {
      paths[j] = paths[j].replace(mark, groups[i][1]);
      break;
    }
  }
  return paths;
};
const patternCache = {};
const getPattern = (label, next) => {
  if (label === "*") return "*";
  const match2 = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
  if (match2) {
    const cacheKey = `${label}#${next}`;
    if (!patternCache[cacheKey]) {
      if (match2[2]) patternCache[cacheKey] = next && next[0] !== ":" && next[0] !== "*" ? [
        cacheKey,
        match2[1],
        new RegExp(`^(?:${match2[2]})(?=/${next})`)
      ] : [
        label,
        match2[1],
        new RegExp(`^(?:${match2[2]})$`)
      ];
      else patternCache[cacheKey] = [
        label,
        match2[1],
        true
      ];
    }
    return patternCache[cacheKey];
  }
  return null;
};
const tryDecode = (str, decoder) => {
  try {
    return decoder(str);
  } catch {
    return str.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match2) => {
      try {
        return decoder(match2);
      } catch {
        return match2;
      }
    });
  }
};
const decodeURIWithPreservedPercent = (value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value);
const getPath = (request) => {
  const url = request.url;
  const start = url.charCodeAt(0) === 47 ? 0 : url.indexOf("/", url.indexOf(":") + 4);
  let i = start;
  for (; i < url.length; i++) {
    const charCode = url.charCodeAt(i);
    if (charCode === 37) {
      const queryIndex = url.indexOf("?", i);
      const hashIndex = url.indexOf("#", i);
      const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
      const path = url.slice(start, end);
      const decoded = tryDecode(path, decodeURIWithPreservedPercent);
      if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
        const rewritten = new URL("http://localhost");
        rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
        if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded) return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
      }
      return decoded;
    } else if (charCode === 63 || charCode === 35) break;
  }
  return url.slice(start, i);
};
const getPathNoStrict = (request) => {
  const result = getPath(request);
  return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
};
const mergePath = (base, sub, ...rest) => {
  if (rest.length) sub = mergePath(sub, ...rest);
  return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
};
const checkOptionalParameter = (path) => {
  if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":")) return null;
  const segments = path.split("/");
  const results = [];
  let basePath = "";
  segments.forEach((segment) => {
    if (segment !== "" && !/\:/.test(segment)) basePath += "/" + segment;
    else if (/\:/.test(segment)) {
      if (segment.charCodeAt(segment.length - 1) === 63) {
        if (results.length === 0 && basePath === "") results.push("/");
        else results.push(basePath);
        const optionalSegment = segment.slice(0, -1);
        basePath += "/" + optionalSegment;
        results.push(basePath);
      } else basePath += "/" + segment;
    }
  });
  return results.filter((v, i, a) => a.indexOf(v) === i);
};
const tryDecodeURIComponent = (str) => str.indexOf("%") !== -1 ? tryDecode(str, decodeURIComponent_) : str;
const _decodeURI = (value) => {
  if (value.indexOf("+") !== -1) value = value.replace(/\+/g, " ");
  return tryDecodeURIComponent(value);
};
const _getQueryParam = (url, key, multiple) => {
  const hashIndex = url.indexOf("#", 8);
  if (hashIndex !== -1) url = url.slice(0, hashIndex);
  let encoded;
  if (!multiple && key && !/[%+&=]/.test(key)) {
    const queryIndex = url.indexOf("?", 8);
    let keyIndex2 = queryIndex;
    if (keyIndex2 === -1) return;
    if (!url.startsWith(key, keyIndex2 + 1)) keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    while (keyIndex2 !== -1) {
      const trailingKeyCode = url.charCodeAt(keyIndex2 + key.length + 1);
      if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
        if (keyIndex2 > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex2))) break;
        if (trailingKeyCode === 61) {
          const valueIndex = keyIndex2 + key.length + 2;
          const endIndex = url.indexOf("&", valueIndex);
          return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
        }
        return "";
      }
      keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    }
    encoded = /[%+]/.test(url);
    if (!encoded) return;
  }
  const results = /* @__PURE__ */ Object.create(null);
  encoded ??= /[%+]/.test(url);
  let keyIndex = url.indexOf("?", 8);
  while (keyIndex !== -1) {
    const nextKeyIndex = url.indexOf("&", keyIndex + 1);
    let valueIndex = url.indexOf("=", keyIndex);
    if (valueIndex > nextKeyIndex && nextKeyIndex !== -1) valueIndex = -1;
    let name = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
    if (encoded) name = _decodeURI(name);
    keyIndex = nextKeyIndex;
    if (name === "") continue;
    let value;
    if (valueIndex === -1) value = "";
    else {
      value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
      if (encoded) value = _decodeURI(value);
    }
    if (multiple) {
      if (!(results[name] && Array.isArray(results[name]))) results[name] = [];
      results[name].push(value);
    } else results[name] ??= value;
  }
  return key ? results[key] : results;
};
const getQueryParam = _getQueryParam;
const getQueryParams = (url, key) => {
  return _getQueryParam(url, key, true);
};
const decodeURIComponent_ = decodeURIComponent;
var HonoRequest = class {
  /**
  * `.raw` can get the raw Request object.
  *
  * @see {@link https://hono.dev/docs/api/request#raw}
  *
  * @example
  * ```ts
  * // For Cloudflare Workers
  * app.post('/', async (c) => {
  *   const metadata = c.req.raw.cf?.hostMetadata?
  *   ...
  * })
  * ```
  */
  raw;
  #validatedData;
  #matchResult;
  routeIndex = 0;
  /**
  * `.path` can get the pathname of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#path}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const pathname = c.req.path // `/about/me`
  * })
  * ```
  */
  path;
  bodyCache = {};
  constructor(request, path = "/", matchResult = [[]]) {
    this.raw = request;
    this.path = path;
    this.#matchResult = matchResult;
  }
  param(key) {
    return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
  }
  #getDecodedParam(key) {
    const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
    const param = this.#getParamValue(paramKey);
    return param && tryDecodeURIComponent(param);
  }
  #getAllDecodedParams() {
    const decoded = {};
    const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
    for (const key of keys) {
      const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
      if (value !== void 0) decoded[key] = tryDecodeURIComponent(value);
    }
    return decoded;
  }
  #getParamValue(paramKey) {
    return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
  }
  query(key) {
    return getQueryParam(this.url, key);
  }
  queries(key) {
    return getQueryParams(this.url, key);
  }
  header(name) {
    if (name) return this.raw.headers.get(name) ?? void 0;
    const headerData = /* @__PURE__ */ Object.create(null);
    this.raw.headers.forEach((value, key) => {
      headerData[key] = value;
    });
    return headerData;
  }
  async parseBody(options) {
    return parseBody(this, options);
  }
  #cachedBody = (key) => {
    const { bodyCache, raw } = this;
    const cachedBody = bodyCache[key];
    if (cachedBody) return cachedBody;
    for (const anyCachedKey in bodyCache) return bodyCache[anyCachedKey].then((body) => {
      if (anyCachedKey === "json") body = JSON.stringify(body);
      const contentType = anyCachedKey === "formData" ? void 0 : raw.headers.get("content-type");
      return new Response(body, { headers: contentType ? { "Content-Type": contentType } : void 0 })[key]();
    });
    return bodyCache[key] = raw[key]();
  };
  /**
  * `.json()` can parse Request body of type `application/json`
  *
  * @see {@link https://hono.dev/docs/api/request#json}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.json()
  * })
  * ```
  */
  json() {
    return this.#cachedBody("text").then((text) => JSON.parse(text));
  }
  /**
  * `.text()` can parse Request body of type `text/plain`
  *
  * @see {@link https://hono.dev/docs/api/request#text}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.text()
  * })
  * ```
  */
  text() {
    return this.#cachedBody("text");
  }
  /**
  * `.arrayBuffer()` parse Request body as an `ArrayBuffer`
  *
  * @see {@link https://hono.dev/docs/api/request#arraybuffer}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.arrayBuffer()
  * })
  * ```
  */
  arrayBuffer() {
    return this.#cachedBody("arrayBuffer");
  }
  /**
  * `.bytes()` parses the request body as a `Uint8Array`.
  *
  * @see {@link https://hono.dev/docs/api/request#bytes}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.bytes()
  * })
  * ```
  */
  bytes() {
    return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
  }
  /**
  * Parses the request body as a `Blob`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.blob();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#blob
  */
  blob() {
    return this.#cachedBody("blob");
  }
  /**
  * Parses the request body as `FormData`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.formData();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#formdata
  */
  formData() {
    return this.#cachedBody("formData");
  }
  /**
  * Adds validated data to the request.
  *
  * @param target - The target of the validation.
  * @param data - The validated data to add.
  */
  addValidatedData(target, data) {
    (this.#validatedData ??= {})[target] = data;
  }
  valid(target) {
    return this.#validatedData?.[target];
  }
  /**
  * `.url` can get the request url strings.
  *
  * @see {@link https://hono.dev/docs/api/request#url}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const url = c.req.url // `http://localhost:8787/about/me`
  *   ...
  * })
  * ```
  */
  get url() {
    return this.raw.url;
  }
  /**
  * `.method` can get the method name of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#method}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const method = c.req.method // `GET`
  * })
  * ```
  */
  get method() {
    return this.raw.method;
  }
  get [GET_MATCH_RESULT]() {
    return this.#matchResult;
  }
  /**
  * `.matchedRoutes` can return a matched route in the handler
  *
  * @deprecated
  *
  * Use matchedRoutes helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#matchedroutes}
  *
  * @example
  * ```ts
  * app.use('*', async function logger(c, next) {
  *   await next()
  *   c.req.matchedRoutes.forEach(({ handler, method, path }, i) => {
  *     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
  *     console.log(
  *       method,
  *       ' ',
  *       path,
  *       ' '.repeat(Math.max(10 - path.length, 0)),
  *       name,
  *       i === c.req.routeIndex ? '<- respond from here' : ''
  *     )
  *   })
  * })
  * ```
  */
  get matchedRoutes() {
    return this.#matchResult[0].map(([[, route]]) => route);
  }
  /**
  * `.routePath` can retrieve the path registered within the handler
  *
  * @deprecated
  *
  * Use routePath helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#routepath}
  *
  * @example
  * ```ts
  * app.get('/posts/:id', (c) => {
  *   return c.json({ path: c.req.routePath })
  * })
  * ```
  */
  get routePath() {
    return this.#matchResult[0].map(([[, route]]) => route)[this.routeIndex].path;
  }
};
const HtmlEscapedCallbackPhase = {
  Stringify: 1
};
const resolveCallback = async (str, phase, preserveCallbacks, context, buffer) => {
  if (typeof str === "object" && !(str instanceof String)) {
    if (!(str instanceof Promise)) str = str.toString();
    if (str instanceof Promise) str = await str;
  }
  const callbacks = str.callbacks;
  if (!callbacks?.length) return Promise.resolve(str);
  if (buffer) buffer[0] += str;
  else buffer = [str];
  const resStr = Promise.all(callbacks.map((c) => c({
    phase,
    buffer,
    context
  }))).then((res) => Promise.all(res.filter(Boolean).map((str2) => resolveCallback(str2, phase, false, context, buffer))).then(() => buffer[0]));
  return resStr;
};
const TEXT_PLAIN = "text/plain; charset=UTF-8";
const setDefaultContentType = (contentType, headers) => {
  return {
    "Content-Type": contentType,
    ...headers
  };
};
const createResponseInstance = (body, init) => new Response(body, init);
var Context = class {
  #rawRequest;
  #req;
  /**
  * `.env` can get bindings (environment variables, secrets, KV namespaces, D1 database, R2 bucket etc.) in Cloudflare Workers.
  *
  * @see {@link https://hono.dev/docs/api/context#env}
  *
  * @example
  * ```ts
  * // Environment object for Cloudflare Workers
  * app.get('*', async c => {
  *   const counter = c.env.COUNTER
  * })
  * ```
  */
  env = {};
  #var;
  finalized = false;
  /**
  * `.error` can get the error object from the middleware if the Handler throws an error.
  *
  * @see {@link https://hono.dev/docs/api/context#error}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   await next()
  *   if (c.error) {
  *     // do something...
  *   }
  * })
  * ```
  */
  error;
  #status;
  #executionCtx;
  #res;
  #layout;
  #renderer;
  #notFoundHandler;
  #preparedHeaders;
  #matchResult;
  #path;
  /**
  * Creates an instance of the Context class.
  *
  * @param req - The Request object.
  * @param options - Optional configuration options for the context.
  */
  constructor(req, options) {
    this.#rawRequest = req;
    if (options) {
      this.#executionCtx = options.executionCtx;
      this.env = options.env;
      this.#notFoundHandler = options.notFoundHandler;
      this.#path = options.path;
      this.#matchResult = options.matchResult;
    }
  }
  /**
  * `.req` is the instance of {@link HonoRequest}.
  */
  get req() {
    this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
    return this.#req;
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#event}
  * The FetchEvent associated with the current request.
  *
  * @throws Will throw an error if the context does not have a FetchEvent.
  */
  get event() {
    if (this.#executionCtx && "respondWith" in this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no FetchEvent");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#executionctx}
  * The ExecutionContext associated with the current request.
  *
  * @throws Will throw an error if the context does not have an ExecutionContext.
  */
  get executionCtx() {
    if (this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no ExecutionContext");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#res}
  * The Response object for the current request.
  */
  get res() {
    return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
  }
  /**
  * Sets the Response object for the current request.
  *
  * @param _res - The Response object to set.
  */
  set res(_res) {
    if (this.#res && _res) {
      _res = createResponseInstance(_res.body, _res);
      for (const [k, v] of this.#res.headers.entries()) {
        if (k === "content-type") continue;
        if (k === "set-cookie") {
          const cookies = this.#res.headers.getSetCookie();
          _res.headers.delete("set-cookie");
          for (const cookie of cookies) _res.headers.append("set-cookie", cookie);
        } else _res.headers.set(k, v);
      }
    }
    this.#res = _res;
    this.finalized = true;
  }
  /**
  * `.render()` can create a response within a layout.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   return c.render('Hello!')
  * })
  * ```
  */
  render = (...args) => {
    this.#renderer ??= (content) => this.html(content);
    return this.#renderer(...args);
  };
  /**
  * Sets the layout for the response.
  *
  * @param layout - The layout to set.
  * @returns The layout function.
  */
  setLayout = (layout) => this.#layout = layout;
  /**
  * Gets the current layout for the response.
  *
  * @returns The current layout function.
  */
  getLayout = () => this.#layout;
  /**
  * `.setRenderer()` can set the layout in the custom middleware.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```tsx
  * app.use('*', async (c, next) => {
  *   c.setRenderer((content) => {
  *     return c.html(
  *       <html>
  *         <body>
  *           <p>{content}</p>
  *         </body>
  *       </html>
  *     )
  *   })
  *   await next()
  * })
  * ```
  */
  setRenderer = (renderer) => {
    this.#renderer = renderer;
  };
  /**
  * `.header()` can set headers.
  *
  * @see {@link https://hono.dev/docs/api/context#header}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *
  *   // Append multiple headers using the append option (e.g. Vary)
  *   c.header('Vary', 'Accept-Encoding', { append: true })
  *   c.header('Vary', 'User-Agent', { append: true })
  *
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  header = (name, value, options) => {
    if (this.finalized && !this.#res.bodyUsed) this.#res = createResponseInstance(this.#res.body, this.#res);
    const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
    if (value === void 0) headers.delete(name);
    else if (options?.append) headers.append(name, value);
    else headers.set(name, value);
  };
  status = (status) => {
    this.#status = status;
  };
  /**
  * `.set()` can set the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   c.set('message', 'Hono is hot!!')
  *   await next()
  * })
  * ```
  */
  set = (key, value) => {
    this.#var ??= /* @__PURE__ */ new Map();
    this.#var.set(key, value);
  };
  /**
  * `.get()` can use the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   const message = c.get('message')
  *   return c.text(`The message is "${message}"`)
  * })
  * ```
  */
  get = (key) => {
    return this.#var ? this.#var.get(key) : void 0;
  };
  /**
  * `.var` can access the value of a variable.
  *
  * @see {@link https://hono.dev/docs/api/context#var}
  *
  * @example
  * ```ts
  * const result = c.var.client.oneMethod()
  * ```
  */
  get var() {
    if (!this.#var) return {};
    return Object.fromEntries(this.#var);
  }
  #newResponse(data, arg, headers) {
    let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
    if (typeof arg === "object" && arg.headers) {
      responseHeaders ??= new Headers();
      for (const [key, value] of new Headers(arg.headers)) if (key === "set-cookie") responseHeaders.append(key, value);
      else responseHeaders.set(key, value);
    }
    if (headers) {
      if (!responseHeaders) {
        let count = 0;
        for (const k in headers) if (++count > 1 || typeof headers[k] !== "string") {
          responseHeaders = new Headers();
          break;
        }
      }
      if (responseHeaders) for (const k in headers) {
        const v = headers[k];
        if (typeof v === "string") responseHeaders.set(k, v);
        else {
          responseHeaders.delete(k);
          for (const v2 of v) responseHeaders.append(k, v2);
        }
      }
    }
    const status = typeof arg === "number" ? arg : arg?.status ?? this.#status;
    return createResponseInstance(data, {
      status,
      headers: responseHeaders ?? headers
    });
  }
  newResponse = (...args) => this.#newResponse(...args);
  /**
  * `.body()` can return the HTTP response.
  * You can set headers with `.header()` and set HTTP status code with `.status`.
  * This can also be set in `.text()`, `.json()` and so on.
  *
  * @see {@link https://hono.dev/docs/api/context#body}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *   // Set HTTP status code
  *   c.status(201)
  *
  *   // Return the response body
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  body = (data, arg, headers) => this.#newResponse(data, arg, headers);
  /**
  * `.text()` can render text as `Content-Type:text/plain`.
  *
  * @see {@link https://hono.dev/docs/api/context#text}
  *
  * @example
  * ```ts
  * app.get('/say', (c) => {
  *   return c.text('Hello!')
  * })
  * ```
  */
  text = (text, arg, headers) => {
    return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text) : this.#newResponse(text, arg, setDefaultContentType(TEXT_PLAIN, headers));
  };
  /**
  * `.json()` can render JSON as `Content-Type:application/json`.
  *
  * @see {@link https://hono.dev/docs/api/context#json}
  *
  * @example
  * ```ts
  * app.get('/api', (c) => {
  *   return c.json({ message: 'Hello!' })
  * })
  * ```
  */
  json = (object, arg, headers) => {
    return this.#newResponse(JSON.stringify(object), arg, setDefaultContentType("application/json", headers));
  };
  html = (html, arg, headers) => {
    const res = (html2) => this.#newResponse(html2, arg, setDefaultContentType("text/html; charset=UTF-8", headers));
    return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
  };
  /**
  * `.redirect()` can Redirect, default status code is 302.
  *
  * @see {@link https://hono.dev/docs/api/context#redirect}
  *
  * @example
  * ```ts
  * app.get('/redirect', (c) => {
  *   return c.redirect('/')
  * })
  * app.get('/redirect-permanently', (c) => {
  *   return c.redirect('/', 301)
  * })
  * ```
  */
  redirect = (location, status) => {
    const locationString = String(location);
    this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
    return this.newResponse(null, status ?? 302);
  };
  /**
  * `.notFound()` can return the Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/context#notfound}
  *
  * @example
  * ```ts
  * app.get('/notfound', (c) => {
  *   return c.notFound()
  * })
  * ```
  */
  notFound = () => {
    this.#notFoundHandler ??= () => createResponseInstance();
    return this.#notFoundHandler(this);
  };
};
const compose = (middleware, onError, onNotFound) => {
  return (context, next) => {
    let index = -1;
    return dispatch(0);
    async function dispatch(i) {
      if (i <= index) throw new Error("next() called multiple times");
      index = i;
      let res;
      let isError = false;
      let handler;
      if (middleware[i]) {
        handler = middleware[i][0][0];
        context.req.routeIndex = i;
      } else handler = i === middleware.length && next || void 0;
      if (handler) try {
        res = await handler(context, () => dispatch(i + 1));
      } catch (err) {
        if (err instanceof Error && onError) {
          context.error = err;
          res = await onError(err, context);
          isError = true;
        } else throw err;
      }
      else if (context.finalized === false && onNotFound) res = await onNotFound(context);
      if (res && (context.finalized === false || isError)) context.res = res;
      return context;
    }
  };
};
const matchedRoutes = (c) => c.req[GET_MATCH_RESULT][0].map(([[, route]]) => route);
const routePath = (c, index) => matchedRoutes(c).at(c.req.routeIndex)?.path ?? "";
const METHODS = [
  "get",
  "post",
  "put",
  "delete",
  "options",
  "patch",
  "query"
];
const MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
var UnsupportedPathError = class extends Error {
};
const COMPOSED_HANDLER = "__COMPOSED_HANDLER";
const countTrailingSlashes = (path) => {
  let index = path.length;
  while (index > 0 && path.charCodeAt(index - 1) === 47) index--;
  return path.length - index;
};
const getPathPrefixLength = (c, pathPrefix, routePath2) => {
  if (!/[:*]/.test(pathPrefix)) return pathPrefix.length;
  const path = c.req.path;
  const matchResult = c.req[GET_MATCH_RESULT];
  const paramNames = /* @__PURE__ */ new Set();
  let length = 0;
  for (const part of splitRoutingPath(pathPrefix)) {
    if (part[0] === ":" && part.endsWith("}?")) throw new Error(`mount(): Optional regular expression parameters are not supported in "${routePath2}".`);
    const pattern = getPattern(part);
    if (pattern && pattern !== "*") {
      const name = pattern[1];
      if (paramNames.has(name)) throw new Error(`mount(): Duplicate path parameter "${name}" in "${routePath2}".`);
      paramNames.add(name);
    }
    if (pattern && pattern !== "*" && pattern[2] !== true) {
      const value = matchResult.length === 2 ? matchResult[1][matchResult[0][c.req.routeIndex][1][pattern[1]]] : matchResult[0][c.req.routeIndex][1][pattern[1]];
      length += value.length + 1;
    } else if (pattern || part.endsWith("*")) {
      const end = path.indexOf("/", length + 1);
      length = end === -1 ? path.length : end;
    } else length += part.length + 1;
  }
  return length;
};
const createMountedRequest = (c, pathPrefix, routePath2) => {
  if (/[^/]\*$/.test(routePath2)) throw new Error(`mount(): Wildcard must follow "/" in "${routePath2}".`);
  const prefixLength = getPathPrefixLength(c, pathPrefix, routePath2);
  const path = c.req.path.slice(prefixLength) || "/";
  if (prefixLength > c.req.path.length || path[0] !== "/" || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawUrl = c.req.raw.url;
  if (/^[^/?#]*\/\/[^/?#\\]*[?#\\]/.test(rawUrl)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawPathEnd = rawUrl.search(/[?#]/);
  const rawTrailingSlashes = countTrailingSlashes(rawPathEnd === -1 ? rawUrl : rawUrl.slice(0, rawPathEnd));
  if (rawTrailingSlashes > 1 && countTrailingSlashes(c.req.path) === rawTrailingSlashes - 1) throw new HTTPException(400, { message: "Invalid mounted path" });
  const url = new URL(rawUrl);
  url.pathname = path.replace(/[\\\t\n\r]/g, encodeURIComponent);
  if (path.includes("%")) {
    let decoded;
    try {
      decoded = decodeURI(path);
    } catch {
    }
    if (decoded === void 0) {
      if (tryDecode(url.pathname, (value) => decodeURI(value.replace(/%25/g, "%2525"))) !== path) throw new HTTPException(400, { message: "Invalid mounted path" });
    }
  }
  return new Request(url, c.req.raw);
};
const notFoundHandler = (c) => {
  return c.text("404 Not Found", 404);
};
const errorHandler = (err, c) => {
  if ("getResponse" in err) {
    const res = err.getResponse();
    return c.newResponse(res.body, res);
  }
  console.error(err);
  return c.text("Internal Server Error", 500);
};
var Hono$1 = class Hono {
  get;
  post;
  put;
  delete;
  options;
  patch;
  query;
  all;
  on;
  use;
  router;
  getPath;
  _basePath = "/";
  #path = "/";
  routes = [];
  constructor(options = {}) {
    [...METHODS, "all"].forEach((method) => {
      this[method] = (args1, ...args) => {
        const methodName = method.toUpperCase();
        if (typeof args1 === "string") this.#path = args1;
        else this.#addRoute(methodName, this.#path, args1);
        args.forEach((handler) => {
          this.#addRoute(methodName, this.#path, handler);
        });
        return this;
      };
    });
    this.on = (method, path, ...handlers) => {
      for (const p of [path].flat()) {
        this.#path = p;
        for (const m of [method].flat()) {
          const methodName = m.toUpperCase();
          for (const handler of handlers) this.#addRoute(methodName, this.#path, handler);
        }
      }
      return this;
    };
    this.use = (arg1, ...handlers) => {
      if (typeof arg1 === "string") this.#path = arg1;
      else {
        this.#path = "*";
        handlers.unshift(arg1);
      }
      handlers.forEach((handler) => {
        this.#addRoute("ALL", this.#path, handler);
      });
      return this;
    };
    const { strict, ...optionsWithoutStrict } = options;
    Object.assign(this, optionsWithoutStrict);
    this.getPath = strict ?? true ? options.getPath ?? getPath : getPathNoStrict;
  }
  #clone() {
    const clone = new Hono({
      router: this.router,
      getPath: this.getPath
    });
    clone.errorHandler = this.errorHandler;
    clone.#notFoundHandler = this.#notFoundHandler;
    clone.routes = this.routes;
    return clone;
  }
  #notFoundHandler = notFoundHandler;
  errorHandler = errorHandler;
  /**
  * `.route()` allows grouping other Hono instance in routes.
  *
  * @see {@link https://hono.dev/docs/api/routing#grouping}
  *
  * @param {string} path - base Path
  * @param {Hono} app - other Hono instance
  * @returns {Hono} routed Hono instance
  *
  * @example
  * ```ts
  * const app = new Hono()
  * const app2 = new Hono()
  *
  * app2.get("/user", (c) => c.text("user"))
  * app.route("/api", app2) // GET /api/user
  * ```
  */
  route(path, app2) {
    const subApp = this.basePath(path);
    app2.routes.map((r) => {
      let handler;
      if (app2.errorHandler === errorHandler) handler = r.handler;
      else {
        handler = async (c, next) => (await compose([], app2.errorHandler)(c, () => r.handler(c, next))).res;
        handler[COMPOSED_HANDLER] = r.handler;
      }
      subApp.#addRoute(r.method, r.path, handler, r.basePath);
    });
    return this;
  }
  /**
  * `.basePath()` allows base paths to be specified.
  *
  * @see {@link https://hono.dev/docs/api/routing#base-path}
  *
  * @param {string} path - base Path
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * const api = new Hono().basePath('/api')
  * ```
  */
  basePath(path) {
    const subApp = this.#clone();
    subApp._basePath = mergePath(this._basePath, path);
    return subApp;
  }
  /**
  * `.onError()` handles an error and returns a customized Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#error-handling}
  *
  * @param {ErrorHandler} handler - request Handler for error
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.onError((err, c) => {
  *   console.error(`${err}`)
  *   return c.text('Custom Error Message', 500)
  * })
  * ```
  */
  onError = (handler) => {
    this.errorHandler = handler;
    return this;
  };
  /**
  * `.notFound()` allows you to customize a Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#not-found}
  *
  * @param {NotFoundHandler} handler - request handler for not-found
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.notFound((c) => {
  *   return c.text('Custom 404 Message', 404)
  * })
  * ```
  */
  notFound = (handler) => {
    this.#notFoundHandler = handler;
    return this;
  };
  /**
  * `.mount()` allows you to mount applications built with other frameworks into your Hono application.
  *
  * @deprecated Use `mount()` from `hono/mount` instead. `.mount()` will be removed in v5.
  *
  * @see {@link https://hono.dev/docs/api/hono#mount}
  *
  * @param {string} path - base Path
  * @param {Function} applicationHandler - other Request Handler
  * @param {MountOptions} [options] - options of `.mount()`
  * @returns {Hono} mounted Hono instance
  * @throws {Error} If automatic request rewriting encounters duplicate path parameter names or an optional regular expression parameter.
  * @throws {HTTPException} With status 400 if automatic request rewriting cannot safely preserve the routed path.
  *
  * @example
  * ```ts
  * import { Router as IttyRouter } from 'itty-router'
  * import { Hono } from 'hono'
  * // Create itty-router application
  * const ittyRouter = IttyRouter()
  * // GET /itty-router/hello
  * ittyRouter.get('/hello', () => new Response('Hello from itty-router'))
  *
  * const app = new Hono()
  * app.mount('/itty-router', ittyRouter.handle)
  * ```
  *
  * @example
  * ```ts
  * const app = new Hono()
  * // Send the request to another application without modification.
  * app.mount('/app', anotherApp, {
  *   replaceRequest: (req) => req,
  * })
  * ```
  */
  mount(path, applicationHandler, options) {
    let replaceRequest;
    let optionHandler;
    if (options) {
      if (typeof options === "function") optionHandler = options;
      else {
        optionHandler = options.optionHandler;
        if (options.replaceRequest === false) replaceRequest = (request) => request;
        else replaceRequest = options.replaceRequest;
      }
    }
    const getOptions = optionHandler ? (c) => {
      const options2 = optionHandler(c);
      return Array.isArray(options2) ? options2 : [options2];
    } : (c) => {
      let executionContext = void 0;
      try {
        executionContext = c.executionCtx;
      } catch {
      }
      return [c.env, executionContext];
    };
    const defaultReplaceRequest = (c) => {
      const mountedRoutePath = routePath(c);
      return createMountedRequest(c, mountedRoutePath.replace(/\/?\*$/, ""), mountedRoutePath);
    };
    const handler = async (c, next) => {
      const res = await applicationHandler(replaceRequest ? replaceRequest(c.req.raw) : defaultReplaceRequest(c), ...getOptions(c));
      if (res) return res;
      await next();
    };
    this.#addRoute("ALL", mergePath(path, "*"), handler);
    return this;
  }
  #addRoute(method, path, handler, baseRoutePath) {
    path = mergePath(this._basePath, path);
    const r = {
      basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
      path,
      method,
      handler
    };
    this.router.add(method, path, [handler, r]);
    this.routes.push(r);
  }
  #handleError(err, c) {
    if (err instanceof Error) return this.errorHandler(err, c);
    throw err;
  }
  #dispatch(request, executionCtx, env, method) {
    if (method === "HEAD") return (async () => new Response(null, await this.#dispatch(request, executionCtx, env, "GET")))();
    const path = this.getPath(request, { env });
    const matchResult = this.router.match(method, path);
    const c = new Context(request, {
      path,
      matchResult,
      env,
      executionCtx,
      notFoundHandler: this.#notFoundHandler
    });
    if (matchResult[0].length === 1) {
      let res;
      try {
        res = matchResult[0][0][0][0](c, async () => {
          c.res = await this.#notFoundHandler(c);
        });
      } catch (err) {
        return this.#handleError(err, c);
      }
      return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
    }
    const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
    return (async () => {
      try {
        const context = await composed(c);
        if (!context.finalized) throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
        return context.res;
      } catch (err) {
        return this.#handleError(err, c);
      }
    })();
  }
  /**
  * `.fetch()` will be entry point of your app.
  *
  * @see {@link https://hono.dev/docs/api/hono#fetch}
  *
  * @param {Request} request - request Object of request
  * @param {Env} env - env Object
  * @param {ExecutionContext} executionCtx - context of execution
  * @returns {Response | Promise<Response>} response of request
  *
  */
  fetch = (request, ...rest) => {
    return this.#dispatch(request, rest[1], rest[0], request.method);
  };
  /**
  * `.request()` is a useful method for testing.
  * You can pass a URL or pathname to send a GET request.
  * app will return a Response object.
  * ```ts
  * test('GET /hello is ok', async () => {
  *   const res = await app.request('/hello')
  *   expect(res.status).toBe(200)
  * })
  * ```
  * @see https://hono.dev/docs/api/hono#request
  */
  request = (input, requestInit, Env, executionCtx) => {
    if (input instanceof Request) return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
    input = input.toString();
    return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
  };
  /**
  * `.fire()` automatically adds a global fetch event listener.
  * This can be useful for environments that adhere to the Service Worker API, such as non-ES module Cloudflare Workers.
  * @deprecated
  * Use `fire` from `hono/service-worker` instead.
  * ```ts
  * import { Hono } from 'hono'
  * import { fire } from 'hono/service-worker'
  *
  * const app = new Hono()
  * // ...
  * fire(app)
  * ```
  * @see https://hono.dev/docs/api/hono#fire
  * @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
  * @see https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/
  */
  fire = () => {
    addEventListener("fetch", (event) => {
      event.respondWith(this.#dispatch(event.request, event, void 0, event.request.method));
    });
  };
};
const createNullObject = () => /* @__PURE__ */ Object.create(null);
const emptyParam = [];
function match(method, path) {
  const matchers = this.buildAllMatchers();
  const match2 = ((method2, path2) => {
    const matcher = matchers[method2] || matchers["ALL"];
    const staticMatch = matcher[2][path2];
    if (staticMatch) return staticMatch;
    const match3 = path2.match(matcher[0]);
    if (!match3) return [[], emptyParam];
    const index = match3.indexOf("", 1);
    return [matcher[1][index], match3];
  });
  this.match = match2;
  return match2(method, path);
}
const LABEL_REG_EXP_STR = "[^/]+";
const ONLY_WILDCARD_REG_EXP_STR = "[^]*";
const TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
const PATH_ERROR = /* @__PURE__ */ Symbol();
const regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
function compareKey(a, b) {
  if (a.length === 1) return b.length === 1 ? a < b ? -1 : 1 : -1;
  if (b.length === 1) return 1;
  if (a === "[^]*" || a === "(?:|/[^]*)") return b === "[^]*" ? -1 : 1;
  else if (b === "[^]*" || b === "(?:|/[^]*)") return -1;
  if (a === "[^/]+") return 1;
  else if (b === "[^/]+") return -1;
  return a.length === b.length ? a < b ? -1 : 1 : b.length - a.length;
}
var Node$1 = class Node {
  #index;
  #varIndex;
  #children = createNullObject();
  insert(tokens, index, paramMap, context, keys) {
    let node = this;
    for (let i = 0, len = tokens.length; i < len; i++) {
      const token = tokens[i];
      const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
        "",
        "",
        ONLY_WILDCARD_REG_EXP_STR
      ] : [
        "",
        "",
        LABEL_REG_EXP_STR
      ] : null : token === "/*" ? [
        "",
        "",
        TAIL_WILDCARD_REG_EXP_STR
      ] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
      let nextNode;
      if (pattern) {
        const name = pattern[1];
        let regexpStr = pattern[2] || "[^/]+";
        if (name && pattern[2]) {
          if (new RegExp(regexpStr).test("")) throw PATH_ERROR;
          regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, "(?:");
          if (/\((?!\?:)/.test(regexpStr)) throw PATH_ERROR;
          if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) throw PATH_ERROR;
        }
        keys.push(regexpStr);
        nextNode = node.#children[regexpStr];
        if (!nextNode) {
          if (regexpStr !== "[^]*" && regexpStr !== "(?:|/[^]*)") {
            for (const k in node.#children) if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          }
          nextNode = node.#children[regexpStr] = new Node();
        }
        if (name !== "") {
          nextNode.#varIndex ??= context.varIndex++;
          paramMap.push([name, nextNode.#varIndex]);
        }
      } else {
        keys.push(token);
        nextNode = node.#children[token];
        if (!nextNode) {
          for (const k in node.#children) if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          nextNode = node.#children[token] = new Node();
        }
      }
      node = nextNode;
    }
    if (node.#index !== void 0) throw PATH_ERROR;
    node.#index = index;
  }
  buildRegExpStr() {
    const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
      const c = this.#children[k];
      const childStr = c.buildRegExpStr();
      return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
    }).filter(Boolean);
    if (typeof this.#index === "number" && this.#index !== -1) strList.unshift(`#${this.#index}`);
    if (strList.length === 0) return "";
    if (strList.length === 1) return strList[0];
    return "(?:" + strList.join("|") + ")";
  }
};
var Trie = class {
  #context = { varIndex: 0 };
  #root = new Node$1();
  #index = 0;
  paths = createNullObject();
  insert(path, isStatic) {
    const keys = [];
    if (isStatic) {
      this.#root.insert(path.split(""), -1, [], this.#context, keys);
      this.paths[path] = [
        -1,
        [],
        keys
      ];
      return;
    }
    const paramAssoc = [];
    const groups = [];
    let markedPath = path;
    for (let i = 0; ; ) {
      let replaced = false;
      markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
        const mark = `@\\${i}`;
        groups[i] = [mark, m];
        i++;
        replaced = true;
        return mark;
      });
      if (!replaced) break;
    }
    const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const [mark] = groups[i];
      for (let j = tokens.length - 1; j >= 0; j--) if (tokens[j].indexOf(mark) !== -1) {
        tokens[j] = tokens[j].replace(mark, groups[i][1]);
        break;
      }
    }
    this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
    this.paths[path] = [
      this.#index++,
      paramAssoc,
      keys
    ];
  }
  buildRegExp() {
    let regexp = this.#root.buildRegExpStr();
    if (regexp === "") return [
      /^$/,
      [],
      []
    ];
    let captureIndex = 0;
    const indexReplacementMap = [];
    const paramReplacementMap = [];
    regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
      if (handlerIndex !== void 0) {
        indexReplacementMap[++captureIndex] = Number(handlerIndex);
        return "$()";
      }
      if (paramIndex !== void 0) {
        paramReplacementMap[Number(paramIndex)] = ++captureIndex;
        return "";
      }
      return "";
    });
    return [
      new RegExp(`^${regexp}`),
      indexReplacementMap,
      paramReplacementMap
    ];
  }
};
function endsWithWildcard(keys) {
  const tail = keys[keys.length - 1];
  return tail === "[^]*" || tail === "(?:|/[^]*)";
}
function covers(wildcard, target) {
  const last = wildcard.length - 1;
  for (let i = 0; i < last; i++) if (wildcard[i] !== target[i]) return false;
  return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
var RegExpRouter = class {
  name = "RegExpRouter";
  #handlers;
  #tries;
  constructor() {
    this.#handlers = { ["ALL"]: [] };
    this.#tries = { ["ALL"]: new Trie() };
  }
  #insertPath(method, path) {
    try {
      this.#tries[method].insert(path, !/\*|\/:/.test(path));
    } catch (e) {
      throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
    }
  }
  add(method, path, handler) {
    const handlers = this.#handlers;
    if (!handlers) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    const tries = this.#tries;
    if (!handlers[method]) {
      tries[method] = new Trie();
      handlers[method] = [...handlers["ALL"]];
      for (const p in tries["ALL"].paths) this.#insertPath(method, p);
    }
    if (path === "/*") path = "*";
    const methods = method === "ALL" ? Object.keys(handlers) : [method];
    const paths = checkOptionalParameter(path) || [path];
    for (const path2 of paths) for (const m of methods) {
      if (!tries[m].paths[path2]) this.#insertPath(m, path2);
      handlers[m].push([handler, path2]);
    }
  }
  match = match;
  buildAllMatchers() {
    const matchers = createNullObject();
    for (const method of Object.keys(this.#handlers)) matchers[method] = this.#buildMatcher(method);
    this.#handlers = this.#tries = void 0;
    return matchers;
  }
  #buildMatcher(method) {
    const handlers = this.#handlers[method];
    const trie = this.#tries[method];
    const staticMap = createNullObject();
    const handlerData = [];
    const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
    const own = createNullObject();
    const entries = handlers.map(([h, p], i) => {
      (own[p] ??= []).push(i);
      return [h, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
        map[key] = paramReplacementMap[varIndex];
        return map;
      }, createNullObject())];
    });
    const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
    for (const path in trie.paths) {
      const [index, , keys] = trie.paths[path];
      const indexes = [...own[path]];
      for (const p of wildcards) if (p !== path && covers(trie.paths[p][2], keys)) indexes.push(...own[p]);
      const data = indexes.sort((a, b) => a - b).map((i) => entries[i]);
      if (index === -1) {
        const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
        staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
      } else handlerData[index] = data;
    }
    return [
      regexp,
      indexReplacementMap.map((i) => handlerData[i]),
      staticMap
    ];
  }
};
var SmartRouter = class {
  name = "SmartRouter";
  #routers = [];
  #routes = [];
  constructor(init) {
    this.#routers = init.routers;
  }
  add(method, path, handler) {
    if (!this.#routes) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    this.#routes.push([
      method,
      path,
      handler
    ]);
  }
  match(method, path) {
    if (!this.#routes) throw new Error("Fatal error");
    const routers = this.#routers;
    const routes = this.#routes;
    const len = routers.length;
    let i = 0;
    let res;
    for (; i < len; i++) {
      const router = routers[i];
      try {
        for (let i2 = 0, len2 = routes.length; i2 < len2; i2++) router.add(...routes[i2]);
        res = router.match(method, path);
      } catch (e) {
        if (e instanceof UnsupportedPathError) continue;
        throw e;
      }
      this.match = router.match.bind(router);
      this.#routers = [router];
      this.#routes = void 0;
      break;
    }
    if (i === len) throw new Error("Fatal error");
    this.name = `SmartRouter + ${this.activeRouter.name}`;
    return res;
  }
  get activeRouter() {
    if (this.#routes || this.#routers.length !== 1) throw new Error("No active router has been determined yet.");
    return this.#routers[0];
  }
};
const emptyParams = createNullObject();
let order = 0;
var Node2 = class Node3 {
  #methods = [];
  #children = createNullObject();
  #patterns = [];
  #pattern;
  #params = emptyParams;
  insert(method, path, handler) {
    let curNode = this;
    const parts = splitRoutingPath(path);
    const possibleKeys = /* @__PURE__ */ new Set();
    let i = 0;
    for (const p of parts) {
      const nextP = parts[++i];
      const pattern = getPattern(p, nextP) || (nextP === void 0 && p && p.indexOf("*") === p.length - 1 ? p : null);
      const isParam = Array.isArray(pattern);
      const key = isParam ? pattern[0] : pattern || p;
      const child = curNode.#children[key] ||= new Node3();
      if (pattern && !child.#pattern) {
        child.#pattern = pattern;
        curNode.#patterns.push(child);
      }
      curNode = child;
      if (isParam) possibleKeys.add(pattern[1]);
    }
    const methodMap = createNullObject();
    methodMap[method] = {
      handler,
      possibleKeys: [...possibleKeys],
      score: ++order
    };
    curNode.#methods.push(methodMap);
  }
  #pushHandlerSets(handlerSets, node, method, nodeParams, params) {
    for (let i = 0, len = node.#methods.length; i < len; i++) {
      const m = node.#methods[i];
      const handlerSet = m[method] || m["ALL"];
      if (handlerSet) {
        handlerSet.params = createNullObject();
        handlerSets.push(handlerSet);
        for (let i2 = 0, len2 = handlerSet.possibleKeys.length; i2 < len2; i2++) {
          const key = handlerSet.possibleKeys[i2];
          handlerSet.params[key] = params?.[key] && !i2 ? params[key] : nodeParams[key] ?? params?.[key];
        }
      }
    }
  }
  search(method, path) {
    const handlerSets = [];
    this.#params = emptyParams;
    let curNodes = [this];
    const parts = splitPath(path);
    const curNodesQueue = [];
    const len = parts.length;
    let partOffsets = null;
    for (let i = 0; i < len; i++) {
      const part = parts[i];
      const isLast = i === len - 1;
      const tempNodes = [];
      for (let j = 0, len2 = curNodes.length; j < len2; j++) {
        const node = curNodes[j];
        const nextNode = node.#children[part];
        if (nextNode) {
          nextNode.#params = node.#params;
          if (isLast) {
            if (nextNode.#children["*"]) this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
            this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
          } else tempNodes.push(nextNode);
        }
        for (const child of node.#patterns) {
          const pattern = child.#pattern;
          const params = node.#params === emptyParams ? {} : { ...node.#params };
          if (typeof pattern === "string") {
            if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
              this.#pushHandlerSets(handlerSets, child, method, node.#params);
              if (pattern === "*") {
                child.#params = params;
                tempNodes.push(child);
              }
            }
            continue;
          }
          const [, name, matcher] = pattern;
          if (!part && matcher === true) continue;
          if (matcher !== true) {
            if (!partOffsets) {
              partOffsets = [];
              let offset = path[0] === "/" ? 1 : 0;
              for (let p = 0; p < len; p++) {
                partOffsets[p] = offset;
                offset += parts[p].length + 1;
              }
            }
            const restPathString = path.slice(partOffsets[i]);
            const m = matcher.exec(restPathString);
            if (m) {
              if (!Object.hasOwn(params, name)) params[name] = m[0];
              this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
              if (m[0].length === restPathString.length && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
              for (const _ in child.#children) {
                child.#params = params;
                const componentCount = m[0].match(/\//g)?.length ?? 0;
                (curNodesQueue[componentCount] ||= []).push(child);
                break;
              }
              continue;
            }
          }
          if (matcher === true || matcher.test(part)) {
            if (!Object.hasOwn(params, name)) params[name] = part;
            if (isLast) {
              this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
              if (child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
            } else {
              child.#params = params;
              tempNodes.push(child);
            }
          }
        }
      }
      const shifted = curNodesQueue.shift();
      curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
    }
    if (handlerSets[1]) handlerSets.sort((a, b) => {
      return a.score - b.score;
    });
    return [handlerSets.map(({ handler, params }) => [handler, params])];
  }
};
var TrieRouter = class {
  name = "TrieRouter";
  #node = new Node2();
  add(method, path, handler) {
    for (const result of checkOptionalParameter(path) || [path]) this.#node.insert(method, result, handler);
  }
  match(method, path) {
    return this.#node.search(method, path);
  }
};
var Hono2 = class extends Hono$1 {
  /**
  * Creates an instance of the Hono class.
  *
  * @param options - Optional configuration options for the Hono instance.
  */
  constructor(options = {}) {
    super(options);
    this.router = options.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
  }
};
const validCookieNameRegEx = /^[\w!#$%&'*.^`|~+-]+$/;
const relaxedCookieNameRegEx = /^[!#-:<>-[\]-~]+$/;
const validCookieValueRegEx = /^[ !#-:<-[\]-~]*$/;
const trimCookieWhitespace = (value) => {
  let start = 0;
  let end = value.length;
  while (start < end) {
    const charCode = value.charCodeAt(start);
    if (charCode !== 32 && charCode !== 9) break;
    start++;
  }
  while (end > start) {
    const charCode = value.charCodeAt(end - 1);
    if (charCode !== 32 && charCode !== 9) break;
    end--;
  }
  return start === 0 && end === value.length ? value : value.slice(start, end);
};
const parse = (cookie, name) => {
  if (name && cookie.indexOf(name) === -1) return {};
  const pairs = cookie.split(";");
  const parsedCookie = /* @__PURE__ */ Object.create(null);
  for (const pairStr of pairs) {
    const valueStartPos = pairStr.indexOf("=");
    if (valueStartPos === -1) continue;
    const cookieName = trimCookieWhitespace(pairStr.substring(0, valueStartPos));
    if (name && name !== cookieName || !relaxedCookieNameRegEx.test(cookieName) || cookieName in parsedCookie) continue;
    let cookieValue = trimCookieWhitespace(pairStr.substring(valueStartPos + 1));
    if (cookieValue.length >= 2 && cookieValue.startsWith('"') && cookieValue.endsWith('"')) cookieValue = cookieValue.slice(1, -1);
    if (validCookieValueRegEx.test(cookieValue)) {
      parsedCookie[cookieName] = tryDecodeURIComponent(cookieValue);
      if (name) break;
    }
  }
  return parsedCookie;
};
const _serialize = (name, value, opt = {}) => {
  if (!validCookieNameRegEx.test(name)) throw new Error("Invalid cookie name");
  let cookie = `${name}=${value}`;
  if (/^__secure-/i.test(name) && !opt.secure) throw new Error("__Secure- Cookie must have Secure attributes");
  if (/^__host-/i.test(name)) {
    if (!opt.secure) throw new Error("__Host- Cookie must have Secure attributes");
    if (opt.path !== "/") throw new Error('__Host- Cookie must have Path attributes with "/"');
    if (opt.domain) throw new Error("__Host- Cookie must not have Domain attributes");
  }
  for (const key of [
    "domain",
    "path",
    "sameSite",
    "priority"
  ]) if (opt[key] && /[;\r\n]/.test(opt[key])) throw new Error(`${key} must not contain ";", "\\r", or "\\n"`);
  if (opt && typeof opt.maxAge === "number" && opt.maxAge >= 0) {
    if (opt.maxAge > 3456e4) throw new Error("Cookies Max-Age SHOULD NOT be greater than 400 days (34560000 seconds) in duration.");
    cookie += `; Max-Age=${opt.maxAge | 0}`;
  }
  if (opt.domain && opt.prefix !== "host") cookie += `; Domain=${opt.domain}`;
  if (opt.path) cookie += `; Path=${opt.path}`;
  if (opt.expires) {
    if (opt.expires.getTime() - Date.now() > 3456e7) throw new Error("Cookies Expires SHOULD NOT be greater than 400 days (34560000 seconds) in the future.");
    cookie += `; Expires=${opt.expires.toUTCString()}`;
  }
  if (opt.httpOnly) cookie += "; HttpOnly";
  if (opt.secure) cookie += "; Secure";
  if (opt.sameSite) cookie += `; SameSite=${opt.sameSite.charAt(0).toUpperCase() + opt.sameSite.slice(1)}`;
  if (opt.priority) cookie += `; Priority=${opt.priority.charAt(0).toUpperCase() + opt.priority.slice(1)}`;
  if (opt.partitioned) {
    if (!opt.secure) throw new Error("Partitioned Cookie must have Secure attributes");
    cookie += "; Partitioned";
  }
  return cookie;
};
const serialize = (name, value, opt) => {
  value = encodeURIComponent(value);
  return _serialize(name, value, opt);
};
const getCookie = (c, key, prefix) => {
  const cookie = c.req.raw.headers.get("Cookie");
  {
    if (!cookie) return;
    let finalKey = key;
    if (prefix === "secure") finalKey = "__Secure-" + key;
    else if (prefix === "host") finalKey = "__Host-" + key;
    return parse(cookie, finalKey)[finalKey];
  }
};
const generateCookie = (name, value, opt) => {
  let cookie;
  if (opt?.prefix === "secure") cookie = serialize("__Secure-" + name, value, {
    path: "/",
    ...opt,
    secure: true
  });
  else if (opt?.prefix === "host") cookie = serialize("__Host-" + name, value, {
    ...opt,
    path: "/",
    secure: true,
    domain: void 0
  });
  else cookie = serialize(name, value, {
    path: "/",
    ...opt
  });
  return cookie;
};
const setCookie = (c, name, value, opt) => {
  const cookie = generateCookie(name, value, opt);
  c.header("Set-Cookie", cookie, { append: true });
};
const deleteCookie = (c, name, opt) => {
  const deletedCookie = getCookie(c, name, opt?.prefix);
  setCookie(c, name, "", {
    ...opt,
    maxAge: 0
  });
  return deletedCookie;
};
function getRuntimeSecret(env, key) {
  const val = Reflect.get(env, key);
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : void 0;
}
const encoder = new TextEncoder();
async function timingSafeEqualText(a, b) {
  const key = await crypto.subtle.generateKey(
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const [sigA, sigB] = await Promise.all([
    crypto.subtle.sign("HMAC", key, encoder.encode(a)),
    crypto.subtle.sign("HMAC", key, encoder.encode(b))
  ]);
  const bytesA = new Uint8Array(sigA);
  const bytesB = new Uint8Array(sigB);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}
async function getSigningKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}
function toBase64Url(bytes) {
  let str = "";
  for (const byte of bytes) str += String.fromCharCode(byte);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - input.length % 4) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function createSessionToken(secret, ttlSeconds = 60 * 60 * 24 * 7) {
  const exp = Math.floor(Date.now() / 1e3) + ttlSeconds;
  const payload = JSON.stringify({ role: "admin", exp, nonce: crypto.randomUUID() });
  const payloadB64 = toBase64Url(encoder.encode(payload));
  const key = await getSigningKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sig));
  return `${payloadB64}.${sigB64}`;
}
async function verifySessionToken(token, secret) {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;
  try {
    const key = await getSigningKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      encoder.encode(payloadB64)
    );
    if (!valid) return false;
    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
    if (decoded.role !== "admin" || typeof decoded.exp !== "number") return false;
    return decoded.exp > Math.floor(Date.now() / 1e3);
  } catch {
    return false;
  }
}
const NEED_RULES = [
  {
    category: "Phân bổ tài sản",
    keywords: ["phân bổ", "tỷ trọng", "chia tiền", "vào mã nào", "tiền nhàn rỗi", "danh mục"],
    hypothesis: "H2"
  },
  {
    category: "Quản trị rủi ro",
    keywords: ["cắt lỗ", "margin", "cháy tài khoản", "âm nặng", "rủi ro", "kẹp hàng", "đòn bẩy"],
    hypothesis: "H2"
  },
  {
    category: "Bảo toàn lợi nhuận",
    keywords: ["chốt lời", "mất lãi", "trả lại thị trường", "giữ lãi", "bảo toàn"],
    hypothesis: "H2"
  },
  {
    category: "Quản trị vốn",
    keywords: ["đi vốn", "all in", "trung bình giá", "dca", "chia lệnh", "vốn lớn"],
    hypothesis: "H5"
  },
  {
    category: "Tâm lý đầu tư",
    keywords: ["fomo", "hoảng loạn", "hội nhóm", "room vip", "lùa gà", "tin đồn", "mất phương hướng"],
    hypothesis: "H4"
  },
  {
    category: "Thiếu thời gian nghiên cứu",
    keywords: ["bận", "không có thời gian", "làm văn phòng", "theo dõi bảng điện", "ủy thác"],
    hypothesis: "H3"
  }
];
function classifyDiscussionText(rawText) {
  const lower = rawText.toLowerCase();
  let need_category = "Phân tích thị trường";
  let hypothesis_id = "H1";
  for (const rule of NEED_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      need_category = rule.category;
      hypothesis_id = rule.hypothesis;
      break;
    }
  }
  let segment_code = "B";
  if (lower.includes("tiền nhàn rỗi") || lower.includes("mới có tiền") || lower.includes("chưa biết phân bổ")) {
    segment_code = "A";
  } else if (lower.includes("tài khoản lớn") || lower.includes("vài tỷ") || lower.includes("vốn lớn")) {
    segment_code = "C";
  } else if (lower.includes("mất lãi") || lower.includes("chốt lời") || lower.includes("bảo toàn")) {
    segment_code = "D";
  } else if (lower.includes("bận") || lower.includes("không có thời gian")) {
    segment_code = "E";
  } else if (lower.includes("fomo") || lower.includes("hội nhóm") || lower.includes("room")) {
    segment_code = "F";
  }
  const paidKeywords = ["đã đóng tiền", "đã mua khóa học", "thuê tư vấn", "trả phí", "phí room"];
  const seekingKeywords = ["tìm người tư vấn", "có ai nhận tư vấn", "hỏi giá", "nên học ai", "dịch vụ nào"];
  const selfSolveKeywords = ["tự học", "miễn phí", "không cần thuê", "tự đọc báo cáo", "không trả tiền"];
  const hasPaid = paidKeywords.some((kw) => lower.includes(kw));
  const hasSeeking = seekingKeywords.some((kw) => lower.includes(kw));
  const isContradicting = selfSolveKeywords.some((kw) => lower.includes(kw));
  let evidence_level = "E1";
  if (hasPaid) evidence_level = "E4";
  else if (hasSeeking) evidence_level = "E3";
  let existing_solution = "Chưa nêu rõ";
  if (lower.includes("room") || lower.includes("zalo")) existing_solution = "Room/Hội nhóm Zalo";
  else if (lower.includes("môi giới") || lower.includes("broker")) existing_solution = "Môi giới chứng khoán";
  else if (lower.includes("khóa học")) existing_solution = "Khóa học đầu tư";
  else if (lower.includes("tự")) existing_solution = "Tự nghiên cứu";
  const severeWords = ["cháy", "âm 50%", "mất trắng", "nợ", "hoảng loạn", "stress", "thua lỗ nặng"];
  const severity = severeWords.some((kw) => lower.includes(kw)) ? 5 : hasSeeking || hasPaid ? 4 : 3;
  const trimmed = rawText.trim().replace(/\s+/g, " ");
  const pain_summary = trimmed.length > 160 ? `${trimmed.slice(0, 157)}...` : trimmed;
  return {
    pain_summary,
    need_category,
    segment_code,
    severity,
    existing_solution,
    active_seeking: hasPaid || hasSeeking,
    evidence_level,
    hypothesis_id,
    stance: isContradicting ? "contradicting" : "supporting"
  };
}
const PROMO_INDICATORS = [
  "cam kết lợi nhuận",
  "x2 tài khoản",
  "inbox zalo nhận phím hàng",
  "khuyến mãi khóa học",
  "đăng ký ngay hôm nay",
  "miễn phí 100% phím lệnh"
];
function isValidPublicHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host.endsWith(".local") || host.startsWith("10.") || host.startsWith("192.168.")) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
async function verifySingleEvidenceSource(params) {
  if (params.isDuplicate) {
    return {
      id: params.id,
      verification_status: "duplicate",
      http_status: null,
      verification_note: "Trùng URL nguồn hoặc nội dung trích dẫn với bằng chứng đã có (Loop 1)."
    };
  }
  const lowerQuote = params.raw_quote.toLowerCase();
  if (PROMO_INDICATORS.some((p) => lowerQuote.includes(p))) {
    return {
      id: params.id,
      verification_status: "promo",
      http_status: null,
      verification_note: "Phát hiện dấu hiệu nội dung quảng cáo/phím hàng, loại khỏi bằng chứng nhu cầu thật (Loop 1)."
    };
  }
  if (params.source_url.startsWith("interview://") || params.source_url.startsWith("offer://")) {
    return {
      id: params.id,
      verification_status: "verified",
      http_status: 200,
      verification_note: "Bằng chứng nội bộ từ phỏng vấn trực tiếp hoặc phễu thử nghiệm thương mại."
    };
  }
  if (!isValidPublicHttpUrl(params.source_url)) {
    return {
      id: params.id,
      verification_status: "unverifiable",
      http_status: null,
      verification_note: "URL nguồn không hợp lệ hoặc không phải địa chỉ công khai."
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5e3);
    const res = await fetch(params.source_url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "StockDemandVerifier/1.0" }
    });
    clearTimeout(timer);
    if (res.ok || res.status === 403 || res.status === 405) {
      return {
        id: params.id,
        verification_status: res.ok ? "verified" : "unverifiable",
        http_status: res.status,
        verification_note: res.ok ? `HTTP ${res.status}: URL nguồn tồn tại và phản hồi bình thường.` : `HTTP ${res.status}: Nền tảng chặn bot kiểm tra tự động, cần đối chiếu thủ công.`
      };
    }
    return {
      id: params.id,
      verification_status: "unverifiable",
      http_status: res.status,
      verification_note: `HTTP ${res.status}: Không thể xác minh nguồn tồn tại.`
    };
  } catch (err) {
    return {
      id: params.id,
      verification_status: "unverifiable",
      http_status: null,
      verification_note: `Lỗi kết nối khi kiểm tra nguồn: ${err instanceof Error ? err.message : "Timeout"}`
    };
  }
}
function detectPlatform(url) {
  const lower = url.toLowerCase();
  if (lower.includes("facebook.com")) return "Facebook";
  if (lower.includes("reddit.com")) return "Reddit";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "YouTube";
  if (lower.includes("tiktok.com")) return "TikTok";
  if (lower.includes("f319") || lower.includes("fireant") || lower.includes("voz")) return "Forum";
  return "Other";
}
async function searchPublicDiscussionsWithTavily(query, tavilyApiKey) {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: tavilyApiKey,
      query,
      search_depth: "basic",
      max_results: 8,
      include_answer: false
    })
  });
  if (!res.ok) {
    throw new Error(`Tavily search failed (${res.status})`);
  }
  const data = await res.json();
  return (data.results ?? []).filter((r) => Boolean(r.url && r.content)).map((r) => ({
    title: r.title ?? "Thảo luận công khai",
    url: r.url ?? "",
    content: r.content ?? ""
  }));
}
async function analyzeWithGeminiOrFallback(params) {
  if (!params.geminiApiKey) {
    const drafts2 = params.items.map((item) => {
      const c = classifyDiscussionText(item.content);
      return {
        title: item.title,
        source_url: item.url,
        source_platform: detectPlatform(item.url),
        raw_quote: item.content.slice(0, 600),
        pain_summary: c.pain_summary,
        need_category: c.need_category,
        segment_code: c.segment_code,
        capital_tier: "Chưa rõ",
        investor_type: "Chưa rõ",
        severity: c.severity,
        existing_solution: c.existing_solution,
        active_seeking: c.active_seeking,
        evidence_level: c.evidence_level,
        hypothesis_id: c.hypothesis_id,
        stance: c.stance
      };
    });
    return { drafts: drafts2, mode: "rule_based" };
  }
  const prompt = `Bạn là Senior Market Research Analyst theo đúng AGENTS.md.
Nhiệm vụ: Phân tích danh sách thảo luận công khai dưới đây về đầu tư chứng khoán tại Việt Nam.
QUY TẮC NGHIÊM NGẶT:
- Không bịa số liệu, không tạo quote không có trong dữ liệu đầu vào.
- Chỉ gắn E0..E4 (E1: 1 người nêu vấn đề; E2: nhiều người lặp lại; E3: chủ động tìm giải pháp trả phí; E4: đã từng trả tiền cho giải pháp tương tự). Không được gắn E5.
- Luôn kiểm tra xem đoạn thảo luận đó ủng hộ (supporting) hay phản bác (contradicting) giả thuyết H1..H5.

Đầu vào JSON:
${JSON.stringify(params.items)}

Trả về JSON array các object có đúng các trường:
title, source_url, raw_quote, pain_summary, need_category (1 trong: Quản trị vốn, Phân bổ tài sản, Phân tích thị trường, Tâm lý đầu tư, Quản trị rủi ro, Bảo toàn lợi nhuận, Thiếu thời gian nghiên cứu), segment_code (A|B|C|D|E|F), capital_tier (Nhỏ|Trung bình|Lớn|Chưa rõ), investor_type (Bán thời gian|Toàn thời gian|Chưa rõ), severity (1-5), existing_solution, active_seeking (boolean), evidence_level (E0|E1|E2|E3|E4), hypothesis_id (H1|H2|H3|H4|H5), stance (supporting|contradicting|neutral).`;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      params.geminiApiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini API failed (${res.status})`);
  }
  const json = await res.json();
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
  const parsed = JSON.parse(text);
  const drafts = parsed.map((row, idx) => {
    const fallbackItem = params.items[idx] ?? params.items[0];
    const fallback = classifyDiscussionText(row.raw_quote ?? fallbackItem?.content ?? "");
    const safeLevel = row.evidence_level && ["E0", "E1", "E2", "E3", "E4"].includes(row.evidence_level) ? row.evidence_level : fallback.evidence_level;
    return {
      title: row.title ?? fallbackItem?.title ?? "Thảo luận",
      source_url: row.source_url ?? fallbackItem?.url ?? "",
      source_platform: detectPlatform(row.source_url ?? fallbackItem?.url ?? ""),
      raw_quote: (row.raw_quote ?? fallbackItem?.content ?? "").slice(0, 600),
      pain_summary: row.pain_summary ?? fallback.pain_summary,
      need_category: row.need_category ?? fallback.need_category,
      segment_code: row.segment_code ?? fallback.segment_code,
      capital_tier: row.capital_tier ?? "Chưa rõ",
      investor_type: row.investor_type ?? "Chưa rõ",
      severity: typeof row.severity === "number" ? Math.min(5, Math.max(1, row.severity)) : fallback.severity,
      existing_solution: row.existing_solution ?? fallback.existing_solution,
      active_seeking: Boolean(row.active_seeking ?? fallback.active_seeking),
      evidence_level: safeLevel,
      hypothesis_id: row.hypothesis_id ?? fallback.hypothesis_id,
      stance: row.stance ?? fallback.stance
    };
  });
  return { drafts, mode: "gemini" };
}
const app = new Hono2();
const DEFAULT_LOCAL_PASSCODE = "123456";
const SESSION_COOKIE_NAME = "sdi_admin_session";
function getAdminSecret(env) {
  return getRuntimeSecret(env, "ADMIN_PASSCODE") ?? DEFAULT_LOCAL_PASSCODE;
}
function getSigningSecret(env) {
  return `sdi-hmac-${getAdminSecret(env)}`;
}
app.onError((err, c) => {
  console.error(
    JSON.stringify({
      event: "worker_error",
      path: c.req.path,
      message: err.message
    })
  );
  return c.json({ ok: false, error: err.message || "Lỗi máy chủ nội bộ" }, 500);
});
app.get("/api/health", async (c) => {
  const row = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM specs").first();
  return c.json({ ok: true, specsCount: row?.cnt ?? 0, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
});
app.get("/api/offers", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT slug, code, name, tagline, target_segment, value_proposition, deliverables, price_label, price_vnd, duration_label, is_active, views_count FROM offers WHERE is_active = 1 ORDER BY code ASC"
  ).all();
  const offers = results.map((o) => ({
    ...o,
    deliverables: JSON.parse(o.deliverables)
  }));
  return c.json({ ok: true, offers });
});
app.post("/api/offers/:slug/view", async (c) => {
  const slug = c.req.param("slug");
  await c.env.DB.prepare("UPDATE offers SET views_count = views_count + 1 WHERE slug = ?").bind(slug).run();
  return c.json({ ok: true });
});
app.post("/api/leads", async (c) => {
  const body = await c.req.json();
  const required = [
    "offer_slug",
    "full_name",
    "contact_channel",
    "capital_tier",
    "last_difficulty",
    "how_handled",
    "loss_time_or_money",
    "past_paid_solution",
    "why_unsatisfied",
    "hiring_trigger"
  ];
  for (const field of required) {
    const val = body[field];
    if (typeof val !== "string" || val.trim().length === 0) {
      return c.json({ ok: false, error: `Vui lòng điền đầy đủ thông tin: ${field}` }, 400);
    }
  }
  const turnstileSecret = getRuntimeSecret(c.env, "TURNSTILE_SECRET_KEY");
  if (turnstileSecret) {
    const token = typeof body.turnstile_token === "string" ? body.turnstile_token : "";
    if (!token) {
      return c.json({ ok: false, error: "Vui lòng xác nhận chống bot (Turnstile)." }, 400);
    }
    const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: turnstileSecret, response: token })
    });
    const verifyData = await verifyRes.json();
    if (!verifyData.success) {
      return c.json({ ok: false, error: "Xác minh Turnstile không hợp lệ." }, 403);
    }
  }
  const id = crypto.randomUUID();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const offerSlug = String(body.offer_slug).trim();
  const utmSource = typeof body.utm_source === "string" && body.utm_source.trim() ? body.utm_source.trim() : "direct";
  const segmentGuess = typeof body.segment_guess === "string" && ["A", "B", "C", "D", "E", "F"].includes(body.segment_guess) ? body.segment_guess : "B";
  const preferredFormat = typeof body.preferred_format === "string" && body.preferred_format.trim() ? body.preferred_format.trim() : "1 buổi 1:1 (2h)";
  await c.env.DB.prepare(
    `INSERT INTO funnel_leads (
      id, offer_slug, utm_source, full_name, contact_channel, segment_guess, capital_tier,
      last_difficulty, how_handled, loss_time_or_money, past_paid_solution, why_unsatisfied,
      hiring_trigger, preferred_format, stage, paid_amount_vnd, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'responded', 0, '', ?, ?)`
  ).bind(
    id,
    offerSlug,
    utmSource,
    String(body.full_name).trim(),
    String(body.contact_channel).trim(),
    segmentGuess,
    String(body.capital_tier).trim(),
    String(body.last_difficulty).trim(),
    String(body.how_handled).trim(),
    String(body.loss_time_or_money).trim(),
    String(body.past_paid_solution).trim(),
    String(body.why_unsatisfied).trim(),
    String(body.hiring_trigger).trim(),
    preferredFormat,
    now,
    now
  ).run();
  const pastPaid = String(body.past_paid_solution).toLowerCase();
  const hadPastPaid = !pastPaid.includes("chưa") && !pastPaid.includes("không") && pastPaid.length > 3;
  await c.env.DB.prepare(
    `INSERT INTO evidences (
      id, title, source_url, source_platform, collected_date, raw_quote, pain_summary,
      need_category, segment_code, capital_tier, investor_type, severity,
      existing_solution, active_seeking, evidence_level, hypothesis_id, stance,
      verification_status, http_status, verification_note, created_at
    ) VALUES (?, ?, ?, 'OfferTest', ?, ?, ?, 'Quản trị rủi ro', ?, ?, 'Bán thời gian', 4, ?, 1, ?, 'H3', 'supporting', 'verified', 200, 'Ghi nhận trực tiếp từ form chẩn đoán Phase 4.', ?)`
  ).bind(
    crypto.randomUUID(),
    `Khảo sát ${offerSlug.toUpperCase()} - ${String(body.full_name).trim()}`,
    `offer://${offerSlug}/${id}`,
    now.slice(0, 10),
    `Khó khăn gần nhất: ${String(body.last_difficulty).trim()} | Đã trả phí trước đây: ${String(body.past_paid_solution).trim()} | Trigger thuê tư vấn: ${String(body.hiring_trigger).trim()}`,
    String(body.last_difficulty).trim().slice(0, 180),
    segmentGuess,
    String(body.capital_tier).trim(),
    String(body.how_handled).trim(),
    hadPastPaid ? "E4" : "E3",
    now
  ).run();
  console.log(JSON.stringify({ event: "lead_created", id, offerSlug, segmentGuess }));
  return c.json({ ok: true, id });
});
app.get("/api/admin/session", async (c) => {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  const usingDefaultPasscode = !getRuntimeSecret(c.env, "ADMIN_PASSCODE");
  if (!token) {
    return c.json({ ok: true, authenticated: false, usingDefaultPasscode });
  }
  const authenticated = await verifySessionToken(token, getSigningSecret(c.env));
  return c.json({ ok: true, authenticated, usingDefaultPasscode });
});
app.post("/api/admin/login", async (c) => {
  const body = await c.req.json();
  const input = typeof body.passcode === "string" ? body.passcode : "";
  const expected = getAdminSecret(c.env);
  const matched = await timingSafeEqualText(input, expected);
  if (!matched) {
    return c.json({ ok: false, error: "Mật khẩu quản trị không đúng." }, 401);
  }
  const token = await createSessionToken(getSigningSecret(c.env));
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: new URL(c.req.url).protocol === "https:"
  });
  return c.json({ ok: true });
});
app.post("/api/admin/logout", (c) => {
  deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
  return c.json({ ok: true });
});
app.use("/api/admin/*", async (c, next) => {
  if (c.req.path === "/api/admin/session" || c.req.path === "/api/admin/login" || c.req.path === "/api/admin/logout") {
    return next();
  }
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (!token || !await verifySessionToken(token, getSigningSecret(c.env))) {
    return c.json({ ok: false, error: "Yêu cầu đăng nhập quản trị." }, 401);
  }
  return next();
});
app.get("/api/admin/overview", async (c) => {
  const [evidencesByLevel, verifyStats, planStats, funnelStats, offersRes, competitorRow] = await Promise.all([
    c.env.DB.prepare("SELECT evidence_level, COUNT(*) as cnt FROM evidences GROUP BY evidence_level").all(),
    c.env.DB.prepare("SELECT verification_status, COUNT(*) as cnt FROM evidences GROUP BY verification_status").all(),
    c.env.DB.prepare("SELECT status, COUNT(*) as cnt FROM plan_tasks GROUP BY status").all(),
    c.env.DB.prepare("SELECT stage, COUNT(*) as cnt, COALESCE(SUM(paid_amount_vnd), 0) as revenue FROM funnel_leads GROUP BY stage").all(),
    c.env.DB.prepare("SELECT slug, code, name, views_count FROM offers ORDER BY code ASC").all(),
    c.env.DB.prepare("SELECT COUNT(*) as cnt FROM competitors").first()
  ]);
  const totalViews = offersRes.results.reduce((acc, o) => acc + (o.views_count || 0), 0);
  const hasGemini = Boolean(getRuntimeSecret(c.env, "GEMINI_API_KEY"));
  const hasTavily = Boolean(getRuntimeSecret(c.env, "TAVILY_API_KEY"));
  const hasCustomPasscode = Boolean(getRuntimeSecret(c.env, "ADMIN_PASSCODE"));
  return c.json({
    ok: true,
    integrations: { hasGemini, hasTavily, hasCustomPasscode },
    evidencesByLevel: evidencesByLevel.results,
    verifyStats: verifyStats.results,
    planStats: planStats.results,
    funnelStats: funnelStats.results,
    offers: offersRes.results,
    totalViews,
    competitorsCount: competitorRow?.cnt ?? 0
  });
});
app.get("/api/admin/specs", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM specs ORDER BY id ASC").all();
  return c.json({ ok: true, specs: results });
});
app.put("/api/admin/specs/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  if (typeof body.content !== "string") {
    return c.json({ ok: false, error: "Nội dung spec không hợp lệ." }, 400);
  }
  await c.env.DB.prepare(
    "UPDATE specs SET content = ?, version = version + 1, updated_at = ? WHERE id = ?"
  ).bind(body.content, (/* @__PURE__ */ new Date()).toISOString(), id).run();
  return c.json({ ok: true });
});
app.get("/api/admin/plan", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM plan_tasks ORDER BY phase ASC, id ASC").all();
  return c.json({ ok: true, tasks: results });
});
app.patch("/api/admin/plan/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const allowed = ["pending", "in_progress", "done", "blocked"];
  if (!body.status || !allowed.includes(body.status)) {
    return c.json({ ok: false, error: "Trạng thái không hợp lệ." }, 400);
  }
  await c.env.DB.prepare("UPDATE plan_tasks SET status = ?, updated_at = ? WHERE id = ?").bind(body.status, (/* @__PURE__ */ new Date()).toISOString(), id).run();
  return c.json({ ok: true });
});
app.get("/api/admin/evidences", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM evidences ORDER BY created_at DESC LIMIT 200"
  ).all();
  return c.json({ ok: true, evidences: results });
});
app.post("/api/admin/evidences", async (c) => {
  const body = await c.req.json();
  const rawQuote = typeof body.raw_quote === "string" ? body.raw_quote.trim() : "";
  const sourceUrl = typeof body.source_url === "string" ? body.source_url.trim() : "";
  if (!rawQuote || !sourceUrl) {
    return c.json({ ok: false, error: "Bắt buộc có nội dung trích dẫn và URL nguồn (AGENTS.md)." }, 400);
  }
  const auto = classifyDiscussionText(rawQuote);
  const requestedLevel = typeof body.evidence_level === "string" ? body.evidence_level : auto.evidence_level;
  const safeLevel = requestedLevel === "E5" ? "E4" : requestedLevel;
  const id = crypto.randomUUID();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  await c.env.DB.prepare(
    `INSERT INTO evidences (
      id, title, source_url, source_platform, collected_date, raw_quote, pain_summary,
      need_category, segment_code, capital_tier, investor_type, severity,
      existing_solution, active_seeking, evidence_level, hypothesis_id, stance,
      verification_status, http_status, verification_note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, '', ?)`
  ).bind(
    id,
    typeof body.title === "string" && body.title.trim() ? body.title.trim() : auto.pain_summary.slice(0, 60),
    sourceUrl,
    typeof body.source_platform === "string" ? body.source_platform : "Other",
    typeof body.collected_date === "string" ? body.collected_date : now.slice(0, 10),
    rawQuote,
    typeof body.pain_summary === "string" && body.pain_summary.trim() ? body.pain_summary.trim() : auto.pain_summary,
    typeof body.need_category === "string" ? body.need_category : auto.need_category,
    typeof body.segment_code === "string" ? body.segment_code : auto.segment_code,
    typeof body.capital_tier === "string" ? body.capital_tier : "Chưa rõ",
    typeof body.investor_type === "string" ? body.investor_type : "Chưa rõ",
    typeof body.severity === "number" ? body.severity : auto.severity,
    typeof body.existing_solution === "string" ? body.existing_solution : auto.existing_solution,
    body.active_seeking ? 1 : auto.active_seeking ? 1 : 0,
    safeLevel,
    typeof body.hypothesis_id === "string" ? body.hypothesis_id : auto.hypothesis_id,
    typeof body.stance === "string" ? body.stance : auto.stance,
    now
  ).run();
  return c.json({ ok: true, id });
});
app.delete("/api/admin/evidences/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM evidences WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});
app.post("/api/admin/research/run", async (c) => {
  const body = await c.req.json();
  const tavilyKey = getRuntimeSecret(c.env, "TAVILY_API_KEY");
  const geminiKey = getRuntimeSecret(c.env, "GEMINI_API_KEY");
  let inputItems = [];
  if (body.mode === "web_search") {
    if (!tavilyKey) {
      return c.json(
        {
          ok: false,
          needsKey: "TAVILY_API_KEY",
          error: "Chưa cấu hình TAVILY_API_KEY để AI tự tìm kiếm công khai trên web. Bạn vẫn có thể dán link & nội dung thảo luận thật ở chế độ 'Phân tích dữ liệu dán vào'."
        },
        400
      );
    }
    const query = typeof body.query === "string" && body.query.trim() ? body.query.trim() : "tư vấn đầu tư chứng khoán mất phương hướng quản trị vốn Việt Nam";
    inputItems = await searchPublicDiscussionsWithTavily(query, tavilyKey);
  } else {
    inputItems = (body.raw_items ?? []).filter((i) => i.url?.trim() && i.content?.trim()).map((i) => ({
      title: i.title?.trim() || "Thảo luận thu thập",
      url: i.url.trim(),
      content: i.content.trim()
    }));
  }
  if (inputItems.length === 0) {
    return c.json({ ok: false, error: "Không có dữ liệu đầu vào hợp lệ để phân tích." }, 400);
  }
  const { drafts, mode } = await analyzeWithGeminiOrFallback({
    items: inputItems,
    geminiApiKey: geminiKey
  });
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const stmt = c.env.DB.prepare(
    `INSERT INTO evidences (
      id, title, source_url, source_platform, collected_date, raw_quote, pain_summary,
      need_category, segment_code, capital_tier, investor_type, severity,
      existing_solution, active_seeking, evidence_level, hypothesis_id, stance,
      verification_status, http_status, verification_note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, '', ?)`
  );
  await c.env.DB.batch(
    drafts.map(
      (d) => stmt.bind(
        crypto.randomUUID(),
        d.title,
        d.source_url,
        d.source_platform,
        now.slice(0, 10),
        d.raw_quote,
        d.pain_summary,
        d.need_category,
        d.segment_code,
        d.capital_tier,
        d.investor_type,
        d.severity,
        d.existing_solution,
        d.active_seeking ? 1 : 0,
        d.evidence_level,
        d.hypothesis_id,
        d.stance,
        now
      )
    )
  );
  return c.json({ ok: true, inserted: drafts.length, analyzerMode: mode });
});
app.post("/api/admin/evidences/verify-sources", async (c) => {
  const { results: allRows } = await c.env.DB.prepare(
    "SELECT id, source_url, raw_quote, verification_status FROM evidences ORDER BY created_at ASC"
  ).all();
  const seenUrls = /* @__PURE__ */ new Set();
  const pendingRows = [];
  for (const row of allRows) {
    const normalizedUrl = row.source_url.trim().toLowerCase();
    const isDup = seenUrls.has(normalizedUrl);
    seenUrls.add(normalizedUrl);
    if (row.verification_status === "pending") {
      pendingRows.push({
        id: row.id,
        source_url: row.source_url,
        raw_quote: row.raw_quote,
        isDuplicate: isDup
      });
    }
  }
  const batch = pendingRows.slice(0, 15);
  const outcomes = await Promise.all(batch.map((item) => verifySingleEvidenceSource(item)));
  if (outcomes.length > 0) {
    const stmt = c.env.DB.prepare(
      "UPDATE evidences SET verification_status = ?, http_status = ?, verification_note = ? WHERE id = ?"
    );
    await c.env.DB.batch(
      outcomes.map((o) => stmt.bind(o.verification_status, o.http_status, o.verification_note, o.id))
    );
  }
  return c.json({ ok: true, checked: outcomes.length, remainingPending: Math.max(0, pendingRows.length - outcomes.length) });
});
app.get("/api/admin/hypotheses", async (c) => {
  const [hyps, counts] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM hypotheses ORDER BY id ASC").all(),
    c.env.DB.prepare(
      `SELECT hypothesis_id, stance, verification_status, COUNT(*) as cnt
       FROM evidences
       WHERE hypothesis_id IS NOT NULL
       GROUP BY hypothesis_id, stance, verification_status`
    ).all()
  ]);
  const enriched = hyps.results.map((h) => {
    const id = String(h.id);
    const matching = counts.results.filter((r) => r.hypothesis_id === id && r.verification_status === "verified");
    const supportingVerified = matching.filter((r) => r.stance === "supporting").reduce((acc, r) => acc + r.cnt, 0);
    const contradictingVerified = matching.filter((r) => r.stance === "contradicting").reduce((acc, r) => acc + r.cnt, 0);
    return {
      ...h,
      supportingVerified,
      contradictingVerified,
      verificationGatePassed: supportingVerified >= 1 && contradictingVerified >= 1
    };
  });
  return c.json({ ok: true, hypotheses: enriched });
});
app.patch("/api/admin/hypotheses/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  if (body.status === "supported") {
    const counts = await c.env.DB.prepare(
      `SELECT stance, COUNT(*) as cnt FROM evidences
       WHERE hypothesis_id = ? AND verification_status = 'verified'
       GROUP BY stance`
    ).bind(id).all();
    const sup = counts.results.find((r) => r.stance === "supporting")?.cnt ?? 0;
    const con = counts.results.find((r) => r.stance === "contradicting")?.cnt ?? 0;
    if (sup < 1 || con < 1) {
      return c.json(
        {
          ok: false,
          error: "VERIFICATION.md (Loop 3): Không thể kết luận giả thuyết 'Đạt/Ủng hộ' khi chưa có tối thiểu 1 bằng chứng ủng hộ VÀ 1 bằng chứng phản bác đã xác minh."
        },
        400
      );
    }
  }
  await c.env.DB.prepare(
    "UPDATE hypotheses SET status = COALESCE(?, status), confidence = COALESCE(?, confidence), unknowns = COALESCE(?, unknowns), next_experiment = COALESCE(?, next_experiment), updated_at = ? WHERE id = ?"
  ).bind(
    body.status ?? null,
    body.confidence ?? null,
    body.unknowns ?? null,
    body.next_experiment ?? null,
    (/* @__PURE__ */ new Date()).toISOString(),
    id
  ).run();
  return c.json({ ok: true });
});
app.get("/api/admin/competitors", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM competitors ORDER BY created_at DESC").all();
  return c.json({ ok: true, competitors: results });
});
app.post("/api/admin/competitors", async (c) => {
  const body = await c.req.json();
  if (!body.name?.trim() || !body.product?.trim()) {
    return c.json({ ok: false, error: "Cần nhập tên đối thủ và sản phẩm." }, 400);
  }
  const id = crypto.randomUUID();
  await c.env.DB.prepare(
    `INSERT INTO competitors (id, name, category, product, public_price, target_customer, value_promise, differentiator, limitations, source_url, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id,
    body.name.trim(),
    body.category || "Khác",
    body.product.trim(),
    body.public_price || "Không công khai",
    body.target_customer || "Nhà đầu tư cá nhân",
    body.value_promise || "",
    body.differentiator || "",
    body.limitations || "",
    body.source_url || "",
    (/* @__PURE__ */ new Date()).toISOString()
  ).run();
  return c.json({ ok: true, id });
});
app.delete("/api/admin/competitors/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM competitors WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});
app.get("/api/admin/leads", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM funnel_leads ORDER BY created_at DESC").all();
  return c.json({ ok: true, leads: results });
});
app.patch("/api/admin/leads/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const allowedStages = ["reached", "responded", "discovery", "booked", "paid", "satisfied"];
  if (body.stage && !allowedStages.includes(body.stage)) {
    return c.json({ ok: false, error: "Giai đoạn phễu không hợp lệ." }, 400);
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  await c.env.DB.prepare(
    "UPDATE funnel_leads SET stage = COALESCE(?, stage), paid_amount_vnd = COALESCE(?, paid_amount_vnd), notes = COALESCE(?, notes), updated_at = ? WHERE id = ?"
  ).bind(
    body.stage ?? null,
    typeof body.paid_amount_vnd === "number" ? body.paid_amount_vnd : null,
    typeof body.notes === "string" ? body.notes : null,
    now,
    id
  ).run();
  if ((body.stage === "paid" || body.stage === "satisfied") && (body.paid_amount_vnd ?? 0) > 0) {
    const lead = await c.env.DB.prepare("SELECT * FROM funnel_leads WHERE id = ?").bind(id).first();
    if (lead) {
      const existingE5 = await c.env.DB.prepare(
        "SELECT id FROM evidences WHERE source_url = ? AND evidence_level = 'E5'"
      ).bind(`offer://${lead.offer_slug}/${id}`).first();
      if (!existingE5) {
        await c.env.DB.prepare(
          `INSERT INTO evidences (
            id, title, source_url, source_platform, collected_date, raw_quote, pain_summary,
            need_category, segment_code, capital_tier, investor_type, severity,
            existing_solution, active_seeking, evidence_level, hypothesis_id, stance,
            verification_status, http_status, verification_note, created_at
          ) VALUES (?, ?, ?, 'OfferTest', ?, ?, ?, 'Quản trị rủi ro', ?, ?, 'Bán thời gian', 5, 'Thử nghiệm 1:1', 1, 'E5', 'H3', 'supporting', 'verified', 200, ?, ?)`
        ).bind(
          crypto.randomUUID(),
          `[E5 Thanh toán thật] ${lead.offer_slug.toUpperCase()} - ${lead.full_name}`,
          `offer://${lead.offer_slug}/${id}`,
          now.slice(0, 10),
          `Khách hàng đã thanh toán ${body.paid_amount_vnd}đ cho ${lead.offer_slug}. Vấn đề: ${lead.last_difficulty}`,
          `Thanh toán ${body.paid_amount_vnd}đ cho giải pháp ${lead.offer_slug}`,
          lead.segment_guess,
          lead.capital_tier,
          `Bằng chứng E5 xác thực từ thanh toán thực tế (${body.paid_amount_vnd}đ).`,
          now
        ).run();
      }
    }
  }
  return c.json({ ok: true });
});
app.get("/api/admin/decision", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM segment_scores ORDER BY segment_code ASC").all();
  return c.json({ ok: true, segments: results });
});
app.put("/api/admin/decision/:segmentCode", async (c) => {
  const code = c.req.param("segmentCode");
  const body = await c.req.json();
  const clamp = (v) => typeof v === "number" ? Math.min(5, Math.max(0, Math.round(v))) : 0;
  await c.env.DB.prepare(
    `UPDATE segment_scores SET
      pain_score = ?, frequency_score = ?, urgency_score = ?, wtp_score = ?,
      reachability_score = ?, delivery_score = ?, retention_score = ?,
      decision = ?, rationale = ?, updated_at = ?
     WHERE segment_code = ?`
  ).bind(
    clamp(body.pain_score),
    clamp(body.frequency_score),
    clamp(body.urgency_score),
    clamp(body.wtp_score),
    clamp(body.reachability_score),
    clamp(body.delivery_score),
    clamp(body.retention_score),
    typeof body.decision === "string" ? body.decision : "PENDING",
    typeof body.rationale === "string" ? body.rationale : "",
    (/* @__PURE__ */ new Date()).toISOString(),
    code
  ).run();
  return c.json({ ok: true });
});
app.get("/api/admin/export/markdown", async (c) => {
  const [hyps, evs, comps, leads, segs] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM hypotheses ORDER BY id ASC").all(),
    c.env.DB.prepare("SELECT * FROM evidences ORDER BY evidence_level DESC, created_at DESC").all(),
    c.env.DB.prepare("SELECT * FROM competitors ORDER BY created_at DESC").all(),
    c.env.DB.prepare("SELECT * FROM funnel_leads ORDER BY created_at DESC").all(),
    c.env.DB.prepare("SELECT * FROM segment_scores ORDER BY segment_code ASC").all()
  ]);
  const paidCount = leads.results.filter((l) => l.stage === "paid" || l.stage === "satisfied").length;
  const totalRev = leads.results.reduce((acc, l) => acc + Number(l.paid_amount_vnd || 0), 0);
  const md = [
    `# BÁO CÁO NGHIÊN CỨU & KIỂM CHỨNG THỊ TRƯỜNG`,
    `Ngày xuất: ${(/* @__PURE__ */ new Date()).toISOString()}`,
    ``,
    `## 1. Tóm tắt bằng chứng (Evidence Vault)`,
    `- Tổng số bản ghi bằng chứng: ${evs.results.length}`,
    `- Số bản ghi đã xác minh nguồn (Loop 1): ${evs.results.filter((e) => e.verification_status === "verified").length}`,
    `- Số bằng chứng E4/E5 (trả phí): ${evs.results.filter((e) => e.evidence_level === "E4" || e.evidence_level === "E5").length}`,
    ``,
    `## 2. Kết quả Phễu Thương mại (Phase 4)`,
    `- Tổng phản hồi: ${leads.results.length}`,
    `- Số người thanh toán thực tế (E5): ${paidCount}`,
    `- Tổng doanh thu thử nghiệm: ${totalRev.toLocaleString("vi-VN")}đ`,
    ``,
    `## 3. Kiểm chứng Giả thuyết (H1–H5)`,
    ...hyps.results.map(
      (h) => `- **${h.id}** [${h.status} | tin cậy: ${h.confidence}]: ${h.statement}
  - Chưa biết: ${h.unknowns}`
    ),
    ``,
    `## 4. Đối thủ & Giải pháp thay thế (${comps.results.length})`,
    ...comps.results.map(
      (cp) => `- **${cp.name}** (${cp.category}) — Giá: ${cp.public_price} | Hạn chế: ${cp.limitations}`
    ),
    ``,
    `## 5. Quyết định theo Phân khúc (Phase 5)`,
    ...segs.results.map(
      (s) => `- **Nhóm ${s.segment_code} (${s.segment_name})**: Kết luận **${s.decision}** — ${s.rationale}`
    )
  ].join("\n");
  return new Response(md, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'attachment; filename="final_market_report.md"'
    }
  });
});
app.get("/api/admin/export/csv", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM evidences ORDER BY created_at DESC").all();
  const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const header = [
    "id",
    "collected_date",
    "source_platform",
    "source_url",
    "segment_code",
    "need_category",
    "evidence_level",
    "stance",
    "verification_status",
    "pain_summary",
    "raw_quote"
  ].join(",");
  const rows = results.map(
    (r) => [
      r.id,
      r.collected_date,
      r.source_platform,
      r.source_url,
      r.segment_code,
      r.need_category,
      r.evidence_level,
      r.stance,
      r.verification_status,
      r.pain_summary,
      r.raw_quote
    ].map(escapeCsv).join(",")
  );
  return new Response([header, ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="market_discussion.csv"'
    }
  });
});
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));
const workerEntry = app ?? {};
export {
  workerEntry as default
};
//# sourceMappingURL=index.js.map
