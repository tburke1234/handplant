// Makes the emulated headset behave like a real one: it gets its own screen, separate from
// the page's canvas, features must be asked for, and slow promises stay slow.
// window.strict = 'layers' uses the newer layers path that Quest browsers take.
(() => {
  const layersMode = window.strict === 'layers', Layer = window.XRWebGLLayer, screens = new WeakMap(); let current = null;
  const make = (gl, w, h) => {
    const keep = [gl.getParameter(gl.FRAMEBUFFER_BINDING), gl.getParameter(gl.TEXTURE_BINDING_2D), gl.getParameter(gl.RENDERBUFFER_BINDING), gl.getParameter(gl.ACTIVE_TEXTURE)], s = { gl, w, h, fb: gl.createFramebuffer(), color: gl.createTexture(), depth: gl.createTexture() };
    gl.bindTexture(gl.TEXTURE_2D, s.color); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.bindTexture(gl.TEXTURE_2D, s.depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.color, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, s.depth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, keep[0]); gl.bindTexture(gl.TEXTURE_2D, keep[1]); gl.bindRenderbuffer(gl.RENDERBUFFER, keep[2]); current = s; return s;
  };
  Object.defineProperty(Layer.prototype, 'framebuffer', { get() { if (!screens.has(this)) screens.set(this, make(this.context, this.framebufferWidth, this.framebufferHeight)); return screens.get(this).fb; } });
  const ask = navigator.xr.requestSession.bind(navigator.xr);
  navigator.xr.requestSession = async (mode, init = {}) => {
    const s = await ask(mode, { ...init, optionalFeatures: (init.optionalFeatures || []).filter(f => f !== 'layers') }), granted = [...(init.requiredFeatures || []), ...(init.optionalFeatures || [])]; window.askedFor = granted;
    Object.defineProperty(s, 'supportedFrameRates', { value: new Float32Array([72, 80, 90, 120]) }); s.updateTargetFrameRate = () => new Promise(() => {});      // a real one can wait until frames are flowing
    const set = s.updateRenderState.bind(s); s.updateRenderState = st => { if (st?.layers) { if (!granted.includes('layers')) throw new DOMException('Session was not created with the layers feature', 'NotSupportedError'); set({ baseLayer: new Layer(s, st.layers[0].gl) }); } else set(st); };
    return s;
  };
  if (layersMode) window.XRWebGLBinding = class { constructor(session, gl) { this.session = session; this.gl = gl; }
    createProjectionLayer() { if (!window.askedFor.includes('layers')) throw new DOMException('Session was not created with the layers feature', 'NotSupportedError'); const gl = this.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; this.s = make(gl, w, h); return { gl, textureWidth: w, textureHeight: h, textureArrayLength: 1, ignoreDepthValues: true, fixedFoveation: 0 }; }
    getViewSubImage(l, view) { const w = l.textureWidth / 2; return { colorTexture: this.s.color, depthStencilTexture: this.s.depth, viewport: { x: view.eye === 'right' ? w : 0, y: 0, width: w, height: l.textureHeight } }; } };
  // what the person wearing it can see
  window.eyes = () => { const s = current; if (!s) return null; const { gl, w, h } = s, keep = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.fb); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, keep);
    let sum = 0; for (let i = 0; i < a.length; i += 4) sum += a[i] + a[i + 1] + a[i + 2]; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h); for (let y = 0; y < h; y++) d.data.set(a.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; g.putImageData(d, 0, 0); return { light: sum / (w * h * 3), url: c.toDataURL('image/jpeg', 0.9) }; };
})();
